let notificationStream = null;
let notificationsEnabled = true;

function stopNotificationStream() {
  if (notificationStream) {
    notificationStream.close?.();
    notificationStream = null;
  }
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
  document.querySelectorAll("[data-notif-link]").forEach((el) => {
    el.textContent = count > 0 ? `Bildirimler (${count > 99 ? "99+" : count})` : "Bildirimler";
  });
}

function startNotificationStream() {
  if (!isLoggedIn() || notificationStream || !notificationsEnabled) return;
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
  const settingsResult = await fetchUserSettingsFromApi().catch(() => ({ offline: true }));
  if (!settingsResult.offline && settingsResult.settings) {
    notificationsEnabled = settingsResult.settings.notificationsEnabled !== false;
  }
  const result = await fetchNotificationCountFromApi().catch(() => ({ offline: true, unread: 0 }));
  if (!result.offline) {
    window.__notificationUnread = result.unread;
    if (typeof updateNotificationBadges === "function") {
      updateNotificationBadges(result.unread);
    }
  }
  if (notificationsEnabled) startNotificationStream();
}

window.stopNotificationStream = stopNotificationStream;
window.startNotificationStream = startNotificationStream;

document.addEventListener("DOMContentLoaded", () => {
  setTimeout(initRealtime, 500);
});
