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
  all: { id: "all", label: "Tümü", emoji: "", color: "#c45c26" },
  ogrenci: { id: "ogrenci", label: "Öğrenci için", emoji: "", color: "#4a7c59" },
  misafir: { id: "misafir", label: "Misafir için", emoji: "", color: "#9b59b6" },
  kendim: { id: "kendim", label: "Kendim için", emoji: "", color: "#3498db" },
  butce: { id: "butce", label: "Düşük bütçe", emoji: "", color: "#e67e22" },
  hizli: { id: "hizli", label: "Hızlı", emoji: "", color: "#e74c3c" },
  sporcu: { id: "sporcu", label: "Sporcu", emoji: "", color: "#16a085" },
  mealprep: { id: "mealprep", label: "Meal prep", emoji: "", color: "#8e44ad" },
  cocuk: { id: "cocuk", label: "Çocuk dostu", emoji: "", color: "#f39c12" },
  turk: { id: "turk", label: "Türk mutfağı", emoji: "", color: "#c0392b" },
  anadolu: { id: "anadolu", label: "Anadolu", emoji: "", color: "#a0522d" },
  italyan: { id: "italyan", label: "İtalyan", emoji: "", color: "#27ae60" },
  fransiz: { id: "fransiz", label: "Fransız", emoji: "", color: "#5dade2" },
  yunan: { id: "yunan", label: "Yunan", emoji: "", color: "#2980b9" },
  ispanyol: { id: "ispanyol", label: "İspanyol", emoji: "", color: "#e74c3c" },
  meksika: { id: "meksika", label: "Meksika", emoji: "", color: "#e67e22" },
  amerikan: { id: "amerikan", label: "Amerikan", emoji: "", color: "#34495e" },
  akdeniz: { id: "akdeniz", label: "Akdeniz", emoji: "", color: "#1abc9c" },
  ortadogu: { id: "ortadogu", label: "Orta Doğu", emoji: "", color: "#d4a017" },
  balkani: { id: "balkani", label: "Balkan", emoji: "", color: "#7d3c98" },
  uzakdogu: { id: "uzakdogu", label: "Uzak Doğu", emoji: "", color: "#d35400" },
  japon: { id: "japon", label: "Japon", emoji: "", color: "#e74c3c" },
  kore: { id: "kore", label: "Kore", emoji: "", color: "#c0392b" },
  cin: { id: "cin", label: "Çin", emoji: "", color: "#f1c40f" },
  hint: { id: "hint", label: "Hint", emoji: "", color: "#e67e22" },
  tay: { id: "tay", label: "Tayland", emoji: "", color: "#16a085" },
  vejetaryen: { id: "vejetaryen", label: "Vejetaryen", emoji: "", color: "#2ecc71" },
  vegan: { id: "vegan", label: "Vegan", emoji: "", color: "#27ae60" },
  glutensiz: { id: "glutensiz", label: "Glutensiz", emoji: "", color: "#b7950b" },
  kahvalti: { id: "kahvalti", label: "Kahvaltı", emoji: "", color: "#f5b041" },
  corba: { id: "corba", label: "Çorba", emoji: "", color: "#cd6155" },
  deniz: { id: "deniz", label: "Deniz ürünleri", emoji: "", color: "#2471a3" },
  mangal: { id: "mangal", label: "Mangal / BBQ", emoji: "", color: "#922b21" },
  firin: { id: "firin", label: "Fırın", emoji: "", color: "#a04000" },
  sokak: { id: "sokak", label: "Sokak lezzeti", emoji: "", color: "#d35400" },
  atistirmalik: { id: "atistirmalik", label: "Atıştırmalık", emoji: "", color: "#af7ac5" },
  tatli: { id: "tatli", label: "Tatlı", emoji: "", color: "#e91e63" },
  icecek: { id: "icecek", label: "İçecek", emoji: "", color: "#5dade2" },
};

export const CATEGORY_GROUPS = [
  {
    label: "Mutfak",
    ids: ["turk", "anadolu", "italyan", "fransiz", "yunan", "ispanyol", "meksika", "amerikan", "akdeniz", "ortadogu", "balkani", "uzakdogu", "japon", "kore", "cin", "hint", "tay"],
  },
  {
    label: "Yemek tipi",
    ids: ["kahvalti", "corba", "deniz", "mangal", "firin", "sokak", "atistirmalik", "tatli", "icecek"],
  },
  {
    label: "Diyet",
    ids: ["vejetaryen", "vegan", "glutensiz", "sporcu"],
  },
  {
    label: "Durum",
    ids: ["hizli", "butce", "ogrenci", "misafir", "kendim", "mealprep", "cocuk"],
  },
];

