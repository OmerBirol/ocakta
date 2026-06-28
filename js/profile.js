let profileUser = null;
let activeTab = "recipes";
let followers = [];
let followingUsers = [];

function isSameUserId(a, b) {
  return a != null && b != null && String(a) === String(b);
}

async function initProfile() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  const root = document.getElementById("profile-root");

  if (!id) {
    const current = getCurrentUser();
    if (current) {
      window.location.href = `profile.html?id=${current.id}`;
      return;
    }
    window.location.href = "login.html";
    return;
  }

  await ensureStoreLoaded();
  const profileResult = await fetchUserProfileFromApi(id).catch(() => ({ offline: true }));
  if (!profileResult.offline && profileResult.user) {
    cacheUserLocally({ ...profileResult.user, ...profileResult.stats });
  }
  const [followersResult, followingResult] = await Promise.all([
    fetchUserFollowsFromApi(id, "followers").catch(() => ({ offline: true, users: [] })),
    fetchUserFollowsFromApi(id, "following").catch(() => ({ offline: true, users: [] })),
  ]);
  followers = followersResult.offline ? [] : followersResult.users;
  followingUsers = followingResult.offline ? [] : followingResult.users;
  followers.forEach(cacheUserLocally);
  followingUsers.forEach(cacheUserLocally);
  profileUser = getUserById(id);
  if (!profileResult.offline && profileResult.user) {
    profileUser = {
      ...profileUser,
      ...profileResult.user,
      isFollowing: Boolean(profileResult.stats?.isFollowing),
      followerCount: profileResult.stats?.followerCount ?? profileUser?.followerCount,
      followingCount: profileResult.stats?.followingCount ?? profileUser?.followingCount,
    };
  }
  if (!profileUser) {
    root.innerHTML = `<p class="error-msg">Kullanıcı bulunamadı. <a href="index.html">Ana sayfa</a></p>`;
    return;
  }

  document.title = `${profileUser.displayName} — Ocakta`;
  renderProfile();
}

async function renderProfile() {
  const root = document.getElementById("profile-root");
  const current = getCurrentUser();
  const isOwn = isSameUserId(current?.id, profileUser.id);
  const recipesResult = await fetchUserRecipesFromApi(profileUser.id, isOwn).catch(() => ({ offline: true, recipes: [] }));
  const recipes = recipesResult.offline ? getRecipesByAuthorId(profileUser.id) : recipesResult.recipes;
  if (!recipesResult.offline) recipeCache = mergeRecipeCache(recipes);
  const cooked = getCookedIds()
    .map((id) => getRecipeById(id))
    .filter(Boolean);

  root.innerHTML = `
    <div class="profile-banner" style="background:${profileUser.bannerColor}"></div>
    <div class="profile-body">
      <div class="profile-avatar" style="background:${profileUser.bannerColor}">
        ${profileUser.avatarEmoji || "🍳"}
      </div>

      <h1 class="profile-name">${profileUser.displayName}</h1>
      <p class="profile-username">@${profileUser.username}</p>
      ${profileUser.bio ? `<p class="profile-bio">${profileUser.bio}</p>` : ""}

      <div class="profile-stats">
        <span><strong>${getFollowingCount(profileUser.id)}</strong> Takip</span>
        <span><strong>${getFollowerCount(profileUser.id)}</strong> Takipçi</span>
      </div>

      <div class="profile-actions" id="profile-actions">
        ${renderProfileActions(isOwn)}
      </div>

      <div class="profile-connections">
        ${renderConnectionBlock("Takip Ettikleri", followingUsers, "Bu kullanıcı henüz kimseyi takip etmiyor.")}
        ${renderConnectionBlock("Takipçileri", followers, "Henüz takipçi yok.")}
      </div>

      <div class="profile-tabs">
        <button class="profile-tab ${activeTab === "recipes" ? "profile-tab--active" : ""}" data-tab="recipes">
          Tarifler (${recipes.length})
        </button>
        <button class="profile-tab ${activeTab === "cooked" ? "profile-tab--active" : ""}" data-tab="cooked">
          Pişirdiklerim (${isOwn ? cooked.length : 0})
        </button>
      </div>

      <div class="profile-content" id="profile-content"></div>
    </div>
  `;

  bindProfileEvents(isOwn);
  renderProfileTab(recipes, cooked, isOwn);
}

