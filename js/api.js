function getApiBase() {
  const meta = document.querySelector('meta[name="ocakta-api-base"]');
  if (meta?.content) return meta.content.replace(/\/$/, "");
  // Aynı sunucudan (localhost, tünel URL) — göreli API yolu
  if (location.protocol === "http:" || location.protocol === "https:") {
    return "/api";
  }
  return `http://${window.location.hostname}:5000/api`;
}

const API_BASE = getApiBase();

function mapApiUser(row) {
  if (!row) return null;
  const emailVerified =
    row.email_verified === 1 || row.email_verified === true || row.emailVerified === true;
  const phoneVerified =
    row.phone_verified === 1 ||
    row.phone_verified === true ||
    row.phoneVerified === true ||
    row.is_verified === 1 ||
    row.is_verified === true ||
    row.isVerified === true;
  const email = row.email && String(row.email).includes("@phone.ocakta.local") ? null : row.email;
  const hasGoogleAuth = Boolean(row.has_google_auth ?? row.hasGoogleAuth ?? row.google_id);
  const authProvider = row.auth_provider || row.authProvider || (hasGoogleAuth ? "google" : "local");
  return {
    id: row.user_id || row.id,
    email,
    phone: row.phone || null,
    displayName: row.display_name || row.displayName,
    username: row.username,
    bannerColor: row.banner_color || row.bannerColor || "#c45c26",
    avatarEmoji: row.avatar_emoji || row.avatarEmoji || "",
    avatarUrl: row.avatar_url || row.avatarUrl || null,
    bio: row.bio || "",
    followerCount: row.follower_count ?? row.followerCount,
    followingCount: row.following_count ?? row.followingCount,
    recipeCount: row.recipe_count ?? row.recipeCount,
    totalLikes: row.total_likes ?? row.totalLikes,
    engagement: row.engagement ?? undefined,
    isFollowing: row.is_following ?? row.isFollowing,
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

function mapApiRecipe(row) {
  if (!row) return null;
  return {
    id: row.recipe_id || row.id,
    authorId: row.user_id || row.authorId,
    author: row.author_name || row.author || "",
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

async function apiRequest(path, options = {}) {
  const token = typeof getAuthToken === "function" ? getAuthToken() : null;
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const error = new Error(err.error || `API hatası: ${res.status}`);
      error.status = res.status;
      throw error;
    }
    return await res.json();
  } catch (e) {
    if (e.message.includes("Failed to fetch") || e.message.includes("NetworkError")) {
      return { offline: true };
    }
    throw e;
  }
}

async function loginToApi(login, password) {
  try {
    const result = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ login, password }),
    });
    if (result.offline) return { offline: true };
    return { user: mapApiUser(result.user), token: result.token };
  } catch (e) {
    return { error: e.message };
  }
}

async function fetchGoogleConfig() {
  try {
    const result = await apiRequest("/auth/google/config");
    if (result.offline) return { enabled: false };
    return result;
  } catch {
    return { enabled: false };
  }
}

async function googleAuthToApi({ idToken, intent, kvkkAccepted }) {
  try {
    const result = await apiRequest("/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken, intent, kvkkAccepted }),
    });
    if (result.offline) return { offline: true };
    return {
      user: mapApiUser(result.user),
      token: result.token,
      isNewUser: result.isNewUser,
    };
  } catch (e) {
    return { error: e.message };
  }
}

async function linkGoogleToApi(idToken) {
  try {
    const result = await apiRequest("/auth/google/link", {
      method: "POST",
      body: JSON.stringify({ idToken }),
    });
    if (result.offline) return { offline: true };
    return { user: mapApiUser(result.user) };
  } catch (e) {
    return { error: e.message };
  }
}

async function registerToApi({ registerMethod, email, phone, password, displayName, username, kvkkAccepted }) {
  try {
    const result = await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify({ registerMethod, email, phone, password, displayName, username, kvkkAccepted }),
    });
    if (result.offline) return { offline: true };
    return {
      user: mapApiUser(result.user),
      token: result.token,
      needsVerification: result.needsVerification,
      verifyChannel: result.verifyChannel,
      devCode: result.devCode,
    };
  } catch (e) {
    return { error: e.message };
  }
}

