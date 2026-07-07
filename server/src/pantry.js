import { newId } from "./social.js";

function normalizeItems(items) {
  return [
    ...new Set(
      (items || [])
        .map((i) => String(i).trim().toLowerCase())
        .filter((i) => i.length >= 2 && i.length <= 100)
    ),
  ];
}

export async function fetchPantryItems(conn, userId) {
  const result = await conn.execute(
    `SELECT content FROM user_pantry_items
     WHERE user_id = :user_id
     ORDER BY created_at ASC`,
    { user_id: userId }
  );
  return (result.rows || []).map((row) => String(row[0]).toLowerCase());
}

export async function replacePantryItems(conn, userId, items) {
  const normalized = normalizeItems(items);
  await conn.execute(
    `DELETE FROM user_pantry_items WHERE user_id = :user_id`,
    { user_id: userId },
    { autoCommit: false }
  );
  for (const content of normalized) {
    await conn.execute(
      `INSERT INTO user_pantry_items (item_id, user_id, content)
       VALUES (:item_id, :user_id, :content)`,
      { item_id: newId("pantry"), user_id: userId, content },
      { autoCommit: false }
    );
  }
  return normalized;
}

export async function mergePantryItems(conn, userId, items) {
  const existing = await fetchPantryItems(conn, userId);
  if (existing.length) return existing;
  if (!items?.length) return [];
  return replacePantryItems(conn, userId, items);
}
