const TR_MAP = {
  access_denied: "Giriş iptal edildi.",
  invalid_request: "Geçersiz istek. Tekrar dene.",
  unauthorized_client: "Uygulama yapılandırması hatalı.",
  unsupported_response_type: "Desteklenmeyen oturum türü.",
  invalid_scope: "İzin kapsamı geçersiz.",
  server_error: "Google sunucu hatası. Biraz sonra tekrar dene.",
  temporarily_unavailable: "Google geçici olarak kullanılamıyor.",
  interaction_required: "Giriş için ek onay gerekli.",
  login_required: "Giriş yapman gerekiyor.",
  consent_required: "Google izni gerekli.",
};

export function translateAuthError(message, code) {
  if (code && TR_MAP[code]) return TR_MAP[code];
  if (!message) return "Bir hata oluştu. Tekrar dene.";

  const lower = String(message).toLowerCase();
  for (const [key, tr] of Object.entries(TR_MAP)) {
    if (lower.includes(key)) return tr;
  }

  const known = {
    "network request failed": "İnternet bağlantısı yok.",
    "failed to fetch": "Sunucuya ulaşılamıyor.",
    "geçersiz google oturumu": "Google oturumu geçersiz. Tekrar dene.",
    "google giriş yapılandırılmamış": "Google girişi henüz yapılandırılmamış.",
  };
  for (const [key, tr] of Object.entries(known)) {
    if (lower.includes(key)) return tr;
  }

  return message;
}
