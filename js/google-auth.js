let googleIntent = "login";
let googleLinkCallback = null;

function showGoogleError(message) {
  const errorEl = document.getElementById("auth-error");
  if (errorEl) {
    errorEl.textContent = typeof translateAuthError === "function" ? translateAuthError(message) : message;
    errorEl.classList.remove("hidden");
  }
}

function setGoogleLoading(active) {
  let overlay = document.getElementById("google-auth-loading");
  if (!overlay && active) {
    overlay = document.createElement("div");
    overlay.id = "google-auth-loading";
    overlay.className = "auth-google-loading";
    overlay.innerHTML = '<div class="auth-google-loading__box"><span class="auth-google-loading__spinner"></span><p>Google ile giriş yapılıyor…</p></div>';
    document.body.appendChild(overlay);
  }
  if (overlay) overlay.classList.toggle("hidden", !active);
}

function hideGoogleSection() {
  const section = document.getElementById("google-auth-section");
  if (section) section.classList.add("hidden");
}

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", reject);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Google script yüklenemedi"));
    document.head.appendChild(script);
  });
}

function redirectAfterGoogleAuth(redirect, isNewUser) {
  if (isNewUser) {
    const welcome = new URLSearchParams();
    if (redirect) welcome.set("redirect", redirect);
    window.location.href = `welcome.html?${welcome.toString()}`;
    return;
  }
  window.location.href = redirect ? decodeURIComponent(redirect) : "index.html";
}

async function handleGoogleCredential(response) {
  const errorEl = document.getElementById("auth-error");
  if (errorEl) errorEl.classList.add("hidden");
  setGoogleLoading(true);

  try {
    if (googleIntent === "link") {
      const result = await linkGoogleAccount(response.credential);
      if (!result.ok) {
        showGoogleError(result.error);
        return;
      }
      if (typeof googleLinkCallback === "function") {
        googleLinkCallback(result.user);
      } else if (typeof showToast === "function") {
        showToast("Google hesabın bağlandı.", "success");
      }
      return;
    }

    if (googleIntent === "delete") {
      const result = await deleteAccount({ googleIdToken: response.credential });
      if (!result.ok) {
        showGoogleError(result.error);
        return;
      }
      window.location.href = "index.html";
      return;
    }

    if (googleIntent === "register") {
      const kvkkBox = document.getElementById("kvkkAccepted");
      if (!kvkkBox?.checked) {
        showGoogleError(kvkkBox?.disabled ? "Önce KVKK metnini oku." : "KVKK metnini kabul etmelisin.");
        return;
      }
    }

    const result = await loginWithGoogle(response.credential, {
      intent: googleIntent,
      kvkkAccepted: googleIntent === "register",
    });

    if (!result.ok) {
      showGoogleError(result.error);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    redirectAfterGoogleAuth(params.get("redirect"), result.isNewUser);
  } finally {
    setGoogleLoading(false);
  }
}

async function initGoogleSignIn(intent) {
  googleIntent = intent;
  const section = document.getElementById("google-auth-section");
  const container = document.getElementById("google-signin-container");
  if (!section || !container) return;

  try {
    const config = await fetchGoogleConfig();
    if (!config?.enabled || !config.clientId) {
      hideGoogleSection();
      return;
    }

    await loadGoogleScript();
    window.google.accounts.id.initialize({
      client_id: config.clientId,
      callback: handleGoogleCredential,
      auto_select: false,
      cancel_on_tap_outside: true,
    });

    const width = Math.min(Math.max(container.offsetWidth || 320, 240), 400);
    window.google.accounts.id.renderButton(container, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "rectangular",
      width,
      locale: "tr",
    });

    section.classList.remove("hidden");
  } catch {
    hideGoogleSection();
  }
}

async function promptGoogleLink(onLinked) {
  googleIntent = "link";
  googleLinkCallback = onLinked;
  const config = await fetchGoogleConfig();
  if (!config?.enabled) return { ok: false, error: "Google girişi yapılandırılmamış." };
  await loadGoogleScript();
  window.google.accounts.id.initialize({
    client_id: config.clientId,
    callback: handleGoogleCredential,
  });
  window.google.accounts.id.prompt();
  return { ok: true };
}

async function promptGoogleDeleteConfirm() {
  googleIntent = "delete";
  const config = await fetchGoogleConfig();
  if (!config?.enabled) return { ok: false, error: "Google girişi yapılandırılmamış." };
  await loadGoogleScript();
  window.google.accounts.id.initialize({
    client_id: config.clientId,
    callback: handleGoogleCredential,
  });
  window.google.accounts.id.prompt();
  return { ok: true };
}
