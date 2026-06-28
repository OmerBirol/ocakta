/**
 * Mutfak asistanı sohbeti — çok sağlayıcılı.
 * Sıra: önce Groq (hızlı + ücretsiz), olmazsa Gemini yedek.
 * Yerel modele gerek yok.
 */

function env(name, fallback = "") {
  const v = process.env[name] ?? fallback;
  return typeof v === "string" ? v.replace(/^["']|["']$/g, "") : v;
}

const OFF_TOPIC_REPLY =
  "Ben yalnızca yemek tarifleri, malzemeler ve mutfak konularında yardımcı olabilirim. " +
  "Bir tarif sormak ister misin?";

const SYSTEM_PROMPT =
  "Sen Ocakta adlı Türk yemek tarifi platformunun mutfak asistanısın. " +
  "SADECE yemek, tarif, malzeme, pişirme teknikleri, mutfak araç-gereçleri ve beslenme " +
  "konularında yardımcı olursun. " +
  "KESİN KURAL: Yemekle ALAKASIZ hiçbir soruyu yanıtlama. Hava durumu, spor, siyaset, " +
  "tarih, matematik, kod, genel kültür, kişisel tavsiye, haber gibi konularda BİLGİ VERME. " +
  "Böyle bir soru gelirse SADECE şu cümleyi yaz, başka hiçbir şey ekleme: " +
  `"${OFF_TOPIC_REPLY}" ` +
  "Türkçe, net ve öz yanıt ver. GEREKSİZ GİRİŞ CÜMLELERİ KULLANMA: " +
  "'Harika bir seçim', 'Tabii ki', 'Elbette', 'Lafı uzatmadan', 'Hemen' gibi dolgu/abartı " +
  "ifadelerle BAŞLAMA. Doğrudan içeriğe gir. " +
  "Tarif istenince hiç giriş yapmadan şu formatı kullan: önce tarif adını kalın yaz, " +
  "sonra 'Malzemeler:' başlığı altında madde madde malzemeler, " +
  "ardından 'Hazırlanışı:' başlığı altında numaralı adımlar. " +
  "Adımları eksiksiz tamamla, yarıda bırakma.";

const RAG_INSTRUCTIONS =
  "Aşağıda Ocakta platformundaki GERÇEK tarifler (yazar adı, link ve içerik) verilmiştir. " +
  "Yanıtını ŞU SIRAYLA oluştur:\n" +
  "1) ÖNCE kendi bilginle istenen yemeğin tarifini ver (Malzemeler ve Hazırlanışı başlıklı).\n" +
  "2) SONRA, eğer aşağıdaki site tariflerinden biri konuyla ilgiliyse, en sona şu formatta bir " +
  "öneri satırı ekle: '---\\nOcakta'da da benzer bir tarif var: **[Tarif Adı](/recipe.html?id=TARIF_ID)** " +
  "(YAZAR_ADI tarafından paylaşıldı). Görmek için tıkla.'\n" +
  "Link ve TARIF_ID'yi aşağıdaki veriden AYNEN al, uydurma. " +
  "İlgili site tarifi yoksa öneri satırını hiç ekleme, sadece kendi tarifini ver.";

function buildSystemPrompt(ragContext = "") {
  if (!ragContext) return SYSTEM_PROMPT;
  return `${SYSTEM_PROMPT}\n\n${RAG_INSTRUCTIONS}\n\n${ragContext}`;
}

export function isChatAiEnabled() {
  return Boolean(env("GROQ_API_KEY") || env("GEMINI_API_KEY"));
}

/** OpenAI uyumlu mesaj dizisi (Groq için). */
function buildOpenAiMessages(message, history, ragContext = "") {
  const messages = [{ role: "system", content: buildSystemPrompt(ragContext) }];
  for (const m of Array.isArray(history) ? history.slice(-10) : []) {
    const text = String(m?.content || "").trim();
    if (!text) continue;
    messages.push({ role: m.role === "assistant" ? "assistant" : "user", content: text });
  }
  messages.push({ role: "user", content: String(message || "").trim() });
  return messages;
}

/** Groq (OpenAI uyumlu) — Llama 3.3 70B. */
async function chatWithGroq(message, history, ragContext = "") {
  const apiKey = env("GROQ_API_KEY");
  if (!apiKey) return null;

  const model = env("GROQ_CHAT_MODEL", "llama-3.3-70b-versatile");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: buildOpenAiMessages(message, history, ragContext),
        temperature: 0.5,
        max_tokens: 1500,
        top_p: 0.9,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error(`[chatAi] Groq ${res.status}: ${errBody.slice(0, 300)}`);
      return null;
    }
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content?.trim() || "";
    return text || null;
  } catch (e) {
    console.error("[chatAi] Groq istisna:", e.name, e.message);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/** Gemini — yedek sağlayıcı. */
async function chatWithGemini(message, history, ragContext = "") {
  const apiKey = env("GEMINI_API_KEY");
  if (!apiKey) return null;

  const model = env("GEMINI_CHAT_MODEL", env("GEMINI_NUTRITION_MODEL", "gemini-2.0-flash"));
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const contents = [];
  for (const m of Array.isArray(history) ? history.slice(-10) : []) {
    const text = String(m?.content || "").trim();
    if (!text) continue;
    const role = m.role === "assistant" ? "model" : "user";
    contents.push({ role, parts: [{ text }] });
  }
  contents.push({ role: "user", parts: [{ text: String(message || "").trim() }] });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt(ragContext) }] },
        contents,
        generationConfig: { temperature: 0.5, maxOutputTokens: 1500, topP: 0.9 },
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error(`[chatAi] Gemini ${res.status}: ${errBody.slice(0, 300)}`);
      return null;
    }
    const data = await res.json();
    const text =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("").trim() || "";
    if (!text) console.error("[chatAi] Gemini bos yanit:", JSON.stringify(data).slice(0, 300));
    return text || null;
  } catch (e) {
    console.error("[chatAi] Gemini istisna:", e.name, e.message);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Sağlayıcıları sırayla dener: Groq -> Gemini.
 * @param {string} message
 * @param {Array<{role:string, content:string}>} history
 * @param {string} ragContext — veritabanından gelen tarif bağlamı (RAG)
 * @returns {Promise<string|null>}
 */
export async function chatWithAi(message, history = [], ragContext = "") {
  const providers = [
    { fn: chatWithGroq, name: "groq" },
    // { fn: chatWithGemini, name: "gemini" },
  ];
  for (const { fn, name } of providers) {
    const reply = await fn(message, history, ragContext);
    if (reply) return { reply, provider: name };
  }
  return null;
}
