-- Faz 3: Ben de yaptım (foto + yorum) — recipe_made_it
-- cd server  →  npm run migrate
--
-- Eski recipe_comments tablosunu silmek için:
-- @database/07_drop_recipe_comments.sql

SET SERVEROUTPUT ON

BEGIN
  EXECUTE IMMEDIATE '
    CREATE TABLE recipe_made_it (
      made_it_id   VARCHAR2(50)    PRIMARY KEY,
      recipe_id    VARCHAR2(50)    NOT NULL,
      user_id      VARCHAR2(50)    NOT NULL,
      image_url    VARCHAR2(2000),
      caption      VARCHAR2(2000),
      created_at   TIMESTAMP       DEFAULT SYSTIMESTAMP NOT NULL,
      CONSTRAINT fk_made_it_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(recipe_id) ON DELETE CASCADE,
      CONSTRAINT fk_made_it_user   FOREIGN KEY (user_id)   REFERENCES users(user_id)   ON DELETE CASCADE
    )';
  DBMS_OUTPUT.PUT_LINE('recipe_made_it oluşturuldu.');
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE = -955 THEN
      DBMS_OUTPUT.PUT_LINE('recipe_made_it zaten var — atlandı.');
    ELSE RAISE;
    END IF;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'CREATE INDEX idx_made_it_recipe ON recipe_made_it(recipe_id, created_at DESC)';
  DBMS_OUTPUT.PUT_LINE('idx_made_it_recipe oluşturuldu.');
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE = -955 THEN
      DBMS_OUTPUT.PUT_LINE('idx_made_it_recipe zaten var — atlandı.');
    ELSE RAISE;
    END IF;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE recipe_made_it MODIFY caption VARCHAR2(2000)';
  DBMS_OUTPUT.PUT_LINE('caption sütunu güncellendi.');
EXCEPTION
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('caption: ' || SQLERRM);
END;
/

SELECT table_name FROM user_tables ORDER BY table_name;
