import crypto from "crypto";
import { rowsToObjects } from "./db.js";

export function newId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
}

export function madeItFromRow(row) {
  return {
    id: row.made_it_id,
    recipeId: row.recipe_id,
    userId: row.user_id,
    author: row.display_name || "",
    username: row.username || "",
    avatarEmoji: row.avatar_emoji || "🍳",
    bannerColor: row.banner_color || "#c45c26",
    image: row.image_url || "",
    caption: row.caption || "",
    score: row.score != null ? Number(row.score) : null,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
  };
}

export async function fetchRecipeMadeIt(conn, recipeId) {
  const result = await conn.execute(
    `SELECT m.*, u.display_name, u.username, u.avatar_emoji, u.banner_color
     FROM recipe_made_it m
     JOIN users u ON u.user_id = m.user_id
     WHERE m.recipe_id = :recipe_id
     ORDER BY m.created_at DESC`,
    { recipe_id: recipeId }
  );
  return rowsToObjects(result.metaData, result.rows || []).map(madeItFromRow);
}

export async function fetchRecipeMadeItFeed(conn, recipeId) {
  return fetchRecipeMadeIt(conn, recipeId);
}

export async function fetchActivityFeed(conn, userId, limit = 30) {
  const sql = `
    SELECT * FROM (
      SELECT 'recipe' AS event_type, r.created_at AS event_at,
             u.user_id AS actor_id, u.display_name AS actor_name, u.username AS actor_username,
             u.avatar_emoji AS actor_emoji, u.banner_color AS actor_color,
             r.recipe_id, r.title AS recipe_title, r.image_url AS recipe_image,
             NULL AS body, NULL AS image_url
      FROM recipes r
      JOIN users u ON u.user_id = r.user_id
      JOIN user_follows f ON f.following_id = r.user_id
      WHERE f.follower_id = :user_id AND r.status = 'PUBLISHED' AND r.is_private = 0

      UNION ALL

      SELECT 'like', l.created_at,
             liker.user_id, liker.display_name, liker.username,
             liker.avatar_emoji, liker.banner_color,
             r.recipe_id, r.title, r.image_url, NULL, NULL
      FROM user_liked_recipes l
      JOIN recipes r ON r.recipe_id = l.recipe_id
      JOIN users liker ON liker.user_id = l.user_id
      WHERE r.user_id = :user_id AND l.user_id != :user_id

      UNION ALL

      SELECT 'made_it', m.created_at,
             u.user_id, u.display_name, u.username,
             u.avatar_emoji, u.banner_color,
             r.recipe_id, r.title, r.image_url, m.caption, m.image_url
      FROM recipe_made_it m
      JOIN recipes r ON r.recipe_id = m.recipe_id
      JOIN users u ON u.user_id = m.user_id
      WHERE r.user_id = :user_id AND m.user_id != :user_id

      UNION ALL

      SELECT 'follow', f.created_at,
             u.user_id, u.display_name, u.username,
             u.avatar_emoji, u.banner_color,
             NULL, NULL, NULL, NULL, NULL
      FROM user_follows f
      JOIN users u ON u.user_id = f.follower_id
      WHERE f.following_id = :user_id
    )
    ORDER BY event_at DESC
    FETCH FIRST :limit ROWS ONLY
  `;

  const result = await conn.execute(sql, { user_id: userId, limit });
  return rowsToObjects(result.metaData, result.rows || []).map((row) => ({
    type: row.event_type,
    at: row.event_at ? new Date(row.event_at).toISOString() : new Date().toISOString(),
    actor: {
      id: row.actor_id,
      displayName: row.actor_name,
      username: row.actor_username,
      avatarEmoji: row.actor_emoji || "🍳",
      bannerColor: row.actor_color || "#c45c26",
    },
    recipe: row.recipe_id
      ? {
          id: row.recipe_id,
          title: row.recipe_title,
          image: row.recipe_image || "",
        }
      : null,
    body: row.body || "",
    image: row.image_url || "",
  }));
}

export async function fetchActivityCount(conn, userId) {
  const feed = await fetchActivityFeed(conn, userId, 50);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return feed.filter((item) => new Date(item.at).getTime() >= weekAgo).length;
}
