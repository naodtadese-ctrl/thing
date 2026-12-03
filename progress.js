// Fortschritt: Punkte, Gipfel (Stufen), Serie, Abzeichen und eigene Belohnungen.
// Alles wird aus den vorhandenen Eintraegen berechnet, es gibt keinen eigenen Punktestand, der kaputtgehen kann.
const PEAKS = [["Uetliberg", 870], ["Rigi", 1798], ["Pilatus", 2128], ["Säntis", 2502], ["Titlis", 3238], ["Eiger", 3967], ["Piz Bernina", 4049], ["Jungfrau", 4158], ["Matterhorn", 4478], ["Dufourspitze", 4634]];
// Form je Berg: Gipfel x, linke Schulter, rechte Schulter
const PSHAPE = [[150, 30, 40], [190, 10, 45], [140, 45, 5], [175, 20, 30], [160, 0, 50], [200, 50, 0], [150, 25, 25], [185, 35, 15], [205, 60, -10], [165, 15, 35]];
const fmtP = n => Math.round(n).toLocaleString("de-CH");
const pdate = s => new Date(s + "T12:00:00");
const pgap = (a, b) => Math.round((pdate(b) - pdate(a)) / 864e5);

function pcalc() {
  const day = {};
  const D = d => day[d] || (day[d] = { xp: 0, act: false, run: 0, kraft: 0, mob: 0 });
  const runs = store.of("run"), sess = store.of("gsess"), logs = store.of("habitlog"), meals = store.of("meal");
  let km = 0, longest = 0, kraftN = 0, mobN = 0, ups = 0, mins = 0, gpsN = 0, planOk = 0, gainBest = 0;
  runs.forEach(r => { const k = num(r.data.km), d = D(r.data.date); d.xp += runPoints(r.data); d.act = true; d.run++; km += k; longest = Math.max(longest, k);
    if (r.data.gps) gpsN++; if (r.data.plan && r.data.plan.done >= 90) planOk = 1; gainBest = Math.max(gainBest, r.data.gain || 0); });
  sess.forEach(r => {
    const d = D(r.data.date), m = r.data.mins || 0, mob = r.data.mode === "mob";
    d.xp += (mob ? Math.min(50, 10 + m * 4) : Math.min(100, 20 + m * 2)) + (r.data.up || 0) * 50;
    d.act = true; if (mob) { d.mob++; mobN++; } else { d.kraft++; kraftN++; }
    ups += r.data.up || 0; mins += m;
  });
  logs.forEach(r => { const d = D(r.data.date); d.xp += 5; d.act = true; });
  let ps = { weeks: [], goal: 0 }; try { ps = planStats(); } catch (e) { }
  ps.weeks.forEach(d => { D(d).xp += 50; });
  const rr = runRecords(runs);
  const mc = {}; meals.forEach(r => { mc[r.data.date] = (mc[r.data.date] || 0) + 1; });
  Object.keys(mc).forEach(d => { D(d).xp += Math.min(3, mc[d]) * 5; });

  // Serie: Tage in Folge mit Aktivitaet, ab dem dritten Tag gibt es 10 Bonuspunkte pro Tag
  const act = Object.keys(day).filter(d => day[d].act).sort();
  let run = 0, best = 0, prev = null;
  act.forEach(d => { run = prev && pgap(prev, d) === 1 ? run + 1 : 1; best = Math.max(best, run); day[d].streak = run; if (run >= 3) day[d].xp += 10; prev = d; });
  const t = today(), y = new Date(); y.setDate(y.getDate() - 1);
  const yd = ymd(y);
  const streak = day[t] && day[t].act ? day[t].streak : (day[yd] && day[yd].act ? day[yd].streak : 0);

  let xp = 0; Object.keys(day).forEach(d => { xp += day[d].xp; });
  const ws = weekStart(), lw = new Date(pdate(ws)); lw.setDate(lw.getDate() - 7); const lws = ymd(lw);
  let wxp = 0, lxp = 0; Object.keys(day).forEach(d => { if (d >= ws) wxp += day[d].xp; else if (d >= lws) lxp += day[d].xp; });

  // Woche mit Lauf, Kraft und Mobilitaet
  const wk = {}; Object.keys(day).forEach(d => { const k = weekStart(pdate(d)); const w = wk[k] || (wk[k] = { r: 0, k: 0, m: 0 }); w.r += day[d].run; w.k += day[d].kraft; w.m += day[d].mob; });
  const all3 = Object.values(wk).some(w => w.r && w.k && w.m);
  const cw = wk[ws] || { r: 0, k: 0, m: 0 };

  // Gipfel
  let idx = 0, base = 0;
  while (idx < PEAKS.length && xp >= base + PEAKS[idx][1]) { base += PEAKS[idx][1]; idx++; }
  const done = idx >= PEAKS.length, cur = Math.min(idx, PEAKS.length - 1);
  const into = done ? PEAKS[cur][1] : xp - base, need = PEAKS[cur][1];
  return { day, xp, wxp, lxp, streak, best, km, longest, runs: runs.length, kraftN, mobN, ups, mins, logs: logs.length, mealDays: Object.keys(mc).length, actDays: act.length, all3, cw, gpsN, planOk, gainBest, planWeeks: ps.weeks.length, planGoal: ps.goal, k5: rr.k5, k10: rr.k10,
    peaksDone: idx, cur, into, need, pct: Math.min(1, into / need), allDone: done };
}

