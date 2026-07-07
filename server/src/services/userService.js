export async function getUserDisplayName(conn, userId) {
  const result = await conn.execute(`SELECT display_name FROM users WHERE user_id = :id`, { id: userId });
  return result.rows?.[0]?.[0] || "Birisi";
}

export async function getUserStats(conn, userId, viewerId = null) {
  const [followers, following, recipes, followingState] = await Promise.all([
    conn.execute(`SELECT COUNT(*) AS count FROM user_follows WHERE following_id = :id`, { id: userId }),
    conn.execute(`SELECT COUNT(*) AS count FROM user_follows WHERE follower_id = :id`, { id: userId }),
    conn.execute(
      `SELECT COUNT(*) AS count FROM recipes
       WHERE user_id = :id
         AND NVL(is_private, 0) = 0
         AND UPPER(NVL(status, 'PUBLISHED')) = 'PUBLISHED'`,
      { id: userId }
    ),
    viewerId
      ? conn.execute(
          `SELECT COUNT(*) AS count FROM user_follows WHERE follower_id = :viewer AND following_id = :target`,
          { viewer: viewerId, target: userId }
        )
      : Promise.resolve({ rows: [[0]] }),
  ]);

  return {
    followerCount: Number(followers.rows?.[0]?.[0] || 0),
    followingCount: Number(following.rows?.[0]?.[0] || 0),
    recipeCount: Number(recipes.rows?.[0]?.[0] || 0),
    isFollowing: Boolean(Number(followingState.rows?.[0]?.[0] || 0)),
  };
}

export async function getViewerState(conn, userId) {
  if (!userId) {
    return {
      likedIds: [],
      savedIds: [],
      cookedIds: [],
      followingIds: [],
    };
  }

  const [liked, saved, cooked, following] = await Promise.all([
    conn.execute(`SELECT recipe_id FROM user_liked_recipes WHERE user_id = :id`, { id: userId }),
    conn.execute(`SELECT recipe_id FROM user_saved_recipes WHERE user_id = :id`, { id: userId }),
    conn.execute(`SELECT recipe_id FROM user_cooked_recipes WHERE user_id = :id`, { id: userId }),
    conn.execute(`SELECT following_id FROM user_follows WHERE follower_id = :id`, { id: userId }),
  ]);

  return {
    likedIds: (liked.rows || []).map((row) => row[0]),
    savedIds: (saved.rows || []).map((row) => row[0]),
    cookedIds: (cooked.rows || []).map((row) => row[0]),
    followingIds: (following.rows || []).map((row) => row[0]),
  };
}

export async function getCollectionCounts(conn, userId) {
  const state = await getViewerState(conn, userId);
  const [yours, drafts, privateCount, allCount] = await Promise.all([
    conn.execute(`SELECT COUNT(*) FROM recipes WHERE user_id = :user_id`, { user_id: userId }),
    conn.execute(`SELECT COUNT(*) FROM recipes WHERE user_id = :user_id AND status = 'DRAFT'`, {
      user_id: userId,
    }),
    conn.execute(
      `SELECT COUNT(*) FROM recipes WHERE user_id = :user_id AND is_private = 1 AND status = 'PUBLISHED'`,
      { user_id: userId }
    ),
    conn.execute(
      `SELECT COUNT(*) FROM (
         SELECT recipe_id FROM recipes WHERE user_id = :user_id
         UNION
         SELECT recipe_id FROM user_liked_recipes WHERE user_id = :user_id
       ) combined`,
      { user_id: userId }
    ),
  ]);

  return {
    all: Number(allCount.rows?.[0]?.[0] || 0),
    liked: state.likedIds.length,
    cooked: state.cookedIds.length,
    yours: Number(yours.rows?.[0]?.[0] || 0),
    drafts: Number(drafts.rows?.[0]?.[0] || 0),
    private: Number(privateCount.rows?.[0]?.[0] || 0),
  };
}
