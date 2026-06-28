export async function upsertRecipeRating(conn, userId, recipeId, score) {
  const n = parseInt(score, 10);
  if (n < 1 || n > 5) return;

  await conn.execute(
    `MERGE INTO recipe_ratings t
     USING (SELECT :user_id AS user_id, :recipe_id AS recipe_id, :rating_score AS score FROM dual) src
     ON (t.user_id = src.user_id AND t.recipe_id = src.recipe_id)
     WHEN MATCHED THEN UPDATE SET score = src.score, created_at = SYSTIMESTAMP
     WHEN NOT MATCHED THEN INSERT (user_id, recipe_id, score) VALUES (src.user_id, src.recipe_id, src.score)`,
    { user_id: userId, recipe_id: recipeId, rating_score: n },
    { autoCommit: false }
  );
  // recipes.rating_avg / rating_count, trg_rating_aggregate trigger'ı
  // tarafından otomatik güncellenir (bkz. database/13_triggers_procedures.sql)
}

export async function removeRecipeRating(conn, userId, recipeId) {
  await conn.execute(
    `DELETE FROM recipe_ratings
     WHERE user_id = :user_id AND recipe_id = :recipe_id`,
    { user_id: userId, recipe_id: recipeId },
    { autoCommit: false }
  );
  // recipes.rating_avg / rating_count, trg_rating_aggregate trigger'ı
  // tarafından otomatik güncellenir (bkz. database/13_triggers_procedures.sql)
}

export async function fetchRecipeRatingSummary(conn, recipeId, viewerId = null) {
  const result = await conn.execute(
    `SELECT NVL(rating_avg, 0) AS rating_avg, NVL(rating_count, 0) AS rating_count
     FROM recipes WHERE recipe_id = :id`,
    { id: recipeId }
  );
  const row = result.rows?.length
    ? { rating_avg: result.rows[0][0], rating_count: result.rows[0][1] }
    : { rating_avg: 0, rating_count: 0 };

  let userScore = null;
  if (viewerId) {
    const userResult = await conn.execute(
      `SELECT score FROM recipe_ratings WHERE user_id = :viewer_user_id AND recipe_id = :viewer_recipe_id`,
      { viewer_user_id: viewerId, viewer_recipe_id: recipeId }
    );
    if (userResult.rows?.length) userScore = Number(userResult.rows[0][0]);
  }

  return {
    avg: Number(row.rating_avg || 0),
    count: Number(row.rating_count || 0),
    userScore,
  };
}
