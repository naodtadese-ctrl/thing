const CFG = window.CONFIG || {};
const $app = document.getElementById("app");
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- kleine Helfer ----------
// Karten (class "card") werden automatisch als Doppelrand gebaut: Schale > Kern (.in)
function h(tag, attrs, ...kids) {
  attrs = attrs || {};
  const cls = attrs.class || "";
  const isCard = tag === "div" && /\bcard\b/.test(cls);
  const e = document.createElement(tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (k === "class") e.className = v + (isCard || tag === "h2" ? " reveal" : "");
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
  }
  if ((isCard && !attrs.class) || (tag === "h2" && !attrs.class)) e.className = "reveal";
  let target = e;
  if (isCard) { target = document.createElement("div"); target.className = "in"; e.append(target); }
  for (const c of kids.flat()) if (c != null && c !== false) target.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
const icon = n => h("i", { class: "ph-light ph-" + n });
// Primaerer Button mit Icon im eigenen Kreis
const cta = (text, ic, onclick, extra) => h("button", { class: "btn" + (extra ? " " + extra : ""), onclick }, text, h("span", { class: "ic" }, icon(ic)));
// Datum in Ortszeit (nicht UTC), damit Tage um Mitternacht richtig zaehlen
const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const today = () => ymd(new Date());
const fmtDate = d => { try { return new Date(d + "T12:00:00").toLocaleDateString("de-CH", { weekday: "short", day: "2-digit", month: "2-digit" }); } catch { return d; } };
const num = v => { const n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : 0; };
const fmtN = (n, dec = 0) => (Math.round(n * Math.pow(10, dec)) / Math.pow(10, dec)).toFixed(dec).replace(".", ",");
const km1 = n => fmtN(n, 1);
const pace = (min, km) => { if (!km || !min) return "-"; const p = min / km; const m = Math.floor(p); const s = Math.round((p - m) * 60); return m + ":" + String(s).padStart(2, "0") + " min/km"; };
function weekStart(d = new Date()) { const x = new Date(d); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); return ymd(x); }
// Kennzahl, zaehlt beim Einblenden hoch
const stat = (val, label, dec = 0, suf = "") => h("div", {}, h("b", { "data-count": val, "data-dec": dec, "data-suf": suf }, fmtN(val, dec) + suf), h("span", {}, label));

function countUp(el) {
  if (reduce) return;
  const to = parseFloat(el.dataset.count) || 0, dec = +el.dataset.dec || 0, suf = el.dataset.suf || "";
  const t0 = performance.now(), dur = 1100;
  const step = t => { const p = Math.min(1, (t - t0) / dur); const e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p); el.textContent = fmtN(to * e, dec) + suf; if (p < 1) requestAnimationFrame(step); };
  el.textContent = fmtN(0, dec) + suf; requestAnimationFrame(step);
}

// Einblenden beim Scrollen (IntersectionObserver, gestaffelt)
let io = null;
function reveal(root, instant) {
  if (io) io.disconnect();
  const els = root.querySelectorAll(".reveal");
  if (instant || reduce) { els.forEach(e => e.classList.add("in-view", "instant")); return; }
  io = new IntersectionObserver(entries => {
    entries.filter(e => e.isIntersecting).forEach((en, i) => {
      const el = en.target;
      el.style.setProperty("--d", i * 80 + "ms");
      el.classList.add("in-view");
      el.querySelectorAll("[data-count]").forEach(countUp);
      io.unobserve(el);
    });
  }, { root, threshold: 0.08, rootMargin: "0px 0px -4% 0px" });
  els.forEach(e => io.observe(e));
}

// Welle bei jedem Button
document.addEventListener("pointerdown", e => {
  const b = e.target.closest && e.target.closest(".btn");
  if (!b || reduce) return;
  const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2;
  const d = h("span", { class: "ripple", style: `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px` });
  b.append(d); d.addEventListener("animationend", () => d.remove());
});

let toastEl = null, toastT = 0;
function toast(t) {
  if (!toastEl) { toastEl = h("div", { class: "toast" }); document.body.append(toastEl); }
  toastEl.textContent = t; requestAnimationFrame(() => toastEl.classList.add("on"));
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), 2200);
}

// ---------- Speicher: Supabase (Sync) oder lokal ----------
const cloud = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
let sb = null, user = null, rows = [];
const LKEY = "thing-data";

