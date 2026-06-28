-- Mevcut veritabanında emoji sütununu genişlet (bir kez çalıştır)
-- ocakta veya C##OCAKTA bağlantısında

ALTER TABLE users MODIFY (avatar_emoji VARCHAR2(50 CHAR));

PROMPT avatar_emoji sütunu güncellendi. Şimdi 03_seed.sql dosyasını tekrar çalıştır.
