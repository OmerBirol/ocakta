-- 1) SYSTEM veya SYS olarak çalıştır (SID: XE)
-- sqlplus system/sifren@localhost:1521:XE

CREATE USER ocakta IDENTIFIED BY ocakta123
  DEFAULT TABLESPACE users
  TEMPORARY TABLESPACE temp
  QUOTA UNLIMITED ON users;

GRANT CONNECT, RESOURCE TO ocakta;
GRANT CREATE VIEW TO ocakta;
GRANT CREATE SEQUENCE TO ocakta;

-- İsteğe bağlı: daha geniş yetkiler
-- GRANT UNLIMITED TABLESPACE TO ocakta;

PROMPT Ocakta kullanıcısı oluşturuldu. Şimdi 02_schema.sql dosyasını ocakta kullanıcısı ile çalıştır.
