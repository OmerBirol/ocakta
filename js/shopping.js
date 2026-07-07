async function initShoppingPage() {
  if (!requireAuth("shopping-list.html")) return;

  document.getElementById("shopping-add-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("shopping-input");
    const content = input.value.trim();
    if (!content) return;
    try {
      await addShoppingItemToApi(content);
      input.value = "";
      await loadShoppingList();
      showToast("Listeye eklendi", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("shopping-clear-checked").addEventListener("click", async () => {
    try {
      await clearCheckedShoppingItemsFromApi();
      await loadShoppingList();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("shopping-clear-all")?.addEventListener("click", () => {
    openModal({
      title: "Listeyi temizle",
      bodyHtml: `<p class="modal-warning">Listedeki tüm malzemeler silinsin mi?</p>`,
      submitLabel: "Tümünü sil",
      submitClass: "btn--danger",
      onSubmit: async () => {
        try {
          await clearAllShoppingItemsFromApi();
          await loadShoppingList();
          showToast("Liste temizlendi", "success");
          return true;
        } catch (err) {
          showToast(err.message, "error");
          return false;
        }
      },
    });
  });

  await loadShoppingList();
}

async function loadShoppingList() {
  const list = document.getElementById("shopping-list");
  const result = await fetchShoppingListFromApi().catch(() => ({ offline: true, items: [] }));

  if (result.offline) {
    list.innerHTML = `<li class="empty-msg">Bağlantı hatası. Sunucu çalışıyor mu?</li>`;
    return;
  }

  if (!result.items.length) {
    list.innerHTML = `<li class="empty-msg">Liste boş. Bir tariften malzeme ekle veya yukarıdan yaz.</li>`;
    return;
  }

  list.innerHTML = result.items
    .map(
      (item) => `
    <li class="shopping-item ${item.checked ? "shopping-item--checked" : ""}" data-id="${item.id}">
      <label class="shopping-item__label">
        <input type="checkbox" class="shopping-item__check" ${item.checked ? "checked" : ""} />
        <span>${item.content}</span>
      </label>
      ${item.recipeTitle ? `<span class="shopping-item__from">↳ ${item.recipeTitle}</span>` : ""}
      <button type="button" class="shopping-item__delete" aria-label="Sil">×</button>
    </li>
  `
    )
    .join("");

  list.querySelectorAll(".shopping-item__check").forEach((cb) => {
    cb.addEventListener("change", async (e) => {
      const li = e.target.closest(".shopping-item");
      try {
        await toggleShoppingItemInApi(li.dataset.id, e.target.checked);
        li.classList.toggle("shopping-item--checked", e.target.checked);
      } catch (err) {
        e.target.checked = !e.target.checked;
        showToast(err.message, "error");
      }
    });
  });

  list.querySelectorAll(".shopping-item__delete").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const li = btn.closest(".shopping-item");
      try {
        await deleteShoppingItemFromApi(li.dataset.id);
        await loadShoppingList();
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}

document.addEventListener("DOMContentLoaded", initShoppingPage);
