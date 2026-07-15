const USERS_KEY = "ocakta_users";
const SESSION_KEY = "ocakta_session";
const TOKEN_KEY = "ocakta_token";
const FOLLOWING_KEY = "ocakta_following";

function getRegisteredUsers() {
  const raw = localStorage.getItem(USERS_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveRegisteredUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function cacheUserLocally(user) {
  if (!user?.id) return;
  const users = getRegisteredUsers();
  const existing = users.find((u) => u.id === user.id);
  const merged = { ...existing, ...user };
  if (user.recipeCount == null && user.recipe_count == null && existing?.recipeCount != null) {
    merged.recipeCount = existing.recipeCount;
  }
  saveRegisteredUsers([...users.filter((u) => u.id !== user.id), merged]);
}

function removeUserFromLocalCache(userId) {
  if (!userId) return;
  const users = getRegisteredUsers().filter((u) => u.id !== userId);
  saveRegisteredUsers(users);
}

function getAllUsers() {
  const registered = getRegisteredUsers();
  if (!useSeedFallback()) return registered;
  const knownIds = new Set(registered.map((u) => u.id));
  const seeds = SEED_USERS.filter((u) => !knownIds.has(u.id));
  return [...seeds, ...registered];
}

function getUserById(id) {
  return getAllUsers().find((u) => u.id === id) || null;
}

function getUserByUsername(username) {
  const q = username.toLowerCase().replace(/^@/, "");
  return getAllUsers().find((u) => u.username.toLowerCase() === q) || null;
}

function getUserByEmail(email) {
  return getAllUsers().find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
}

function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setAuthToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function getCurrentUser() {
  const id = localStorage.getItem(SESSION_KEY);
  if (!id) return null;
  return getUserById(id);
}

function isLoggedIn() {
  return Boolean(getCurrentUser());
}

function loginLocal(email, password) {
  const user = getUserByEmail(email);
  if (!user) return { ok: false, error: "Bu e-posta ile kayıtlı hesap bulunamadı." };
  if (user.password && user.password !== password) {
    return { ok: false, error: "Şifre hatalı." };
  }
  localStorage.setItem(SESSION_KEY, user.id);
  return { ok: true, user };
}

async function loginWithGoogle(idToken, { intent = "login", kvkkAccepted = false } = {}) {
  try {
    const apiResult = await googleAuthToApi({ idToken, intent, kvkkAccepted });
    if (apiResult.offline) {
      return { ok: false, error: "Veritabanına bağlanılamadı. API çalışıyor mu?" };
    }
    if (apiResult.error) {
      return { ok: false, error: typeof translateAuthError === "function" ? translateAuthError(apiResult.error) : apiResult.error };
    }
    if (apiResult.user) {
      cacheUserLocally(apiResult.user);
      localStorage.setItem(SESSION_KEY, apiResult.user.id);
      if (apiResult.token) setAuthToken(apiResult.token);
      return { ok: true, user: apiResult.user, isNewUser: apiResult.isNewUser };
    }
    return { ok: false, error: "Google ile giriş başarısız." };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function linkGoogleAccount(idToken) {
  try {
    const apiResult = await linkGoogleToApi(idToken);
    if (apiResult.offline) return { ok: false, error: "Bağlantı hatası." };
    if (apiResult.error) return { ok: false, error: apiResult.error };
    if (apiResult.user) {
      cacheUserLocally(apiResult.user);
      return { ok: true, user: apiResult.user };
    }
    return { ok: false, error: "Google bağlanamadı." };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function login(loginValue, password) {
  try {
    const apiResult = await loginToApi(loginValue, password);
    if (!apiResult.offline && apiResult.user) {
      cacheUserLocally(apiResult.user);
      localStorage.setItem(SESSION_KEY, apiResult.user.id);
      if (apiResult.token) setAuthToken(apiResult.token);
      return { ok: true, user: apiResult.user };
    }
    if (!apiResult.offline && apiResult.error) {
      return { ok: false, error: apiResult.error };
    }
    if (!apiResult.offline) {
      return { ok: false, error: "Giriş başarısız." };
    }
  } catch (e) {
    return { ok: false, error: e.message };
  }
  if (!useSeedFallback()) {
    return { ok: false, error: "Veritabanına bağlanılamadı. API çalışıyor mu?" };
  }
  return loginLocal(loginValue, password);
}

function registerLocal({ email, password, displayName, username }) {
  if (!email || !password || !displayName) {
    return { ok: false, error: "Tüm alanları doldur." };
  }
  if (password.length < 6) {
    return { ok: false, error: "Şifre en az 6 karakter olmalı." };
  }
  if (getUserByEmail(email)) {
    return { ok: false, error: "Bu e-posta zaten kayıtlı." };
  }

  const cleanUsername = (username || displayName)
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 20);

  if (getUserByUsername(cleanUsername)) {
    return { ok: false, error: "Bu kullanıcı adı alınmış." };
  }

  const user = {
    id: "user-" + Date.now(),
    email: email.toLowerCase().trim(),
    password,
    displayName: displayName.trim(),
    username: cleanUsername,
    bannerColor: "#c45c26",
    avatarEmoji: "🍳",
    bio: "",
    createdAt: new Date().toISOString(),
  };

  cacheUserLocally(user);
  localStorage.setItem(SESSION_KEY, user.id);
  return { ok: true, user };
}

async function register({ registerMethod, email, phone, password, displayName, username, kvkkAccepted }) {
  if (!password || !displayName) {
    return { ok: false, error: "Tüm zorunlu alanları doldur." };
  }
  if (registerMethod === "phone" && !phone) {
    return { ok: false, error: "Telefon numarası gerekli." };
  }
  if (registerMethod !== "phone" && !email) {
    return { ok: false, error: "E-posta gerekli." };
  }
  if (!kvkkAccepted) {
    return { ok: false, error: "KVKK metnini kabul etmelisin." };
  }
  if (password.length < 6) {
    return { ok: false, error: "Şifre en az 6 karakter olmalı." };
  }

  try {
    const apiResult = await registerToApi({
      registerMethod: registerMethod || "email",
      email,
      phone,
      password,
      displayName,
      username,
      kvkkAccepted,
    });
    if (apiResult.offline) {
      return {
        ok: false,
        error: "Veritabanına bağlanılamadı. API çalışıyor mu? (server klasöründe npm run dev)",
      };
    }
    if (apiResult.error) {
      return { ok: false, error: apiResult.error };
    }
    if (apiResult.user) {
      cacheUserLocally(apiResult.user);
      localStorage.setItem(SESSION_KEY, apiResult.user.id);
      if (apiResult.token) setAuthToken(apiResult.token);
      return {
        ok: true,
        user: apiResult.user,
        needsVerification: apiResult.needsVerification,
        verifyChannel: apiResult.verifyChannel,
        devCode: apiResult.devCode,
      };
    }
    return { ok: false, error: "Kayıt başarısız oldu." };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function verifyAccountCode(code) {
  try {
    const result = await verifyAccountCodeApi(code);
    if (result.offline) return { ok: false, error: "Bağlantı hatası." };
    if (result.error) return { ok: false, error: result.error };
    const current = getCurrentUser();
    if (current) {
      cacheUserLocally({
        ...current,
        emailVerified: Boolean(result.emailVerified),
        phoneVerified: Boolean(result.phoneVerified),
        isVerified: Boolean(result.phoneVerified),
      });
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function resendVerificationCode() {
  const result = await resendVerificationCodeApi();
  if (result.offline) throw new Error("Bağlantı hatası.");
  if (result.error) throw new Error(result.error);
  return result;
}

async function requestPhoneVerification(phone) {
  try {
    const result = await requestPhoneVerificationApi(phone);
    if (result.offline) return { ok: false, error: "Bağlantı hatası." };
    if (result.error) return { ok: false, error: result.error };
    return { ok: true, devCode: result.devCode };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function refreshVerificationStatus() {
  const result = await fetchVerificationStatusApi();
  if (result.offline) return result;
  const verified = Boolean(result.phoneVerified);
  const current = getCurrentUser();
  if (current) {
    cacheUserLocally({
      ...current,
      emailVerified: Boolean(result.emailVerified),
      phoneVerified: Boolean(result.phoneVerified),
      isVerified: verified,
    });
  }
  return { ...result, isVerified: verified };
}

function hasRealEmail(user) {
  const email = user?.email;
  return Boolean(email && !String(email).includes("@phone.ocakta.local"));
}

function isAccountVerified(user) {
  if (!user) return false;
  return Boolean(user.phoneVerified);
}

function renderVerifiedBadgeHtml(sizeClass = "") {
  const extra = sizeClass ? ` ${sizeClass}` : "";
  return `<span class="profile-verified-badge${extra}" title="Telefon doğrulamalı hesap">Onaylı</span>`;
}

function logout() {
  localStorage.removeItem(SESSION_KEY);
  setAuthToken(null);
  if (typeof clearViewerSession === "function") clearViewerSession();
}

async function updateProfile(updates) {
  const current = getCurrentUser();
  if (!current) return { ok: false, error: "Giriş yapmalısın." };

  const result = await updateProfileInApi(current.id, {
    displayName: updates.displayName || current.displayName,
    username: updates.username ?? current.username,
    bio: updates.bio ?? current.bio,
    bannerColor: updates.bannerColor || current.bannerColor,
    avatarEmoji: updates.avatarEmoji || current.avatarEmoji,
  }).catch((e) => ({ error: e.message }));

  if (result?.offline) {
    return { ok: false, error: "API kapalı. Profil veritabanına kaydedilemedi." };
  }
  if (result?.error) {
    return { ok: false, error: result.error };
  }

  cacheUserLocally(result.user);
  return { ok: true, user: result.user };
}

async function deleteAccount({ password, googleIdToken } = {}) {
  const current = getCurrentUser();
  if (!current) return { ok: false, error: "Giriş yapmalısın." };

  try {
    const result = await deleteAccountInApi(current.id, { password, googleIdToken });
    if (result?.offline) {
      return { ok: false, error: "API kapalı. Hesap şu an kapatılamıyor." };
    }
    logout();
    removeUserFromLocalCache(current.id);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function getFollowingMap() {
  const raw = localStorage.getItem(FOLLOWING_KEY);
  return raw ? JSON.parse(raw) : {};
}

function getFollowingIds(userId) {
  if (!userId) return [];
  const map = getFollowingMap();
  if (map[userId]?.length) return map[userId];
  if (userId === getCurrentUser()?.id) {
    const raw = localStorage.getItem("ocakta_following_cache");
    return raw ? JSON.parse(raw) : [];
  }
  return map[userId] || [];
}

function getMyFollowingIds() {
  const user = getCurrentUser();
  return user ? getFollowingIds(user.id) : [];
}

function isFollowing(targetUserId) {
  const user = getCurrentUser();
  if (!user || user.id === targetUserId) return false;
  return getFollowingIds(user.id).includes(targetUserId);
}

async function toggleFollow(targetUserId) {
  const user = getCurrentUser();
  if (!user) return { ok: false, error: "Takip etmek için giriş yap." };
  if (user.id === targetUserId) return { ok: false, error: "Kendini takip edemezsin." };

  const map = getFollowingMap();
  const list = map[user.id] || [];
  const index = list.indexOf(targetUserId);
  const shouldFollow = index === -1;

  try {
    const apiResult = shouldFollow
      ? await followUserInApi(targetUserId)
      : await unfollowUserInApi(targetUserId);
    if (apiResult.offline) {
      return { ok: false, error: "API kapalı. Takip bilgisi veritabanına yazılamadı." };
    }
  } catch (e) {
    return { ok: false, error: e.message };
  }

  if (shouldFollow) list.push(targetUserId);
  else list.splice(index, 1);

  map[user.id] = list;
  localStorage.setItem(FOLLOWING_KEY, JSON.stringify(map));
  localStorage.setItem("ocakta_following_cache", JSON.stringify(list));
  if (typeof viewerState !== "undefined" && viewerState) {
    viewerState.followingIds = [...list];
  }
  return { ok: true, following: shouldFollow };
}

function getFollowerCount(userId) {
  const user = getUserById(userId);
  return Number(user?.followerCount || 0);
}

function getFollowingCount(userId) {
  const user = getUserById(userId);
  if (user?.followingCount !== undefined) return Number(user.followingCount || 0);
  return getFollowingIds(userId).length;
}

async function searchUsers(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const current = getCurrentUser();
  const result = await fetchUsersFromApi(q).catch(() => ({ offline: true, users: [] }));
  if (!result.offline) {
    const users = result.users.map((u) => ({
      ...u,
      recipeCount: resolveUserRecipeCount(u),
    }));
    users.forEach(cacheUserLocally);
    return users.filter((u) => u.id !== current?.id);
  }
  if (isLiveApp() && !useSeedFallback()) return [];
  return getAllUsers().filter(
    (u) =>
      u.id !== current?.id &&
      (u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q))
  );
}

async function fetchSuggestedUsers(limit = 8) {
  const result = await fetchFeaturedChefsFromApi(limit).catch(() => ({ offline: true, users: [] }));
  if (!result.offline) {
    const users = (result.users || []).map((u) => ({
      ...u,
      recipeCount: resolveUserRecipeCount(u),
    }));
    users.forEach(cacheUserLocally);
    return users.filter((u) => u.id !== getCurrentUser()?.id);
  }
  if (isLiveApp() && !useSeedFallback()) return [];
  return getAllUsers()
    .filter((u) => u.id !== getCurrentUser()?.id)
    .slice(0, limit);
}

function requireAuth(redirectUrl) {
  if (!isLoggedIn()) {
    const dest = redirectUrl || window.location.pathname + window.location.search;
    window.location.href = `login.html?redirect=${encodeURIComponent(dest)}`;
    return false;
  }
  return true;
}

function requireAuthAction(message) {
  if (!isLoggedIn()) {
    if (message && typeof showToast === "function") showToast(message, "info");
    const dest = window.location.pathname + window.location.search;
    window.location.href = `login.html?redirect=${encodeURIComponent(dest)}`;
    return false;
  }
  return true;
}

function canEditRecipe(recipe) {
  const user = getCurrentUser();
  return Boolean(user && recipe?.authorId === user.id);
}