const store = {
  async load() {
    if (cloud) {
      const { data, error } = await sb.from("entries").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      rows = data;
    } else {
      try { rows = JSON.parse(localStorage.getItem(LKEY) || "[]"); } catch { rows = []; }
    }
  },
  save() { if (!cloud) localStorage.setItem(LKEY, JSON.stringify(rows)); },
  of(kind) { return rows.filter(r => r.kind === kind); },
  async add(kind, data) {
    if (cloud) {
      const { data: r, error } = await sb.from("entries").insert({ kind, data, user_id: user.id }).select().single();
      if (error) throw error;
      rows.unshift(r); return r;
    }
    const r = { id: crypto.randomUUID(), kind, data, created_at: new Date().toISOString() };
    rows.unshift(r); this.save(); return r;
  },
  async update(id, data) {
    if (cloud) { const { error } = await sb.from("entries").update({ data }).eq("id", id); if (error) throw error; }
    const r = rows.find(x => x.id === id); if (r) r.data = data; this.save();
  },
  async remove(id) {
    if (cloud) { const { error } = await sb.from("entries").delete().eq("id", id); if (error) throw error; }
    rows = rows.filter(x => x.id !== id); this.save();
  }
};

// ---------- Geruest und Navigation ----------
const TABS = [["routen", "Routen", "map-trifold"], ["journal", "Journal", "notebook"], ["essen", "Essen", "fork-knife"], ["ziele", "Ziele", "target"], ["growth", "Growth", "barbell"]];
let tab = "routen";
let mainEl, navEl;

function setupShell() {
  $app.textContent = "";
  mainEl = h("main");
  navEl = h("nav", {}, h("span", { class: "pill" }),
    TABS.map(([id, label, ic]) => h("button", { onclick: () => go(id), "aria-label": label }, icon(ic), h("span", {}, label))));
  $app.append(h("div", { class: "bg" }, h("i"), h("i")), h("div", { class: "sp" }), mainEl, h("div", { class: "sbar" }), navEl);
  syncNav();
}
function syncNav() {
  const i = TABS.findIndex(t => t[0] === tab);
  navEl.style.setProperty("--i", i);
  navEl.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === i));
}
function go(id) { if (id === tab) return; tab = id; syncNav(); show(true); updApply(); }
function show(anim) {
  if (anim) mainEl.scrollTop = 0;
  mainEl.dataset.anim = anim ? "1" : "0";
  mainEl.textContent = "";
  ({ routen: viewRoutes, journal: viewJournal, essen: viewFood, ziele: viewGoals, growth: viewGrowth })[tab]();
  mainEl.append(progressChip());
  reveal(mainEl, !anim);
  progressCheck();
}
function rerender() { const y = mainEl.scrollTop; show(false); mainEl.scrollTop = y; }
async function act(fn, msgEl) {
  try { await fn(); } catch (e) { if (msgEl) { msgEl.textContent = "Fehler: " + (e.message || e); msgEl.className = "msg err"; } else alert(e.message || e); }
}
// Karte gleitet weg, dann wird geloescht
function leave(btn, fn) {
  const c = btn.closest(".card");
  if (c) c.classList.add("leaving");
  setTimeout(() => act(async () => { try { await fn(); } catch (e) { if (c) c.classList.remove("leaving"); throw e; } rerender(); }), c && !reduce ? 380 : 0);
}

// ---------- Routing ohne Schluessel: BRouter (Open Source), Ersatz: OSRM Fussgaenger ----------
const BROUTER = { joggen: ["hiking-beta", "hiking-mountain"], wandern: ["hiking-mountain", "hiking-beta"] };
const ER = 6371000, rad = d => d * Math.PI / 180;
function dest(lat, lng, dist, brg) {
  const a = dist / ER, b = rad(brg), la = rad(lat), lo = rad(lng);
  const la2 = Math.asin(Math.sin(la) * Math.cos(a) + Math.cos(la) * Math.sin(a) * Math.cos(b));
  const lo2 = lo + Math.atan2(Math.sin(b) * Math.sin(a) * Math.cos(la), Math.cos(a) - Math.sin(la) * Math.sin(la2));
  return [la2 * 180 / Math.PI, lo2 * 180 / Math.PI];
}
function lengthOf(c) {
  let m = 0;
  for (let i = 1; i < c.length; i++) {
    const dLa = rad(c[i][0] - c[i - 1][0]), dLo = rad(c[i][1] - c[i - 1][1]);
    const x = Math.sin(dLa / 2) ** 2 + Math.cos(rad(c[i - 1][0])) * Math.cos(rad(c[i][0])) * Math.sin(dLo / 2) ** 2;
    m += 2 * ER * Math.asin(Math.sqrt(x));
  }
  return m;
}
function elevOf(c) {
  let asc = 0, desc = 0, ref = c[0] ? c[0][2] : 0;
  for (const p of c) { const d = p[2] - ref; if (d >= 3) { asc += d; ref = p[2]; } else if (d <= -3) { desc -= d; ref = p[2]; } }
  return { asc, desc };
}
// Rundkurs: Kreis, auf dem der Start liegt, mit 4 Zwischenpunkten
function loopWaypoints(s, r, bearing) {
  const center = dest(s.lat, s.lng, r, bearing), pts = [];
  for (let i = 1; i <= 4; i++) pts.push(dest(center[0], center[1], r, (bearing + 180 + i * 72) % 360));
  return [[s.lat, s.lng], ...pts, [s.lat, s.lng]];
}
async function fetchRoute(pts, type) {
  const ll = pts.map(p => p[1].toFixed(6) + "," + p[0].toFixed(6));
  let lastErr = "";
  for (const prof of BROUTER[type]) {
    try {
      const r = await fetch("https://brouter.de/brouter?lonlats=" + ll.join("|") + "&profile=" + prof + "&alternativeidx=0&format=geojson");
      if (!r.ok) throw new Error("BRouter " + r.status);
      const j = await r.json();
      return j.features[0].geometry.coordinates.map(c => [c[1], c[0], c[2] || 0]);
    } catch (e) { lastErr = e.message; }
  }
  try {
    const r = await fetch("https://routing.openstreetmap.de/routed-foot/route/v1/driving/" + ll.join(";") + "?overview=full&geometries=geojson");
    if (!r.ok) throw new Error("OSRM " + r.status);
    const j = await r.json();
    return j.routes[0].geometry.coordinates.map(c => [c[1], c[0], 0]);
  } catch (e) { throw new Error("Kein Routing-Dienst erreichbar (" + (lastErr || e.message) + ")"); }
}
async function makeLoop(s, km, type, bearing) {
  let r = km * 1000 / (2 * Math.PI * 1.3), best = null;
  for (let i = 0; i < 3; i++) {
    const c = await fetchRoute(loopWaypoints(s, r, bearing), type);
    const len = lengthOf(c) / 1000;
    if (!best || Math.abs(len - km) < Math.abs(best.len - km)) best = { c, len };
    if (Math.abs(len - km) / km < 0.1) break;
    r *= km / len;
  }
  return best;
}

