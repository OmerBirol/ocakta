const mode = document.body.dataset.auth === "register" ? "register" : "login";

function initLogin() {
  const params = new URLSearchParams(window.location.search);
  if (isLoggedIn()) {
    redirectAfterAuth(params.get("redirect"));
    return;
  }

  document.getElementById("auth-form").addEventListener("submit", handleAuth);
  checkApiStatus();
}

async function checkApiStatus() {
  const el = document.getElementById("api-status");
  if (!el) return;
  try {
    const health = await checkApiHealth();
    const isDev = typeof isOcaktaDevHost === "function" && isOcaktaDevHost();
    if (health.offline) {
      el.textContent = isDev
        ? "⚠ API kapalı — kayıt veritabanına yazılmaz. server klasöründe npm run dev çalıştır."
        : "⚠ Sunucuya ulaşılamıyor. Lütfen daha sonra tekrar dene.";
      el.className = "auth-api-status auth-api-status--warn";
    } else if (health.status === "ok") {
      if (!isDev) {
        el.textContent = "";
        el.className = "auth-api-status";
        return;
      }
      el.textContent = "✓ Veritabanı bağlantısı hazır";
      el.className = "auth-api-status auth-api-status--ok";
    } else {
      el.textContent = isDev
        ? "⚠ Oracle bağlantı hatası — .env dosyasını kontrol et"
        : "⚠ Geçici sunucu hatası. Lütfen daha sonra tekrar dene.";
      el.className = "auth-api-status auth-api-status--warn";
    }
  } catch {
    el.textContent = "⚠ API'ye ulaşılamıyor";
    el.className = "auth-api-status auth-api-status--warn";
  }
}

async function handleAuth(e) {
  e.preventDefault();
  const form = e.target;
  const email = form.email.value.trim();
  const password = form.password.value;
  const errorEl = document.getElementById("auth-error");
  const submitBtn = document.getElementById("auth-submit");

  submitBtn.disabled = true;
  submitBtn.textContent = mode === "register" ? "Kayıt olunuyor..." : "Giriş yapılıyor...";

  let result;
  if (mode === "register") {
    result = await register({
      email,
      password,
      displayName: form.displayName.value.trim(),
      username: form.username.value.trim(),
    });
  } else {
    result = await login(email, password);
  }

  submitBtn.disabled = false;
  submitBtn.textContent = mode === "register" ? "Kayıt Ol" : "Giriş Yap";

  if (!result.ok) {
    errorEl.textContent = result.error;
    errorEl.classList.remove("hidden");
    return;
  }

  const params = new URLSearchParams(window.location.search);
  redirectAfterAuth(params.get("redirect"));
}

function redirectAfterAuth(redirect) {
  window.location.href = redirect ? decodeURIComponent(redirect) : "index.html";
}

document.addEventListener("DOMContentLoaded", initLogin);
