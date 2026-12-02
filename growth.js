// Growth: Kraft in Stufen (Calisthenics bis Einzelhantel), Mobilitaet, gefuehrter Timer
let gtab = "kraft";
const GEQ = [["bar", "Klimmzugstange", "Klimmzüge, Hang-Übungen"], ["db", "Eine Kurzhantel", "Rudern, Beugen, Schulterdrücken"], ["stuhl", "Stuhl, Bank oder Treppenstufe", "Schräge Liegestütze, Step-ups"], ["wand", "Freie Wand", "Handstand-Übung"]];
let GS = null;

function gstate() {
  if (GS) return GS;
  const r = store.of("gstate")[0];
  const d = r ? r.data : {};
  GS = { id: r && r.id, lvl: d.lvl || {}, tgt: d.tgt || {}, eq: d.eq || { bar: false, db: true, stuhl: true, wand: true }, warm: d.warm !== false, cool: d.cool !== false };
  return GS;
}
async function gsave() {
  const s = gstate();
  const d = { lvl: s.lvl, tgt: s.tgt, eq: s.eq, warm: s.warm, cool: s.cool };
  if (s.id) await store.update(s.id, d); else { const r = await store.add("gstate", d); s.id = r.id; }
}
const GX = id => GROWTH.ex[id];
const gAvail = t => t.levels.filter(id => GROWTH.ex[id].equip === "boden" || gstate().eq[GROWTH.ex[id].equip]);
function gLevel(t) {
  const l = gAvail(t); if (!l.length) return null;
  const i = Math.min(gstate().lvl[t.id] || 0, l.length - 1);
  return { id: l[i], i, n: l.length, list: l };
}
function gTarget(e) {
  const r = e.reps || e.hold; const t = gstate().tgt[e.id];
  return Math.max(r[0], Math.min(r[1], t || r[0]));
}
const gRange = e => { const r = e.reps || e.hold; return (e.reps ? r[0] + " bis " + r[1] + " Wdh." : r[0] + " bis " + r[1] + " Sek.") + (e.side ? " pro Seite" : ""); };
const gTempo = id => ({ Pullups: 4, "Chin-Up": 4, "Wide-Grip_Rear_Pull-Up": 4, Butt_Lift_Bridge: 2, Russian_Twist: 1.5 })[id] || 3;
const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

// ---------- Ton, Vibration ----------
let AC;
function beep(f, ms, v) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.frequency.value = f || 880; g.gain.value = v || .09; o.connect(g); g.connect(AC.destination); o.start();
    g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + (ms || 120) / 1000); o.stop(AC.currentTime + (ms || 120) / 1000 + .03);
  } catch (e) { }
  if (navigator.vibrate && (f || 880) >= 880) navigator.vibrate(25);
}

// ---------- Bausteine ----------
function gimgs(e, side) {
  if (side) return h("div", { class: "figbox pair" }, Fig.static(e.id, e, "start"), Fig.static(e.id, e, "end"));
  return h("div", { class: "figbox" }, Fig.live(e.id, e, e.reps ? gTempo(e.id) * 1000 : 4200));
}
const gthumb = e => h("div", { class: "gth" }, Fig.static(e.id, e, "end"));
function gchips(e) {
  return h("div", { class: "chips" }, ...e.prim.map(m => h("span", { class: "chip p" }, m)), ...e.sec.map(m => h("span", { class: "chip" }, m)));
}
function gsecs(items) {
  let s = 0;
  items.forEach(it => {
    const e = it.ex, sd = e.side ? 2 : 1;
    const work = e.reps ? it.target * gTempo(e.id) + 8 : (e.hold ? (e.kind === "m" ? e.hold[0] : it.target) : 30) + 4;
    s += it.sets * sd * work + (it.sets - 1) * it.rest + 20;
  });
  return s;
}
function gplan(prog) {
  const st = gstate(), items = [];
  const mob = id => ({ ex: GX(id), sets: 1, target: GX(id).hold[0], rest: 6, kind: "m" });
  if (st.warm) GROWTH.warmup.forEach(id => items.push(mob(id)));
  prog.tracks.forEach(tid => {
    const t = GROWTH.tracks.find(x => x.id === tid), L = gLevel(t); if (!L) return;
    const e = GX(L.id);
    items.push({ ex: e, sets: 3, target: gTarget(e), rest: e.rest, kind: "s", track: tid });
  });
  if (st.cool) GROWTH.flows.find(f => f.id === "nach").items.slice(0, 5).forEach(id => items.push(mob(id)));
  return items;
}

