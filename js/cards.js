function renderRecipeCard(recipe, options = {}) {
  const totalTime = getTotalTime(recipe);
  const image = resolveRecipeDisplayImage(recipe);
  const fallbackImage = hashImageForTitle(recipe.title);
  const profileHref = recipe.authorId ? `profile.html?id=${recipe.authorId}` : null;
  const editLink = options.showEdit
    ? `<a href="add.html?id=${recipe.id}" class="recipe-card__edit">Düzenle</a>`
    : "";

  const pantryTerms = options.pantryTerms || [];
  let pantryBadge = "";
  if (pantryTerms.length) {
    const match = recipe.pantryMatch || pantryTerms.filter((term) =>
      (recipe.ingredients || []).some((i) => i.toLowerCase().includes(term.toLowerCase()))
    ).length;
    pantryBadge = `<span class="recipe-card__pantry">${match}/${pantryTerms.length} malzeme</span>`;
  }

  const ratingLine =
    recipe.ratingCount > 0
      ? `<span class="recipe-card__rating" title="${recipe.ratingCount} değerlendirme">★ ${recipe.ratingAvg.toFixed(1)}</span>`
      : "";

  return `
    <div class="recipe-card">
      <a href="recipe.html?id=${recipe.id}" class="recipe-card__image-link">
        <div class="recipe-card__image-wrap">
          <img src="${image}" alt="${recipe.title}" class="recipe-card__image" loading="lazy" onerror="this.onerror=null;this.src='${fallbackImage}'" />
          <div class="recipe-card__badges">
            ${typeof getCategoryBadges === "function" ? getCategoryBadges(recipe) : getCategoryBadge(recipe.category)}
          </div>
        </div>
      </a>
      <div class="recipe-card__body">
        <a href="recipe.html?id=${recipe.id}" class="recipe-card__title-link">
          <h3 class="recipe-card__title">${recipe.title}</h3>
        </a>
        <p class="recipe-card__author">
          ${
            profileHref
              ? `<a href="${profileHref}" class="recipe-card__author-link">${recipe.author}</a>`
              : recipe.author
          } tarafından
        </p>
        <div class="recipe-card__meta">
          <span>${totalTime} dk</span>
          <span>${recipe.servings} kişi</span>
          <span>~${recipe.budget}₺</span>
        </div>
        <div class="recipe-card__footer">
          <span class="recipe-card__likes">${getDisplayLikes(recipe)} beğeni</span>
          ${ratingLine}
          ${pantryBadge}
          <div class="recipe-card__actions">
            ${editLink}
            <a href="recipe.html?id=${recipe.id}" class="recipe-card__cta">Tarife git →</a>
          </div>
        </div>
      </div>
    </div>
  `;
}