// ---------- Routen ----------
let map = null, routeLayer = null, startMarker = null;
let start = null, current = null;

function viewRoutes() {
  const msg = h("div", { class: "msg" });
  const kmIn = h("input", { type: "text", inputmode: "decimal", value: "8", id: "km" });
  const kind = h("select", { id: "kind" }, h("option", { value: "joggen" }, "Joggen"), h("option", { value: "wandern" }, "Wandern"));
  const out = h("div", { class: "card", style: "display:none" });
  const mapEl = h("div", { id: "map" });
  let genBtn;

  const gen = async () => {
    const err = t => { msg.textContent = t; msg.className = "msg err"; };
    if (!start) return err("Setze zuerst einen Startpunkt: auf die Karte tippen oder Standort verwenden.");
    const km = num(kmIn.value);
    if (km < 1 || km > 60) return err("Bitte eine Distanz zwischen 1 und 60 km eingeben.");
    msg.textContent = ""; genBtn.classList.add("busy");
    await act(async () => {
      const best = await makeLoop(start, km, kind.value, Math.random() * 360);
      const { asc, desc } = elevOf(best.c);
      current = { km: best.len, ascent: asc, descent: desc, profile: kind.value, coords: best.c, start: { lat: start.lat, lng: start.lng } };
      drawRoute(); showOut(true);
    }, msg);
    genBtn.classList.remove("busy");
  };

  // Linie zeichnet sich selbst entlang der Strecke
  function drawRoute() {
    if (routeLayer) routeLayer.remove();
    routeLayer = L.polyline(current.coords.map(c => [c[0], c[1]]), { color: "#3d73ff", weight: 5, opacity: 0.95, lineCap: "round", lineJoin: "round", className: "route-line" }).addTo(map);
    map.fitBounds(routeLayer.getBounds(), { padding: [30, 30], animate: false });
    const p = routeLayer.getElement();
    if (p && p.getTotalLength && !reduce) {
      const len = p.getTotalLength();
      p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
      p.getBoundingClientRect();
      p.style.transition = "stroke-dashoffset 1.8s cubic-bezier(.16,1,.3,1)";
      requestAnimationFrame(() => { p.style.strokeDashoffset = 0; });
    }
  }
  function showOut(animate) {
    const inner = out.firstChild;
    out.style.display = "";
    inner.textContent = "";
    const name = h("input", { type: "text", placeholder: "Name der Route", value: current.name || (current.profile === "joggen" ? "Joggingrunde " : "Wanderung ") + km1(current.km) + " km" });
    inner.append(
      h("div", { class: "stat", style: "display:flex;gap:22px;flex-wrap:wrap" }, stat(current.km, "Kilometer", 1), stat(current.ascent, "Meter Aufstieg"), stat(current.descent, "Meter Abstieg")),
      h("div", { class: "row", style: "margin-top:16px" },
        h("button", { class: "btn ghost sm", onclick: () => gen() }, icon("arrows-clockwise"), "  Andere Variante"),
        h("button", { class: "btn ghost sm", onclick: () => gpx(current, name.value) }, icon("download-simple"), "  GPX")),
      h("div", { class: "row", style: "margin-top:12px" }, cta("Route starten", "play", () => trackOpen({ name: name.value, km: current.km, coords: current.coords, profile: current.profile }))),
      h("div", { class: "row", style: "margin-top:12px" }, h("div", { class: "f" }, name),
        cta("Speichern", "floppy-disk", () => act(async () => { await store.add("route", { ...current, name: name.value, coords: tsimplify(current.coords, 6) }); toast("Route gespeichert"); rerenderSaved(); }, msg)))
    );
    out.classList.add("in-view");
    if (animate) { out.classList.remove("in-view"); requestAnimationFrame(() => requestAnimationFrame(() => { out.classList.add("in-view"); inner.querySelectorAll("[data-count]").forEach(countUp); })); }
  }

  const savedBox = h("div");
  function rerenderSaved() { savedBox.textContent = ""; savedBox.append(...savedRoutes()); savedBox.querySelectorAll(".reveal").forEach(e => e.classList.add("in-view", "instant")); }

  mainEl.append(
    h("h1", {}, "Route"),
    h("div", { class: "card item" },
      h("div", {}, h("div", { class: "t" }, "Frei loslaufen"), h("div", { class: "m" }, "Ohne geplante Route. Thing zeichnet Strecke, Zeit und Tempo auf.")),
      cta("Start", "play", () => trackOpen(null))),
    h("div", { class: "card" },
      h("div", { class: "row" }, h("div", { class: "f" }, h("label", { for: "km" }, "Distanz in km"), kmIn), h("div", { class: "f" }, h("label", { for: "kind" }, "Art"), kind)),
      h("div", { class: "row", style: "margin-top:14px" },
        h("button", { class: "btn ghost", onclick: locate }, icon("crosshair"), "  Mein Standort"),
        genBtn = cta("Route erzeugen", "arrow-up-right", () => gen(false))),
      msg),
    mapEl, out,
    h("h2", {}, "Gespeichert"),
    savedBox
  );
  rerenderSaved();
  initMap(mapEl);
  if (current) { drawRoute(); showOut(false); }

  function locate() {
    if (!navigator.geolocation) { msg.textContent = "Standort nicht verfügbar."; msg.className = "msg err"; return; }
    msg.textContent = "Standort wird ermittelt..."; msg.className = "msg";
    navigator.geolocation.getCurrentPosition(p => { setStart(p.coords.latitude, p.coords.longitude); map.flyTo([start.lat, start.lng], 14, { duration: 1.2 }); msg.textContent = ""; },
      () => { msg.textContent = "Standort nicht erlaubt. Tippe stattdessen auf die Karte."; msg.className = "msg err"; }, { enableHighAccuracy: true, timeout: 10000 });
  }
}

