-- Faz 10: Chatbot sohbet kayıtları
-- sqlplus ocakta/ocakta123@localhost:1521:XE @database/14_chat_messages.sql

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
);

CREATE INDEX idx_chat_messages_user ON chat_messages(user_id);
CREATE INDEX idx_chat_messages_created ON chat_messages(created_at DESC);
