/**
 * Netgsm OTP SMS — https://api.netgsm.com.tr/sms/rest/v2/otp
 * Kimlik bilgileri .env'den okunur; yapılandırılmamışsa geliştirme moduna düşer.
 */

const NETGSM_OTP_URL = "https://api.netgsm.com.tr/sms/rest/v2/otp";

export function isSmsConfigured() {
  return Boolean(
    process.env.NETGSM_USERCODE?.trim() &&
      process.env.NETGSM_PASSWORD?.trim() &&
      process.env.NETGSM_MSGHEADER?.trim()
  );
}

/** Netgsm numarası: 5XXXXXXXXX (10 hane) */
export function toNetgsmPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("90") && digits.length === 12) return digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) return digits.slice(1);
  if (digits.length === 10 && digits.startsWith("5")) return digits;
  return digits;
}

function authHeader(usercode, password) {
  return `Basic ${Buffer.from(`${usercode}:${password}`).toString("base64")}`;
}

/**
 * Doğrulama kodu SMS'i gönderir.
 * @returns {{ ok: true, jobid?: string, dev?: boolean } | { ok: false, error: string }}
 */
export async function sendVerificationSms({ phone, code, displayName }) {
  const msg = `Ocakta dogrulama kodun: ${code}. 15 dk gecerli.${displayName ? ` (${displayName})` : ""}`;
  const no = toNetgsmPhone(phone);

  if (!/^5\d{9}$/.test(no)) {
    return { ok: false, error: "Geçersiz telefon numarası." };
  }

  if (!isSmsConfigured()) {
    console.log(`\n[Ocakta] Netgsm yapılandırılmadı — ${no} doğrulama kodu: ${code}\n`);
    return { ok: true, dev: true };
  }

  const usercode = process.env.NETGSM_USERCODE.trim();
  const password = process.env.NETGSM_PASSWORD.trim();
  const msgheader = process.env.NETGSM_MSGHEADER.trim();

  try {
    const response = await fetch(NETGSM_OTP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authHeader(usercode, password),
      },
      body: JSON.stringify({
        msgheader,
        msg,
        no,
        appname: process.env.NETGSM_APPNAME?.trim() || "Ocakta",
      }),
    });

    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    const codeStr = String(data.code ?? "");
    if ((response.status === 200 || response.status === 406) && codeStr === "00") {
      return { ok: true, jobid: data.jobid ? String(data.jobid) : undefined, dev: false };
    }

    console.error("[Ocakta] Netgsm OTP hatası:", response.status, data.code, data.description || data);
    return {
      ok: false,
      error: describeNetgsmError(codeStr) || "SMS gönderilemedi. Netgsm ayarlarını kontrol et.",
    };
  } catch (err) {
    console.error("[Ocakta] Netgsm bağlantı hatası:", err.message);
    return { ok: false, error: "SMS servisine bağlanılamadı." };
  }
}

function describeNetgsmError(code) {
  const map = {
    "20": "Mesaj metni hatalı veya çok uzun.",
    "30": "Geçersiz kullanıcı adı / şifre veya API yetkisi yok.",
    "40": "Mesaj başlığı (gönderici adı) tanımlı değil.",
    "50": "Abone hesabında OTP SMS paketi yok veya yetersiz.",
    "51": "Kredi yetersiz.",
    "70": "Hatalı sorgulama veya parametre.",
    "80": "Gönderim sınırına ulaşıldı.",
    "85": "Mükerrer gönderim (aynı numara kısa sürede).",
  };
  return map[code] || null;
}
