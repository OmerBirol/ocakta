let profileUser = null;
let followers = [];
let followingUsers = [];
let profileBlocked = false;
let myBlockedUsers = [];

function mapBlockedUserRow(row) {
  return {
    id: row.user_id || row.id,
    displayName: row.display_name || row.displayName || "",
    username: row.username || "",
    avatarEmoji: row.avatar_emoji || row.avatarEmoji || "🍳",
    bannerColor: row.banner_color || row.bannerColor || "#c45c26",
  };
}

function isSameUserId(a, b) {
  return a != null && b != null && String(a) === String(b);
}

function profileInitials(name) {
  const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0]?.[0] || "?").toUpperCase();
}

function renderProfileNotFound(root) {
  root.innerHTML = `<div class="profile-empty-state">
    <h3>Kullanıcı bulunamadı</h3>
    <p>Bu hesap silinmiş veya hiç oluşturulmamış olabilir.</p>
    <a href="explore.html" class="btn btn--primary">Keşfet</a>
  </div>`;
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
  if (isSameUserId(getCurrentUser()?.id, id)) {
    await refreshVerificationStatus().catch(() => null);
  }
  const profileResult = await fetchUserProfileFromApi(id).catch(() => ({ offline: true }));

  if (profileResult.notFound) {
    removeUserFromLocalCache(id);
    renderProfileNotFound(root);
    return;
  }

  if (!profileResult.offline && profileResult.user) {
    cacheUserLocally({ ...profileResult.user, ...profileResult.stats });
  }

  const [followersResult, followingResult, blocksResult] = await Promise.all([
    fetchUserFollowsFromApi(id, "followers").catch(() => ({ offline: true, users: [] })),
    fetchUserFollowsFromApi(id, "following").catch(() => ({ offline: true, users: [] })),
    isLoggedIn() && getCurrentUser()?.id !== id
      ? fetchBlockedUsersFromApi().catch(() => ({ offline: true, users: [] }))
      : Promise.resolve({ users: [] }),
  ]);

  if (followersResult.notFound || followingResult.notFound) {
    removeUserFromLocalCache(id);
    renderProfileNotFound(root);
    return;
  }

  followers = followersResult.offline ? [] : followersResult.users;
  followingUsers = followingResult.offline ? [] : followingResult.users;
  if (!blocksResult.offline) {
    profileBlocked = (blocksResult.users || []).some(
      (u) => String(u.user_id || u.id) === String(id)
    );
  }
  followers.forEach(cacheUserLocally);
  followingUsers.forEach(cacheUserLocally);

  if (!profileResult.offline && profileResult.user) {
    profileUser = {
      ...profileResult.user,
      phoneVerified: Boolean(profileResult.user.phoneVerified),
      isFollowing: Boolean(profileResult.stats?.isFollowing),
      followerCount: profileResult.stats?.followerCount ?? profileResult.user.followerCount,
      followingCount: profileResult.stats?.followingCount ?? profileResult.user.followingCount,
    };
  } else if (profileResult.offline && useSeedFallback()) {
    profileUser = getUserById(id);
  } else if (profileResult.offline) {
    root.innerHTML = `<p class="error-msg">Profil yüklenemedi. Bağlantını kontrol edip tekrar dene.</p>`;
    return;
  } else {
    removeUserFromLocalCache(id);
    renderProfileNotFound(root);
    return;
  }

  if (!profileUser) {
    removeUserFromLocalCache(id);
    renderProfileNotFound(root);
    return;
  }

  document.title = `${profileUser.displayName} — Ocakta`;
  renderProfile();
}