const dot = () => L.divIcon({ className: "start-dot", html: "<span></span>", iconSize: [0, 0] });
function initMap(el) {
  if (map) { map.remove(); map = null; routeLayer = null; startMarker = null; }
  const c = start ? [start.lat, start.lng] : [47.4245, 9.3767]; // St. Gallen als Standard
  map = L.map(el, { zoomControl: true }).setView(c, start ? 14 : 12);
  mapTiles(map, true);
  if (start) startMarker = L.marker([start.lat, start.lng], { icon: dot() }).addTo(map);
  map.on("click", e => setStart(e.latlng.lat, e.latlng.lng));
}
// Kartenanbieter ohne Schluessel; faellt automatisch auf den naechsten zurueck, wenn einer nichts liefert.
// withSwitch === false: ohne Umschalter oben rechts (Aufzeichnung, Zusammenfassung)
function mapTiles(m, withSwitch) {
  const esri = (svc, z) => L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/" + svc + "/MapServer/tile/{z}/{y}/{x}", { maxNativeZoom: z, maxZoom: 19, attribution: "Tiles &copy; Esri" });
  const provs = [
    ["Dunkel", () => L.layerGroup([esri("Canvas/World_Dark_Gray_Base", 16), esri("Canvas/World_Dark_Gray_Reference", 16)])],
    ["Gelände", () => L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { subdomains: "abc", maxNativeZoom: 17, maxZoom: 19, attribution: "&copy; OpenStreetMap, SRTM, OpenTopoMap" })],
    ["Strassen", () => esri("World_Street_Map", 19)],
    ["Dunkel 2", () => L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", { subdomains: "abcd", maxZoom: 20, attribution: "&copy; OpenStreetMap, &copy; CARTO" })]
  ];
  let cur = 0, layer = null, errs = 0, okc = 0, pick = false;
  const useProv = i => {
    if (layer) m.removeLayer(layer);
    cur = i; errs = 0; okc = 0; layer = provs[i][1]().addTo(m);
    const subs = layer.eachLayer ? [] : [layer]; if (layer.eachLayer) layer.eachLayer(l => subs.push(l));
    subs.forEach(l => { l.on("tileload", () => okc++); l.on("tileerror", () => { errs++; if (errs >= 6 && okc === 0 && cur < provs.length - 1 && !pick) useProv(cur + 1); }); });
  };
  useProv(0);
  if (withSwitch === false) return;
  const ctl = L.control({ position: "topright" });
  ctl.onAdd = () => { const d = L.DomUtil.create("div", "mapsw"); provs.slice(0, 3).forEach((p, i) => { const b = L.DomUtil.create("button", "", d); b.textContent = p[0]; b.onclick = e => { e.stopPropagation(); pick = true; useProv(i); }; }); L.DomEvent.disableClickPropagation(d); return d; };
  ctl.addTo(m);
}
function setStart(lat, lng) { start = { lat, lng }; if (startMarker) startMarker.remove(); startMarker = L.marker([lat, lng], { icon: dot() }).addTo(map); }

