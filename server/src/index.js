import dotenv from "dotenv";
import http from "http";
import { createApp } from "./app.js";

dotenv.config();

const DEFAULT_JWT = "ocakta-dev-secret-change-in-production";
if (
  process.env.NODE_ENV === "production" &&
  (!process.env.JWT_SECRET || process.env.JWT_SECRET === DEFAULT_JWT)
) {
  console.error("HATA: Production ortamında JWT_SECRET ayarlanmalı (.env)");
  process.exit(1);
}

const app = createApp();
const PORT = parseInt(process.env.PORT || "5000", 10);
const HOST = process.env.HOST || "0.0.0.0";

app.listen(PORT, HOST, () => {
  const baseUrl = `http://localhost:${PORT}`;
  console.log(`Ocakta → ${baseUrl}`);
  console.log(`API → ${baseUrl}/api/health`);
  if (HOST === "0.0.0.0") {
    console.log(`Ag erisimi → http://<bilgisayar-ip>:${PORT}/api/health`);
  }

  const LEGACY_PORT = 3000;
  if (PORT !== LEGACY_PORT) {
    http
      .createServer((req, res) => {
        const host = (req.headers.host || "localhost").split(":")[0];
        const target = `http://${host}:${PORT}${req.url || "/"}`;
        res.writeHead(302, { Location: target, "Cache-Control": "no-store" });
        res.end();
      })
      .listen(LEGACY_PORT, () => {
        console.log(`Eski adres yönlendirmesi → http://localhost:${LEGACY_PORT} → :${PORT}`);
      })
      .on("error", (err) => {
        if (err.code === "EADDRINUSE") {
          console.warn(`Port ${LEGACY_PORT} dolu — :${PORT} kullanın`);
        } else {
          console.warn(`Port ${LEGACY_PORT} yönlendirmesi açılamadı:`, err.message);
        }
      });
  }
});
