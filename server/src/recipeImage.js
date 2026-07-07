import fs from "fs";
import path from "path";
import { FOOD_CATALOG, lookupFood } from "./foodCatalog.js";
import { getOrCreateTileImage, PUBLIC_TILES_DIR, ensureTilesDir } from "./tileImages.js";

const PLACEHOLDER_IMAGE_IDS = ["photo-1546069901-ba9599a7e63c"];

export function isPlaceholderRecipeImage(url) {
  if (!url || !String(url).trim()) return true;
  const u = String(url).trim();
  return PLACEHOLDER_IMAGE_IDS.some((id) => u.includes(id));
}

function catalogImagePool() {
  return [...new Set(Object.values(FOOD_CATALOG).map((entry) => entry.image).filter(Boolean))];
}

function hashPick(pool, seed) {
  if (!pool.length) return "";
  let hash = 0;
  const s = String(seed || "yemek");
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return pool[hash % pool.length];
}

function normalizeStoredImage(url) {
  const u = String(url || "").trim();
  if (!u) return "";
  if (u.includes("/api/tiles/files/")) {
    const file = u.split("/api/tiles/files/")[1]?.split("?")[0];
    if (file) return `images/tiles/${file}`;
  }
  return u;
}

export async function resolveRecipeImageUrl(image, title) {
  const normalized = normalizeStoredImage(image);
  if (!isPlaceholderRecipeImage(normalized)) {
    return normalized;
  }

  const dishName = String(title || "yemek").trim() || "yemek";
  ensureTilesDir();

  try {
    const tile = await getOrCreateTileImage("dish", dishName);
    if (tile.fileName) {
      const pubPath = path.join(PUBLIC_TILES_DIR, tile.fileName);
      if (fs.existsSync(pubPath)) {
        return `images/tiles/${tile.fileName}`;
      }
    }
  } catch (err) {
    console.warn(`Recipe image tile (${dishName}):`, err.message);
  }

  const catalog = lookupFood("dish", dishName);
  if (catalog?.image) return catalog.image;

  return hashPick(catalogImagePool(), dishName);
}
