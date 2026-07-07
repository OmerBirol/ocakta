import { apiRequest } from "./client";

function buildQuery(params = {}) {
  const parts = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

export async function fetchMyState(token) {
  return apiRequest("/me/state", { token });
}

export async function fetchCollectionCounts(token) {
  return apiRequest("/me/collection/counts", { token });
}

export async function fetchCollection(tab, q, token) {
  return apiRequest(`/me/collection${buildQuery({ tab, q })}`, { token });
}

export async function fetchActivity(token) {
  return apiRequest("/me/activity", { token });
}

export async function fetchActivityCount(token) {
  return apiRequest("/me/activity/count", { token });
}

export async function fetchNotifications(token, limit = 40, offset = 0) {
  return apiRequest(`/me/notifications?limit=${limit}&offset=${offset}`, { token });
}

export async function fetchNotificationCount(token) {
  return apiRequest("/me/notifications/count", { token });
}

export async function markNotificationRead(id, token) {
  return apiRequest(`/me/notifications/${id}/read`, { method: "PATCH", token });
}

export async function markAllNotificationsRead(token) {
  return apiRequest("/me/notifications/read-all", { method: "POST", token });
}

export async function fetchShoppingList(token) {
  return apiRequest("/me/shopping-list", { token });
}

export async function addShoppingItem(content, token) {
  return apiRequest("/me/shopping-list", {
    method: "POST",
    body: { content },
    token,
  });
}

export async function toggleShoppingItem(id, token) {
  return apiRequest(`/me/shopping-list/${id}`, { method: "PATCH", token });
}

export async function deleteShoppingItem(id, token) {
  return apiRequest(`/me/shopping-list/${id}`, { method: "DELETE", token });
}

export async function clearCheckedShopping(token) {
  return apiRequest("/me/shopping-list", { method: "DELETE", token });
}

export async function clearAllShopping(token) {
  return apiRequest("/me/shopping-list/all", { method: "DELETE", token });
}

export async function fetchPantry(token) {
  return apiRequest("/me/pantry", { token });
}

export async function savePantry(items, token) {
  return apiRequest("/me/pantry", { method: "PUT", body: { items }, token });
}

export async function mergePantry(items, token) {
  return apiRequest("/me/pantry/merge", { method: "POST", body: { items }, token });
}

export async function fetchRecentSearches(type, token) {
  return apiRequest(`/me/recent-searches${buildQuery({ type })}`, { token });
}

export async function addRecentSearchApi(type, query, token) {
  return apiRequest("/me/recent-searches", {
    method: "POST",
    body: { type, query },
    token,
  });
}

export async function clearRecentSearchesApi(type, token) {
  return apiRequest(`/me/recent-searches${buildQuery({ type })}`, { method: "DELETE", token });
}

export async function removeRecentSearchApi(type, query, token) {
  return apiRequest(`/me/recent-searches${buildQuery({ type, q: query })}`, { method: "DELETE", token });
}

export async function fetchUserSettings(token) {
  return apiRequest("/me/settings", { token });
}

export async function updateUserSettings(patch, token) {
  return apiRequest("/me/settings", { method: "PATCH", body: patch, token });
}
