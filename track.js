// Live-Aufzeichnung: GPS verfolgt die Tour (geplante Route oder frei), am Ende Zusammenfassung und Eintrag im Journal.
// Wichtig: Eine Web-App bekommt auf dem iPhone nur GPS, solange sie offen und der Bildschirm an ist.
const TKEY = "thing-rec";
const tnow = () => (window.__tnow ? window.__tnow() : Date.now());
const tdist = (a, b) => { const dLa = rad(b[0] - a[0]), dLo = rad(b[1] - a[1]); const x = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLo / 2) ** 2; return 2 * ER * Math.asin(Math.sqrt(x)); };
const tclock = s => { s = Math.max(0, Math.round(s)); const hh = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (hh ? hh + ":" + String(m).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0"); };
const tpace = spk => { if (!isFinite(spk) || spk <= 0 || spk > 3599) return "-"; const s = Math.round(spk); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const tkm = (m, dec) => fmtN(m / 1000, dec == null ? 2 : dec);

// Strecke kompakt speichern (Polyline-Kodierung, 5 Nachkommastellen)
function tenc(pts) {
  let o = "", pl = 0, pg = 0;
  const e = v => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 0x20) { o += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } o += String.fromCharCode(v + 63); };
  pts.forEach(p => { const la = Math.round(p[0] * 1e5), lg = Math.round(p[1] * 1e5); e(la - pl); e(lg - pg); pl = la; pg = lg; });
  return o;
}
function tdec(s) {
  const o = []; let i = 0, la = 0, lg = 0;
  while (i < s.length) {
    for (let k = 0; k < 2; k++) { let r = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20); const d = (r & 1) ? ~(r >> 1) : (r >> 1); if (k === 0) la += d; else lg += d; }
    o.push([la / 1e5, lg / 1e5]);
  }
  return o;
}
// Punkte ausduennen, ohne die Form zu veraendern (Douglas-Peucker, Toleranz in Metern)
function tsimplify(pts, tol) {
  if (pts.length < 3) return pts.slice();
  const k = Math.cos(rad(pts[0][0])), xy = pts.map(p => [p[1] * k * 111320, p[0] * 110540]);
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1;
    const ax = xy[a][0], ay = xy[a][1], dx = xy[b][0] - ax, dy = xy[b][1] - ay, l2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) { let t = l2 ? ((xy[i][0] - ax) * dx + (xy[i][1] - ay) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(xy[i][0] - ax - t * dx, xy[i][1] - ay - t * dy); if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function tdense(c, step) {
  const o = [[c[0][0], c[0][1]]];
  for (let i = 1; i < c.length; i++) { const d = tdist(c[i - 1], c[i]), n = Math.max(1, Math.ceil(d / step)); for (let k = 1; k <= n; k++) o.push([c[i - 1][0] + (c[i][0] - c[i - 1][0]) * k / n, c[i - 1][1] + (c[i][1] - c[i - 1][1]) * k / n]); }
  return o;
}

// ---------- Zustand ----------
let TR = null;          // Aufnahme (wird laufend gesichert)
let T = null;           // fluechtig: Karte, Timer, Hilfswerte
const tvoiceOn = () => { try { return localStorage.getItem("thing-voice") !== "0"; } catch (e) { return true; } };
function tsecs() { if (!TR || !TR.t0) return 0; return Math.max(0, ((TR.status === "rec" ? tnow() : TR.pauseAt) - TR.t0 - TR.pausedMs) / 1000); }
function tpersist(force) {
  if (!TR || TR.status === "ready") return;
  const n = tnow(); if (!force && T && n - (T.saved || 0) < 8000) return;
  if (T) T.saved = n; TR.savedAt = n;
  try { localStorage.setItem(TKEY, JSON.stringify(TR)); } catch (e) { }
}
const tclear = () => { try { localStorage.removeItem(TKEY); } catch (e) { } };
function tsay(text, tone) {
  try { beep(tone || 880, 140); } catch (e) { }
  if (!tvoiceOn() || !window.speechSynthesis) return;
  try { const u = new SpeechSynthesisUtterance(text); u.lang = "de-DE"; u.rate = 1.05; speechSynthesis.speak(u); } catch (e) { }
}
const tspoken = s => { s = Math.round(s); const m = Math.floor(s / 60), x = s % 60; return m ? m + (m === 1 ? " Minute " : " Minuten ") + x : x + " Sekunden"; };

// ---------- Aufnahme oeffnen ----------
// plan: { name, km, coords:[[lat,lng],...], profile } oder null fuer freie Tour
// wo: Training mit Ansage { key, name, steps: [{ t, k: "fast"|"easy", sec oder m }], ps } (siehe plan.js)
function trackOpen(plan, restored, wo) {
  if (T) return;
  if (!navigator.geolocation) { toast("Dieses Gerät gibt keinen Standort frei"); return; }
  if (!restored) TR = { v: 1, status: "ready", type: plan && plan.profile === "wandern" ? "Wandern" : "Joggen", plan: plan ? { name: plan.name || "Route", km: plan.km, coords: plan.coords.map(c => [+c[0].toFixed(6), +c[1].toFixed(6)]) } : null,
    t0: 0, pausedMs: 0, pauseAt: 0, pts: [], dist: 0, gain: 0, loss: 0, splits: [], splitStart: 0, gaps: 0, lastWall: 0, savedAt: 0,
    wo: wo ? { key: wo.key, name: wo.name, steps: wo.steps, ps: wo.ps || null, i: 0, s0: 0, d0: 0, pre: false, res: [] } : null, ghost: plan ? tghost(plan) : null };
  T = { follow: true, brk: !!restored && TR.status !== "rec", altS: null, altRef: null, offN: 0, offWarned: false, doneSaid: false, last: null, els: {}, seenN: 0 };
  if (TR.plan) { T.dense = tdense(TR.plan.coords, 20); T.seen = new Uint8Array(T.dense.length); TR.pts.forEach(p => tplan(p, true)); }

  const E = T.els, o = h("div", { class: "tk" }); T.o = o;
  const mapEl = h("div", { class: "tk-map" });
  E.gps = h("div", { class: "tk-gps" }, h("i"), h("span", {}, "Suche GPS"));
  E.rec = h("button", { class: "tk-ic", "aria-label": "Karte auf mich zentrieren", style: "visibility:hidden", onclick: () => { T.follow = true; E.rec.style.visibility = "hidden"; if (T.last) T.map.setView([T.last.lat, T.last.lng], Math.max(T.map.getZoom(), 16)); } }, icon("crosshair"));
  E.x = h("button", { class: "tk-ic", "aria-label": "Schliessen", onclick: tcancel }, icon("x"));
  E.voice = h("button", { class: "tk-ic", "aria-label": "Ansagen ein oder aus", onclick: () => { const on = !tvoiceOn(); try { localStorage.setItem("thing-voice", on ? "1" : "0"); } catch (e) { } E.voice.firstChild.className = "ph-light ph-" + (on ? "speaker-high" : "speaker-slash"); toast(on ? "Ansage pro Kilometer ein" : "Ansagen aus"); if (on) tsay("Ansagen ein."); else try { speechSynthesis.cancel(); } catch (e) { } } }, icon(tvoiceOn() ? "speaker-high" : "speaker-slash"));
  const big = (k, label) => h("div", {}, E[k] = h("b", {}, "0"), h("span", {}, label));
  E.planBox = TR.plan ? h("div", { class: "tk-plan" }, h("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap;align-items:baseline" }, h("span", { class: "t" }, TR.plan.name), E.rest = h("span", { class: "m", style: "margin:0;white-space:nowrap" }, "")), h("div", { class: "bar" }, E.pbar = h("i", { style: "--p:0" })), TR.ghost ? E.gh = h("div", { class: "m" }, "") : null) : null;
  E.woBox = TR.wo ? h("div", { class: "tk-plan tk-wo" }, h("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap;align-items:baseline" }, E.wt = h("span", { class: "t" }, TR.wo.name), E.wr = h("span", { class: "m", style: "margin:0;white-space:nowrap" }, "")), h("div", { class: "bar" }, E.wbar = h("i", { style: "--p:0" })), E.wn = h("div", { class: "m" }, "")) : null;
  E.hint = h("div", { class: "tk-hint" });
  E.btns = h("div", { class: "tk-btns" });
  o.append(mapEl,
    h("div", { class: "tk-top" }, E.x, E.gps, h("div", { style: "display:flex;gap:8px" }, E.voice, E.rec)),
    h("div", { class: "tk-panel in-view" }, E.planBox, E.woBox,
      h("div", { class: "tk-big" }, big("dist", "Kilometer"), big("time", "Zeit"), big("pace", "Tempo /km")),
      h("div", { class: "tk-sub" }, h("span", {}, "Schnitt ", E.avg = h("b", {}, "-")), h("span", {}, "Aufstieg ", E.gain = h("b", {}, "0 m"))),
      E.hint, E.btns));
  document.body.append(o);
  o.addEventListener("click", twake);   // falls das Wachhalten abgelehnt wurde: bei der naechsten Beruehrung noch einmal
  requestAnimationFrame(() => o.classList.add("in"));

  // Karte
  const c0 = TR.pts.length ? TR.pts[TR.pts.length - 1] : TR.plan ? TR.plan.coords[0] : (start ? [start.lat, start.lng] : [47.4245, 9.3767]);
  const m = T.map = L.map(mapEl, { zoomControl: false, attributionControl: true }).setView([c0[0], c0[1]], 16);
  mapTiles(m, false);
  if (TR.plan) { T.planLine = L.polyline(TR.plan.coords, { color: "#cfe0ff", weight: 6, opacity: .5, lineCap: "round", className: "plan-line" }).addTo(m); if (!TR.pts.length) m.fitBounds(T.planLine.getBounds(), { padding: [40, 40], animate: false }); }
  T.line = L.polyline([], { color: "#3d73ff", weight: 6, opacity: 1, lineCap: "round", lineJoin: "round" }).addTo(m);
  T.line.setLatLngs(tsegs());
  m.on("dragstart", () => { T.follow = false; E.rec.style.visibility = "visible"; });
  setTimeout(() => m.invalidateSize(), reduce ? 50 : 520);

  twatch();
  T.timer = setInterval(() => { two(); tui(); tpersist(); }, 500);
  T.vis = () => { if (document.visibilityState === "visible" && T) { twake(); twatch(); } else tpersist(true); };
  document.addEventListener("visibilitychange", T.vis);
  window.addEventListener("pagehide", T.hide = () => tpersist(true));
  tbtns(); tui();
}
function tsegs() { const out = []; let cur = null; TR.pts.forEach(p => { if (!cur || p[3]) { cur = []; out.push(cur); } cur.push([p[0], p[1]]); }); return out; }
function twatch() {
  if (T.watch != null) try { navigator.geolocation.clearWatch(T.watch); } catch (e) { }
  T.watch = navigator.geolocation.watchPosition(tfix, e => {
    if (!T) return;
    T.gpsErr = e && e.code === 1 ? "denied" : "weak"; tui();
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}
function twake() {
  try {
    if (!navigator.wakeLock || !T || !TR || TR.status === "ready" || (T.wl && !T.wl.released)) return;
    navigator.wakeLock.request("screen").then(l => { if (T && !(T.wl && !T.wl.released)) T.wl = l; else l.release(); }).catch(() => { });
  } catch (e) { }
}

// ---------- GPS-Punkt verarbeiten ----------
function tfix(pos) {
  if (!T || !TR) return;
  const c = pos.coords, f = { lat: c.latitude, lng: c.longitude, acc: c.accuracy || 999, alt: c.altitude, altAcc: c.altitudeAccuracy, spd: c.speed, w: tnow() };
  T.last = f; T.gpsErr = null; tme();
  if (TR.status !== "rec" || f.acc > 40) { tui(); return; }
  const p = [f.lat, f.lng], t = +tsecs().toFixed(1), n = TR.pts.length, alt = f.alt != null && (f.altAcc == null || f.altAcc <= 20) ? Math.round(f.alt) : null;
  const add = brk => { TR.pts.push([+f.lat.toFixed(6), +f.lng.toFixed(6), t, brk ? 1 : 0, +TR.dist.toFixed(1), alt]); TR.lastWall = f.w; if (brk) T.line.setLatLngs(tsegs()); else { const ll = T.line.getLatLngs(); if (ll.length && Array.isArray(ll[ll.length - 1])) { ll[ll.length - 1].push(L.latLng(p[0], p[1])); T.line.setLatLngs(ll); } else T.line.setLatLngs(tsegs()); } };
  if (!n || T.brk) { T.brk = false; T.altS = null; T.altRef = null; add(n > 0); tplan(p); tui(); return; }
  const prev = TR.pts[n - 1], d = tdist(prev, p), dt = Math.max(.5, (f.w - TR.lastWall) / 1000);
  if (f.spd != null && f.spd >= 0 && f.spd < .3 && d < 12) { tui(); return; }          // steht still
  if (d < Math.max(4, Math.min(f.acc, 16) * .5)) { tui(); return; }                     // Zittern des Signals
  if (d / dt > 11 && dt < 20) { tui(); return; }                                         // unmoeglicher Sprung
  const gap = dt > 25 && d > 60; if (gap) TR.gaps++;                                      // Luecke (App war im Hintergrund)
  const before = TR.dist; TR.dist += d;
  if (alt != null) {
    T.altS = T.altS == null ? alt : T.altS + .3 * (alt - T.altS);
    if (T.altRef == null) T.altRef = T.altS;
    const dz = T.altS - T.altRef; if (dz >= 3) { TR.gain += dz; T.altRef = T.altS; } else if (dz <= -3) { TR.loss -= dz; T.altRef = T.altS; }
  }
  // volle Kilometer: Zwischenzeit genau am Uebergang
  while (TR.dist >= (TR.splits.length + 1) * 1000) {
    const k = TR.splits.length + 1, fr = (k * 1000 - before) / d, tc = prev[2] + fr * (t - prev[2]), sp = tc - TR.splitStart;
    TR.splits.push(+sp.toFixed(1)); TR.splitStart = tc;
    let vs = ""; if (TR.ghost && k * 1000 <= TR.ghost.m) { const df = tc - tghostAt(TR.ghost, k * 1000); vs = Math.abs(df) < 3 ? " Gleichauf mit deinem letzten Lauf." : " " + tspoken(Math.abs(df)) + (Math.abs(df) < 60 ? " Sekunden" : "") + (df < 0 ? " vor" : " hinter") + " deinem letzten Lauf."; }
    tsay("Kilometer " + k + ". Zeit " + tspoken(tc) + ". Letzter Kilometer " + tspoken(sp) + "." + vs, 988);
  }
  add(false); tplan(p); two(); tui();
  if (gap) tfill(prev, TR.pts[TR.pts.length - 1], d, dt);
}
// ---------- Luecke fuellen: statt des geraden Strichs dem Weg folgen ----------
// Mit geplanter Route deren Abschnitt (geht ohne Netz), sonst der Weg, den der Routing-Dienst zwischen den zwei Punkten findet.
// Das ist eine Schaetzung: gemessen wurde in der Luecke nichts. Unglaubwuerdige Umwege werden verworfen, dann bleibt der gerade Strich.
function tfillPlan(a, b) {
  if (!T.dense) return null;
  const near = q => { let bi = -1, bd = 40; T.dense.forEach((c, i) => { const d = tdist(c, q); if (d < bd) { bd = d; bi = i; } }); return bi; };
  const i = near(a), j = near(b); return i >= 0 && j > i ? T.dense.slice(i + 1, j) : null;
}
async function tfill(a, b, d, dt) {
  const rec = TR; let path = tfillPlan(a, b);
  if (!path) { try { path = (await fetchRoute([[a[0], a[1]], [b[0], b[1]]], "joggen")).slice(1, -1); } catch (e) { return; } }
  if (!TR || TR !== rec || !T) return;
  const i = TR.pts.indexOf(b); if (i < 1 || TR.pts[i - 1] !== a) return;
  const mid = tsimplify(path.map(c => [c[0], c[1]]), 3).filter(c => tdist(c, a) > 3 && tdist(c, b) > 3); if (!mid.length) return;
  const all = [a, ...mid, b], cum = [0]; for (let k = 1; k < all.length; k++) cum.push(cum[k - 1] + tdist(all[k - 1], all[k]));
  const R = cum[cum.length - 1]; if (R > d * 3 + 200 || R / dt > 8) return;                // Umweg, den man in der Zeit nicht geschafft haette
  TR.pts.splice(i, 0, ...mid.map((c, k) => [+c[0].toFixed(6), +c[1].toFixed(6), +(a[2] + (b[2] - a[2]) * cum[k + 1] / R).toFixed(1), 0, 0, null]));
  TR.fill = (TR.fill || 0) + R; trecalc(); mid.forEach(c => tplan(c, true));
  T.line.setLatLngs(tsegs()); tpersist(true); tui();
}
// Strecke und Kilometerzeiten aus den Punkten neu rechnen (nach dem Einfuegen)
function trecalc() {
  let dist = 0, k = 1, start = 0; const sp = [];
  TR.pts.forEach((p, i) => {
    if (i && !p[3]) { const q = TR.pts[i - 1], d = tdist(q, p), before = dist; dist += d; while (d > 0 && dist >= k * 1000) { const tc = q[2] + (k * 1000 - before) / d * (p[2] - q[2]); sp.push(+(tc - start).toFixed(1)); start = tc; k++; } }
    p[4] = +dist.toFixed(1);
  });
  TR.dist = dist; TR.splits = sp; TR.splitStart = start;
}
// Abgleich mit der geplanten Route: besuchte Abschnitte merken, Abstand zur Route pruefen
function tplan(p, quiet) {
  if (!T.dense) return;
  const k = Math.cos(rad(p[0])); let min = 1e12;
  for (let i = 0; i < T.dense.length; i++) {
    const q = T.dense[i], dy = (q[0] - p[0]) * 110540, dx = (q[1] - p[1]) * 111320 * k, d2 = dx * dx + dy * dy;
    if (d2 < min) min = d2;
    if (d2 < 900 && !T.seen[i]) { T.seen[i] = 1; T.seenN++; }
  }
  T.offD = Math.sqrt(min);
  if (quiet) return;
  if (T.offD > 60) { T.offN++; if (T.offN === 3 && !T.offWarned) { T.offWarned = true; tsay("Du bist neben der Route.", 330); } }
  else if (T.offD < 40) { T.offN = 0; T.offWarned = false; }
  const end = T.dense[T.dense.length - 1];
  if (!T.doneSaid && T.seenN / T.dense.length > .9 && TR.dist > TR.plan.km * 900 && tdist(p, end) < 40) { T.doneSaid = true; tsay("Route geschafft. Stark.", 1175); }
}
// Ein Fehler der Karte darf die Aufzeichnung nie stoppen, darum try
function tme() {
  try {
  const f = T.last, ll = [f.lat, f.lng];
  if (!T.me) { T.acc = L.circle(ll, { radius: f.acc, color: "#3d73ff", weight: 1, opacity: .5, fillColor: "#3d73ff", fillOpacity: .12, interactive: false }).addTo(T.map); T.me = L.marker(ll, { icon: L.divIcon({ className: "me-dot", html: "<span></span>", iconSize: [0, 0] }), interactive: false }).addTo(T.map); T.map.setView(ll, 16, { animate: false }); }
  else { T.me.setLatLng(ll); T.acc.setLatLng(ll); T.acc.setRadius(Math.min(f.acc, 200)); }
  if (T.follow && !T.lockEl) T.map.panTo(ll, { animate: !reduce, duration: .6 });
  } catch (e) { console.warn("Karte", e); }
}

// ---------- Anzeige ----------
function tui() {
  if (!T || !TR) return; const E = T.els, s = tsecs(), f = T.last;
  E.dist.textContent = tkm(TR.dist); E.time.textContent = tclock(s);
  // aktuelles Tempo aus den letzten rund 40 Sekunden
  let cur = "-"; const n = TR.pts.length;
  if (TR.status === "rec" && n > 1 && s - TR.pts[n - 1][2] < 20) { let i = n - 1; while (i > 0 && !TR.pts[i][3] && TR.pts[n - 1][2] - TR.pts[i][2] < 40) i--; const dd = TR.pts[n - 1][4] - TR.pts[i][4], dt = TR.pts[n - 1][2] - TR.pts[i][2]; if (dd >= 8 && dt > 0) cur = tpace(dt / dd * 1000); }
  E.pace.textContent = cur;
  const av = TR.dist > 50 ? tpace(s / TR.dist * 1000) : "-"; E.avg.textContent = av === "-" ? av : av + " /km";
  E.gain.textContent = Math.round(TR.gain) + " m";
  const g = E.gps, txt = g.lastChild;
  if (T.gpsErr === "denied") { g.className = "tk-gps bad"; txt.textContent = "Standort nicht erlaubt"; }
  else if (!f || tnow() - f.w > 15000) { g.className = "tk-gps"; txt.textContent = f ? "GPS-Signal verloren" : "Suche GPS"; }
  else { const q = f.acc <= 12 ? "gut" : f.acc <= 40 ? "mittel" : "schwach"; g.className = "tk-gps " + (f.acc <= 12 ? "ok" : f.acc <= 40 ? "mid" : "bad"); txt.textContent = "GPS " + q + ", " + Math.round(f.acc) + " m"; }
  if (TR.plan) { const rest = Math.max(0, TR.plan.km * 1000 - TR.dist); E.rest.textContent = rest > 0 ? "noch " + tkm(rest, 1) + " km" : "Distanz erreicht"; E.pbar.style.setProperty("--p", Math.min(1, TR.dist / (TR.plan.km * 1000)).toFixed(3)); }
  if (E.gh) { const g = TR.ghost; let t = "Dein Lauf vom " + fmtDate(g.date) + ": " + tclock(g.sec); if (TR.status !== "ready" && TR.dist > 100 && TR.dist <= g.m) { const df = s - tghostAt(g, TR.dist); t = Math.abs(df) < 3 ? "Gleichauf mit deinem Lauf vom " + fmtDate(g.date) : tclock(Math.abs(df)) + (df < 0 ? " vor" : " hinter") + " deinem Lauf vom " + fmtDate(g.date); } E.gh.textContent = t; }
  if (TR.wo) {
    const w = TR.wo, st = w.steps[w.i];
    if (!st) { E.wt.textContent = "Programm geschafft"; E.wr.textContent = ""; E.wbar.style.setProperty("--p", 1); E.wn.textContent = w.name + ". Lauf locker aus und beende, wenn du magst."; E.woBox.className = "tk-plan tk-wo"; }
    else {
      const left = Math.max(0, st.m ? st.m - (TR.dist - w.d0) : st.sec - (s - w.s0)), tot = st.m || st.sec, nx = w.steps[w.i + 1];
      E.wt.textContent = st.t; E.wr.textContent = TR.status === "ready" ? wdur(st) : "noch " + (st.m ? (left >= 1000 ? tkm(left, 1) + " km" : Math.round(left) + " m") : tclock(left));
      E.wbar.style.setProperty("--p", (1 - left / tot).toFixed(3));
      E.wn.textContent = (w.steps.length > 1 ? "Schritt " + (w.i + 1) + " von " + w.steps.length + (nx ? ", danach " + nx.t + " " + wdur(nx) : ", dann geschafft") : w.name);
      E.woBox.className = "tk-plan tk-wo" + (st.k === "fast" ? " fast" : "");
    }
  }
  let hint = "";
  if (T.gpsErr === "denied") hint = "Thing darf den Standort nicht lesen. Erlaube ihn in den Einstellungen deines iPhones bei den Ortungsdiensten und öffne die App neu.";
  else if (TR.status === "ready") hint = !f ? "Warte auf das GPS-Signal. Im Freien geht es am schnellsten." : f.acc > 40 ? "Das Signal ist noch ungenau. Du kannst trotzdem starten." : "Bereit. Lass die App offen und den Bildschirm an, sonst bekommt sie kein GPS.";
  else if (TR.status === "paused") hint = "Pausiert. Zeit und Strecke stehen still.";
  else if (TR.plan && T.offWarned) hint = "Du bist " + Math.round(T.offD) + " m neben der Route.";
  E.hint.textContent = hint; E.hint.className = "tk-hint" + (TR.plan && T.offWarned && TR.status === "rec" ? " warn" : "");
  if (T.lockEl) { T.lockEl.querySelector(".lk-t").textContent = tclock(s); T.lockEl.querySelector(".lk-d").textContent = tkm(TR.dist) + " km"; }
}
const tlate = fn => { const t = Date.now(); return () => { if (Date.now() - t > 600) fn(); }; };
function tbtns() {
  const b = T.els.btns; b.textContent = "";
  T.els.x.style.visibility = TR.status === "ready" ? "visible" : "hidden";
  if (TR.status === "ready") b.append(cta("Start", "play", tstart, "tk-go"));
  else if (TR.status === "rec") b.append(h("button", { class: "btn ghost tk-go", onclick: tlock }, icon("lock-simple"), "  Sperren"), cta("Pause", "pause", tlate(tpause), "tk-go"));
  else b.append(h("button", { class: "btn danger tk-go", onclick: tfinish }, icon("stop"), "  Beenden"), cta("Weiter", "play", tlate(tresume), "tk-go"));
}
function tstart() {
  TR.status = "rec"; TR.t0 = tnow(); TR.pausedMs = 0; TR.lastWall = TR.t0;
  twake(); tsay("Los geht's." + (TR.wo && TR.wo.steps[0] ? " " + wsay(TR.wo.steps[0]) : ""), 660);
  const f = T.last; if (f && f.acc <= 40 && tnow() - f.w < 10000) tfix({ coords: { latitude: f.lat, longitude: f.lng, accuracy: f.acc, altitude: f.alt, altitudeAccuracy: f.altAcc, speed: null } });
  tpersist(true); tbtns(); tui();
}
function tpause() { TR.status = "paused"; TR.pauseAt = tnow(); try { beep(520, 90); } catch (e) { } tpersist(true); tbtns(); tui(); }
function tresume() { TR.pausedMs += tnow() - TR.pauseAt; TR.status = "rec"; T.brk = true; TR.lastWall = tnow(); twake(); tsay("Weiter.", 660); tpersist(true); tbtns(); tui(); }
function tcancel() { tclose(); TR = null; tclear(); }
function tclose() {
  if (!T) return;
  clearInterval(T.timer); try { navigator.geolocation.clearWatch(T.watch); } catch (e) { }
  document.removeEventListener("visibilitychange", T.vis); window.removeEventListener("pagehide", T.hide);
  try { if (T.wl) T.wl.release(); } catch (e) { }
  try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { }
  const o = T.o, m = T.map; o.classList.remove("in"); setTimeout(() => { try { m.remove(); } catch (e) { } o.remove(); }, reduce ? 0 : 420);
  T = null;
}
// Sperre gegen versehentliche Beruehrungen (Hosentasche, Armband): dunkler Bildschirm, nur Halten entsperrt
function tlock() {
  if (T.lockEl) return;
  let tm = 0, ok = false; const lab = h("span", {}, "Zum Entsperren halten"), btn = h("button", { class: "lk-b" }, icon("lock-simple-open"), lab);
  // Die Sperre verschwindet erst kurz nach dem Loslassen: Auf dem iPhone trifft der Klick beim Loslassen sonst den Knopf darunter.
  const open = () => { if (T && T.lockEl) { T.lockEl.remove(); T.lockEl = null; if (T.follow && T.last) T.map.setView([T.last.lat, T.last.lng], T.map.getZoom(), { animate: false }); } };   // gesperrt steht die Karte still, das spart Akku
  const up = () => { clearTimeout(tm); btn.classList.remove("hold"); if (ok) { ok = false; setTimeout(open, 350); } };
  btn.addEventListener("pointerdown", () => { ok = false; btn.classList.add("hold"); tm = setTimeout(() => { ok = true; lab.textContent = "Loslassen"; }, 900); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(e => btn.addEventListener(e, up));
  T.lockEl = h("div", { class: "tk-lock" }, h("div", { class: "lk-t" }, tclock(tsecs())), h("div", { class: "lk-d" }, tkm(TR.dist) + " km"), btn);
  T.o.append(T.lockEl);
}

// ---------- Beenden und Zusammenfassung ----------
// ---------- Training mit Ansage: Schritte nach Zeit oder Strecke ----------
const wdur = st => st.m ? (st.m >= 1000 ? fmtN(st.m / 1000, st.m % 1000 ? 1 : 0) + " km" : st.m + " m") : (st.sec >= 60 ? (st.sec % 60 ? tclock(st.sec) + " min" : st.sec / 60 + " min") : st.sec + " s");
const wsay = st => st.t + ". " + (st.m ? (st.m >= 1000 ? fmtN(st.m / 1000, st.m % 1000 ? 1 : 0) + " Kilometer" : st.m + " Meter") : (st.sec >= 60 ? Math.floor(st.sec / 60) + (st.sec < 120 ? " Minute" : " Minuten") + (st.sec % 60 ? " " + st.sec % 60 : "") : st.sec + " Sekunden")) + ".";
function two() {
  const w = TR && TR.wo; if (!w || !T || TR.status !== "rec" || w.i >= w.steps.length) return;
  const st = w.steps[w.i], s = tsecs(), el = s - w.s0, dd = TR.dist - w.d0, left = st.m ? st.m - dd : st.sec - el;
  if (!w.pre && left > 0 && (st.m ? (st.m >= 3000 ? left <= 1000 : st.m >= 600 && left <= 200) : st.sec >= 60 && left <= 10)) { w.pre = true; tsay(st.m ? (st.m >= 3000 ? "Noch ein Kilometer." : "Noch 200 Meter.") : "Noch 10 Sekunden.", 740); }
  if (left > 0) return;
  w.res.push({ k: st.k, t: st.t, sec: Math.round(el), m: Math.round(dd) });
  w.i++; w.s0 = st.sec ? w.s0 + st.sec : s; w.d0 = TR.dist; w.pre = false;
  const nx = w.steps[w.i];
  tsay(nx ? wsay(nx) : (w.steps.length > 1 ? "Programm geschafft. Stark." : "Ziel erreicht. Stark."), nx && nx.k === "fast" ? 1175 : 660); tpersist(true);
}
// ---------- Gegen dich selbst: letzter aufgezeichneter Lauf auf derselben Route ----------
function tghost(plan) {
  try {
    const c = store.of("run").filter(r => r.data.gps && r.data.plan && r.data.plan.name === (plan.name || "Route") && Math.abs(r.data.plan.km - plan.km) < plan.km * .1 && r.data.plan.done >= 80 && num(r.data.km) >= 1 && r.data.sec > 0)
      .sort((a, b) => (b.data.at || "").localeCompare(a.data.at || ""))[0];
    if (!c) return null; const d = c.data, cum = [0]; (d.splits || []).forEach(x => cum.push(cum[cum.length - 1] + x));
    return { date: d.date, m: Math.round(num(d.km) * 1000), sec: d.sec, cum };
  } catch (e) { return null; }
}
// Zeit des frueheren Laufs bei m Metern (zwischen den Kilometerzeiten gleichmaessig verteilt)
function tghostAt(g, m) {
  if (m >= g.m) return g.sec;
  const k = Math.min(Math.floor(m / 1000), g.cum.length - 1), a = g.cum[k], full = k + 1 < g.cum.length, b = full ? g.cum[k + 1] : g.sec, end = full ? (k + 1) * 1000 : g.m;
  return a + (b - a) * (m - k * 1000) / Math.max(1, end - k * 1000);
}
// Vergleich fuer die Zusammenfassung: Zeit bei der gemeinsamen Strecke
function tvs(sec) {
  const g = TR.ghost; if (!g || TR.dist < g.m * .9) return null;
  let mine = sec, at = TR.dist; if (TR.dist > g.m) { const p = TR.pts.find(x => x[4] >= g.m); if (p) { mine = p[2]; at = g.m; } }
  return { date: g.date, diff: Math.round(mine - tghostAt(g, at)) };
}
function trackData() {
  const sec = tsecs(), end = TR.status === "rec" ? tnow() : TR.pauseAt, pts = TR.pts;
  const alts = pts.filter(p => p[5] != null), N = 60, alt = [];
  if (alts.length >= 10) for (let i = 0; i < N; i++) alt.push(alts[Math.round(i * (alts.length - 1) / (N - 1))][5]);
  return { date: ymd(new Date(TR.t0)), type: TR.type, km: +(TR.dist / 1000).toFixed(2), min: +(sec / 60).toFixed(1), feel: "4", note: "", gps: 1, sec: Math.round(sec), el: Math.round((end - TR.t0) / 1000),
    gain: Math.round(TR.gain), loss: Math.round(TR.loss), splits: TR.splits.map(Math.round), last: +(sec - TR.splitStart).toFixed(0), track: tsegs().map(s => tenc(tsimplify(s, 3))).join(" "), alt, at: new Date(TR.t0).toISOString(),
    fill: Math.round(TR.fill || 0), plan: TR.plan ? { name: TR.plan.name, km: +TR.plan.km.toFixed(2), done: T && T.dense ? Math.round(T.seenN / T.dense.length * 100) : 0 } : null, gaps: TR.gaps,
    wo: TR.wo ? { key: TR.wo.key, name: TR.wo.name, n: TR.wo.steps.length, done: TR.wo.i, res: TR.wo.res.filter(r => r.k === "fast").slice(0, 40) } : null, ps: TR.wo && TR.wo.ps || null, vs: tvs(sec) };
}
function tfinish() {
  if (!T || !TR) return;
  if (TR.status === "rec") tpause();
  const data = trackData(), plan = TR.plan ? TR.plan.coords : null;
  tpersist(true); tclose();
  runView(data, { fresh: true, plan });
}
const runPoints = d => 20 + Math.round(num(d.km) * 15) + Math.round((d.gain || 0) / 10);
// schnellste n Kilometer am Stueck: aus den Kilometerzeiten, bei Eintraegen von Hand aus dem Schnitt
function runBest(d, n) {
  const sp = d.splits || []; let b = 0;
  for (let i = 0; i + n <= sp.length; i++) { let s = 0; for (let j = i; j < i + n; j++) s += sp[j]; if (!b || s < b) b = s; }
  if (!b && !d.gps && num(d.km) >= n && num(d.min) > 0) b = num(d.min) * 60 * n / num(d.km);
  return Math.round(b);
}
function runRecords(list) {
  const r = { longest: 0, pace: 0, km: 0, gain: 0, k5: 0, k10: 0 };
  list.forEach(x => { const d = x.data || x; [5, 10].forEach(n => { const b = runBest(d, n); if (b && (!r["k" + n] || b < r["k" + n])) r["k" + n] = b; }); });
  list.forEach(x => { const d = x.data || x, k = num(d.km), m = num(d.min); r.longest = Math.max(r.longest, k); if (k >= 1 && m > 0) { const p = m * 60 / k; if (!r.pace || p < r.pace) r.pace = p; } (d.splits || []).forEach(s => { if (s > 0 && (!r.km || s < r.km)) r.km = s; }); r.gain = Math.max(r.gain, d.gain || 0); });
  return r;
}
// Gespeicherte Strecke: Stuecke durch Leerzeichen getrennt (alte Eintraege: ein Stueck)
const tsegdec = track => track ? track.split(" ").filter(Boolean).map(tdec) : [];
function runThumb(track, size) {
  const segs = tsegdec(track), pts = segs.flat(), s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 100 100"); s.setAttribute("class", "rth"); if (size) { s.style.width = size + "px"; s.style.height = size + "px"; }
  if (pts.length < 2) return s;
  const k = Math.cos(rad(pts[0][0])); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const xys = segs.map(g => g.map(p => { const x = p[1] * k, y = -p[0]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); return [x, y]; }));
  const sc = 76 / Math.max(x1 - x0, y1 - y0, 1e-9), ox = (100 - (x1 - x0) * sc) / 2, oy = (100 - (y1 - y0) * sc) / 2;
  xys.forEach(xy => { const pl = document.createElementNS(s.namespaceURI, "polyline"); pl.setAttribute("points", xy.map(p => ((p[0] - x0) * sc + ox).toFixed(1) + "," + ((p[1] - y0) * sc + oy).toFixed(1)).join(" ")); s.append(pl); });
  return s;
}
// Zusammenfassung: direkt nach der Aufnahme (fresh, mit Speichern) oder spaeter aus dem Journal (run = gespeicherter Eintrag)
function runView(d, opt) {
  opt = opt || {};
  const o = growthOverlay(), body = h("div", { class: "gp-in" }); o.append(body);
  const segs = tsegdec(d.track), pts = segs.flat(), secs = d.sec || Math.round(num(d.min) * 60), km = num(d.km);
  const others = store.of("run").filter(r => !opt.run || r.id !== opt.run.id), rec = runRecords(others), tags = [];
  if (others.length && km >= .5) {
    if (km > rec.longest) tags.push("Längste Strecke");
    if (km >= 1 && secs > 0 && rec.pace && secs / km < rec.pace) tags.push("Schnellstes Tempo");
    const bk = Math.min(...(d.splits && d.splits.length ? d.splits : [Infinity])); if (isFinite(bk) && rec.km && bk < rec.km) tags.push("Schnellster Kilometer");
    if ((d.gain || 0) >= 30 && d.gain > rec.gain) tags.push("Meiste Höhenmeter");
    [5, 10].forEach(n => { const b = runBest(d, n); if (b && rec["k" + n] && b < rec["k" + n]) tags.push("Schnellste " + n + " km"); });
  }
  const wres = ((d.wo && d.wo.res) || []).filter(r => r.m > 30 && r.sec > 0).map(r => ({ p: r.sec / r.m * 1000 })), wfast = Math.min(...wres.map(r => r.p));
  const mapEl = h("div", { class: "sum-map" });
  const sp = (d.splits || []).slice(), restKm = km - sp.length;
  const rows = sp.map((s, i) => ({ l: String(i + 1), s, p: s }));
  if (restKm > .05 && d.last > 0) rows.push({ l: fmtN(restKm, 2), s: d.last, p: d.last / restKm });
  const fast = Math.min(...rows.map(r => r.p));
  const f = { type: h("select", {}, ["Joggen", "Wandern", "Gehen", "Radfahren", "Anderes"].map(t => h("option", { selected: t === d.type }, t))), feel: h("select", {}, [["5", "Sehr gut"], ["4", "Gut"], ["3", "Mittel"], ["2", "Schwer"], ["1", "Schlecht"]].map(([v, t]) => h("option", { value: v, selected: v === String(d.feel || "4") }, t))), note: h("textarea", { placeholder: "Notizen: Wetter, Strecke, wie fühlte es sich an?" }, d.note || "") };
  const lab = (t, el) => h("div", { class: "f" }, h("label", {}, t), el);
  let elev = null;
  if (d.alt && d.alt.length > 5) { const lo = Math.min(...d.alt), hi = Math.max(...d.alt); if (hi - lo >= 8) { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 300 70"); s.setAttribute("preserveAspectRatio", "none"); s.setAttribute("class", "elev"); const P = d.alt.map((a, i) => (i * 300 / (d.alt.length - 1)).toFixed(1) + "," + (64 - (a - lo) / (hi - lo) * 56).toFixed(1)); s.innerHTML = '<polygon points="0,70 ' + P.join(" ") + ' 300,70"/><polyline points="' + P.join(" ") + '"/>'; elev = h("div", {}, h("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap" }, h("span", { class: "t" }, "Höhenprofil"), h("span", { class: "m", style: "margin:0" }, lo + " bis " + hi + " m")), s); } }
  const when = d.at ? new Date(d.at).toLocaleString("de-CH", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : fmtDate(d.date);
  const back = () => { o.close(); setTimeout(() => { if (TR && !T) trackOpen(null, true); }, reduce ? 0 : 420); };
  const discard = () => { if (confirm("Aufnahme wirklich verwerfen? Sie wird nicht gespeichert.")) { tclear(); TR = null; o.close(); } };
  let saving = false;
  const save = () => { if (saving) return; saving = true; act(async () => { try { await store.add("run", { ...d, type: f.type.value, feel: f.feel.value, note: f.note.value.trim() }); } catch (e) { saving = false; throw e; } tclear(); TR = null; o.close(); toast("Tour gespeichert"); tab = "journal"; syncNav(); show(true); }); };
  body.append(...[
    opt.fresh ? null : h("button", { class: "btn ghost sm gp-x", onclick: () => o.close() }, icon("x"), "Schliessen"),
    h("div", { class: "plabel", style: "margin-top:" + (opt.fresh ? "8px" : "0") }, when),
    h("h1", {}, opt.fresh ? "Geschafft" : d.type),
    tags.length ? h("div", { class: "chips", style: "margin:0 0 6px" }, ...tags.map(t => h("span", { class: "chip p" }, "Neuer Rekord: " + t))) : null,
    pts.length > 1 ? mapEl : null,
    h("div", { class: "card stat sum" }, stat(km, "Kilometer", 2), h("div", {}, h("b", {}, tclock(secs)), h("span", {}, "Zeit")), h("div", {}, h("b", {}, km > .05 && secs ? tpace(secs / km) : "-"), h("span", {}, "Tempo /km")),
      stat(d.gain || 0, "m Aufstieg"), rows.length && sp.length ? h("div", {}, h("b", {}, tpace(Math.min(...sp))), h("span", {}, "schnellster km")) : null, d.el && d.el - secs > 20 ? h("div", {}, h("b", {}, tclock(d.el)), h("span", {}, "mit Pausen")) : null),
    opt.fresh ? h("div", { class: "card item" }, h("div", {}, h("div", { class: "t" }, "+" + runPoints(d) + " Punkte"), h("div", { class: "m" }, "Zählt für deinen Gipfel, deine Serie und die Abzeichen, sobald du speicherst.")), icon("mountains")) : null,
    wres.length || d.wo ? h("div", { class: "card" }, h("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap" }, h("span", { class: "t" }, d.wo.name), h("span", { class: "m", style: "margin:0;white-space:nowrap" }, d.wo.done >= d.wo.n ? "geschafft" : d.wo.done + " von " + d.wo.n + " Schritten")),
      wres.length ? h("div", { class: "spl", style: "margin-top:10px" }, ...wres.map((r, i) => h("div", { class: r.p === wfast && wres.length > 1 ? "best" : "" }, h("span", {}, String(i + 1)), h("i", {}, h("u", { style: "width:" + Math.max(12, Math.round(wfast / r.p * 100)) + "%" })), h("b", {}, tpace(r.p))))) : null,
      wres.length ? h("div", { class: "m", style: "margin-top:10px" }, "Tempo pro Kilometer in den schnellen Abschnitten.") : null) : null,
    d.vs ? h("div", { class: "card item" }, h("div", {}, h("div", { class: "t" }, Math.abs(d.vs.diff) < 3 ? "Gleich schnell wie beim letzten Mal" : tclock(Math.abs(d.vs.diff)) + (d.vs.diff < 0 ? " schneller" : " langsamer") + " als beim letzten Mal"), h("div", { class: "m" }, "Verglichen mit deinem Lauf vom " + fmtDate(d.vs.date) + " auf dieser Route.")), icon(d.vs.diff < 0 ? "trend-up" : "timer")) : null,
    d.plan ? h("div", { class: "card" }, h("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap" }, h("span", { class: "t" }, d.plan.name), h("span", { class: "m", style: "margin:0;white-space:nowrap" }, d.plan.done + " % abgelaufen")), h("div", { class: "bar" }, h("i", { style: "--p:" + (d.plan.done / 100).toFixed(2) })), h("div", { class: "m" }, "Geplant waren " + fmtN(d.plan.km, 1) + " km.")) : null,
    rows.length ? h("h2", {}, "Kilometer") : null,
    rows.length ? h("div", { class: "card" }, h("div", { class: "spl" }, ...rows.map(r => h("div", { class: r.p === fast && rows.length > 1 ? "best" : "" }, h("span", {}, r.l), h("i", {}, h("u", { style: "width:" + Math.max(12, Math.round(fast / r.p * 100)) + "%" })), h("b", {}, tpace(r.p))))), h("div", { class: "m", style: "margin-top:10px" }, "Zeit pro Kilometer. Je länger der Balken, desto schneller.")) : null,
    elev ? h("div", { class: "card" }, elev) : null,
    d.gaps ? h("div", { class: "m", style: "margin:14px 2px 0" }, "Hinweis: " + d.gaps + (d.gaps === 1 ? " Lücke" : " Lücken") + " im GPS. Die App war zwischendurch im Hintergrund oder der Bildschirm aus, " + (d.fill ? "dort hat Thing " + fmtN(d.fill / 1000, 1) + " km entlang der Wege ergänzt. Das ist geschätzt, nicht gemessen." : "dort ist die Strecke gerade verbunden.")) : null,
    opt.fresh ? h("h2", {}, "Eintrag") : null,
    opt.fresh ? h("div", { class: "card" }, h("div", { class: "row" }, lab("Art", f.type), lab("Gefühl", f.feel)), h("div", { style: "margin-top:12px" }, f.note),
      h("div", { class: "row", style: "margin-top:16px;justify-content:space-between" }, cta("Speichern", "check", save), h("button", { class: "btn danger sm", onclick: discard }, icon("trash"), "  Verwerfen")),
      h("div", { style: "margin-top:14px" }, h("button", { class: "btn ghost sm", onclick: back }, icon("arrow-u-up-left"), "  Doch noch nicht fertig, weiter aufzeichnen"))) : null,
    !opt.fresh && d.note ? h("div", { class: "card" }, h("div", { class: "m", style: "font-size:15px;color:var(--text)" }, d.note)) : null,
    !opt.fresh && pts.length > 1 ? h("div", { style: "margin-top:20px" }, h("button", { class: "btn ghost sm", onclick: () => gpx({ coords: pts.map(p => [p[0], p[1], 0]) }, d.type + " " + d.date) }, icon("download-simple"), "  Als GPX")) : null,
    h("div", { style: "height:40px" })].filter(Boolean));
  requestAnimationFrame(() => { body.querySelectorAll(".reveal").forEach(e => e.classList.add("in-view")); body.querySelectorAll("[data-count]").forEach(countUp); });
  if (pts.length > 1) setTimeout(() => {
    if (!mapEl.isConnected) return;
    const m = L.map(mapEl, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false });
    mapTiles(m, false);
    if (opt.plan) L.polyline(opt.plan, { color: "#cfe0ff", weight: 5, opacity: .4, className: "plan-line" }).addTo(m);
    const line = L.polyline(segs, { color: "#3d73ff", weight: 5, lineCap: "round", lineJoin: "round" }).addTo(m);
    m.fitBounds(line.getBounds(), { padding: [26, 26], animate: false });
    L.marker(pts[0], { icon: dot(), interactive: false }).addTo(m);
    L.marker(pts[pts.length - 1], { icon: L.divIcon({ className: "end-dot", html: "<span></span>", iconSize: [0, 0] }), interactive: false }).addTo(m);
    const prev = o.close; o.close = () => { try { m.remove(); } catch (e) { } prev(); };
  }, reduce ? 60 : 480);
}

// Unterbrochene Aufnahme nach dem Start der App wieder aufnehmen
function trackRestore() {
  let s = null; try { s = JSON.parse(localStorage.getItem(TKEY) || "null"); } catch (e) { }
  if (!s || !s.t0 || !s.pts || (s.status !== "rec" && s.status !== "paused")) return;
  if (tnow() - (s.savedAt || 0) > 12 * 3600 * 1000 && s.dist < 100) { tclear(); return; }
  if (s.status === "rec") { s.status = "paused"; s.pauseAt = s.savedAt || tnow(); }
  TR = s; trackOpen(null, true); toast("Aufnahme wiederhergestellt");
}