function simplify(coords) { const step = Math.max(1, Math.ceil(coords.length / 400)); const o = coords.filter((_, i) => i % step === 0); if (o[o.length - 1] !== coords[coords.length - 1]) o.push(coords[coords.length - 1]); return o; }

function gpx(r, name) {
  const pts = r.coords.map(c => `<trkpt lat="${c[0]}" lon="${c[1]}"><ele>${c[2] || 0}</ele></trkpt>`).join("");
  const esc = s => String(s).replace(/[<>&]/g, "");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Thing" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${esc(name || "Route")}</name><trkseg>${pts}</trkseg></trk></gpx>`;
  const a = h("a", { href: URL.createObjectURL(new Blob([xml], { type: "application/gpx+xml" })), download: (name || "route") + ".gpx" });
  document.body.append(a); a.click(); a.remove();
}

function savedRoutes() {
  const list = store.of("route");
  if (!list.length) return [h("div", { class: "empty reveal" }, "Noch keine gespeicherten Routen.")];
  return list.map(r => h("div", { class: "card item" },
    h("div", {}, h("div", { class: "t" }, r.data.name), h("div", { class: "m" }, km1(r.data.km) + " km  |  " + Math.round(r.data.ascent || 0) + " m Aufstieg")),
    h("div", { class: "row", style: "flex-wrap:nowrap;gap:8px" },
      h("button", { class: "btn sm plain icb", "aria-label": "Route starten", onclick: () => trackOpen({ name: r.data.name, km: r.data.km, coords: r.data.coords, profile: r.data.profile }) }, icon("play")),
      h("button", { class: "btn ghost sm", onclick: () => { current = { ...r.data }; start = r.data.start; mainEl.scrollTo({ top: 0, behavior: "smooth" }); setTimeout(() => show(false), 250); } }, "Ansehen"),
      h("button", { class: "btn danger sm icb", "aria-label": "Löschen", onclick: e => { if (confirm("Route löschen?")) leave(e.currentTarget, () => store.remove(r.id)); } }, icon("trash")))));
}

