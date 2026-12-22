// Gezeichnete, animierte Strichfiguren (keine Fotos, keine echten Personen)
(function () {
  const SEG = { th: 48, sk: 46, ua: 34, fa: 32, ft: 14 };
  const D = a => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)];
  const pt = (p, a, k) => { const d = D(a); return [p[0] + d[0] * k, p[1] + d[1] * k]; };
  function ik(S, T, l1, l2, b) {
    const dx = T[0] - S[0], dy = T[1] - S[1], d = Math.hypot(dx, dy) || 1;
    const dd = Math.min(Math.max(d, Math.abs(l1 - l2) + .5), l1 + l2 - .01);
    const a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const ux = dx / d, uy = dy / d;
    return { mid: [S[0] + ux * a - uy * hh * b, S[1] + uy * a + ux * hh * b], end: [S[0] + ux * dd, S[1] + uy * dd] };
  }
  const torso = k => { const sp = k.sp || 0; const mid = pt(k.hip, k.t, 30); return { mid, neck: pt(mid, k.t + sp, 30), sh: pt(mid, k.t + sp, 22) }; };
  const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  // Autorenform -> numerische Schluessel mit Zielpunkten
  function compile(k) {
    const o = { hip: k.hip, t: k.t, sp: k.sp || 0, hd: k.hd || 0, fo: k.fo == null ? 0 : k.fo, fo2: k.fo2 == null ? (k.fo == null ? 0 : k.fo) : k.fo2, ab: k.Ab || 1, lb: k.Lb || -1 };
    const T = torso(o);
    const arm = (tg, an) => {
      if (tg) return { h: tg };
      const e = pt(T.sh, an[0], SEG.ua), h = pt(e, an[1], SEG.fa);
      o._ab = cross([e[0] - T.sh[0], e[1] - T.sh[1]], [h[0] - e[0], h[1] - e[1]]) >= 0 ? 1 : -1; return { h };
    };
    const leg = (tg, an) => {
      if (tg) return { k: tg };
      const kn = pt(k.hip, an[0], SEG.th), a = pt(kn, an[1], SEG.sk);
      o._lb = cross([kn[0] - k.hip[0], kn[1] - k.hip[1]], [a[0] - kn[0], a[1] - kn[1]]) >= 0 ? 1 : -1; return { k: a };
    };
    o.H = arm(k.A, k.Aa || [90, 90]).h;
    if (k.Aa && !k.A) o.ab = o._ab;
    const a2 = (k.A2 || k.A2a) ? arm(k.A2, k.A2a) : { h: o.H }; o.H2 = a2.h; o.ab2 = (k.A2a && !k.A2) ? o._ab : o.ab;
    o.K = leg(k.L, k.La || [90, 90]).k;
    if (k.La && !k.L) o.lb = o._lb;
    const l2 = (k.L2 || k.L2a) ? leg(k.L2, k.L2a) : { k: o.K }; o.K2 = l2.k; o.lb2 = k.Lb2 || ((k.L2a && !k.L2) ? o._lb : o.lb);
    return o;
  }
  const lerp = (a, b, u) => a + (b - a) * u;
  const lp = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  function mix(a, b, u) {
    return { hip: lp(a.hip, b.hip, u), t: lerp(a.t, b.t, u), sp: lerp(a.sp, b.sp, u), hd: lerp(a.hd, b.hd, u), fo: lerp(a.fo, b.fo, u), fo2: lerp(a.fo2, b.fo2, u),
      H: lp(a.H, b.H, u), H2: lp(a.H2, b.H2, u), K: lp(a.K, b.K, u), K2: lp(a.K2, b.K2, u), ab: a.ab, ab2: a.ab2, lb: a.lb, lb2: a.lb2 };
  }
  const MUSREG = {
    "Brust": (P) => lp(P.hip, P.sh, .8), "Schultern": P => P.sh, "Trizeps": P => lp(P.sh, P.el, .5), "Bizeps": P => lp(P.sh, P.el, .5), "Unterarme": P => lp(P.el, P.H, .5),
    "Bauch": P => lp(P.hip, P.sh, .35), "Unterer Rücken": P => lp(P.hip, P.sh, .2), "Latissimus": P => lp(P.hip, P.sh, .65), "Mittlerer Rücken": P => lp(P.hip, P.sh, .6), "Trapez": P => lp(P.hip, P.neck, .85),
    "Gesäss": P => P.hip, "Quadrizeps": P => lp(P.hip, P.kn, .55), "Beinbeuger": P => lp(P.hip, P.kn, .55), "Waden": P => lp(P.kn, P.K, .5), "Adduktoren": P => lp(P.hip, P.kn, .4), "Abduktoren": P => P.hip, "Nacken": P => P.neck
  };
  const NS = "http://www.w3.org/2000/svg";
  const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const ln = (a, b, c, w, o) => el("line", { x1: a[0].toFixed(1), y1: a[1].toFixed(1), x2: b[0].toFixed(1), y2: b[1].toFixed(1), stroke: c, "stroke-width": w, "stroke-linecap": "round", opacity: o == null ? 1 : o });
  const NEAR = "#cfe0ff", FAR = "#5f78ad", BLUE = "#3d73ff";

  function build(def, ex, mode) {
    const v = def.v || [0, -60, 300, 250];
    const svg = el("svg", { viewBox: v.join(" "), class: "fig", role: "img", "aria-label": ex.name });
    const fid = "gb" + (++window._fid || (window._fid = 1)); const defs = el("defs", {}); defs.innerHTML = '<filter id="' + fid + '" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="9"/></filter>';
    svg.append(defs);
    const g = el("g", {}); svg.append(g);
    const comp = def.keys.map(compile);
    const parts = { glow: el("g", { filter: "url(#" + fid + ")" }), body: el("g", {}) };
    if (def.ground !== false) g.append(ln([-400, 170], [700, 170], "rgba(150,185,255,.28)", 2));
    (def.props || []).forEach(p => {
      if (p[0] === "box") g.append(el("rect", { x: p[1], y: p[2], width: p[3], height: p[4], rx: 6, fill: "rgba(61,115,255,.14)", stroke: BLUE, "stroke-width": 2 }));
      if (p[0] === "bar") { g.append(ln([p[1] || 95, p[2]], [p[3] || 205, p[2]], BLUE, 5)); }
      if (p[0] === "wall") g.append(ln([p[1], p[2] == null ? -60 : p[2]], [p[1], 170], "rgba(150,185,255,.35)", 4));
    });
    g.append(parts.glow, parts.body);
    const prim = ex.prim || [], sec = ex.sec || [];
    function pose(P) {
      const T = torso(P); P.sh = T.sh; P.neck = T.neck;
      const a1 = ik(T.sh, P.H, SEG.ua, SEG.fa, P.ab), a2 = ik(T.sh, P.H2, SEG.ua, SEG.fa, P.ab2);
      const l1 = ik(P.hip, P.K, SEG.th, SEG.sk, P.lb), l2 = ik(P.hip, P.K2, SEG.th, SEG.sk, P.lb2);
      P.el = a1.mid; P.Hh = a1.end; P.kn = l1.mid; P.Ke = l1.end;
      const head = pt(T.neck, P.t + P.sp + P.hd, 17);
      if (svg._pts) svg._pts.push(P.hip, T.mid, T.neck, T.sh, a1.mid, a1.end, a2.end, l1.mid, l1.end, l2.end, pt(l1.end, P.fo, 14), pt(l2.end, P.fo2, 14), [head[0] - 12, head[1] - 12], [head[0] + 12, head[1] + 12]);
      const b = parts.body; b.textContent = "";
      b.append(ln(a2.mid ? T.sh : T.sh, a2.mid, FAR, 7), ln(a2.mid, a2.end, FAR, 7));
      b.append(ln(P.hip, l2.mid, FAR, 8), ln(l2.mid, l2.end, FAR, 8), ln(l2.end, pt(l2.end, P.fo2, SEG.ft), FAR, 6));
      b.append(ln(P.hip, T.mid, NEAR, 13), ln(T.mid, T.neck, NEAR, 13));
      b.append(ln(P.hip, l1.mid, NEAR, 9), ln(l1.mid, l1.end, NEAR, 9), ln(l1.end, pt(l1.end, P.fo, SEG.ft), NEAR, 7));
      b.append(ln(T.sh, a1.mid, NEAR, 8), ln(a1.mid, a1.end, NEAR, 8));
      b.append(el("circle", { cx: head[0].toFixed(1), cy: head[1].toFixed(1), r: 11, fill: "#06070b", stroke: NEAR, "stroke-width": 5 }));
      (def.props || []).forEach(p => {
        if (p[0] !== "db") return;
        const hnd = p[1] === "far" ? a2.end : a1.end, w = p[2] || 0;
        const hx = hnd[0], hy = hnd[1];
        b.append(ln([hx - 11, hy], [hx + 11, hy], "#8fb0ff", 4), el("rect", { x: (hx - 15).toFixed(1), y: (hy - 8).toFixed(1), width: 6, height: 16, rx: 2, fill: BLUE }), el("rect", { x: (hx + 9).toFixed(1), y: (hy - 8).toFixed(1), width: 6, height: 16, rx: 2, fill: BLUE }));
      });
      const gl = parts.glow; gl.textContent = "";
      const bodyPts = { hip: P.hip, sh: P.sh, neck: P.neck, el: P.el, H: a1.end, kn: P.kn, K: l1.end };
      const done = new Set();
      [[prim, .85, 17], [sec, .4, 12]].forEach(([list, op, r]) => list.forEach(m => {
        if (done.has(m) || !MUSREG[m]) return; done.add(m);
        const c = MUSREG[m](bodyPts); gl.append(el("circle", { cx: c[0].toFixed(1), cy: c[1].toFixed(1), r, fill: BLUE, opacity: op }));
      }));
    }
    svg._set = pose; svg._keys = comp; svg._def = def; svg._ex = ex;
    svg._frame = (u) => { // u: 0..1 Phase
      const ks = comp;
      if (ks.length === 2) { const p = (1 - Math.cos(u * 2 * Math.PI)) / 2; pose(mix(ks[0], ks[1], p)); }
      else { const x = u * (ks.length - 1), i = Math.min(ks.length - 2, Math.floor(x)); const f = x - i; pose(mix(ks[i], ks[i + 1], f * f * (3 - 2 * f))); }
    };
    // Ausschnitt an die Bewegung anpassen
    svg._pts = [];
    const nS = comp.length === 2 ? 8 : (comp.length - 1) * 4;
    for (let i = 0; i <= nS; i++) svg._frame(comp.length === 2 ? i / nS : i / nS);
    (def.props || []).forEach(p => { if (p[0] === "box") svg._pts.push([p[1], p[2]], [p[1] + p[3], p[2] + p[4]]); if (p[0] === "bar") svg._pts.push([p[1], p[2] - 6], [p[3], p[2]]); if (p[0] === "wall") svg._pts.push([p[1] - 6, p[2] == null ? -60 : p[2]]); });
    svg._pts.push([0, 172]);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    svg._pts.forEach(q => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
    svg._pts = null;
    const cw = x1 - x0, ch = y1 - y0, pad = 26;
    let w = Math.max(cw + pad * 2, (ch + pad * 2) * 1.25, 180), hh2 = w * .8;
    if (hh2 < ch + pad * 2) { hh2 = ch + pad * 2; w = hh2 / .8; }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    svg.setAttribute("viewBox", [(cx - w / 2).toFixed(1), (cy - hh2 / 2).toFixed(1), w.toFixed(1), hh2.toFixed(1)].join(" "));
    svg.style.aspectRatio = "5/4";
    if (mode === "start") svg._frame(0);
    else if (mode === "end") svg._frame(comp.length === 2 ? .5 : .5);
    else svg._frame(0);
    return svg;
  }
  // gemeinsame Animationsschleife
  const live = new Set(); let raf = 0;
  function loop(t) {
    live.forEach(s => {
      if (!s.isConnected) { live.delete(s); return; }
      const per = s._period || 3600; s._frame((Math.max(0, t - s._t0) % per) / per);   // die Bildzeit kann knapp vor dem Start liegen
    });
    raf = live.size ? requestAnimationFrame(loop) : 0;
  }
  window.Fig = {
    static: (id, ex, mode) => { const d = window.POSES[id]; return d ? build(d, ex, mode || "end") : document.createElement("span"); },
    live: (id, ex, period) => {
      const d = window.POSES[id]; if (!d) return document.createElement("span");
      const s = build(d, ex, "start"); s._period = period || 3600; s._t0 = performance.now();
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) { live.add(s); if (!raf) raf = requestAnimationFrame(loop); }
      return s;
    }
  };
})();
