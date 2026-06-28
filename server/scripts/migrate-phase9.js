/**
 * Faz 9: SEQUENCE + TRIGGER + AUDIT tablosu + PL/SQL nesneleri
 * Kullanım: cd server && npm run migrate:phase9
 *
 * Not: node-oracledb tek seferde tek statement çalıştırır ve PL/SQL
 * bloklarında sonda "/" KULLANILMAZ. Bu yüzden her nesne ayrı execute edilir.
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

// "zaten var" türü hataları yutarak idempotent davranan yardımcı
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

const AUDIT_TABLE = `
CREATE TABLE audit_log (
  audit_id     NUMBER          PRIMARY KEY,
  table_name   VARCHAR2(50)    NOT NULL,
  action       VARCHAR2(10)    NOT NULL,
  record_id    VARCHAR2(50),
  db_user      VARCHAR2(50)    DEFAULT USER,
  log_time     TIMESTAMP       DEFAULT SYSTIMESTAMP NOT NULL
)`;

const AUDIT_INDEX = `CREATE INDEX idx_audit_table ON audit_log(table_name)`;

const AUDIT_SEQ = `CREATE SEQUENCE seq_audit_log START WITH 1 INCREMENT BY 1 NOCACHE`;

const TRG_AUDIT_ID = `
CREATE OR REPLACE TRIGGER trg_audit_log_id
BEFORE INSERT ON audit_log
FOR EACH ROW
WHEN (new.audit_id IS NULL)
BEGIN
  :new.audit_id := seq_audit_log.NEXTVAL;
END;`;

const TRG_LIKED_COUNT = `
CREATE OR REPLACE TRIGGER trg_liked_count
AFTER INSERT OR DELETE ON user_liked_recipes
FOR EACH ROW
BEGIN
  IF INSERTING THEN
    UPDATE recipes SET likes_count = likes_count + 1
     WHERE recipe_id = :new.recipe_id;
  ELSIF DELETING THEN
    UPDATE recipes SET likes_count = GREATEST(NVL(likes_count, 0) - 1, 0)
     WHERE recipe_id = :old.recipe_id;
  END IF;
END;`;

const TRG_RATING_AGG = `
CREATE OR REPLACE TRIGGER trg_rating_aggregate
FOR INSERT OR UPDATE OR DELETE ON recipe_ratings
COMPOUND TRIGGER
  TYPE t_ids IS TABLE OF VARCHAR2(50);
  g_ids t_ids := t_ids();

  AFTER EACH ROW IS
    v_id VARCHAR2(50);
  BEGIN
    IF DELETING THEN
      v_id := :old.recipe_id;
    ELSE
      v_id := :new.recipe_id;
    END IF;
    g_ids.EXTEND;
    g_ids(g_ids.COUNT) := v_id;
  END AFTER EACH ROW;

  AFTER STATEMENT IS
  BEGIN
    FOR i IN 1 .. g_ids.COUNT LOOP
      UPDATE recipes
         SET rating_count = (SELECT COUNT(*) FROM recipe_ratings WHERE recipe_id = g_ids(i)),
             rating_avg   = NVL((SELECT ROUND(AVG(score), 2) FROM recipe_ratings WHERE recipe_id = g_ids(i)), 0)
       WHERE recipe_id = g_ids(i);
    END LOOP;
  END AFTER STATEMENT;
END trg_rating_aggregate;`;

const TRG_UPDATED_AT = `
CREATE OR REPLACE TRIGGER trg_recipes_updated_at
BEFORE UPDATE ON recipes
FOR EACH ROW
BEGIN
  :new.updated_at := SYSTIMESTAMP;
END;`;

const TRG_RECIPES_AUDIT = `
CREATE OR REPLACE TRIGGER trg_recipes_audit
AFTER INSERT OR DELETE ON recipes
FOR EACH ROW
BEGIN
  IF INSERTING THEN
    INSERT INTO audit_log (table_name, action, record_id)
    VALUES ('RECIPES', 'INSERT', :new.recipe_id);
  ELSIF DELETING THEN
    INSERT INTO audit_log (table_name, action, record_id)
    VALUES ('RECIPES', 'DELETE', :old.recipe_id);
  END IF;
END;`;

const TRG_USERS_AUDIT = `
CREATE OR REPLACE TRIGGER trg_users_audit
AFTER INSERT OR DELETE ON users
FOR EACH ROW
BEGIN
  IF INSERTING THEN
    INSERT INTO audit_log (table_name, action, record_id)
    VALUES ('USERS', 'INSERT', :new.user_id);
  ELSIF DELETING THEN
    INSERT INTO audit_log (table_name, action, record_id)
    VALUES ('USERS', 'DELETE', :old.user_id);
  END IF;
END;`;

const FN_USER_RECIPE_COUNT = `
CREATE OR REPLACE FUNCTION fn_user_recipe_count(p_user_id IN VARCHAR2)
RETURN NUMBER
IS
  v_count NUMBER;
BEGIN
  SELECT COUNT(*) INTO v_count
    FROM recipes
   WHERE user_id = p_user_id AND status = 'PUBLISHED';
  RETURN v_count;
END;`;

const SP_DELETE_RECIPE = `
CREATE OR REPLACE PROCEDURE sp_delete_recipe(p_recipe_id IN VARCHAR2)
IS
  v_exists NUMBER;
BEGIN
  SELECT COUNT(*) INTO v_exists FROM recipes WHERE recipe_id = p_recipe_id;
  IF v_exists = 0 THEN
    RAISE_APPLICATION_ERROR(-20001, 'Tarif bulunamadı: ' || p_recipe_id);
  END IF;
  DELETE FROM recipes WHERE recipe_id = p_recipe_id;
  COMMIT;
END;`;

async function main() {
  let conn;
  try {
    conn = await getConnection();

    // 1) Audit tablosu + index + sequence (idempotent)
    await run(conn, "audit_log tablosu", AUDIT_TABLE, ["ORA-00955"]);
    await run(conn, "idx_audit_table", AUDIT_INDEX, ["ORA-00955", "ORA-01408"]);
    await run(conn, "seq_audit_log", AUDIT_SEQ, ["ORA-00955"]);

    // 2) Trigger'lar (CREATE OR REPLACE — tekrar çalıştırılabilir)
    await run(conn, "trg_audit_log_id", TRG_AUDIT_ID);
    await run(conn, "trg_liked_count", TRG_LIKED_COUNT);
    await run(conn, "trg_rating_aggregate", TRG_RATING_AGG);
    await run(conn, "trg_recipes_updated_at", TRG_UPDATED_AT);
    await run(conn, "trg_recipes_audit", TRG_RECIPES_AUDIT);
    await run(conn, "trg_users_audit", TRG_USERS_AUDIT);

    // 3) PL/SQL fonksiyon + prosedür
    await run(conn, "fn_user_recipe_count", FN_USER_RECIPE_COUNT);
    await run(conn, "sp_delete_recipe", SP_DELETE_RECIPE);

    // 4) Mevcut tariflerin sayaçlarını trigger mantığıyla bir kez senkronla
    await conn.execute(
      `UPDATE recipes r
          SET likes_count = (SELECT COUNT(*) FROM user_liked_recipes l WHERE l.recipe_id = r.recipe_id),
              rating_count = (SELECT COUNT(*) FROM recipe_ratings rr WHERE rr.recipe_id = r.recipe_id),
              rating_avg  = NVL((SELECT ROUND(AVG(score), 2) FROM recipe_ratings rr WHERE rr.recipe_id = r.recipe_id), 0)`
    );
    console.log("✓ mevcut sayaçlar senkronlandı");

    await conn.commit();
    console.log("Faz 9 migrasyon tamam.");
  } catch (err) {
    console.error("Migrasyon hatası:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
