import { rowsToObjects } from "./db.js";
import { newId } from "./social.js";

export function shoppingItemFromRow(row) {
  return {
    id: row.item_id,
    content: row.content,
    recipeId: row.recipe_id || null,
    recipeTitle: row.recipe_title || "",
    checked: Boolean(row.is_checked),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
  };
}

export async function fetchShoppingList(conn, userId) {
  const result = await conn.execute(
    `SELECT s.*, r.title AS recipe_title
     FROM user_shopping_items s
     LEFT JOIN recipes r ON r.recipe_id = s.recipe_id
     WHERE s.user_id = :user_id
     ORDER BY s.is_checked ASC, s.created_at DESC`,
    { user_id: userId }
  );
  return rowsToObjects(result.metaData, result.rows || []).map(shoppingItemFromRow);
}

export async function addShoppingItem(conn, userId, content, recipeId = null) {
  const itemId = newId("shop");
  await conn.execute(
    `INSERT INTO user_shopping_items (item_id, user_id, content, recipe_id, is_checked)
     VALUES (:item_id, :user_id, :content, :recipe_id, 0)`,
    { item_id: itemId, user_id: userId, content, recipe_id: recipeId },
    { autoCommit: false }
  );
  const list = await fetchShoppingList(conn, userId);
  return list.find((i) => i.id === itemId) || null;
}

export async function addRecipeIngredientsToShopping(conn, userId, recipeId, ingredients, recipeTitle) {
  const existing = await conn.execute(
    `SELECT content FROM user_shopping_items WHERE user_id = :user_id AND is_checked = 0`,
    { user_id: userId }
  );
  const have = new Set((existing.rows || []).map((r) => String(r[0]).toLowerCase().trim()));

  let added = 0;
  for (const line of ingredients || []) {
    const content = String(line).trim();
    if (!content || have.has(content.toLowerCase())) continue;
    await addShoppingItem(conn, userId, content, recipeId);
    have.add(content.toLowerCase());
    added += 1;
  }
  return { added, recipeTitle: recipeTitle || "" };
}

export async function toggleShoppingItem(conn, userId, itemId, checked) {
  await conn.execute(
    `UPDATE user_shopping_items SET is_checked = :checked
     WHERE item_id = :id AND user_id = :user_id`,
    { checked: checked ? 1 : 0, id: itemId, user_id: userId },
    { autoCommit: false }
  );
}

export async function deleteShoppingItem(conn, userId, itemId) {
  await conn.execute(
    `DELETE FROM user_shopping_items WHERE item_id = :id AND user_id = :user_id`,
    { id: itemId, user_id: userId },
    { autoCommit: false }
  );
}

export async function clearAllShoppingItems(conn, userId) {
  await conn.execute(
    `DELETE FROM user_shopping_items WHERE user_id = :user_id`,
    { user_id: userId },
    { autoCommit: false }
  );
}

export async function clearCheckedShoppingItems(conn, userId) {
  await conn.execute(
    `DELETE FROM user_shopping_items WHERE user_id = :user_id AND is_checked = 1`,
    { user_id: userId },
    { autoCommit: false }
  );
}
