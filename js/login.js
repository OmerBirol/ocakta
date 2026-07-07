const mode = document.body.dataset.auth === "register" ? "register" : "login";

function initLogin() {
  const params = new URLSearchParams(window.location.search);
  if (isLoggedIn() && mode !== "register") {
    redirectAfterAuth(params.get("redirect"));
    return;
  }

  if (mode === "register") {
    initRegisterMethodTabs();
    initKvkkGate();
  }

  document.getElementById("auth-form").addEventListener("submit", handleAuth);
  checkApiStatus();
  initGoogleSignIn(mode);
}

function initKvkkGate() {
  const checkbox = document.getElementById("kvkkAccepted");
  const hint = document.getElementById("kvkk-hint");
  const wrap = document.getElementById("kvkk-wrap");
  const link = document.getElementById("kvkk-link");
  if (!checkbox) return;

  const from = "register.html" + window.location.search;
  if (link) link.href = `kvkk.html?from=${encodeURIComponent(from)}`;

  function unlockKvkk() {
    const read = sessionStorage.getItem("ocakta_kvkk_read") === "1";
    if (!read) return;
    checkbox.disabled = false;
    wrap?.classList.remove("auth-kvkk--locked");
    if (hint) hint.textContent = "Metni okudun. Onay kutusunu işaretleyebilirsin.";
  }

  unlockKvkk();
  window.addEventListener("pageshow", unlockKvkk);

  checkbox.addEventListener("click", (e) => {
    if (checkbox.disabled) {
      e.preventDefault();
      if (hint) hint.textContent = "Önce KVKK metnini açıp sonuna kadar oku.";
    }
  });
}

function initRegisterMethodTabs() {
  const methodInput = document.getElementById("registerMethod");
  const groupEmail = document.getElementById("group-email");
  const groupPhone = document.getElementById("group-phone");
  const emailInput = document.getElementById("email");
  const phoneInput = document.getElementById("phone");

  document.querySelectorAll(".auth-method-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const method = tab.dataset.method;
      methodInput.value = method;
      document.querySelectorAll(".auth-method-tab").forEach((t) => t.classList.toggle("auth-method-tab--active", t === tab));
      const isPhone = method === "phone";
      groupEmail.classList.toggle("hidden", isPhone);
      groupPhone.classList.toggle("hidden", !isPhone);
      emailInput.required = !isPhone;
      phoneInput.required = isPhone;
    });
  });
}

async function checkApiStatus() {
  const el = document.getElementById("api-status");
  if (!el) return;
  try {
    const health = await checkApiHealth();
    const isDev = typeof isOcaktaDevHost === "function" && isOcaktaDevHost();
    if (health.offline) {
      el.textContent = isDev
        ? "API kapalı — kayıt veritabanına yazılmaz. server klasöründe npm run dev çalıştır."
        : "Sunucuya ulaşılamıyor. Lütfen daha sonra tekrar dene.";
      el.className = "auth-api-status auth-api-status--warn";
    } else if (health.status === "ok") {
      if (!isDev) {
        el.textContent = "";
        el.className = "auth-api-status";
        return;
      }
      el.textContent = "Veritabanı bağlantısı hazır";
      el.className = "auth-api-status auth-api-status--ok";
    } else {
      el.textContent = isDev
        ? "Oracle bağlantı hatası — .env dosyasını kontrol et"
        : "Geçici sunucu hatası. Lütfen daha sonra tekrar dene.";
      el.className = "auth-api-status auth-api-status--warn";
    }
  } catch {
    el.textContent = "API'ye ulaşılamıyor";
    el.className = "auth-api-status auth-api-status--warn";
  }
}

async function handleAuth(e) {
  e.preventDefault();
  const form = e.target;
  const password = form.password.value;
  const errorEl = document.getElementById("auth-error");
  const submitBtn = document.getElementById("auth-submit");

  submitBtn.disabled = true;
  submitBtn.textContent = mode === "register" ? "Kayıt olunuyor..." : "Giriş yapılıyor...";

  if (mode === "register") {
    const kvkkBox = document.getElementById("kvkkAccepted");
    if (!kvkkBox?.checked) {
      errorEl.textContent = kvkkBox?.disabled
        ? "Önce KVKK metnini oku."
        : "KVKK metnini kabul etmelisin.";
      errorEl.classList.remove("hidden");
      submitBtn.disabled = false;
      submitBtn.textContent = "Kayıt Ol";
      return;
    }
  }

  let result;
  if (mode === "register") {
    const registerMethod = form.registerMethod?.value || "email";
    result = await register({
      registerMethod,
      email: form.email?.value.trim(),
      phone: form.phone?.value.trim(),
      password,
      displayName: form.displayName.value.trim(),
      username: form.username.value.trim(),
      kvkkAccepted: document.getElementById("kvkkAccepted")?.checked,
    });
  } else {
    const loginValue = (form.login?.value || form.email?.value || "").trim();
    result = await login(loginValue, password);
  }

  submitBtn.disabled = false;
  submitBtn.textContent = mode === "register" ? "Kayıt Ol" : "Giriş Yap";

  if (!result.ok) {
    errorEl.textContent = result.error;
    errorEl.classList.remove("hidden");
    return;
  }

  const params = new URLSearchParams(window.location.search);
  if (result.needsVerification) {
    sessionStorage.setItem("ocakta_show_welcome", "1");
    const verifyParams = new URLSearchParams();
    verifyParams.set("channel", result.verifyChannel || "email");
    if (result.devCode) verifyParams.set("devCode", result.devCode);
    const redirect = params.get("redirect");
    if (redirect) verifyParams.set("redirect", redirect);
    window.location.href = `verify.html?${verifyParams.toString()}`;
    return;
  }

  redirectAfterAuth(params.get("redirect"));
}

function redirectAfterAuth(redirect) {
  window.location.href = redirect ? decodeURIComponent(redirect) : "index.html";
}

document.addEventListener("DOMContentLoaded", initLogin);
