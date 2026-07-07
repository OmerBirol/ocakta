/* Ocakta tarif chatbotu — yüzen sohbet balonu (widget) */
(function () {
  const CHAT_API = (typeof API_BASE !== "undefined" ? API_BASE : "/api") + "/chat";
  const STORAGE_KEY = "ocakta-chat-history";
  const MAX_HISTORY = 20;

  let history = loadHistory();
  let busy = false;
  let mounted = false;

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(-MAX_HISTORY) : [];
    } catch {
      return [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-MAX_HISTORY)));
    } catch {
      /* yoksay */
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // Basit metin formatlama: satır sonları + **kalın**
  function formatReply(text) {
    let html = escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      // Markdown link: [Ad](/recipe.html?id=...)
      .replace(/\[([^\]]+)\]\((\/recipe\.html\?id=[^)\s]+)\)/g, '<a href="$2" class="chatbot__link">$1</a>');
    // Çıplak kalan link (anchor içindekiler hariç) tıklanabilir yap
    html = html.replace(
      /(?<!href=")\(?(\/recipe\.html\?id=[^\s)<"]+)\)?/g,
      '<a href="$1" class="chatbot__link">Tarifi gör</a>'
    );
    return html.replace(/\n/g, "<br>");
  }

  function build() {
    if (mounted) return;
    mounted = true;

    const root = document.createElement("div");
    root.className = "chatbot";
    root.innerHTML = `
      <button type="button" class="chatbot__toggle" id="chatbot-toggle" aria-label="Mutfak asistanı" title="Mutfak asistanı" aria-expanded="false">
        <span class="chatbot__toggle-icon">AI</span>
      </button>
      <section class="chatbot__panel" id="chatbot-panel" hidden aria-hidden="true">
        <header class="chatbot__head">
          <div class="chatbot__head-title">
            <span class="chatbot__avatar">AI</span>
            <div>
              <strong>Mutfak Asistanı</strong>
              <span class="chatbot__status">Tarif & mutfak yardımcın</span>
            </div>
          </div>
          <div class="chatbot__head-actions">
            <button type="button" class="chatbot__icon-btn" id="chatbot-clear" title="Sohbeti temizle" aria-label="Sohbeti temizle">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
            </button>
            <button type="button" class="chatbot__icon-btn" id="chatbot-close" title="Kapat" aria-label="Kapat">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
            </button>
          </div>
        </header>
        <div class="chatbot__messages" id="chatbot-messages"></div>
        <form class="chatbot__form" id="chatbot-form">
          <textarea id="chatbot-input" class="chatbot__input" rows="1" maxlength="2000"
            placeholder="Bir tarif sor, malzeme alternatifi iste..."></textarea>
          <button type="submit" class="chatbot__send" id="chatbot-send" aria-label="Gönder">→</button>
        </form>
      </section>
    `;
    document.body.appendChild(root);

    document.getElementById("chatbot-toggle").addEventListener("click", togglePanel);
    document.getElementById("chatbot-close").addEventListener("click", () => setOpen(false));
    document.getElementById("chatbot-clear").addEventListener("click", clearChat);
    document.getElementById("chatbot-form").addEventListener("submit", onSubmit);

    const input = document.getElementById("chatbot-input");
    input.addEventListener("input", autoGrow);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        onSubmit(e);
      }
    });

    renderMessages();
  }

  function autoGrow() {
    const input = document.getElementById("chatbot-input");
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
  }

  function togglePanel() {
    const panel = document.getElementById("chatbot-panel");
    setOpen(!panel.classList.contains("is-open"));
  }

  function setOpen(open) {
    const panel = document.getElementById("chatbot-panel");
    const toggle = document.getElementById("chatbot-toggle");
    const icon = toggle?.querySelector(".chatbot__toggle-icon");
    if (!panel || !toggle) return;

    if (open) {
      panel.removeAttribute("hidden");
      panel.classList.add("is-open");
      panel.setAttribute("aria-hidden", "false");
      toggle.classList.add("chatbot__toggle--open");
      toggle.setAttribute("aria-expanded", "true");
      toggle.setAttribute("aria-label", "Asistanı kapat");
      toggle.setAttribute("title", "Kapat");
      if (icon) icon.textContent = "✕";
      setTimeout(() => document.getElementById("chatbot-input")?.focus(), 50);
      scrollToBottom();
    } else {
      panel.classList.remove("is-open");
      panel.setAttribute("hidden", "");
      panel.setAttribute("aria-hidden", "true");
      toggle.classList.remove("chatbot__toggle--open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Mutfak asistanı");
      toggle.setAttribute("title", "Mutfak asistanı");
      if (icon) icon.textContent = "AI";
    }
  }

  function clearChat() {
    history = [];
    saveHistory();
    renderMessages();
  }

  function renderMessages() {
    const box = document.getElementById("chatbot-messages");
    if (!box) return;
    if (!history.length) {
      box.innerHTML = `
        <div class="chatbot__welcome">
          <p>Merhaba! Ben Ocakta'nın mutfak asistanıyım. Tarif önerisi, malzeme alternatifi
          veya pişirme ipucu sorabilirsin.</p>
          <div class="chatbot__suggestions">
            <button type="button" class="chatbot__chip" data-q="Elimde tavuk ve patates var, ne yapabilirim?">Tavuk + patates?</button>
            <button type="button" class="chatbot__chip" data-q="Kolay bir tatlı tarifi ver">Kolay tatlı</button>
            <button type="button" class="chatbot__chip" data-q="Sosis yerine ne kullanabilirim?">Malzeme alternatifi</button>
          </div>
        </div>`;
      box.querySelectorAll(".chatbot__chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          const input = document.getElementById("chatbot-input");
          input.value = chip.dataset.q;
          autoGrow();
          input.focus();
        });
      });
      return;
    }
    box.innerHTML = history
      .map((m) => {
        const cls = m.role === "user" ? "chatbot__msg--user" : "chatbot__msg--bot";
        const body = m.role === "user" ? escapeHtml(m.content) : formatReply(m.content);
        return `<div class="chatbot__msg ${cls}">${body}</div>`;
      })
      .join("");
    scrollToBottom();
  }

  function showTyping() {
    const box = document.getElementById("chatbot-messages");
    const el = document.createElement("div");
    el.className = "chatbot__msg chatbot__msg--bot chatbot__typing";
    el.id = "chatbot-typing";
    el.innerHTML = "<span></span><span></span><span></span><p class=\"chatbot__typing-hint\">Yanıt hazırlanıyor… CPU'da 30–90 sn sürebilir.</p>";
    box.appendChild(el);
    scrollToBottom();
  }

  function hideTyping() {
    document.getElementById("chatbot-typing")?.remove();
  }

  function scrollToBottom() {
    const box = document.getElementById("chatbot-messages");
    if (box) box.scrollTop = box.scrollHeight;
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const input = document.getElementById("chatbot-input");
    const text = input.value.trim();
    if (!text) return;

    history.push({ role: "user", content: text });
    input.value = "";
    autoGrow();
    renderMessages();
    saveHistory();

    busy = true;
    setBusy(true);
    showTyping();

    try {
      const headers = { "Content-Type": "application/json" };
      const token = localStorage.getItem("ocakta_token");
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(CHAT_API, {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: text,
          history: history.slice(0, -1).slice(-10),
        }),
      });
      hideTyping();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || data.detail || "Bir hata oluştu. Lütfen tekrar dene.";
        if (res.status === 503) {
          pushBot(`${msg}\n\n(Chatbot servisi çalışmıyor olabilir. chatbot klasöründe: python server.py)`);
        } else if (res.status === 504) {
          pushBot(`${msg}\n\n(Model hâlâ yükleniyor olabilir. Terminalde "model hazir" yazana kadar bekle, sonra tekrar dene.)`);
        } else {
          pushBot(msg);
        }
      } else {
        pushBot(data.reply || "Yanıt alınamadı.");
      }
    } catch {
      hideTyping();
      pushBot("Asistana ulaşılamadı. Bağlantını kontrol et.");
    } finally {
      busy = false;
      setBusy(false);
    }
  }

  function pushBot(text) {
    history.push({ role: "assistant", content: text });
    renderMessages();
    saveHistory();
  }

  function setBusy(state) {
    const send = document.getElementById("chatbot-send");
    const input = document.getElementById("chatbot-input");
    if (send) send.disabled = state;
    if (input) input.disabled = state;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }
})();
