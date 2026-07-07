import AsyncStorage from "@react-native-async-storage/async-storage";

const KVKK_READ_KEY = "ocakta_kvkk_read";

export async function isKvkkRead() {
  try {
    return (await AsyncStorage.getItem(KVKK_READ_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function markKvkkRead() {
  await AsyncStorage.setItem(KVKK_READ_KEY, "1");
}