function renderProfileActions(isOwn) {
  if (isOwn) {
    return `
      <div class="profile-actions__row">
        <a href="add.html" class="btn btn--primary profile-action-btn">Tarif Oluştur</a>
        <button type="button" class="btn btn--ghost profile-action-btn" id="edit-profile-btn">Profili Düzenle</button>
      </div>
      <button type="button" class="btn btn--danger-text profile-action-btn profile-action-btn--danger" id="delete-account-btn">Hesabı Kapat</button>
    `;
  }

  if (!isLoggedIn()) {
    return `<a href="login.html" class="btn btn--primary profile-action-btn">Takip Et</a>`;
  }

  const following = profileUser.isFollowing ?? isFollowing(profileUser.id);
  return `
    <button type="button" class="btn ${following ? "btn--ghost" : "btn--primary"} profile-action-btn" id="follow-profile-btn">
      ${following ? "Takiptesin" : "Takip Et"}
    </button>
  `;
}

function renderConnectionBlock(title, users, emptyText) {
  return `
    <section class="profile-connection-card">
      <h3>${title}</h3>
      ${
        users.length
          ? `<div class="profile-connection-list">
              ${users
                .map(
                  (user) => `
                <a href="profile.html?id=${user.id}" class="profile-connection-item">
                  <span class="profile-connection-item__avatar" style="background:${user.bannerColor || "#c45c26"}">${user.avatarEmoji || "🍳"}</span>
                  <span class="profile-connection-item__meta">
                    <strong>${user.displayName}</strong>
                    <span>@${user.username}</span>
                  </span>
                </a>`
                )
                .join("")}
            </div>`
          : `<p class="profile-connection-empty">${emptyText}</p>`
      }
    </section>
  `;
}

function bindProfileEvents(isOwn) {
  document.querySelectorAll(".profile-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      activeTab = tab.dataset.tab;
      renderProfile();
    });
  });

  document.getElementById("follow-profile-btn")?.addEventListener("click", async () => {
    const btn = document.getElementById("follow-profile-btn");
    if (btn?.disabled) return;
    btn.disabled = true;
    const result = await toggleFollow(profileUser.id);
    if (!result.ok) {
      showToast(result.error, "error");
      btn.disabled = false;
      return;
    }
    profileUser.isFollowing = result.following;
    showToast(result.following ? "Takip edildi" : "Takipten çıktın", "success");
    const profileResult = await fetchUserProfileFromApi(profileUser.id).catch(() => ({ offline: true }));
    if (!profileResult.offline && profileResult.user) {
      profileUser = { ...profileUser, ...profileResult.user, ...profileResult.stats };
      cacheUserLocally(profileUser);
    }
    const [followersResult, followingResult] = await Promise.all([
      fetchUserFollowsFromApi(profileUser.id, "followers").catch(() => ({ offline: true, users: [] })),
      fetchUserFollowsFromApi(profileUser.id, "following").catch(() => ({ offline: true, users: [] })),
    ]);
    if (!followersResult.offline) followers = followersResult.users;
    if (!followingResult.offline) followingUsers = followingResult.users;
    await renderProfile();
  });

  document.getElementById("edit-profile-btn")?.addEventListener("click", () => {
    openProfileEditModal();
  });

  document.getElementById("delete-account-btn")?.addEventListener("click", () => {
    openDeleteAccountModal();
  });
}

const PROFILE_EMOJIS = ["🍳", "🥘", "🍲", "🥗", "🍝", "🍰", "🥙", "🧁", "☕", "🌶️"];

