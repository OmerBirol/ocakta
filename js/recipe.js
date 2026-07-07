async function initRecipePage() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  const container = document.getElementById("recipe-page");

  if (!id) {
    container.innerHTML = `<div class="container"><p class="error-msg">Tarif bulunamadı. <a href="index.html">Ana sayfaya dön</a></p></div>`;
    return;
  }

  await ensureStoreLoaded();

  let recipe = null;
  const apiResult = await fetchRecipeFromApi(id).catch(() => ({ offline: true }));
  if (!apiResult.offline && apiResult.recipe) {
    recipeCache = mergeRecipeCache([apiResult.recipe]);
    recipe = apiResult.recipe;
  }
  if (!recipe) recipe = getRecipeById(id);
  recipe = enrichRecipeNutrition(recipe);
  if (!recipe) {
    container.innerHTML = `<div class="container"><p class="error-msg">Tarif bulunamadı. <a href="index.html">Ana sayfaya dön</a></p></div>`;
    return;
  }

  document.title = `${recipe.title} — Ocakta`;
  updateRecipeShareMeta(recipe);
  container.innerHTML = renderRecipeDetail(recipe);

  const likeBtn = document.getElementById("like-btn");
  if (likeBtn) {
    likeBtn.addEventListener("click", async () => {
      const liked = await toggleLike(recipe.id);
      likeBtn.classList.toggle("liked", isLiked(recipe.id));
      document.getElementById("like-count").textContent = getDisplayLikes(recipe);
      likeBtn.querySelector(".like-btn__text").textContent = liked ? "Beğendin" : "Beğen";
    });
    if (isLiked(recipe.id)) likeBtn.classList.add("liked");
  }

  const saveBtn = document.getElementById("save-btn");
  if (saveBtn) {
    saveBtn.remove();
  }

  const cookedBtn = document.getElementById("cooked-btn");
  if (cookedBtn) {
    cookedBtn.addEventListener("click", async () => {
      const cooked = await toggleCooked(recipe.id);
      cookedBtn.classList.toggle("active", cooked);
      cookedBtn.querySelector(".action-btn__text").textContent = cooked ? "Pişirdin" : "Pişirdim";
    });
  }

  await initRecipeSocial(recipe);
  initRecipeShare(recipe);
  initPortionCalculator(recipe);

  document.getElementById("add-to-shopping")?.addEventListener("click", async () => {
    try {
      const result = await addRecipeIngredientsToShopping(recipe.id);
      showToast(`${result.added || 0} malzeme listeye eklendi`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("report-recipe-btn")?.addEventListener("click", () => {
    if (!requireAuthAction("Şikayet için giriş yap")) return;
    openModal({
      title: "Tarifi şikayet et",
      bodyHtml: `
        <p class="modal-hint">Şikayet sebebini seç:</p>
        <div class="report-reasons">
          <button type="button" class="btn btn--ghost report-reason" data-reason="Uygunsuz içerik">Uygunsuz içerik</button>
          <button type="button" class="btn btn--ghost report-reason" data-reason="Spam">Spam / reklam</button>
          <button type="button" class="btn btn--ghost report-reason" data-reason="Telif ihlali">Telif / çalıntı</button>
        </div>
      `,
      submitLabel: "Kapat",
      onSubmit: async () => true,
    });
    document.querySelectorAll(".report-reason").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await reportRecipeInApi(recipe.id, { reason: btn.dataset.reason });
          showToast("Şikayetin alındı, teşekkürler.", "success");
          closeModal();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });
  });
}

function renderRecipeDetail(recipe) {
  const image = resolveRecipeDisplayImage(recipe);
  const imageFallback = hashImageForTitle(recipe.title);
  const totalTime = getTotalTime(recipe);
  const cat = CATEGORIES[recipe.category];

  const ingredientsList = recipe.ingredients
    .map((i, idx) => `<li data-ing-index="${idx}">${i}</li>`)
    .join("");

  const baseServings = Math.max(1, Number(recipe.servings) || 1);
  const portionControl = `
    <div class="portion-calc" id="portion-calc" data-base="${baseServings}">
      <span class="portion-calc__label">Porsiyon</span>
      <div class="portion-calc__stepper">
        <button type="button" class="portion-calc__btn" id="portion-minus" aria-label="Azalt">−</button>
        <span class="portion-calc__value" id="portion-value">${baseServings}</span>
        <span class="portion-calc__unit">kişilik</span>
        <button type="button" class="portion-calc__btn" id="portion-plus" aria-label="Artır">+</button>
      </div>
    </div>`;

  const stepsList = recipe.steps
    .map((s, i) => `<li><span class="step-num">${i + 1}</span>${s}</li>`)
    .join("");

  const tipBlock = recipe.tip
    ? `<div class="recipe-tip"><strong>💡 İpucu:</strong> ${recipe.tip}</div>`
    : "";

  const nutritionBlock = `
    <div class="recipe-nutrition">
      <h3>Besin değeri (tahmini)</h3>
      <div class="recipe-nutrition__grid">
        <span><strong>${recipe.calories || "—"}</strong> kcal / kişi</span>
        <span>Protein ~${recipe.nutrition?.protein ?? "—"}g</span>
        <span>Karbonhidrat ~${recipe.nutrition?.carbs ?? "—"}g</span>
        <span>Yağ ~${recipe.nutrition?.fat ?? "—"}g</span>
      </div>
      <p class="recipe-nutrition__note">${recipe.nutrition?.note || "Tahmini değerler"}</p>
    </div>`;

  const descriptionBlock = recipe.description
    ? `<p class="recipe-detail__desc">${recipe.description}</p>`
    : "";

  const editBtn = canEditRecipe(recipe)
    ? `<a href="add.html?id=${recipe.id}" class="btn btn--ghost btn--sm recipe-detail__edit">Düzenle</a>`
    : "";

  return `
    <div class="container recipe-detail">
      <a href="index.html" class="back-link">← Tüm tarifler</a>
      ${editBtn}

      <div class="recipe-detail__hero">
        <img src="${image}" alt="${recipe.title}" class="recipe-detail__image" onerror="this.onerror=null;this.src='${imageFallback}'" />
        <div class="recipe-detail__hero-content">
          ${getCategoryBadge(recipe.category)}
          <h1 class="recipe-detail__title">${recipe.title}</h1>
          <p class="recipe-detail__author">
            ${
              recipe.authorId
                ? `<a href="profile.html?id=${recipe.authorId}" class="recipe-card__author-link">${recipe.author}</a>`
                : recipe.author
            }
            · ${formatDate(recipe.createdAt)}
          </p>
          ${descriptionBlock}

          <div class="recipe-detail__stats">
            <div class="detail-stat">
              <span class="detail-stat__label">Toplam</span>
              <span class="detail-stat__value">${totalTime} dk</span>
            </div>
            <div class="detail-stat">
              <span class="detail-stat__label">Kişi</span>
              <span class="detail-stat__value">${recipe.servings}</span>
            </div>
            <div class="detail-stat">
              <span class="detail-stat__label">Maliyet</span>
              <span class="detail-stat__value">~${recipe.budget}₺</span>
            </div>
            <div class="detail-stat">
              <span class="detail-stat__label">Kategori</span>
              <span class="detail-stat__value">${cat?.label || ""}</span>
            </div>
            ${
              recipe.calories
                ? `<div class="detail-stat detail-stat--highlight">
              <span class="detail-stat__label">Kalori</span>
              <span class="detail-stat__value">~${recipe.calories}</span>
            </div>`
                : ""
            }
          </div>

          <div class="recipe-actions">
            <button class="like-btn ${isLiked(recipe.id) ? "liked" : ""}" id="like-btn">
              <span id="like-count">${getDisplayLikes(recipe)}</span>
              <span class="like-btn__text">${isLiked(recipe.id) ? "Beğendin" : "Beğen"}</span>
            </button>
            <button class="action-btn ${isCooked(recipe.id) ? "active" : ""}" id="cooked-btn">
              <span class="action-btn__text">${isCooked(recipe.id) ? "Pişirdin" : "Pişirdim"}</span>
            </button>
          </div>

          <div class="recipe-share">
            <span class="recipe-share__label">Paylaş</span>
            <button type="button" class="recipe-share__btn" id="share-whatsapp" title="WhatsApp">WhatsApp</button>
            <button type="button" class="recipe-share__btn" id="share-copy" title="Linki kopyala">Linki kopyala</button>
            <button type="button" class="recipe-share__btn" id="share-print" title="Yazdır veya PDF">Yazdır / PDF</button>
            ${
              !canEditRecipe(recipe)
                ? `<button type="button" class="recipe-share__btn recipe-share__btn--muted" id="report-recipe-btn" title="Şikayet et">Şikayet et</button>`
                : ""
            }
          </div>
        </div>
      </div>

      <div class="recipe-detail__grid">
        <section class="recipe-section">
          <div class="recipe-section__head">
            <h2>Malzemeler</h2>
            ${
              isLoggedIn()
                ? `<button type="button" class="btn btn--ghost btn--sm" id="add-to-shopping">Listeye ekle</button>`
                : ""
            }
          </div>
          ${portionControl}
          <ul class="ingredients-list">${ingredientsList}</ul>
          ${nutritionBlock}
        </section>

        <section class="recipe-section">
          <div class="recipe-section__head">
            <h2>Yapılışı</h2>
            ${
              (recipe.steps || []).length
                ? `<a href="cook-mode.html?id=${recipe.id}" class="btn btn--primary btn--sm">Pişirme modunu başlat</a>`
                : ""
            }
          </div>
          <ol class="steps-list">${stepsList}</ol>
          ${tipBlock}
        </section>
      </div>

      <section class="recipe-social">
        <div class="recipe-social__block">
          <div class="recipe-social__head">
            <h2>Ben de yaptım! <span id="made-it-count" class="recipe-social__count"></span></h2>
            <div class="recipe-social__rating" id="made-it-rating-summary">
              <div class="recipe-rating__stars recipe-rating__stars--readonly" id="rating-summary-stars" aria-hidden="true"></div>
              <span class="recipe-rating__meta" id="rating-summary-meta">Henüz puan yok</span>
            </div>
          </div>
          <p class="recipe-social__desc">Pişirdin mi? Puan ver, fotoğrafını ve deneyimini paylaş.</p>
          ${
            isLoggedIn()
              ? `<form class="made-it-form" id="made-it-form">
                  <label class="made-it-form__label">Puanın</label>
                  <div class="recipe-rating__stars" id="made-it-rating-stars" role="group" aria-label="Puan ver"></div>
                  <textarea id="made-it-caption" rows="3" placeholder="Nasıl oldu? İpucun, değişikliklerin..." maxlength="2000"></textarea>
                  <div class="made-it-form__row">
                    <label class="btn btn--ghost btn--sm made-it-form__file">
                      Fotoğraf ekle
                      <input type="file" id="made-it-photo" accept="image/*" hidden />
                    </label>
                    <button type="submit" class="btn btn--primary btn--sm">Paylaş</button>
                  </div>
                  <img id="made-it-preview" class="made-it-form__preview hidden" alt="" />
                </form>`
              : `<p class="recipe-social__hint"><a href="login.html?redirect=${encodeURIComponent(`recipe.html?id=${recipe.id}`)}">Giriş yap</a> ve yaptığın yemeği paylaş.</p>`
          }
          <div id="made-it-feed" class="made-it-feed"></div>
        </div>
      </section>
    </div>
  `;
}

async function initRecipeSocial(recipe) {
  let rating = { avg: recipe.ratingAvg || 0, count: recipe.ratingCount || 0, userScore: null };
  const apiRating = await fetchRecipeRatingFromApi(recipe.id).catch(() => ({ offline: true }));
  if (!apiRating.offline) rating = apiRating;

  let formScore = rating.userScore || 0;
  paintRatingSummary(rating);
  paintFormRatingStars(formScore);

  const formStars = document.getElementById("made-it-rating-stars");
  formStars?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-star]");
    if (!btn) return;
    formScore = parseInt(btn.dataset.star, 10);
    paintFormRatingStars(formScore);
  });

  await loadMadeIt(recipe.id);

  const photoInput = document.getElementById("made-it-photo");
  photoInput?.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const preview = document.getElementById("made-it-preview");
    preview.src = URL.createObjectURL(file);
    preview.classList.remove("hidden");
  });

  document.getElementById("made-it-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!requireAuthAction("Paylaşmak için giriş yap")) return;
    const caption = document.getElementById("made-it-caption").value.trim();
    const file = photoInput?.files[0];
    if (!caption && !file && !formScore) {
      showToast("Puan, yorum veya fotoğraf ekle.", "error");
      return;
    }
    let image = "";
    if (file) {
      image = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Fotoğraf okunamadı"));
        reader.readAsDataURL(file);
      });
    }
    try {
      const result = await postRecipeMadeItToApi(recipe.id, {
        caption,
        image,
        score: formScore || undefined,
      });
      document.getElementById("made-it-caption").value = "";
      if (photoInput) photoInput.value = "";
      document.getElementById("made-it-preview")?.classList.add("hidden");
      if (result.rating) {
        rating = result.rating;
        recipe.ratingAvg = rating.avg;
        recipe.ratingCount = rating.count;
        formScore = rating.userScore || formScore;
        paintRatingSummary(rating);
        paintFormRatingStars(formScore);
      }
      showToast("Paylaşıldı!", "success");
      await loadMadeIt(recipe.id);
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

async function loadMadeIt(recipeId) {
  const feed = document.getElementById("made-it-feed");
  const countEl = document.getElementById("made-it-count");
  if (!feed) return;

  const result = await fetchRecipeMadeItFromApi(recipeId).catch(() => ({ offline: true, items: [] }));
  const items = result.items || [];
  if (countEl) countEl.textContent = items.length ? `(${items.length})` : "";

  if (!items.length) {
    feed.innerHTML = `<p class="recipe-social__empty">Henüz kimse paylaşmadı. İlk sen ol!</p>`;
    return;
  }

  const current = getCurrentUser();
  feed.innerHTML = items
    .map(
      (item) => `
      <article class="made-it-post">
        <a href="profile.html?id=${item.userId}" class="made-it-post__avatar" style="background:${item.bannerColor}">${item.avatarEmoji}</a>
        <div class="made-it-post__body">
          <div class="made-it-post__meta">
            <a href="profile.html?id=${item.userId}"><strong>${item.author}</strong></a>
            <span>@${item.username}</span>
            ${renderStaticStars(item.score)}
            <time>${formatDate(item.createdAt)}</time>
          </div>
          ${item.caption ? `<p class="made-it-post__text">${escapeCommentHtml(item.caption)}</p>` : ""}
          ${item.image ? `<img src="${item.image}" alt="" class="made-it-post__img" loading="lazy" />` : ""}
          ${
            current?.id === item.userId
              ? `<button type="button" class="made-it-post__delete" data-id="${item.id}">Sil</button>`
              : ""
          }
        </div>
      </article>`
    )
    .join("");

  feed.querySelectorAll(".made-it-post__delete[data-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ok = await confirmDialog({
        title: "Paylaşımı sil",
        message: "Paylaşımı silmek istiyor musun?",
        confirmLabel: "Sil",
        danger: true,
      });
      if (!ok) return;
      try {
        const result = await deleteMadeItFromApi(btn.dataset.id);
        if (result?.rating) {
          paintRatingSummary(result.rating);
        }
        await loadMadeIt(recipeId);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });
}

function escapeCommentHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

function renderStaticStars(score) {
  const n = Number(score);
  if (!n || n < 1) return "";
  const stars = [1, 2, 3, 4, 5]
    .map((s) => `<span class="star-static ${s <= n ? "star-static--on" : ""}">★</span>`)
    .join("");
  return `<span class="made-it-post__stars" aria-label="${n}/5 puan">${stars}</span>`;
}

function paintRatingSummary(rating) {
  const starsEl = document.getElementById("rating-summary-stars");
  const metaEl = document.getElementById("rating-summary-meta");
  if (!starsEl || !metaEl) return;

  starsEl.innerHTML = [1, 2, 3, 4, 5]
    .map((star) => {
      const filled = star <= Math.round(rating.avg || 0);
      return `<span class="star-static ${filled ? "star-static--on" : ""}">★</span>`;
    })
    .join("");

  if (rating.count > 0) {
    metaEl.textContent = `${Number(rating.avg).toFixed(1)} / 5 · ${rating.count} değerlendirme`;
  } else {
    metaEl.textContent = "Henüz puan yok";
  }
}

function paintFormRatingStars(selected) {
  const starsEl = document.getElementById("made-it-rating-stars");
  if (!starsEl) return;
  starsEl.innerHTML = [1, 2, 3, 4, 5]
    .map((star) => {
      const filled = selected && star <= selected;
      return `<button type="button" class="star-btn ${filled ? "star-btn--on" : ""}" data-star="${star}" aria-label="${star} yıldız">★</button>`;
    })
    .join("");
}

