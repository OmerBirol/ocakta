# Ocakta

Evde yemek yapanların tarif paylaşım platformu.

## Hızlı başlangıç

```powershell
copy server\.env.example server\.env
npm --prefix server install
npm run dev
```

Tarayıcı: **http://localhost:5000**

> `npm run dev` komutu repo kökünden backend'i (`server`) başlatır.

> Eski `python -m http.server 3000` yöntemini kullanmayın — API ve görseller `:5000` üzerinden sunulur.

## Oracle veritabanı kurulumu

Oracle XE kurulu olmalı (`sqlplus` erişilebilir).

### 1. Kullanıcı oluştur (SYSTEM ile)

```bash
sqlplus system/SIFREN@localhost:1521:XE @database/01_create_user.sql
```

### 2. Tabloları oluştur (ocakta ile)

```bash
sqlplus ocakta/ocakta123@localhost:1521:XE @database/02_schema.sql
```

### 3. Örnek veri (isteğe bağlı)

```bash
sqlplus ocakta/ocakta123@localhost:1521:XE @database/03_seed.sql
```

### Tablolar

| Tablo | Açıklama |
|-------|----------|
| `users` | Kullanıcılar |
| `recipes` | Tarifler (taslak/yayınlanan) |
| `recipe_ingredients` | Malzemeler (sıralı) |
| `recipe_steps` | Adımlar (numaralı) |
| `user_follows` | Takip ilişkileri |
| `user_saved_recipes` | Kaydedilen tarifler |
| `user_cooked_recipes` | Pişirilen tarifler |
| `user_liked_recipes` | Beğenilen tarifler |

## Backend API (Node.js + Express + Oracle) — ana sunucu

```bash
cd server
copy .env.example .env
npm install
npm run dev
```

API: http://localhost:5000/api/health

## Sayfalar

- `index.html` — Ana sayfa (Cookpad tarzı)
- `explore.html` — Tarif keşfet
- `add.html` — Tarif oluştur (Cookpad editör)
- `login.html` — Giriş
- `profile.html` — Profil
- `collection.html` — Koleksiyonum
