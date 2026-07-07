/**
 * Faz 12: Telefon, e-posta/telefon doğrulama, doğrulama kodları
 * Kullanım: cd server && npm run migrate:phase12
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

const CODES_TABLE = `
CREATE TABLE verification_codes (
  code_id      VARCHAR2(50)   PRIMARY KEY,
  user_id      VARCHAR2(50)   NOT NULL,
  channel      VARCHAR2(10)   NOT NULL,
  code_hash    VARCHAR2(128)  NOT NULL,
  expires_at   TIMESTAMP      NOT NULL,
  used_at      TIMESTAMP,
  created_at   TIMESTAMP      DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT fk_vcode_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
)`;

const IDX_VCODE_USER = `CREATE INDEX idx_verification_codes_user ON verification_codes(user_id)`;

async function main() {
  let conn;
  try {
    conn = await getConnection();
    await run(conn, "users.phone", `ALTER TABLE users ADD phone VARCHAR2(20)`, ["ORA-01430"]);
    await run(conn, "users.email_verified", `ALTER TABLE users ADD email_verified NUMBER(1) DEFAULT 0`, ["ORA-01430"]);
    await run(conn, "users.phone_verified", `ALTER TABLE users ADD phone_verified NUMBER(1) DEFAULT 0`, ["ORA-01430"]);
    await run(conn, "Mevcut kullanıcılar doğrulandı", `UPDATE users SET email_verified = 1 WHERE email_verified IS NULL OR email_verified = 0`, []);
    await run(conn, "verification_codes tablosu", CODES_TABLE, ["ORA-00955"]);
    await run(conn, "idx_verification_codes_user", IDX_VCODE_USER, ["ORA-00955", "ORA-01408"]);
    await conn.commit();
    console.log("\nFaz 12 tamamlandı.");
  } finally {
    if (conn) await conn.close();
  }
}

main().catch((e) => {
  console.error("Hata:", e.message);
  process.exit(1);
});