export const CATEGORY_LIST = Object.values(CATEGORIES);

/** Başlık / açıklama / malzemeden kategori önerisi */
export function suggestCategoryFromText(title = "", description = "", ingredients = []) {
  const text = `${title} ${description} ${Array.isArray(ingredients) ? ingredients.join(" ") : ""}`
    .toLocaleLowerCase("tr-TR");

  const rules = [
    { id: "japon", keys: ["sushi", "ramen", "miso", "tempura", "teriyaki", "udon", "sashimi", "japon"] },
    { id: "kore", keys: ["kimchi", "bibimbap", "bulgogi", "tteokbokki", "kore", "gochujang"] },
    { id: "cin", keys: ["dim sum", "wonton", "chow mein", "kung pao", "çin", "cin mutfak"] },
    { id: "hint", keys: ["curry", "masala", "tandoori", "naan", "biryani", "dal", "hint"] },
    { id: "tay", keys: ["pad thai", "tom yum", "green curry", "thai", "tayland"] },
    { id: "italyan", keys: ["pasta", "pizza", "risotto", "lasagna", "lazanya", "pesto", "carbonara", "italyan", "makarna"] },
    { id: "meksika", keys: ["taco", "burrito", "quesadilla", "guacamole", "nachos", "meksika"] },
    { id: "fransiz", keys: ["croissant", "ratatouille", "crepe", "crêpe", "souffle", "fransız", "fransiz"] },
    { id: "yunan", keys: ["moussaka", "musakka", "tzatziki", "souvlaki", "yunan", "feta"] },
    { id: "ispanyol", keys: ["paella", "tapas", "gazpacho", "churro", "ispanyol"] },
    { id: "amerikan", keys: ["burger", "hamburger", "hot dog", "bbq ribs", "amerikan"] },
    { id: "ortadogu", keys: ["falafel", "hummus", "humus", "shawarma", "şavurma", "kebab", "kebap"] },
    { id: "balkani", keys: ["börek", "borek", "cevapi", "balkan"] },
    { id: "anadolu", keys: ["mantı", "manti", "çiğ köfte", "lahmacun", "pide", "kısır", "kisir", "imam bayıldı"] },
    { id: "turk", keys: ["pilav", "köfte", "kofte", "dolma", "sarma", "güveç", "guvec", "türk", "turk"] },
    { id: "akdeniz", keys: ["akdeniz", "zeytinyağlı", "zeytinyagli"] },
    { id: "uzakdogu", keys: ["noodle", "wok", "stir fry", "uzak doğu", "uzakdogu", "asia"] },
    { id: "tatli", keys: ["tatlı", "tatli", "kek", "pasta dilim", "brownie", "cheesecake", "baklava", "sütlaç", "sutlac", "dondurma", "kurabiye"] },
    { id: "corba", keys: ["çorba", "corba", "soup"] },
    { id: "kahvalti", keys: ["kahvaltı", "kahvalti", "omlet", "menemen", "pancake", "yulaf"] },
    { id: "deniz", keys: ["balık", "balik", "karides", "somon", "ton balığı", "midye", "kalamar", "deniz"] },
    { id: "mangal", keys: ["mangal", "ızgara", "izgara", "bbq", "şiş", "sis kebap"] },
    { id: "firin", keys: ["fırın", "firin", "fırında", "firinda"] },
    { id: "sokak", keys: ["dürüm", "durum", "tost", "simit", "sokak"] },
    { id: "icecek", keys: ["smoothie", "limonata", "çay", "kahve", "içecek", "icecek", "shake"] },
    { id: "vegan", keys: ["vegan"] },
    { id: "vejetaryen", keys: ["vejetaryen", "vegetarian", "etsiz"] },
    { id: "glutensiz", keys: ["glutensiz", "gluten-free", "gluten free"] },
    { id: "sporcu", keys: ["protein", "sporcu", "fit", "meal prep"] },
    { id: "mealprep", keys: ["mealprep", "meal prep", "hazırlık"] },
  ];

  for (const rule of rules) {
    if (rule.keys.some((k) => text.includes(k))) return rule.id;
  }
  return null;
}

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
  { id: "quick", label: "En hızlı" },
  { id: "cheap", label: "En ucuz" },
];

export function categoryBadge(categoryId) {
  return CATEGORIES[categoryId] || null;
}
