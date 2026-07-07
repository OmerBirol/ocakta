const DEFAULT_SETTINGS = {
  notificationsEnabled: true,
  saveRecentSearches: true,
};

let settingsPhoneCodeSent = false;

function formatSettingsPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("90")) {
    return `0${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }
  return phone || "";
}

function renderAccountSection(user) {
  const verified = isAccountVerified(user);
  const showEmail = hasRealEmail(user);
  const emailDone = Boolean(user.emailVerified);
  const phoneDone = Boolean(user.phoneVerified);

  let rows = "";

  if (showEmail) {
    rows += emailDone
      ? `<div class="settings-verify-row settings-verify-row--done">
          <span class="settings-verify-row__label">E-posta</span>
          <span class="settings-verify-row__status">Doğrulandı</span>
        </div>`
      : `<div class="settings-verify-row">
          <div class="settings-verify-row__text">
            <span class="settings-verify-row__label">E-posta</span>
            <span class="settings-verify-row__hint">${escapeSettingsHtml(user.email)}</span>
          </div>
          <div class="settings-verify-row__actions">
            <button type="button" class="btn btn--ghost btn--sm" id="settings-resend-email">Kod gönder</button>
            <a href="verify.html?redirect=${encodeURIComponent("settings.html")}" class="btn btn--primary btn--sm">Doğrula</a>
          </div>
        </div>`;
  }

  if (!phoneDone) {
    const phoneValue = user.phone ? formatSettingsPhone(user.phone) : "";
    rows += `<div class="settings-verify-row settings-verify-row--phone" id="settings-phone-block">
      <div class="settings-verify-row__text">
        <span class="settings-verify-row__label">Telefon</span>
        <span class="settings-verify-row__hint">İsteğe bağlı</span>
      </div>
      <div class="settings-phone-form">
        <div class="settings-phone-form__row">
          <input type="tel" id="settings-phone-input" class="settings-phone-form__input" placeholder="05xx xxx xx xx" value="${escapeSettingsHtml(phoneValue)}" inputmode="tel" autocomplete="tel" />
          <button type="button" class="btn btn--ghost btn--sm" id="settings-phone-send">Kod gönder</button>
        </div>
        <div class="settings-phone-form__code ${settingsPhoneCodeSent ? "" : "hidden"}" id="settings-phone-code-wrap">
          <input type="text" id="settings-phone-code" class="settings-phone-form__input" placeholder="6 haneli kod" maxlength="6" inputmode="numeric" autocomplete="one-time-code" />
          <button type="button" class="btn btn--primary btn--sm" id="settings-phone-confirm">Doğrula</button>
        </div>
        <p class="settings-phone-form__dev hidden" id="settings-phone-dev"></p>
      </div>
    </div>`;
  } else {
    rows += `<div class="settings-verify-row settings-verify-row--done">
      <span class="settings-verify-row__label">Telefon</span>
      <span class="settings-verify-row__status">Doğrulandı</span>
    </div>`;
  }

  if (user.hasGoogleAuth) {
    rows += `<div class="settings-verify-row settings-verify-row--done">
      <span class="settings-verify-row__label">Google</span>
      <span class="settings-verify-row__status">Bağlı</span>
    </div>`;
  } else if (user.canLinkGoogle) {
    rows += `<button type="button" class="settings-action" id="settings-link-google-btn">
      <span class="settings-action__label">Google hesabını bağla</span>
      <span class="settings-action__meta">Tek tıkla giriş</span>
    </button>`;
  }

  return `
    <section class="settings-section">
      <h2 class="settings-section__title">Hesap doğrulama</h2>
      <div class="settings-card settings-card--list">
        <div class="settings-verify-head">
          <span class="settings-verify-badge ${verified ? "settings-verify-badge--ok" : ""}">
            ${verified ? "Onaylı hesap" : "Henüz doğrulanmadı"}
          </span>
          ${!verified ? `<p class="settings-verify-head__hint">Onaylı hesap ve tarif paylaşımı için telefon doğrulaması gerekir.</p>` : ""}
        </div>
        ${rows}
      </div>
    </section>
  `;
}

async function initSettingsPage() {
  if (!requireAuth("settings.html")) return;
  await ensureStoreLoaded();

  await refreshVerificationStatus().catch(() => null);
  let user = getCurrentUser();
  const profileResult = await fetchUserProfileFromApi(user.id).catch(() => ({ offline: true }));
  if (!profileResult.offline && profileResult.user) {
    user = { ...user, ...profileResult.user };
    cacheUserLocally(user);
  }

  const root = document.getElementById("settings-root");
  const backLink = document.getElementById("settings-back-link");
  if (backLink && user?.id) {
    backLink.href = `profile.html?id=${user.id}`;
  }

  const settingsResult = await fetchUserSettingsFromApi().catch(() => ({ offline: true }));
  const prefs = settingsResult.offline
    ? { ...DEFAULT_SETTINGS }
    : { ...DEFAULT_SETTINGS, ...(settingsResult.settings || {}) };

  root.innerHTML = `
    ${renderAccountSection(user)}

    <section class="settings-section">
      <h2 class="settings-section__title">Tercihler</h2>
      <div class="settings-card">
        <label class="settings-item">
          <span class="settings-item__text">
            <span class="settings-item__label">Bildirimler</span>
            <span class="settings-item__hint">Yeni beğeni, yorum ve takip bildirimleri</span>
          </span>
          <input type="checkbox" class="settings-switch" id="pref-notifications" ${prefs.notificationsEnabled ? "checked" : ""} />
        </label>
        <label class="settings-item">
          <span class="settings-item__text">
            <span class="settings-item__label">Arama geçmişi</span>
            <span class="settings-item__hint">Son aramalarını kaydet ve göster</span>
          </span>
          <input type="checkbox" class="settings-switch" id="pref-save-recents" ${prefs.saveRecentSearches ? "checked" : ""} />
        </label>
      </div>
    </section>

    <section class="settings-section">
      <h2 class="settings-section__title">Veri</h2>
      <div class="settings-card settings-card--list">
        <button type="button" class="settings-action" id="clear-recents-btn">
          <span class="settings-action__label">Arama geçmişini temizle</span>
          <span class="settings-action__meta">Keşfet aramaları</span>
        </button>
      </div>
    </section>

    <section class="settings-section">
      <h2 class="settings-section__title">Yasal</h2>
      <div class="settings-card settings-card--list">
        <a href="kvkk.html" class="settings-action settings-action--link">
          <span class="settings-action__label">KVKK aydınlatma metni</span>
        </a>
      </div>
    </section>

    <section class="settings-section settings-section--danger">
      <h2 class="settings-section__title">Hesap</h2>
      <div class="settings-card settings-card--list">
        <button type="button" class="settings-action" id="settings-logout">
          <span class="settings-action__label">Çıkış yap</span>
        </button>
        <button type="button" class="settings-action settings-action--danger" id="delete-account-btn">
          <span class="settings-action__label">Hesabı kapat</span>
          <span class="settings-action__meta">Kalıcı silme, geri alınamaz</span>
        </button>
      </div>
    </section>

    <p class="settings-version">Ocakta</p>
  `;

  bindSettingsEvents(user);
}

function bindSettingsEvents(user) {
  async function savePref(patch) {
    const result = await updateUserSettingsInApi(patch).catch(() => ({ offline: true }));
    if (result.offline) {
      showToast("Ayarlar kaydedilemedi.", "error");
      return false;
    }
    if (patch.notificationsEnabled === false && typeof window.stopNotificationStream === "function") {
      window.stopNotificationStream();
    }
    if (patch.notificationsEnabled === true && typeof window.startNotificationStream === "function") {
      window.startNotificationStream();
    }
    return true;
  }

  document.getElementById("pref-notifications")?.addEventListener("change", (e) => {
    savePref({ notificationsEnabled: e.target.checked });
  });

  document.getElementById("pref-save-recents")?.addEventListener("change", (e) => {
    savePref({ saveRecentSearches: e.target.checked });
  });

  document.getElementById("clear-recents-btn")?.addEventListener("click", async () => {
    if (!confirm("Tüm arama geçmişi silinsin mi?")) return;
    await Promise.all([clearRecentSearchesInApi("recipes"), clearRecentSearchesInApi("users")]);
    showToast("Arama geçmişi temizlendi.", "success");
  });

  document.getElementById("settings-logout")?.addEventListener("click", () => {
    logout();
    window.location.href = "index.html";
  });

  document.getElementById("delete-account-btn")?.addEventListener("click", openDeleteAccountModal);

  document.getElementById("settings-resend-email")?.addEventListener("click", async () => {
    const btn = document.getElementById("settings-resend-email");
    btn.disabled = true;
    try {
      const result = await resendVerificationCode();
      showToast("Doğrulama kodu gönderildi.", "success");
      if (result.devCode) {
        showToast(`Geliştirme kodu: ${result.devCode}`, "info");
      }
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("settings-phone-send")?.addEventListener("click", () => handleSettingsPhoneSend(user.id));
  document.getElementById("settings-phone-confirm")?.addEventListener("click", handleSettingsPhoneConfirm);

  document.getElementById("settings-link-google-btn")?.addEventListener("click", async () => {
    const result = await promptGoogleLink((linkedUser) => {
      cacheUserLocally(linkedUser);
      showToast("Google hesabın bağlandı.", "success");
      initSettingsPage();
    });
    if (result && !result.ok && result.error) showToast(result.error, "error");
  });
}

async function handleSettingsPhoneSend(userId) {
  const input = document.getElementById("settings-phone-input");
  const btn = document.getElementById("settings-phone-send");
  const phone = input?.value.trim();
  if (!phone) {
    showToast("Telefon numarası gir.", "error");
    return;
  }
  btn.disabled = true;
  const result = await requestPhoneVerification(phone);
  btn.disabled = false;
  if (!result.ok) {
    showToast(result.error, "error");
    return;
  }
  settingsPhoneCodeSent = true;
  document.getElementById("settings-phone-code-wrap")?.classList.remove("hidden");
  if (result.devCode) {
    const devEl = document.getElementById("settings-phone-dev");
    if (devEl) {
      devEl.textContent = `Geliştirme modu — kod: ${result.devCode}`;
      devEl.classList.remove("hidden");
    }
  }
  showToast("Doğrulama kodu gönderildi.", "success");
}

async function handleSettingsPhoneConfirm() {
  const code = document.getElementById("settings-phone-code")?.value.trim();
  const btn = document.getElementById("settings-phone-confirm");
  if (!code) {
    showToast("Doğrulama kodunu gir.", "error");
    return;
  }
  btn.disabled = true;
  const result = await verifyAccountCode(code);
  btn.disabled = false;
  if (!result.ok) {
    showToast(result.error, "error");
    return;
  }
  settingsPhoneCodeSent = false;
  showToast("Telefon doğrulandı.", "success");
  await initSettingsPage();
}

function openDeleteAccountModal() {
  const user = getCurrentUser();
  const hasGoogle = Boolean(user?.hasGoogleAuth);

  openModal({
    title: "Hesabı kapat",
    bodyHtml: `
      <p class="modal-warning">Bu işlem geri alınamaz. Tüm tariflerin, beğenilerin ve takip verilerin silinir.</p>
      <div class="form-field">
        <label for="delete-account-password">Şifreni doğrula</label>
        <input id="delete-account-password" type="password" autocomplete="current-password" placeholder="${hasGoogle ? "İsteğe bağlı" : ""}" ${hasGoogle ? "" : "required"} />
      </div>
      ${
        hasGoogle
          ? `<p class="auth-kvkk-hint">Google ile giriş yaptıysan şifre veya Google ile doğrulayabilirsin.</p>
             <div id="delete-google-btn-wrap"></div>`
          : ""
      }
    `,
    submitLabel: "Hesabı kalıcı olarak sil",
    submitClass: "btn--danger",
    onSubmit: async (overlay) => {
      const password = overlay.querySelector("#delete-account-password")?.value;
      if (!password && !hasGoogle) {
        showToast("Şifreni gir.", "error");
        return false;
      }
      if (!password && hasGoogle) {
        showToast("Şifreni gir veya Google ile doğrula.", "error");
        return false;
      }
      const result = await deleteAccount({ password: password || undefined });
      if (!result.ok) {
        showToast(result.error, "error");
        return false;
      }
      showToast("Hesabın kapatıldı.", "success");
      window.location.href = "index.html";
      return true;
    },
  });

  if (hasGoogle) {
    const wrap = document.getElementById("delete-google-btn-wrap");
    if (wrap) {
      wrap.innerHTML = `<button type="button" class="btn btn--ghost" id="delete-with-google-btn">Google ile doğrula ve sil</button>`;
      document.getElementById("delete-with-google-btn")?.addEventListener("click", async () => {
        await promptGoogleDeleteConfirm();
      });
    }
  }
}

function escapeSettingsHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", initSettingsPage);
