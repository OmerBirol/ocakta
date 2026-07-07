function initVerifyPage() {
  if (!isLoggedIn()) {
    window.location.href = "login.html?redirect=" + encodeURIComponent("verify.html");
    return;
  }

  const user = getCurrentUser();
  const params = new URLSearchParams(window.location.search);
  const channel = params.get("channel") || "email";
  if (channel === "phone") {
    if (user?.phoneVerified) {
      const redirect = params.get("redirect");
      window.location.href = redirect || "index.html";
      return;
    }
  } else if (user?.isVerified) {
    window.location.href = "index.html";
    return;
  }
  const hint = document.getElementById("verify-hint");
  if (hint) {
    hint.textContent =
      channel === "phone"
        ? "Telefonuna gönderilen 6 haneli kodu gir."
        : "E-posta adresine gönderilen 6 haneli kodu gir.";
  }

  const devHint = params.get("devCode");
  if (devHint) {
    const el = document.getElementById("verify-dev-hint");
    if (el) {
      el.textContent = `Geliştirme modu — kod: ${devHint}`;
      el.className = "auth-api-status auth-api-status--warn";
    }
  }

  document.getElementById("verify-form").addEventListener("submit", handleVerify);
  document.getElementById("resend-code").addEventListener("click", handleResend);
}

async function handleVerify(e) {
  e.preventDefault();
  const code = document.getElementById("verify-code").value.trim();
  const errorEl = document.getElementById("auth-error");
  const btn = document.getElementById("verify-submit");

  btn.disabled = true;
  errorEl.classList.add("hidden");

  try {
    const result = await verifyAccountCode(code);
    if (!result.ok) {
      errorEl.textContent = result.error;
      errorEl.classList.remove("hidden");
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const redirect = params.get("redirect");
    if (sessionStorage.getItem("ocakta_show_welcome") === "1") {
      sessionStorage.removeItem("ocakta_show_welcome");
      const welcome = new URLSearchParams();
      if (redirect) welcome.set("redirect", redirect);
      window.location.href = `welcome.html?${welcome.toString()}`;
      return;
    }
    window.location.href = redirect || "index.html";
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
  }
}

async function handleResend() {
  const btn = document.getElementById("resend-code");
  btn.disabled = true;
  try {
    const result = await resendVerificationCode();
    if (result.devCode) {
      const el = document.getElementById("verify-dev-hint");
      if (el) {
        el.textContent = `Yeni kod (geliştirme): ${result.devCode}`;
        el.className = "auth-api-status auth-api-status--warn";
      }
    }
    if (typeof showToast === "function") showToast("Yeni kod gönderildi", "success");
  } catch (err) {
    if (typeof showToast === "function") showToast(err.message, "error");
  } finally {
    btn.disabled = false;
  }
}

document.addEventListener("DOMContentLoaded", initVerifyPage);
