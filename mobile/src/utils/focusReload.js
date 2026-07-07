const stamps = new Map();

/** Aynı ekrana kısa sürede tekrar girince API'yi yorma */
export function shouldReload(key, ttlMs = 45000) {
  const now = Date.now();
  const prev = stamps.get(key) ?? 0;
  if (now - prev < ttlMs) return false;
  stamps.set(key, now);
  return true;
}

export function markReloaded(key) {
  stamps.set(key, Date.now());
}
