let notificationStream = null;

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

function startNotificationStream() {
  if (!isLoggedIn() || notificationStream) return;
  notificationStream = connectNotificationStream((data) => {
    if (data.event !== "notification" || !data.notification) return;

    const unread = (window.__notificationUnread || 0) + 1;
    window.__notificationUnread = unread;
    if (typeof updateNotificationBadges === "function") {
      updateNotificationBadges(unread);
    }

    if (typeof showToast === "function") {
      showToast(data.notification.message, "info");
    }

    if (typeof window.refreshNotifications === "function") {
      window.refreshNotifications();
    }
  });
}

async function initRealtime() {
  if (!isLoggedIn()) return;
  const result = await fetchNotificationCountFromApi().catch(() => ({ offline: true, unread: 0 }));
  if (!result.offline) {
    window.__notificationUnread = result.unread;
    if (typeof updateNotificationBadges === "function") {
      updateNotificationBadges(result.unread);
    }
  }
  startNotificationStream();
}

document.addEventListener("DOMContentLoaded", () => {
  setTimeout(initRealtime, 500);
});
