/**
 * Faz 16: Kullanıcı pantry, son aramalar ve ayarlar
 * Kullanım: cd server && npm run migrate:phase16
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

const PANTRY_TABLE = `
CREATE TABLE user_pantry_items (
  item_id     VARCHAR2(50)   PRIMARY KEY,
  user_id     VARCHAR2(50)   NOT NULL,
  content     VARCHAR2(100)  NOT NULL,
  created_at  TIMESTAMP      DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT fk_pantry_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT uq_pantry_user_content UNIQUE (user_id, content)
)`;

const RECENT_SEARCHES_TABLE = `
CREATE TABLE user_recent_searches (
  user_id       VARCHAR2(50)   NOT NULL,
  search_type   VARCHAR2(20)   NOT NULL,
  query_text    VARCHAR2(200)  NOT NULL,
  searched_at   TIMESTAMP      DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_recent_search PRIMARY KEY (user_id, search_type, query_text),
  CONSTRAINT fk_recent_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT chk_recent_type CHECK (search_type IN ('recipes', 'users'))
)`;

const SETTINGS_TABLE = `
CREATE TABLE user_settings (
  user_id                 VARCHAR2(50)  PRIMARY KEY,
  notifications_enabled   NUMBER(1)     DEFAULT 1 NOT NULL,
  save_recent_searches    NUMBER(1)     DEFAULT 1 NOT NULL,
  updated_at              TIMESTAMP     DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
)`;

async function main() {
  let conn;
  try {
    conn = await getConnection();
    await run(conn, "user_pantry_items", PANTRY_TABLE, ["ORA-00955"]);
    await run(
      conn,
      "idx_pantry_user",
      `CREATE INDEX idx_pantry_user ON user_pantry_items(user_id, created_at)`,
      ["ORA-00955", "ORA-01408"]
    );
    await run(conn, "user_recent_searches", RECENT_SEARCHES_TABLE, ["ORA-00955"]);
    await run(
      conn,
      "idx_recent_user",
      `CREATE INDEX idx_recent_user ON user_recent_searches(user_id, search_type, searched_at DESC)`,
      ["ORA-00955", "ORA-01408"]
    );
    await run(conn, "user_settings", SETTINGS_TABLE, ["ORA-00955"]);
    await conn.commit();
    console.log("Faz 16 migration tamam.");
  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Migration hatası:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
