import { getRecipesWithParts } from "./services/recipeService.js";

/**
 * Günün yemeği (medya / sosyal ürünlerdeki klasik model):
 * 1) Skor penceresi = dünün beğenileri (COUNT)
 * 2) Kazanan gün başında bir kez seçilir ve dish_of_the_day tablosuna yazılır
 * 3) Aynı takvim günü boyunca sabit kalır (beğeni yağsa da değişmez)
 * 4) Son 7 günde seçilmiş tarifler çeşitlilik için elenir
 */

async function loadRecipeById(conn, recipeId) {
  if (!recipeId) return null;
  const recipes = await getRecipesWithParts(
    conn,
    `SELECT r.*, u.display_name AS author_name, u.username AS author_username
     FROM recipes r
     JOIN users u ON u.user_id = r.user_id
     WHERE r.recipe_id = :id
       AND r.status = 'PUBLISHED'
       AND NVL(r.is_private, 0) = 0`,
    { id: recipeId }
  );
  return recipes[0] || null;
}

async function fetchFrozenForToday(conn) {
  const result = await conn.execute(
    `SELECT recipe_id FROM dish_of_the_day
     WHERE day_date = TRUNC(SYSTIMESTAMP)`
  );
  return result.rows?.[0]?.[0] || null;
}

/** Dünün yeni beğenilerine göre aday seçer; yoksa genel beğeni lideri. */
async function pickWinnerRecipeId(conn) {
  const yesterday = await conn.execute(
    `SELECT l.recipe_id, COUNT(*) AS day_likes
     FROM user_liked_recipes l
     JOIN recipes r ON r.recipe_id = l.recipe_id
     WHERE TRUNC(l.created_at) = TRUNC(SYSTIMESTAMP) - 1
       AND r.status = 'PUBLISHED'
       AND NVL(r.is_private, 0) = 0
       AND l.recipe_id NOT IN (
         SELECT recipe_id FROM dish_of_the_day
         WHERE day_date >= TRUNC(SYSTIMESTAMP) - 7
       )
     GROUP BY l.recipe_id
     ORDER BY COUNT(*) DESC, MAX(r.likes_count) DESC, MAX(r.created_at) DESC
     FETCH FIRST 1 ROW ONLY`
  );

  if (yesterday.rows?.[0]?.[0]) {
    return {
      recipeId: yesterday.rows[0][0],
      likesScore: Number(yesterday.rows[0][1]) || 0,
    };
  }

  const fallback = await conn.execute(
    `SELECT recipe_id, NVL(likes_count, 0) AS likes_score
     FROM recipes
     WHERE status = 'PUBLISHED' AND NVL(is_private, 0) = 0
       AND recipe_id NOT IN (
         SELECT recipe_id FROM dish_of_the_day
         WHERE day_date >= TRUNC(SYSTIMESTAMP) - 7
       )
     ORDER BY NVL(likes_count, 0) DESC, created_at DESC
     FETCH FIRST 1 ROW ONLY`
  );

  if (fallback.rows?.[0]?.[0]) {
    return {
      recipeId: fallback.rows[0][0],
      likesScore: Number(fallback.rows[0][1]) || 0,
    };
  }

  // 7 günlük çeşitlilik filtresi herkesi elediyse filtreyi kaldır
  const any = await conn.execute(
    `SELECT recipe_id, NVL(likes_count, 0)
     FROM recipes
     WHERE status = 'PUBLISHED' AND NVL(is_private, 0) = 0
     ORDER BY NVL(likes_count, 0) DESC, created_at DESC
     FETCH FIRST 1 ROW ONLY`
  );
  if (!any.rows?.[0]?.[0]) return null;
  return {
    recipeId: any.rows[0][0],
    likesScore: Number(any.rows[0][1]) || 0,
  };
}

async function freezeWinner(conn, recipeId, likesScore) {
  try {
    await conn.execute(
      `INSERT INTO dish_of_the_day (day_date, recipe_id, likes_score)
       VALUES (TRUNC(SYSTIMESTAMP), :recipe_id, :likes_score)`,
      { recipe_id: recipeId, likes_score: likesScore },
      { autoCommit: true }
    );
  } catch (e) {
    // Paralel istek: başka süreç bugünü zaten yazdı (unique PK)
    if (!String(e.message || "").includes("ORA-00001")) throw e;
  }
}

export async function fetchDishOfTheDay(conn) {
  let recipeId = await fetchFrozenForToday(conn);

  if (!recipeId) {
    const winner = await pickWinnerRecipeId(conn);
    if (!winner) return null;
    await freezeWinner(conn, winner.recipeId, winner.likesScore);
    recipeId = (await fetchFrozenForToday(conn)) || winner.recipeId;
  }

  return loadRecipeById(conn, recipeId);
}
