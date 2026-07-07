let activeCategory = "all";
let activeSort = "newest";
let searchQuery = "";
let searchMode = "recipes";
let saveRecentSearches = true;
let activeFilter = "all";
let friendsMode = false;
let activePage = 1;
const PAGE_SIZE = 12;
let feedPagination = null;
let advancedFilters = {
  maxTime: "",
  minTime: "",
  maxBudget: "",
  maxCalories: "",
};

async function initExplore() {
  const params = new URLSearchParams(window.location.search);
  const urlMode = params.get("mode") || "";
  if (urlMode === "pantry") {
    const ingredients = params.get("ingredients") || "";
    const url = new URL(window.location.href);
    url.searchParams.delete("mode");
    url.searchParams.delete("ingredients");
    if (ingredients.trim()) url.searchParams.set("q", ingredients.replace(/[,+;]/g, " ").trim());
    history.replaceState(null, "", url);
  }
  const freshParams = new URLSearchParams(window.location.search);
  searchMode = freshParams.get("mode") === "friends" ? "users" : "recipes";
  searchQuery = freshParams.get("q") || "";
  activeCategory = freshParams.get("category") || "all";
  activeFilter = freshParams.get("filter") || "all";
  friendsMode = searchMode === "users";

  const grid = document.getElementById("recipe-grid");
  if (grid && searchMode === "recipes") grid.innerHTML = '<p class="loading-msg">Tarifler yükleniyor…</p>';

  await ensureStoreLoaded();
  await initExploreSearchUI();

  if (searchMode !== "recipes") return;

  if (activeFilter === "following") {
    setActiveTab("following");
  }

  renderFilters();
  const filters = document.getElementById("category-filters");
  if (filters) {
    filters.classList.toggle("hidden", activeFilter === "following");
  }
  await renderFeed();
  bindExploreTabs();

  document.getElementById("sort-select").addEventListener("change", async (e) => {
    activeSort = e.target.value;
    activePage = 1;
    await renderFeed();
  });

  document.getElementById("filter-apply")?.addEventListener("click", async () => {
    advancedFilters = {
      maxTime: document.getElementById("filter-max-time")?.value || "",
      minTime: document.getElementById("filter-min-time")?.value || "",
      maxBudget: document.getElementById("filter-max-budget")?.value || "",
      maxCalories: document.getElementById("filter-max-calories")?.value || "",
    };
    activePage = 1;
    updateFilterBadge();
    document.getElementById("advanced-filters")?.removeAttribute("open");
    await renderFeed();
  });

  document.getElementById("filter-reset")?.addEventListener("click", async () => {
    ["filter-max-time", "filter-min-time", "filter-max-budget", "filter-max-calories"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    advancedFilters = { maxTime: "", minTime: "", maxBudget: "", maxCalories: "" };
    activePage = 1;
    updateFilterBadge();
    await renderFeed();
  });
}

function updateFilterBadge() {
  const badge = document.getElementById("filter-active-badge");
  if (!badge) return;
  const active = Object.values(advancedFilters).some((v) => String(v).trim() !== "");
  badge.classList.toggle("hidden", !active);
}

function bindExploreTabs() {
  document.querySelectorAll(".explore-tab").forEach((tab) => {
    tab.addEventListener("click", async () => {
      activeFilter = tab.dataset.filter;
      activePage = 1;
      setActiveTab(activeFilter);
      const filters = document.getElementById("category-filters");
      if (filters) {
        filters.classList.toggle("hidden", activeFilter === "following");
      }
      await renderFeed();
    });
  });
}

function setActiveTab(filter) {
  document.querySelectorAll(".explore-tab").forEach((tab) => {
    tab.classList.toggle("explore-tab--active", tab.dataset.filter === filter);
  });
}

async function renderFriendsSearch(query) {
  const container = document.getElementById("friends-results");
  container.classList.remove("hidden");
  const users = query ? await searchUsers(query) : [];

  document.title = query ? `"${query}" — Arkadaş bul — Ocakta` : "Arkadaş bul — Ocakta";

  const searchBar = `
    <form class="friends-search-form" id="friends-search-form">
      <input type="search" name="q" class="friends-search-input" value="${escapeHtml(query)}" placeholder="İsim veya kullanıcı adı..." aria-label="Arkadaş ara" />
    </form>
  `;

  if (!query) {
    const suggested = await fetchSuggestedUsers(8);
    const suggestedHtml = suggested.length
      ? suggested.map(renderFriendsUserRow).join("")
      : `<p class="friends-search-empty">Önerilecek kullanıcı yok.</p>`;
    container.innerHTML = `
      <div class="friends-search-page">
        <a href="index.html" class="friends-search-back" aria-label="Geri dön">←</a>
        <h1 class="friends-search-title">Arkadaş bul</h1>
        <p class="friends-search-subtitle">İsim veya kullanıcı adıyla ara</p>
        ${searchBar}
        <div class="friends-user-list">${suggestedHtml}</div>
      </div>
    `;
    bindFriendsSearchForm();
    bindFollowButtons();
    return;
  }

  if (users.length === 0) {
    container.innerHTML = `
      <div class="friends-search-page">
        <a href="index.html" class="friends-search-back" aria-label="Geri dön">←</a>
        <h1 class="friends-search-title">'${escapeHtml(query)}' içeren kullanıcılar <span class="friends-search-count">(0)</span></h1>
        ${searchBar}
        <p class="friends-search-empty">Sonuç bulunamadı. Farklı bir isim dene.</p>
      </div>
    `;
    bindFriendsSearchForm();
    return;
  }

  container.innerHTML = `
    <div class="friends-search-page">
      <a href="index.html" class="friends-search-back" aria-label="Geri dön">←</a>
      <h1 class="friends-search-title">'${escapeHtml(query)}' içeren kullanıcılar <span class="friends-search-count">(${users.length})</span></h1>
      ${searchBar}
      <div class="friends-user-list">${users.map(renderFriendsUserRow).join("")}</div>
    </div>
  `;
  bindFriendsSearchForm();
  bindFollowButtons();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

function bindFriendsSearchForm() {
  const form = document.getElementById("friends-search-form");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = form.querySelector('input[name="q"]')?.value.trim();
    if (q) {
      window.location.href = `explore.html?mode=friends&q=${encodeURIComponent(q)}`;
    } else {
      window.location.href = "explore.html?mode=friends";
    }
  });
}

