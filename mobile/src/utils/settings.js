import AsyncStorage from "@react-native-async-storage/async-storage";
import { fetchUserSettings, updateUserSettings } from "../api/me";

const SETTINGS_KEY = "ocakta_settings";

export const DEFAULT_SETTINGS = {
  notificationsEnabled: true,
  saveRecentSearches: true,
};

async function getLocalSettings() {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return { ...DEFAULT_SETTINGS, ...(parsed && typeof parsed === "object" ? parsed : {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

async function setLocalSettings(settings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function getSettings(token) {
  const local = await getLocalSettings();
  if (!token) return local;

  try {
    const data = await fetchUserSettings(token);
    const remote = data.settings || {};
    const merged = { ...DEFAULT_SETTINGS, ...remote };
    await setLocalSettings(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function setSetting(key, value, token) {
  const current = await getSettings(token);
  const next = { ...current, [key]: value };
  await setLocalSettings(next);
  if (token) {
    try {
      const patch =
        key === "notificationsEnabled"
          ? { notificationsEnabled: value }
          : key === "saveRecentSearches"
            ? { saveRecentSearches: value }
            : { [key]: value };
      const data = await updateUserSettings(patch, token);
      if (data.settings) await setLocalSettings({ ...next, ...data.settings });
    } catch {
      /* yerel kopya kaldı */
    }
  }
  return next;
}
