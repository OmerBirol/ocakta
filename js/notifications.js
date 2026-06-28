function notifIcon(type) {
  if (type === "like") return "❤️";
  if (type === "follow") return "👤";
  if (type === "made_it") return "📷";
  return "🔔";
}

function renderNotificationItem(n) {
  const href = n.recipe?.id
    ? `recipe.html?id=${n.recipe.id}`
    : n.actor?.id
      ? `profile.html?id=${n.actor.id}`
      : "#";
  return `
    <a href="${href}" class="notification-item ${n.read ? "" : "notification-item--unread"}" data-id="${n.id}">
      <span class="notification-item__icon">${notifIcon(n.type)}</span>
      <div class="notification-item__body">
        <p>${n.message}</p>
        <time>${formatRelativeTime(n.createdAt)}</time>
      </div>
    </a>
  `;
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

async function loadNotifications() {
  const feed = document.getElementById("notifications-feed");
  if (!feed) return;

  const result = await fetchNotificationsFromApi().catch(() => ({ offline: true, notifications: [] }));
  if (result.offline) {
    feed.innerHTML = `<p class="empty-msg">Bağlantı hatası.</p>`;
    return;
  }

  window.__notificationUnread = result.unread;
  updateNotificationBadges(result.unread);

  if (!result.notifications.length) {
    feed.innerHTML = `<p class="empty-msg">Henüz bildirim yok.</p>`;
    return;
  }

  feed.innerHTML = result.notifications.map(renderNotificationItem).join("");

  feed.querySelectorAll(".notification-item").forEach((el) => {
    el.addEventListener("click", async () => {
      if (!el.classList.contains("notification-item--unread")) return;
      try {
        await markNotificationReadInApi(el.dataset.id);
        el.classList.remove("notification-item--unread");
        const unread = Math.max(0, (window.__notificationUnread || 1) - 1);
        window.__notificationUnread = unread;
        updateNotificationBadges(unread);
      } catch {
        /* ignore */
      }
    });
  });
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
      await loadNotifications();
      showToast("Tümü okundu", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  await loadNotifications();
}

document.addEventListener("DOMContentLoaded", initNotificationsPage);

window.refreshNotifications = loadNotifications;