async function renderProfile() {
  const root = document.getElementById("profile-root");
  const current = getCurrentUser();
  const isOwn = isSameUserId(current?.id, profileUser.id);

  myBlockedUsers = [];
  if (isOwn && isLoggedIn()) {
    const blocksResult = await fetchBlockedUsersFromApi().catch(() => ({ offline: true, users: [] }));
    if (!blocksResult.offline) {
      myBlockedUsers = (blocksResult.users || []).map(mapBlockedUserRow);
    }
  }

  root.innerHTML = `
    ${!isOwn ? `<div class="profile-toolbar"><a href="explore.html" class="profile-back-link">Geri</a></div>` : ""}
    <div class="profile-hero">
      <div class="profile-banner" style="background:${profileUser.bannerColor}"></div>
      <div class="profile-avatar-wrap">
        <div class="profile-avatar" style="background:${profileUser.bannerColor}" aria-hidden="true">
          <span class="profile-avatar__initials">${profileInitials(profileUser.displayName)}</span>
        </div>
      </div>
    </div>
    <div class="profile-body">

      <div class="profile-name-row">
        <h1 class="profile-name">${escapeProfileHtml(profileUser.displayName)}</h1>
        ${isAccountVerified(profileUser) ? renderVerifiedBadgeHtml() : ""}
      </div>
      <p class="profile-username">@${escapeProfileHtml(profileUser.username)}</p>
      ${profileUser.bio ? `<p class="profile-bio">${escapeProfileHtml(profileUser.bio)}</p>` : ""}

      <div class="profile-stats">
        <a href="follows.html?id=${profileUser.id}&type=following" class="profile-stat-link"><strong>${getFollowingCount(profileUser.id)}</strong> Takip</a>
        <a href="follows.html?id=${profileUser.id}&type=followers" class="profile-stat-link"><strong>${getFollowerCount(profileUser.id)}</strong> Takipçi</a>
      </div>

      <div class="profile-actions" id="profile-actions">
        ${renderProfileActions(isOwn)}
      </div>

      ${
        !isOwn && profileBlocked
          ? `<div class="profile-blocked-banner" role="status">
              <p>Bu kullanıcıyı engelledin. Tarifleri sana gösterilmiyor.</p>
              <button type="button" class="btn btn--primary btn--sm" id="unblock-banner-btn">Engeli kaldır</button>
            </div>`
          : ""
      }

      <div class="profile-connections">
        ${renderConnectionBlock("Takip Ettikleri", followingUsers, "Bu kullanıcı henüz kimseyi takip etmiyor.")}
        ${renderConnectionBlock("Takipçileri", followers, "Henüz takipçi yok.")}
      </div>

      ${isOwn ? renderBlockedSection(myBlockedUsers) : ""}
    </div>
  `;

  bindProfileEvents(isOwn);
}

function renderVerifiedBadge(size = "") {
  return renderVerifiedBadgeHtml(size);
}

