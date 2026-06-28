/** Malzeme satırlarından kalori ve makro tahmini (kcal / porsiyon) */

import { estimateCaloriesWithAi } from "./nutritionAi.js";

/** kcal / protein / carbs / fat — değerler 100g (veya 100ml) başına */
const FOODS = [
  { words: ["kus basi", "kuşbaşı", "kuş başı"], kcal100: 150, protein100: 22, carbs100: 0, fat100: 6, defaultG: 100 },
  { words: ["zeytinyağ", "zeytin yag"], kcal100: 884, protein100: 0, carbs100: 0, fat100: 100, defaultG: 15 },
  { words: ["tereyağ", "tereyag"], kcal100: 717, protein100: 0, carbs100: 0, fat100: 81, defaultG: 7 },
  { words: ["ayçiçek", "kanola", "sıvı yağ"], kcal100: 884, protein100: 0, carbs100: 0, fat100: 100, defaultG: 15 },
  { words: ["pilav"], kcal100: 167, protein100: 2.8, carbs100: 29, fat100: 3.9, defaultG: 180, cupG: 180 },
  { words: ["ekmek", "somun", "lavaş"], kcal100: 265, protein100: 9, carbs100: 49, fat100: 3.2, defaultG: 50 },
  { words: ["un"], kcal100: 364, protein100: 10, carbs100: 76, fat100: 1, defaultG: 100 },
  { words: ["makarna", "spagetti"], kcal100: 131, protein100: 5, carbs100: 25, fat100: 1.1, defaultG: 80 },
  { words: ["bulgur"], kcal100: 83, protein100: 3, carbs100: 19, fat100: 0.2, defaultG: 80 },
  { words: ["pirinç", "pirinc", "basmati"], kcal100: 130, protein100: 2.7, carbs100: 28, fat100: 0.3, defaultG: 80 },
  { words: ["tavuk", "hindi"], kcal100: 165, protein100: 31, carbs100: 0, fat100: 3.6, defaultG: 120 },
  { words: ["kıyma", "kiyma", "köfte", "kofte"], kcal100: 250, protein100: 17, carbs100: 0, fat100: 20, defaultG: 100 },
  { words: ["dana", "kuzu"], kcal100: 250, protein100: 26, carbs100: 0, fat100: 15, defaultG: 100 },
  { words: ["et"], kcal100: 200, protein100: 26, carbs100: 0, fat100: 10, defaultG: 100 },
  { words: ["yumurta"], kcal100: 155, protein100: 13, carbs100: 1.1, fat100: 11, defaultG: 55, perPiece: 55 },
  { words: ["peynir", "kaşar", "kasar", "lor", "beyaz peynir"], kcal100: 300, protein100: 22, carbs100: 2, fat100: 23, defaultG: 50 },
  { words: ["süt"], kcal100: 42, protein100: 3.4, carbs100: 5, fat100: 1, defaultG: 200 },
  { words: ["krema"], kcal100: 340, protein100: 2, carbs100: 3, fat100: 36, defaultG: 50 },
  { words: ["yoğurt", "yogurt"], kcal100: 59, protein100: 10, carbs100: 3.6, fat100: 0.4, defaultG: 150 },
  { words: ["mercimek"], kcal100: 116, protein100: 9, carbs100: 20, fat100: 0.4, defaultG: 80 },
  { words: ["nohut", "fasulye", "barbunya"], kcal100: 120, protein100: 8, carbs100: 20, fat100: 0.5, defaultG: 80 },
  { words: ["patates"], kcal100: 77, protein100: 2, carbs100: 17, fat100: 0.1, defaultG: 150 },
  { words: ["domates", "salatalık", "salatalik"], kcal100: 18, protein100: 0.9, carbs100: 3.9, fat100: 0.2, defaultG: 100 },
  { words: ["biber", "soğan", "sogan", "sarımsak", "sarimsak"], kcal100: 40, protein100: 1.5, carbs100: 9, fat100: 0.2, defaultG: 50 },
  { words: ["muz", "elma", "çilek", "cilek", "meyve"], kcal100: 52, protein100: 0.3, carbs100: 14, fat100: 0.2, defaultG: 100 },
  { words: ["şeker", "seker", "bal", "reçel", "recel"], kcal100: 387, protein100: 0, carbs100: 100, fat100: 0, defaultG: 20 },
  { words: ["ton balık", "ton balik", "somon", "balık", "balik"], kcal100: 130, protein100: 22, carbs100: 0, fat100: 4, defaultG: 100 },
  { words: ["ceviz", "fındık", "findik", "badem"], kcal100: 600, protein100: 15, carbs100: 18, fat100: 54, defaultG: 30 },
  { words: ["çikolata", "cikolata", "kakao"], kcal100: 546, protein100: 5, carbs100: 60, fat100: 31, defaultG: 30 },
  { words: ["salça", "salca"], kcal100: 82, protein100: 1.8, carbs100: 19, fat100: 0.2, defaultG: 20 },
  { words: ["tuz", "karabiber", "baharat"], kcal100: 0, protein100: 0, carbs100: 0, fat100: 0, defaultG: 2 },
];

