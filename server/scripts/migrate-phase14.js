/**
 * Faz 14: KVKK kaydı, avatar URL, giriş yöntemi
 * Kullanım: cd server && npm run migrate:phase14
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

async function main() {
  let conn;
  try {
    conn = await getConnection();
    await run(conn, "users.kvkk_accepted_at", `ALTER TABLE users ADD kvkk_accepted_at TIMESTAMP`, ["ORA-01430"]);
    await run(conn, "users.avatar_url", `ALTER TABLE users ADD avatar_url VARCHAR2(512)`, ["ORA-01430"]);
    await run(conn, "users.auth_provider", `ALTER TABLE users ADD auth_provider VARCHAR2(20) DEFAULT 'local'`, ["ORA-01430"]);
    await run(
      conn,
      "Mevcut Google kullanıcıları",
      `UPDATE users SET auth_provider = 'google' WHERE google_id IS NOT NULL AND (auth_provider IS NULL OR auth_provider = 'local')`,
      []
    );
    await run(
      conn,
      "Mevcut kullanıcılar KVKK",
      `UPDATE users SET kvkk_accepted_at = SYSTIMESTAMP WHERE kvkk_accepted_at IS NULL`,
      []
    );
    await conn.commit();
    console.log("\nFaz 14 tamamlandı.");
  } finally {
    if (conn) await conn.close();
  }
}

main().catch((e) => {
  console.error("Hata:", e.message);
  process.exit(1);
});