function openProfileEditModal() {
  const user = profileUser;
  openModal({
    title: "Profili Düzenle",
    bodyHtml: `
      <div class="form-field">
        <label for="edit-display-name">Görünen ad</label>
        <input id="edit-display-name" type="text" value="${escapeProfileHtml(user.displayName)}" maxlength="60" required />
      </div>
      <div class="form-field">
        <label for="edit-bio">Biyografi</label>
        <textarea id="edit-bio" maxlength="280" placeholder="Kendini kısaca tanıt...">${escapeProfileHtml(user.bio || "")}</textarea>
      </div>
      <div class="form-field">
        <label for="edit-banner-color">Profil rengi</label>
        <input id="edit-banner-color" type="color" value="${user.bannerColor || "#c45c26"}" />
      </div>
      <div class="form-field">
        <label>Avatar</label>
        <div class="emoji-picker" id="edit-emoji-picker">
          ${PROFILE_EMOJIS.map(
            (emoji) =>
              `<button type="button" class="emoji-picker__btn ${emoji === (user.avatarEmoji || "🍳") ? "emoji-picker__btn--active" : ""}" data-emoji="${emoji}">${emoji}</button>`
          ).join("")}
        </div>
        <input type="hidden" id="edit-avatar-emoji" value="${user.avatarEmoji || "🍳"}" />
      </div>
    `,
    onSubmit: async (overlay) => {
      const displayName = overlay.querySelector("#edit-display-name").value.trim();
      const bio = overlay.querySelector("#edit-bio").value.trim();
      const bannerColor = overlay.querySelector("#edit-banner-color").value;
      const avatarEmoji = overlay.querySelector("#edit-avatar-emoji").value;

      if (!displayName) {
        showToast("Görünen ad gerekli.", "error");
        return false;
      }

      const result = await updateProfile({ displayName, bio, bannerColor, avatarEmoji });
      if (!result.ok) {
        showToast(result.error, "error");
        return false;
      }

      profileUser = getUserById(profileUser.id);
      showToast("Profil güncellendi.", "success");
      renderProfile();
    },
  });

  document.querySelectorAll("#edit-emoji-picker .emoji-picker__btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#edit-emoji-picker .emoji-picker__btn").forEach((el) => {
        el.classList.remove("emoji-picker__btn--active");
      });
      btn.classList.add("emoji-picker__btn--active");
      document.getElementById("edit-avatar-emoji").value = btn.dataset.emoji;
    });
  });
}

function openDeleteAccountModal() {
  openModal({
    title: "Hesabı Kapat",
    bodyHtml: `
      <p class="modal-warning">Bu işlem geri alınamaz. Tüm tariflerin, beğenilerin ve takip verilerin silinir.</p>
      <div class="form-field">
        <label for="delete-account-password">Şifreni doğrula</label>
        <input id="delete-account-password" type="password" autocomplete="current-password" required />
      </div>
    `,
    submitLabel: "Hesabı Kalıcı Olarak Sil",
    submitClass: "btn--danger",
    onSubmit: async (overlay) => {
      const password = overlay.querySelector("#delete-account-password").value;
      if (!password) {
        showToast("Şifreni gir.", "error");
        return false;
      }
      const result = await deleteAccount(password);
      if (!result.ok) {
        showToast(result.error, "error");
        return false;
      }
      showToast("Hesabın kapatıldı. Görüşmek üzere.", "success");
      window.location.href = "index.html";
      return true;
    },
  });
}

function escapeProfileHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

function renderProfileTab(recipes, cooked, isOwn) {
  const content = document.getElementById("profile-content");

  if (activeTab === "cooked") {
    if (!isOwn) {
      content.innerHTML = `<p class="profile-empty">Bu sekme sadece kendi profilinde görünür.</p>`;
      return;
    }
    if (cooked.length === 0) {
      content.innerHTML = renderEmptyState(
        "Henüz pişirdiğin tarif yok",
        "Tariflere girip Pişirdim butonuna bas.",
        "Keşfet",
        "explore.html"
      );
      return;
    }
    content.innerHTML = `<div class="recipe-grid">${cooked.map(renderRecipeCard).join("")}</div>`;
    return;
  }

  if (recipes.length === 0) {
    content.innerHTML = renderEmptyState(
      isOwn ? "İlk tarifini oluştur!" : "Henüz tarif paylaşmamış",
      isOwn
        ? "Bugün ne pişirdiğini paylaş, burada görünsün."
        : `${profileUser.displayName} henüz tarif eklememiş.`,
      isOwn ? "Tarif Oluştur" : "Keşfet",
      isOwn ? "add.html" : "explore.html"
    );
    return;
  }

  content.innerHTML = `<div class="recipe-grid">${recipes.map(renderRecipeCard).join("")}</div>`;
}

function renderEmptyState(title, desc, cta, href) {
  return `
    <div class="profile-empty-state">
      <span class="profile-empty-state__icon">🍽️</span>
      <h3>${title}</h3>
      <p>${desc}</p>
      <a href="${href}" class="btn btn--primary">${cta}</a>
    </div>
  `;
}

document.addEventListener("DOMContentLoaded", initProfile);