const DEFAULT_GRAMS = 40;
const DEFAULT_PER_100G = { kcal100: 120, protein100: 5, carbs100: 15, fat100: 5 };

function normalizeText(line) {
  return String(line)
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c");
}

function parseNumber(raw) {
  if (!raw) return 1;
  const t = String(raw).trim().toLowerCase();
  if (t === "yarim" || t === "yarım") return 0.5;
  if (t.includes("ceyrek") || t.includes("çeyrek")) return 0.25;
  if (t.includes("/")) {
    const [a, b] = t.split("/").map((x) => parseFloat(x.replace(",", ".")));
    if (a && b) return a / b;
  }
  const n = parseFloat(t.replace(",", "."));
  return Number.isFinite(n) ? n : 1;
}

function extractLeadingAmount(text) {
  const m = text.match(/^(\d+[.,]?\d*|\d*\s*\/\s*\d+|yarim|yarım|ceyrek|çeyrek)\s*/i);
  if (!m) return { amount: 1, rest: text };
  return { amount: parseNumber(m[0]), rest: text.slice(m[0].length).trim() };
}

function gramsFromLine(text, food = null) {
  const norm = normalizeText(text);
  const { amount, rest } = extractLeadingAmount(norm);

  if (/^(g|gr|gram)\b/.test(rest)) return amount;
  if (/^(ml)\b/.test(rest)) return amount;

  const kg = rest.match(/(\d+[.,]?\d*)\s*kg\b/);
  if (kg) return parseNumber(kg[1]) * 1000;

  const g = rest.match(/(\d+[.,]?\d*)\s*(g|gr|gram)\b/);
  if (g) return parseNumber(g[1]);

  const ml = rest.match(/(\d+[.,]?\d*)\s*ml\b/);
  if (ml) return parseNumber(ml[1]);

  const lt = rest.match(/(\d+[.,]?\d*)\s*(lt|l|litre)\b/);
  if (lt) return parseNumber(lt[1]) * 1000;

  if (/\b(yemek kasigi|yemek kaşığı|yk)\b/.test(rest)) return amount * 15;
  if (/\b(tatli kasigi|tatlı kaşığı|tk)\b/.test(rest)) return amount * 7;
  if (/\b(cay kasigi|çay kaşığı|çk|ck)\b/.test(rest)) return amount * 5;
  if (/\b(su bardagi|su bardağı|bardak)\b/.test(rest)) {
    if (food?.cupG) return amount * food.cupG;
    return amount * 200;
  }
  if (/\b(kase|kâse)\b/.test(rest)) return amount * 250;
  if (/\b(dilim)\b/.test(rest)) return amount * 30;
  if (/\b(demet)\b/.test(rest)) return amount * 25;
  if (/\b(adet|tane)\b/.test(rest)) return null;

  if (/^\d+[.,]?\d*$/.test(norm.trim())) return parseNumber(norm) * 10;

  return null;
}

function matchFood(text) {
  const norm = normalizeText(text);
  for (const food of FOODS) {
    if (food.words.some((w) => norm.includes(normalizeText(w)))) return food;
  }
  return null;
}

