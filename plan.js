// Trainings mit Ansage (Intervalle, Tempo) und Trainingsplan auf ein Ziel hin.
// Ein Training ist eine Liste von Schritten nach Zeit (sec) oder Strecke (m); die Aufnahme (track.js) sagt sie an.
const wst = (t, k, x) => ({ t, k, ...x });
const wrep = (n, ...s) => Array.from({ length: n }, () => s).flat();
const WOS = [
  ["lg", "Laufen und Gehen", "8 mal 2 min laufen und 1 min gehen. Für den Einstieg oder nach einer Pause.", () => [wst("Einlaufen, zügig gehen", "easy", { sec: 300 }), ...wrep(8, wst("Laufen", "fast", { sec: 120 }), wst("Gehen", "easy", { sec: 60 })), wst("Ausgehen", "easy", { sec: 300 })]],
  ["fs", "Fahrtspiel 8 x 1 min", "8 mal 1 min schnell und 1 min locker. Macht schnell, ohne zu überfordern.", () => [wst("Einlaufen", "easy", { sec: 480 }), ...wrep(8, wst("Schnell", "fast", { sec: 60 }), wst("Locker", "easy", { sec: 60 })), wst("Auslaufen", "easy", { sec: 300 })]],
  ["i400", "Intervalle 6 x 400 m", "6 mal 400 m schnell, dazwischen 90 s traben. Klassiker für Tempo.", () => [wst("Einlaufen", "easy", { sec: 600 }), ...wrep(6, wst("Schnell", "fast", { m: 400 }), wst("Traben", "easy", { sec: 90 })), wst("Auslaufen", "easy", { sec: 300 })]],
  ["i1000", "Intervalle 5 x 1000 m", "5 mal 1 km zügig, dazwischen 2 min traben. Für 10 km und länger.", () => [wst("Einlaufen", "easy", { sec: 600 }), ...wrep(5, wst("Zügig", "fast", { m: 1000 }), wst("Traben", "easy", { sec: 120 })), wst("Auslaufen", "easy", { sec: 300 })]],
  ["tempo", "Tempolauf 20 min", "20 min am Stück zügig: anstrengend, aber du könntest noch kurze Sätze sagen.", () => [wst("Einlaufen", "easy", { sec: 600 }), wst("Zügig", "fast", { sec: 1200 }), wst("Auslaufen", "easy", { sec: 300 })]]
];
const woMake = key => { const w = WOS.find(x => x[0] === key) || WOS[1]; return { key: w[0], name: w[1], steps: w[3]() }; };
const woDist = (km, label) => ({ key: "dist", name: label + " " + fmtN(km, km % 1 ? 1 : 0) + " km", steps: [wst(label, "easy", { m: Math.round(km * 1000) })] });
const woMins = steps => Math.round(steps.reduce((s, x) => s + (x.sec || x.m * .36), 0) / 60);   // Strecken grob mit 6 min/km

// Auswahl der Trainings (aus dem Journal)
function viewWorkouts() {
  const o = growthOverlay(), body = h("div", { class: "gp-in" }); o.append(body);
  body.append(
    h("button", { class: "btn ghost sm gp-x", onclick: () => o.close() }, icon("x"), "Schliessen"),
    h("h1", {}, "Training mit Ansage"),
    h("div", { class: "m", style: "font-size:14px;margin:-8px 0 8px" }, "Thing sagt dir unterwegs, wann es schnell wird und wann du locker läufst. Die Aufnahme läuft ganz normal mit."),
    ...WOS.map(w => { const wo = woMake(w[0]); return h("div", { class: "card item" },
      h("div", {}, h("div", { class: "t" }, w[1]), h("div", { class: "m" }, w[2] + "\nRund " + woMins(wo.steps) + " Minuten mit Ein- und Auslaufen.")),
      h("button", { class: "btn sm plain icb", "aria-label": w[1] + " starten", onclick: () => { o.close(); setTimeout(() => trackOpen(null, false, wo), reduce ? 0 : 420); } }, icon("play"))); }),
    h("div", { style: "height:40px" }));
  requestAnimationFrame(() => body.querySelectorAll(".reveal").forEach(e => e.classList.add("in-view")));
}

