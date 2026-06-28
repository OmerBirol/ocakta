/**
 * Faz 6: protein_est, carbs_est, fat_est, nutrition_source
 * Kullanım: cd server && npm run migrate:phase6
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

const ALTERS = [
  `ALTER TABLE recipes ADD protein_est NUMBER(6) DEFAULT 0`,
  `ALTER TABLE recipes ADD carbs_est NUMBER(6) DEFAULT 0`,
  `ALTER TABLE recipes ADD fat_est NUMBER(6) DEFAULT 0`,
  `ALTER TABLE recipes ADD nutrition_source VARCHAR2(20) DEFAULT NULL`,
];

async function main() {
  let conn;
  try {
    conn = await getConnection();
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
    console.log("Faz 6 migrasyon tamam.");
  } catch (err) {
    console.error("Migrasyon hatası:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