// ---------- Journal ----------
function viewJournal() {
  const msg = h("div", { class: "msg" });
  const f = {
    date: h("input", { type: "date", value: today() }),
    type: h("select", {}, ["Joggen", "Wandern", "Radfahren", "Krafttraining", "Anderes"].map(t => h("option", {}, t))),
    km: h("input", { type: "text", inputmode: "decimal", placeholder: "0" }),
    min: h("input", { type: "text", inputmode: "numeric", placeholder: "0" }),
    feel: h("select", {}, [["5", "Sehr gut"], ["4", "Gut"], ["3", "Mittel"], ["2", "Schwer"], ["1", "Schlecht"]].map(([v, t]) => h("option", { value: v, selected: v === "4" }, t))),
    note: h("textarea", { placeholder: "Notizen: Wetter, Strecke, wie fühlte es sich an?" })
  };
  const lab = (t, el) => h("div", { class: "f" }, h("label", {}, t), el);
  const list = store.of("run").sort((a, b) => b.data.date.localeCompare(a.data.date));
  const ws = weekStart();
  const week = list.filter(r => r.data.date >= ws);
  const wkm = week.reduce((s, r) => s + num(r.data.km), 0);
  const all = list.reduce((s, r) => s + num(r.data.km), 0);

  // Entwicklung: Kilometer pro Woche (letzte 8 Wochen) und Bestwerte
  const wks = []; { const m0 = new Date(ws + "T12:00:00"); for (let i = 7; i >= 0; i--) { const d = new Date(m0); d.setDate(d.getDate() - i * 7); wks.push({ k: ymd(d), l: d.getDate() + "." + (d.getMonth() + 1) + ".", km: 0 }); } }
  list.forEach(r => { const w = wks.find(x => x.k === weekStart(new Date(r.data.date + "T12:00:00"))); if (w) w.km += num(r.data.km); });
  const wmax = Math.max(...wks.map(w => w.km), 1), rec = runRecords(list);
  const best = (v, l) => h("div", {}, h("b", {}, v), h("span", {}, l));
  const del = r => h("button", { class: "btn danger sm icb", "aria-label": "Löschen", onclick: e => { e.stopPropagation(); if (confirm("Eintrag löschen?")) leave(e.currentTarget, () => store.remove(r.id)); } }, icon("trash"));
  const entry = r => {
    const d = r.data, km = num(d.km);
    if (d.track) return h("div", { class: "card item gl", onclick: () => runView(d, { run: r }) },
      h("div", { class: "grow" }, runThumb(d.track),
        h("div", {}, h("div", { class: "t" }, d.type + ", " + fmtN(km, 2) + " km"),
          h("div", { class: "m" }, fmtDate(d.date) + "  |  " + tclock(d.sec || num(d.min) * 60) + "  |  " + (km > .05 ? tpace((d.sec || num(d.min) * 60) / km) + " /km" : "-") + (d.gain ? "  |  " + d.gain + " m" : "") + (d.note ? "\n" + d.note : "")))),
      del(r));
    return h("div", { class: "card item" },
      h("div", {}, h("div", { class: "t" }, d.type + ", " + km1(km) + " km"),
        h("div", { class: "m" }, fmtDate(d.date) + "  |  " + (d.min ? fmtN(num(d.min), num(d.min) % 1 ? 1 : 0) + " min  |  " + pace(num(d.min), km) : "ohne Zeit") + (d.note ? "\n" + d.note : ""))),
      del(r));
  };

  mainEl.append(...[
    h("h1", {}, "Journal"),
    h("div", { class: "card item" },
      h("div", {}, h("div", { class: "t" }, "Lauf aufzeichnen"), h("div", { class: "m" }, "Mit GPS: Strecke, Zeit, Tempo und Höhenmeter landen von selbst hier.")),
      cta("Start", "play", () => trackOpen(null))),
    h("div", { class: "card item" },
      h("div", {}, h("div", { class: "t" }, "Intervalle und Tempolauf"), h("div", { class: "m" }, "Mit Ansage: Thing sagt, wann schnell und wann locker.")),
      h("button", { class: "btn ghost sm", onclick: viewWorkouts }, "Auswählen")),
    h("div", { class: "card stat" }, stat(wkm, "km diese Woche", 1), stat(week.length, "Einheiten"), stat(all, "km gesamt", 1)),
    h("div", { class: "card" },
      h("div", { class: "row" }, lab("Datum", f.date), lab("Art", f.type)),
      h("div", { class: "row", style: "margin-top:12px" }, lab("Distanz (km)", f.km), lab("Dauer (min)", f.min), lab("Gefühl", f.feel)),
      h("div", { style: "margin-top:12px" }, f.note),
      h("div", { style: "margin-top:14px" }, cta("Eintrag speichern", "plus", () => act(async () => {
        await store.add("run", { date: f.date.value || today(), type: f.type.value, km: num(f.km.value), min: num(f.min.value), feel: f.feel.value, note: f.note.value.trim() }); toast("Eintrag gespeichert"); rerender();
      }, msg))), msg),
    list.length ? h("h2", {}, "Entwicklung") : null,
    list.length ? h("div", { class: "card" },
      h("div", { class: "wkb" }, wks.map((w, i) => h("div", { class: i === 7 ? "now" : "" }, h("b", {}, w.km ? fmtN(w.km, w.km < 10 ? 1 : 0) : ""), h("i", {}, h("u", { style: "--p:" + (w.km / wmax).toFixed(3) })), h("span", {}, w.l)))),
      h("div", { class: "m", style: "margin-top:10px" }, "Kilometer pro Woche, die letzten acht Wochen. Die Zahl unten ist der Montag.")) : null,
    list.length ? h("div", { class: "card stat rec" }, best(rec.longest ? fmtN(rec.longest, 2) : "-", "km längste Strecke"), best(rec.pace ? tpace(rec.pace) : "-", "bestes Tempo /km"), best(rec.km ? tpace(rec.km) : "-", "schnellster km"), best(rec.gain ? fmtP(rec.gain) : "-", "m meiste Höhe"), best(rec.k5 ? tclock(rec.k5) : "-", "schnellste 5 km"), best(rec.k10 ? tclock(rec.k10) : "-", "schnellste 10 km")) : null,
    h("h2", {}, "Verlauf"),
    ...(list.length ? list.map(entry) : [h("div", { class: "empty reveal" }, "Noch keine Einträge.")])
  ].filter(Boolean));
}

