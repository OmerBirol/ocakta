const TR_MAP = {
  access_denied: "Giriş iptal edildi.",
  invalid_request: "Geçersiz istek. Tekrar dene.",
  unauthorized_client: "Uygulama yapılandırması hatalı.",
  server_error: "Google sunucu hatası. Biraz sonra tekrar dene.",
  temporarily_unavailable: "Google geçici olarak kullanılamıyor.",
};

function translateAuthError(message, code) {
  if (code && TR_MAP[code]) return TR_MAP[code];
  if (!message) return "Bir hata oluştu. Tekrar dene.";

  const lower = String(message).toLowerCase();
  for (const [key, tr] of Object.entries(TR_MAP)) {
    if (lower.includes(key)) return tr;
  }
  return message;
}
