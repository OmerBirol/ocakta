let ingredientCount = 0;
let stepCount = 0;
let editingRecipeId = null;
let pendingPhotoFile = null;
let estimatedNutrition = null;
let selectedCategories = [];
let categoryUserPicked = false;
let extraCategories = []; // kullanıcı eklediği özel etiketler {id,label,emoji,color}

async function estimateNutritionPreview() {
  const title = document.getElementById("title").value.trim();
  const ingredients = collectIngredients();
  const servings = Number(document.getElementById("servings").value) || 2;
  const preview = document.getElementById("nutrition-preview");
  const btn = document.getElementById("btn-estimate-nutrition");

  if (!ingredients.length) {
    showToast("Önce malzeme ekle.", "error");
    return;
  }

  btn.disabled = true;
  preview.textContent = "Tahmin ediliyor…";
  try {
    const data = await estimateRecipeNutritionApi({
      title: title || "Tahmin",
      ingredients,
      servings,
    });
    estimatedNutrition = data.nutrition || data;
    const n = estimatedNutrition || {};
    const cal = n.calories ?? data.calories ?? "—";
    preview.textContent = `~${cal} kcal/kişi · protein ${n.protein ?? "—"}g · karbonhidrat ${n.carbs ?? "—"}g · yağ ${n.fat ?? "—"}g`;
    if (n.note) preview.title = n.note;
  } catch (e) {
    preview.textContent = "Tahmin yapılamadı. Malzemeleri kontrol edip tekrar dene.";
    showToast(e.message || "Tahmin başarısız.", "error");
  } finally {
    btn.disabled = false;
  }
}

async function initAddPage() {
  if (!requireAuth("add.html" + window.location.search)) return;
  await ensureStoreLoaded();
  await showVerificationBannerIfNeeded();

  document.getElementById("btn-delete").classList.add("hidden");

  renderCategorySelect();
  renderAuthor();
  addIngredientRow("");
  addStepRow("");

  document.getElementById("title")?.addEventListener("blur", maybeSuggestCategory);
  document.getElementById("description")?.addEventListener("blur", maybeSuggestCategory);
  bindCategoryPicker();
  document.getElementById("add-ingredient").addEventListener("click", () => addIngredientRow(""));
  document.getElementById("add-step").addEventListener("click", () => addStepRow(""));
  document.getElementById("btn-publish").addEventListener("click", () => handleSaveRecipe(true));
  document.getElementById("btn-save-close").addEventListener("click", () => handleSaveRecipe(false));
  document.getElementById("btn-delete").addEventListener("click", deleteRecipe);
  document.getElementById("btn-estimate-nutrition")?.addEventListener("click", estimateNutritionPreview);
  document.getElementById("photo-file").addEventListener("change", handlePhotoFile);
  const imageUrlEl = document.getElementById("image-url");
  imageUrlEl.addEventListener("change", syncPhotoUrlInput);
  imageUrlEl.addEventListener("input", syncPhotoUrlInput);
  imageUrlEl.addEventListener("paste", () => setTimeout(syncPhotoUrlInput, 0));
  imageUrlEl.addEventListener("blur", syncPhotoUrlInput);
  imageUrlEl.addEventListener("keydown", (e) => e.stopPropagation());

  const params = new URLSearchParams(window.location.search);
  const editId = params.get("id");
  if (editId) await loadRecipeForEdit(editId);
}

function allCategoryOptions() {
  const builtin = Object.values(CATEGORIES).filter((c) => c.id !== "all");
  const extras = extraCategories.filter((e) => !CATEGORIES[e.id]);
  return [...builtin, ...extras];
}

function resolveCategoryMeta(id) {
  return CATEGORIES[id] || extraCategories.find((e) => e.id === id) || { id, label: id, emoji: "", color: "#c45c26" };
}

function renderCategorySelect() {
  renderCategoryTrigger();
  renderCategoryPanelList();
}

