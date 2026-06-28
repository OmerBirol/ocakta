import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

const EXPECTED = [
  "AUDIT_LOG",
  "CHAT_MESSAGES",
  "NOTIFICATIONS",
  "PASSWORD_RESET_TOKENS",
  "RECIPE_INGREDIENTS",
  "RECIPE_MADE_IT",
  "RECIPE_RATINGS",
  "RECIPE_STEPS",
  "RECIPES",
  "USER_COOKED_RECIPES",
  "USER_FOLLOWS",
  "USER_LIKED_RECIPES",
  "USER_SAVED_RECIPES",
  "USER_SHOPPING_ITEMS",
  "USERS",
];

async function main() {
  let conn;
  try {
    conn = await getConnection();
    const tables = await conn.execute(`SELECT table_name FROM user_tables ORDER BY table_name`);
    const cols = await conn.execute(
      `SELECT column_name FROM user_tab_columns WHERE table_name = 'RECIPES' AND column_name = 'CALORIES_EST'`
    );
    const found = (tables.rows || []).map((r) => r[0]);
    const missing = EXPECTED.filter((t) => !found.includes(t));
    const extra = found.filter((t) => !EXPECTED.includes(t));

    console.log("Tablolar (" + found.length + "):");
    found.forEach((t) => console.log("  ✓", t));
    if (missing.length) {
      console.log("\nEksik tablolar:");
      missing.forEach((t) => console.log("  ✗", t));
    } else {
      console.log("\nTüm tablolar mevcut.");
    }
    if (extra.length) {
      console.log("\nEkstra tablolar:", extra.join(", "));
    }
    console.log(
      cols.rows?.length ? "\n✓ RECIPES.calories_est sütunu var" : "\n✗ RECIPES.calories_est sütunu eksik"
    );
    process.exit(missing.length || !cols.rows?.length ? 1 : 0);
  } catch (e) {
    console.error("Hata:", e.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
