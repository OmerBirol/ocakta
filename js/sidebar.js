/** Üst navigasyon — metin tabanlı, ikonsuz */

function userInitials(name) {
  const parts = String(name || "O").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0][0] || "O").toUpperCase();
}

async function initNavbar() {
  const root = document.getElementById("sidebar-root");
  if (!root) return;
  await ensureStoreLoaded();

  let notifCount = 0;
  if (isLoggedIn()) {
    const notifResult = await fetchNotificationCountFromApi().catch(() => ({ offline: true, unread: 0 }));
    if (!notifResult.offline) {
      notifCount = notifResult.unread;
      window.__notificationUnread = notifCount;
    }
  }

  const page = document.body.dataset.page || "explore";
  root.innerHTML = renderNavbar(page, notifCount);
  bindNavbarEvents();
  document.body.classList.add("has-topnav");
}

function renderNavbar(activePage, notifCount = 0) {
  const loggedIn = isLoggedIn();
  const loginRedirect = (path) => `login.html?redirect=${encodeURIComponent(path)}`;
  const protectedHref = (path) => (loggedIn ? path : loginRedirect(path));

  const navItems = [
    { id: "home", label: "Ana Sayfa", href: "index.html" },
    { id: "explore", label: "Keşfet", href: "explore.html" },
    { id: "add", label: "Paylaş", href: protectedHref("add.html") },
    { id: "collection", label: "Defterim", href: protectedHref("collection.html") },
    {
      id: "notifications",
      label: notifCount > 0 ? `Bildirimler (${notifCount > 99 ? "99+" : notifCount})` : "Bildirimler",
      href: protectedHref("notifications.html"),
      notifLink: true,
    },
    { id: "shopping", label: "Alışveriş", href: protectedHref("shopping-list.html") },
  ];

  const linksHtml = navItems
    .map((item) => {
      const isActive = activePage === item.id;
      return `
      <a href="${item.href}" class="topnav__link ${isActive ? "topnav__link--active" : ""}"${item.notifLink ? " data-notif-link" : ""} aria-current="${isActive ? "page" : "false"}">
        ${item.label}
      </a>`;
    })
    .join("");

  const user = getCurrentUser();
  const userHtml = user
    ? `<a href="profile.html?id=${user.id}" class="topnav__user ${activePage === "profile" ? "topnav__user--active" : ""}" title="Hesabım">
         <span class="topnav__avatar">${userInitials(user.displayName)}</span>
         <span class="topnav__username">Hesabım</span>
       </a>
       <a href="settings.html" class="topnav__settings ${activePage === "settings" ? "topnav__settings--active" : ""}">Ayarlar</a>
       <button type="button" class="topnav__logout" id="navbar-logout">Çıkış</button>`
    : `<a href="login.html" class="btn btn--ghost btn--sm">Giriş</a>
       <a href="register.html" class="btn btn--primary btn--sm">Kayıt ol</a>`;

  return `
    <header class="topnav" id="topnav">
      <div class="topnav__inner">
        <a href="index.html" class="topnav__brand ${activePage === "home" ? "topnav__brand--active" : ""}">Ocakta</a>

        <button type="button" class="topnav__toggle" id="topnav-toggle" aria-label="Menüyü aç">Menü</button>

        <nav class="topnav__nav" id="topnav-nav" aria-label="Ana menü">${linksHtml}</nav>

        <div class="topnav__actions">${userHtml}</div>
      </div>
    </header>
  `;
}

function bindNavbarEvents() {
  document.getElementById("topnav-toggle")?.addEventListener("click", () => {
    document.getElementById("topnav-nav")?.classList.toggle("topnav__nav--open");
  });

  document.getElementById("navbar-logout")?.addEventListener("click", () => {
    logout();
    window.location.href = "index.html";
  });
}

function refreshSidebarCounts() {}

document.addEventListener("DOMContentLoaded", initNavbar);