function getRecipeShareUrl(recipe) {
  const url = new URL(`recipe.html?id=${recipe.id}`, window.location.href);
  return url.toString();
}

function initRecipeShare(recipe) {
  const shareUrl = getRecipeShareUrl(recipe);
  const shareText = `${recipe.title} — Ocakta`;

  document.getElementById("share-whatsapp")?.addEventListener("click", () => {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  });

  document.getElementById("share-copy")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("Link kopyalandı", "success");
    } catch {
      showToast("Kopyalanamadı", "error");
    }
  });

  document.getElementById("share-print")?.addEventListener("click", () => {
    document.body.classList.add("print-recipe");
    window.print();
    window.addEventListener(
      "afterprint",
      () => document.body.classList.remove("print-recipe"),
      { once: true }
    );
  });
}

function formatQty(n) {
  const r = Math.round(n * 100) / 100;
  if (Math.abs(r - Math.round(r)) < 0.05) return String(Math.round(r));
  return String(r).replace(".", ",");
}

// Malzeme metnindeki sayıları (tam sayı, ondalık "1,5"/"1.5" ve kesir "1/2")
// porsiyon oranıyla ölçekler. Birim/kelimelere dokunmaz.
function scaleIngredientText(text, ratio) {
  if (!ratio || ratio === 1) return text;
  return text.replace(/\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?/g, (match) => {
    let value;
    if (match.includes("/")) {
      const [a, b] = match.split("/").map((s) => parseFloat(s.replace(",", ".")));
      value = b ? a / b : a;
    } else {
      value = parseFloat(match.replace(",", "."));
    }
    if (Number.isNaN(value)) return match;
    return formatQty(value * ratio);
  });
}

function initPortionCalculator(recipe) {
  const box = document.getElementById("portion-calc");
  if (!box) return;
  const base = Math.max(1, Number(box.dataset.base) || 1);
  const valueEl = document.getElementById("portion-value");
  const items = Array.from(document.querySelectorAll(".ingredients-list li[data-ing-index]"));
  let current = base;

  const apply = () => {
    const ratio = current / base;
    valueEl.textContent = current;
    box.classList.toggle("portion-calc--changed", current !== base);
    items.forEach((li) => {
      const idx = Number(li.dataset.ingIndex);
      const original = recipe.ingredients[idx] || "";
      li.textContent = scaleIngredientText(original, ratio);
    });
  };

  document.getElementById("portion-minus")?.addEventListener("click", () => {
    if (current > 1) {
      current -= 1;
      apply();
    }
  });
  document.getElementById("portion-plus")?.addEventListener("click", () => {
    if (current < 50) {
      current += 1;
      apply();
    }
  });
}

document.addEventListener("DOMContentLoaded", initRecipePage);
