const CACHE = "thing-v7";
const SHELL = ["./", "index.html", "style.css", "app.js", "config.js", "growth.js", "progress.js", "track.js", "growth-poses.js", "growth-fig.js", "growth-data.js", "icon.svg"];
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