function renderFriendsUserRow(user) {
  const recipeCount = resolveUserRecipeCount(user);
  const following = isFollowing(user.id);
  const loggedIn = isLoggedIn();

  return `
    <article class="friends-user-row">
      <a href="profile.html?id=${user.id}" class="friends-user-row__link">
        <span class="friends-user-row__avatar" style="background:${user.bannerColor || "#c45c26"}">${user.avatarEmoji || "🍳"}</span>
        <span class="friends-user-row__info">
          <strong class="friends-user-row__name">${user.displayName}${isAccountVerified(user) ? renderVerifiedBadgeHtml("profile-verified-badge--sm") : ""}</strong>
          <span class="friends-user-row__handle">@${user.username}</span>
          <span class="friends-user-row__meta">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
            ${recipeCount} tarif
          </span>
        </span>
      </a>
      ${
        loggedIn
          ? `<button type="button" class="friends-user-row__follow follow-btn ${following ? "friends-user-row__follow--active" : ""}" data-user-id="${user.id}">${following ? "Takiptesin" : "Takip Et"}</button>`
          : `<a href="login.html" class="friends-user-row__follow">Takip Et</a>`
      }
    </article>
  `;
}

function renderUserCard(user) {
  return renderFriendsUserRow(user);
}

function bindFollowButtons() {
  document.querySelectorAll(".follow-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
      const result = await toggleFollow(btn.dataset.userId);
      if (!result.ok) {
        showToast(result.error, "error");
        if (result.error.includes("giriş")) window.location.href = "login.html";
        return;
      }
      btn.textContent = result.following ? "Takiptesin" : "Takip Et";
      btn.classList.toggle("friends-user-row__follow--active", result.following);
    });
  });
}

