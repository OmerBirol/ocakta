let activeTab = "all";

async function initCollection() {
  if (!requireAuth("collection.html" + window.location.search)) return;

  const params = new URLSearchParams(window.location.search);
  activeTab = params.get("tab") || "all";
  const query = params.get("q") || "";

  await ensureStoreLoaded();

  const tabConfig = COLLECTION_TABS.find((t) => t.id === activeTab);
  document.getElementById("collection-title").textContent = tabConfig?.label || "Koleksiyonum";

  const subtitle = document.getElementById("collection-subtitle");
  if (query) {
    const recipes = await getCollectionRecipes(activeTab, query);
    subtitle.textContent = `"${query}" için ${recipes.length} sonuç`;
    subtitle.classList.remove("hidden");
  } else {
    subtitle.classList.add("hidden");
  }

  await renderCollection(query);
}

async function renderCollection(query = "") {
  const grid = document.getElementById("recipe-grid");
  const empty = document.getElementById("empty-state");
  const recipes = await getCollectionRecipes(activeTab, query);

  if (recipes.length === 0) {
    grid.innerHTML = "";
    empty.classList.remove("hidden");
    updateEmptyState();
    refreshSidebarCounts();
    return;
  }

  empty.classList.add("hidden");
  const showEdit = ["yours", "published", "private"].includes(activeTab);
  grid.innerHTML = recipes
    .map((recipe) => renderRecipeCard(recipe, { showEdit: showEdit && canEditRecipe(recipe) }))
    .join("");
  refreshSidebarCounts();
}

function updateEmptyState() {
  const empty = document.getElementById("empty-state");
  const messages = {
    all: { title: "Koleksiyonun boş", desc: "Beğendiğin tarifleri kaydet veya kendi tarifini ekle.", cta: "Keşfet", href: "index.html" },
    saved: { title: "Henüz kaydettiğin tarif yok", desc: "Beğendiğin tariflerde kaydet butonuna bas.", cta: "Keşfet", href: "index.html" },
    cooked: { title: "Henüz pişirdiğin tarif yok", desc: "Yaptığın tarifleri pişirdim olarak işaretle.", cta: "Keşfet", href: "index.html" },
    yours: { title: "Henüz tarif eklemedin", desc: "İlk tarifini paylaş, koleksiyonun burada görünsün.", cta: "Tarif Ekle", href: "add.html" },
    published: { title: "Yayınlanan tarifin yok", desc: "Herkese açık tariflerin burada listelenir.", cta: "Tarif Ekle", href: "add.html" },
    private: { title: "Özel tarifin yok", desc: "Sadece sana özel tarifler burada saklanır.", cta: "Tarif Ekle", href: "add.html" },
  };

  const msg = messages[activeTab] || messages.all;
  empty.innerHTML = `
    <span class="empty-state__icon">📖</span>
    <h3>${msg.title}</h3>
    <p>${msg.desc}</p>
    <a href="${msg.href}" class="btn btn--primary">${msg.cta}</a>
  `;
}

document.addEventListener("DOMContentLoaded", initCollection);
