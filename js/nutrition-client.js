/** Tarif besin değeri — sunucu yanıtına güvenir */

function enrichRecipeNutrition(recipe) {
  if (!recipe) return recipe;

  const calories = Number(recipe.calories) || 0;
  const nutrition = recipe.nutrition || null;

  if (nutrition && (nutrition.protein || nutrition.carbs || nutrition.fat)) {
    return { ...recipe, calories: calories || nutrition.calories, nutrition };
  }

  return { ...recipe, calories: calories || undefined, nutrition };
}

async function estimateRecipeNutritionApi({ title, ingredients, servings }) {
  const base = typeof getApiBase === "function" ? getApiBase() : "/api";
  const res = await fetch(`${base}/nutrition/estimate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: title?.trim() || "Tahmin",
      ingredients: Array.isArray(ingredients) ? ingredients : [],
      servings: Number(servings) || 1,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Kalori tahmini yapılamadı");
  }
  if (!data.nutrition && !data.calories) {
    throw new Error("Malzemelerden besin değeri hesaplanamadı.");
  }
  return data;
}

async function addRecipeIngredientsToShopping(recipeId) {
  if (typeof addRecipeToShoppingListApi === "function") {
    return addRecipeToShoppingListApi(recipeId);
  }
  throw new Error("Sayfa güncel değil. Ctrl+Shift+R ile yenile.");
}
