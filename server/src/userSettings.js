const DEFAULTS = {
  notificationsEnabled: true,
  saveRecentSearches: true,
};

export function settingsFromRow(row) {
  if (!row) return { ...DEFAULTS };
  return {
    notificationsEnabled: row.notifications_enabled != null ? Boolean(row.notifications_enabled) : true,
    saveRecentSearches: row.save_recent_searches != null ? Boolean(row.save_recent_searches) : true,
  };
}

export async function fetchUserSettings(conn, userId) {
  const result = await conn.execute(
    `SELECT notifications_enabled, save_recent_searches
     FROM user_settings WHERE user_id = :user_id`,
    { user_id: userId }
  );
  const row = result.rows?.[0];
  if (!row) return { ...DEFAULTS };
  return {
    notificationsEnabled: Boolean(row[0]),
    saveRecentSearches: Boolean(row[1]),
  };
}

export async function updateUserSettings(conn, userId, patch) {
  const current = await fetchUserSettings(conn, userId);
  const next = {
    notificationsEnabled:
      patch.notificationsEnabled !== undefined ? Boolean(patch.notificationsEnabled) : current.notificationsEnabled,
    saveRecentSearches:
      patch.saveRecentSearches !== undefined ? Boolean(patch.saveRecentSearches) : current.saveRecentSearches,
  };

  await conn.execute(
    `MERGE INTO user_settings t
     USING (SELECT :user_id AS user_id FROM dual) src
     ON (t.user_id = src.user_id)
     WHEN MATCHED THEN
       UPDATE SET notifications_enabled = :notifications_enabled,
                  save_recent_searches = :save_recent_searches,
                  updated_at = SYSTIMESTAMP
     WHEN NOT MATCHED THEN
       INSERT (user_id, notifications_enabled, save_recent_searches, updated_at)
       VALUES (:user_id, :notifications_enabled, :save_recent_searches, SYSTIMESTAMP)`,
    {
      user_id: userId,
      notifications_enabled: next.notificationsEnabled ? 1 : 0,
      save_recent_searches: next.saveRecentSearches ? 1 : 0,
    },
    { autoCommit: false }
  );

  return next;
}
