/**
 * Tüm tariflerin besin değerlerini yeniden hesaplar.
 * Kullanım: cd server && npm run recalc-calories
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";
import { resolveRecipeNutrition } from "../src/nutrition.js";

dotenv.config();

async function main() {
  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(
      `SELECT r.recipe_id, r.title, r.servings
       FROM recipes r
       ORDER BY r.recipe_id`
    );

    const rows = result.rows || [];
    console.log(`${rows.length} tarif güncelleniyor...`);

    for (const row of rows) {
      const recipeId = row[0];
      const title = row[1];
      const servings = row[2];

      const ingResult = await conn.execute(
        `SELECT content FROM recipe_ingredients
         WHERE recipe_id = :id ORDER BY sort_order`,
        { id: recipeId }
      );
      const ingredients = (ingResult.rows || []).map((r) => r[0]);

      const nutrition = await resolveRecipeNutrition({ title, ingredients, servings });
      if (!nutrition.calories || !nutrition.nutrition) continue;

      const n = nutrition.nutrition;
      await conn.execute(
        `UPDATE recipes SET
           calories_est = :cal,
           protein_est = :protein,
           carbs_est = :carbs,
           fat_est = :fat,
           nutrition_source = :source
         WHERE recipe_id = :id`,
        {
          cal: n.calories,
          protein: n.protein,
          carbs: n.carbs,
          fat: n.fat,
          source: nutrition.source === "ai" ? "ai" : "heuristic",
          id: recipeId,
        },
        { autoCommit: false }
      );
      console.log(
        `  ✓ ${title}: ~${n.calories} kcal, P${n.protein} K${n.carbs} Y${n.fat} (${nutrition.source})`
      );
    }

    await conn.commit();
    console.log("Besin değeri güncellemesi tamam.");
  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Hata:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
