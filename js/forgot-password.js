function initForgotPassword() {
  document.getElementById("forgot-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value.trim();
    const errorEl = document.getElementById("auth-error");
    const successEl = document.getElementById("auth-success");
    const devEl = document.getElementById("auth-dev-link");
    const btn = document.getElementById("auth-submit");

    errorEl.classList.add("hidden");
    successEl.classList.add("hidden");
    devEl.classList.add("hidden");
    btn.disabled = true;
    btn.textContent = "Gönderiliyor…";

    const result = await requestPasswordResetApi(email).catch((err) => ({ error: err.message }));

    btn.disabled = false;
    btn.textContent = "Bağlantı Gönder";

    if (result.offline) {
      errorEl.textContent = "API kapalı. Sunucunun çalıştığından emin ol.";
      errorEl.classList.remove("hidden");
      return;
    }
    if (result.error) {
      errorEl.textContent = result.error;
      errorEl.classList.remove("hidden");
      return;
    }

    successEl.classList.remove("hidden");

    if (result.devMode || result.devResetUrl) {
      successEl.textContent =
        "SMTP ayarlı değil — e-posta kutuna gitmez. Aşağıdaki bağlantıyı kullan.";
      devEl.innerHTML = `
        <strong>Geliştirme modu</strong> — mail sunucusu yapılandırılmadı.<br />
        <a href="${result.devResetUrl}">Buraya tıkla → şifre sıfırlama sayfası</a>
        <span class="auth-dev-link__hint">Bağlantı 1 saat geçerlidir.</span>
      `;
      devEl.classList.remove("hidden");
    } else {
      successEl.textContent = result.message || "Sıfırlama bağlantısı e-posta adresine gönderildi.";
    }
  });
}

document.addEventListener("DOMContentLoaded", initForgotPassword);
