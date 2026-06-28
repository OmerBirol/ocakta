let activeCategory = "all";
let activeSort = "newest";
let searchQuery = "";
let activeFilter = "all";
let friendsMode = false;
let pantryMode = false;
let pantryIngredients = "";
let pantryTerms = [];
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
  searchQuery = params.get("q") || "";
  activeCategory = params.get("category") || "all";
  activeFilter = params.get("filter") || "all";
  friendsMode = params.get("mode") === "friends";
  pantryMode = params.get("mode") === "pantry";
  pantryIngredients = params.get("ingredients") || "";
  const friendQ = params.get("q") || "";

  const grid = document.getElementById("recipe-grid");
  if (grid && !friendsMode) grid.innerHTML = '<p class="loading-msg">Tarifler yükleniyor…</p>';

  await ensureStoreLoaded();

  if (friendsMode) {
    await renderFriendsSearch(friendQ);
    document.getElementById("recipe-explore").classList.add("hidden");
    document.getElementById("explore-tabs").classList.add("hidden");
    return;
  }

  if (pantryMode) {
    const terms = syncPantryFromUrl(pantryIngredients);
    pantryIngredients = terms.join(",");
    pantryTerms = terms;
    setExplorePantryUpdateCallback((selected) => {
      pantryIngredients = selected.join(",");
      pantryTerms = selected;
      const url = new URL(window.location.href);
      url.searchParams.set("mode", "pantry");
      url.searchParams.set("ingredients", pantryIngredients);
      history.replaceState(null, "", url);
      renderExplorePantryBar(selected);
      activePage = 1;
      renderFeed();
    });
    renderExplorePantryBar(terms);
    document.getElementById("explore-tabs")?.classList.add("hidden");
  }

  if (activeFilter === "following") {
    activeFilter = "following";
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
  const users = query ? await searchUsers(query) : getAllUsers().slice(0, 12);

  document.getElementById("feed-title")?.remove();
  document.title = query ? `"${query}" — Arkadaş bul — Ocakta` : "Arkadaş bul — Ocakta";

  const searchBar = `
    <form class="friends-search-form" id="friends-search-form">
      <div class="friends-search-form__wrap">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/></svg>
        <input type="search" name="q" value="${escapeHtml(query)}" placeholder="İsim veya kullanıcı adı..." aria-label="Arkadaş ara" />
      </div>
    </form>
  `;

  if (!query) {
    container.innerHTML = `
      <div class="friends-search-page">
        <a href="index.html" class="friends-search-back" aria-label="Geri dön">←</a>
        <h1 class="friends-search-title">Arkadaş bul</h1>
        <p class="friends-search-subtitle">İsim veya kullanıcı adıyla ara</p>
        ${searchBar}
        <div class="friends-user-list">${renderSuggestedUsers()}</div>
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

function renderSuggestedUsers() {
  return getAllUsers().slice(0, 8).map(renderFriendsUserRow).join("");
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
          <strong class="friends-user-row__name">${user.displayName}</strong>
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
        <span class="filter-chip__emoji">${cat.emoji}</span>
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

  if (searchQuery.trim() && !pantryMode) {
    const q = searchQuery.trim().toLowerCase();
    recipes = recipes.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.author.toLowerCase().includes(q) ||
        (CATEGORIES[r.category]?.label || "").toLowerCase().includes(q) ||
        (r.ingredients || []).some((i) => i.toLowerCase().includes(q))
    );
  }

  if (pantryMode && pantryIngredients.trim()) {
    const terms = pantryIngredients
      .split(/[,+;]/)
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length >= 2);
    recipes = recipes.filter((r) =>
      terms.some((term) => (r.ingredients || []).some((i) => i.toLowerCase().includes(term)))
    );
    recipes.sort((a, b) => {
      const score = (recipe) =>
        terms.filter((term) => (recipe.ingredients || []).some((i) => i.toLowerCase().includes(term))).length;
      return score(b) - score(a);
    });
  }

  return recipes;
}

async function renderFeed() {
  const grid = document.getElementById("recipe-grid");
  const empty = document.getElementById("empty-state");
  const title = document.getElementById("feed-title");
  const paginationEl = document.getElementById("feed-pagination");

  grid.innerHTML = '<p class="loading-msg">Tarifler yükleniyor…</p>';
  paginationEl?.classList.add("hidden");

  const apiParams = {
    q: pantryMode ? "" : searchQuery.trim(),
    mode: pantryMode ? "pantry" : "",
    ingredients: pantryMode ? pantryIngredients : "",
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
    title.textContent = searchQuery.trim()
      ? `Arkadaşlarından: "${searchQuery}"`
      : "Arkadaşlarından";
  } else if (pantryMode) {
    document.title = "Evde ne var? — Ocakta";
    title.textContent = "Malzemene uygun tarifler";
  } else if (searchQuery.trim()) {
    title.textContent = `"${searchQuery}" için sonuçlar`;
  } else {
    title.textContent =
      activeCategory === "all"
        ? "Tüm tarifler"
        : CATEGORIES[activeCategory].label;
  }

  if (recipes.length === 0) {
    grid.innerHTML = "";
    paginationEl?.classList.add("hidden");
    empty.classList.remove("hidden");
    if (activeFilter === "following" && !isLoggedIn()) {
      empty.querySelector("h3").textContent = "Giriş yapmalısın";
      empty.querySelector("p").textContent = "Arkadaşlarının tariflerini görmek için giriş yap.";
    } else if (activeFilter === "following") {
      empty.querySelector("h3").textContent = "Henüz takip ettiğin kimse yok";
      empty.querySelector("p").textContent = "Şefleri keşfet ve takip etmeye başla.";
    }
    return;
  }

  empty.classList.add("hidden");
  grid.innerHTML = recipes
    .map((recipe) => renderRecipeCard(recipe, { pantryTerms: pantryMode ? pantryTerms : [] }))
    .join("");
  renderPagination();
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

document.addEventListener("DOMContentLoaded", initExplore);
