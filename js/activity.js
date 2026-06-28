function activityMessage(item) {
  const name = item.actor?.displayName || "Birisi";
  switch (item.type) {
    case "recipe":
      return `<strong>${name}</strong> yeni tarif paylaştı: <em>${item.recipe?.title || ""}</em>`;
    case "like":
      return `<strong>${name}</strong> tarifini beğendi: <em>${item.recipe?.title || ""}</em>`;
    case "made_it":
      return `<strong>${name}</strong> ben de yaptım paylaştı${item.body ? `: “${escapeActivityHtml(item.body)}”` : ""}`;
    case "follow":
      return `<strong>${name}</strong> seni takip etmeye başladı`;
    default:
      return `<strong>${name}</strong> bir hareket yaptı`;
  }
}

function activityIcon(type) {
  const icons = { recipe: "🍳", like: "❤️", comment: "💬", made_it: "📸", follow: "👋" };
  return icons[type] || "🔔";
}

function escapeActivityHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

function formatActivityDate(iso) {
  const d = new Date(iso);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return "Az önce";
  if (diff < 3600000) return `${Math.floor(diff / 60000)} dk önce`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} sa önce`;
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

function renderActivityItem(item) {
  const recipeLink = item.recipe?.id ? `recipe.html?id=${item.recipe.id}` : "";
  const profileLink = item.actor?.id ? `profile.html?id=${item.actor.id}` : "#";
  const thumb = item.image || item.recipe?.image;

  return `
    <article class="activity-item">
      <a href="${profileLink}" class="activity-item__avatar" style="background:${item.actor?.bannerColor || "#c45c26"}">
        ${item.actor?.avatarEmoji || "🍳"}
      </a>
      <div class="activity-item__body">
        <p class="activity-item__text">${activityMessage(item)}</p>
        <time class="activity-item__time">${formatActivityDate(item.at)}</time>
        ${recipeLink ? `<a href="${recipeLink}" class="activity-item__link">Tarife git →</a>` : ""}
      </div>
      ${thumb ? `<a href="${recipeLink || "#"}" class="activity-item__thumb"><img src="${thumb}" alt="" loading="lazy" /></a>` : ""}
    </article>
  `;
}

async function initActivityPage() {
  if (!requireAuth("activity.html")) return;

  const feed = document.getElementById("activity-feed");
  const result = await fetchMyActivityFromApi().catch(() => ({ offline: true, items: [] }));

  if (result.offline) {
    feed.innerHTML = `<p class="error-msg">Aktivite yüklenemedi. API çalışıyor mu?</p>`;
    return;
  }

  if (!result.items.length) {
    feed.innerHTML = `
      <div class="empty-state">
        <span class="empty-state__icon">🔔</span>
        <h3>Henüz aktivite yok</h3>
        <p>Şefleri takip et, tarif paylaş — hareketler burada görünecek.</p>
        <a href="explore.html" class="btn btn--primary">Keşfet</a>
      </div>
    `;
    return;
  }

  feed.innerHTML = result.items.map(renderActivityItem).join("");
}

document.addEventListener("DOMContentLoaded", initActivityPage);
