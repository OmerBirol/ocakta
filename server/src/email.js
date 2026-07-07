import nodemailer from "nodemailer";

export function isEmailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function createTransport() {
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export async function sendVerificationEmail({ to, code, displayName }) {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || "noreply@ocakta.com";
  const subject = "Ocakta — Hesap doğrulama kodu";
  const text = `Merhaba ${displayName || ""},

Ocakta hesabını doğrulamak için kodun: ${code}

Kod 15 dakika geçerlidir.

— Ocakta`;

  const html = `
    <p>Merhaba <strong>${displayName || "şef"}</strong>,</p>
    <p>Hesabını doğrulamak için aşağıdaki kodu gir:</p>
    <p style="font-size:28px;font-weight:700;letter-spacing:4px;color:#c45c26;">${code}</p>
    <p style="color:#6b5d4d;font-size:14px;">Kod 15 dakika geçerlidir.</p>
  `;

  if (!isEmailConfigured()) {
    console.log(`\n[Ocakta] SMTP yapılandırılmadı — ${to} doğrulama kodu: ${code}\n`);
    return { dev: true };
  }

  try {
    const transport = createTransport();
    await transport.sendMail({ from, to, subject, text, html });
    return { dev: false };
  } catch (err) {
    console.error("[Ocakta] Doğrulama e-postası gönderilemedi:", err.message);
    throw new Error("E-posta gönderilemedi. SMTP ayarlarını kontrol et.");
  }
}

export async function sendPasswordResetEmail({ to, resetUrl, displayName }) {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || "noreply@ocakta.com";
  const subject = "Ocakta — Şifre sıfırlama";
  const text = `Merhaba ${displayName || ""},

Ocakta hesabın için şifre sıfırlama isteği aldık.

Bağlantı (1 saat geçerli):
${resetUrl}

Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.

— Ocakta`;

  const html = `
    <p>Merhaba <strong>${displayName || "şef"}</strong>,</p>
    <p>Şifreni sıfırlamak için aşağıdaki düğmeye tıkla (bağlantı 1 saat geçerlidir):</p>
    <p><a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#c45c26;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Şifremi sıfırla</a></p>
    <p style="color:#6b5d4d;font-size:14px;">Veya bu adresi tarayıcıya yapıştır: ${resetUrl}</p>
    <p style="color:#6b5d4d;font-size:14px;">Bu isteği sen yapmadıysan bu e-postayı yok say.</p>
  `;

  if (!isEmailConfigured()) {
    console.log("\n[Ocakta] SMTP yapılandırılmadı — şifre sıfırlama bağlantısı:");
    console.log(resetUrl);
    console.log("");
    return { dev: true, resetUrl };
  }

  try {
    const transport = createTransport();
    await transport.sendMail({ from, to, subject, text, html });
    return { dev: false };
  } catch (err) {
    console.error("[Ocakta] E-posta gönderilemedi:", err.message);
    throw new Error("E-posta gönderilemedi. SMTP ayarlarını kontrol et.");
  }
}