const BADGES = [
  ["start", "footprints", "Erster Schritt", "Erste Aktivität eingetragen", s => [s.actDays, 1]],
  ["km10", "sneaker-move", "Zehner", "10 km am Stück", s => [s.longest, 10]],
  ["km21", "medal", "Halbmarathon", "21,1 km am Stück", s => [s.longest, 21.1]],
  ["gps1", "navigation-arrow", "Aufgezeichnet", "Erste Tour mit GPS aufgezeichnet", s => [s.gpsN, 1]],
  ["plan1", "flag-checkered", "Routentreu", "Eine geplante Route zu 90 % abgelaufen", s => [s.planOk, 1]],
  ["hm500", "mountains", "Höhenflug", "500 Höhenmeter in einer Tour", s => [s.gainBest, 500]],
  ["t5", "timer", "Flotte Fünf", "5 km in unter 30 Minuten", s => [s.k5 && s.k5 < 1800 ? 1 : 0, 1]],
  ["t10", "rocket-launch", "Flotte Zehn", "10 km in unter 60 Minuten", s => [s.k10 && s.k10 < 3600 ? 1 : 0, 1]],
  ["pw1", "calendar-dots", "Planmässig", "Eine Woche des Trainingsplans komplett", s => [s.planWeeks, 1]],
  ["pgoal", "trophy", "Am Ziel", "Ziellauf des Trainingsplans geschafft", s => [s.planGoal, 1]],
  ["tot50", "path", "50 Kilometer", "50 km insgesamt", s => [s.km, 50]],
  ["tot100", "road-horizon", "100 Kilometer", "100 km insgesamt", s => [s.km, 100]],
  ["tot250", "globe-hemisphere-west", "250 Kilometer", "250 km insgesamt", s => [s.km, 250]],
  ["g1", "barbell", "Erste Einheit", "Erste Krafteinheit in Growth", s => [s.kraftN, 1]],
  ["g10", "lightning", "Dranbleiber", "10 Krafteinheiten", s => [s.kraftN, 10]],
  ["g30", "fire", "Maschine", "30 Krafteinheiten", s => [s.kraftN, 30]],
  ["m10", "flower-lotus", "Beweglich", "10 Mobilitäts-Flows", s => [s.mobN, 10]],
  ["up1", "trend-up", "Aufsteiger", "Erste schwerere Stufe erreicht", s => [s.ups, 1]],
  ["up5", "stairs", "Fünf Stufen", "5 Aufstiege in Growth", s => [s.ups, 5]],
  ["s3", "calendar-check", "Drei am Stück", "3 Tage in Folge aktiv", s => [s.best, 3]],
  ["s7", "calendar-star", "Volle Woche", "7 Tage in Folge aktiv", s => [s.best, 7]],
  ["s30", "crown-simple", "Dreissig Tage", "30 Tage in Folge aktiv", s => [s.best, 30]],
  ["h50", "check-circle", "Gewohnheitstier", "50 Gewohnheiten abgehakt", s => [s.logs, 50]],
  ["all3", "circles-three", "Rundum", "Lauf, Kraft und Mobilität in einer Woche", s => [s.all3 ? 1 : 0, 1]],
  ["food7", "fork-knife", "Buchhalter", "An 7 Tagen Essen eingetragen", s => [s.mealDays, 7]]
];
const pearned = s => BADGES.filter(b => { const [c, t] = b[4](s); return c >= t; }).map(b => b[0]);

