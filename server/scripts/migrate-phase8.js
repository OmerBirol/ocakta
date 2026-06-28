/**
 * Faz 8: recipe_made_it.score
 * Kullanım: cd server && npm run migrate:phase8
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

async function main() {
  let conn;
  try {
    conn = await getConnection();
    try {
      await conn.execute(`ALTER TABLE recipe_made_it ADD score NUMBER(1) DEFAULT NULL`);
      console.log("✓ recipe_made_it.score");
    } catch (e) {
      if (e.message?.includes("ORA-01430")) console.log("• score zaten var");
      else throw e;
    }
    await conn.commit();
    console.log("Faz 8 migrasyon tamam.");
  } catch (err) {
    console.error("Migrasyon hatası:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
