/** Girdi doğrulama ve güvenli kırpma yardımcıları */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ID_RE = /^[a-zA-Z0-9_-]+$/;

export function clipString(value, maxLen, fallback = "") {
  const s = String(value ?? fallback).trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

export function clipArray(arr, maxItems = 50, maxItemLen = 500) {
  if (!Array.isArray(arr)) return [];
  return arr
    .slice(0, maxItems)
    .map((item) => clipString(item, maxItemLen))
    .filter(Boolean);
}

export function isValidEmail(email) {
  const e = clipString(email, 254);
  return e.length >= 5 && e.length <= 254 && EMAIL_RE.test(e);
}

export function isValidId(id) {
  const s = String(id || "");
  return s.length >= 1 && s.length <= 80 && ID_RE.test(s);
}

export function isValidCategory(category) {
  if (!category || category === "all") return true;
  return VALID_CATEGORIES.has(category);
}

export function clientError(e, fallback = "Sunucu hatası.") {
  if (process.env.NODE_ENV !== "production" && e?.message) return e.message;
  return fallback;
}

export function parseIntBounded(value, { min = 0, max = 999999, fallback = 0 } = {}) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function parseFloatBounded(value, { min = 0, max = 999999, fallback = 0 } = {}) {
  const n = parseFloat(value);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

const VALID_CATEGORIES = new Set([
  "all",
  "ogrenci",
  "misafir",
  "kendim",
  "butce",
  "hizli",
  "sporcu",
  "mealprep",
  "cocuk",
  "turk",
  "anadolu",
  "italyan",
  "fransiz",
  "yunan",
  "ispanyol",
  "meksika",
  "amerikan",
  "akdeniz",
  "ortadogu",
  "balkani",
  "uzakdogu",
  "japon",
  "kore",
  "cin",
  "hint",
  "tay",
  "vejetaryen",
  "vegan",
  "glutensiz",
  "kahvalti",
  "corba",
  "deniz",
  "mangal",
  "firin",
  "sokak",
  "atistirmalik",
  "tatli",
  "icecek",
]);

export function validateRegisterBody(body = {}) {
  const registerMethod = body.registerMethod === "phone" ? "phone" : "email";
  const password = String(body.password || "");
  const displayName = clipString(body.displayName, 80);
  const username = clipString(body.username, 30);
  const kvkkAccepted = Boolean(body.kvkkAccepted);

  if (!kvkkAccepted) {
    return { ok: false, error: "Kayıt için KVKK aydınlatma metnini kabul etmelisin." };
  }
  if (password.length < 6) {
    return { ok: false, error: "Şifre en az 6 karakter olmalı." };
  }
  if (password.length > 128) {
    return { ok: false, error: "Şifre en fazla 128 karakter olabilir." };
  }
  if (displayName.length < 2) {
    return { ok: false, error: "Görünen ad en az 2 karakter olmalı." };
  }

  if (registerMethod === "phone") {
    const phoneRaw = clipString(body.phone, 20);
    const digits = phoneRaw.replace(/\D/g, "");
    let phone = digits;
    if (digits.startsWith("0") && digits.length === 11) phone = `9${digits}`;
    else if (digits.length === 10 && digits.startsWith("5")) phone = `90${digits}`;
    else if (digits.startsWith("90") && digits.length === 12) phone = digits;
    if (!/^905\d{9}$/.test(phone)) {
      return { ok: false, error: "Geçerli bir cep telefonu numarası gir (örn. 05xx xxx xx xx)." };
    }
    return { ok: true, data: { registerMethod, phone, password, displayName, username } };
  }

  const email = clipString(body.email, 254).toLowerCase();
  if (!isValidEmail(email)) {
    return { ok: false, error: "Geçerli bir e-posta adresi gir." };
  }
  return { ok: true, data: { registerMethod, email, password, displayName, username } };
}

export function validateLoginBody(body = {}) {
  const login = clipString(body.login || body.email, 254).toLowerCase();
  const password = String(body.password || "");
  if (!login || !password) {
    return { ok: false, error: "E-posta/telefon ve şifre gerekli." };
  }
  if (password.length > 128) {
    return { ok: false, error: "Geçersiz istek." };
  }
  const digits = login.replace(/\D/g, "");
  const isPhone = /^905\d{9}$/.test(digits) || /^05\d{9}$/.test(digits) || /^5\d{9}$/.test(digits);
  if (isPhone) {
    let phone = digits;
    if (phone.startsWith("0")) phone = `9${phone}`;
    else if (phone.length === 10) phone = `90${phone}`;
    return { ok: true, data: { loginType: "phone", phone, password } };
  }
  return { ok: true, data: { loginType: "email", email: login, password } };
}

export function validateChatMessage(message, history) {
  const msg = clipString(message, 2000);
  if (!msg) return { ok: false, error: "Mesaj gerekli" };
  if (msg.length < 1) return { ok: false, error: "Mesaj gerekli" };

  const safeHistory = Array.isArray(history)
    ? history.slice(-10).filter((h) => {
        if (!h || typeof h !== "object") return false;
        const role = h.role === "user" || h.role === "assistant" ? h.role : null;
        const content = clipString(h.content, 2000);
        return role && content;
      }).map((h) => ({ role: h.role, content: clipString(h.content, 2000) }))
    : [];

  return { ok: true, data: { message: msg, history: safeHistory } };
}

export function normalizeCategoryList(data = {}) {
  const raw = [];
  if (Array.isArray(data.categories) && data.categories.length) {
    for (const item of data.categories.slice(0, 8)) {
      if (typeof item === "string") {
        const s = clipString(item, 80);
        if (s) raw.push(s);
      } else if (item && typeof item === "object") {
        raw.push({
          id: clipString(item.id || "", 50) || undefined,
          label: clipString(item.label || item.id || "", 80),
          emoji: clipString(item.emoji || "", 16),
          color: clipString(item.color || "", 20),
        });
      }
    }
  } else if (data.category) {
    raw.push(clipString(data.category, 80));
  }
  // Tekilleştir (string veya id)
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const key = typeof item === "string" ? item : item.id || item.label;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function validateRecipePayload(data = {}) {
  const title = clipString(data.title, 200);
  if (title.length < 2) {
    return { ok: false, error: "Tarif başlığı en az 2 karakter olmalı." };
  }

  const categories = normalizeCategoryList(data);
  const first = categories[0];
  const category =
    (typeof first === "string" ? first : first?.id || first?.label) ||
    (VALID_CATEGORIES.has(data.category) ? data.category : "turk");
  const status = data.status === "DRAFT" ? "DRAFT" : "PUBLISHED";

  return {
    ok: true,
    data: {
      ...data,
      title,
      description: clipString(data.description, 5000),
      tip: clipString(data.tip, 1000),
      image: clipString(data.image, 2_000_000), // base64 üst sınırı
      category,
      categories: categories.length ? categories : [category],
      status,
      prepTime: parseIntBounded(data.prepTime, { min: 0, max: 1440, fallback: 0 }),
      cookTime: parseIntBounded(data.cookTime, { min: 0, max: 1440, fallback: 0 }),
      servings: parseIntBounded(data.servings, { min: 1, max: 100, fallback: 1 }),
      budget: parseFloatBounded(data.budget, { min: 0, max: 100000, fallback: 0 }),
      ingredients: clipArray(data.ingredients, 80, 300),
      steps: clipArray(data.steps, 50, 2000),
      isPrivate: Boolean(data.isPrivate) || status === "DRAFT",
    },
  };
}

export function validateSearchQuery(q, maxLen = 120) {
  return clipString(q, maxLen);
}

export function validateReportBody(body = {}) {
  const reason = clipString(body.reason, 60);
  const details = clipString(body.details, 1000);
  if (!reason) return { ok: false, error: "Şikayet sebebi gerekli." };
  return { ok: true, data: { reason, details } };
}

export function validateProfileUpdate(body = {}) {
  return {
    ok: true,
    data: {
      displayName: body.displayName != null ? clipString(body.displayName, 80) : undefined,
      username: body.username != null ? clipString(body.username, 30) : undefined,
      bio: body.bio != null ? clipString(body.bio, 500) : undefined,
      bannerColor: body.bannerColor != null ? clipString(body.bannerColor, 20) : undefined,
      avatarEmoji: body.avatarEmoji != null ? clipString(body.avatarEmoji, 8) : undefined,
    },
  };
}
