import { apiRequest } from "./client";

function buildQuery(params = {}) {
  const parts = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

export async function searchUsers(q, token) {
  return apiRequest(`/users${buildQuery({ q })}`, { token });
}

export async function fetchFeaturedChefs() {
  return apiRequest("/users/featured");
}

export async function fetchUser(id, token) {
  return apiRequest(`/users/${id}`, { token });
}

export async function updateProfile(id, payload, token) {
  return apiRequest(`/users/${id}`, { method: "PUT", body: payload, token });
}

export async function deleteAccount(id, { password, googleIdToken } = {}, token) {
  return apiRequest(`/users/${id}`, {
    method: "DELETE",
    body: { password, googleIdToken },
    token,
  });
}

export async function fetchUserRecipes(id, { includePrivate } = {}, token) {
  return apiRequest(`/users/${id}/recipes${buildQuery({ includePrivate: includePrivate ? 1 : undefined })}`, {
    token,
  });
}

export async function fetchUserFollows(id, type, token) {
  return apiRequest(`/users/${id}/follows${buildQuery({ type })}`, { token });
}

export async function followUser(id, token) {
  return apiRequest(`/users/${id}/follow`, { method: "POST", token });
}

export async function unfollowUser(id, token) {
  return apiRequest(`/users/${id}/follow`, { method: "DELETE", token });
}

export async function blockUser(id, token) {
  return apiRequest(`/users/${id}/block`, { method: "POST", token });
}

export async function unblockUser(id, token) {
  return apiRequest(`/users/${id}/block`, { method: "DELETE", token });
}

export async function fetchBlockedUsers(token) {
  return apiRequest(`/me/blocks`, { token });
}
