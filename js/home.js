async function initHome() {
  await ensureStoreLoaded();
  renderQuickCats(HOME_QUICK_CATS);
  renderIngredients(HOME_INGREDIENTS);
  renderDishes(HOME_DISHES);
  renderKeywords();
  renderChefs();
  renderFriendsFeed();
  bindHomeSearch();
}

function tileGradient(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const h1 = hash % 360;
  const h2 = (hash * 7 + 40) % 360;
  return `linear-gradient(145deg, hsl(${h1}, 42%, 52%), hsl(${h2}, 38%, 28%))`;
}

function tileInner(primarySrc, name, fallbackSrc = "") {
  const grad = tileGradient(name);
  const fallback = fallbackSrc ? ` data-fallback="${fallbackSrc}"` : "";
  const img = primarySrc
    ? `<img class="home-tile__img" src="${primarySrc}" alt="" loading="lazy"${fallback} onerror="if(this.dataset.fallback&&!this.dataset.tried){this.dataset.tried=1;this.src=this.dataset.fallback}else{this.style.display='none'}" />`
    : "";
  return `<span class="home-tile__bg" style="background:${grad}"></span>${img}`;
}

function bindHomeSearch() {
  const form = document.getElementById("home-search-form");
  const input = document.getElementById("home-search-input");
  const dropdown = document.getElementById("home-search-dropdown");
  const recipeLabel = document.getElementById("home-search-recipe-label");
  const friendLabel = document.getElementById("home-search-friend-label");
  if (!form || !input || !dropdown) return;

  let blurTimer = null;

  function getQuery() {
    return input.value.trim();
  }

  function updateDropdown() {
    const q = getQuery();
    if (!q) {
      dropdown.classList.add("hidden");
      input.setAttribute("aria-expanded", "false");
      return;
    }
    recipeLabel.textContent = q;
    friendLabel.textContent = q;
    dropdown.classList.remove("hidden");
    input.setAttribute("aria-expanded", "true");
  }

  function hideDropdown() {
    dropdown.classList.add("hidden");
    input.setAttribute("aria-expanded", "false");
  }

  function goToRecipes(q) {
    window.location.href = q ? `explore.html?q=${encodeURIComponent(q)}` : "explore.html";
  }

  function goToFriends(q) {
    if (!q) return;
    window.location.href = `explore.html?mode=friends&q=${encodeURIComponent(q)}`;
  }

  input.addEventListener("input", updateDropdown);
  input.addEventListener("focus", updateDropdown);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideDropdown();
  });
  input.addEventListener("blur", () => {
    blurTimer = setTimeout(hideDropdown, 150);
  });

  dropdown.querySelectorAll(".home-search__suggestion").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.addEventListener("click", () => {
      clearTimeout(blurTimer);
      const q = getQuery();
      if (btn.dataset.action === "friends") goToFriends(q);
      else goToRecipes(q);
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    clearTimeout(blurTimer);
    hideDropdown();
    goToRecipes(getQuery());
  });
}

function renderQuickCats(cats) {
  const container = document.getElementById("home-quick-cats");
  container.innerHTML = cats
    .map((cat) => {
      const href = cat.category
        ? `explore.html?category=${cat.category}`
        : `explore.html?q=${encodeURIComponent(cat.query)}`;
      const localImage = categoryImagePath(cat.slug);
      return `
      <a href="${href}" class="home-quick-card home-tile--media">
        ${tileInner(localImage, cat.label)}
        <span>${cat.label}</span>
      </a>
    `;
    })
    .join("");
}

function renderTileGrid(containerId, items, kind) {
  const container = document.getElementById(containerId);
  container.innerHTML = items
    .map((item) => {
      const localImage = tileImagePath(kind, item.name);
      return `
    <a href="explore.html?q=${encodeURIComponent(item.query)}" class="home-tile home-tile--media">
      ${tileInner(localImage, item.name, item.fallback || "")}
      <span>${item.name}</span>
    </a>
  `;
    })
    .join("");
}

function renderIngredients(items) {
  renderTileGrid("home-ingredients", items, "ingredient");
}

function renderDishes(items) {
  renderTileGrid("home-dishes", items, "dish");
}

function renderKeywords() {
  const container = document.getElementById("home-keywords");
  container.innerHTML = TRENDING_KEYWORDS.map(
    (kw) => {
      const href = kw.category
        ? `explore.html?category=${encodeURIComponent(kw.category)}`
        : `explore.html?q=${encodeURIComponent(kw.query || kw.label)}`;
      return `<a href="${href}" class="home-keyword">${kw.label}</a>`;
    }
  ).join("");
}

function renderChefs() {
  const container = document.getElementById("home-chefs");
  if (!container) return;
  container.innerHTML = `<p class="home-hint">Şefler yükleniyor…</p>`;
  loadFeaturedChefs(container);
}

async function loadFeaturedChefs(container) {
  const result = await fetchFeaturedChefsFromApi(6).catch(() => ({ offline: true, users: [] }));
  const users = result.offline ? [] : result.users;

  if (!users.length) {
    container.innerHTML = `<p class="home-hint">Henüz öne çıkan şef yok.</p>`;
    return;
  }

  users.forEach(cacheUserLocally);
  container.innerHTML = users
    .map((user) => {
      const recipeCount = resolveUserRecipeCount(user);
      const likes = Number(user.totalLikes || 0);
      const likeMeta = likes > 0 ? ` · ❤️ ${likes}` : "";
      return `
        <a href="profile.html?id=${user.id}" class="home-chef-card">
          <span class="home-chef-card__avatar" style="background:${user.bannerColor}">${user.avatarEmoji}</span>
          <span class="home-chef-card__name">${user.displayName}</span>
          <span class="home-chef-card__meta">${recipeCount} tarif${likeMeta}</span>
        </a>
      `;
    })
    .join("");
}

function renderFriendsFeed() {
  const container = document.getElementById("friends-feed");
  const hint = document.getElementById("friends-hint");
  const user = getCurrentUser();
  const recipes = getRecipesFromFollowing().slice(0, 6);

  if (!user) {
    hint.textContent = "Arkadaşlarının tariflerini görmek için giriş yap ve takip et.";
    hint.classList.remove("hidden");
    container.innerHTML = "";
    return;
  }

  if (recipes.length === 0) {
    hint.textContent = "Henüz kimseyi takip etmiyorsun. Öne çıkan şefleri keşfet!";
    hint.classList.remove("hidden");
    container.innerHTML = "";
    return;
  }

  hint.classList.add("hidden");
  container.innerHTML = recipes
    .map((r) => {
      const author = getUserById(r.authorId);
      return `
        <a href="recipe.html?id=${r.id}" class="home-mini-card">
          <img src="${r.image || DEFAULT_IMAGE}" alt="${r.title}" loading="lazy" onerror="this.onerror=null;this.src='${DEFAULT_IMAGE}'" />
          <div class="home-mini-card__body">
            <strong>${r.title}</strong>
            <span>${author?.displayName || r.author}</span>
          </div>
        </a>
      `;
    })
    .join("");
}

document.addEventListener("DOMContentLoaded", initHome);