// ---------- Trainingsplan ----------
// Eintrag kind "plan": { key, goalKm, weeks, per, start (Montag), w: [[{ id, t: easy|long|qual|goal, km oder wo }]] }
const PGOALS = [[5, "5 km"], [10, "10 km"], [15, "15 km"], [21.1, "Halbmarathon"]];
const padd = (d, n) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return ymd(x); };
const pgoalName = km => (PGOALS.find(g => g[0] === km) || [0, fmtN(km, 1) + " km"])[1];
function planMake(goalKm, weeks, per, base) {
  const peak = goalKm <= 10 ? goalKm * 1.1 : goalKm * .86, L0 = Math.min(peak * .75, Math.max(base, goalKm * .35, 3)), r5 = x => Math.max(2, Math.round(x * 2) / 2), w = [];
  for (let i = 0; i < weeks; i++) {
    const last = i === weeks - 1, f = weeks > 2 ? Math.min(1, i / (weeks - 2)) : 1; let L = L0 + (peak - L0) * f;
    if (!last && i % 4 === 3 && i < weeks - 2) L *= .8;                                   // jede vierte Woche leichter
    const qual = { t: "qual", wo: base < 3 && i < weeks / 3 ? "lg" : ["fs", "i400", "tempo", "i1000"][Math.min(3, Math.floor(i / weeks * 4))] };
    const easy = () => ({ t: "easy", km: r5(Math.max(3, L * .55)) }); let s;
    if (last) s = [{ t: "easy", km: r5(Math.max(3, goalKm * .4)) }, per >= 4 ? { t: "qual", wo: "fs" } : null, per >= 3 ? { t: "easy", km: r5(Math.max(2, goalKm * .25)) } : null, { t: "goal", km: goalKm }];
    else s = per <= 2 ? [i % 2 ? qual : easy(), { t: "long", km: r5(L) }] : per === 3 ? [easy(), qual, { t: "long", km: r5(L) }] : [easy(), qual, easy(), { t: "long", km: r5(L) }];
    w.push(s.filter(Boolean).map((x, j) => ({ id: "w" + i + "s" + j, ...x })));
  }
  return { key: Math.random().toString(36).slice(2, 8), goalKm, weeks, per, start: weekStart(), w };
}
const plabel = s => s.t === "qual" ? woMake(s.wo).name : (s.t === "long" ? "Langer Lauf" : s.t === "goal" ? "Ziellauf" : "Lockerer Lauf") + ", " + fmtN(s.km, s.km % 1 ? 1 : 0) + " km";
const pinfo = s => s.t === "qual" ? "Mit Ansage, rund " + woMins(woMake(s.wo).steps) + " Minuten" : s.t === "long" ? "Ruhig und gleichmässig, Tempo ist egal" : s.t === "goal" ? "Dein Ziel. Geniess es." : "So locker, dass du reden könntest";
const pwo = (p, s) => { const wo = s.t === "qual" ? woMake(s.wo) : woDist(s.km, s.t === "long" ? "Langer Lauf" : s.t === "goal" ? "Ziellauf" : "Lockerer Lauf"); wo.ps = p.key + ":" + s.id; return wo; };
// Welche Einheiten einer Planwoche erledigt sind: zuerst die aus dem Plan gestarteten, dann passende andere Laeufe der Woche
function planWeek(p, wi) {
  const a = padd(p.start, wi * 7), b = padd(p.start, wi * 7 + 7), runs = store.of("run").filter(r => r.data.date >= a && r.data.date < b), used = new Set();
  const ss = p.w[wi].map(s => ({ ...s, done: false })), take = (s, r) => { if (r) { used.add(r.id); s.done = true; } };
  ss.forEach(s => take(s, runs.find(r => !used.has(r.id) && r.data.ps === p.key + ":" + s.id && (s.km ? num(r.data.km) >= s.km * .6 : r.data.wo && r.data.wo.done >= r.data.wo.n * .6))));
  ss.filter(s => !s.done && s.km).sort((x, y) => y.km - x.km).forEach(s => take(s, runs.filter(r => !used.has(r.id) && num(r.data.km) >= s.km * .8).sort((x, y) => num(x.data.km) - num(y.data.km))[0]));
  ss.filter(s => !s.done && s.wo).forEach(s => take(s, runs.find(r => !used.has(r.id) && r.data.wo && r.data.wo.key === s.wo && r.data.wo.done >= r.data.wo.n * .6)));
  return ss;
}
const planCur = p => Math.round((new Date(weekStart() + "T12:00:00") - new Date(p.start + "T12:00:00")) / 6048e5);
// Fuer die Punkte: komplette Planwochen (je 50 Punkte, gutgeschrieben am Montag der Woche) und geschaffter Ziellauf
function planStats() {
  const out = { weeks: [], goal: 0 };
  store.of("plan").forEach(r => { const p = r.data, cur = Math.min(planCur(p), p.weeks - 1); for (let i = 0; i <= cur; i++) { const ss = planWeek(p, i); if (ss.every(s => s.done)) out.weeks.push(padd(p.start, i * 7)); if (ss.some(s => s.t === "goal" && s.done)) out.goal = 1; } });
  return out;
}
function planAll(row) {
  const p = row.data, o = growthOverlay(), body = h("div", { class: "gp-in" }), cur = planCur(p); o.append(body);
  body.append(h("button", { class: "btn ghost sm gp-x", onclick: () => o.close() }, icon("x"), "Schliessen"), h("h1", {}, pgoalName(p.goalKm) + " in " + p.weeks + " Wochen"),
    ...p.w.map((_, i) => { const ss = planWeek(p, i); return h("div", { class: "card" }, h("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap" }, h("span", { class: "t" }, "Woche " + (i + 1) + (i === cur ? ", diese Woche" : "")), h("span", { class: "m", style: "margin:0;white-space:nowrap" }, "ab " + fmtDate(padd(p.start, i * 7)))),
      ...ss.map(s => h("div", { class: "pls" + (s.done ? " on" : "") }, h("i", {}, s.done ? icon("check") : null), h("span", {}, plabel(s))))); }),
    h("div", { style: "height:40px" }));
  requestAnimationFrame(() => body.querySelectorAll(".reveal").forEach(e => e.classList.add("in-view")));
}
// Karten fuer die Ansicht Ziele
function planCards() {
  const row = store.of("plan")[0], msg = h("div", { class: "msg" });
  if (!row) {
    const g = h("select", {}, PGOALS.map(x => h("option", { value: x[0], selected: x[0] === 10 }, x[1]))), wk = h("select", {}, [4, 6, 8, 10, 12, 16].map(n => h("option", { value: n, selected: n === 8 }, n + " Wochen"))), per = h("select", {}, [2, 3, 4].map(n => h("option", { value: n, selected: n === 3 }, n + " Läufe")));
    const lab = (t, el) => h("div", { class: "f" }, h("label", {}, t), el);
    return [h("div", { class: "card" }, h("div", { class: "t" }, "Trainingsplan"), h("div", { class: "m", style: "margin-bottom:14px" }, "Sag, wohin du willst. Thing legt dir Woche für Woche Läufe hin, passend zu dem, was du zuletzt gelaufen bist."),
      h("div", { class: "row" }, lab("Ziel", g), lab("Dauer", wk), lab("Pro Woche", per)),
      h("div", { style: "margin-top:14px" }, cta("Plan erstellen", "strategy", () => act(async () => {
        const from = padd(today(), -28), base = Math.max(0, ...store.of("run").filter(r => r.data.date >= from).map(r => num(r.data.km)));
        await store.add("plan", planMake(num(g.value), num(wk.value), num(per.value), base)); toast("Plan erstellt"); rerender();
      }, msg))), msg)];
  }
  const p = row.data, cur = planCur(p), over = cur >= p.weeks, wi = Math.min(Math.max(cur, 0), p.weeks - 1), ss = planWeek(p, wi);
  let tot = 0, dn = 0; p.w.forEach((_, i) => planWeek(p, i).forEach(s => { tot++; if (s.done) dn++; }));
  const left = ss.filter(s => !s.done).length;
  return [h("div", { class: "card" },
    h("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap;align-items:baseline" }, h("span", { class: "t" }, "Plan: " + pgoalName(p.goalKm) + " in " + p.weeks + " Wochen"), h("span", { class: "m", style: "margin:0;white-space:nowrap" }, over ? "abgelaufen" : "Woche " + (wi + 1) + " von " + p.weeks)),
    h("div", { class: "bar" }, h("i", { style: "--p:" + (tot ? dn / tot : 0).toFixed(3) })),
    h("div", { class: "m" }, dn + " von " + tot + " Einheiten erledigt. " + (over ? "Die Zeit des Plans ist um. Du kannst einen neuen erstellen." : left ? "Diese Woche noch " + left + (left === 1 ? " Einheit" : " Einheiten") + ". Eine komplette Woche gibt 50 Punkte extra." : "Diese Woche ist komplett: 50 Punkte extra.")),
    ...(over ? [] : ss.map(s => h("div", { class: "chk" }, h("span", { class: "pri" + (s.done ? "" : " off") }, icon(s.done ? "check" : s.t === "qual" ? "lightning" : s.t === "goal" ? "flag-checkered" : "sneaker-move")),
      h("span", { class: "n", style: s.done ? "color:var(--muted)" : "" }, plabel(s), h("div", { class: "m" }, s.done ? "erledigt" : pinfo(s))),
      s.done ? null : h("button", { class: "btn sm plain icb", "aria-label": plabel(s) + " starten", onclick: () => trackOpen(null, false, pwo(p, s)) }, icon("play"))))),
    h("div", { class: "row", style: "margin-top:14px" }, h("button", { class: "btn ghost sm", onclick: () => planAll(row) }, icon("list-checks"), "  Ganzer Plan"),
      h("button", { class: "btn danger sm", onclick: e => { if (confirm("Trainingsplan wirklich beenden? Deine Läufe bleiben erhalten.")) act(async () => { await store.remove(row.id); rerender(); }); } }, icon("trash"), "  Plan beenden")), msg)];
}
