/**
 * Faz 11: Kullanıcı engelleme (user_blocks) ve tarif şikayet (recipe_reports) tabloları
 * Kullanım: cd server && npm run migrate:phase11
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

const BLOCKS_TABLE = `
CREATE TABLE user_blocks (
  blocker_id   VARCHAR2(50)  NOT NULL,
  blocked_id   VARCHAR2(50)  NOT NULL,
  created_at   TIMESTAMP     DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT pk_user_blocks PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT fk_block_blocker FOREIGN KEY (blocker_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_block_blocked FOREIGN KEY (blocked_id) REFERENCES users(user_id) ON DELETE CASCADE
)`;

const IDX_BLOCKER = `CREATE INDEX idx_user_blocks_blocker ON user_blocks(blocker_id)`;

const REPORTS_TABLE = `
CREATE TABLE recipe_reports (
  report_id    VARCHAR2(50)   PRIMARY KEY,
  recipe_id    VARCHAR2(50)   NOT NULL,
  reporter_id  VARCHAR2(50),
  reason       VARCHAR2(60)   NOT NULL,
  details      VARCHAR2(1000),
  status       VARCHAR2(20)   DEFAULT 'OPEN' NOT NULL,
  created_at   TIMESTAMP      DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT fk_report_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(recipe_id) ON DELETE CASCADE,
  CONSTRAINT fk_report_user FOREIGN KEY (reporter_id) REFERENCES users(user_id) ON DELETE SET NULL
)`;

const IDX_REPORT_RECIPE = `CREATE INDEX idx_recipe_reports_recipe ON recipe_reports(recipe_id)`;
const IDX_REPORT_STATUS = `CREATE INDEX idx_recipe_reports_status ON recipe_reports(status)`;

async function main() {
  let conn;
  try {
    conn = await getConnection();
    await run(conn, "user_blocks tablosu", BLOCKS_TABLE, ["ORA-00955"]);
    await run(conn, "idx_user_blocks_blocker", IDX_BLOCKER, ["ORA-00955", "ORA-01408"]);
    await run(conn, "recipe_reports tablosu", REPORTS_TABLE, ["ORA-00955"]);
    await run(conn, "idx_recipe_reports_recipe", IDX_REPORT_RECIPE, ["ORA-00955", "ORA-01408"]);
    await run(conn, "idx_recipe_reports_status", IDX_REPORT_STATUS, ["ORA-00955", "ORA-01408"]);
    await conn.commit();
    console.log("\nFaz 11 tamamlandı.");
  } finally {
    if (conn) await conn.close();
  }
}

main().catch((e) => {
  console.error("Hata:", e.message);
  process.exit(1);
});
