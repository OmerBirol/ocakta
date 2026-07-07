(function initOcaktaSeo() {
  const SITE_NAME = "Ocakta";
  const DEFAULT_DESC =
    "Evde yemek yapanların tarif paylaşım platformu. Tarif keşfet, paylaş, takip et.";
  const DEFAULT_OG_IMAGE =
    "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=1200&h=630&fit=crop&q=80";

  const PAGE_SEO = {
    home: {
      title: "Ocakta — Bugün ne pişirsem?",
      description: "Binlerce ev yemeği tarifi, malzeme araması ve şef topluluğu.",
    },
    explore: {
      title: "Keşfet — Ocakta",
      description: "Kategorilere göre tarif keşfet, filtrele ve ara.",
    },
    recipe: {
      title: "Tarif — Ocakta",
      description: DEFAULT_DESC,
    },
    profile: {
      title: "Profil — Ocakta",
      description: "Şef profili, tarifler ve takipçiler.",
    },
    collection: {
      title: "Tarif Defterim — Ocakta",
      description: "Beğendiğin, pişirdiğin ve kendi tariflerin.",
    },
    add: {
      title: "Tarif Paylaş — Ocakta",
      description: "Yeni tarifini toplulukla paylaş.",
    },
    activity: {
      title: "Aktivite — Ocakta",
      description: "Takip ettiğin şeflerden son hareketler.",
    },
    notifications: {
      title: "Bildirimler — Ocakta",
      description: "Beğeni, takip ve etkileşim bildirimleri.",
    },
    shopping: {
      title: "Alışveriş Listesi — Ocakta",
      description: "Tariflerden malzemeleri listene ekle.",
    },
    login: {
      title: "Giriş — Ocakta",
      description: "Ocakta hesabına giriş yap.",
    },
    register: {
      title: "Kayıt Ol — Ocakta",
      description: "Ücretsiz Ocakta hesabı oluştur.",
    },
    "forgot-password": {
      title: "Şifremi Unuttum — Ocakta",
      description: "E-posta ile şifre sıfırlama bağlantısı al.",
    },
    "reset-password": {
      title: "Yeni Şifre — Ocakta",
      description: "Ocakta hesabın için yeni şifre belirle.",
    },
  };

  window.isOcaktaDevHost = function isOcaktaDevHost() {
    const host = location.hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  };

  function ensureLink(rel, href, extra = {}) {
    if (document.querySelector(`link[rel="${rel}"]`)) return;
    const link = document.createElement("link");
    link.rel = rel;
    link.href = href;
    Object.entries(extra).forEach(([k, v]) => link.setAttribute(k, v));
    document.head.appendChild(link);
  }

  function ensureMeta(key, content, attr = "name") {
    if (!content) return;
    let el = document.querySelector(`meta[${attr}="${key}"]`);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    if (!el.getAttribute("content")) el.setAttribute("content", content);
  }

  function applyPageSeo() {
    const page = document.body?.dataset?.page || "";
    const auth = document.body?.dataset?.auth;
    const seoKey = auth || page;
    const seo = PAGE_SEO[seoKey] || {};
    const title = document.title || seo.title || SITE_NAME;
    const description =
      document.querySelector('meta[name="description"]')?.getAttribute("content") ||
      seo.description ||
      DEFAULT_DESC;
    const pageUrl = location.href.split("#")[0];
    const ogImage = DEFAULT_OG_IMAGE;

    ensureMeta("description", description);
    ensureMeta("og:site_name", SITE_NAME, "property");
    ensureMeta("og:title", title, "property");
    ensureMeta("og:description", description, "property");
    ensureMeta("og:type", page === "recipe" ? "article" : "website", "property");
    ensureMeta("og:url", pageUrl, "property");
    ensureMeta("og:image", ogImage, "property");
    ensureMeta("og:locale", "tr_TR", "property");
    ensureMeta("twitter:card", "summary_large_image");
    ensureMeta("twitter:title", title);
    ensureMeta("twitter:description", description);
    ensureMeta("twitter:image", ogImage);

    ensureLink("canonical", pageUrl);
  }

  function injectBrandAssets() {
    ensureLink("icon", "/images/brand/ocakta-icon.svg", { type: "image/svg+xml" });
    ensureLink("apple-touch-icon", "/images/brand/ocakta-icon.svg");
  }

  function hideDevOnlyContent() {
    if (window.isOcaktaDevHost()) return;
    document.querySelectorAll(".dev-only").forEach((el) => el.remove());
  }

  injectBrandAssets();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      applyPageSeo();
      hideDevOnlyContent();
    });
  } else {
    applyPageSeo();
    hideDevOnlyContent();
  }
})();
