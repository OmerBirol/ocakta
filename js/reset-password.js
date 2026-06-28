function initResetPassword() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");

  if (!token) {
    const errorEl = document.getElementById("auth-error");
    errorEl.textContent = "Geçersiz sıfırlama bağlantısı.";
    errorEl.classList.remove("hidden");
    document.getElementById("reset-form").classList.add("hidden");
    return;
  }

  document.getElementById("reset-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const password = document.getElementById("password").value;
    const password2 = document.getElementById("password2").value;
    const errorEl = document.getElementById("auth-error");
    const successEl = document.getElementById("auth-success");
    const btn = document.getElementById("auth-submit");

    errorEl.classList.add("hidden");
    successEl.classList.add("hidden");

    if (password !== password2) {
      errorEl.textContent = "Şifreler eşleşmiyor.";
      errorEl.classList.remove("hidden");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Kaydediliyor…";

    const result = await resetPasswordApi(token, password).catch((err) => ({ error: err.message }));

    btn.disabled = false;
    btn.textContent = "Şifreyi Güncelle";

    if (result.offline) {
      errorEl.textContent = "API kapalı.";
      errorEl.classList.remove("hidden");
      return;
    }
    if (result.error) {
      errorEl.textContent = result.error;
      errorEl.classList.remove("hidden");
      return;
    }

    successEl.textContent = result.message || "Şifren güncellendi.";
    successEl.classList.remove("hidden");
    document.getElementById("reset-form").classList.add("hidden");
    setTimeout(() => {
      window.location.href = "login.html";
    }, 2000);
  });
}

document.addEventListener("DOMContentLoaded", initResetPassword);
