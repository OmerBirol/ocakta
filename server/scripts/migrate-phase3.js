/**
 * Faz 3: recipe_made_it tablosu
 * Kullanım: cd server && npm run migrate
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

const STATEMENTS = [
  `CREATE TABLE recipe_made_it (
    made_it_id      VARCHAR2(50)    PRIMARY KEY,
    recipe_id       VARCHAR2(50)    NOT NULL,
    user_id         VARCHAR2(50)    NOT NULL,
    image_url       VARCHAR2(2000),
    caption         VARCHAR2(2000),
    created_at      TIMESTAMP       DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT fk_made_it_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(recipe_id) ON DELETE CASCADE,
    CONSTRAINT fk_made_it_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
  )`,
  `CREATE INDEX idx_made_it_recipe ON recipe_made_it(recipe_id, created_at DESC)`,
  `ALTER TABLE recipe_made_it MODIFY caption VARCHAR2(2000)`,
];

async function main() {
  let conn;
  try {
    conn = await getConnection();
    for (const sql of STATEMENTS) {
      try {
        await conn.execute(sql, {}, { autoCommit: false });
        console.log("✓", sql.split("\n")[0].trim());
      } catch (err) {
        if (err.message?.includes("ORA-00955") || err.message?.includes("ORA-01408")) {
          console.log("– zaten var:", sql.split("\n")[0].trim());
        } else {
          throw err;
        }
      }
    }
    await conn.commit();
    console.log("Faz 3 migration tamam.");
  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Migration hatası:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
