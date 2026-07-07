const MAX_ITEMS = 8;

function normalizeType(type) {
  return type === "users" ? "users" : "recipes";
}

function normalizeQuery(query) {
  return String(query || "").trim().slice(0, 200);
}

export async function fetchRecentSearches(conn, userId, type) {
  const searchType = normalizeType(type);
  const result = await conn.execute(
    `SELECT query_text FROM user_recent_searches
     WHERE user_id = :user_id AND search_type = :search_type
     ORDER BY searched_at DESC
     FETCH FIRST :limit ROWS ONLY`,
    { user_id: userId, search_type: searchType, limit: MAX_ITEMS }
  );
  return (result.rows || []).map((row) => String(row[0]));
}

export async function addRecentSearch(conn, userId, type, query) {
  const searchType = normalizeType(type);
  const text = normalizeQuery(query);
  if (text.length < 2) return fetchRecentSearches(conn, userId, type);

  await conn.execute(
    `DELETE FROM user_recent_searches
     WHERE user_id = :user_id AND search_type = :search_type
       AND LOWER(query_text) = LOWER(:query_text)`,
    { user_id: userId, search_type: searchType, query_text: text },
    { autoCommit: false }
  );

  await conn.execute(
    `INSERT INTO user_recent_searches (user_id, search_type, query_text, searched_at)
     VALUES (:user_id, :search_type, :query_text, SYSTIMESTAMP)`,
    { user_id: userId, search_type: searchType, query_text: text },
    { autoCommit: false }
  );

  await conn.execute(
    `DELETE FROM user_recent_searches
     WHERE rowid IN (
       SELECT rid FROM (
         SELECT rowid AS rid,
                ROW_NUMBER() OVER (ORDER BY searched_at DESC) AS rn
         FROM user_recent_searches
         WHERE user_id = :user_id AND search_type = :search_type
       ) ranked WHERE rn > :max_items
     )`,
    { user_id: userId, search_type: searchType, max_items: MAX_ITEMS },
    { autoCommit: false }
  );

  return fetchRecentSearches(conn, userId, type);
}

export async function clearRecentSearches(conn, userId, type) {
  const searchType = normalizeType(type);
  await conn.execute(
    `DELETE FROM user_recent_searches
     WHERE user_id = :user_id AND search_type = :search_type`,
    { user_id: userId, search_type: searchType },
    { autoCommit: false }
  );
  return [];
}

export async function removeRecentSearch(conn, userId, type, query) {
  const searchType = normalizeType(type);
  const text = normalizeQuery(query);
  await conn.execute(
    `DELETE FROM user_recent_searches
     WHERE user_id = :user_id AND search_type = :search_type
       AND query_text = :query_text`,
    { user_id: userId, search_type: searchType, query_text: text },
    { autoCommit: false }
  );
  return fetchRecentSearches(conn, userId, type);
}
