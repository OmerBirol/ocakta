if ("serviceWorker" in navigator && window.location.protocol !== "file:" && window.location.port === "5000") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (window.__ocaktaSwReloaded) return;
      window.__ocaktaSwReloaded = true;
      window.location.reload();
    });
  });
}
