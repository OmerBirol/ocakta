import { rowsToObjects } from "./db.js";
import { newId } from "./social.js";
import { pushToUser } from "./sse.js";

export async function createNotification(conn, { userId, type, actorId, recipeId, message }) {
  if (!userId || userId === actorId) return null;

  const notificationId = newId("notif");
  await conn.execute(
    `INSERT INTO notifications (notification_id, user_id, actor_id, recipe_id, type, message)
     VALUES (:notification_id, :user_id, :actor_id, :recipe_id, :notif_type, :message)`,
    {
      notification_id: notificationId,
      user_id: userId,
      actor_id: actorId || null,
      recipe_id: recipeId || null,
      notif_type: type,
      message: message || "",
    },
    { autoCommit: false }
  );

  const row = await fetchNotificationById(conn, notificationId);
  if (row) pushToUser(userId, { event: "notification", notification: row });
  return row;
}

async function fetchNotificationById(conn, id) {
  const result = await conn.execute(
    `SELECT n.*, u.display_name AS actor_name, u.username AS actor_username,
            u.avatar_emoji AS actor_emoji, u.banner_color AS actor_color,
            r.title AS recipe_title
     FROM notifications n
     LEFT JOIN users u ON u.user_id = n.actor_id
     LEFT JOIN recipes r ON r.recipe_id = n.recipe_id
     WHERE n.notification_id = :id`,
    { id }
  );
  const rows = rowsToObjects(result.metaData, result.rows || []);
  return rows[0] ? notificationFromRow(rows[0]) : null;
}

export function notificationFromRow(row) {
  return {
    id: row.notification_id,
    type: row.type,
    message: row.message || "",
    read: Boolean(row.read_at),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    actor: row.actor_id
      ? {
          id: row.actor_id,
          displayName: row.actor_name,
          username: row.actor_username,
          avatarEmoji: row.actor_emoji || "🍳",
          bannerColor: row.actor_color || "#c45c26",
        }
      : null,
    recipe: row.recipe_id
      ? { id: row.recipe_id, title: row.recipe_title || "" }
      : null,
  };
}

export async function fetchNotifications(conn, userId, limit = 40, offset = 0) {
  const lim = Math.max(1, Math.min(Number(limit) || 40, 100));
  const off = Math.max(0, Number(offset) || 0);
  const result = await conn.execute(
    `SELECT n.*, u.display_name AS actor_name, u.username AS actor_username,
            u.avatar_emoji AS actor_emoji, u.banner_color AS actor_color,
            r.title AS recipe_title
     FROM notifications n
     LEFT JOIN users u ON u.user_id = n.actor_id
     LEFT JOIN recipes r ON r.recipe_id = n.recipe_id
     WHERE n.user_id = :user_id
     ORDER BY n.created_at DESC
     OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
    { user_id: userId, limit: lim, offset: off }
  );
  return rowsToObjects(result.metaData, result.rows || []).map(notificationFromRow);
}

export async function fetchUnreadNotificationCount(conn, userId) {
  const result = await conn.execute(
    `SELECT COUNT(*) FROM notifications WHERE user_id = :user_id AND read_at IS NULL`,
    { user_id: userId }
  );
  return Number(result.rows?.[0]?.[0] || 0);
}

export async function markNotificationRead(conn, userId, notificationId) {
  await conn.execute(
    `UPDATE notifications SET read_at = SYSTIMESTAMP
     WHERE notification_id = :id AND user_id = :user_id`,
    { id: notificationId, user_id: userId },
    { autoCommit: false }
  );
}

export async function markAllNotificationsRead(conn, userId) {
  await conn.execute(
    `UPDATE notifications SET read_at = SYSTIMESTAMP
     WHERE user_id = :user_id AND read_at IS NULL`,
    { user_id: userId },
    { autoCommit: false }
  );
}

export async function getRecipeOwnerId(conn, recipeId) {
  const result = await conn.execute(`SELECT user_id FROM recipes WHERE recipe_id = :id`, { id: recipeId });
  return result.rows?.[0]?.[0] || null;
}
