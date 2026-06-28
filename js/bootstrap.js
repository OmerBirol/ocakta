(function () {
  if (location.protocol === "file:") return;
  const legacyPorts = new Set(["3000", "8080", "5500"]);
  if (legacyPorts.has(location.port)) {
    location.replace(
      `${location.protocol}//${location.hostname}:5000${location.pathname}${location.search}${location.hash}`
    );
  }
})();
