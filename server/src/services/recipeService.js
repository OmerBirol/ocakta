import { rowsToObjects, recipeFromRow, fetchRecipeParts } from "../db.js";
import { buildNutritionObject, estimateNutritionHeuristic } from "../nutrition.js";
import { fetchRecipeCategoriesMap } from "../categories.js";

export function buildRecipe(row, ingredients, steps) {
  const recipe = recipeFromRow(row, ingredients, steps);
  const stored = Number(recipe.calories) || 0;
  const protein = Number(row.protein_est) || 0;
  const carbs = Number(row.carbs_est) || 0;
  const fat = Number(row.fat_est) || 0;
  const source = row.nutrition_source || "heuristic";

  if (stored > 0 && (protein > 0 || carbs > 0 || fat > 0)) {
    recipe.nutrition = buildNutritionObject({
      calories: stored,
      protein,
      carbs,
      fat,
      source,
    });
  } else if (ingredients.length) {
    const est = estimateNutritionHeuristic(ingredients, recipe.servings);
    recipe.calories = est.calories;
    recipe.nutrition = buildNutritionObject({ ...est, source: "heuristic" });
  }
  if (row.pantry_match != null) recipe.pantryMatch = Number(row.pantry_match);
  return recipe;
}

export async function getRecipesWithParts(conn, sql, binds = {}) {
  const result = await conn.execute(sql, binds);
  const rows = rowsToObjects(result.metaData, result.rows || []);
  const catMap = await fetchRecipeCategoriesMap(
    conn,
    rows.map((r) => r.recipe_id)
  );
  const recipes = [];

  for (const row of rows) {
    const { ingredients, steps } = await fetchRecipeParts(conn, row.recipe_id);
    const categories = catMap.get(row.recipe_id) || [];
    if (categories.length) {
      row.categories = categories;
      row.category = categories[0];
    }
    recipes.push(buildRecipe(row, ingredients, steps));
  }

  return recipes;
}

export async function toggleRecipeRelation(conn, tableName, userId, recipeId, enabled) {
  if (enabled) {
    await conn.execute(
      `MERGE INTO ${tableName} t
       USING (SELECT :user_id AS user_id, :recipe_id AS recipe_id FROM dual) src
       ON (t.user_id = src.user_id AND t.recipe_id = src.recipe_id)
       WHEN NOT MATCHED THEN
         INSERT (user_id, recipe_id) VALUES (src.user_id, src.recipe_id)`,
      { user_id: userId, recipe_id: recipeId },
      { autoCommit: false }
    );
  } else {
    await conn.execute(
      `DELETE FROM ${tableName} WHERE user_id = :user_id AND recipe_id = :recipe_id`,
      { user_id: userId, recipe_id: recipeId },
      { autoCommit: false }
    );
  }
}
