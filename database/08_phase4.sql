-- Faz 4: alışveriş listesi, bildirimler, kalori
-- cd server  →  npm run migrate:phase4

SET SERVEROUTPUT ON

BEGIN
  EXECUTE IMMEDIATE '
    CREATE TABLE user_shopping_items (
      item_id    VARCHAR2(50)  PRIMARY KEY,
      user_id    VARCHAR2(50)  NOT NULL,
      content    VARCHAR2(500) NOT NULL,
      recipe_id  VARCHAR2(50),
      is_checked NUMBER(1)     DEFAULT 0 CHECK (is_checked IN (0, 1)),
      created_at TIMESTAMP     DEFAULT SYSTIMESTAMP NOT NULL,
      CONSTRAINT fk_shop_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
      CONSTRAINT fk_shop_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(recipe_id) ON DELETE SET NULL
    )';
  DBMS_OUTPUT.PUT_LINE('user_shopping_items oluşturuldu.');
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE = -955 THEN DBMS_OUTPUT.PUT_LINE('user_shopping_items zaten var.');
  ELSE RAISE; END IF;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'CREATE INDEX idx_shop_user ON user_shopping_items(user_id, is_checked, created_at DESC)';
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE = -955 THEN NULL; ELSE RAISE; END IF;
END;
/

BEGIN
  EXECUTE IMMEDIATE '
    CREATE TABLE notifications (
      notification_id VARCHAR2(50) PRIMARY KEY,
      user_id         VARCHAR2(50) NOT NULL,
      actor_id        VARCHAR2(50),
      recipe_id       VARCHAR2(50),
      type            VARCHAR2(30) NOT NULL,
      message         VARCHAR2(500),
      read_at         TIMESTAMP,
      created_at      TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
      CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
      CONSTRAINT fk_notif_actor FOREIGN KEY (actor_id) REFERENCES users(user_id) ON DELETE SET NULL,
      CONSTRAINT fk_notif_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(recipe_id) ON DELETE SET NULL
    )';
  DBMS_OUTPUT.PUT_LINE('notifications oluşturuldu.');
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE = -955 THEN DBMS_OUTPUT.PUT_LINE('notifications zaten var.');
  ELSE RAISE; END IF;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'CREATE INDEX idx_notif_user ON notifications(user_id, created_at DESC)';
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE = -955 THEN NULL; ELSE RAISE; END IF;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE recipes ADD calories_est NUMBER(6) DEFAULT 0';
  DBMS_OUTPUT.PUT_LINE('calories_est eklendi.');
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE = -1430 THEN DBMS_OUTPUT.PUT_LINE('calories_est zaten var.');
  ELSE RAISE; END IF;
END;
/

SELECT table_name FROM user_tables WHERE table_name IN ('USER_SHOPPING_ITEMS', 'NOTIFICATIONS') ORDER BY table_name;
