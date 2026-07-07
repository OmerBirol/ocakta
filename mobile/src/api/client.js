import { getApiBase } from "../config";

const REQUEST_TIMEOUT_MS = 12000;

export async function apiRequest(path, { method = "GET", body, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${getApiBase()}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(
        data.error ||
          (res.status === 429
            ? "Çok fazla istek. Biraz bekleyip tekrar dene."
            : `API hatasi: ${res.status}`)
      );
      err.code = data.code;
      err.status = res.status;
      throw err;
    }
    return data;
  } catch (e) {
    if (e.name === "AbortError") {
      throw new Error(
        `Sunucuya ulasilamadi (${getApiBase()}). mobile/.env icindeki IP dogru mu? Telefon ve PC ayni Wi-Fi'da mi?`
      );
    }
    if (e.message?.includes("Network request failed") || e.message?.includes("Failed to fetch")) {
      throw new Error(
        `Ag hatasi — API'ye baglanilamadi (${getApiBase()}). IP ve Wi-Fi'yi kontrol et.`
      );
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
