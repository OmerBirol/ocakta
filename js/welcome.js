function initWelcomePage() {
  if (!isLoggedIn()) {
    window.location.href = "login.html";
    return;
  }

  const user = getCurrentUser();
  const title = document.getElementById("welcome-title");
  const lead = document.getElementById("welcome-lead");
  const usernameInput = document.getElementById("welcome-username");

  if (title) title.textContent = `Hoş geldin, ${user.displayName || "şef"}!`;
  if (lead) lead.textContent = "Tariflerini paylaşmaya hazırsın. İstersen kullanıcı adını düzenle.";
  if (usernameInput) usernameInput.value = user.username || "";

  document.getElementById("welcome-form").addEventListener("submit", handleWelcomeSubmit);
  document.getElementById("welcome-skip").addEventListener("click", finishWelcome);
}

async function handleWelcomeSubmit(e) {
  e.preventDefault();
  const username = document.getElementById("welcome-username").value.trim();
  const errorEl = document.getElementById("welcome-error");
  const btn = document.getElementById("welcome-submit");
  errorEl.classList.add("hidden");
  btn.disabled = true;

  try {
    const current = getCurrentUser();
    if (username && username !== current.username) {
      const result = await updateProfile({ displayName: current.displayName, username });
      if (!result.ok) {
        errorEl.textContent = result.error;
        errorEl.classList.remove("hidden");
        return;
      }
    }
    finishWelcome();
  } finally {
    btn.disabled = false;
  }
}

function finishWelcome() {
  const params = new URLSearchParams(window.location.search);
  const redirect = params.get("redirect");
  window.location.href = redirect ? decodeURIComponent(redirect) : "index.html";
}

document.addEventListener("DOMContentLoaded", initWelcomePage);
