import crypto from "crypto";
import { OAuth2Client } from "google-auth-library";
import { hashPassword } from "./password.js";
import { rowsToObjects } from "./db.js";
import { getAuthProvider } from "./userAuth.js";

const oauthClient = new OAuth2Client();

export function getGoogleClientId() {
  return (process.env.GOOGLE_CLIENT_ID || "").trim();
}

export function getAllowedGoogleAudiences() {
  return [
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_ANDROID_CLIENT_ID,
    process.env.GOOGLE_IOS_CLIENT_ID,
    process.env.GOOGLE_EXPO_CLIENT_ID,
  ]
    .map((v) => (v || "").trim())
    .filter(Boolean);
}

export async function verifyGoogleIdToken(idToken) {
  const audiences = getAllowedGoogleAudiences();
  if (!audiences.length) {
    throw new Error("Google giriş yapılandırılmamış.");
  }

  const ticket = await oauthClient.verifyIdToken({
    idToken,
    audience: audiences,
  });
  const payload = ticket.getPayload();
  if (!payload) {
    throw new Error("Geçersiz Google oturumu.");
  }
  if (payload.email_verified !== true) {
    throw new Error("Google e-posta adresi doğrulanmamış.");
  }
  if (!payload.email) {
    throw new Error("Google hesabında e-posta bulunamadı.");
  }

  return {
    googleId: payload.sub,
    email: String(payload.email).toLowerCase(),
    displayName: (payload.name || payload.given_name || "Kullanıcı").trim(),
    picture: payload.picture || "",
  };
}

function baseUsername(displayName, email) {
  const fromName = displayName
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 16);
  if (fromName.length >= 3) return fromName;
  const fromEmail = String(email).split("@")[0].replace(/[^a-z0-9_]/g, "_").slice(0, 16);
  return fromEmail || "kullanici";
}

async function uniqueUsername(conn, displayName, email) {
  let candidate = baseUsername(displayName, email);
  for (let i = 0; i < 20; i += 1) {
    const tryName = i === 0 ? candidate : `${candidate.slice(0, 12)}_${i}`;
    const dup = await conn.execute(
      `SELECT 1 FROM users WHERE LOWER(username) = :username`,
      { username: tryName }
    );
    if (!dup.rows?.length) return tryName;
  }
  return `user_${Date.now().toString(36)}`;
}

const USER_SELECT = `user_id, email, phone, display_name, username, banner_color, avatar_emoji, avatar_url, bio,
  email_verified, phone_verified, google_id, auth_provider, kvkk_accepted_at`;

async function stampKvkk(conn, userId) {
  await conn.execute(
    `UPDATE users SET kvkk_accepted_at = SYSTIMESTAMP WHERE user_id = :id AND kvkk_accepted_at IS NULL`,
    { id: userId },
    { autoCommit: false }
  );
}

export async function linkGoogleToUser(conn, userId, profile) {
  const current = await conn.execute(
    `SELECT user_id, email, google_id, auth_provider FROM users WHERE user_id = :id`,
    { id: userId }
  );
  const user = rowsToObjects(current.metaData, current.rows || [])[0];
  if (!user) return { error: "Kullanıcı bulunamadı.", status: 404 };
  if (user.google_id) return { error: "Google hesabın zaten bağlı.", status: 409 };

  const taken = await conn.execute(
    `SELECT user_id FROM users WHERE google_id = :gid`,
    { gid: profile.googleId }
  );
  if (taken.rows?.length) {
    return { error: "Bu Google hesabı başka bir Ocakta hesabına bağlı.", status: 409 };
  }

  const userEmail = String(user.email || "").toLowerCase();
  if (userEmail && userEmail !== profile.email && !userEmail.includes("@phone.ocakta.local")) {
    return {
      error: "Google e-postası hesabındaki e-posta ile eşleşmiyor.",
      status: 400,
    };
  }

  const nextProvider = getAuthProvider(user) === "local" ? "both" : "google";
  await conn.execute(
    `UPDATE users
     SET google_id = :gid,
         email_verified = 1,
         auth_provider = :provider,
         avatar_url = COALESCE(avatar_url, :avatar_url)
     WHERE user_id = :id`,
    {
      gid: profile.googleId,
      provider: nextProvider,
      avatar_url: profile.picture || null,
      id: userId,
    },
    { autoCommit: false }
  );

  const refreshed = await conn.execute(`SELECT ${USER_SELECT} FROM users WHERE user_id = :id`, { id: userId });
  return { user: rowsToObjects(refreshed.metaData, refreshed.rows)[0] };
}

