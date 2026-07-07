let cookIndex = 0;
let cookSteps = [];
let cookTitle = "";

async function initCookMode() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  const root = document.getElementById("cook-mode-root");

  if (!id) {
    root.innerHTML = `<p class="error-msg">Tarif bulunamadı. <a href="index.html">Ana sayfa</a></p>`;
    return;
  }

  let recipe = null;
  const apiResult = await fetchRecipeFromApi(id).catch(() => ({ offline: true }));
  if (!apiResult.offline && apiResult.recipe) {
    recipe = apiResult.recipe;
  }
  if (!recipe) {
    root.innerHTML = `<p class="error-msg">Tarif bulunamadı. <a href="recipe.html?id=${id}">Geri dön</a></p>`;
    return;
  }

  cookSteps = recipe.steps || [];
  cookTitle = recipe.title || "Tarif";
  cookIndex = 0;
  document.title = `Pişirme: ${cookTitle} — Ocakta`;
  renderCookMode();
}

function renderCookMode() {
  const root = document.getElementById("cook-mode-root");
  const total = cookSteps.length;

  if (!total) {
    root.innerHTML = `
      <div class="cook-mode__empty">
        <p>Bu tarifte adım bulunmuyor.</p>
        <a href="javascript:history.back()" class="btn btn--primary">Geri dön</a>
      </div>`;
    return;
  }

  const progress = ((cookIndex + 1) / total) * 100;
  const isLast = cookIndex === total - 1;

  root.innerHTML = `
    <header class="cook-mode__header">
      <button type="button" class="cook-mode__close" id="cook-close" aria-label="Kapat">×</button>
      <h1 class="cook-mode__title">${cookTitle}</h1>
      <span class="cook-mode__spacer"></span>
    </header>
    <div class="cook-mode__progress">
      <div class="cook-mode__progress-fill" style="width:${progress}%"></div>
    </div>
    <p class="cook-mode__counter">Adım ${cookIndex + 1} / ${total}</p>
    <div class="cook-mode__step">
      <span class="cook-mode__step-num">${cookIndex + 1}</span>
      <p class="cook-mode__step-text">${cookSteps[cookIndex]}</p>
    </div>
    <div class="cook-mode__nav">
      <button type="button" class="btn btn--ghost" id="cook-prev" ${cookIndex === 0 ? "disabled" : ""}>← Önceki</button>
      <button type="button" class="btn btn--primary" id="cook-next">${isLast ? "Bitir ✓" : "Sonraki →"}</button>
    </div>
  `;

  document.getElementById("cook-close")?.addEventListener("click", () => history.back());
  document.getElementById("cook-prev")?.addEventListener("click", () => {
    if (cookIndex > 0) {
      cookIndex -= 1;
      renderCookMode();
    }
  });
  document.getElementById("cook-next")?.addEventListener("click", () => {
    if (isLast) {
      history.back();
      return;
    }
    cookIndex += 1;
    renderCookMode();
  });
}

document.addEventListener("DOMContentLoaded", initCookMode);
