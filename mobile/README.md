# Ocakta Mobil (React Native + Expo)

Ayrı native mobil uygulama. Mevcut `server/` API'sini kullanır.

## Gereksinimler

- Node.js
- Telefonda **Expo Go** uygulaması
- Bilgisayar ve telefon **aynı Wi-Fi**'da
- `server/` çalışıyor olmalı (`npm start`)

## Kurulum

```powershell
cd mobile
copy .env.example .env
npm install
```

`.env` içindeki IP'yi kendi bilgisayarının yerel IP'si yap:

```env
EXPO_PUBLIC_API_URL=http://192.168.x.x:5000/api
```

IP öğrenmek için:

```powershell
ipconfig
```

## Çalıştırma

1. Backend'i başlat:

```powershell
cd ..\server
npm start
```

2. Mobil uygulamayı başlat:

```powershell
cd ..\mobile
npm start
```

3. Terminalde çıkan **QR kodu** Expo Go ile okut.

## Demo giriş

- `elif@ocakta.com` / `ocakta123`

## Sorun giderme

- **Network request failed** → IP yanlış veya telefon farklı Wi-Fi'da.
- **API hatası** → Oracle + `server` çalışıyor mu kontrol et.
- Windows güvenlik duvarı 5000 portunu engelliyorsa izin ver.