function renderFilters() {
  const container = document.getElementById("category-filters");
  const cats = Object.values(CATEGORIES);

  container.innerHTML = cats
    .map(
      (cat) => `
      <button
        class="filter-chip ${cat.id === activeCategory ? "filter-chip--active" : ""}"
        data-category="${cat.id}"
        style="--chip-color: ${cat.color}"
      >
        ${cat.label}
      </button>
    `
    )
    .join("");

  container.querySelectorAll(".filter-chip").forEach((btn) => {
    btn.addEventListener("click", async () => {
      activeCategory = btn.dataset.category;
      activePage = 1;
      renderFilters();
      await renderFeed();
    });
  });
}

function sortRecipes(recipes) {
  const sorted = [...recipes];
  switch (activeSort) {
    case "popular":
      return sorted.sort((a, b) => getDisplayLikes(b) - getDisplayLikes(a));
    case "quick":
      return sorted.sort((a, b) => getTotalTime(a) - getTotalTime(b));
    case "cheap":
      return sorted.sort((a, b) => (a.budget || 0) - (b.budget || 0));
    case "newest":
    default:
      return sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
}

function getExploreRecipes() {
  let recipes =
    activeFilter === "following" ? getRecipesFromFollowing() : getPublicRecipes();

  if (activeCategory !== "all") {
    recipes = recipes.filter((r) => r.category === activeCategory);
  }

  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    recipes = recipes.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.author.toLowerCase().includes(q) ||
        (CATEGORIES[r.category]?.label || "").toLowerCase().includes(q) ||
        (r.ingredients || []).some((i) => i.toLowerCase().includes(q))
    );
  }

  return recipes;
}

function ensureFeedTitle() {
  let title = document.getElementById("feed-title");
  if (title) return title;
  const header = document.querySelector(".feed-header");
  if (!header) return null;
  title = document.createElement("h2");
  title.className = "feed-title";
  title.id = "feed-title";
  title.textContent = "Tüm tarifler";
  header.insertBefore(title, header.firstChild);
  return title;
}

async function renderFeed() {
  const grid = document.getElementById("recipe-grid");
  const empty = document.getElementById("empty-state");
  const title = ensureFeedTitle();
  const paginationEl = document.getElementById("feed-pagination");

  if (!grid) return;

  grid.innerHTML = '<p class="loading-msg">Tarifler yükleniyor…</p>';
  paginationEl?.classList.add("hidden");

  try {
  const apiParams = {
    q: searchQuery.trim(),
    category: activeCategory !== "all" ? activeCategory : "",
    following: activeFilter === "following" ? "1" : "",
    page: activePage,
    limit: PAGE_SIZE,
    sort: activeSort,
    maxTime: advancedFilters.maxTime,
    minTime: advancedFilters.minTime,
    maxBudget: advancedFilters.maxBudget,
    maxCalories: advancedFilters.maxCalories,
  };
  const apiResult = await fetchRecipesFromApi(apiParams).catch(() => ({ offline: true, recipes: [], pagination: null }));

  let recipes;
  if (!apiResult.offline) {
    recipeCache = mergeRecipeCache(apiResult.recipes);
    recipes = apiResult.recipes;
    feedPagination = apiResult.pagination;
  } else {
    await ensureStoreLoaded(activeFilter === "following");
    const all = sortRecipes(getExploreRecipes());
    const total = all.length;
    feedPagination = {
      page: activePage,
      limit: PAGE_SIZE,
      total,
      totalPages: total ? Math.ceil(total / PAGE_SIZE) : 0,
    };
    const start = (activePage - 1) * PAGE_SIZE;
    recipes = all.slice(start, start + PAGE_SIZE);
  }

  if (activeFilter === "following") {
    if (title) {
      title.textContent = searchQuery.trim()
        ? `Arkadaşlarından: "${searchQuery}"`
        : "Arkadaşlarından";
    }
  } else if (searchQuery.trim()) {
    if (title) title.textContent = `"${searchQuery}" için sonuçlar`;
  } else if (title) {
    title.textContent =
      activeCategory === "all"
        ? "Tüm tarifler"
        : CATEGORIES[activeCategory].label;
  }

  if (recipes.length === 0) {
    grid.innerHTML = "";
    paginationEl?.classList.add("hidden");
    empty?.classList.remove("hidden");
    if (activeFilter === "following" && !isLoggedIn()) {
      empty?.querySelector("h3") && (empty.querySelector("h3").textContent = "Giriş yapmalısın");
      empty?.querySelector("p") && (empty.querySelector("p").textContent = "Arkadaşlarının tariflerini görmek için giriş yap.");
    } else if (activeFilter === "following") {
      empty?.querySelector("h3") && (empty.querySelector("h3").textContent = "Henüz takip ettiğin kimse yok");
      empty?.querySelector("p") && (empty.querySelector("p").textContent = "Şefleri keşfet ve takip etmeye başla.");
    }
    return;
  }

  empty?.classList.add("hidden");
  grid.innerHTML = recipes
    .map((recipe) => renderRecipeCard(recipe))
    .join("");
  renderPagination();
  } catch (err) {
    console.error(err);
    grid.innerHTML = '<p class="error-msg">Tarifler yüklenemedi. Sayfayı yenile.</p>';
  }
}

