import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { TILES_DIR, PUBLIC_TILES_DIR, ensureTilesDir } from "./tileImages.js";
import { UPLOADS_DIR, ensureUploadsDir } from "./uploads.js";
import apiRouter from "./routes/api.js";
import { globalLimiter } from "./middleware/rateLimit.js";

function resolveCorsOrigin() {
  if (process.env.NODE_ENV !== "production") return true;
  const origins = new Set([
    "http://localhost:5000",
    "http://127.0.0.1:5000",
  ]);
  const appUrl = (process.env.APP_URL || "").replace(/\/$/, "");
  if (appUrl) origins.add(appUrl);
  return [...origins];
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.join(__dirname, "../..");

const LIVE_JS_FILES = new Set([
  "api.js",
  "auth.js",
  "app.js",
  "add.js",
  "data.js",
  "pantry.js",
  "home.js",
  "store.js",
  "profile.js",
  "recipe.js",
  "bootstrap.js",
  "nutrition-client.js",
  "settings.js",
  "sidebar.js",
  "collection.js",
  "config.js",
  "chatbot.js",
]);

const SITEMAP_PATHS = ["", "explore.html", "login.html", "register.html", "forgot-password.html"];

export function createApp() {
  const app = express();

  app.use(cors({ origin: resolveCorsOrigin() }));
  app.use(express.json({ limit: "10mb" }));
  app.use("/api", globalLimiter);
  ensureTilesDir();
  ensureUploadsDir();

  app.use("/api/tiles/files", express.static(TILES_DIR, { maxAge: "7d" }));
  app.use("/images/tiles", express.static(PUBLIC_TILES_DIR, { maxAge: "7d" }));
  app.use("/images/uploads", express.static(UPLOADS_DIR, { maxAge: "7d" }));

  app.use(apiRouter);

  app.use("/css", express.static(path.join(ROOT_DIR, "css"), { maxAge: "1h" }));
  app.use("/js", (req, res, next) => {
    if (LIVE_JS_FILES.has(path.basename(req.path))) {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
    }
    next();
  });
  app.use("/js", express.static(path.join(ROOT_DIR, "js"), { maxAge: "0" }));
  app.use("/images", express.static(path.join(ROOT_DIR, "images"), { maxAge: "7d" }));

  app.get("/manifest.webmanifest", (_req, res) => {
    res.sendFile(path.join(ROOT_DIR, "manifest.webmanifest"));
  });
  app.get("/sw.js", (_req, res) => {
    res.type("application/javascript");
    res.sendFile(path.join(ROOT_DIR, "sw.js"));
  });
  app.get("/sitemap.xml", (req, res) => {
    const base = (process.env.APP_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
    const urls = SITEMAP_PATHS.map((p) => {
      const loc = p ? `${base}/${p}` : `${base}/`;
      return `<url><loc>${loc}</loc><changefreq>weekly</changefreq><priority>${p ? "0.8" : "1.0"}</priority></url>`;
    }).join("");
    res.type("application/xml").send(
      `<?xml version="1.0" encoding="UTF-8"?>` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
    );
  });

  app.use(express.static(ROOT_DIR, { extensions: ["html"], index: "index.html" }));

  return app;
}
