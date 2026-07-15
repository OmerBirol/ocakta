const LIKES_KEY = "ocakta_likes";
const SAVED_KEY = "ocakta_saved";
const COOKED_KEY = "ocakta_cooked";
const FOLLOWING_CACHE_KEY = "ocakta_following_cache";
const USER_CACHE_KEY = "ocakta_user_cache";
const SIDEBAR_KEY = "ocakta_sidebar_collapsed";

const COLLECTION_TABS = [
  { id: "all", label: "Tümü", icon: "book" },
  { id: "liked", label: "Beğendiklerim", icon: "heart" },
  { id: "cooked", label: "Pişirdiklerim", icon: "check" },
  { id: "yours", label: "Tariflerim", icon: "user" },
  { id: "drafts", label: "Taslaklar", icon: "draft" },
  { id: "private", label: "Özel", icon: "lock" },
];

let recipeCache = null;
let viewerState = null;

function getCachedUsers() {
  const raw = localStorage.getItem(USER_CACHE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveCachedUsers(users) {
  localStorage.setItem(USER_CACHE_KEY, JSON.stringify(users));
}

function mergeUsers(users) {
  const map = new Map();
  const seedUsers = useSeedFallback() ? SEED_USERS : [];
  [...seedUsers, ...getCachedUsers(), ...users].forEach((user) => {
    if (!user?.id) return;
    map.set(user.id, { ...map.get(user.id), ...user });
  });
  saveCachedUsers([...map.values()]);
}

function syncViewerStateToLocalStorage() {
  if (!viewerState) return;
  localStorage.setItem(LIKES_KEY, JSON.stringify(viewerState.likedIds || []));
  localStorage.setItem(SAVED_KEY, JSON.stringify(viewerState.savedIds || []));
  localStorage.setItem(COOKED_KEY, JSON.stringify(viewerState.cookedIds || []));
  localStorage.setItem(FOLLOWING_CACHE_KEY, JSON.stringify(viewerState.followingIds || []));
}

function seedRecipes() {
  return useSeedFallback() ? [...SEED_RECIPES] : [];
}

async function ensureStoreLoaded(force = false) {
  if (recipeCache && !force) return;

  recipeCache = [];
  if (useSeedFallback()) mergeUsers(SEED_USERS);

  const recipesResult = await fetchRecipesFromApi().catch(() => ({ offline: true, recipes: [] }));
  if (!recipesResult.offline) {
    markApiOnline();
    recipeCache = mergeRecipeCache(recipesResult.recipes);
    const users = recipesResult.recipes
      .filter((recipe) => recipe.authorId)
      .map((recipe) => ({ id: recipe.authorId, displayName: recipe.author }));
    mergeUsers(users);
  } else {
    markApiOffline();
    recipeCache = seedRecipes();
  }

  if (isLoggedIn()) {
    const state = await fetchMyStateFromApi().catch(() => ({ offline: true }));
    if (!state.offline) {
      viewerState = state;
      syncViewerStateToLocalStorage();
    }
    await loadCollectionCounts();
  } else {
    viewerState = {
      likedIds: [],
      savedIds: [],
      cookedIds: [],
      followingIds: [],
    };
    window.__collectionCounts = null;
  }
}

function getAllRecipes() {
  if (recipeCache) return recipeCache;
  return seedRecipes();
}

function getPublicRecipes() {
  return getAllRecipes().filter((r) => !isRecipePrivate(r));
}

function getRecipeById(id) {
  return getAllRecipes().find((r) => r.id === id) || null;
}

function cacheRecipe(recipe) {
  if (!recipe?.id) return;
  recipeCache = mergeRecipeCache([recipe]);
}

function getLikedIds() {
  if (!isLoggedIn()) return [];
  if (viewerState?.likedIds) return viewerState.likedIds;
  const raw = localStorage.getItem(LIKES_KEY);
  return raw ? JSON.parse(raw) : [];
}

async function toggleLike(recipeId) {
  if (!requireAuthAction("Beğenmek için giriş yap")) return isLiked(recipeId);

  const enabled = !getLikedIds().includes(recipeId);
  const result = await setRecipeLikeInApi(recipeId, enabled).catch(() => ({ offline: true }));
  if (result.offline) {
    showToast("Bağlantı hatası. Sunucu çalışıyor mu?", "error");
    return isLiked(recipeId);
  }

  viewerState = viewerState || { likedIds: [], savedIds: [], cookedIds: [], followingIds: [] };
  viewerState.likedIds = enabled
    ? [...new Set([...viewerState.likedIds, recipeId])]
    : viewerState.likedIds.filter((id) => id !== recipeId);
  syncViewerStateToLocalStorage();

  const recipe = getRecipeById(recipeId);
  if (recipe) recipe.likes = result.likes;
  return enabled;
}

function isLiked(recipeId) {
  return getLikedIds().includes(recipeId);
}

function getDisplayLikes(recipe) {
  return Number(recipe?.likes || 0);
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

function getCategoryBadge(categoryId) {
  const cat = CATEGORIES[categoryId];
  if (!cat) {
    if (!categoryId) return "";
    return `<span class="badge" style="--badge-color: #c45c26">${escapeHtmlBadge(categoryId)}</span>`;
  }
  return `<span class="badge" style="--badge-color: ${cat.color}">${cat.label}</span>`;
}

function getCategoryBadges(recipe) {
  const ids = Array.isArray(recipe?.categories) && recipe.categories.length
    ? recipe.categories
    : recipe?.category
      ? [recipe.category]
      : [];
  return ids.map(getCategoryBadge).join(" ");
}

function escapeHtmlBadge(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

function getTotalTime(recipe) {
  return (recipe.prepTime || 0) + (recipe.cookTime || 0);
}

function clearViewerSession() {
  viewerState = null;
  window.__collectionCounts = null;
  recipeCache = null;
  localStorage.removeItem(LIKES_KEY);
  localStorage.removeItem(SAVED_KEY);
  localStorage.removeItem(COOKED_KEY);
  localStorage.removeItem(FOLLOWING_CACHE_KEY);
}

function invalidateStoreCache() {
  recipeCache = null;
  window.__collectionCounts = null;
}

async function loadCollectionCounts() {
  if (!isLoggedIn()) {
    window.__collectionCounts = null;
    return;
  }
  const result = await fetchMyCollectionCountsFromApi().catch(() => ({ offline: true }));
  if (!result.offline) {
    window.__collectionCounts = result.counts || {};
    refreshSidebarCounts();
  }
}

function refreshSidebarCounts() {
  const counts = getCollectionCounts();
  document.querySelectorAll(".sidebar-collection__item").forEach((el) => {
    const href = el.getAttribute("href") || "";
    const match = href.match(/tab=([^&]+)/);
    if (!match) return;
    const tabId = match[1];
    const countEl = el.querySelector(".sidebar-collection__count");
    if (countEl && counts[tabId] !== undefined) {
      countEl.textContent = `${counts[tabId]} tarif`;
    }
  });
  const activityBadge = document.querySelector(".sidebar-nav__badge");
  if (activityBadge) {
    activityBadge.textContent = String((counts.liked || 0) + (counts.cooked || 0));
  }
}

function isUserRecipe(recipe) {
  return recipe.id.startsWith("user-");
}

function isRecipePrivate(recipe) {
  return Boolean(recipe.isPrivate);
}

function getSavedIds() {
  if (!isLoggedIn()) return [];
  if (viewerState?.savedIds) return viewerState.savedIds;
  const raw = localStorage.getItem(SAVED_KEY);
  return raw ? JSON.parse(raw) : [];
}

async function toggleSave(recipeId) {
  if (!requireAuthAction("Kaydetmek için giriş yap")) return isSaved(recipeId);

  const enabled = !getSavedIds().includes(recipeId);
  const result = await setRecipeSaveInApi(recipeId, enabled).catch(() => ({ offline: true }));
  if (result.offline) {
    showToast("Bağlantı hatası. Sunucu çalışıyor mu?", "error");
    return isSaved(recipeId);
  }
  viewerState = viewerState || { likedIds: [], savedIds: [], cookedIds: [], followingIds: [] };
  viewerState.savedIds = enabled
    ? [...new Set([...viewerState.savedIds, recipeId])]
    : viewerState.savedIds.filter((id) => id !== recipeId);
  syncViewerStateToLocalStorage();
  return enabled;
}

function isSaved(recipeId) {
  return getSavedIds().includes(recipeId);
}

function getCookedIds() {
  if (!isLoggedIn()) return [];
  if (viewerState?.cookedIds) return viewerState.cookedIds;
  const raw = localStorage.getItem(COOKED_KEY);
  return raw ? JSON.parse(raw) : [];
}

async function toggleCooked(recipeId) {
  if (!requireAuthAction("İşaretlemek için giriş yap")) return isCooked(recipeId);

  const enabled = !getCookedIds().includes(recipeId);
  const result = await setRecipeCookedInApi(recipeId, enabled).catch(() => ({ offline: true }));
  if (result.offline) {
    showToast("Bağlantı hatası. Sunucu çalışıyor mu?", "error");
    return isCooked(recipeId);
  }
  viewerState = viewerState || { likedIds: [], savedIds: [], cookedIds: [], followingIds: [] };
  viewerState.cookedIds = enabled
    ? [...new Set([...viewerState.cookedIds, recipeId])]
    : viewerState.cookedIds.filter((id) => id !== recipeId);
  syncViewerStateToLocalStorage();
  return enabled;
}

function isCooked(recipeId) {
  return getCookedIds().includes(recipeId);
}

function getRecipesByIds(ids) {
  const all = getAllRecipes();
  return ids.map((id) => all.find((r) => r.id === id)).filter(Boolean);
}

async function getCollectionRecipes(tab, query = "") {
  if (!isLoggedIn()) {
    return [];
  }

  const result = await fetchMyCollectionFromApi(tab, query).catch(() => ({ offline: true, recipes: [] }));
  if (!result.offline) {
    viewerState = result.state || viewerState;
    syncViewerStateToLocalStorage();
    recipeCache = mergeRecipeCache(result.recipes);
    window.__collectionCounts = result.counts || {};
    refreshSidebarCounts();
    return result.recipes;
  }

  return [];
}

function mergeRecipeCache(recipes) {
  const map = new Map();
  const base = useSeedFallback() ? seedRecipes() : recipeCache || [];
  [...base, ...recipes].forEach((recipe) => {
    if (recipe?.id) map.set(recipe.id, recipe);
  });
  return [...map.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function getCollectionCounts() {
  const empty = COLLECTION_TABS.reduce((acc, tab) => {
    acc[tab.id] = 0;
    return acc;
  }, {});

  if (!isLoggedIn()) return empty;
  if (window.__collectionCounts) return window.__collectionCounts;
  return empty;
}

function searchAllRecipes(query) {
  const q = query.trim().toLowerCase();
  if (!q) return getPublicRecipes();
  return getPublicRecipes().filter(
    (r) =>
      r.title.toLowerCase().includes(q) ||
      r.author.toLowerCase().includes(q) ||
      (CATEGORIES[r.category]?.label || "").toLowerCase().includes(q) ||
      (r.ingredients || []).some((i) => i.toLowerCase().includes(q))
  );
}

function getRecipesByAuthorId(authorId) {
  return getAllRecipes().filter((r) => r.authorId === authorId && !isRecipePrivate(r));
}

function resolveUserRecipeCount(user) {
  if (!user) return 0;
  const fromApi = user.recipeCount ?? user.recipe_count;
  if (fromApi != null && fromApi !== "") return Number(fromApi);
  return getRecipesByAuthorId(user.id).length;
}

function getRecipesFromFollowing() {
  const following = getMyFollowingIds();
  if (following.length === 0) return [];
  return getPublicRecipes()
    .filter((r) => r.authorId && following.includes(r.authorId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function getAuthorProfileLink(recipe) {
  if (recipe.authorId) return `profile.html?id=${recipe.authorId}`;
  return "#";
}
