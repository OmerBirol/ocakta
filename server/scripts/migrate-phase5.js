/**
 * Faz 5: şifre sıfırlama
 * Kullanım: cd server && npm run migrate:phase5
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

const STATEMENTS = [
  `CREATE TABLE password_reset_tokens (
    token_id      VARCHAR2(50)    PRIMARY KEY,
    user_id       VARCHAR2(50)    NOT NULL,
    token_hash    VARCHAR2(128)   NOT NULL,
    expires_at    TIMESTAMP       NOT NULL,
    used_at       TIMESTAMP,
    created_at    TIMESTAMP       DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
  )`,
  `CREATE INDEX idx_reset_user ON password_reset_tokens(user_id, created_at DESC)`,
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
    console.log("Faz 5 migration tamam.");
  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Migration hatası:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
