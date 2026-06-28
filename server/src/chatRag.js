/**
 * Chatbot RAG — kullanıcı sorusuna göre Ocakta veritabanından ilgili tarifleri bulur.
 */
import { getConnection, rowsToObjects, fetchRecipeParts } from "./db.js";
import {
  appendPantrySearch,
  withPantryMatchSelect,
  buildPantryOrderBy,
  parsePantryIngredients,
} from "./search.js";

const MAX_RECIPES = 3;
const MAX_STEPS = 5;
const MAX_INGREDIENTS = 12;

/** Türkçe karakterleri ASCII'ye indirger (çorbası ↔ corbasi). */
function turkishFold(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/â/g, "a")
    .replace(/î/g, "i")
    .replace(/û/g, "u");
}

/** Oracle TRANSLATE ile karakter duyarsız LIKE. */
function foldSql(column) {
  return `TRANSLATE(LOWER(${column}), 'ışğüöçâîû', 'isguocaiu')`;
}

function parsePantryFromText(text) {
  const normalized = String(text || "")
    .replace(/\s+ve\s+/gi, ",")
    .replace(/\s+ile\s+/gi, ",");
  return parsePantryIngredients(normalized);
}

/** RAG için basit arama — Türkçe karakter duyarsız, terimlerden biri yeterli. */
function appendRagSearch(sql, binds, q) {
  const rawTerms = String(q || "")
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/[%_]/g, ""))
    .filter((t) => t.length >= 2);
  const terms = [...new Set(rawTerms.map(turkishFold))].slice(0, 6);
  if (!terms.length) return { sql, binds, scoreSql: null };

  const orParts = terms.map((term, i) => {
    const key = `rag_t${i}`;
    binds[key] = `%${term}%`;
    return `(
      ${foldSql("r.title")} LIKE :${key}
      OR ${foldSql("NVL(r.description, '')")} LIKE :${key}
      OR EXISTS (
        SELECT 1 FROM recipe_ingredients ri
        WHERE ri.recipe_id = r.recipe_id AND ${foldSql("ri.content")} LIKE :${key}
      )
    )`;
  });

  const scoreParts = terms.map((term, i) => {
    const key = `rag_s${i}`;
    binds[key] = `%${term}%`;
    return `CASE
      WHEN ${foldSql("r.title")} LIKE :${key} THEN 3
      WHEN EXISTS (
        SELECT 1 FROM recipe_ingredients ri
        WHERE ri.recipe_id = r.recipe_id AND ${foldSql("ri.content")} LIKE :${key}
      ) THEN 2
      ELSE 0
    END`;
  });

  return {
    sql: `${sql} AND (${orParts.join(" OR ")})`,
    binds,
    scoreSql: `(${scoreParts.join(" + ")})`,
  };
}

const STOP_WORDS =
  /\b(tarif|tarifi|tarifini|ver|lütfen|nasil|nasıl|yapilir|yapılır|yaparim|yaparım|istiyorum|bir|bana|acaba|ne|yapabilirim|pişirebilirim|olsun|mi|mı|mu|mü|hocam|reis|abi)\b/gi;

/** Kullanıcı mesajından arama parametreleri çıkar. */
export function extractRagParams(message) {
  const text = String(message || "").trim();
  const lower = text.toLowerCase();

  const pantryMatch = lower.match(
    /(?:elimde|evde|buzdolabında|dolapta|mutfakta)\s+(.+?)(?:\s+var|\s*,|\s*\?|$)/i
  );
  if (pantryMatch) {
    const ingredients = parsePantryFromText(pantryMatch[1]);
    if (ingredients.length) return { mode: "pantry", ingredients, query: "" };
  }

  const withMatch = lower.match(/(.+?)\s+ile\s+ne\s+(?:yap|pişir)/i);
  if (withMatch) {
    const ingredients = parsePantryFromText(withMatch[1]);
    if (ingredients.length) return { mode: "pantry", ingredients, query: "" };
  }

  const query = turkishFold(lower.replace(STOP_WORDS, " ").replace(/\s+/g, " ").trim());
  if (query.length >= 2) return { mode: "search", query, ingredients: [] };

  return { mode: "search", query: text.slice(0, 80), ingredients: [] };
}