// ---------- Ernaehrung ----------
let foodDay = today();
function viewFood() {
  const msg = h("div", { class: "msg" });
  const goal = getGoals();
  const dayIn = h("input", { type: "date", value: foodDay, onchange: e => { foodDay = e.target.value || today(); rerender(); } });
  const items = store.of("meal").filter(r => r.data.date === foodDay);
  const sum = k => items.reduce((s, r) => s + num(r.data[k]), 0);
  const kcal = sum("kcal");
  const f = {
    name: h("input", { type: "text", placeholder: "z.B. Haferflocken mit Banane" }),
    kind: h("select", {}, ["Frühstück", "Mittag", "Abend", "Snack", "Getränk"].map(t => h("option", {}, t))),
    kcal: h("input", { type: "text", inputmode: "numeric", placeholder: "kcal" }),
    p: h("input", { type: "text", inputmode: "decimal", placeholder: "Eiweiss g" })
  };
  const pct = goal.dailyKcal ? Math.min(1, kcal / goal.dailyKcal) : 0;
  mainEl.append(
    h("h1", {}, "Essen"),
    h("div", { class: "card" }, h("label", {}, "Tag"), dayIn,
      h("div", { class: "stat", style: "display:flex;gap:22px;margin-top:16px" }, stat(kcal, "kcal" + (goal.dailyKcal ? " von " + goal.dailyKcal : "")), stat(sum("p"), "g Eiweiss")),
      goal.dailyKcal ? h("div", { class: "bar" }, h("i", { style: "--p:" + pct })) : null),
    h("div", { class: "card" },
      h("div", { class: "row" }, h("div", { class: "f", style: "flex:2" }, f.name), h("div", { class: "f" }, f.kind)),
      h("div", { class: "row", style: "margin-top:12px" }, h("div", { class: "f" }, f.kcal), h("div", { class: "f" }, f.p)),
      h("div", { style: "margin-top:14px" }, cta("Hinzufügen", "plus", () => act(async () => {
        if (!f.name.value.trim()) throw new Error("Bitte einen Namen eingeben.");
        await store.add("meal", { date: foodDay, name: f.name.value.trim(), kind: f.kind.value, kcal: num(f.kcal.value), p: num(f.p.value) }); toast("Mahlzeit hinzugefügt"); rerender();
      }, msg))), msg),
    h("h2", {}, "Mahlzeiten"),
    ...(items.length ? items.map(r => h("div", { class: "card item" },
      h("div", {}, h("div", { class: "t" }, r.data.name), h("div", { class: "m" }, r.data.kind + "  |  " + Math.round(num(r.data.kcal)) + " kcal" + (r.data.p ? "  |  " + Math.round(num(r.data.p)) + " g Eiweiss" : ""))),
      h("button", { class: "btn danger sm", "aria-label": "Löschen", onclick: e => leave(e.currentTarget, () => store.remove(r.id)) }, icon("trash")))) : [h("div", { class: "empty reveal" }, "Für diesen Tag ist noch nichts eingetragen.")])
  );
}

