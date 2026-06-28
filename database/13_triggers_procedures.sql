-- ========================================================================
-- Faz 9: SEQUENCE'ler, TRIGGER'lar, AUDIT tablosu ve PL/SQL nesneleri
-- Çalıştırma (sqlplus):
--   sqlplus ocakta/ocakta123@localhost:1521:XE @database/13_triggers_procedures.sql
-- Not: Uygulama tarafı (Node.js) için aynı nesneler
--      server/scripts/migrate-phase9.js ile de kurulabilir.
-- ========================================================================

-- ========== AUDIT (DENETİM) TABLOSU ==========
-- Hangi kayıt ne zaman, hangi DB kullanıcısı tarafından eklendi/silindi?
CREATE TABLE audit_log (
    audit_id     NUMBER          PRIMARY KEY,
    table_name   VARCHAR2(50)    NOT NULL,
    action       VARCHAR2(10)    NOT NULL,
    record_id    VARCHAR2(50),
    db_user      VARCHAR2(50)    DEFAULT USER,
    log_time     TIMESTAMP       DEFAULT SYSTIMESTAMP NOT NULL
);

CREATE INDEX idx_audit_table ON audit_log(table_name);

-- ========== SEQUENCE ==========
-- audit_log.audit_id için açık sequence (IDENTITY yerine klasik yöntem)
CREATE SEQUENCE seq_audit_log START WITH 1 INCREMENT BY 1 NOCACHE;

-- audit_id otomatik dolsun: BEFORE INSERT trigger + sequence
CREATE OR REPLACE TRIGGER trg_audit_log_id
BEFORE INSERT ON audit_log
FOR EACH ROW
WHEN (new.audit_id IS NULL)
BEGIN
    :new.audit_id := seq_audit_log.NEXTVAL;
END;
/

-- ========== TÜRETİLMİŞ ALAN: likes_count ==========
-- user_liked_recipes değiştikçe recipes.likes_count'u DB seviyesinde tut.
-- recipes farklı bir tablo olduğu için mutating-table sorunu yaşanmaz;
-- sayacı artımlı (+1 / -1) güncelliyoruz.
CREATE OR REPLACE TRIGGER trg_liked_count
AFTER INSERT OR DELETE ON user_liked_recipes
FOR EACH ROW
BEGIN
    IF INSERTING THEN
        UPDATE recipes
           SET likes_count = likes_count + 1
         WHERE recipe_id = :new.recipe_id;
    ELSIF DELETING THEN
        UPDATE recipes
           SET likes_count = GREATEST(NVL(likes_count, 0) - 1, 0)
         WHERE recipe_id = :old.recipe_id;
    END IF;
END;
/

-- ========== TÜRETİLMİŞ ALAN: rating_avg / rating_count ==========
-- recipe_ratings tetikleyen tablonun kendisi olduğu için AFTER EACH ROW
-- içinde sorgulamak ORA-04091 (mutating table) hatası verir.
-- Çözüm: COMPOUND TRIGGER — etkilenen recipe_id'leri toplayıp
-- AFTER STATEMENT aşamasında topluca yeniden hesaplıyoruz.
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
               SET rating_count = (SELECT COUNT(*)
                                     FROM recipe_ratings
                                    WHERE recipe_id = g_ids(i)),
                   rating_avg   = NVL((SELECT ROUND(AVG(score), 2)
                                         FROM recipe_ratings
                                        WHERE recipe_id = g_ids(i)), 0)
             WHERE recipe_id = g_ids(i);
        END LOOP;
    END AFTER STATEMENT;
END trg_rating_aggregate;
/

-- ========== updated_at OTOMATİK GÜNCELLEME ==========
CREATE OR REPLACE TRIGGER trg_recipes_updated_at
BEFORE UPDATE ON recipes
FOR EACH ROW
BEGIN
    :new.updated_at := SYSTIMESTAMP;
END;
/

-- ========== AUDIT TRIGGER'LARI ==========
-- recipes tablosuna ekleme/silme işlemlerini audit_log'a yaz.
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
END;
/

-- users tablosuna ekleme/silme işlemlerini audit_log'a yaz.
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
END;
/

-- ========== FONKSİYON: kullanıcının yayınlanmış tarif sayısı ==========
CREATE OR REPLACE FUNCTION fn_user_recipe_count(p_user_id IN VARCHAR2)
RETURN NUMBER
IS
    v_count NUMBER;
BEGIN
    SELECT COUNT(*)
      INTO v_count
      FROM recipes
     WHERE user_id = p_user_id
       AND status = 'PUBLISHED';
    RETURN v_count;
END;
/

-- ========== PROSEDÜR: tarifi güvenli sil ==========
-- ON DELETE CASCADE bağlı kayıtları zaten temizler; bu prosedür
-- silme işlemini tek noktada toplar ve var/yok kontrolü yapar.
CREATE OR REPLACE PROCEDURE sp_delete_recipe(p_recipe_id IN VARCHAR2)
IS
    v_exists NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_exists
      FROM recipes WHERE recipe_id = p_recipe_id;

    IF v_exists = 0 THEN
        RAISE_APPLICATION_ERROR(-20001, 'Tarif bulunamadı: ' || p_recipe_id);
    END IF;

    DELETE FROM recipes WHERE recipe_id = p_recipe_id;
    COMMIT;
END;
/

PROMPT Faz 9 nesneleri (sequence + trigger + audit + procedure) oluşturuldu.
