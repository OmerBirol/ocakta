import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config();

const SECRET = process.env.JWT_SECRET || "ocakta-dev-secret-change-in-production";
const TTL_SEC = 7 * 24 * 60 * 60;

function base64url(input) {
  return Buffer.from(input).toString("base64url");
}

export function signToken(userId) {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(
    JSON.stringify({
      sub: userId,
      exp: Math.floor(Date.now() / 1000) + TTL_SEC,
    })
  );
  const signature = crypto
    .createHmac("sha256", SECRET)
    .update(`${header}.${payload}`)
    .digest("base64url");
  return `${header}.${payload}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== "string") throw new Error("Token gerekli");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Geçersiz token");

  const [header, payload, signature] = parts;
  const expected = crypto
    .createHmac("sha256", SECRET)
    .update(`${header}.${payload}`)
    .digest("base64url");

  if (signature !== expected) throw new Error("Geçersiz token imzası");

  const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  if (!data.sub) throw new Error("Geçersiz token");
  if (data.exp && data.exp < Math.floor(Date.now() / 1000)) throw new Error("Token süresi doldu");

  return data.sub;
}
