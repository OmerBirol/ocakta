let activeTab = "all";

function renderCollectionTabs(counts = {}) {
  const nav = document.getElementById("collection-tabs");
  if (!nav) return;
  nav.innerHTML = COLLECTION_TABS.map((tab) => {
    const count = counts[tab.id];
    const badge = count != null ? ` <span class="collection-tab__count">${count}</span>` : "";
    return `<a href="collection.html?tab=${tab.id}" class="collection-tab ${activeTab === tab.id ? "collection-tab--active" : ""}">${tab.label}${badge}</a>`;
  }).join("");
}

async function initCollection() {
  if (!requireAuth("collection.html" + window.location.search)) return;

  const params = new URLSearchParams(window.location.search);
  activeTab = params.get("tab") || "all";

  await ensureStoreLoaded();
  await loadCollectionCounts();
  renderCollectionTabs(getCollectionCounts());

  const tabConfig = COLLECTION_TABS.find((t) => t.id === activeTab);
  const pageTitle = activeTab === "all" ? "Tarif Defterim" : tabConfig?.label || "Tarif Defterim";
  document.getElementById("collection-title").textContent = pageTitle;
  document.getElementById("collection-subtitle")?.classList.add("hidden");

  await renderCollection();
}

async function renderCollection() {
  const grid = document.getElementById("recipe-grid");
  const empty = document.getElementById("empty-state");
  const recipes = await getCollectionRecipes(activeTab);

  if (recipes.length === 0) {
    grid.innerHTML = "";
    empty.classList.remove("hidden");
    updateEmptyState();
    return;
  }

  empty.classList.add("hidden");
  const showEdit = ["yours", "drafts", "private"].includes(activeTab);
  grid.innerHTML = recipes
    .map((recipe) => renderRecipeCard(recipe, { showEdit: showEdit && canEditRecipe(recipe) }))
    .join("");
}

function updateEmptyState() {
  const empty = document.getElementById("empty-state");
  const messages = {
    all: { title: "Defterin boş", desc: "Beğendiğin tarifler veya kendi tariflerin burada görünür.", cta: "Keşfet", href: "index.html" },
    liked: { title: "Henüz beğendiğin tarif yok", desc: "Beğendiğin tarifler burada listelenir.", cta: "Keşfet", href: "explore.html" },
    cooked: { title: "Henüz pişirdiğin tarif yok", desc: "Yaptığın tarifleri pişirdim olarak işaretle.", cta: "Keşfet", href: "index.html" },
    yours: { title: "Henüz tarif eklemedin", desc: "İlk tarifini paylaş veya taslak olarak kaydet.", cta: "Tarif Ekle", href: "add.html" },
    drafts: { title: "Taslak tarifin yok", desc: "Paylaşmak istemediğin tarifleri taslak olarak kaydedebilirsin.", cta: "Tarif Ekle", href: "add.html" },
    private: { title: "Özel tarifin yok", desc: "Sadece sana özel yayınlanmış tarifler burada saklanır.", cta: "Tarif Ekle", href: "add.html" },
  };

  const msg = messages[activeTab] || messages.all;
  empty.innerHTML = `
    <h3>${msg.title}</h3>
    <p>${msg.desc}</p>
    <a href="${msg.href}" class="btn btn--primary">${msg.cta}</a>
  `;
}

document.addEventListener("DOMContentLoaded", initCollection);