function formatRecipeBlock(row, ingredients, steps) {
  const totalTime = Number(row.prep_time || 0) + Number(row.cook_time || 0);
  const ingList = ingredients.slice(0, MAX_INGREDIENTS).map((i) => `- ${i}`).join("\n");
  const stepList = steps
    .slice(0, MAX_STEPS)
    .map((s, i) => `${i + 1}. ${s}`)
    .join("\n");
  const moreSteps = steps.length > MAX_STEPS ? `\n(...${steps.length - MAX_STEPS} adım daha)` : "";

  return [
    `### ${row.title}`,
    `Yazar: ${row.author_name || "Bilinmiyor"} | Beğeni: ${row.likes_count || 0} | Süre: ${totalTime || "?"} dk`,
    row.description ? `Açıklama: ${String(row.description).slice(0, 120)}` : null,
    `Link: /recipe.html?id=${row.recipe_id}`,
    `Malzemeler:\n${ingList || "- (yok)"}`,
    `Hazırlanış:\n${stepList || "- (yok)"}${moreSteps}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function formatRagContext(recipes) {
  if (!recipes.length) return "";
  const blocks = recipes.map(({ row, ingredients, steps }) =>
    formatRecipeBlock(row, ingredients, steps)
  );
  return (
    "=== Ocakta platformundaki ilgili tarifler (GERÇEK veri) ===\n\n" +
    blocks.join("\n\n---\n\n")
  );
}

/** Mesaja göre veritabanından ilgili tarifleri bul. */
export async function fetchRagContext(message) {
  const empty = { context: "", matches: [] };
  const params = extractRagParams(message);
  if (!params.query && !params.ingredients.length) return empty;

  let sql = `
    SELECT r.*, u.display_name AS author_name, u.username AS author_username
    FROM recipes r
    JOIN users u ON u.user_id = r.user_id
    WHERE r.status = 'PUBLISHED' AND r.is_private = 0
  `;
  const binds = {};
  let pantryScoreSql = null;
  let orderBy = "r.likes_count DESC, r.created_at DESC";

  if (params.mode === "pantry" && params.ingredients.length) {
    const pantryResult = appendPantrySearch(sql, binds, params.ingredients.join(","));
    sql = pantryResult.sql;
    Object.assign(binds, pantryResult.binds);
    pantryScoreSql = pantryResult.pantryScoreSql;
    sql = withPantryMatchSelect(sql, pantryScoreSql);
    orderBy = buildPantryOrderBy(pantryScoreSql);
  } else if (params.query) {
    const searchResult = appendRagSearch(sql, binds, params.query);
    sql = searchResult.sql;
    Object.assign(binds, searchResult.binds);
    if (searchResult.scoreSql) {
      orderBy = `${searchResult.scoreSql} DESC, r.likes_count DESC, r.created_at DESC`;
    }
  } else {
    return empty;
  }

  const pageSql = `${sql} ORDER BY ${orderBy} FETCH NEXT ${MAX_RECIPES} ROWS ONLY`;
  const pageBinds = { ...binds };

  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(pageSql, pageBinds);
    const rows = rowsToObjects(result.metaData, result.rows || []);
    if (!rows.length) return empty;

    const recipes = [];
    for (const row of rows) {
      const { ingredients, steps } = await fetchRecipeParts(conn, row.recipe_id);
      recipes.push({ row, ingredients, steps });
    }
    return {
      context: formatRagContext(recipes),
      matches: recipes.map(({ row }) => ({
        recipeId: row.recipe_id,
        title: row.title,
        authorName: row.author_name || "",
      })),
    };
  } finally {
    if (conn) await conn.close();
  }
}