export async function authenticateGoogleUser(conn, profile, { intent, kvkkAccepted }) {
  const byGoogle = await conn.execute(
    `SELECT ${USER_SELECT} FROM users WHERE google_id = :gid`,
    { gid: profile.googleId }
  );
  if (byGoogle.rows?.length) {
    const user = rowsToObjects(byGoogle.metaData, byGoogle.rows)[0];
    if (profile.picture && !user.avatar_url) {
      await conn.execute(
        `UPDATE users SET avatar_url = :url WHERE user_id = :id`,
        { url: profile.picture, id: user.user_id },
        { autoCommit: false }
      );
      user.avatar_url = profile.picture;
    }
    return { user, isNew: false };
  }

  const byEmail = await conn.execute(
    `SELECT ${USER_SELECT} FROM users WHERE LOWER(email) = :email`,
    { email: profile.email }
  );
  if (byEmail.rows?.length) {
    const user = rowsToObjects(byEmail.metaData, byEmail.rows)[0];
    if (!user.google_id) {
      const nextProvider = getAuthProvider(user) === "local" ? "both" : "google";
      await conn.execute(
        `UPDATE users SET google_id = :gid, email_verified = 1, auth_provider = :provider,
         avatar_url = COALESCE(avatar_url, :avatar_url)
         WHERE user_id = :id`,
        {
          gid: profile.googleId,
          provider: nextProvider,
          avatar_url: profile.picture || null,
          id: user.user_id,
        },
        { autoCommit: false }
      );
      user.google_id = profile.googleId;
      user.email_verified = 1;
      user.auth_provider = nextProvider;
      if (!user.avatar_url && profile.picture) user.avatar_url = profile.picture;
    }
    return { user, isNew: false };
  }

  if (intent === "login") {
    return {
      error: "Hesap bulunamadı. Kayıt ol sayfasından Google ile devam et.",
      status: 404,
    };
  }
  if (!kvkkAccepted) {
    return { error: "KVKK metnini kabul etmelisin.", status: 400 };
  }

  const userId = `user-${Date.now()}`;
  const username = await uniqueUsername(conn, profile.displayName, profile.email);
  const passwordHash = await hashPassword(crypto.randomBytes(32).toString("hex"));

  await conn.execute(
    `INSERT INTO users (
      user_id, email, phone, password_hash, display_name, username, banner_color, avatar_emoji, avatar_url, bio,
      email_verified, phone_verified, google_id, auth_provider, kvkk_accepted_at
    ) VALUES (
      :user_id, :email, NULL, :password, :display_name, :username, '#c45c26', N'🍳', :avatar_url, '',
      1, 0, :google_id, 'google', SYSTIMESTAMP
    )`,
    {
      user_id: userId,
      email: profile.email,
      password: passwordHash,
      display_name: profile.displayName,
      username,
      avatar_url: profile.picture || null,
      google_id: profile.googleId,
    },
    { autoCommit: false }
  );

  return {
    user: {
      user_id: userId,
      email: profile.email,
      phone: null,
      display_name: profile.displayName,
      username,
      banner_color: "#c45c26",
      avatar_emoji: "🍳",
      avatar_url: profile.picture || null,
      bio: "",
      email_verified: 1,
      phone_verified: 0,
      google_id: profile.googleId,
      auth_provider: "google",
      kvkk_accepted_at: new Date().toISOString(),
    },
    isNew: true,
  };
}

export async function verifyGoogleAccountOwnership(conn, userId, idToken) {
  const profile = await verifyGoogleIdToken(idToken);
  const result = await conn.execute(`SELECT google_id FROM users WHERE user_id = :id`, { id: userId });
  const row = rowsToObjects(result.metaData, result.rows || [])[0];
  if (!row?.google_id) {
    return { ok: false, error: "Bu hesapta Google bağlantısı yok." };
  }
  if (row.google_id !== profile.googleId) {
    return { ok: false, error: "Google hesabı eşleşmiyor." };
  }
  return { ok: true, profile };
}