function resolveGrams(line, food) {
  const norm = normalizeText(line);
  let g = gramsFromLine(norm, food);

  if (g == null && food?.perPiece && /\b(adet|tane)\b/.test(norm)) {
    const { amount } = extractLeadingAmount(norm);
    g = amount * food.perPiece;
  }
  if (g == null && food) g = food.defaultG;
  if (g == null) g = DEFAULT_GRAMS;
  return g;
}

function scaleNutrients(per100, grams) {
  const factor = grams / 100;
  return {
    kcal: (per100.kcal100 / 100) * grams,
    protein: per100.protein100 * factor,
    carbs: per100.carbs100 * factor,
    fat: per100.fat100 * factor,
  };
}

function lineNutrients(line) {
  const text = String(line).trim();
  if (!text) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };

  const food = matchFood(text);
  const grams = resolveGrams(text, food);

  if (food) return scaleNutrients(food, grams);
  return scaleNutrients(DEFAULT_PER_100G, grams);
}

function sumNutrients(ingredients) {
  return ingredients.reduce(
    (acc, line) => {
      const n = lineNutrients(line);
      acc.kcal += n.kcal;
      acc.protein += n.protein;
      acc.carbs += n.carbs;
      acc.fat += n.fat;
      return acc;
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

function perServing(totals, servings) {
  const div = Math.max(1, Number(servings) || 1);
  const calories = Math.round(totals.kcal / div);
  return {
    calories: Math.max(50, Math.min(1500, calories)),
    protein: Math.round(totals.protein / div),
    carbs: Math.round(totals.carbs / div),
    fat: Math.round(totals.fat / div),
  };
}

export function estimateNutritionHeuristic(ingredients = [], servings = 1) {
  const list = (Array.isArray(ingredients) ? ingredients : [])
    .map((line) => String(line || "").trim())
    .filter(Boolean);
  if (!list.length) {
    return { calories: 0, protein: 0, carbs: 0, fat: 0 };
  }
  return perServing(sumNutrients(list), servings);
}

export function estimateCaloriesHeuristic(ingredients = [], servings = 1) {
  return estimateNutritionHeuristic(ingredients, servings).calories;
}

/** @deprecated */
export function estimateCalories(ingredients, servings) {
  return estimateCaloriesHeuristic(ingredients, servings);
}

export function buildNutritionObject({ calories, protein, carbs, fat, source = "heuristic" }) {
  const kcal = Math.max(0, Number(calories) || 0);
  return {
    calories: kcal,
    protein: Math.round(Number(protein) || 0),
    carbs: Math.round(Number(carbs) || 0),
    fat: Math.round(Number(fat) || 0),
    note:
      source === "ai"
        ? "Yapay zeka ile tahmini değerler"
        : "Malzemelere göre tahmini değerler",
  };
}

/** Eski uyumluluk — yalnızca kalori biliniyorsa makro üretme, malzeme hesabı kullan */
export function nutritionSummaryFromCalories(calories, note = "Malzemelere göre tahmini değerler") {
  const kcal = Math.max(0, Number(calories) || 0);
  return { calories: kcal, protein: 0, carbs: 0, fat: 0, note };
}

export function nutritionSummary(ingredients, servings) {
  const est = estimateNutritionHeuristic(ingredients, servings);
  return buildNutritionObject({ ...est, source: "heuristic" });
}

export async function resolveRecipeNutrition({ title = "", ingredients = [], servings = 1 }) {
  const list = (Array.isArray(ingredients) ? ingredients : [])
    .map((line) => String(line || "").trim())
    .filter(Boolean);
  const servingsN = Math.max(1, Number(servings) || 1);

  if (!list.length) {
    return { calories: 0, nutrition: null, source: "empty" };
  }

  const ai = await estimateCaloriesWithAi({ title, ingredients: list, servings: servingsN });
  if (ai) {
    const nutrition = buildNutritionObject({
      calories: ai.caloriesPerServing,
      protein: ai.protein,
      carbs: ai.carbs,
      fat: ai.fat,
      source: "ai",
    });
    return { calories: nutrition.calories, nutrition, source: "ai" };
  }

  const est = estimateNutritionHeuristic(list, servingsN);
  const nutrition = buildNutritionObject({ ...est, source: "heuristic" });
  return { calories: nutrition.calories, nutrition, source: "heuristic" };
}
