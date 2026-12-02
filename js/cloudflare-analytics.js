(function () {
  "use strict";

  const siteTokens = new Map([
    ["avemujica.wiki", "537133c449a6418184bc533f78177124"],
    ["nonrico.com", "05a46e62460349b9a17bd8705c0e81a0"],
  ]);

  const hostname = location.hostname.replace(/^www\./, "");
  const token = siteTokens.get(hostname);

  if (token && !document.querySelector("script[data-cf-beacon]")) {
    const beacon = document.createElement("script");
    beacon.type = "module";
    beacon.src = "https://static.cloudflareinsights.com/beacon.min.js";
    beacon.dataset.cfBeacon = JSON.stringify({ token });
    document.head.appendChild(beacon);
  }
})();