// ---------- gemerkter Stand (was schon gefeiert wurde) ----------
let PS = null, plastXp = null, pbusy = false;
function pstate() {
  if (PS) return PS;
  const r = store.of("pstate")[0];
  PS = r ? { id: r.id, badges: r.data.badges || [], peaks: r.data.peaks || 0 } : null;
  return PS;
}
async function psave() { const d = { badges: PS.badges, peaks: PS.peaks }; try { if (PS.id) await store.update(PS.id, d); else { const r = await store.add("pstate", d); PS.id = r.id; } } catch (e) { } }
const preward = i => store.of("reward").find(r => r.data.peak === i);

// Nach jedem Neuzeichnen: neue Abzeichen oder Gipfel feiern, Punktezuwachs am Chip zeigen
function progressCheck() {
  let s; try { s = pcalc(); } catch (e) { return; }
  const got = pearned(s);
  if (!pstate()) { PS = { badges: got, peaks: s.peaksDone }; plastXp = s.xp; psave(); return; }
  if (plastXp != null && s.xp > plastXp) pbump(s.xp - plastXp);
  plastXp = s.xp;
  if (pbusy) return;
  const q = [];
  for (let i = PS.peaks; i < s.peaksDone; i++) { const rw = preward(i); q.push({ icon: "flag", top: "Gipfel erreicht", name: PEAKS[i][0], text: fmtP(PEAKS[i][1]) + " Punkte gesammelt" + (i + 1 < PEAKS.length ? ". Weiter geht es zum " + PEAKS[i + 1][0] + "." : ". Du hast alle Gipfel bestiegen."), reward: rw && !rw.data.claimed ? rw.data.text : "" }); }
  got.filter(id => !PS.badges.includes(id)).forEach(id => { const b = BADGES.find(x => x[0] === id); q.push({ icon: b[1], top: "Neues Abzeichen", name: b[2], text: b[3] }); });
  if (!q.length) return;
  PS.badges = Array.from(new Set(PS.badges.concat(got))); PS.peaks = Math.max(PS.peaks, s.peaksDone); psave();
  pcelebrate(q);
}
function pbump(n) {
  const c = document.querySelector(".pchip"); if (!c) return;
  const f = h("span", { class: "pplus" }, "+" + fmtP(n)); c.append(f); c.classList.add("bump");
  setTimeout(() => { f.remove(); c.classList.remove("bump"); }, 1800);
}

// ---------- Feier ----------
function pcelebrate(q) {
  pbusy = true;
  const o = h("div", { class: "pcel" }); document.body.append(o);
  let i = 0;
  const draw = () => {
    const it = q[i]; o.textContent = "";
    const burst = h("div", { class: "burst" });
    if (!reduce) for (let k = 0; k < 30; k++) { const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 130; burst.append(h("i", { style: `--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d).toFixed(0)}px;--s:${(.5 + Math.random()).toFixed(2)};--t:${(Math.random() * .25).toFixed(2)}s;background:${["#3d73ff", "#cfe0ff", "#ffffff", "#7ea2ff"][k % 4]}` })); }
    o.append(h("div", { class: "pcel-in" },
      h("div", { class: "pmedal" }, burst, h("span", { class: "halo" }), icon(it.icon)),
      h("div", { class: "plabel" }, it.top), h("div", { class: "pcel-n" }, it.name), h("div", { class: "m", style: "font-size:15px;text-align:center" }, it.text),
      it.reward ? h("div", { class: "prew" }, icon("gift"), h("div", {}, h("div", { class: "m", style: "margin:0" }, "Deine Belohnung"), h("div", { class: "t" }, it.reward))) : null,
      h("div", { style: "margin-top:26px" }, cta(i < q.length - 1 ? "Weiter" : "Stark", "check", () => { i++; if (i < q.length) draw(); else { o.classList.remove("in"); setTimeout(() => o.remove(), reduce ? 0 : 400); pbusy = false; } }))));
    try { beep(784, 110); setTimeout(() => beep(988, 110), 130); setTimeout(() => beep(1319, 260), 260); } catch (e) { }
  };
  draw(); requestAnimationFrame(() => o.classList.add("in"));
}

