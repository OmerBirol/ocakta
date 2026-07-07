/**
 * Faz 13: Google ile giriş (google_id)
 * Kullanım: cd server && npm run migrate:phase13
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

const IDX_GOOGLE = `CREATE UNIQUE INDEX idx_users_google_id ON users(google_id)`;

async function main() {
  let conn;
  try {
    conn = await getConnection();
    await run(conn, "users.google_id", `ALTER TABLE users ADD google_id VARCHAR2(128)`, ["ORA-01430"]);
    await run(conn, "idx_users_google_id", IDX_GOOGLE, ["ORA-00955", "ORA-01408"]);
    await conn.commit();
    console.log("\nFaz 13 tamamlandı.");
  } finally {
    if (conn) await conn.close();
  }
}

main().catch((e) => {
  console.error("Hata:", e.message);
  process.exit(1);
});