function renderCategoryTrigger() {
  const selectedEl = document.getElementById("cat-picker-selected");
  if (!selectedEl) return;
  if (!selectedCategories.length) {
    selectedEl.classList.remove("has-tags");
    selectedEl.textContent = "Kategori seç";
    return;
  }
  selectedEl.classList.add("has-tags");
  selectedEl.innerHTML = selectedCategories
    .map((id) => {
      const c = resolveCategoryMeta(id);
      return `<span class="cat-picker__tag" style="--tag-color:${c.color || "#c45c26"}">
        ${escapeCatHtml(c.label)}
        <button type="button" class="cat-picker__tag-remove" data-remove="${c.id}" aria-label="Kaldır">×</button>
      </span>`;
    })
    .join("");
  selectedEl.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleCategory(btn.dataset.remove);
    });
  });
}

function renderCategoryPanelList(filter = "") {
  const list = document.getElementById("cat-picker-list");
  if (!list) return;
  const q = String(filter || "").toLocaleLowerCase("tr-TR").trim();
  const groups = typeof CATEGORY_GROUPS !== "undefined" ? CATEGORY_GROUPS : [{ label: "Kategoriler", ids: allCategoryOptions().map((c) => c.id) }];
  const extras = extraCategories.filter((e) => !CATEGORIES[e.id]);

  const blocks = [];
  for (const group of groups) {
    const cats = group.ids
      .map((id) => CATEGORIES[id])
      .filter(Boolean)
      .filter((c) => !q || c.label.toLocaleLowerCase("tr-TR").includes(q) || c.id.includes(q));
    if (!cats.length) continue;
    blocks.push(`
      <div class="cat-picker__group">
        <div class="cat-picker__group-label">${escapeCatHtml(group.label)}</div>
        <div class="cat-picker__options">
          ${cats
            .map((c) => {
              const active = selectedCategories.includes(c.id) ? " is-active" : "";
              return `<button type="button" class="cat-picker__option${active}" data-id="${c.id}" style="--opt-color:${c.color}">${escapeCatHtml(c.label)}</button>`;
            })
            .join("")}
        </div>
      </div>
    `);
  }

  const extraFiltered = extras.filter(
    (c) => !q || c.label.toLocaleLowerCase("tr-TR").includes(q) || c.id.includes(q)
  );
  if (extraFiltered.length) {
    blocks.push(`
      <div class="cat-picker__group">
        <div class="cat-picker__group-label">Senin kategorilerin</div>
        <div class="cat-picker__options">
          ${extraFiltered
            .map((c) => {
              const active = selectedCategories.includes(c.id) ? " is-active" : "";
              return `<button type="button" class="cat-picker__option${active}" data-id="${c.id}" style="--opt-color:${c.color || "#c45c26"}">${escapeCatHtml(c.label)}</button>`;
            })
            .join("")}
        </div>
      </div>
    `);
  }

  if (!blocks.length) {
    list.innerHTML = `<p class="cat-picker__empty">${q ? `"${escapeCatHtml(q)}" bulunamadı — aşağıdan yeni kategori ekleyebilirsin.` : "Kategori yok."}</p>`;
  } else {
    list.innerHTML = blocks.join("");
  }

  list.querySelectorAll(".cat-picker__option").forEach((btn) => {
    btn.addEventListener("click", () => toggleCategory(btn.dataset.id));
  });
}

function escapeCatHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

function setCategoryPickerOpen(open) {
  const picker = document.getElementById("cat-picker");
  const panel = document.getElementById("cat-picker-panel");
  const trigger = document.getElementById("cat-picker-trigger");
  if (!picker || !panel || !trigger) return;
  picker.classList.toggle("is-open", open);
  panel.classList.toggle("hidden", !open);
  trigger.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) {
    renderCategoryPanelList(document.getElementById("cat-picker-search")?.value || "");
    setTimeout(() => document.getElementById("cat-picker-search")?.focus(), 0);
  }
}

function bindCategoryPicker() {
  const trigger = document.getElementById("cat-picker-trigger");
  const search = document.getElementById("cat-picker-search");
  const createBtn = document.getElementById("cat-picker-create");
  const doneBtn = document.getElementById("cat-picker-done");
  const picker = document.getElementById("cat-picker");

  trigger?.addEventListener("click", () => {
    const open = !picker?.classList.contains("is-open");
    setCategoryPickerOpen(open);
  });
  doneBtn?.addEventListener("click", () => setCategoryPickerOpen(false));
  createBtn?.addEventListener("click", () => addCustomCategoryFromSearch());
  search?.addEventListener("input", () => renderCategoryPanelList(search.value));
  search?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addCustomCategoryFromSearch();
    }
  });
  document.addEventListener("click", (e) => {
    if (!picker || picker.classList.contains("is-open") === false) return;
    if (!picker.contains(e.target)) setCategoryPickerOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setCategoryPickerOpen(false);
  });
}

function toggleCategory(id) {
  categoryUserPicked = true;
  if (selectedCategories.includes(id)) {
    selectedCategories = selectedCategories.filter((x) => x !== id);
  } else if (selectedCategories.length < 8) {
    selectedCategories = [...selectedCategories, id];
  } else {
    showToast("En fazla 8 kategori seçebilirsin.", "error");
    return;
  }
  renderCategorySelect();
}

function slugifyCategoryLocal(raw) {
  return String(raw || "")
    .toLocaleLowerCase("tr-TR")
    .trim()
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function addCustomCategoryFromSearch() {
  const input = document.getElementById("cat-picker-search");
  const label = input?.value.trim();
  if (!label || label.length < 2) {
    showToast("Yeni kategori için en az 2 karakter yaz.", "error");
    return;
  }
  const id = slugifyCategoryLocal(label);
  if (!id) return;
  if (!CATEGORIES[id] && !extraCategories.some((e) => e.id === id)) {
    extraCategories.push({ id, label, emoji: "", color: "#c45c26" });
  }
  if (!selectedCategories.includes(id) && selectedCategories.length < 8) {
    selectedCategories = [...selectedCategories, id];
  } else if (selectedCategories.includes(id)) {
    // already selected
  } else {
    showToast("En fazla 8 kategori seçebilirsin.", "error");
    return;
  }
  categoryUserPicked = true;
  if (input) input.value = "";
  renderCategorySelect();
  showToast(`“${label}” eklendi.`);
}

function maybeSuggestCategory() {
  if (categoryUserPicked) return;
  if (typeof suggestCategoryFromText !== "function") return;
  const title = document.getElementById("title")?.value || "";
  const description = document.getElementById("description")?.value || "";
  const ingredients = typeof collectIngredients === "function" ? collectIngredients() : [];
  const suggested = suggestCategoryFromText(title, description, ingredients);
  if (!suggested || !CATEGORIES[suggested]) return;
  if (!selectedCategories.includes(suggested)) {
    selectedCategories = [suggested, ...selectedCategories.filter((x) => x !== suggested)].slice(0, 8);
    renderCategorySelect();
  }
}

function authorInitials(name) {
  const parts = String(name || "O").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0][0] || "O").toUpperCase();
}

async function showVerificationBannerIfNeeded() {
  const user = getCurrentUser();
  if (!user || user.isVerified) return;
  await refreshVerificationStatus().catch(() => null);
  const updated = getCurrentUser();
  if (updated?.isVerified) return;

  const main = document.querySelector(".main") || document.querySelector(".add-layout");
  if (!main || document.getElementById("verify-banner")) return;
  main.insertAdjacentHTML(
    "afterbegin",
    `<div class="verify-banner" id="verify-banner">
      <p>Tarif paylaşmak için telefon doğrulaması yapmalısın.</p>
      <a href="settings.html" class="btn btn--primary btn--sm">Ayarlara git</a>
    </div>`
  );
}

function renderAuthor() {
  const user = getCurrentUser();
  const nameEl = document.getElementById("author-name");
  const handleEl = document.getElementById("author-handle");
  const avatarEl = document.getElementById("author-avatar");

  if (user) {
    nameEl.textContent = user.displayName;
    handleEl.textContent = `@${user.username}`;
    avatarEl.textContent = authorInitials(user.displayName);
    avatarEl.style.background = user.bannerColor || "var(--color-primary-light)";
    avatarEl.style.color = user.bannerColor ? "#fff" : "var(--color-primary)";
  } else {
    nameEl.innerHTML = `Misafir — <a href="login.html?redirect=${encodeURIComponent("add.html")}">Giriş yap</a>`;
    handleEl.textContent = "@misafir";
  }
}

function addIngredientRow(value = "") {
  const list = document.getElementById("ingredients-list");
  const id = ++ingredientCount;
  const li = document.createElement("li");
  li.className = "editor-list-item";
  li.dataset.id = id;
  li.innerHTML = `
    <button type="button" class="editor-list-item__drag" aria-label="Sırala">≡</button>
    <input type="text" class="editor-list-item__input" placeholder="Örn: 200 g un" value="${escapeHtml(value)}" />
    <button type="button" class="editor-list-item__remove" aria-label="Sil">×</button>
  `;
  li.querySelector(".editor-list-item__remove").addEventListener("click", () => {
    if (list.children.length > 1) li.remove();
  });
  list.appendChild(li);
}

function addStepRow(value = "") {
  const list = document.getElementById("steps-list");
  const id = ++stepCount;
  const li = document.createElement("li");
  li.className = "editor-step-item";
  li.dataset.id = id;
  li.innerHTML = `
    <span class="editor-step-item__num">${list.children.length + 1}</span>
    <textarea class="editor-step-item__input" rows="2" placeholder="Adım ${list.children.length + 1}: ...">${escapeHtml(value)}</textarea>
    <button type="button" class="editor-step-item__remove" aria-label="Sil">×</button>
  `;
  li.querySelector(".editor-step-item__remove").addEventListener("click", () => {
    if (list.children.length > 1) {
      li.remove();
      renumberSteps();
    }
  });
  list.appendChild(li);
}

function renumberSteps() {
  document.querySelectorAll(".editor-step-item").forEach((item, i) => {
    item.querySelector(".editor-step-item__num").textContent = i + 1;
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

function handlePhotoFile(e) {
  const file = e.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showToast("Lütfen bir görsel dosyası seç.", "error");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast("Görsel en fazla 5 MB olabilir.", "error");
    return;
  }

  pendingPhotoFile = file;
  showPhotoPreview(URL.createObjectURL(file));
  document.getElementById("image-data").value = "";
  document.getElementById("image-url").value = "";
}

function syncPhotoUrlInput() {
  const url = document.getElementById("image-url").value.trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url) && !url.startsWith("images/")) return;
  pendingPhotoFile = null;
  document.getElementById("photo-file").value = "";
  showPhotoPreview(url);
  document.getElementById("image-data").value = url;
}

function getRecipeImageInput() {
  return (
    document.getElementById("image-data").value.trim() ||
    document.getElementById("image-url").value.trim()
  );
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Dosya okunamadı"));
    reader.readAsDataURL(file);
  });
}

async function resolveRecipeImage(imageData, title) {
  if (pendingPhotoFile) {
    const dataUrl = await readFileAsDataUrl(pendingPhotoFile);
    const result = await uploadImageToApi(dataUrl);
    if (result.offline) throw new Error("API kapalı. Görsel yüklenemedi.");
    pendingPhotoFile = null;
    return result.url;
  }

  const merged = (imageData || getRecipeImageInput() || "").trim();
  if (merged && !isPlaceholderRecipeImage(merged)) {
    if (
      merged.startsWith("http://") ||
      merged.startsWith("https://") ||
      merged.startsWith("images/")
    ) {
      return merged;
    }
    if (merged.startsWith("data:")) {
      const result = await uploadImageToApi(merged);
      if (result.offline) throw new Error("API kapalı. Görsel yüklenemedi.");
      return result.url;
    }
    return merged;
  }

  const tileResult = await resolveTileImagesFromApi([{ kind: "dish", name: title || "yemek" }]);
  if (tileResult.offline) return "";
  const img = tileResult.items?.[0]?.image;
  if (!img) return "";
  if (img.includes("/api/tiles/files/")) {
    const file = img.split("/api/tiles/files/")[1].split("?")[0];
    return `images/tiles/${file}`;
  }
  return img;
}

function showPhotoPreview(src) {
  const preview = document.getElementById("photo-preview");
  const placeholder = document.getElementById("photo-placeholder");
  preview.src = src;
  preview.classList.remove("hidden");
  placeholder.classList.add("hidden");
}

function collectIngredients() {
  return [...document.querySelectorAll(".editor-list-item__input")]
    .map((input) => input.value.trim())
    .filter(Boolean);
}

function collectSteps() {
  return [...document.querySelectorAll(".editor-step-item__input")]
    .map((input) => input.value.trim())
    .filter(Boolean);
}

function buildRecipeObject(publish) {
  const title = document.getElementById("title").value.trim();
  const ingredients = collectIngredients();
  const steps = collectSteps();
  const currentUser = getCurrentUser();
  const imageData = getRecipeImageInput();

  if (!title) {
    showToast("Tarif başlığı gerekli.", "error");
    return null;
  }
  if (ingredients.length === 0) {
    showToast("En az bir malzeme ekle.", "error");
    return null;
  }
  if (steps.length === 0) {
    showToast("En az bir adım ekle.", "error");
    return null;
  }

  const visibility = document.getElementById("visibility").value;
  const categories = (selectedCategories.length ? selectedCategories : ["turk"]).map((id) => {
    const known = CATEGORIES[id] || extraCategories.find((e) => e.id === id);
    return known ? { id: known.id, label: known.label, emoji: known.emoji, color: known.color } : id;
  });

  return {
    id: editingRecipeId || `user-${Date.now()}`,
    title,
    description: document.getElementById("description").value.trim(),
    author: currentUser ? currentUser.displayName : "Misafir",
    authorId: currentUser?.id || null,
    image: imageData,
    category: typeof categories[0] === "object" ? categories[0].id : categories[0],
    categories,
    prepTime: parseInt(document.getElementById("prepTime").value, 10) || 0,
    cookTime: parseInt(document.getElementById("cookTime").value, 10) || 0,
    servings: parseInt(document.getElementById("servings").value, 10) || 1,
    budget: parseInt(document.getElementById("budget").value, 10) || 0,
    likes: 0,
    isPrivate: visibility === "private",
    isDraft: !publish,
    ingredients,
    steps,
    tip: document.getElementById("tip").value.trim(),
    createdAt: new Date().toISOString(),
  };
}

async function handleSaveRecipe(publish) {
  if (publish) {
    const user = getCurrentUser();
    if (user && !user.isVerified) {
      await refreshVerificationStatus().catch(() => null);
      if (!getCurrentUser()?.isVerified) {
        showToast("Tarif paylaşmak için telefon doğrulaması yapmalısın.", "error");
        window.location.href = "settings.html";
        return;
      }
    }
  }

  syncPhotoUrlInput();
  const recipe = buildRecipeObject(publish);
  if (!recipe) return;

  const publishBtn = document.getElementById("btn-publish");
  const saveBtn = document.getElementById("btn-save-close");
  publishBtn.disabled = true;
  saveBtn.disabled = true;

  try {
    recipe.image = await resolveRecipeImage(recipe.image, recipe.title);
    document.getElementById("image-data").value = recipe.image;

    const apiResult = await saveRecipeToApi(recipe, publish, Boolean(editingRecipeId));
    if (apiResult.offline) {
      showToast("API kapalı. Önce server klasöründe npm run dev çalıştır.", "error");
      return;
    }
    recipe.id = apiResult.recipe_id || apiResult.id || recipe.id;
  } catch (err) {
    showToast(err.message || "Kayıt başarısız.", "error");
    return;
  } finally {
    publishBtn.disabled = false;
    saveBtn.disabled = false;
  }

  invalidateStoreCache();

  if (publish) {
    window.location.href = `recipe.html?id=${recipe.id}`;
  } else {
    editingRecipeId = recipe.id;
    showToast("Taslak kaydedildi.", "success");
    window.location.href = `collection.html?tab=drafts`;
  }
}

async function loadRecipeForEdit(id) {
  let recipe = getRecipeById(id);
  if (!recipe) {
    const result = await fetchRecipeFromApi(id).catch(() => ({ offline: true }));
    if (!result.offline && result.recipe) {
      recipeCache = mergeRecipeCache([result.recipe]);
      recipe = result.recipe;
    }
  }

  if (!recipe) {
    showToast("Tarif bulunamadı.", "error");
    setTimeout(() => { window.location.href = "collection.html"; }, 1200);
    return;
  }

  if (!canEditRecipe(recipe)) {
    showToast("Bu tarifi düzenleme yetkin yok.", "error");
    setTimeout(() => { window.location.href = `recipe.html?id=${id}`; }, 1200);
    return;
  }

  editingRecipeId = id;
  document.getElementById("btn-delete").classList.remove("hidden");
  document.title = `Düzenle: ${recipe.title} — Ocakta`;
  document.getElementById("recipe-id").value = id;
  document.getElementById("title").value = recipe.title;
  document.getElementById("description").value = recipe.description || "";
  selectedCategories = Array.isArray(recipe.categories) && recipe.categories.length
    ? [...recipe.categories]
    : recipe.category
      ? [recipe.category]
      : [];
  categoryUserPicked = true;
  for (const id of selectedCategories) {
    if (!CATEGORIES[id] && !extraCategories.some((e) => e.id === id)) {
      extraCategories.push({ id, label: id, emoji: "", color: "#c45c26" });
    }
  }
  renderCategorySelect();
  document.getElementById("visibility").value = recipe.isPrivate ? "private" : "public";
  document.getElementById("budget").value = recipe.budget || 0;
  document.getElementById("prepTime").value = recipe.prepTime || 0;
  document.getElementById("cookTime").value = recipe.cookTime || 0;
  document.getElementById("servings").value = recipe.servings || 2;
  document.getElementById("tip").value = recipe.tip || "";

  if (recipe.image) {
    showPhotoPreview(recipe.image);
    document.getElementById("image-data").value = recipe.image;
    document.getElementById("image-url").value = recipe.image.startsWith("http") ? recipe.image : "";
  }

  document.getElementById("ingredients-list").innerHTML = "";
  document.getElementById("steps-list").innerHTML = "";
  ingredientCount = 0;
  stepCount = 0;
  (recipe.ingredients || [""]).forEach((i) => addIngredientRow(i));
  (recipe.steps || [""]).forEach((s) => addStepRow(s));
}

async function deleteRecipe() {
  if (!editingRecipeId) {
    const ok = await confirmDialog({
      title: "Sayfadan çık",
      message: "Sayfadan çıkmak istiyor musun?",
      confirmLabel: "Çık",
    });
    if (ok) window.location.href = "index.html";
    return;
  }
  const ok = await confirmDialog({
    title: "Tarifi sil",
    message: "Bu tarifi silmek istediğine emin misin? Bu işlem geri alınamaz.",
    confirmLabel: "Sil",
    danger: true,
  });
  if (!ok) return;

  try {
    await deleteRecipeFromApi(editingRecipeId);
  } catch (_) {}

  invalidateStoreCache();
  window.location.href = "collection.html?tab=yours";
}

document.addEventListener("DOMContentLoaded", initAddPage);
