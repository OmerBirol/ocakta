import fs from "fs";
import https from "https";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { lookupFood, slugify } from "./foodCatalog.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const TILES_DIR = path.join(__dirname, "..", "data", "tiles");
export const PUBLIC_TILES_DIR = path.join(__dirname, "..", "..", "images", "tiles");
const CACHE_VERSION = "v2";

function env(name, fallback = "") {
  const v = process.env[name] ?? fallback;
  return typeof v === "string" ? v.replace(/^["']|["']$/g, "") : v;
}

export function tileFileName(kind, name) {
  return `${CACHE_VERSION}-${kind}-${slugify(name)}.jpg`;
}

export function tileCachePath(kind, name) {
  return path.join(TILES_DIR, tileFileName(kind, name));
}

export function publicTilePath(kind, name) {
  return path.join(PUBLIC_TILES_DIR, tileFileName(kind, name));
}

export function ensureTilesDir() {
  fs.mkdirSync(TILES_DIR, { recursive: true });
  fs.mkdirSync(PUBLIC_TILES_DIR, { recursive: true });
}

function downloadWithNode(url, insecure = false) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith("https") ? https : http;
    const req = lib.get(
      url,
      {
        rejectUnauthorized: !insecure,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; Ocakta/1.0)",
          Accept: "image/*,*/*;q=0.8",
        },
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          downloadWithNode(res.headers.location, insecure).then(resolve).catch(reject);
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => resolve(Buffer.concat(chunks)));
      }
    );
    req.on("error", reject);
  });
}

async function downloadImage(url) {
  try {
    const buffer = await downloadWithNode(url, false);
    if (buffer.length < 500) throw new Error("File too small");
    return buffer;
  } catch (err) {
    const certIssue =
      err.code === "SELF_SIGNED_CERT_IN_CHAIN" ||
      err.message?.includes("certificate") ||
      err.message?.includes("CERT");
    if (!certIssue) throw err;
    const buffer = await downloadWithNode(url, true);
    if (buffer.length < 500) throw new Error("File too small");
    return buffer;
  }
}

function buildGeminiPrompt(kind, enName) {
  if (kind === "ingredient") {
    return `Single ingredient food photo: ${enName}. Realistic, sharp focus, natural light, white or wooden background. No text, no people, no watermark.`;
  }
  if (kind === "dish") {
    return `Turkish homemade dish: ${enName}. Realistic food photography, served on plate or bowl, appetizing, overhead angle. No text, no watermark.`;
  }
  return `Turkish home cooking scene: ${enName}. Realistic, warm kitchen light, cozy. No text, no watermark.`;
}

function extractImageBuffer(data) {
  const parts = data.candidates?.[0]?.content?.parts || [];
  const imagePart = parts.find((part) => part.inlineData?.data);
  if (!imagePart) return null;
  return Buffer.from(imagePart.inlineData.data, "base64");
}

async function generateWithGemini(prompt) {
  const apiKey = env("GEMINI_API_KEY");
  if (!apiKey) return null;

  const model = env("GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini: ${res.status} ${errText.slice(0, 300)}`);
  }

  return extractImageBuffer(await res.json());
}

async function saveToCache(kind, name, buffer) {
  ensureTilesDir();
  const fileName = tileFileName(kind, name);
  fs.writeFileSync(tileCachePath(kind, name), buffer);
  fs.writeFileSync(publicTilePath(kind, name), buffer);
  return fileName;
}

async function cacheFromUrl(kind, name, imageUrl) {
  if (fs.existsSync(tileCachePath(kind, name))) {
    return tileFileName(kind, name);
  }
  const buffer = await downloadImage(imageUrl);
  return saveToCache(kind, name, buffer);
}

export async function getOrCreateTileImage(kind, name, enHint = "") {
  ensureTilesDir();
  const food = lookupFood(kind, name, enHint);
  const fileName = tileFileName(kind, name);

  if (fs.existsSync(tileCachePath(kind, name))) {
    return { cached: true, fileName, source: "cache" };
  }

  if (!env("GEMINI_API_KEY")) {
    return { cached: false, fileName: null, source: "none" };
  }

  const prompt = buildGeminiPrompt(kind, food.en);
  const buffer = await generateWithGemini(prompt);
  if (!buffer) throw new Error(`Gemini returned no image for ${kind}/${name}`);

  const saved = await saveToCache(kind, name, buffer);
  return { cached: false, fileName: saved, source: "gemini" };
}

export const TILE_WARM_ITEMS = [
  { kind: "category", name: "Hızlı & Kolay" },
  { kind: "category", name: "Türk Mutfağı" },
  { kind: "category", name: "İtalyan" },
  { kind: "category", name: "Japon" },
  { kind: "category", name: "Kore" },
  { kind: "category", name: "Hint" },
  { kind: "category", name: "Meksika" },
  { kind: "category", name: "Vegan" },
  { kind: "category", name: "Kahvaltı" },
  { kind: "category", name: "Tatlı" },
  { kind: "ingredient", name: "Mercimek" },
  { kind: "ingredient", name: "Tavuk" },
  { kind: "ingredient", name: "Makarna" },
  { kind: "ingredient", name: "Yumurta" },
  { kind: "ingredient", name: "Bulgur" },
  { kind: "ingredient", name: "Patates" },
  { kind: "ingredient", name: "Ton Balığı" },
  { kind: "ingredient", name: "Yoğurt" },
  { kind: "dish", name: "Mercimek Çorbası" },
  { kind: "dish", name: "Salçalı Makarna" },
  { kind: "dish", name: "Tavuk Pilav" },
  { kind: "dish", name: "Omlet" },
  { kind: "dish", name: "Kısır" },
  { kind: "dish", name: "Köfte" },
  { kind: "dish", name: "Pilav" },
  { kind: "dish", name: "Salata" },
];

export async function warmCatalogTiles(baseUrl) {
  ensureTilesDir();
  let ok = 0;
  let fail = 0;

  for (const item of TILE_WARM_ITEMS) {
    try {
      await getOrCreateTileImage(item.kind, item.name);
      ok += 1;
    } catch (err) {
      fail += 1;
      console.warn(`Tile warm failed (${item.kind}/${item.name}):`, err.message);
    }
  }

  console.log(`Tile cache: ${ok} ready, ${fail} failed → ${baseUrl}/api/tiles/files/`);
  return { ok, fail };
}

export async function resolveTileItems(items, baseUrl) {
  const results = [];

  for (const item of items) {
    const kind = item.kind || "dish";
    const name = item.name || item.label || "yemek";
    const enHint = item.en || "";

    try {
      const tile = await getOrCreateTileImage(kind, name, enHint);
      const localPath = tile.fileName ? path.join(TILES_DIR, tile.fileName) : null;
      const localUrl =
        tile.fileName && localPath && fs.existsSync(localPath)
          ? `${baseUrl}/api/tiles/files/${tile.fileName}`
          : null;
      const fallback = item.image || lookupFood(kind, name, enHint).image || null;

      results.push({
        ...item,
        image: localUrl || fallback,
        generated: Boolean(localUrl && !tile.cached),
        source: localUrl ? tile.source : "catalog-url",
      });
    } catch (err) {
      console.error(`Tile image failed (${kind}/${name}):`, err.message);
      results.push({
        ...item,
        image: item.image || lookupFood(kind, name, enHint).image || null,
        generated: false,
        source: "fallback",
        error: err.message,
      });
    }
  }

  return results;
}
