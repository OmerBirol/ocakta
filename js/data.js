const CATEGORIES = {
  all: { id: "all", label: "Tümü", emoji: "", color: "#c45c26" },
  // Durum / amaç
  ogrenci: { id: "ogrenci", label: "Öğrenci için", emoji: "", color: "#4a7c59" },
  misafir: { id: "misafir", label: "Misafir için", emoji: "", color: "#9b59b6" },
  kendim: { id: "kendim", label: "Kendim için", emoji: "", color: "#3498db" },
  butce: { id: "butce", label: "Düşük bütçe", emoji: "", color: "#e67e22" },
  hizli: { id: "hizli", label: "Hızlı", emoji: "", color: "#e74c3c" },
  sporcu: { id: "sporcu", label: "Sporcu", emoji: "", color: "#16a085" },
  mealprep: { id: "mealprep", label: "Meal prep", emoji: "", color: "#8e44ad" },
  cocuk: { id: "cocuk", label: "Çocuk dostu", emoji: "", color: "#f39c12" },
  // Mutfak / coğrafya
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
  // Diyet / niş
  vejetaryen: { id: "vejetaryen", label: "Vejetaryen", emoji: "", color: "#2ecc71" },
  vegan: { id: "vegan", label: "Vegan", emoji: "", color: "#27ae60" },
  glutensiz: { id: "glutensiz", label: "Glutensiz", emoji: "", color: "#b7950b" },
  // Yemek tipi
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

/** Tarif ekleme select'inde gruplu gösterim */
const CATEGORY_GROUPS = [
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

/** Başlık / açıklama / malzemeden kategori önerisi (kullanıcı değiştirebilir) */
function suggestCategoryFromText(title = "", description = "", ingredients = []) {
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

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&q=80";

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

function isPlaceholderRecipeImage(url) {
  if (!url || !String(url).trim()) return true;
  return String(url).includes("photo-1546069901-ba9599a7e63c");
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

function resolveRecipeDisplayImage(recipe) {
  const img = recipe?.image || "";
  if (img && !isPlaceholderRecipeImage(img)) return img;
  if (recipe?.title) return recipeTilePath(recipe.title);
  return DEFAULT_IMAGE;
}

/** Türkçe isim → dosya adı (Gemini'den kaydettiğin JPG'ler için) */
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

function categoryImagePath(slug) {
  return `images/categories/${slug}.png`;
}

function tileImagePath(kind, name) {
  return `images/tiles/${kind}-${slugifyTile(name)}.png`;
}

const SEED_USERS = [
  { id: "user-elif", email: "elif@ocakta.com", displayName: "Elif", username: "elif_mutfak", bannerColor: "#4a7c59", avatarEmoji: "👩‍🍳", bio: "Öğrenci evi pratik tarifleri" },
  { id: "user-mehmet", email: "mehmet@ocakta.com", displayName: "Mehmet", username: "mehmet_firin", bannerColor: "#9b59b6", avatarEmoji: "👨‍🍳", bio: "Misafir sofrası uzmanı" },
  { id: "user-can", email: "can@ocakta.com", displayName: "Can", username: "can_hizli", bannerColor: "#3498db", avatarEmoji: "🧑‍🍳", bio: "Tek kişilik hızlı yemekler" },
  { id: "user-zeynep", email: "zeynep@ocakta.com", displayName: "Zeynep", username: "zeynep_corbaci", bannerColor: "#e67e22", avatarEmoji: "👩‍🍳", bio: "Ekonomik ve doyurucu çorbalar" },
  { id: "user-deniz", email: "deniz@ocakta.com", displayName: "Deniz", username: "deniz_fit", bannerColor: "#16a085", avatarEmoji: "💪", bio: "Sporcu beslenmesi & salatalar" },
  { id: "user-selin", email: "selin@ocakta.com", displayName: "Selin", username: "selin_sofra", bannerColor: "#c45c26", avatarEmoji: "🍳", bio: "Aile yemekleri ve ana yemekler" },
  { id: "user-burak", email: "burak@ocakta.com", displayName: "Burak", username: "burak_gym", bannerColor: "#2c3e50", avatarEmoji: "🏋️", bio: "Protein odaklı antrenman yemekleri" },
  { id: "user-ece", email: "ece@ocakta.com", displayName: "Ece", username: "ece_kahvalti", bannerColor: "#e74c3c", avatarEmoji: "🥣", bio: "Sağlıklı kahvaltı tarifleri" },
  { id: "user-onur", email: "onur@ocakta.com", displayName: "Onur", username: "onur_mealprep", bannerColor: "#8e44ad", avatarEmoji: "📦", bio: "Meal prep & haftalık plan" },
];

const HOME_QUICK_CATS = [
  { label: "Hızlı & Kolay", category: "hizli", slug: "hizli-kolay" },
  { label: "Türk Mutfağı", category: "turk", slug: "turk-mutfagi" },
  { label: "İtalyan", category: "italyan", slug: "italyan" },
  { label: "Japon", category: "japon", slug: "japon" },
  { label: "Kore", category: "kore", slug: "kore" },
  { label: "Hint", category: "hint", slug: "hint" },
  { label: "Meksika", category: "meksika", slug: "meksika" },
  { label: "Vegan", category: "vegan", slug: "vegan" },
  { label: "Kahvaltı", category: "kahvalti", slug: "kahvalti" },
  { label: "Tatlı", category: "tatli", slug: "tatli" },
];

const HOME_INGREDIENTS = [
  { name: "Mercimek", query: "mercimek", fallback: "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&q=80" },
  { name: "Tavuk", query: "tavuk", fallback: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=600&q=80" },
  { name: "Makarna", query: "makarna", fallback: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=600&q=80" },
  { name: "Yumurta", query: "yumurta", fallback: "https://images.unsplash.com/photo-1525351484163-7529414344d8?w=600&q=80" },
  { name: "Bulgur", query: "bulgur", fallback: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&q=80" },
  { name: "Patates", query: "patates", fallback: "https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=600&q=80" },
  { name: "Ton Balığı", query: "ton", fallback: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b2a2?w=600&q=80" },
  { name: "Yoğurt", query: "yoğurt", fallback: "https://images.unsplash.com/photo-1488477181941-7818cec05468?w=600&q=80" },
];

const HOME_DISHES = [
  { name: "Mercimek Çorbası", query: "mercimek çorbası", fallback: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&q=80" },
  { name: "Salçalı Makarna", query: "makarna", fallback: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=600&q=80" },
  { name: "Tavuk Pilav", query: "tavuk pilav", fallback: "https://images.unsplash.com/photo-1604908177525-077988dc6da7?w=600&q=80" },
  { name: "Omlet", query: "omlet", fallback: "https://images.unsplash.com/photo-1525351484163-7529414344d8?w=600&q=80" },
  { name: "Kısır", query: "kısır", fallback: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80" },
  { name: "Köfte", query: "köfte", fallback: "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=600&q=80" },
  { name: "Pilav", query: "pilav", fallback: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&q=80" },
  { name: "Salata", query: "salata", fallback: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80" },
];

const TRENDING_KEYWORDS = [
  { label: "sushi", category: "japon" },
  { label: "kimchi", category: "kore" },
  { label: "pasta", category: "italyan" },
  { label: "tacos", category: "meksika" },
  { label: "curry", category: "hint" },
  { label: "vegan", category: "vegan" },
  { label: "glutensiz", category: "glutensiz" },
  { label: "kahvaltı", category: "kahvalti" },
  { label: "mangal", category: "mangal" },
  { label: "tatlı", category: "tatli" },
];

const SEED_RECIPES = [
  {
    id: "seed-1",
    title: "Salçalı Makarna",
    author: "Elif",
    authorId: "user-elif",
    image: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=800&q=80",
    category: "italyan",
    prepTime: 5,
    cookTime: 15,
    servings: 2,
    budget: 35,
    likes: 124,
    ingredients: [
      "200 g makarna",
      "2 yemek kaşığı salça",
      "2 yemek kaşığı sıvı yağ",
      "1 diş sarımsak",
      "Tuz, karabiber",
      "İsteğe bağlı: pul biber",
    ],
    steps: [
      "Makarnayı tuzlu suda haşlayın.",
      "Tavada yağı ısıtın, ezilmiş sarımsağı kavurun.",
      "Salçayı ekleyip 1-2 dk kavurun.",
      "Haşlanmış makarnayı süzüp tavaya alın, karıştırın.",
      "Baharatlarla tatlandırıp servis edin.",
    ],
    tip: "Üzerine rendelenmiş kaşar ekleyerek daha doyurucu yapabilirsin.",
    createdAt: "2026-06-20T18:00:00.000Z",
  },
  {
    id: "seed-2",
    title: "Fırında Tavuk But",
    author: "Mehmet",
    authorId: "user-mehmet",
    image: "https://images.unsplash.com/photo-1598103442097-8b74394b95c6?w=800&q=80",
    category: "firin",
    prepTime: 15,
    cookTime: 45,
    servings: 4,
    budget: 180,
    likes: 89,
    ingredients: [
      "4 adet tavuk but",
      "3 yemek kaşığı zeytinyağı",
      "2 yemek kaşığı yoğurt",
      "1 tatlı kaşığı kırmızı biber",
      "1 tatlı kaşığı kekik",
      "Tuz",
      "2 adet patates (dilim)",
    ],
    steps: [
      "Tavukları yoğurt ve baharatlarla marine edin, 30 dk bekletin.",
      "Patatesleri tepsiye dizin, üzerine tavukları yerleştirin.",
      "200°C fırında 40-45 dk pişirin.",
      "Son 10 dk ızgarayı açarak üzerini kızartın.",
    ],
    tip: "Yanına yoğurtlu cacık çok yakışır.",
    createdAt: "2026-06-19T12:00:00.000Z",
  },
  {
    id: "seed-3",
    title: "Tek Kişilik Omlet",
    author: "Can",
    authorId: "user-can",
    image: "https://images.unsplash.com/photo-1525351484163-7529414344d8?w=800&q=80",
    category: "kahvalti",
    prepTime: 3,
    cookTime: 5,
    servings: 1,
    budget: 25,
    likes: 67,
    ingredients: [
      "2 adet yumurta",
      "1 tatlı kaşığı tereyağı",
      "Tuz, karabiber",
      "İsteğe bağlı: kaşar peyniri",
    ],
    steps: [
      "Yumurtaları çırpın, tuz ve karabiber ekleyin.",
      "Tavada tereyağını eritin.",
      "Yumurtayı dökün, kaşar varsa serpin.",
      "Kısık ateşte pişirin, katlayarak servis edin.",
    ],
    tip: "5 dakikada hazır, akşam yorgunluğuna birebir.",
    createdAt: "2026-06-21T07:30:00.000Z",
  },
  {
    id: "seed-4",
    title: "Mercimek Çorbası",
    author: "Zeynep",
    authorId: "user-zeynep",
    image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=800&q=80",
    category: "corba",
    prepTime: 10,
    cookTime: 25,
    servings: 4,
    budget: 40,
    likes: 203,
    ingredients: [
      "1 su bardağı kırmızı mercimek",
      "1 adet soğan",
      "1 yemek kaşığı salça",
      "2 yemek kaşığı sıvı yağ",
      "6 su bardağı su",
      "Tuz, kimyon",
      "Limon (servis)",
    ],
    steps: [
      "Soğanı yağda kavurun, salçayı ekleyin.",
      "Yıkanmış mercimeği ve suyu ilave edin.",
      "25 dk kaynatın, blenderdan geçirin.",
      "Tuz ve kimyonla tatlandırın.",
      "Limonla servis edin.",
    ],
    tip: "Dondurucuda 2 hafta saklanır, öğrenci evi için kurtarıcı.",
    createdAt: "2026-06-18T17:00:00.000Z",
  },
  {
    id: "seed-5",
    title: "Ton Balıklı Salata",
    author: "Deniz",
    authorId: "user-deniz",
    image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&q=80",
    category: "deniz",
    prepTime: 10,
    cookTime: 0,
    servings: 2,
    budget: 55,
    likes: 45,
    ingredients: [
      "1 kutu ton balığı",
      "1 adet marul",
      "1 adet domates",
      "1 adet salatalık",
      "2 yemek kaşığı zeytinyağı",
      "Limon suyu, tuz",
    ],
    steps: [
      "Sebzeleri doğrayın.",
      "Ton balığını süzüp ekleyin.",
      "Zeytinyağı ve limonla karıştırın.",
      "Hemen servis edin.",
    ],
    tip: "Pişirme yok, 10 dakikada hazır.",
    createdAt: "2026-06-22T12:00:00.000Z",
  },
  {
    id: "seed-6",
    title: "Kıymalı Patates Oturtma",
    author: "Selin",
    authorId: "user-selin",
    image: "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=800&q=80",
    category: "turk",
    prepTime: 20,
    cookTime: 40,
    servings: 6,
    budget: 220,
    likes: 156,
    ingredients: [
      "500 g kıyma",
      "4 adet patates",
      "2 adet soğan",
      "2 yemek kaşığı salça",
      "Sıvı yağ, tuz, karabiber",
      "1 su bardağı sıcak su",
    ],
    steps: [
      "Kıymayı soğanla kavurun, salça ve baharat ekleyin.",
      "Patatesleri dilimleyip kıymanın üzerine dizin.",
      "Sıcak suyu ekleyip kısık ateşte 35-40 dk pişirin.",
    ],
    tip: "Misafir sofrasında ana yemek olarak mükemmel.",
    createdAt: "2026-06-17T19:00:00.000Z",
  },
  {
    id: "seed-7",
    title: "Fırında Tavuk Göğsü ve Sebze",
    author: "Burak",
    authorId: "user-burak",
    image: "https://images.unsplash.com/photo-1604908177525-077988dc6da7?w=800&q=80",
    category: "firin",
    prepTime: 10,
    cookTime: 25,
    servings: 2,
    budget: 120,
    likes: 98,
    ingredients: [
      "2 adet tavuk göğsü",
      "1 adet brokoli",
      "1 adet kabak",
      "2 yemek kaşığı zeytinyağı",
      "Tuz, karabiber, kekik",
      "1 limon",
    ],
    steps: [
      "Tavuk göğslerini baharat ve limonla marine edin.",
      "Sebzeleri iri parçalar halinde doğrayın.",
      "Fırın tepsisine tavuk ve sebzeleri dizin, zeytinyağı gezdirin.",
      "200°C fırında 22-25 dk pişirin.",
    ],
    tip: "Antrenman sonrası için ideal: yüksek protein, düşük yağ. 4 porsiyon yapıp buzdolabında saklayabilirsin.",
    createdAt: "2026-06-21T20:00:00.000Z",
  },
  {
    id: "seed-8",
    title: "Yulaflı Protein Kahvaltısı",
    author: "Ece",
    authorId: "user-ece",
    image: "https://images.unsplash.com/photo-1517673400267-025144010407?w=800&q=80",
    category: "kahvalti",
    prepTime: 5,
    cookTime: 5,
    servings: 1,
    budget: 45,
    likes: 72,
    ingredients: [
      "1/2 su bardağı yulaf",
      "1 su bardağı süt (veya badem sütü)",
      "1 adet yumurta",
      "1 ölçek protein tozu (isteğe bağlı)",
      "1 yemek kaşığı fıstık ezmesi",
      "Muz dilimleri",
    ],
    steps: [
      "Yulaf ve sütü tencerede 4-5 dk kaynatın.",
      "Ocaktan alınca çırpılmış yumurtayı ekleyip karıştırın.",
      "Protein tozu varsa ilave edin.",
      "Kaseye alın, üzerine fıstık ezmesi ve muz ekleyin.",
    ],
    tip: "Sabah antrenmanından önce enerji, sonrasında kas onarımı için harika.",
    createdAt: "2026-06-22T07:00:00.000Z",
  },
  {
    id: "seed-9",
    title: "Tavuklu Bulgur Pilavı",
    author: "Onur",
    authorId: "user-onur",
    image: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=800&q=80",
    category: "turk",
    prepTime: 15,
    cookTime: 20,
    servings: 3,
    budget: 95,
    likes: 134,
    ingredients: [
      "300 g tavuk göğsü (küp doğranmış)",
      "1 su bardağı bulgur",
      "2 su bardağı su",
      "1 adet soğan",
      "2 yemek kaşığı zeytinyağı",
      "Tuz, karabiber, pul biber",
    ],
    steps: [
      "Tavukları zeytinyağında soteleyin.",
      "Soğanı ekleyip kavurun.",
      "Bulgur ve suyu ilave edin.",
      "Kısık ateşte suyunu çekene kadar pişirin.",
      "10 dk dinlendirip servis edin.",
    ],
    tip: "Meal prep için 3 günlük porsiyon yap. Her öğünde protein + kompleks karbonhidrat.",
    createdAt: "2026-06-20T12:00:00.000Z",
  },
];
