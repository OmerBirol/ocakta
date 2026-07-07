import { apiRequest } from "./client";

function buildQuery(params = {}) {
  const parts = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

export async function fetchRecipes(params = {}, token) {
  const query = buildQuery({ page: 1, limit: 20, ...params });
  return apiRequest(`/recipes${query}`, { token });
}

export async function fetchRecipe(id, token) {
  return apiRequest(`/recipes/${id}`, { token });
}

export async function fetchDishOfTheDay(token) {
  return apiRequest("/recipes/dish-of-the-day", { token });
}

export async function createRecipe(recipe, token) {
  return apiRequest("/recipes", { method: "POST", body: recipe, token });
}

export async function updateRecipe(id, recipe, token) {
  return apiRequest(`/recipes/${id}`, { method: "PUT", body: recipe, token });
}

export async function deleteRecipe(id, token) {
  return apiRequest(`/recipes/${id}`, { method: "DELETE", token });
}

export async function reportRecipe(id, { reason, details } = {}, token) {
  return apiRequest(`/recipes/${id}/report`, {
    method: "POST",
    body: { reason, details },
    token,
  });
}

export async function toggleLike(id, token) {
  return apiRequest(`/recipes/${id}/like`, { method: "POST", token });
}

export async function toggleSave(id, token) {
  return apiRequest(`/recipes/${id}/save`, { method: "POST", token });
}

export async function toggleCooked(id, token) {
  return apiRequest(`/recipes/${id}/cooked`, { method: "POST", token });
}

export async function fetchRating(id, token) {
  return apiRequest(`/recipes/${id}/rating`, { token });
}

export async function submitRating(id, score, token) {
  return apiRequest(`/recipes/${id}/rating`, {
    method: "POST",
    body: { score },
    token,
  });
}

export async function fetchMadeIt(id, token) {
  return apiRequest(`/recipes/${id}/made-it`, { token });
}

export async function postMadeIt(id, payload, token) {
  return apiRequest(`/recipes/${id}/made-it`, {
    method: "POST",
    body: payload,
    token,
  });
}

export async function deleteMadeIt(madeItId, token) {
  return apiRequest(`/made-it/${madeItId}`, { method: "DELETE", token });
}

export async function addRecipeToShopping(id, token) {
  return apiRequest(`/recipes/${id}/shopping-list`, { method: "POST", token });
}

export async function saveRecipe(recipe, publish, isEditing, token) {
  const payload = {
    ...recipe,
    status: publish ? "PUBLISHED" : "DRAFT",
    isPrivate: recipe.isPrivate || !publish,
  };
  if (isEditing && recipe.id) {
    return updateRecipe(recipe.id, payload, token);
  }
  return createRecipe(payload, token);
}

export async function uploadImage(dataUrl, token) {
  return apiRequest("/uploads", {
    method: "POST",
    body: { image: dataUrl },
    token,
  });
}

export async function estimateNutrition({ title = "", ingredients = [], servings = 1 } = {}) {
  return apiRequest("/nutrition/estimate", {
    method: "POST",
    body: { title, ingredients, servings },
  });
}
