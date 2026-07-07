let followsUserId = null;
let activeType = "followers";

async function initFollowsPage() {
  const params = new URLSearchParams(window.location.search);
  followsUserId = params.get("id");
  activeType = params.get("type") === "following" ? "following" : "followers";

  if (!followsUserId) {
    const current = getCurrentUser();
    if (current) {
      window.location.href = `follows.html?id=${current.id}&type=${activeType}`;
      return;
    }
    window.location.href = "login.html";
    return;
  }

  await ensureStoreLoaded();
  renderFollowsTabs();
  await loadFollowsList();
}

function renderFollowsTabs() {
  const nav = document.getElementById("follows-tabs");
  if (!nav) return;
  const tabs = [
    { id: "followers", label: "Takipçiler" },
    { id: "following", label: "Takip edilenler" },
  ];
  nav.innerHTML = tabs
    .map(
      (t) =>
        `<a href="follows.html?id=${followsUserId}&type=${t.id}" class="follows-tab ${activeType === t.id ? "follows-tab--active" : ""}">${t.label}</a>`
    )
    .join("");
}

async function loadFollowsList() {
  const list = document.getElementById("follows-list");
  const empty = document.getElementById("follows-empty");
  const title = document.getElementById("follows-title");
  list.innerHTML = '<p class="loading-msg">Yükleniyor…</p>';
  empty.classList.add("hidden");

  const profileResult = await fetchUserProfileFromApi(followsUserId).catch(() => ({ offline: true }));

  if (profileResult.notFound) {
    removeUserFromLocalCache(followsUserId);
    list.innerHTML = "";
    empty.textContent = "Bu kullanıcı bulunamadı veya hesabını kapatmış.";
    empty.classList.remove("hidden");
    title.textContent = "Kullanıcı bulunamadı";
    return;
  }

  const name = profileResult.user?.displayName || "Kullanıcı";
  title.textContent = activeType === "followers" ? `${name} — Takipçiler` : `${name} — Takip edilenler`;

  const result = await fetchUserFollowsFromApi(followsUserId, activeType).catch(() => ({
    offline: true,
    users: [],
  }));

  if (result.notFound) {
    removeUserFromLocalCache(followsUserId);
    list.innerHTML = "";
    empty.textContent = "Bu kullanıcı bulunamadı veya hesabını kapatmış.";
    empty.classList.remove("hidden");
    return;
  }
  const users = result.offline ? [] : result.users || [];
  users.forEach(cacheUserLocally);

  if (!users.length) {
    list.innerHTML = "";
    empty.classList.remove("hidden");
    empty.innerHTML = `<h3>${activeType === "followers" ? "Takipçi yok" : "Kimseyi takip etmiyor"}</h3>`;
    return;
  }

  empty.classList.add("hidden");
  list.innerHTML = users.map((user) => renderFollowsUserRow(user)).join("");
  bindFollowButtons();
}

function renderFollowsUserRow(user) {
  const recipeCount = resolveUserRecipeCount(user);
  const following = isFollowing(user.id);
  const loggedIn = isLoggedIn();
  const isSelf = getCurrentUser()?.id === user.id;

  return `
    <article class="friends-user-row">
      <a href="profile.html?id=${user.id}" class="friends-user-row__main">
        <span class="friends-user-row__avatar" style="background:${user.bannerColor || "#c45c26"}">${user.avatarEmoji || "🍳"}</span>
        <span class="friends-user-row__meta">
          <strong>${escapeFollowsHtml(user.displayName)}${isAccountVerified(user) ? renderVerifiedBadgeHtml("profile-verified-badge--sm") : ""}</strong>
          <span>@${escapeFollowsHtml(user.username)} · ${recipeCount} tarif</span>
        </span>
      </a>
      ${
        !isSelf && loggedIn
          ? `<button type="button" class="friends-user-row__follow follow-btn ${following ? "friends-user-row__follow--active" : ""}" data-user-id="${user.id}">${following ? "Takiptesin" : "Takip Et"}</button>`
          : ""
      }
    </article>
  `;
}

function escapeFollowsHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", initFollowsPage);