// ---------- Hauptansicht ----------
function viewGrowth() {
  const st = gstate();
  const wk = weekStart();
  const sess = store.of("gsess").filter(r => r.data.date >= wk);
  const seg = (id, label) => h("button", { class: gtab === id ? "on" : "", onclick: () => { gtab = id; rerender(); } }, label);
  mainEl.append(
    h("h1", {}, "Growth"),
    h("div", { class: "stat card" }, stat(sess.length, "Einheiten diese Woche"), stat(sess.reduce((s, r) => s + (r.data.mins || 0), 0), "Minuten"), stat(store.of("gsess").length, "gesamt")),
    h("div", { class: "seg" }, seg("kraft", "Kraft"), seg("mob", "Mobilität"), seg("lib", "Übungen"))
  );
  if (gtab === "kraft") growthKraft(); else if (gtab === "mob") growthMob(); else growthLib();
}

function growthKraft() {
  const st = gstate();
  mainEl.append(h("h2", {}, "Einheit starten"));
  GROWTH.programs.forEach(p => {
    const items = gplan(p), min = Math.round(gsecs(items) / 60);
    mainEl.append(h("div", { class: "card item" },
      h("div", {}, h("div", { class: "t" }, p.label), h("div", { class: "m" }, p.sub.split(",")[0] + ", rund " + min + " Minuten")),
      cta("Start", "play", () => growthPlayer(p.label, gplan(p), "kraft"), "sm")));
  });
  mainEl.append(h("h2", {}, "Deine Stufen"));
  GROWTH.tracks.forEach(t => {
    const L = gLevel(t); if (!L) return;
    const e = GX(L.id), tg = gTarget(e);
    mainEl.append(h("div", { class: "card item gl", onclick: () => growthDetail(e.id, t) },
      h("div", { class: "grow" }, gthumb(e),
        h("div", {}, h("div", { class: "m", style: "margin:0" }, t.label + "  Stufe " + (L.i + 1) + " von " + L.n), h("div", { class: "t" }, e.name),
          h("div", { class: "m" }, "Ziel heute: 3 mal " + tg + (e.reps ? " Wdh." : " Sek.") + (e.side ? " pro Seite" : "")))),
      h("div", { class: "dots" }, ...L.list.map((_, k) => h("i", { class: k < L.i ? "d" : k === L.i ? "c" : "" })))));
  });
  mainEl.append(h("h2", {}, "Ausrüstung"),
    h("div", { class: "card" }, ...GEQ.map(([k, l, s]) => h("label", { class: "chk" },
      h("input", { type: "checkbox", checked: !!st.eq[k], onchange: e => act(async () => { st.eq[k] = e.target.checked; await gsave(); setTimeout(rerender, reduce ? 0 : 300); }) }),
      h("span", { class: "n" }, l, h("div", { class: "m" }, s)))),
      h("label", { class: "chk" }, h("input", { type: "checkbox", checked: st.warm, onchange: e => act(async () => { st.warm = e.target.checked; await gsave(); rerender(); }) }), h("span", { class: "n" }, "Aufwärmen vorher", h("div", { class: "m" }, "Rund 3 Minuten Gelenke mobilisieren"))),
      h("label", { class: "chk" }, h("input", { type: "checkbox", checked: st.cool, onchange: e => act(async () => { st.cool = e.target.checked; await gsave(); rerender(); }) }), h("span", { class: "n" }, "Dehnen danach", h("div", { class: "m" }, "Fünf Dehnungen à 30 bis 40 Sekunden")))),
    h("h2", {}, "So wächst es mit"),
    h("div", { class: "card" }, h("div", { class: "m" },
      "Jede Übung hat einen Wiederholungs- oder Sekundenbereich. Schaffst du in allen drei Sätzen das Ziel, steigt das Ziel nächstes Mal um eine Wiederholung oder fünf Sekunden. Erreichst du die obere Grenze, steigst du automatisch auf die nächste, schwerere Übung der Reihe auf. Schaffst du das untere Ende nicht, gehst du eine Stufe zurück.\n\n" +
      "Pausen: Studien zeigen, dass 2 bis 3 Minuten Pause bei schweren Mehrgelenk-Übungen mehr Kraft und Muskelaufbau bringen als 1 Minute. Deshalb sind die Pausen hier je nach Übung zwischen 45 Sekunden (Rumpf, leichte Übungen) und 150 Sekunden (Klimmzüge, Handstand) abgestimmt."))
  );
}

