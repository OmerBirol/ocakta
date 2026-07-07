const DEFAULT_API = "http://192.168.8.39:5000/api";

export function getApiBase() {
  const url = process.env.EXPO_PUBLIC_API_URL || DEFAULT_API;
  return url.replace(/\/$/, "");
}

export function getApiOrigin() {
  return getApiBase().replace(/\/api$/, "");
}

export function resolveMediaUrl(path) {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const origin = getApiOrigin();
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

const PLACEHOLDER_IMAGE_ID = "photo-1546069901-ba9599a7e63c";

const RECIPE_IMAGE_POOL = [
  "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&q=80",
  "https://images.unsplash.com/photo-1604908177525-077988dc6da7?w=600&q=80",
  "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=600&q=80",
  "https://images.unsplash.com/photo-1525351484163-7529414344d8?w=600&q=80",
  "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&q=80",
  "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80",
  "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=600&q=80",
  "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=600&q=80",
];

function slugifyTile(name) {
  return String(name)
    .toLocaleLowerCase("tr-TR")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function isPlaceholderRecipeImage(url) {
  if (!url || !String(url).trim()) return true;
  return String(url).includes(PLACEHOLDER_IMAGE_ID);
}

function recipeTilePath(title) {
  return `images/tiles/v2-dish-${slugifyTile(title)}.jpg`;
}

function hashImageForTitle(title) {
  let hash = 0;
  const s = String(title || "yemek");
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return RECIPE_IMAGE_POOL[hash % RECIPE_IMAGE_POOL.length];
}

export function resolveRecipeImage(recipe) {
  const img = recipe?.image || "";
  if (img && !isPlaceholderRecipeImage(img)) return resolveMediaUrl(img);
  if (recipe?.title) return resolveMediaUrl(recipeTilePath(recipe.title));
  return hashImageForTitle(recipe?.title || "yemek");
}

export const COLORS = {
  primary: "#c45c26",
  primarySoft: "#f3e3d6",
  background: "#faf7f2",
  card: "#ffffff",
  text: "#2c241c",
  muted: "#6b5f54",
  border: "#e8dfd4",
  danger: "#c0392b",
  success: "#16a085",
};

export const CATEGORIES = {
  all: { id: "all", label: "Tümü", emoji: "✨", color: "#c45c26" },
  ogrenci: { id: "ogrenci", label: "Öğrenci için", emoji: "📚", color: "#4a7c59" },
  misafir: { id: "misafir", label: "Misafir için", emoji: "🎉", color: "#9b59b6" },
  kendim: { id: "kendim", label: "Kendim için", emoji: "🧘", color: "#3498db" },
  butce: { id: "butce", label: "Düşük bütçe", emoji: "💰", color: "#e67e22" },
  hizli: { id: "hizli", label: "Hızlı", emoji: "⚡", color: "#e74c3c" },
  sporcu: { id: "sporcu", label: "Sporcu", emoji: "💪", color: "#16a085" },
};

export const CATEGORY_LIST = Object.values(CATEGORIES);

export const COLLECTION_TABS = [
  { id: "all", label: "Tümü" },
  { id: "liked", label: "Beğendiklerim" },
  { id: "cooked", label: "Pişirdiklerim" },
  { id: "yours", label: "Tariflerim" },
  { id: "drafts", label: "Taslaklar" },
  { id: "private", label: "Özel" },
];

export const SORT_OPTIONS = [
  { id: "newest", label: "En yeni" },
  { id: "popular", label: "Popüler" },
  { id: "fast", label: "En hızlı" },
  { id: "cheap", label: "En ucuz" },
];

export function categoryBadge(categoryId) {
  return CATEGORIES[categoryId] || null;
}
