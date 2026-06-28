/**
 * Faz 4: alışveriş listesi, bildirimler, kalori sütunu
 * Kullanım: cd server && npm run migrate:phase4
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

const STATEMENTS = [
  `CREATE TABLE user_shopping_items (
    item_id       VARCHAR2(50)    PRIMARY KEY,
    user_id       VARCHAR2(50)    NOT NULL,
    content       VARCHAR2(500)   NOT NULL,
    recipe_id     VARCHAR2(50),
    is_checked    NUMBER(1)       DEFAULT 0 CHECK (is_checked IN (0, 1)),
    created_at    TIMESTAMP       DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT fk_shop_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CONSTRAINT fk_shop_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(recipe_id) ON DELETE SET NULL
  )`,
  `CREATE INDEX idx_shop_user ON user_shopping_items(user_id, is_checked, created_at DESC)`,
  `CREATE TABLE notifications (
    notification_id VARCHAR2(50)  PRIMARY KEY,
    user_id         VARCHAR2(50)  NOT NULL,
    actor_id        VARCHAR2(50),
    recipe_id       VARCHAR2(50),
    type            VARCHAR2(30)  NOT NULL,
    message         VARCHAR2(500),
    read_at         TIMESTAMP,
    created_at      TIMESTAMP     DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CONSTRAINT fk_notif_actor FOREIGN KEY (actor_id) REFERENCES users(user_id) ON DELETE SET NULL,
    CONSTRAINT fk_notif_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(recipe_id) ON DELETE SET NULL
  )`,
  `CREATE INDEX idx_notif_user ON notifications(user_id, created_at DESC)`,
  `ALTER TABLE recipes ADD calories_est NUMBER(6) DEFAULT 0`,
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
        if (
          err.message?.includes("ORA-00955") ||
          err.message?.includes("ORA-01408") ||
          err.message?.includes("ORA-01430")
        ) {
          console.log("– zaten var:", sql.split("\n")[0].trim());
        } else {
          throw err;
        }
      }
    }
    await conn.commit();
    console.log("Faz 4 migration tamam.");
  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Migration hatası:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
