import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  addRecentSearchApi,
  clearRecentSearchesApi,
  fetchRecentSearches,
  removeRecentSearchApi,
} from "../api/me";

const KEY_PREFIX = "ocakta_recent_searches_";
const MAX_ITEMS = 8;

function keyFor(mode) {
  return `${KEY_PREFIX}${mode === "users" ? "users" : "recipes"}`;
}

function normalizeType(mode) {
  return mode === "users" ? "users" : "recipes";
}

async function getLocal(mode) {
  try {
    const raw = await AsyncStorage.getItem(keyFor(mode));
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function setLocal(mode, list) {
  await AsyncStorage.setItem(keyFor(mode), JSON.stringify(list));
}

export async function getRecentSearches(mode, token) {
  const type = normalizeType(mode);
  const local = await getLocal(type);
  if (!token) return local;

  try {
    const data = await fetchRecentSearches(type, token);
    const items = Array.isArray(data.items) ? data.items : [];
    await setLocal(type, items);
    return items;
  } catch {
    return local;
  }
}

export async function addRecentSearch(mode, raw, token) {
  const type = normalizeType(mode);
  const value = String(raw || "").trim();
  if (value.length < 2) return getRecentSearches(type, token);

  if (token) {
    try {
      const data = await addRecentSearchApi(type, value, token);
      const items = Array.isArray(data.items) ? data.items : [];
      await setLocal(type, items);
      return items;
    } catch {
      /* yerel yedek */
    }
  }

  const current = await getLocal(type);
  const next = [value, ...current.filter((x) => x.toLowerCase() !== value.toLowerCase())].slice(
    0,
    MAX_ITEMS
  );
  await setLocal(type, next);
  return next;
}

export async function removeRecentSearch(mode, value, token) {
  const type = normalizeType(mode);
  if (token) {
    try {
      const data = await removeRecentSearchApi(type, value, token);
      const items = Array.isArray(data.items) ? data.items : [];
      await setLocal(type, items);
      return items;
    } catch {
      /* yerel yedek */
    }
  }
  const current = await getLocal(type);
  const next = current.filter((x) => x !== value);
  await setLocal(type, next);
  return next;
}

export async function clearRecentSearches(mode, token) {
  const type = normalizeType(mode);
  await setLocal(type, []);
  if (token) {
    try {
      await clearRecentSearchesApi(type, token);
    } catch {
      /* ignore */
    }
  }
  return [];
}
