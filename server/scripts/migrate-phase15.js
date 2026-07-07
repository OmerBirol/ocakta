/**
 * Faz 15: trg_liked_count mutating table düzeltmesi (ORA-04091)
 * Kullanım: cd server && npm run migrate:phase15
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

const TRG_LIKED_COUNT = `
CREATE OR REPLACE TRIGGER trg_liked_count
FOR INSERT OR DELETE ON user_liked_recipes
COMPOUND TRIGGER
  TYPE t_ids IS TABLE OF VARCHAR2(50);
  g_ids t_ids := t_ids();

  AFTER EACH ROW IS
  BEGIN
    IF INSERTING THEN
      g_ids.EXTEND;
      g_ids(g_ids.COUNT) := :new.recipe_id;
    ELSIF DELETING THEN
      g_ids.EXTEND;
      g_ids(g_ids.COUNT) := :old.recipe_id;
    END IF;
  END AFTER EACH ROW;

  AFTER STATEMENT IS
  BEGIN
    FOR i IN 1 .. g_ids.COUNT LOOP
      UPDATE recipes
         SET likes_count = (
           SELECT COUNT(*) FROM user_liked_recipes WHERE recipe_id = g_ids(i)
         )
       WHERE recipe_id = g_ids(i);
    END LOOP;
  END AFTER STATEMENT;
END trg_liked_count;`;

async function main() {
  let conn;
  try {
    conn = await getConnection();
    await conn.execute(TRG_LIKED_COUNT);
    await conn.commit();
    console.log("✓ trg_liked_count compound trigger güncellendi.");
    console.log("\nFaz 15 tamamlandı.");
  } finally {
    if (conn) await conn.close();
  }
}

main().catch((e) => {
  console.error("Hata:", e.message);
  process.exit(1);
});
