import crypto from "crypto";
import { hashPassword } from "./password.js";
import { sendPasswordResetEmail } from "./email.js";
import { rowsToObjects } from "./db.js";

const TOKEN_TTL_MS = 60 * 60 * 1000;

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function appBaseUrl(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const host = req.get("host") || `localhost:${process.env.PORT || 5000}`;
  const proto = req.get("x-forwarded-proto") || req.protocol || "http";
  return `${proto}://${host}`;
}

export async function requestPasswordReset(conn, email, req) {
  const emailNorm = (email || "").toLowerCase().trim();
  if (!emailNorm) {
    return { ok: true, message: "E-posta adresin kayıtlıysa sıfırlama bağlantısı gönderildi." };
  }

  const result = await conn.execute(
    `SELECT user_id, email, display_name FROM users WHERE LOWER(email) = :email`,
    { email: emailNorm }
  );

  const generic = {
    ok: true,
    message: "E-posta adresin kayıtlıysa sıfırlama bağlantısı gönderildi.",
  };

  if (!result.rows?.length) return generic;

  const user = rowsToObjects(result.metaData, result.rows)[0];
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenId = `reset-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;

  await conn.execute(
    `UPDATE password_reset_tokens SET used_at = SYSTIMESTAMP
     WHERE user_id = :user_id AND used_at IS NULL AND expires_at > SYSTIMESTAMP`,
    { user_id: user.user_id },
    { autoCommit: false }
  );

  await conn.execute(
    `INSERT INTO password_reset_tokens (token_id, user_id, token_hash, expires_at)
     VALUES (:token_id, :user_id, :token_hash, SYSTIMESTAMP + INTERVAL '1' HOUR)`,
    {
      token_id: tokenId,
      user_id: user.user_id,
      token_hash: hashToken(rawToken),
    },
    { autoCommit: false }
  );

  const resetUrl = `${appBaseUrl(req)}/reset-password.html?token=${encodeURIComponent(rawToken)}`;
  const mailResult = await sendPasswordResetEmail({
    to: user.email,
    resetUrl,
    displayName: user.display_name,
  });

  await conn.commit();

  const response = { ...generic, emailSent: false, devMode: false };
  if (mailResult.dev && process.env.NODE_ENV !== "production") {
    response.devResetUrl = resetUrl;
    response.devMode = true;
    response.message = "SMTP ayarlı değil. Bağlantıyı sayfadan veya sunucu konsolundan kullan.";
  } else {
    response.emailSent = true;
    response.message = "Sıfırlama bağlantısı e-posta adresine gönderildi.";
  }
  return response;
}

export async function completePasswordReset(conn, token, newPassword) {
  if (!token || !newPassword) {
    return { ok: false, error: "Geçersiz istek." };
  }
  if (newPassword.length < 6) {
    return { ok: false, error: "Şifre en az 6 karakter olmalı." };
  }

  const tokenHash = hashToken(token);
  const result = await conn.execute(
    `SELECT token_id, user_id, expires_at, used_at
     FROM password_reset_tokens
     WHERE token_hash = :token_hash`,
    { token_hash: tokenHash }
  );

  if (!result.rows?.length) {
    return { ok: false, error: "Bağlantı geçersiz veya süresi dolmuş." };
  }

  const row = rowsToObjects(result.metaData, result.rows)[0];
  if (row.used_at) {
    return { ok: false, error: "Bu bağlantı zaten kullanılmış." };
  }

  const expires = new Date(row.expires_at);
  if (Number.isNaN(expires.getTime()) || expires.getTime() < Date.now()) {
    return { ok: false, error: "Bağlantı geçersiz veya süresi dolmuş." };
  }

  const passwordHash = await hashPassword(newPassword);

  await conn.execute(
    `UPDATE users SET password_hash = :password_hash WHERE user_id = :user_id`,
    { password_hash: passwordHash, user_id: row.user_id },
    { autoCommit: false }
  );

  await conn.execute(
    `UPDATE password_reset_tokens SET used_at = SYSTIMESTAMP WHERE token_id = :token_id`,
    { token_id: row.token_id },
    { autoCommit: false }
  );

  await conn.commit();
  return { ok: true, message: "Şifren güncellendi. Giriş yapabilirsin." };
}
