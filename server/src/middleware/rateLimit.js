/** Bellek içi rate limit — giriş yapmış kullanıcıya özel, anonim isteklerde IP */

import { getRequestUserId } from "./auth.js";

const buckets = new Map();

function cleanup() {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (now >= bucket.resetAt) buckets.delete(key);
  }
}

setInterval(cleanup, 60_000).unref?.();

function clientIp(req) {
  return req.ip || req.socket?.remoteAddress || "unknown";
}

/** Giriş yapmışsa kullanıcı ID, değilse IP (anonim tarama için) */
function userOrIpKey(req) {
  const userId = getRequestUserId(req);
  if (userId) return `user:${userId}`;
  return `ip:${clientIp(req)}`;
}

/** Sadece IP — giriş/kayıt gibi henüz oturum yokken */
function ipOnlyKey(req) {
  return `ip:${clientIp(req)}`;
}

export function createRateLimiter({ windowMs, max, message, scope, keyFn = userOrIpKey, skip }) {
  return (req, res, next) => {
    if (typeof skip === "function" && skip(req)) return next();
    const key = `${scope}:${keyFn(req)}`;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;

    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, max - bucket.count)));

    if (bucket.count > max) {
      return res.status(429).json({ error: message });
    }
    next();
  };
}

/** Genel API — kullanıcı başına (giriş yoksa IP başına) */
export const globalLimiter = createRateLimiter({
  scope: "global",
  windowMs: 15 * 60 * 1000,
  max: 1200,
  message: "Çok fazla istek. Lütfen biraz bekleyin.",
  skip: (req) => {
    const path = req.path || req.originalUrl || "";
    return (
      path.includes("/notifications/stream") ||
      path.endsWith("/health") ||
      path.includes("/me/notifications/count")
    );
  },
});

/** Giriş / kayıt — IP başına (brute-force); oturum yok */
export const authLimiter = createRateLimiter({
  scope: "auth",
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Çok fazla deneme. 15 dakika sonra tekrar dene.",
  keyFn: ipOnlyKey,
});

/** Chatbot — kullanıcı başına */
export const chatLimiter = createRateLimiter({
  scope: "chat",
  windowMs: 60 * 1000,
  max: 20,
  message: "Asistana çok hızlı mesaj gönderiyorsun. Biraz bekle.",
});

/** Besin tahmini — kullanıcı başına */
export const nutritionLimiter = createRateLimiter({
  scope: "nutrition",
  windowMs: 60 * 1000,
  max: 30,
  message: "Besin tahmini limitine ulaştın. Biraz bekle.",
});

/** Yazma işlemleri — kullanıcı başına */
export const writeLimiter = createRateLimiter({
  scope: "write",
  windowMs: 60 * 1000,
  max: 80,
  message: "Çok hızlı işlem yapıyorsun. Biraz bekle.",
});
