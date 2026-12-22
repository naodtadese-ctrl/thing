const CACHE = "thing-v12";
const SHELL = ["./", "index.html", "style.css", "app.js", "config.js", "map.js", "growth.js", "progress.js", "track.js", "plan.js", "growth-poses.js", "growth-fig.js", "growth-data.js", "icon.svg", "manifest.webmanifest",
  "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css", "vendor/maplibre/maplibre-gl.js", "vendor/maplibre/maplibre-gl.css", "vendor/maplibre/leaflet-maplibre-gl.js", "vendor/phosphor/style.css", "vendor/phosphor/Phosphor-Light.woff2",
  "vendor/fonts/plus-jakarta-sans-latin-wght-normal.woff2", "vendor/fonts/jetbrains-mono-latin-500-normal.woff2"];
// Immer am HTTP-Cache vorbei beim Server nachfragen (kostet nur eine kurze Rueckfrage, wenn sich nichts geaendert hat).
// GitHub Pages erlaubt dem Browser sonst, alte Dateien 10 Minuten zu behalten: Eine neue Version kaeme verspaetet oder gemischt an.
const fresh = r => { try { return new Request(r, { cache: "no-cache" }); } catch (e) { return r; } };
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(fresh))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
// Erst Netz, dann Cache (offline). Nur brauchbare Antworten kommen in den Cache.
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(fresh(e.request)).catch(() => fetch(e.request)).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)).catch(() => { }); } return r; }).catch(() => caches.match(e.request)));
});
