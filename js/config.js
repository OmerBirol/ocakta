/** Uygulama modu — canlıda yalnızca API, seed yalnızca offline yedek */

function isLiveApp() {
  return location.protocol === "http:" || location.protocol === "https:";
}

function useSeedFallback() {
  if (!isLiveApp()) return true;
  return Boolean(window.__ocaktaApiOffline);
}

function markApiOffline() {
  window.__ocaktaApiOffline = true;
}

function markApiOnline() {
  window.__ocaktaApiOffline = false;
}
