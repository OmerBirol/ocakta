function showToast(message, type = "info", duration = 4000) {
  let root = document.getElementById("toast-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "toast-root";
    root.className = "toast-root";
    root.setAttribute("aria-live", "polite");
    document.body.appendChild(root);
  }

  const toast = document.createElement("div");
  toast.className = `toast toast--${type}`;
  toast.textContent = message;
  root.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add("toast--visible"));

  setTimeout(() => {
    toast.classList.remove("toast--visible");
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

function showApiBanner(offline) {
  let banner = document.getElementById("api-status-banner");
  if (!offline) {
    banner?.remove();
    return;
  }
  if (banner) return;

  banner = document.createElement("div");
  banner.id = "api-status-banner";
  banner.className = "api-status-banner";
  const devHint =
    typeof isOcaktaDevHost === "function" && isOcaktaDevHost()
      ? `<code>cd server && npm run dev</code>`
      : "";
  banner.innerHTML = `
    <span>Geçici bağlantı sorunu. Tarifler güncel olmayabilir.</span>
    ${devHint}
  `;
  document.body.prepend(banner);
}

async function checkApiStatus() {
  const result = await checkApiHealth().catch(() => ({ offline: true }));
  showApiBanner(Boolean(result.offline || result.status === "error"));
  return result;
}

function bindProtectedAddLinks() {
  document.querySelectorAll('a[href="add.html"], a[href="./add.html"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      if (!isLoggedIn()) {
        e.preventDefault();
        window.location.href = `login.html?redirect=${encodeURIComponent("add.html")}`;
      }
    });
  });
}

function openModal({ title, bodyHtml, submitLabel = "Kaydet", submitClass = "btn--primary", onSubmit }) {
  closeModal();

  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.id = "app-modal";
  overlay.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal__header">
        <h2 id="modal-title">${title}</h2>
        <button type="button" class="modal__close" aria-label="Kapat">&times;</button>
      </div>
      <form class="modal__form">
        <div class="modal__body">${bodyHtml}</div>
        <div class="modal__footer">
          <button type="button" class="btn btn--ghost" data-modal-cancel>İptal</button>
          <button type="submit" class="btn ${submitClass}">${submitLabel}</button>
        </div>
      </form>
    </div>
  `;

  const close = () => closeModal();
  overlay.querySelector(".modal__close").addEventListener("click", close);
  overlay.querySelector("[data-modal-cancel]").addEventListener("click", close);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close();
  });

  overlay.querySelector(".modal__form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = overlay.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    try {
      const ok = await onSubmit(overlay);
      if (ok !== false) close();
    } finally {
      submitBtn.disabled = false;
    }
  });

  document.body.appendChild(overlay);
  const firstInput = overlay.querySelector("input, textarea, select");
  firstInput?.focus();
}

function closeModal() {
  document.getElementById("app-modal")?.remove();
}

/**
 * Tarayıcı confirm() yerine site içi onay kutusu. Promise<boolean> döner.
 */
function confirmDialog({
  title = "Emin misin?",
  message = "",
  bodyHtml = "",
  confirmLabel = "Tamam",
  cancelLabel = "İptal",
  danger = false,
}) {
  return new Promise((resolve) => {
    closeModal();

    const content = bodyHtml || (message ? `<p class="modal-warning">${message}</p>` : "");
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.id = "app-modal";
    overlay.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal__header">
          <h2 id="modal-title">${title}</h2>
          <button type="button" class="modal__close" aria-label="Kapat">&times;</button>
        </div>
        <div class="modal__body">${content}</div>
        <div class="modal__footer">
          <button type="button" class="btn btn--ghost" data-modal-cancel>${cancelLabel}</button>
          <button type="button" class="btn ${danger ? "btn--danger" : "btn--primary"}" data-modal-confirm>${confirmLabel}</button>
        </div>
      </div>
    `;

    const finish = (ok) => {
      document.removeEventListener("keydown", onKey);
      closeModal();
      resolve(ok);
    };

    const onKey = (e) => {
      if (e.key === "Escape") finish(false);
    };

    overlay.querySelector(".modal__close").addEventListener("click", () => finish(false));
    overlay.querySelector("[data-modal-cancel]").addEventListener("click", () => finish(false));
    overlay.querySelector("[data-modal-confirm]").addEventListener("click", () => finish(true));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) finish(false);
    });

    document.addEventListener("keydown", onKey);
    document.body.appendChild(overlay);
    overlay.querySelector("[data-modal-confirm]")?.focus();
  });
}

function setPageMeta(name, content, attr = "name") {
  if (!content) return;
  let el = document.querySelector(`meta[${attr}="${name}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function updateRecipeShareMeta(recipe) {
  const description =
    recipe.description?.trim() ||
    `${recipe.title} — ${recipe.author} tarafından paylaşıldı. Ocakta'da tarifi keşfet.`;
  const image = resolveRecipeDisplayImage(recipe);

  document.title = `${recipe.title} — Ocakta`;
  setPageMeta("description", description);
  setPageMeta("og:title", recipe.title, "property");
  setPageMeta("og:description", description, "property");
  setPageMeta("og:image", image, "property");
  setPageMeta("og:type", "article", "property");
  setPageMeta("og:url", location.href.split("#")[0], "property");
  setPageMeta("twitter:card", "summary_large_image", "name");
  setPageMeta("twitter:title", recipe.title, "name");
  setPageMeta("twitter:description", description, "name");
  if (image) setPageMeta("twitter:image", image, "name");
}

document.addEventListener("DOMContentLoaded", () => {
  bindProtectedAddLinks();
  if (typeof checkApiHealth === "function") {
    checkApiStatus();
  }
});
