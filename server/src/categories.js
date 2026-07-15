import { rowsToObjects } from "./db.js";
import { clipString } from "./validation.js";

const CUSTOM_COLORS = ["#c45c26", "#16a085", "#8e44ad", "#2980b9", "#d35400", "#27ae60", "#c0392b"];

export function slugifyCategory(raw) {
  return String(raw || "")
    .toLocaleLowerCase("tr-TR")
    .trim()
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function pickColor(slug) {
  let hash = 0;
  for (const ch of slug) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return CUSTOM_COLORS[hash % CUSTOM_COLORS.length];
}

export async function listCategories(conn) {
  const result = await conn.execute(
    `SELECT category_id, label, emoji, color, is_builtin
     FROM categories
     ORDER BY is_builtin DESC, label ASC`
  );
  return rowsToObjects(result.metaData, result.rows || []).map((row) => ({
    id: row.category_id,
    label: row.label,
    emoji: row.emoji || "",
    color: row.color || "#c45c26",
    isBuiltin: row.is_builtin === 1 || row.is_builtin === true,
  }));
}

/** Kategori yoksa oluşturur; varsa id döner. */
export async function ensureCategory(conn, raw, { userId = null } = {}) {
  const label = clipString(raw?.label || raw?.id || raw, 80);
  if (!label) return null;

  let id = slugifyCategory(raw?.id || label);
  if (!id || id === "all") return null;

  const existing = await conn.execute(
    `SELECT category_id FROM categories WHERE category_id = :id`,
    { id }
  );
  if (existing.rows?.length) return id;

  // Aynı etiket farklı slug ile varsa onu kullan
  const byLabel = await conn.execute(
    `SELECT category_id FROM categories WHERE LOWER(label) = LOWER(:label) FETCH FIRST 1 ROW ONLY`,
    { label }
  );
  if (byLabel.rows?.[0]?.[0]) return byLabel.rows[0][0];

  // Çakışmayı önle
  let uniqueId = id;
  let n = 2;
  while (true) {
    const check = await conn.execute(
      `SELECT 1 FROM categories WHERE category_id = :id`,
      { id: uniqueId }
    );
    if (!check.rows?.length) break;
    uniqueId = `${id}-${n}`.slice(0, 50);
    n += 1;
  }

  await conn.execute(
    `INSERT INTO categories (category_id, label, emoji, color, is_builtin, created_by)
     VALUES (:id, :label, :emoji, :color, 0, :created_by)`,
    {
      id: uniqueId,
      label,
      emoji: clipString(raw?.emoji || "", 16),
      color: clipString(raw?.color || pickColor(uniqueId), 20),
      created_by: userId,
    },
    { autoCommit: false }
  );
  return uniqueId;
}

export async function fetchRecipeCategoryIds(conn, recipeId) {
  const result = await conn.execute(
    `SELECT category_id FROM recipe_categories
     WHERE recipe_id = :id
     ORDER BY sort_order ASC, category_id ASC`,
    { id: recipeId }
  );
  return (result.rows || []).map((r) => r[0]);
}

export async function fetchRecipeCategoriesMap(conn, recipeIds) {
  const map = new Map();
  if (!recipeIds?.length) return map;
  for (const id of recipeIds) map.set(id, []);

  // Oracle IN listesi — makul batch
  const chunkSize = 40;
  for (let i = 0; i < recipeIds.length; i += chunkSize) {
    const chunk = recipeIds.slice(i, i + chunkSize);
    const binds = {};
    const placeholders = chunk
      .map((id, idx) => {
        binds[`id${idx}`] = id;
        return `:id${idx}`;
      })
      .join(",");
    const result = await conn.execute(
      `SELECT recipe_id, category_id FROM recipe_categories
       WHERE recipe_id IN (${placeholders})
       ORDER BY sort_order ASC`,
      binds
    );
    for (const row of result.rows || []) {
      const list = map.get(row[0]) || [];
      list.push(row[1]);
      map.set(row[0], list);
    }
  }
  return map;
}

/**
 * categories: string[] | {id|label}[]
 * İlk kategori recipes.category (ana) olarak da yazılır.
 */
export async function saveRecipeCategories(conn, recipeId, categories, { userId = null, primaryFallback = "turk" } = {}) {
  const rawList = Array.isArray(categories) ? categories : [];
  const ids = [];
  for (const item of rawList.slice(0, 8)) {
    const id = await ensureCategory(conn, item, { userId });
    if (id && !ids.includes(id)) ids.push(id);
  }

  await conn.execute(
    `DELETE FROM recipe_categories WHERE recipe_id = :id`,
    { id: recipeId },
    { autoCommit: false }
  );

  if (!ids.length) {
    const fallback = await ensureCategory(conn, primaryFallback, { userId });
    if (fallback) ids.push(fallback);
  }

  for (let i = 0; i < ids.length; i += 1) {
    await conn.execute(
      `INSERT INTO recipe_categories (recipe_id, category_id, sort_order)
       VALUES (:recipe_id, :category_id, :sort_order)`,
      { recipe_id: recipeId, category_id: ids[i], sort_order: i + 1 },
      { autoCommit: false }
    );
  }

  return ids;
}
