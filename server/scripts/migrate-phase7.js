/**
 * Faz 7: recipe_ratings + rating_avg / rating_count
 * Kullanım: cd server && npm run migrate:phase7
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

const CREATE_TABLE = `CREATE TABLE recipe_ratings (
  user_id    VARCHAR2(50) NOT NULL,
  recipe_id  VARCHAR2(50) NOT NULL,
  score      NUMBER(1)    NOT NULL,
  created_at TIMESTAMP    DEFAULT SYSTIMESTAMP,
  CONSTRAINT pk_recipe_ratings PRIMARY KEY (user_id, recipe_id),
  CONSTRAINT fk_rr_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_rr_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(recipe_id) ON DELETE CASCADE,
  CONSTRAINT chk_rr_score CHECK (score BETWEEN 1 AND 5)
)`;

const ALTERS = [
  `ALTER TABLE recipes ADD rating_avg NUMBER(4,2) DEFAULT 0`,
  `ALTER TABLE recipes ADD rating_count NUMBER DEFAULT 0`,
];

async function main() {
  let conn;
  try {
    conn = await getConnection();

    try {
      await conn.execute(CREATE_TABLE);
      console.log("✓ recipe_ratings");
    } catch (e) {
      if (e.message?.includes("ORA-00955")) console.log("• recipe_ratings zaten var");
      else throw e;
    }

    try {
      await conn.execute(`CREATE INDEX idx_recipe_ratings_recipe ON recipe_ratings(recipe_id)`);
      console.log("✓ idx_recipe_ratings_recipe");
    } catch (e) {
      if (e.message?.includes("ORA-00955")) console.log("• index zaten var");
      else throw e;
    }

    for (const sql of ALTERS) {
      try {
        await conn.execute(sql);
        console.log("✓", sql.split(" ADD ")[1]?.split(" ")[0] || sql);
      } catch (e) {
        if (e.message?.includes("ORA-01430")) {
          console.log("• zaten var:", sql.split(" ADD ")[1]?.split(" ")[0]);
        } else {
          throw e;
        }
      }
    }

    await conn.commit();
    console.log("Faz 7 migrasyon tamam.");
  } catch (err) {
    console.error("Migrasyon hatası:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