function growthMob() {
  mainEl.append(h("h2", {}, "Flows"));
  GROWTH.flows.forEach(f => {
    const items = f.items.map(id => ({ ex: GX(id), sets: 1, target: GX(id).hold[0], rest: 6, kind: "m" }));
    mainEl.append(h("div", { class: "card item" },
      h("div", {}, h("div", { class: "t" }, f.label), h("div", { class: "m" }, f.sub)),
      cta("Start", "play", () => growthPlayer(f.label, items, "mob"), "sm")));
  });
  mainEl.append(h("h2", {}, "Einzelne Dehnungen"));
  Object.values(GROWTH.ex).filter(e => e.kind === "m").forEach(e => mainEl.append(growthRow(e)));
  mainEl.append(h("h2", {}, "Warum Mobilität"),
    h("div", { class: "card" }, h("div", { class: "m" },
      "Dehnen über mindestens 30 Sekunden pro Muskel verbessert die Beweglichkeit nachweislich, und regelmässiges Dehnen über mehrere Wochen bringt dauerhaft mehr Bewegungsumfang. Für einen echten Effekt sind etwa 5 bis 10 Minuten täglich oder 3 bis 5 mal pro Woche sinnvoll. Dynamische Bewegungen (Kreisen, Katze und Kuh) sind besser vor dem Training, ruhiges Halten besser danach.")));
}

function growthLib() {
  GROWTH.tracks.forEach(t => {
    mainEl.append(h("h2", {}, t.label + ", " + t.areas));
    t.levels.forEach(id => { const e = GX(id); mainEl.append(growthRow(e, t)); });
  });
}
function growthRow(e, t) {
  return h("div", { class: "card item gl", onclick: () => growthDetail(e.id, t) },
    h("div", { class: "grow" }, gthumb(e), h("div", {}, h("div", { class: "t" }, e.name), h("div", { class: "m" }, gRange(e) + ", Pause " + (e.kind === "m" ? "kurz" : e.rest + " Sek.")))),
    icon("caret-right"));
}

// ---------- Detail ----------
function growthOverlay() {
  const o = h("div", { class: "gp" });
  document.body.append(o);
  requestAnimationFrame(() => o.classList.add("in"));
  o.close = () => { o.classList.remove("in"); setTimeout(() => o.remove(), reduce ? 0 : 400); };
  return o;
}
function growthDetail(id, t) {
  const e = GX(id), o = growthOverlay();
  const body = h("div", { class: "gp-in" },
    h("button", { class: "btn ghost sm gp-x", onclick: () => o.close() }, icon("x"), "Schliessen"),
    h("h1", {}, e.name),
    gimgs(e),
    h("div", { class: "cap one" }, "Blau markiert: hier arbeitet es hauptsächlich"),
    gimgs(e, true),
    h("div", { class: "cap" }, h("span", {}, "Start"), h("span", {}, "Ende")),
    e.note ? h("div", { class: "m" }, e.note) : null,
    h("h2", {}, "Wo es hilft"), h("div", { class: "m", style: "font-size:15px;color:var(--text)" }, e.benefit), gchips(e),
    h("h2", {}, "So geht es"),
    h("ol", { class: "steps" }, ...e.steps.map(s => h("li", {}, s))),
    h("h2", {}, "Richtwerte"),
    h("div", { class: "m", style: "font-size:15px;color:var(--text)" }, gRange(e) + (e.kind === "s" ? ", 3 Sätze, " + e.rest + " Sekunden Pause" : "")));
  if (t) {
    body.append(h("h2", {}, "Reihe " + t.label), h("div", { class: "ladder" }, ...t.levels.map((l, k) => h("div", { class: l === id ? "on" : "", onclick: () => { o.close(); setTimeout(() => growthDetail(l, t), 300); } }, h("b", {}, k + 1), GX(l).name))));
    const L = gLevel(t);
    if (L && L.id !== id && gAvail(t).includes(id)) body.append(h("div", { style: "margin-top:20px" }, cta("Hier einsteigen", "arrow-up", () => act(async () => { gstate().lvl[t.id] = gAvail(t).indexOf(id); await gsave(); o.close(); rerender(); toast("Stufe gesetzt"); }), "ghost")));
  }
  body.append(h("div", { style: "height:40px" }));
  o.append(body);
}

