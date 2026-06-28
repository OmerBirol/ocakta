const SIDEBAR_ICONS = {
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3-3"/></svg>`,
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z"/></svg>`,
  explore: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  add: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>`,
  activity: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  bookmark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  chevron: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`,
  import: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>`,
  stats: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>`,
  challenge: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`,
  cart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`,
  bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
};

async function initSidebar() {
  const root = document.getElementById("sidebar-root");
  if (!root) return;
  await ensureStoreLoaded();

  let activityCount = 0;
  let notifCount = 0;
  if (isLoggedIn()) {
    const activityResult = await fetchMyActivityCountFromApi().catch(() => ({ offline: true, count: 0 }));
    if (!activityResult.offline) activityCount = activityResult.count;
    const notifResult = await fetchNotificationCountFromApi().catch(() => ({ offline: true, unread: 0 }));
    if (!notifResult.offline) {
      notifCount = notifResult.unread;
      window.__notificationUnread = notifCount;
    }
  }

  const page = document.body.dataset.page || "explore";
  const collectionTab =
    document.body.dataset.collection ||
    (page === "collection"
      ? new URLSearchParams(window.location.search).get("tab") || "all"
      : "");
  const collapsed = localStorage.getItem(SIDEBAR_KEY) === "true";

  if (collapsed) document.body.classList.add("sidebar-collapsed");

  root.innerHTML = renderSidebar(page, collectionTab, activityCount, notifCount);
  bindSidebarEvents(page);
}

function renderSidebar(activePage, activeCollection, activityCount = 0, notifCount = 0) {
  const counts = getCollectionCounts();
  const loggedIn = isLoggedIn();
  const loginRedirect = (path) => `login.html?redirect=${encodeURIComponent(path)}`;
  const protectedHref = (path) => (loggedIn ? path : loginRedirect(path));

  const navItems = [
    { id: "home", label: "Ana Sayfa", href: "index.html", icon: "home" },
    { id: "explore", label: "Keşfet", href: "explore.html", icon: "explore" },
    { id: "stats", label: "Tarif İstatistikleri", href: protectedHref("collection.html?tab=yours"), icon: "stats" },
    { id: "add", label: "Tarif Paylaş", href: protectedHref("add.html"), icon: "add" },
    { id: "activity", label: "Aktivite", href: protectedHref("activity.html"), icon: "activity", badge: activityCount },
    { id: "notifications", label: "Bildirimler", href: protectedHref("notifications.html"), icon: "bell", badge: notifCount, badgeAttr: "data-notif-badge" },
    { id: "shopping", label: "Alışveriş Listesi", href: protectedHref("shopping-list.html"), icon: "cart" },
  ];

  const navHtml = navItems
    .map(
      (item) => `
      <a href="${item.href}" class="sidebar-nav__item ${activePage === item.id ? "sidebar-nav__item--active" : ""} ${item.accent ? "sidebar-nav__item--accent" : ""}" title="${item.label}">
        <span class="sidebar-nav__icon">${SIDEBAR_ICONS[item.icon]}</span>
        <span class="sidebar-nav__label">${item.label}</span>
        ${item.badge > 0 ? `<span class="sidebar-nav__badge" ${item.badgeAttr || ""}>${item.badge}</span>` : item.badgeAttr ? `<span class="sidebar-nav__badge hidden" ${item.badgeAttr}></span>` : ""}
      </a>
    `
    )
    .join("");

  const collectionHtml = COLLECTION_TABS.map(
    (tab) => `
    <a href="${protectedHref(`collection.html?tab=${tab.id}`)}" class="sidebar-collection__item ${activeCollection === tab.id ? "sidebar-collection__item--active" : ""}" title="${tab.label}">
      <span class="sidebar-collection__icon">${SIDEBAR_ICONS[tab.icon]}</span>
      <span class="sidebar-collection__text">
        <span class="sidebar-collection__label">${tab.label}</span>
        <span class="sidebar-collection__count">${counts[tab.id]} tarif</span>
      </span>
    </a>
  `
  ).join("");

  return `
    <aside class="sidebar" id="sidebar">
      <div class="sidebar__top">
        <a href="index.html" class="sidebar__logo">
          <span class="sidebar__logo-icon">🍳</span>
          <span class="sidebar__logo-text">Ocakta</span>
        </a>
        <button type="button" class="sidebar__collapse" id="sidebar-collapse" aria-label="Menüyü daralt">
          ${SIDEBAR_ICONS.chevron}
        </button>
      </div>

      <form class="sidebar-search" id="sidebar-search-form" action="explore.html" method="get" title="Tarif ara">
        <span class="sidebar-search__icon">${SIDEBAR_ICONS.search}</span>
        <input type="search" name="q" class="sidebar-search__input" placeholder="Ara" aria-label="Tarif ara" />
      </form>

      <nav class="sidebar-nav">${navHtml}</nav>

      <div class="sidebar-collection">
        <div class="sidebar-collection__header">
          <span class="sidebar-collection__header-icon">${SIDEBAR_ICONS.book}</span>
          <span class="sidebar-collection__header-text">Koleksiyonum</span>
        </div>

        <form class="sidebar-collection-search" id="collection-search-form">
          <input type="search" class="sidebar-collection-search__input" id="collection-search-input" placeholder="Koleksiyonumda ara" aria-label="Koleksiyonumda ara" />
        </form>

        <div class="sidebar-collection__list">${collectionHtml}</div>
      </div>

      <div class="sidebar-footer">
        ${renderSidebarUser()}
      </div>
    </aside>
    <div class="sidebar-overlay" id="sidebar-overlay"></div>
  `;
}

