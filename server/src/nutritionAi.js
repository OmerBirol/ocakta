/** Gemini ile malzeme listesinden porsiyon başı kalori tahmini */

const cache = new Map();
const CACHE_MAX = 200;

function env(name, fallback = "") {
  const v = process.env[name] ?? fallback;
  return typeof v === "string" ? v.replace(/^["']|["']$/g, "") : v;
}

function cacheKey(payload) {
  return JSON.stringify(payload);
}

function trimCache() {
  if (cache.size <= CACHE_MAX) return;
  const first = cache.keys().next().value;
  cache.delete(first);
}

function parseJsonObject(text) {
  const raw = String(text || "").trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1].trim() : raw;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export async function estimateCaloriesWithAi({ title = "", ingredients = [], servings = 1 }) {
  const apiKey = env("GEMINI_API_KEY");
  if (!apiKey) return null;

  const list = (Array.isArray(ingredients) ? ingredients : [])
    .map((line) => String(line || "").trim())
    .filter(Boolean);
  if (!list.length) return null;

  const servingsN = Math.max(1, Number(servings) || 1);
  const key = cacheKey({ title, list, servings: servingsN });
  if (cache.has(key)) return cache.get(key);

  const model = env("GEMINI_NUTRITION_MODEL", "gemini-2.0-flash");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const prompt = `Sen Türk mutfağı beslenme uzmanısın. Malzeme miktarlarını dikkate alarak TÜM malzemelerin toplam enerjisini hesapla, porsiyon sayısına böl.

Tarif: ${title || "İsimsiz"}
Porsiyon: ${servingsN}
Malzemeler:
${list.map((l, i) => `${i + 1}. ${l}`).join("\n")}

Örnek: 200g kuşbaşı et + 1 su bardağı pilav + 1 tatlı kaşığı tereyağ ≈ 650 kcal, 49g protein, 53g karbonhidrat, 25g yağ (1 porsiyon).

Yalnızca geçerli JSON:
{"calories":<porsiyon başı kcal>,"protein":<gram>,"carbs":<gram>,"fat":<gram>}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 256 },
      }),
    });

    if (!res.ok) return null;

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
    const parsed = parseJsonObject(text);
    if (!parsed || typeof parsed.calories !== "number") return null;

    const result = {
      caloriesPerServing: clamp(parsed.calories, 50, 1500),
      protein: clamp(parsed.protein || parsed.calories * 0.18, 0, 200),
      carbs: clamp(parsed.carbs || parsed.calories * 0.45, 0, 300),
      fat: clamp(parsed.fat || parsed.calories * 0.25, 0, 200),
    };

    cache.set(key, result);
    trimCache();
    return result;
  } catch {
    return null;
  }
}
