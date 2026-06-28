const PANTRY_STORAGE_KEY = "ocakta_pantry";

function parsePantryList(raw) {
  return String(raw || "")
    .split(/[,+;]/)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 2);
}

function getPantryIngredients() {
  try {
    const raw = localStorage.getItem(PANTRY_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function savePantryIngredients(list) {
  localStorage.setItem(PANTRY_STORAGE_KEY, JSON.stringify(list));
}

function syncPantryFromUrl(ingredientsRaw) {
  const terms = parsePantryList(ingredientsRaw);
  if (terms.length) savePantryIngredients(terms);
  return terms.length ? terms : getPantryIngredients();
}

function escapePantryHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

function navigatePantrySearch(selected) {
  const qs = new URLSearchParams({
    mode: "pantry",
    ingredients: selected.join(","),
  });
  window.location.href = `explore.html?${qs.toString()}`;
}

function bindPantryChipList(chipsEl, selected, onChange) {
  if (!chipsEl) return;

  chipsEl.innerHTML = selected
    .map(
      (item) => `
    <span class="pantry-chip">
      ${escapePantryHtml(item)}
      <button type="button" class="pantry-chip__remove" data-item="${escapePantryHtml(item)}" aria-label="${escapePantryHtml(item)} kaldır">×</button>
    </span>`
    )
    .join("");

  chipsEl.querySelectorAll(".pantry-chip__remove").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = selected.filter((i) => i !== btn.dataset.item);
      onChange(next);
    });
  });
}

let explorePantryUpdateCallback = null;

function setExplorePantryUpdateCallback(fn) {
  explorePantryUpdateCallback = fn;
}

function renderExplorePantryBar(terms) {
  const tabs = document.getElementById("explore-tabs");
  let wrap = document.getElementById("pantry-explore-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.id = "pantry-explore-wrap";
    wrap.className = "pantry-explore-wrap";
    tabs?.insertAdjacentElement("afterend", wrap);
  }

  const chipHtml = terms.length
    ? terms.map((t) => `<span class="pantry-chip pantry-chip--sm">${escapePantryHtml(t)}</span>`).join("")
    : `<span class="pantry-explore-bar__empty">Malzeme seçilmedi</span>`;

  wrap.innerHTML = `
    <div class="pantry-explore-bar">
      <span class="pantry-explore-bar__label">Evde ne var?</span>
      <div class="pantry-explore-bar__chips">${chipHtml}</div>
      <button type="button" class="pantry-explore-bar__edit" id="pantry-edit-toggle" aria-expanded="false">Düzenle</button>
    </div>
    <div class="pantry-explore-editor hidden" id="pantry-explore-editor">
      <div class="pantry-input-row pantry-input-row--compact">
        <input type="text" id="pantry-explore-input" class="pantry-input pantry-input--compact" placeholder="Malzeme ekle…" maxlength="40" />
        <button type="button" class="btn btn--ghost btn--sm" id="pantry-explore-add">Ekle</button>
      </div>
      <div class="pantry-chips" id="pantry-explore-chips"></div>
      <button type="button" class="btn btn--primary btn--sm" id="pantry-explore-apply">Tarifleri güncelle</button>
    </div>
  `;

  bindExplorePantryEditor(terms);
}

function bindExplorePantryEditor(initialSelected) {
  let selected = [...initialSelected];
  const editor = document.getElementById("pantry-explore-editor");
  const toggle = document.getElementById("pantry-edit-toggle");
  const chipsEl = document.getElementById("pantry-explore-chips");
  const input = document.getElementById("pantry-explore-input");

  function setSelected(next) {
    selected = next;
    bindPantryChipList(chipsEl, selected, setSelected);
  }

  function addIngredient(raw) {
    const value = String(raw || "")
      .trim()
      .toLowerCase();
    if (value.length < 2) return;
    if (!selected.includes(value)) setSelected([...selected, value]);
    if (input) input.value = "";
  }

  setSelected(selected);

  toggle?.addEventListener("click", () => {
    const isHidden = editor.classList.contains("hidden");
    if (isHidden) {
      selected = getPantryIngredients();
      setSelected(selected);
      editor.classList.remove("hidden");
      toggle.setAttribute("aria-expanded", "true");
      toggle.textContent = "Kapat";
      input?.focus();
    } else {
      editor.classList.add("hidden");
      toggle.setAttribute("aria-expanded", "false");
      toggle.textContent = "Düzenle";
    }
  });

  document.getElementById("pantry-explore-add")?.addEventListener("click", () => addIngredient(input?.value));
  input?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addIngredient(input.value);
    }
  });

  document.getElementById("pantry-explore-apply")?.addEventListener("click", () => {
    if (!selected.length) {
      if (typeof showToast === "function") showToast("En az bir malzeme ekle.", "error");
      return;
    }
    savePantryIngredients(selected);
    editor.classList.add("hidden");
    toggle.setAttribute("aria-expanded", "false");
    toggle.textContent = "Düzenle";
    if (explorePantryUpdateCallback) explorePantryUpdateCallback(selected);
  });
}

function initPantryPicker() {
  const section = document.getElementById("home-pantry-section");
  if (!section) return;

  const chipsEl = document.getElementById("pantry-chips");
  const input = document.getElementById("pantry-input");
  const addBtn = document.getElementById("pantry-add-btn");
  const searchBtn = document.getElementById("pantry-search-btn");
  const quickEl = document.getElementById("pantry-quick");

  let selected = getPantryIngredients();

  function setSelected(next) {
    selected = next;
    savePantryIngredients(selected);
    bindPantryChipList(chipsEl, selected, setSelected);
    if (searchBtn) searchBtn.disabled = selected.length === 0;
  }

  function addIngredient(raw) {
    const value = String(raw || "")
      .trim()
      .toLowerCase();
    if (value.length < 2) return;
    if (!selected.includes(value)) setSelected([...selected, value]);
    if (input) input.value = "";
  }

  if (quickEl && typeof HOME_INGREDIENTS !== "undefined") {
    quickEl.innerHTML = HOME_INGREDIENTS.map(
      (item) =>
        `<button type="button" class="pantry-quick-btn" data-query="${item.query}">${item.name}</button>`
    ).join("");
    quickEl.querySelectorAll(".pantry-quick-btn").forEach((btn) => {
      btn.addEventListener("click", () => addIngredient(btn.dataset.query));
    });
  }

  addBtn?.addEventListener("click", () => addIngredient(input?.value));
  input?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addIngredient(input.value);
    }
  });

  searchBtn?.addEventListener("click", () => {
    if (!selected.length) return;
    navigatePantrySearch(selected);
  });

  if (location.hash === "#home-pantry-section") {
    section.scrollIntoView({ behavior: "smooth", block: "start" });
    input?.focus();
  }

  setSelected(selected);
}

document.addEventListener("DOMContentLoaded", initPantryPicker);
