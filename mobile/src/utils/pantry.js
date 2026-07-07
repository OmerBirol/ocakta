import AsyncStorage from "@react-native-async-storage/async-storage";
import { fetchPantry, mergePantry, savePantry } from "../api/me";

const PANTRY_KEY = "ocakta_pantry";

function normalize(list) {
  return [
    ...new Set(
      (list || [])
        .map((i) => String(i).trim().toLowerCase())
        .filter((i) => i.length >= 2 && i.length <= 100)
    ),
  ];
}

async function getLocalPantry() {
  try {
    const raw = await AsyncStorage.getItem(PANTRY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function setLocalPantry(items) {
  await AsyncStorage.setItem(PANTRY_KEY, JSON.stringify(normalize(items)));
}

export async function getPantryIngredients(token) {
  const local = await getLocalPantry();
  if (!token) return local;

  try {
    const data = await fetchPantry(token);
    let items = normalize(data.items || []);
    if (!items.length && local.length) {
      const merged = await mergePantry(local, token);
      items = normalize(merged.items || local);
    }
    await setLocalPantry(items);
    return items;
  } catch {
    return local;
  }
}

export async function savePantryIngredients(items, token) {
  const normalized = normalize(items);
  await setLocalPantry(normalized);
  if (token) {
    try {
      await savePantry(normalized, token);
    } catch {
      /* yerel kopya kaldı */
    }
  }
  return normalized;
}

export async function addPantryIngredient(raw, token) {
  const value = String(raw || "").trim().toLowerCase();
  if (value.length < 2) return getPantryIngredients(token);
  const current = await getPantryIngredients(token);
  if (current.includes(value)) return current;
  return savePantryIngredients([...current, value], token);
}

export async function removePantryIngredient(item, token) {
  const current = await getPantryIngredients(token);
  return savePantryIngredients(current.filter((x) => x !== item), token);
}
