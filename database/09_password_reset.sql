-- Faz 5: şifre sıfırlama tokenları
-- cd server  →  npm run migrate:phase5

SET SERVEROUTPUT ON

BEGIN
  EXECUTE IMMEDIATE '
    CREATE TABLE password_reset_tokens (
      token_id    VARCHAR2(50)  PRIMARY KEY,
      user_id     VARCHAR2(50)  NOT NULL,
      token_hash  VARCHAR2(128) NOT NULL,
      expires_at  TIMESTAMP     NOT NULL,
      used_at     TIMESTAMP,
      created_at  TIMESTAMP     DEFAULT SYSTIMESTAMP NOT NULL,
      CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    )';
  DBMS_OUTPUT.PUT_LINE('password_reset_tokens oluşturuldu.');
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE = -955 THEN DBMS_OUTPUT.PUT_LINE('password_reset_tokens zaten var.');
  ELSE RAISE; END IF;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'CREATE INDEX idx_reset_user ON password_reset_tokens(user_id, created_at DESC)';
EXCEPTION WHEN OTHERS THEN
  IF SQLCODE = -955 THEN NULL; ELSE RAISE; END IF;
END;
/
