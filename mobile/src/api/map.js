export function mapUser(row) {
  if (!row) return null;
  const emailVerified = row.email_verified === 1 || row.email_verified === true || row.emailVerified === true;
  const phoneVerified = row.phone_verified === 1 || row.phone_verified === true || row.phoneVerified === true;
  const rawEmail = row.email;
  const email =
    rawEmail && String(rawEmail).includes("@phone.ocakta.local") ? null : rawEmail;
  const hasGoogleAuth = Boolean(row.has_google_auth ?? row.hasGoogleAuth ?? row.google_id);
  const authProvider = row.auth_provider || row.authProvider || (hasGoogleAuth ? "google" : "local");
  return {
    id: row.user_id || row.id,
    email,
    phone: row.phone || null,
    displayName: row.display_name || row.displayName || "",
    username: row.username || "",
    avatarEmoji: row.avatar_emoji || row.avatarEmoji || "",
    avatarUrl: row.avatar_url || row.avatarUrl || null,
    bannerColor: row.banner_color || row.bannerColor || "#c45c26",
    bio: row.bio || "",
    followerCount: Number(row.follower_count ?? row.followerCount ?? 0),
    followingCount: Number(row.following_count ?? row.followingCount ?? 0),
    recipeCount: Number(row.recipe_count ?? row.recipeCount ?? 0),
    totalLikes: Number(row.total_likes ?? row.totalLikes ?? 0),
    isFollowing: Boolean(row.is_following ?? row.isFollowing ?? false),
    emailVerified,
    phoneVerified,
    isVerified: phoneVerified,
    hasGoogleAuth,
    authProvider,
    authMethodLabel: row.auth_method_label || row.authMethodLabel || "",
    canLinkGoogle: Boolean(row.can_link_google ?? row.canLinkGoogle),
    kvkkAcceptedAt: row.kvkk_accepted_at || row.kvkkAcceptedAt || null,
  };
}

export function mapRecipe(row) {
  if (!row) return null;
  return {
    id: row.recipe_id || row.id,
    authorId: row.user_id || row.authorId,
    author: row.author_name || row.author || "",
    authorUsername: row.author_username || row.authorUsername || "",
    title: row.title,
    description: row.description || "",
    image: row.image_url || row.image || "",
    category: row.category,
    categories: Array.isArray(row.categories) && row.categories.length
      ? row.categories
      : row.category
        ? [row.category]
        : [],
    prepTime: Number(row.prep_time ?? row.prepTime ?? 0),
    cookTime: Number(row.cook_time ?? row.cookTime ?? 0),
    servings: Number(row.servings ?? 1),
    budget: Number(row.budget ?? 0),
    tip: row.tip || "",
    likes: Number(row.likes_count ?? row.likes ?? 0),
    ratingAvg: Number(row.rating_avg ?? row.ratingAvg ?? 0),
    ratingCount: Number(row.rating_count ?? row.ratingCount ?? 0),
    pantryMatch: Number(row.pantry_match ?? row.pantryMatch ?? 0),
    isPrivate: Boolean(row.is_private ?? row.isPrivate),
    calories: Number(row.calories ?? row.calories_est ?? 0),
    nutrition: row.nutrition || null,
    ingredients: row.ingredients || [],
    steps: row.steps || [],
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
  };
}

export function mapRecipeList(data) {
  const recipes = Array.isArray(data?.recipes) ? data.recipes : Array.isArray(data) ? data : [];
  return {
    recipes: recipes.map(mapRecipe),
    pagination: data?.pagination || null,
    pantryTerms: data?.pantryTerms || [],
  };
}