// ---------- Gefuehrter Timer ----------
function growthPlayer(title, items, mode) {
  if (!items.length) return;
  const o = growthOverlay();
  const steps = [];
  items.forEach((it, ii) => {
    const sides = it.ex.side ? [1, 2] : [0];
    for (let s = 1; s <= it.sets; s++) {
      sides.forEach((sd, k) => { steps.push({ t: "work", it, ii, s, sd }); if (k < sides.length - 1) steps.push({ t: "switch", it, ii, s, sd: 2, dur: 6 }); });
      if (s < it.sets) steps.push({ t: "rest", it, ii, s, dur: it.rest, nxt: it, ns: s + 1 });
    }
    if (ii < items.length - 1) steps.push({ t: "rest", it, ii, s: it.sets, dur: it.kind === "m" ? 6 : Math.max(25, Math.min(it.rest, 60)), nxt: items[ii + 1], ns: 1, next: true });
  });
  const results = {}; // exId -> [Werte]
  let idx = -1, t0 = 0, paused = false, pa = 0, extra = 0, lastSec = -1, lastRep = -1, val = 0, tm = null, wl = null, ready = 0, started = Date.now();
  const R = {}; // Referenzen zum Aktualisieren

  function intro() {
    o.textContent = "";
    o.append(h("div", { class: "gp-in" },
      h("button", { class: "btn ghost sm gp-x", onclick: () => o.close() }, icon("x"), "Abbrechen"),
      h("h1", {}, title),
      h("div", { class: "m" }, "Rund " + Math.round(gsecs(items) / 60) + " Minuten, " + items.length + " Übungen. Ton und Vibration melden Start, Seitenwechsel und Pausenende. Der Bildschirm bleibt an."),
      h("div", { class: "ladder pl" }, ...items.map((it, k) => h("div", {}, h("b", {}, k + 1), it.ex.name, h("span", { class: "m" }, it.kind === "m" ? gRange(it.ex) : it.sets + " x " + it.target + (it.ex.reps ? " Wdh." : " Sek."))))),
      h("div", { style: "margin-top:26px" }, cta("Los geht's", "play", () => { beep(660, 80); try { navigator.wakeLock && navigator.wakeLock.request("screen").then(l => wl = l).catch(() => { }); } catch (e) { } next(); }))));
  }
  function next() { idx++; if (idx >= steps.length) return finish(); lastSec = -1; lastRep = -1; extra = 0; paused = false; ready = idx === 0 ? 4000 : 0; t0 = Date.now(); draw(); tick(); }

  function draw() {
    const st = steps[idx], e = st.it.ex;
    o.textContent = ""; clearInterval(tm); tm = setInterval(tick, 100);
    const isRest = st.t === "rest", isSw = st.t === "switch";
    const showEx = isRest ? st.nxt.ex : e;
    const hold = !!e.hold;
    if (st.t === "work") val = st.it.target;
    const label = isRest ? (st.next ? "Nächste Übung" : "Pause") : isSw ? "Seite wechseln" : (e.kind === "m" ? "Dehnen" : "Satz " + st.s + " von " + st.it.sets);
    const sideTxt = st.t === "work" && e.side ? (st.sd === 1 ? "Erste Seite" : "Zweite Seite") : "";
    R.big = h("div", { class: "big" }); R.sub = h("div", { class: "subt" });
    R.arc = h("circle", { cx: 110, cy: 110, r: 100, class: "arc" }); R.arc.setAttribute("stroke-dasharray", "628.3"); R.arc.setAttribute("stroke-dashoffset", "628.3");
    const ring = h("div", { class: "ring" });
    ring.innerHTML = '<svg viewBox="0 0 220 220"><circle cx="110" cy="110" r="100" class="trk"/></svg>';
    ring.querySelector("svg").append(R.arc); ring.append(R.big, R.sub);
    R.pause = h("button", { class: "btn ghost sm", onclick: togglePause }, icon("pause"), "Pause");
    const skip = h("button", { class: "btn ghost sm", onclick: () => { st.t === "work" ? endWork(true) : next(); } }, icon("skip-forward"), st.t === "work" ? "Fertig" : "Weiter");
    const stepper = (st.t === "work" && e.reps) ? h("div", { class: "stp" }, h("button", { onclick: () => { val = Math.max(0, val - 1); R.v.textContent = val; } }, "-"), h("div", {}, h("b", {}, R.v = h("span", {}, String(val))), h("span", {}, "Wiederholungen")), h("button", { onclick: () => { val++; R.v.textContent = val; } }, "+")) : null;
    const plusBtn = isRest ? h("button", { class: "btn ghost sm", onclick: () => { extra += 15000; beep(520, 60); } }, icon("plus"), "15 Sek.") : null;
    const doneBtn = (st.t === "work" && e.reps) ? cta("Satz fertig", "check", () => endWork(true)) : null;
    o.append(h("div", { class: "gp-in play" },
      h("div", { class: "ptop" }, h("button", { class: "btn ghost sm", onclick: quit }, icon("x")), h("div", { class: "pbar" }, h("i", { style: "transform:scaleX(" + (idx / steps.length) + ")" })), h("span", { class: "m" }, (idx + 1) + "/" + steps.length)),
      h("div", { class: "plabel" }, label + (sideTxt ? "  |  " + sideTxt : "")),
      h("div", { class: "pname" }, isRest ? (st.next ? showEx.name : "Gleich: " + showEx.name) : isSw ? showEx.name : e.name),
      gimgs(showEx),
      ring, stepper,
      h("div", { class: "pbtn" }, R.pause, plusBtn, skip),
      doneBtn ? h("div", { class: "pdone" }, doneBtn) : null,
      st.t === "work" ? h("div", { class: "hint" }, e.steps[0]) : isRest ? h("div", { class: "hint" }, showEx.kind === "m" ? showEx.steps[0] : "Schüttle die Muskeln aus und atme ruhig. Ziel: " + st.nxt.target + (st.nxt.ex.reps ? " Wdh." : " Sek.") + ".") : h("div", { class: "hint" }, "Wechsle jetzt auf die andere Seite.")));
  }
  function togglePause() {
    paused = !paused;
    if (paused) { pa = Date.now(); } else { t0 += Date.now() - pa; }
    R.pause.lastChild.textContent = paused ? "Weiter" : "Pause";
    R.pause.firstChild.className = "ph-light ph-" + (paused ? "play" : "pause");
  }
  function tick() {
    if (idx < 0 || idx >= steps.length || paused) return;
    const st = steps[idx], e = st.it.ex, el = Date.now() - t0;
    let big = "", sub = "", p = 0, end = false;
    if (st.t === "work") {
      if (el < ready) {
        const r = Math.ceil((ready - el) / 1000); big = String(r); sub = "Gleich geht es los"; p = 1 - (ready - el) / ready;
        if (r !== lastSec) { lastSec = r; beep(660, 70); }
      } else if (e.hold) {
        const total = (e.kind === "m" ? e.hold[0] : st.it.target) * 1000, w = el - ready, rem = total - w;
        const s = Math.ceil(rem / 1000); big = mmss(s); sub = e.kind === "m" ? "Halten und atmen" : "Halten"; p = Math.min(1, w / total);
        if (s !== lastSec) { if (lastSec === -1 || lastSec > s + 1 || lastSec === 99999) { } lastSec = s; if (s > 0 && s <= 3) beep(740, 70); if (e.kind === "m" && e.dyn && s % 8 === 0 && s !== 0) beep(500, 40, .04); }
        if (rem <= 0) { beep(1040, 260); end = true; }
      } else {
        const w = el - ready, tp = gTempo(e.id) * 1000, n = Math.floor(w / tp) + 1, tg = st.it.target;
        big = mmss(w / 1000 | 0); sub = "Takt " + gTempo(e.id).toString().replace(".", ",") + " Sek. pro Wiederholung. Wiederholung " + Math.min(n, tg) + " von " + tg;
        p = (w % tp) / tp;
        if (n !== lastRep && n <= tg + 1) { lastRep = n; beep(n % 2 ? 560 : 480, 40, .05); }
      }
    } else {
      const dur = (st.dur * 1000) + extra, rem = dur - el, s = Math.ceil(rem / 1000);
      big = mmss(s); sub = st.t === "switch" ? "Seite wechseln" : "Pause"; p = 1 - Math.max(0, rem) / dur;
      if (s !== lastSec) { lastSec = s; if (s > 0 && s <= 3) beep(700, 70); }
      if (rem <= 0) { beep(1040, 260); end = true; }
    }
    R.big.textContent = big; R.sub.textContent = sub;
    R.arc.setAttribute("stroke-dashoffset", (628.3 * (1 - Math.max(0, Math.min(1, p)))).toFixed(1));
    if (end) { if (st.t === "work") endWork(false); else next(); }
  }
  function endWork(manual) {
    const st = steps[idx], e = st.it.ex; let v;
    if (e.reps) v = val;
    else { const w = Math.max(0, Date.now() - t0 - ready) / 1000; v = Math.min(Math.round(w), e.kind === "m" ? e.hold[0] : st.it.target); if (!manual) v = e.kind === "m" ? e.hold[0] : st.it.target; }
    (results[e.id] = results[e.id] || []).push(v);
    next();
  }
  function quit() { if (confirm("Einheit beenden? Fortschritt dieser Einheit wird nicht gespeichert.")) { clearInterval(tm); if (wl) wl.release().catch(() => { }); o.close(); } }
  async function finish() {
    clearInterval(tm); if (wl) wl.release().catch(() => { });
    const st = gstate(), ups = []; let upN = 0;
    items.forEach(it => {
      if (it.kind !== "s") return;
      const e = it.ex, r = results[e.id] || [], rng = e.reps || e.hold, t = it.target;
      const sets = it.sets * (e.side ? 2 : 1);
      if (r.length < sets) return;
      const t0v = gTarget(e);
      const trk = GROWTH.tracks.find(x => x.id === it.track), L = gLevel(trk);
      if (r.every(v => v >= t0v)) {
        if (t0v >= rng[1]) {
          if (L && L.i < L.n - 1) { st.lvl[trk.id] = L.i + 1; st.tgt[L.list[L.i + 1]] = undefined; ups.push("Aufstieg: " + GX(L.list[L.i + 1]).name); upN++; }
          else ups.push("Höchste Stufe in " + trk.label + " erreicht");
        } else { st.tgt[e.id] = Math.min(rng[1], t0v + (e.reps ? 1 : 5)); ups.push(e.name + ": nächstes Ziel " + st.tgt[e.id] + (e.reps ? " Wdh." : " Sek.")); }
      } else if (r.every(v => v < rng[0]) && L && L.i > 0) { st.lvl[trk.id] = L.i - 1; ups.push("Zurück auf " + GX(L.list[L.i - 1]).name + ", um sauber aufzubauen"); }
    });
    const mins = Math.max(1, Math.round((Date.now() - started) / 60000));
    try { await gsave(); await store.add("gsess", { date: today(), name: title, mins, mode, n: items.length, up: upN }); } catch (e) { }
    beep(880, 120); setTimeout(() => beep(1175, 200), 160);
    o.textContent = "";
    o.append(h("div", { class: "gp-in" },
      h("h1", {}, "Geschafft"),
      h("div", { class: "stat card" }, stat(mins, "Minuten"), stat(items.length, "Übungen")),
      ups.length ? h("h2", {}, "Fortschritt") : null,
      ups.length ? h("div", { class: "card" }, ...ups.map(u => h("div", { class: "chk" }, h("span", { class: "n" }, u)))) : null,
      h("div", { style: "margin-top:26px" }, cta("Fertig", "check", () => { o.close(); rerender(); }))));
  }
  intro();
}