function renderSidebarUser() {
  const user = getCurrentUser();
  if (user) {
    return `
      <a href="profile.html?id=${user.id}" class="sidebar-footer__user" title="${user.displayName}">
        <span class="sidebar-footer__avatar">${user.avatarEmoji || "🍳"}</span>
        <span class="sidebar-footer__name">${user.displayName}</span>
      </a>
      <button type="button" class="sidebar-footer__logout" id="sidebar-logout">Çıkış</button>
    `;
  }
  return `<a href="login.html" class="sidebar-footer__login">Giriş Yap</a>`;
}

function bindSidebarEvents(activePage) {
  const collapseBtn = document.getElementById("sidebar-collapse");
  const overlay = document.getElementById("sidebar-overlay");
  const mobileToggle = document.getElementById("mobile-menu-btn");
  const collectionSearchForm = document.getElementById("collection-search-form");
  const collectionSearchInput = document.getElementById("collection-search-input");

  collapseBtn?.addEventListener("click", () => {
    const collapsed = document.body.classList.toggle("sidebar-collapsed");
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "true" : "false");
  });

  mobileToggle?.addEventListener("click", () => {
    document.body.classList.toggle("sidebar-open");
  });

  overlay?.addEventListener("click", () => {
    document.body.classList.remove("sidebar-open");
  });

  if (activePage === "collection" && collectionSearchForm) {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q") || "";
    if (collectionSearchInput) collectionSearchInput.value = q;

    collectionSearchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const tab = params.get("tab") || "all";
      const query = collectionSearchInput.value.trim();
      const url = query
        ? `collection.html?tab=${tab}&q=${encodeURIComponent(query)}`
        : `collection.html?tab=${tab}`;
      window.location.href = isLoggedIn()
        ? url
        : `login.html?redirect=${encodeURIComponent(url)}`;
    });
  } else if (collectionSearchForm) {
    collectionSearchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const query = collectionSearchInput?.value.trim();
      const url = query ? `collection.html?tab=all&q=${encodeURIComponent(query)}` : "collection.html";
      window.location.href = isLoggedIn()
        ? url
        : `login.html?redirect=${encodeURIComponent(url)}`;
    });
  }

  const sidebarSearchInput = document.querySelector(".sidebar-search__input");
  if (activePage === "explore" && sidebarSearchInput) {
    const params = new URLSearchParams(window.location.search);
    sidebarSearchInput.value = params.get("q") || "";
  }

  document.getElementById("sidebar-logout")?.addEventListener("click", () => {
    logout();
    window.location.href = "index.html";
  });
}

document.addEventListener("DOMContentLoaded", initSidebar);
