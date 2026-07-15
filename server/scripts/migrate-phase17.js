/**
 * Faz 17: Günün yemeği — günlük dondurulmuş seçim
 * Kullanım: cd server && npm run migrate:phase17
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

async function run(conn, label, sql, ignoreCodes = []) {
  try {
    await conn.execute(sql);
    console.log(`✓ ${label}`);
  } catch (e) {
    if (ignoreCodes.some((code) => e.message?.includes(code))) {
      console.log(`• ${label} (zaten var, atlandı)`);
    } else {
      throw e;
    }
  }
}

const DISH_TABLE = `
CREATE TABLE dish_of_the_day (
  day_date     DATE           NOT NULL,
  recipe_id    VARCHAR2(50)   NOT NULL,
  likes_score  NUMBER(10)     DEFAULT 0 NOT NULL,
  created_at   TIMESTAMP      DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_dish_of_day PRIMARY KEY (day_date),
  CONSTRAINT fk_dish_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(recipe_id) ON DELETE CASCADE
)`;

async function main() {
  let conn;
  try {
    conn = await getConnection();
    await run(conn, "dish_of_the_day", DISH_TABLE, ["ORA-00955"]);
    await run(
      conn,
      "idx_dish_recipe",
      `CREATE INDEX idx_dish_recipe ON dish_of_the_day(recipe_id)`,
      ["ORA-00955", "ORA-01408"]
    );
    await conn.commit();
    console.log("Faz 17 migration tamam.");
  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Migration hatası:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
