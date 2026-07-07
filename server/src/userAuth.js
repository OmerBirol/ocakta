export function getAuthProvider(row) {
  const provider = row.auth_provider || row.authProvider || "local";
  if (provider === "google" || provider === "both" || provider === "local") return provider;
  return row.google_id || row.googleId ? "google" : "local";
}

export function enrichUserAuth(row, { isSelf = false } = {}) {
  if (!row) return {};
  const hasGoogleAuth = Boolean(row.google_id || row.googleId);
  const authProvider = getAuthProvider(row);
  const authMethodLabel =
    authProvider === "both"
      ? "Google · Şifre"
      : authProvider === "google"
        ? "Google ile giriş"
        : "E-posta veya telefon";

  return {
    avatarUrl: row.avatar_url || row.avatarUrl || null,
    hasGoogleAuth,
    authProvider,
    authMethodLabel,
    canLinkGoogle: isSelf && !hasGoogleAuth,
    kvkkAcceptedAt: row.kvkk_accepted_at || row.kvkkAcceptedAt || null,
  };
}

export function serializeUserRow(row, { isSelf = false } = {}) {
  if (!row) return null;
  const auth = enrichUserAuth(row, { isSelf });
  return {
    user_id: row.user_id,
    email: row.email,
    phone: row.phone,
    display_name: row.display_name,
    username: row.username,
    banner_color: row.banner_color,
    avatar_emoji: row.avatar_emoji,
    avatar_url: auth.avatarUrl,
    bio: row.bio || "",
    email_verified: row.email_verified,
    phone_verified: row.phone_verified,
    google_id: isSelf ? row.google_id || null : undefined,
    auth_provider: auth.authProvider,
    has_google_auth: auth.hasGoogleAuth,
    auth_method_label: auth.authMethodLabel,
    can_link_google: auth.canLinkGoogle,
    kvkk_accepted_at: auth.kvkkAcceptedAt,
  };
}