function renderPagination() {
  const paginationEl = document.getElementById("feed-pagination");
  if (!paginationEl || !feedPagination) {
    paginationEl?.classList.add("hidden");
    return;
  }

  const { page, totalPages, total } = feedPagination;
  if (!totalPages || totalPages <= 1) {
    paginationEl.classList.add("hidden");
    return;
  }

  paginationEl.classList.remove("hidden");
  paginationEl.innerHTML = `
    <button type="button" class="pagination__btn" data-page="prev" ${page <= 1 ? "disabled" : ""}>← Önceki</button>
    <span class="pagination__info">Sayfa ${page} / ${totalPages} · ${total} tarif</span>
    <button type="button" class="pagination__btn" data-page="next" ${page >= totalPages ? "disabled" : ""}>Sonraki →</button>
  `;

  paginationEl.querySelector('[data-page="prev"]')?.addEventListener("click", async () => {
    if (activePage > 1) {
      activePage -= 1;
      await renderFeed();
      document.getElementById("recipe-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  paginationEl.querySelector('[data-page="next"]')?.addEventListener("click", async () => {
    if (activePage < totalPages) {
      activePage += 1;
      await renderFeed();
      document.getElementById("recipe-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}

async function initExploreSearchUI() {
  const input = document.getElementById("explore-search-input");
  const form = document.getElementById("explore-search-form");
  if (!input || !form) return;

  if (isLoggedIn()) {
    const settings = await fetchUserSettingsFromApi().catch(() => ({ offline: true }));
    saveRecentSearches = settings.offline || settings.settings?.saveRecentSearches !== false;
  }

  input.value = searchQuery;
  document.querySelectorAll(".explore-mode-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      if (chip.dataset.mode === "users") {
        searchQuery = document.getElementById("explore-search-input")?.value.trim() || searchQuery;
      }
      setExploreSearchMode(chip.dataset.mode);
    });
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    await applyExploreSearch(input.value.trim());
  });

  await setExploreSearchMode(searchMode, { skipRender: searchMode === "recipes" });
}

function syncExploreUrl(mode, { query = searchQuery } = {}) {
  const url = new URL(window.location.href);
  if (mode === "users") {
    url.searchParams.set("mode", "friends");
    url.searchParams.delete("ingredients");
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
  } else {
    url.searchParams.delete("mode");
    url.searchParams.delete("ingredients");
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
  }
  history.replaceState(null, "", url);
}

function updateExploreModeChips(mode) {
  document.querySelectorAll(".explore-mode-chip").forEach((chip) => {
    const isActive = chip.dataset.mode === mode;
    chip.classList.toggle("explore-mode-chip--active", isActive);
    chip.setAttribute("aria-selected", isActive ? "true" : "false");
  });
}

async function setExploreSearchMode(mode, { skipRender = false } = {}) {
  searchMode = mode;
  friendsMode = mode === "users";
  updateExploreModeChips(mode);

  const input = document.getElementById("explore-search-input");
  if (input) {
    input.placeholder =
      mode === "users" ? "İsim veya kullanıcı adı ara..." : "Tarif veya malzeme ara...";
  }

  const tabs = document.getElementById("explore-tabs");
  const recipeExplore = document.getElementById("recipe-explore");
  const friendsResults = document.getElementById("friends-results");

  if (mode === "users") {
    tabs?.classList.add("hidden");
    recipeExplore?.classList.add("hidden");
    friendsResults?.classList.remove("hidden");
    syncExploreUrl("users");
    if (!skipRender) await renderFriendsSearch(searchQuery);
  } else {
    friendsResults?.classList.add("hidden");
    recipeExplore?.classList.remove("hidden");
    tabs?.classList.remove("hidden");
    syncExploreUrl("recipes");
    if (!skipRender) {
      activePage = 1;
      await renderFeed();
    }
  }

  await renderExploreRecents();
}

async function applyExploreSearch(query) {
  const input = document.getElementById("explore-search-input");
  if (input) input.value = query;

  if (searchMode === "users") {
    searchQuery = query;
    syncExploreUrl("users", { query });
    if (isLoggedIn() && saveRecentSearches && query) {
      await addRecentSearchToApi("users", query).catch(() => null);
    }
    await renderFriendsSearch(query);
    await renderExploreRecents();
    return;
  }

  searchQuery = query;
  syncExploreUrl("recipes", { query });
  if (isLoggedIn() && saveRecentSearches && query) {
    await addRecentSearchToApi("recipes", query).catch(() => null);
  }
  activePage = 1;
  await renderFeed();
  await renderExploreRecents();
}

async function renderExploreRecents() {
  const wrap = document.getElementById("explore-recents");
  if (!wrap || !isLoggedIn()) {
    wrap?.classList.add("hidden");
    return;
  }
  const type = searchMode === "users" ? "users" : "recipes";
  const result = await fetchRecentSearchesFromApi(type).catch(() => ({ offline: true, items: [] }));
  const items = result.offline ? [] : result.items || [];
  if (!items.length) {
    wrap.classList.add("hidden");
    return;
  }
  wrap.classList.remove("hidden");
  wrap.innerHTML = `
    <div class="explore-recents__head">
      <span>Son aramalar</span>
      <button type="button" class="explore-recents__clear" id="clear-explore-recents">Temizle</button>
    </div>
    <div class="explore-recents__chips">
      ${items
        .map(
          (item) => `
        <span class="explore-recent-item">
          <button type="button" class="explore-recent-chip" data-q="${escapeHtml(item)}">${escapeHtml(item)}</button>
          <button type="button" class="explore-recent-remove" data-q="${escapeHtml(item)}" aria-label="Kaldır">×</button>
        </span>`
        )
        .join("")}
    </div>
  `;
  wrap.querySelectorAll(".explore-recent-chip").forEach((btn) => {
    btn.addEventListener("click", () => applyExploreSearch(btn.dataset.q));
  });
  wrap.querySelectorAll(".explore-recent-remove").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      await removeRecentSearchFromApi(type, btn.dataset.q);
      await renderExploreRecents();
    });
  });
  document.getElementById("clear-explore-recents")?.addEventListener("click", async () => {
    await clearRecentSearchesInApi(type);
    await renderExploreRecents();
  });
}

document.addEventListener("DOMContentLoaded", initExplore);