// ---------- Zeichnungen ----------
const PNS = "http://www.w3.org/2000/svg";
const psvg = (n, a) => { const e = document.createElementNS(PNS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
function pring(pct, size) {
  const s = psvg("svg", { viewBox: "0 0 36 36", width: size, height: size, class: "pring" });
  s.append(psvg("circle", { cx: 18, cy: 18, r: 15, class: "trk" }), psvg("circle", { cx: 18, cy: 18, r: 15, class: "arc", "stroke-dasharray": "94.25", "stroke-dashoffset": (94.25 * (1 - pct)).toFixed(2) }));
  return s;
}
function pmountain(idx, pct) {
  const [sx, dl, dr] = PSHAPE[idx], top = 34, gy = 186;
  const s = psvg("svg", { viewBox: "0 0 340 200", class: "pmt", role: "img", "aria-label": PEAKS[idx][0] });
  s.innerHTML = '<defs><linearGradient id="pmg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d73ff" stop-opacity=".5"/><stop offset="1" stop-color="#3d73ff" stop-opacity=".03"/></linearGradient></defs>';
  const L = [sx - 78, 118 + dl * .6], R = [sx + 70, 110 + dr * .6];
  const body = `M14 ${gy} L${L[0] - 46} ${152 + dl * .3} L${L[0]} ${L[1]} L${sx - 30} ${top + 46} L${sx} ${top} L${sx + 26} ${top + 40} L${R[0]} ${R[1]} L${R[0] + 44} ${150 + dr * .3} L326 ${gy} Z`;
  s.append(
    psvg("path", { d: `M-10 ${gy} L60 128 L104 150 L150 104 L206 146 L262 96 L350 ${gy} Z`, fill: "rgba(150,185,255,.07)" }),
    psvg("path", { d: body, fill: "url(#pmg)", stroke: "rgba(207,224,255,.55)", "stroke-width": 1.5, "stroke-linejoin": "round" }),
    psvg("path", { d: `M${sx - 19} ${top + 29} L${sx} ${top} L${sx + 17} ${top + 26} L${sx + 7} ${top + 20} L${sx} ${top + 31} L${sx - 8} ${top + 21} Z`, fill: "#cfe0ff", opacity: .9 }),
    psvg("line", { x1: 0, y1: gy, x2: 340, y2: gy, stroke: "rgba(150,185,255,.25)", "stroke-width": 1.5 }));
  // Weg im Zickzack vom Fuss zum Gipfel
  const pts = [[sx - 84, gy]]; const n = 8;
  for (let k = 1; k < n; k++) { const u = k / n; pts.push([sx + (k % 2 ? 1 : -1) * (1 - u) * 52, gy - (gy - top) * u]); }
  pts.push([sx, top]);
  const d = pts.map((p, k) => (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const trail = psvg("path", { d, class: "trail" }), walked = psvg("path", { d, class: "walked", pathLength: 1, "stroke-dasharray": "1 1", "stroke-dashoffset": 1 });
  const dot = psvg("circle", { r: 6, class: "pdot", cx: sx - 84, cy: gy }), halo = psvg("circle", { r: 12, class: "phalo", cx: sx - 84, cy: gy });
  s.append(trail, walked,
    psvg("line", { x1: sx, y1: top, x2: sx, y2: top - 20, stroke: "#cfe0ff", "stroke-width": 2, "stroke-linecap": "round" }),
    psvg("path", { d: `M${sx} ${top - 20} L${sx + 15} ${top - 15} L${sx} ${top - 9} Z`, fill: pct >= 1 ? "#cfe0ff" : "#3d73ff" }), halo, dot);
  const set = u => { walked.setAttribute("stroke-dashoffset", (1 - u).toFixed(4)); try { const p = trail.getPointAtLength(trail.getTotalLength() * u); dot.setAttribute("cx", p.x); dot.setAttribute("cy", p.y); halo.setAttribute("cx", p.x); halo.setAttribute("cy", p.y); } catch (e) { } };
  s._play = () => {
    if (reduce) return set(pct);
    const t0 = performance.now(), dur = 1700;
    const step = t => { if (!s.isConnected) return; const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4); set(pct * e); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  return s;
}

// Chip oben rechts in jeder Ansicht
function progressChip() {
  let s; try { s = pcalc(); } catch (e) { return document.createTextNode(""); }
  return h("button", { class: "pchip", onclick: viewProgress, "aria-label": "Fortschritt öffnen" }, pring(s.pct, 22), h("span", {}, PEAKS[s.cur][0]), h("b", {}, Math.floor(s.pct * 100) + "%"));
}

// ---------- Fortschritt-Ansicht ----------
function viewProgress() {
  const o = growthOverlay(), s = pcalc(), st = pstate() || { badges: [] };
  const got = pearned(s);
  const body = h("div", { class: "gp-in" });
  o.append(body);
  const redraw = () => { const y = o.scrollTop; body.textContent = ""; fill(true); o.scrollTop = y; };
  function fill(again) {
    const mt = pmountain(s.cur, s.pct);
    const rest = s.need - s.into;
    // Woche
    const ws = pdate(weekStart()), t = today();
    const dots = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((l, k) => { const d = new Date(ws); d.setDate(d.getDate() + k); const key = ymd(d), a = s.day[key] && s.day[key].act; return h("div", { class: "wd" + (a ? " on" : "") + (key === t ? " now" : "") }, h("i", {}, a ? icon("check") : null), h("span", {}, l)); });
    // Belohnung
    const rw = preward(s.cur);
    const rin = h("input", { type: "text", placeholder: "z.B. neue Laufschuhe, Kinoabend, Lieblingsessen", value: rw ? rw.data.text : "" });
    const saveR = () => act(async () => { const v = rin.value.trim(); if (rw) { if (v) await store.update(rw.id, { ...rw.data, text: v }); else await store.remove(rw.id); } else if (v) await store.add("reward", { peak: s.cur, text: v, claimed: false }); toast(v ? "Belohnung festgelegt" : "Belohnung entfernt"); redraw(); });
    const open = store.of("reward").filter(r => r.data.peak < s.peaksDone).sort((a, b) => a.data.peak - b.data.peak);
    // Stufen in Growth
    const tracks = GROWTH.tracks.map(tr => { const L = gLevel(tr); return L ? h("div", { class: "ptr" }, h("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap" }, h("span", { class: "t" }, tr.label), h("span", { class: "m", style: "margin:0" }, "Stufe " + (L.i + 1) + " von " + L.n)), h("div", { class: "bar" }, h("i", { style: "--p:" + ((L.i + 1) / L.n).toFixed(3) }))) : null; });

    body.append(
      h("button", { class: "btn ghost sm gp-x", onclick: () => o.close() }, icon("x"), "Schliessen"),
      h("h1", {}, "Fortschritt"),
      h("div", { class: "plabel", style: "margin-top:0" }, s.allDone ? "Alle Gipfel bestiegen" : "Gipfel " + (s.cur + 1) + " von " + PEAKS.length),
      h("div", { class: "pk" }, h("span", {}, PEAKS[s.cur][0]), h("b", {}, fmtP(PEAKS[s.cur][1]) + " m")),
      h("div", { class: "pmtbox" }, mt),
      h("div", { class: "card", style: "--d:0ms" },
        h("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap" }, h("span", { class: "t" }, fmtP(s.into) + " von " + fmtP(s.need) + " Punkten"), h("span", { class: "m", style: "margin:0" }, s.allDone ? "geschafft" : "noch " + fmtP(rest))),
        h("div", { class: "bar" }, h("i", { style: "--p:" + s.pct.toFixed(3) })),
        h("div", { class: "m" }, "Jeder Punkt ist ein Höhenmeter auf deinem Weg zum Gipfel.")),
      h("div", { class: "card stat" }, stat(s.xp, "Punkte gesamt"), stat(s.streak, s.streak === 1 ? "Tag Serie" : "Tage Serie"), stat(got.length, "von " + BADGES.length + " Abzeichen")),

      h("h2", {}, "Diese Woche"),
      h("div", { class: "card" }, h("div", { class: "wk" }, dots),
        h("div", { class: "stat", style: "display:flex;gap:30px;margin-top:20px;flex-wrap:wrap" }, stat(s.wxp, "Punkte diese Woche"), stat(s.lxp, "letzte Woche"), stat(s.best, "längste Serie")),
        h("div", { class: "m", style: "margin-top:12px" }, s.streak >= 3 ? "Serien-Bonus aktiv: 10 Punkte extra pro Tag." : "Ab dem dritten aktiven Tag in Folge gibt es 10 Punkte extra pro Tag.")),

      h("h2", {}, "Deine Belohnung"),
      h("div", { class: "card" },
        s.allDone ? null : h("label", {}, "Was gönnst du dir auf dem " + PEAKS[s.cur][0] + "?"),
        s.allDone ? null : h("div", { class: "row" }, h("div", { class: "f", style: "flex:3" }, rin), h("button", { class: "btn ghost plain", onclick: saveR }, "Festlegen")),
        s.allDone ? null : h("div", { class: "m", style: "margin-top:10px" }, "Leg dir für jeden Gipfel selbst etwas fest. Wenn du oben bist, erinnert dich Thing daran."),
        ...open.map(r => h("div", { class: "chk" }, h("span", { class: "pri" + (r.data.claimed ? " off" : "") }, icon("gift")),
          h("span", { class: "n", style: r.data.claimed ? "color:var(--muted)" : "" }, r.data.text, h("div", { class: "m" }, PEAKS[r.data.peak][0] + (r.data.claimed ? ", eingelöst" : ", verdient"))),
          r.data.claimed ? null : h("button", { class: "btn sm plain", onclick: () => act(async () => { await store.update(r.id, { ...r.data, claimed: true }); toast("Geniess es"); redraw(); }) }, "Einlösen")))),

      h("h2", {}, "Abzeichen"),
      h("div", { class: "card" }, h("div", { class: "bgrid" }, BADGES.map(b => { const [c, tg] = b[4](s), ok = c >= tg; return h("div", { class: "bd" + (ok ? " on" : "") }, h("i", {}, icon(b[1])), h("b", {}, b[2]), h("span", {}, ok ? b[3] : tg === 1 ? b[3] : b[3] + " (" + fmtN(Math.min(c, tg), c % 1 ? 1 : 0) + "/" + String(tg).replace(".", ",") + ")")); }))),

      h("h2", {}, "So weit bist du"),
      h("div", { class: "card stat" }, stat(s.km, "km gelaufen", 1), stat(s.kraftN, "Krafteinheiten"), stat(s.mobN, "Mobilitäts-Flows"), stat(s.mins, "Minuten Training"), stat(s.actDays, "aktive Tage")),
      h("div", { class: "card" }, h("div", { class: "t", style: "margin-bottom:6px" }, "Kraft-Stufen in Growth"), ...tracks),

      h("h2", {}, "Gipfelbuch"),
      h("div", { class: "ladder pl" }, ...PEAKS.map((p, k) => h("div", { class: k < s.peaksDone ? "on" : "" }, h("b", {}, k < s.peaksDone ? icon("check") : k + 1), p[0], h("span", { class: "m" }, fmtP(p[1]) + " Punkte")))),

      h("h2", {}, "So gibt es Punkte"),
      h("div", { class: "card" }, h("div", { class: "m", style: "font-size:14px;line-height:1.7" },
        "Lauf oder Wanderung: 20 Punkte plus 15 pro Kilometer\nMit GPS aufgezeichnet: dazu 1 Punkt pro 10 Höhenmeter\nKomplette Woche im Trainingsplan: 50 Punkte\nKrafteinheit in Growth: bis 100 Punkte, je nach Dauer\nMobilitäts-Flow: bis 50 Punkte, je nach Dauer\nAufstieg auf eine schwerere Übung: 50 Punkte\nGewohnheit abgehakt: 5 Punkte\nMahlzeit eingetragen: 5 Punkte, höchstens 15 pro Tag\nSerie ab dem dritten Tag: 10 Punkte extra pro Tag\n\nLöschst du einen Eintrag, verschwinden auch seine Punkte.")),
      h("div", { style: "height:40px" }));
    requestAnimationFrame(() => {
      body.querySelectorAll(".reveal").forEach(e => { e.classList.add("in-view"); if (again) e.classList.add("instant"); });
      if (!again) body.querySelectorAll("[data-count]").forEach(countUp);
      mt._play();
    });
  }
  fill(false);
}
