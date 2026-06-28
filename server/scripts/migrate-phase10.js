/**
 * Faz 10: chat_messages tablosu (chatbot sohbet kayıtları)
 * Kullanım: cd server && npm run migrate:phase10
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

const CHAT_TABLE = `
CREATE TABLE chat_messages (
  message_id        VARCHAR2(50)    PRIMARY KEY,
  user_id           VARCHAR2(50),
  user_message      VARCHAR2(2000)  NOT NULL,
  assistant_reply   CLOB,
  rag_recipes_json  VARCHAR2(2000),
  rag_match_count   NUMBER(3)       DEFAULT 0,
  provider          VARCHAR2(30)    DEFAULT 'groq',
  created_at        TIMESTAMP       DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT fk_chat_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
)`;

const IDX_USER = `CREATE INDEX idx_chat_messages_user ON chat_messages(user_id)`;
const IDX_CREATED = `CREATE INDEX idx_chat_messages_created ON chat_messages(created_at DESC)`;

async function main() {
  let conn;
  try {
    conn = await getConnection();
    await run(conn, "chat_messages tablosu", CHAT_TABLE, ["ORA-00955"]);
    await run(conn, "idx_chat_messages_user", IDX_USER, ["ORA-00955", "ORA-01408"]);
    await run(conn, "idx_chat_messages_created", IDX_CREATED, ["ORA-00955", "ORA-01408"]);
    await conn.commit();
    console.log("\nFaz 10 tamamlandı.");
  } finally {
    if (conn) await conn.close();
  }
}

main().catch((e) => {
  console.error("Hata:", e.message);
  process.exit(1);
});