function renderProfileActions(isOwn) {
  if (isOwn) {
    return `
      <div class="profile-actions__row">
        <button type="button" class="btn btn--ghost profile-action-btn" id="edit-profile-btn">Profili Düzenle</button>
      </div>
    `;
  }

  if (!isLoggedIn()) {
    return `<a href="login.html" class="btn btn--primary profile-action-btn">Takip Et</a>`;
  }

  const following = profileUser.isFollowing ?? isFollowing(profileUser.id);
  return `
    <div class="profile-actions__row">
      <button type="button" class="btn ${following ? "btn--ghost" : "btn--primary"} profile-action-btn" id="follow-profile-btn">
        ${following ? "Takiptesin" : "Takip Et"}
      </button>
      <button type="button" class="btn btn--ghost profile-action-btn ${profileBlocked ? "" : "btn--danger-text"}" id="block-profile-btn">
        ${profileBlocked ? "Engeli kaldır" : "Engelle"}
      </button>
    </div>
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
                  <span class="profile-connection-item__avatar" style="background:${user.bannerColor || "#c45c26"}">${profileInitials(user.displayName)}</span>
                  <span class="profile-connection-item__meta">
                    <strong>${escapeProfileHtml(user.displayName)}${isAccountVerified(user) ? renderVerifiedBadgeHtml("profile-verified-badge--sm") : ""}</strong>
                    <span>@${escapeProfileHtml(user.username)}</span>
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

function renderBlockedSection(users) {
  return `
    <section class="profile-connection-card profile-blocked-section">
      <h3>Engellenenler</h3>
      ${
        users.length
          ? `<div class="profile-connection-list">
              ${users
                .map(
                  (user) => `
                <div class="profile-blocked-item">
                  <a href="profile.html?id=${user.id}" class="profile-connection-item">
                    <span class="profile-connection-item__avatar" style="background:${user.bannerColor || "#c45c26"}">${profileInitials(user.displayName)}</span>
                    <span class="profile-connection-item__meta">
                      <strong>${escapeProfileHtml(user.displayName)}${isAccountVerified(user) ? renderVerifiedBadgeHtml("profile-verified-badge--sm") : ""}</strong>
                      <span>@${escapeProfileHtml(user.username)}</span>
                    </span>
                  </a>
                  <button type="button" class="btn btn--ghost btn--sm profile-unblock-btn" data-id="${user.id}">Engeli kaldır</button>
                </div>`
                )
                .join("")}
            </div>`
          : `<p class="profile-connection-empty">Engellediğin kimse yok.</p>`
      }
    </section>
  `;
}

function bindProfileEvents(isOwn) {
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

  document.getElementById("block-profile-btn")?.addEventListener("click", async () => {
    if (!requireAuthAction("Engellemek için giriş yap")) return;
    const btn = document.getElementById("block-profile-btn");
    if (btn?.disabled) return;
    btn.disabled = true;
    try {
      if (profileBlocked) {
        await unblockUserInApi(profileUser.id);
        profileBlocked = false;
        showToast("Engel kaldırıldı", "success");
      } else {
        const ok = await confirmDialog({
          title: "Kullanıcıyı engelle",
          message: `${profileUser.displayName} kullanıcısını engellemek istediğine emin misin?`,
          confirmLabel: "Engelle",
          danger: true,
        });
        if (!ok) {
          btn.disabled = false;
          return;
        }
        await blockUserInApi(profileUser.id);
        profileBlocked = true;
        showToast("Kullanıcı engellendi", "success");
      }
      await renderProfile();
    } catch (err) {
      showToast(err.message, "error");
      btn.disabled = false;
    }
  });

  document.getElementById("unblock-banner-btn")?.addEventListener("click", async () => {
    document.getElementById("block-profile-btn")?.click();
  });

  document.querySelectorAll(".profile-unblock-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const userId = btn.dataset.id;
      if (!userId) return;
      btn.disabled = true;
      try {
        await unblockUserInApi(userId);
        if (String(userId) === String(profileUser.id)) profileBlocked = false;
        showToast("Engel kaldırıldı", "success");
        await renderProfile();
      } catch (err) {
        showToast(err.message, "error");
        btn.disabled = false;
      }
    });
  });

  document.getElementById("edit-profile-btn")?.addEventListener("click", () => {
    openProfileEditModal();
  });
}

const PROFILE_EMOJIS = ["🍳", "🥘", "🍲", "🥗", "🍝", "🍰", "🥙", "🧁", "☕", "🌶️"];

function openProfileEditModal() {
  const user = profileUser;
  openModal({
    title: "Profili Düzenle",
    bodyHtml: `
      <div class="form-field">
        <label for="edit-username">Kullanıcı adı</label>
        <input id="edit-username" type="text" value="${escapeProfileHtml(user.username || "")}" maxlength="20" pattern="[a-zA-Z0-9_]{3,20}" required />
      </div>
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
      const username = overlay.querySelector("#edit-username").value.trim();
      const bio = overlay.querySelector("#edit-bio").value.trim();
      const bannerColor = overlay.querySelector("#edit-banner-color").value;
      const avatarEmoji = overlay.querySelector("#edit-avatar-emoji").value;

      if (!displayName) {
        showToast("Görünen ad gerekli.", "error");
        return false;
      }
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
        showToast("Kullanıcı adı 3-20 karakter, harf/rakam/alt çizgi olmalı.", "error");
        return false;
      }

      const result = await updateProfile({ displayName, username, bio, bannerColor, avatarEmoji });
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

function escapeProfileHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", initProfile);
