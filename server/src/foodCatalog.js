/** Doğrulanmış görseller + İngilizce prompt (AI için). Yeni öğe eklerken buraya veya data.js en alanına ekle. */

export function slugify(text) {
  return String(text)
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

export const FOOD_CATALOG = {
  "category:hizli-kolay": {
    en: "quick easy homemade pasta meal on a plate",
    image: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=600&q=80",
  },
  "category:turk-mutfagi": {
    en: "Turkish home cooking feast with rice kebap and meze",
    image: "https://images.unsplash.com/photo-1604908177525-077988dc6da7?w=600&q=80",
  },
  "category:italyan": {
    en: "Italian pasta with tomato sauce and basil on a plate",
    image: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=600&q=80",
  },
  "category:japon": {
    en: "Japanese sushi platter with chopsticks and soy sauce",
    image: "https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=600&q=80",
  },
  "category:kore": {
    en: "Korean bibimbap bowl with vegetables and egg",
    image: "https://images.unsplash.com/photo-1498654896293-37aacf113fd9?w=600&q=80",
  },
  "category:hint": {
    en: "Indian curry with rice and naan bread",
    image: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&q=80",
  },
  "category:meksika": {
    en: "Mexican tacos with salsa and lime",
    image: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=600&q=80",
  },
  "category:vegan": {
    en: "colorful vegan buddha bowl with greens",
    image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80",
  },
  "category:kahvalti": {
    en: "Turkish breakfast spread with eggs cheese olives",
    image: "https://images.unsplash.com/photo-1525351484163-7529414344d8?w=600&q=80",
  },
  "category:tatli": {
    en: "homemade dessert cake slice on a plate",
    image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&q=80",
  },
  "category:uzak-dogu": {
    en: "Asian ramen noodles bowl with chopsticks",
    image: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=600&q=80",
  },
  "category:vejetaryen": {
    en: "fresh vegetarian salad bowl with vegetables",
    image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80",
  },
  "category:aksam-yemegi": {
    en: "Turkish family dinner table with rice and main dish",
    image: "https://images.unsplash.com/photo-1604908177525-077988dc6da7?w=600&q=80",
  },
  "category:corba": {
    en: "Turkish red lentil soup mercimek corbasi in a bowl",
    image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&q=80",
  },
  "category:ogrenci": {
    en: "simple budget student meal pasta in a pan",
    image: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=600&q=80",
  },
  "ingredient:mercimek": {
    en: "dry red lentils in a wooden bowl",
    image: "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&q=80",
  },
  "ingredient:tavuk": {
    en: "raw chicken breast fillet on cutting board",
    image: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=600&q=80",
  },
  "ingredient:makarna": {
    en: "dry spaghetti pasta bundle",
    image: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=600&q=80",
  },
  "ingredient:yumurta": {
    en: "fresh brown eggs in a bowl",
    image: "https://images.unsplash.com/photo-1525351484163-7529414344d8?w=600&q=80",
  },
  "ingredient:bulgur": {
    en: "dry bulgur wheat grains in a bowl",
    image: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&q=80",
  },
  "ingredient:patates": {
    en: "fresh raw potatoes",
    image: "https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=600&q=80",
  },
  "ingredient:ton-baligi": {
    en: "canned tuna fish in olive oil",
    image: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b2a2?w=600&q=80",
  },
  "ingredient:yogurt": {
    en: "thick Turkish yogurt in a clay bowl",
    image: "https://images.unsplash.com/photo-1488477181941-7818cec05468?w=600&q=80",
  },
  "dish:mercimek-corbasi": {
    en: "Turkish mercimek corbasi lentil soup with lemon in white bowl",
    image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&q=80",
  },
  "dish:salcali-makarna": {
    en: "Turkish salcali makarna pasta with tomato sauce",
    image: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=600&q=80",
  },
  "dish:tavuk-pilav": {
    en: "Turkish tavuk pilav chicken with rice on a plate",
    image: "https://images.unsplash.com/photo-1604908177525-077988dc6da7?w=600&q=80",
  },
  "dish:omlet": {
    en: "fluffy cheese omelette on a white plate",
    image: "https://images.unsplash.com/photo-1525351484163-7529414344d8?w=600&q=80",
  },
  "dish:kisir": {
    en: "Turkish kisir bulgur salad with parsley and tomato",
    image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80",
  },
  "dish:kofte": {
    en: "Turkish kofte meatballs with rice and salad",
    image: "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=600&q=80",
  },
  "dish:pilav": {
    en: "Turkish butter rice pilav in a bowl",
    image: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600&q=80",
  },
  "dish:salata": {
    en: "fresh Turkish shepherd salad with tomato cucumber",
    image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80",
  },
};

export function catalogKey(kind, name) {
  return `${kind}:${slugify(name)}`;
}

export function lookupFood(kind, name, enHint = "") {
  const key = catalogKey(kind, name);
  const entry = FOOD_CATALOG[key];
  if (entry) return { ...entry, key };

  const en = enHint || name;
  return {
    key,
    en,
    image: null,
  };
}
