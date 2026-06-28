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
  const res = await fetch("/api/nutrition/estimate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, ingredients, servings }),
  });
  if (!res.ok) throw new Error("Kalori tahmini yapılamadı");
  return res.json();
}

async function addRecipeIngredientsToShopping(recipeId) {
  if (typeof addRecipeToShoppingListApi === "function") {
    return addRecipeToShoppingListApi(recipeId);
  }
  throw new Error("Sayfa güncel değil. Ctrl+Shift+R ile yenile.");
}
