import crypto from "crypto";
import { rowsToObjects } from "./db.js";
import { newId } from "./social.js";
import { sendVerificationEmail } from "./email.js";
import { sendVerificationSms } from "./sms.js";

const CODE_TTL_MS = 15 * 60 * 1000;

export function normalizePhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("90") && digits.length === 12) return digits;
  if (digits.startsWith("0") && digits.length === 11) return `9${digits}`;
  if (digits.length === 10 && digits.startsWith("5")) return `90${digits}`;
  return digits;
}

export function isValidPhone(raw) {
  const p = normalizePhone(raw);
  return /^905\d{9}$/.test(p);
}

export function phoneLoginEmail(phone) {
  return `${normalizePhone(phone)}@phone.ocakta.local`;
}

function hashCode(code) {
  return crypto.createHash("sha256").update(String(code)).digest("hex");
}

function generateCode() {
  return String(crypto.randomInt(100000, 999999));
}

export function verificationFromRow(row) {
  const emailVerified = row.email_verified === 1 || row.email_verified === true;
  const phoneVerified = row.phone_verified === 1 || row.phone_verified === true;
  return {
    phone: row.phone || null,
    emailVerified,
    phoneVerified,
    isVerified: phoneVerified,
  };
}

export async function fetchUserVerification(conn, userId) {
  const result = await conn.execute(
    `SELECT phone, email_verified, phone_verified FROM users WHERE user_id = :id`,
    { id: userId }
  );
  const row = rowsToObjects(result.metaData, result.rows || [])[0];
  return row ? verificationFromRow(row) : { phone: null, emailVerified: false, phoneVerified: false, isVerified: false };
}

export async function isUserVerified(conn, userId) {
  const v = await fetchUserVerification(conn, userId);
  return v.isVerified;
}

async function invalidateOldCodes(conn, userId, channel) {
  await conn.execute(
    `UPDATE verification_codes SET used_at = SYSTIMESTAMP
     WHERE user_id = :user_id AND channel = :channel AND used_at IS NULL`,
    { user_id: userId, channel },
    { autoCommit: false }
  );
}

export async function issueVerificationCode(conn, userId, channel, { email, phone, displayName }) {
  const code = generateCode();
  const codeId = newId("vcode");
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);

  await invalidateOldCodes(conn, userId, channel);
  await conn.execute(
    `INSERT INTO verification_codes (code_id, user_id, channel, code_hash, expires_at)
     VALUES (:code_id, :user_id, :channel, :code_hash, :expires_at)`,
    {
      code_id: codeId,
      user_id: userId,
      channel,
      code_hash: hashCode(code),
      expires_at: expiresAt,
    },
    { autoCommit: false }
  );

  let devCode = null;
  if (channel === "email") {
    const sent = await sendVerificationEmail({ to: email, code, displayName });
    if (sent.dev && process.env.NODE_ENV !== "production") devCode = code;
  } else {
    const sent = await sendVerificationSms({ phone, code, displayName });
    if (!sent.ok) {
      const err = new Error(sent.error || "SMS gönderilemedi.");
      err.status = 502;
      throw err;
    }
    if (sent.dev && process.env.NODE_ENV !== "production") devCode = code;
  }

  return { channel, devCode };
}

export async function verifyUserCode(conn, userId, code) {
  const trimmed = String(code || "").trim();
  if (!/^\d{6}$/.test(trimmed)) {
    return { ok: false, error: "Geçersiz doğrulama kodu." };
  }

  const result = await conn.execute(
    `SELECT code_id, channel, code_hash, expires_at, used_at
     FROM verification_codes
     WHERE user_id = :user_id AND used_at IS NULL
     ORDER BY created_at DESC
     FETCH FIRST 5 ROWS ONLY`,
    { user_id: userId }
  );

  const rows = rowsToObjects(result.metaData, result.rows || []);
  const match = rows.find((r) => r.code_hash === hashCode(trimmed));
  if (!match) return { ok: false, error: "Doğrulama kodu hatalı." };
  if (match.used_at) return { ok: false, error: "Bu kod zaten kullanılmış." };
  if (new Date(match.expires_at).getTime() < Date.now()) {
    return { ok: false, error: "Doğrulama kodunun süresi dolmuş. Yeni kod iste." };
  }

  await conn.execute(
    `UPDATE verification_codes SET used_at = SYSTIMESTAMP WHERE code_id = :id`,
    { id: match.code_id },
    { autoCommit: false }
  );

  if (match.channel === "phone") {
    await conn.execute(
      `UPDATE users SET phone_verified = 1 WHERE user_id = :id`,
      { id: userId },
      { autoCommit: false }
    );
  } else {
    await conn.execute(
      `UPDATE users SET email_verified = 1 WHERE user_id = :id`,
      { id: userId },
      { autoCommit: false }
    );
  }

  return { ok: true, channel: match.channel };
}
