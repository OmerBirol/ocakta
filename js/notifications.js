const NOTIF_PAGE_SIZE = 8;

let notifOffset = 0;
let notifHasMore = false;

function notifIcon(type) {
  const labels = { like: "BG", follow: "TK", made_it: "PI", comment: "YR" };
  const cls = { like: "like", follow: "follow", made_it: "made_it" };
  const label = labels[type] || "BD";
  const mod = cls[type] ? ` notification-item__icon--${cls[type]}` : "";
  return `<span class="notification-item__icon${mod}">${label}</span>`;
}

function renderNotificationItem(n) {
  const href = n.recipe?.id
    ? `recipe.html?id=${n.recipe.id}`
    : n.actor?.id
      ? `profile.html?id=${n.actor.id}`
      : "#";
  return `
    <div class="notification-item ${n.read ? "" : "notification-item--unread"}" data-id="${n.id}">
      <a href="${href}" class="notification-item__link">
        ${notifIcon(n.type)}
        <div class="notification-item__body">
          <p>${n.message}</p>
          <time>${formatRelativeTime(n.createdAt)}</time>
        </div>
      </a>
      ${
        !n.read
          ? `<button type="button" class="notification-mark-read" data-id="${n.id}" title="Okundu işaretle">Okundu</button>`
          : ""
      }
    </div>
  `;
}

async function markOneNotificationRead(id, el) {
  try {
    await markNotificationReadInApi(id);
    el.classList.remove("notification-item--unread");
    el.querySelector(".notification-mark-read")?.remove();
    const unread = Math.max(0, (window.__notificationUnread || 1) - 1);
    window.__notificationUnread = unread;
    updateNotificationBadges(unread);
  } catch (err) {
    if (typeof showToast === "function") showToast(err.message, "error");
  }
}

function formatRelativeTime(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "az önce";
  if (mins < 60) return `${mins} dk önce`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} sa önce`;
  return new Date(iso).toLocaleDateString("tr-TR");
}

function bindNotificationItems(feed) {
  feed.querySelectorAll(".notification-item").forEach((el) => {
    if (el.dataset.bound) return;
    el.dataset.bound = "1";
    el.querySelector(".notification-mark-read")?.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      await markOneNotificationRead(el.dataset.id, el);
    });
    el.querySelector(".notification-item__link")?.addEventListener("click", async () => {
      if (!el.classList.contains("notification-item--unread")) return;
      await markOneNotificationRead(el.dataset.id, el);
    });
  });
}

function renderLoadMoreButton(feed) {
  feed.querySelector(".notifications-more")?.remove();
  if (!notifHasMore) return;
  feed.insertAdjacentHTML(
    "beforeend",
    `<div class="notifications-more"><button type="button" class="btn btn--ghost" id="notif-load-more">Eski bildirimleri gör</button></div>`
  );
  document.getElementById("notif-load-more")?.addEventListener("click", loadMoreNotifications);
}

async function loadMoreNotifications() {
  const feed = document.getElementById("notifications-feed");
  const btn = document.getElementById("notif-load-more");
  if (!feed || btn?.disabled) return;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Yükleniyor…";
  }

  try {
    const result = await fetchNotificationsFromApi(NOTIF_PAGE_SIZE, notifOffset);
    if (result.offline) {
      if (typeof showToast === "function") showToast("Bağlantı hatası.", "error");
      return;
    }
    notifHasMore = result.hasMore;
    if (result.notifications.length) {
      feed.insertAdjacentHTML("beforeend", result.notifications.map(renderNotificationItem).join(""));
      notifOffset += result.notifications.length;
      bindNotificationItems(feed);
    } else {
      notifHasMore = false;
    }
    renderLoadMoreButton(feed);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Eski bildirimleri gör";
    }
  }
}

async function loadNotifications(reset = true) {
  const feed = document.getElementById("notifications-feed");
  if (!feed) return;

  if (reset) {
    notifOffset = 0;
    notifHasMore = false;
  }

  const result = await fetchNotificationsFromApi(NOTIF_PAGE_SIZE, 0).catch(() => ({
    offline: true,
    notifications: [],
  }));
  if (result.offline) {
    feed.innerHTML = `<p class="empty-msg">Bağlantı hatası.</p>`;
    return;
  }

  window.__notificationUnread = result.unread;
  updateNotificationBadges(result.unread);
  notifOffset = result.notifications.length;
  notifHasMore = result.hasMore;

  if (!result.notifications.length) {
    feed.innerHTML = `<p class="empty-msg">Henüz bildirim yok.</p>`;
    return;
  }

  feed.innerHTML = result.notifications.map(renderNotificationItem).join("");
  bindNotificationItems(feed);
  renderLoadMoreButton(feed);
}

function updateNotificationBadges(count) {
  document.querySelectorAll("[data-notif-badge]").forEach((el) => {
    if (count > 0) {
      el.textContent = count > 99 ? "99+" : String(count);
      el.classList.remove("hidden");
    } else {
      el.textContent = "";
      el.classList.add("hidden");
    }
  });
}

async function initNotificationsPage() {
  if (!requireAuth("notifications.html")) return;

  document.getElementById("notif-read-all")?.addEventListener("click", async () => {
    try {
      await markAllNotificationsReadInApi();
      await loadNotifications(true);
      showToast("Tümü okundu", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  await loadNotifications(true);
}

document.addEventListener("DOMContentLoaded", initNotificationsPage);

window.refreshNotifications = () => loadNotifications(true);