async function verifyAccountCodeApi(code) {
  const result = await apiRequest("/auth/verify", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
  if (result.offline) return { offline: true };
  return result;
}

async function resendVerificationCodeApi() {
  const result = await apiRequest("/auth/resend-code", { method: "POST", body: "{}" });
  if (result.offline) return { offline: true };
  return result;
}

async function fetchVerificationStatusApi() {
  const result = await apiRequest("/auth/verification-status");
  if (result.offline) return { offline: true };
  return result;
}

async function requestPhoneVerificationApi(phone) {
  const result = await apiRequest("/auth/request-phone-verification", {
    method: "POST",
    body: JSON.stringify({ phone }),
  });
  if (result.offline) return { offline: true };
  return result;
}

async function requestPasswordResetApi(email) {
  try {
    const result = await apiRequest("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    if (result.offline) return { offline: true };
    return result;
  } catch (e) {
    return { error: e.message };
  }
}

async function resetPasswordApi(token, password) {
  try {
    const result = await apiRequest("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
    if (result.offline) return { offline: true };
    return result;
  } catch (e) {
    return { error: e.message };
  }
}

async function fetchRecipesFromApi(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") qs.set(key, value);
  });
  const result = await apiRequest(`/recipes${qs.toString() ? `?${qs.toString()}` : ""}`);
  if (result.offline) return { offline: true, recipes: [], pagination: null };
  if (Array.isArray(result)) {
    return { recipes: result.map(mapApiRecipe), pagination: null };
  }
  return {
    recipes: (result.recipes || []).map(mapApiRecipe),
    pagination: result.pagination || null,
  };
}

async function uploadImageToApi(dataUrl) {
  const result = await apiRequest("/uploads", {
    method: "POST",
    body: JSON.stringify({ data: dataUrl }),
  });
  if (result.offline) return { offline: true };
  return result;
}

async function fetchRecipeFromApi(id) {
  const result = await apiRequest(`/recipes/${id}`);
  if (result.offline) return { offline: true };
  return { recipe: mapApiRecipe(result) };
}

async function fetchUsersFromApi(query = "") {
  try {
    const result = await apiRequest(`/users?q=${encodeURIComponent(query)}`);
    if (result.offline) return { offline: true, users: [] };
    return { users: result.map(mapApiUser) };
  } catch (e) {
    if (e.message?.includes("Failed to fetch") || e.message?.includes("NetworkError")) {
      return { offline: true, users: [] };
    }
    throw e;
  }
}

async function fetchFeaturedChefsFromApi(limit = 6) {
  try {
    const result = await apiRequest(`/users/featured?limit=${limit}`);
    if (result.offline) return { offline: true, users: [] };
    return { users: (Array.isArray(result) ? result : []).map(mapApiUser) };
  } catch (e) {
    if (e.message?.includes("Failed to fetch") || e.message?.includes("NetworkError")) {
      return { offline: true, users: [] };
    }
    throw e;
  }
}

async function fetchUserProfileFromApi(userId) {
  try {
    const result = await apiRequest(`/users/${userId}`);
    if (result.offline) return { offline: true };
    return { user: mapApiUser(result.user), stats: result.user };
  } catch (e) {
    if (e.status === 404) return { notFound: true, error: e.message };
    if (e.message?.includes("Failed to fetch") || e.message?.includes("NetworkError")) {
      return { offline: true };
    }
    throw e;
  }
}

async function fetchUserRecipesFromApi(userId, includePrivate = false) {
  const qs = includePrivate ? "?includePrivate=1" : "";
  try {
    const result = await apiRequest(`/users/${userId}/recipes${qs}`);
    if (result.offline) return { offline: true, recipes: [] };
    return { recipes: result.map(mapApiRecipe) };
  } catch (e) {
    if (e.status === 404) return { notFound: true, recipes: [] };
    if (e.message?.includes("Failed to fetch") || e.message?.includes("NetworkError")) {
      return { offline: true, recipes: [] };
    }
    throw e;
  }
}

async function fetchUserFollowsFromApi(userId, type = "followers") {
  try {
    const result = await apiRequest(`/users/${userId}/follows?type=${encodeURIComponent(type)}`);
    if (result.offline) return { offline: true, users: [] };
    return { users: (result.users || []).map(mapApiUser), type: result.type };
  } catch (e) {
    if (e.status === 404) return { notFound: true, users: [] };
    if (e.message?.includes("Failed to fetch") || e.message?.includes("NetworkError")) {
      return { offline: true, users: [] };
    }
    throw e;
  }
}

async function updateProfileInApi(userId, updates) {
  const result = await apiRequest(`/users/${userId}`, {
    method: "PUT",
    body: JSON.stringify(updates),
  });
  if (result.offline) return { offline: true };
  return { user: mapApiUser(result.user) };
}

async function fetchMyStateFromApi() {
  const result = await apiRequest("/me/state");
  if (result.offline) return { offline: true };
  return result;
}

async function fetchMyCollectionFromApi(tab = "all", query = "") {
  const qs = new URLSearchParams({ tab });
  if (query) qs.set("q", query);
  const result = await apiRequest(`/me/collection?${qs.toString()}`);
  if (result.offline) return { offline: true, recipes: [] };
  return {
    ...result,
    recipes: (result.recipes || []).map(mapApiRecipe),
  };
}

async function fetchMyCollectionCountsFromApi() {
  const result = await apiRequest("/me/collection/counts");
  if (result.offline) return { offline: true };
  return result;
}

async function followUserInApi(userId) {
  return apiRequest(`/users/${userId}/follow`, { method: "POST" });
}

async function unfollowUserInApi(userId) {
  return apiRequest(`/users/${userId}/follow`, { method: "DELETE" });
}

async function setRecipeLikeInApi(recipeId, enabled) {
  return apiRequest(`/recipes/${recipeId}/like`, {
    method: "POST",
    body: JSON.stringify({ enabled }),
  });
}

async function setRecipeSaveInApi(recipeId, enabled) {
  return apiRequest(`/recipes/${recipeId}/save`, {
    method: "POST",
    body: JSON.stringify({ enabled }),
  });
}

async function setRecipeCookedInApi(recipeId, enabled) {
  return apiRequest(`/recipes/${recipeId}/cooked`, {
    method: "POST",
    body: JSON.stringify({ enabled }),
  });
}

async function saveRecipeToApi(recipe, publish = true, isEditing = false) {
  const payload = {
    ...recipe,
    status: publish ? "PUBLISHED" : "DRAFT",
  };
  if (isEditing && recipe.id) {
    return apiRequest(`/recipes/${recipe.id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  }
  return apiRequest("/recipes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

async function deleteRecipeFromApi(recipeId) {
  return apiRequest(`/recipes/${recipeId}`, { method: "DELETE" });
}

async function resolveTileImagesFromApi(items) {
  const result = await apiRequest("/tiles/resolve", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
  if (result.offline) return { offline: true, items: [] };
  return result;
}

async function checkApiHealth() {
  return apiRequest("/health");
}

async function fetchRecipeMadeItFromApi(recipeId) {
  const result = await apiRequest(`/recipes/${recipeId}/made-it`);
  if (result.offline) return { offline: true, items: [] };
  return { items: Array.isArray(result) ? result : result.items || [] };
}

async function postRecipeMadeItToApi(recipeId, { caption, image, score }) {
  const body = { caption, image };
  if (score) body.score = score;
  return apiRequest(`/recipes/${recipeId}/made-it`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

async function deleteMadeItFromApi(madeItId) {
  return apiRequest(`/made-it/${madeItId}`, { method: "DELETE" });
}

async function fetchMyActivityFromApi() {
  const result = await apiRequest("/me/activity");
  if (result.offline) return { offline: true, items: [] };
  return { items: result.items || [] };
}

async function fetchMyActivityCountFromApi() {
  const result = await apiRequest("/me/activity/count");
  if (result.offline) return { offline: true, count: 0 };
  return { count: Number(result.count || 0) };
}

async function fetchNotificationsFromApi(limit = 40, offset = 0) {
  const result = await apiRequest(`/me/notifications?limit=${limit}&offset=${offset}`);
  if (result.offline) return { offline: true, notifications: [], unread: 0, hasMore: false };
  const notifications = result.notifications || [];
  return {
    notifications,
    unread: Number(result.unread || 0),
    hasMore: Boolean(result.hasMore) || notifications.length >= limit,
  };
}

async function fetchNotificationCountFromApi() {
  const result = await apiRequest("/me/notifications/count");
  if (result.offline) return { offline: true, unread: 0 };
  return { unread: Number(result.unread || 0) };
}

async function markNotificationReadInApi(id) {
  return apiRequest(`/me/notifications/${id}/read`, { method: "PATCH" });
}

async function markAllNotificationsReadInApi() {
  return apiRequest("/me/notifications/read-all", { method: "POST" });
}

function connectNotificationStream(onMessage) {
  const token = typeof getAuthToken === "function" ? getAuthToken() : null;
  if (!token || typeof EventSource === "undefined") return null;
  const url = `${API_BASE}/me/notifications/stream?token=${encodeURIComponent(token)}`;
  const source = new EventSource(url);
  source.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage(data);
    } catch {
      /* ignore */
    }
  };
  return source;
}

async function fetchShoppingListFromApi() {
  const result = await apiRequest("/me/shopping-list");
  if (result.offline) return { offline: true, items: [] };
  return { items: result.items || [] };
}

async function addShoppingItemToApi(content) {
  return apiRequest("/me/shopping-list", {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

async function addRecipeToShoppingListApi(recipeId) {
  return apiRequest(`/recipes/${recipeId}/shopping-list`, { method: "POST" });
}

async function toggleShoppingItemInApi(itemId, checked) {
  return apiRequest(`/me/shopping-list/${itemId}`, {
    method: "PATCH",
    body: JSON.stringify({ checked }),
  });
}

async function deleteShoppingItemFromApi(itemId) {
  return apiRequest(`/me/shopping-list/${itemId}`, { method: "DELETE" });
}

async function clearCheckedShoppingItemsFromApi() {
  return apiRequest("/me/shopping-list", { method: "DELETE" });
}

async function clearAllShoppingItemsFromApi() {
  return apiRequest("/me/shopping-list/all", { method: "DELETE" });
}

async function fetchDishOfTheDayFromApi() {
  const result = await apiRequest("/recipes/dish-of-the-day");
  if (result.offline) return { offline: true, recipe: null };
  return { recipe: result.recipe || null };
}

async function blockUserInApi(userId) {
  return apiRequest(`/users/${userId}/block`, { method: "POST" });
}

async function unblockUserInApi(userId) {
  return apiRequest(`/users/${userId}/block`, { method: "DELETE" });
}

async function fetchBlockedUsersFromApi() {
  const result = await apiRequest("/me/blocks");
  if (result.offline) return { offline: true, users: [] };
  return { users: Array.isArray(result) ? result : result.users || [] };
}

async function reportRecipeInApi(recipeId, { reason, details } = {}) {
  return apiRequest(`/recipes/${recipeId}/report`, {
    method: "POST",
    body: JSON.stringify({ reason, details }),
  });
}

async function deleteAccountInApi(userId, { password, googleIdToken } = {}) {
  return apiRequest(`/users/${userId}`, {
    method: "DELETE",
    body: JSON.stringify({ password, googleIdToken }),
  });
}

async function fetchRecipeRatingFromApi(recipeId) {
  const result = await apiRequest(`/recipes/${recipeId}/rating`);
  if (result.offline) return { offline: true };
  return result;
}

async function setRecipeRatingInApi(recipeId, score) {
  return apiRequest(`/recipes/${recipeId}/rating`, {
    method: "POST",
    body: JSON.stringify({ score }),
  });
}

async function fetchPantryFromApi() {
  const result = await apiRequest("/me/pantry");
  if (result.offline) return { offline: true, items: [] };
  return { items: result.items || [] };
}

async function savePantryToApi(items) {
  const result = await apiRequest("/me/pantry", {
    method: "PUT",
    body: JSON.stringify({ items }),
  });
  if (result.offline) return { offline: true, items };
  return { items: result.items || items };
}

async function mergePantryToApi(items) {
  const result = await apiRequest("/me/pantry/merge", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
  if (result.offline) return { offline: true, items };
  return { items: result.items || items };
}

async function fetchRecentSearchesFromApi(type = "recipes") {
  const result = await apiRequest(`/me/recent-searches?type=${encodeURIComponent(type)}`);
  if (result.offline) return { offline: true, items: [] };
  return { items: result.items || [] };
}

async function addRecentSearchToApi(type, query) {
  const result = await apiRequest("/me/recent-searches", {
    method: "POST",
    body: JSON.stringify({ type, query }),
  });
  if (result.offline) return { offline: true, items: [] };
  return { items: result.items || [] };
}

async function clearRecentSearchesInApi(type = "recipes") {
  const result = await apiRequest(`/me/recent-searches?type=${encodeURIComponent(type)}`, {
    method: "DELETE",
  });
  if (result.offline) return { offline: true, items: [] };
  return { items: result.items || [] };
}

async function removeRecentSearchFromApi(type, query) {
  const result = await apiRequest(
    `/me/recent-searches?type=${encodeURIComponent(type)}&q=${encodeURIComponent(query)}`,
    { method: "DELETE" }
  );
  if (result.offline) return { offline: true, items: [] };
  return { items: result.items || [] };
}

async function fetchUserSettingsFromApi() {
  const result = await apiRequest("/me/settings");
  if (result.offline) return { offline: true, settings: null };
  return { settings: result.settings || null };
}

async function updateUserSettingsInApi(patch) {
  const result = await apiRequest("/me/settings", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  if (result.offline) return { offline: true };
  return { settings: result.settings };
}