// ---------- Ziele & Gewohnheiten ----------
function getGoals() { const r = store.of("goal")[0]; return r ? r.data : { weeklyKm: 0, dailyKcal: 0 }; }
function viewGoals() {
  const msg = h("div", { class: "msg" });
  const g = getGoals();
  const wk = h("input", { type: "text", inputmode: "decimal", value: g.weeklyKm || "", placeholder: "z.B. 25" });
  const dk = h("input", { type: "text", inputmode: "numeric", value: g.dailyKcal || "", placeholder: "z.B. 2400" });
  const ws = weekStart();
  const done = store.of("run").filter(r => r.data.date >= ws).reduce((s, r) => s + num(r.data.km), 0);
  const pct = g.weeklyKm ? Math.min(1, done / g.weeklyKm) : 0;
  const habits = store.of("habit").slice().reverse();
  const logs = store.of("habitlog").filter(r => r.data.date === today());
  const hn = h("input", { type: "text", placeholder: "Neue Gewohnheit, z.B. 10 Minuten dehnen" });

  mainEl.append(
    h("h1", {}, "Ziele"),
    ...planCards(),
    h("div", { class: "card" },
      g.weeklyKm ? h("div", {}, h("div", { class: "stat" }, stat(done, "von " + km1(g.weeklyKm) + " km diese Woche", 1)), h("div", { class: "bar" }, h("i", { style: "--p:" + pct }))) : h("div", { class: "m" }, "Lege ein Wochenziel fest."),
      h("div", { class: "row", style: "margin-top:16px" }, h("div", { class: "f" }, h("label", {}, "Wochenziel (km)"), wk), h("div", { class: "f" }, h("label", {}, "Kalorien pro Tag"), dk)),
      h("div", { style: "margin-top:14px" }, cta("Speichern", "check", () => act(async () => {
        const d = { weeklyKm: num(wk.value), dailyKcal: num(dk.value) };
        const ex = store.of("goal")[0]; if (ex) await store.update(ex.id, d); else await store.add("goal", d); toast("Ziele gespeichert"); rerender();
      }, msg))), msg),
    h("h2", {}, "Heute"),
    h("div", { class: "card" },
      ...(habits.length ? habits.map(hb => {
        const lg = logs.find(l => l.data.habitId === hb.id);
        return h("div", { class: "chk" },
          h("input", { type: "checkbox", checked: !!lg, onchange: () => act(async () => { if (lg) await store.remove(lg.id); else await store.add("habitlog", { habitId: hb.id, date: today() }); setTimeout(rerender, reduce ? 0 : 420); }) }),
          h("span", { class: "n" }, hb.data.name),
          h("span", { class: "sk" }, streak(hb.id) + " T"),
          h("button", { class: "btn danger sm", "aria-label": "Löschen", onclick: e => { if (confirm("Gewohnheit löschen?")) leave(e.currentTarget, () => store.remove(hb.id)); } }, icon("trash")));
      }) : [h("div", { class: "empty" }, "Noch keine Gewohnheiten.")]),
      h("div", { class: "row", style: "margin-top:14px" }, h("div", { class: "f", style: "flex:3" }, hn),
        cta("Neu", "plus", () => act(async () => { if (!hn.value.trim()) return; await store.add("habit", { name: hn.value.trim() }); rerender(); }))))
  );
}
function streak(id) {
  const days = new Set(store.of("habitlog").filter(l => l.data.habitId === id).map(l => l.data.date));
  let n = 0; const d = new Date();
  if (!days.has(ymd(d))) d.setDate(d.getDate() - 1);
  while (days.has(ymd(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---------- Login (nur wenn Cloud aktiv) ----------
function authView(note) {
  $app.textContent = "";
  const email = h("input", { type: "email", placeholder: "E-Mail", autocomplete: "email" });
  const pw = h("input", { type: "password", placeholder: "Passwort, mindestens 8 Zeichen", autocomplete: "current-password" });
  const msg = h("div", { class: "msg" + (note ? " err" : "") }, note || "");
  const go2 = signup => act(async () => {
    const r = signup ? await sb.auth.signUp({ email: email.value, password: pw.value }) : await sb.auth.signInWithPassword({ email: email.value, password: pw.value });
    if (r.error) throw r.error;
    if (!r.data.session) { msg.textContent = "Bestätigungs-E-Mail gesendet. Bestätige sie und melde dich dann an."; msg.className = "msg"; return; }
    await boot();
  }, msg);
  $app.append(h("div", { class: "bg" }, h("i"), h("i")), h("div", { class: "auth" }, h("h1", {}, "Thing"), h("div", { class: "card" }, email, h("div", { style: "height:10px" }), pw,
    h("div", { class: "row", style: "margin-top:16px" }, cta("Anmelden", "arrow-up-right", () => go2(false)), h("button", { class: "btn ghost plain", onclick: () => go2(true) }, "Konto erstellen")), msg)));
  reveal($app, false);
}

async function boot() {
  try {
    if (cloud) {
      if (!sb) { const m = await import("https://esm.sh/@supabase/supabase-js@2"); sb = m.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY); }
      const { data } = await sb.auth.getSession();
      user = data.session ? data.session.user : null;
      if (!user) return authView();
    }
    await store.load();
    setupShell(); show(true);
    trackRestore();
    try { if (sessionStorage.getItem("thing-upd")) { sessionStorage.removeItem("thing-upd"); toast("Neue Version geladen"); } } catch (e) { }
  } catch (e) { $app.textContent = ""; $app.append(h("div", { class: "auth" }, h("div", { class: "card" }, "Fehler beim Laden: " + (e.message || e)))); reveal($app, true); }
}

// ---------- Aktualisierung ----------
// Bei jedem Oeffnen und jedem Zurueckholen der App wird nach einer neuen Version gefragt. Uebernimmt ein neuer Service Worker,
// laedt die App einmal neu: sofort, wenn gerade nichts offen ist, sonst beim naechsten Tab-Wechsel. Nie waehrend einer Aufnahme,
// einer Growth-Einheit oder einer Eingabe.
let updWaiting = false;
const updIdle = () => navigator.onLine !== false && !(typeof TR !== "undefined" && TR) && !document.querySelector(".tk,.gp,.pcel,.btn.busy") && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "")
  && ![...document.querySelectorAll("main input:not([type=checkbox]), main textarea")].some(e => e.value !== e.defaultValue);   // angefangene Eingaben nicht wegwerfen
function updApply() {
  if (!updWaiting || !updIdle()) return false;
  updWaiting = false;
  try { sessionStorage.setItem("thing-tab", tab); sessionStorage.setItem("thing-upd", "1"); } catch (e) { }
  location.reload(); return true;
}
try { const t = sessionStorage.getItem("thing-tab"); sessionStorage.removeItem("thing-tab"); if (t && TABS.some(x => x[0] === t)) tab = t; } catch (e) { }
if ("serviceWorker" in navigator) {
  let had = !!navigator.serviceWorker.controller;   // allererster Start: der erste Wechsel ist nur die Installation
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!had) { had = true; return; } updWaiting = true; updApply(); });
  navigator.serviceWorker.register("sw.js").then(reg => {
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && !updApply()) reg.update().catch(() => { }); });
  }).catch(() => { });
}
boot();
