import { getRecipesWithParts } from "./services/recipeService.js";

export async function fetchDishOfTheDay(conn) {
  const today = await conn.execute(
    `SELECT r.recipe_id
     FROM user_liked_recipes l
     JOIN recipes r ON r.recipe_id = l.recipe_id
     WHERE l.created_at >= TRUNC(SYSTIMESTAMP)
       AND r.status = 'PUBLISHED' AND r.is_private = 0
     GROUP BY r.recipe_id, r.likes_count, r.created_at
     ORDER BY COUNT(*) DESC, r.likes_count DESC, r.created_at DESC
     FETCH FIRST 1 ROW ONLY`
  );

  let recipeId = today.rows?.[0]?.[0];
  if (!recipeId) {
    const fallback = await conn.execute(
      `SELECT recipe_id FROM recipes
       WHERE status = 'PUBLISHED' AND is_private = 0
       ORDER BY likes_count DESC, created_at DESC
       FETCH FIRST 1 ROW ONLY`
    );
    recipeId = fallback.rows?.[0]?.[0];
  }
  if (!recipeId) return null;

  const recipes = await getRecipesWithParts(
    conn,
    `SELECT r.*, u.display_name AS author_name, u.username AS author_username
     FROM recipes r
     JOIN users u ON u.user_id = r.user_id
     WHERE r.recipe_id = :id`,
    { id: recipeId }
  );
  return recipes[0] || null;
}
