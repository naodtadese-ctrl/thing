// Karten: OpenFreeMap (Vektorkarte aus OpenStreetMap, ohne Schluessel, auch fuer oeffentliche Apps erlaubt), gezeichnet von MapLibre
// als Ebene in Leaflet. Ersatz und Ansicht "Gelände": OpenTopoMap. Die Bibliothek (1 MB) wird erst geladen, wenn eine Karte aufgeht.
const OFM = "https://tiles.openfreemap.org";
const OFM_ATTR = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a>, Daten von <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

// Eigener dunkler Stil in den Farben der App. Wege und Pfade sind heller als kleine Strassen, damit man Laufstrecken erkennt.
function mapStyle() {
  const src = "openmaptiles", z = (...p) => ["interpolate", ["exponential", 1.4], ["zoom"], ...p];
  const name = ["coalesce", ["get", "name:latin"], ["get", "name"]];                       // Namen wie vor Ort (St. Gallen, Genève)
  const cls = (...c) => ["match", ["get", "class"], c, true, false], line = ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false];
  const lay = (id, type, sl, x) => ({ id, type, source: src, "source-layer": sl, ...x });
  const road = (id, c, color, width, x = {}) => lay(id, "line", "transportation", { filter: ["all", line, cls(...c)], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": color, "line-width": width, "line-opacity": ["match", ["get", "brunnel"], "tunnel", .4, 1] }, ...x });
  const text = (id, sl, color, size, x = {}, l = {}) => lay(id, "symbol", sl, { layout: { "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": size, "text-max-width": 8, ...l }, paint: { "text-color": color, "text-halo-color": "#080b14", "text-halo-width": 1.4 }, ...x });
  return {
    version: 8, name: "Thing", glyphs: OFM + "/fonts/{fontstack}/{range}.pbf",
    sources: { [src]: { type: "vector", url: OFM + "/planet" } },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#0a0e18" } },
      lay("siedlung", "fill", "landuse", { filter: cls("residential", "commercial", "industrial", "retail"), paint: { "fill-color": "#0f1524", "fill-opacity": .8 } }),
      lay("wald", "fill", "landcover", { filter: cls("wood"), paint: { "fill-color": "#0c1a22", "fill-opacity": .9 } }),
      lay("wiese", "fill", "landcover", { filter: cls("grass"), paint: { "fill-color": "#0c151e", "fill-opacity": .7 } }),
      lay("eis", "fill", "landcover", { filter: cls("ice"), paint: { "fill-color": "#1a2438", "fill-opacity": .7 } }),
      lay("sport", "fill", "landuse", { filter: cls("pitch", "track", "stadium", "playground"), minzoom: 12, paint: { "fill-color": "#122033" } }),
      lay("wasser", "fill", "water", { filter: ["!=", ["get", "brunnel"], "tunnel"], paint: { "fill-color": "#13233f" } }),
      lay("bach", "line", "waterway", { filter: ["!=", ["get", "brunnel"], "tunnel"], paint: { "line-color": "#18294a", "line-width": z(8, .5, 14, 1.4, 18, 5) } }),
      lay("haus", "fill", "building", { minzoom: 13, paint: { "fill-color": "#151d30", "fill-outline-color": "#1c2740", "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14, 1] } }),
      lay("piste", "line", "aeroway", { minzoom: 10, filter: ["all", line, cls("runway", "taxiway")], paint: { "line-color": "#1b2338", "line-width": z(10, 1, 17, 24) } }),
      road("bahn", ["rail", "transit"], "#27324b", z(9, .5, 14, 1.2, 18, 3), { minzoom: 9 }),
      road("klein", ["minor", "service", "busway"], "#232f4a", z(11, .5, 13, 1.4, 15, 4, 18, 16), { minzoom: 11 }),
      road("mittel", ["secondary", "tertiary"], "#2b395a", z(8, .5, 12, 1.8, 15, 5.5, 18, 20), { minzoom: 8 }),
      road("gross", ["primary", "trunk"], "#334369", z(6, .5, 11, 2, 15, 7, 18, 24), { minzoom: 6 }),
      road("autobahn", ["motorway"], "#3b4d78", z(5, .5, 10, 2.2, 15, 9, 18, 28), { minzoom: 5 }),
      road("feldweg", ["track"], "#5a6f9e", z(12, .6, 15, 1.6, 18, 4), { minzoom: 12 }),
      // Trottoirs (footway) dunkler, damit sie die Stadt nicht ueberladen; Pfade, Treppen und Velowege heller
      road("weg", ["path", "pedestrian"], null, null, { minzoom: 12, layout: { "line-cap": "butt", "line-join": "round" }, paint: { "line-color": ["match", ["get", "subclass"], "footway", "#475a86", "#6d84b8"], "line-width": z(12, .6, 15, 1.4, 18, 3.2), "line-dasharray": [3, 1.4], "line-opacity": ["match", ["get", "brunnel"], "tunnel", .4, 1] } }),
      lay("kanton", "line", "boundary", { minzoom: 6, filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]], paint: { "line-color": "#36456a", "line-width": 1, "line-dasharray": [2, 3] } }),
      lay("land", "line", "boundary", { filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], paint: { "line-color": "#52659a", "line-width": z(3, .6, 12, 2) } }),
      text("t-strasse", "transportation_name", "#8896b8", z(13, 10, 18, 14), { minzoom: 13, filter: ["!", cls("ferry", "aerialway")] }, { "symbol-placement": "line", "text-rotation-alignment": "map", "symbol-spacing": 320 }),
      text("t-see", "water_name", "#6f8dc9", 12, { filter: line }, { "text-font": ["Noto Sans Italic"], "symbol-placement": "line" }),
      text("t-wasser", "water_name", "#6f8dc9", 12, { filter: ["!", line] }, { "text-font": ["Noto Sans Italic"] }),
      text("t-gipfel", "mountain_peak", "#a9b9dd", 11, { minzoom: 10 }, { "text-field": ["concat", name, ["case", ["has", "ele"], ["concat", "\n", ["to-string", ["get", "ele"]], " m"], ""]] }),
      text("t-quartier", "place", "#8896b8", z(11, 11, 15, 13), { minzoom: 10.5, filter: cls("suburb", "neighbourhood", "quarter", "hamlet", "isolated_dwelling") }),
      text("t-dorf", "place", "#b4c4e8", z(9, 11, 14, 15), { minzoom: 8.5, filter: cls("village") }),
      text("t-stadt", "place", "#cfe0ff", z(5, 11, 12, 18), { minzoom: 4, maxzoom: 15, filter: cls("city", "town") }, { "text-font": ["Noto Sans Bold"], "symbol-sort-key": ["coalesce", ["get", "rank"], 99] }),
      text("t-land", "place", "#cfe0ff", 13, { maxzoom: 7, filter: cls("country") }, { "text-field": ["coalesce", ["get", "name:de"], name], "text-font": ["Noto Sans Bold"] })
    ]
  };
}

// Helle Strassenkarte: fertiger Stil von OpenFreeMap, aber mit Namen wie vor Ort statt englischen
async function streetStyle() {
  const r = await fetch(OFM + "/styles/liberty"); if (!r.ok) throw new Error("Stil " + r.status);
  const st = await r.json();
  st.layers = st.layers.map(l => JSON.parse(JSON.stringify(l).split('"name_en"').join(/country/.test(l.id) ? '"name:de"' : '"name:latin"')));
  // Wege ab Zoom 13 und deutlich braun (im Original weiss auf hell), Kantons- und Gemeindegrenzen zurueckhaltend, damit sie nicht wie Wege aussehen
  st.layers.forEach(l => {
    if (/^(road|bridge|tunnel)_path_pedestrian$/.test(l.id)) { l.minzoom = 12; Object.assign(l.paint, { "line-color": "#a0643c", "line-width": ["interpolate", ["exponential", 1.2], ["zoom"], 12, .7, 14, 1.2, 20, 6], "line-dasharray": [3, 1.4] }); }
    if (l.id === "boundary_3") l.paint["line-opacity"] = .35;
  });
  return st;
}

// MapLibre nachladen (eigene Dateien, geht auch per Doppelklick). Klappt es nicht, darf es der naechste Aufruf nochmals versuchen.
let glReady = null;
function glLoad() {
  if (glReady) return glReady;
  const js = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.append(s); });
  const p = (async () => {
    const c = document.createElement("canvas"), g = c.getContext("webgl2") || c.getContext("webgl"); if (!g) throw new Error("kein WebGL");
    const ex = g.getExtension("WEBGL_lose_context"); if (ex) ex.loseContext();
    if (!document.getElementById("gl-css")) document.head.append(Object.assign(document.createElement("link"), { id: "gl-css", rel: "stylesheet", href: "vendor/maplibre/maplibre-gl.css" }));
    if (!window.maplibregl) await js("vendor/maplibre/maplibre-gl.js");
    if (!L.MaplibreGL) await js("vendor/maplibre/leaflet-maplibre-gl.js");
    // Wie das Original, aber mit Pruefung: Die Bruecke rechnet erst im naechsten Bild weiter, dann kann die Karte schon zu sein
    L.MaplibreGL.include({
      _transitionEnd() {
        L.Util.requestAnimFrame(() => {
          if (!this._map || !this._glMap) return;
          const m = this._map, c = m.getCenter(), zoom = m.getZoom();
          this._resizeContainer(); L.DomUtil.setTransform(this._glMap._actualCanvas, m.latLngToContainerPoint(m.getBounds().getNorthWest()), 1);
          this._glMap.once("moveend", () => { if (this._map) this._zoomEnd(); });
          this._glMap.jumpTo({ center: [c.lng, c.lat], zoom: zoom - 1 });
        });
      }
    });
  })();
  glReady = p; p.catch(() => { if (glReady === p) glReady = null; });
  return p;
}

const within = (p, ms) => Promise.race([p, new Promise((ok, no) => setTimeout(() => no(new Error("zu langsam")), ms))]);

// withSwitch === false: ohne Umschalter oben rechts (Aufzeichnung, Zusammenfassung)
function mapTiles(m, withSwitch) {
  const provs = [["Dunkel", mapStyle], ["Gelände", null], ["Strassen", streetStyle]];
  let layer = null, run = 0, timer = 0, dead = false, back = 0;
  m.setMinZoom(3); m.setMaxZoom(19);                                                              // sonst zoomt fitBounds bei einem sehr kurzen Lauf ins Unendliche
  const clear = () => { clearInterval(timer); timer = 0; if (layer) { const l = layer; layer = null; try { m.removeLayer(l); } catch (e) { } } };
  const light = on => m.getContainer().classList.toggle("map-light", on);                          // helle Karte: geplante Route dunkel zeichnen (style.css)
  const topo = (fallback) => {
    let good = 0, bad = 0, ask = false; const my = run; light(false);
    layer = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { subdomains: "abc", maxNativeZoom: 17, maxZoom: 19, attribution: 'Kartendaten &copy; OpenStreetMap-Mitwirkende, SRTM | Darstellung &copy; <a href="https://opentopomap.org" target="_blank" rel="noopener">OpenTopoMap</a> (CC-BY-SA)' });
    layer.on("tileerror", () => bad++); layer.on("tileload", () => { good++; if (my === run) light(true); }); layer.addTo(m);   // hell erst, wenn wirklich etwas da ist
    // Als Ersatz: zurueck zur gewaehlten Karte, sobald OpenFreeMap antwortet. Laeuft die Ersatzkarte im Grossen und Ganzen, hoechstens zweimal, sonst wechselt es bei halbem Ausfall hin und her.
    if (fallback !== undefined) timer = setInterval(async () => {
      if (my !== run || ask || document.hidden || (good > bad && back >= 2)) return;
      ask = true;
      try { const r = await within(fetch(OFM + "/planet", { cache: "no-store" }), 10000); if (r.ok && my === run && !dead) { back++; use(fallback); } } catch (e) { }
      ask = false;
    }, 15000);
  };
  const use = async i => {
    const my = ++run; clear();
    if (!provs[i][1]) return topo();
    const spare = () => { if (my !== run || dead) return; ++run; clear(); topo(i); };              // Ersatzkarte
    let style, g; try { style = await within(glLoad().then(() => provs[i][1]()), 15000); } catch (e) { return spare(); }
    if (my !== run || dead) return;
    try {
      layer = L.maplibreGL({ style, attributionControl: { customAttribution: OFM_ATTR }, fadeDuration: reduce ? 0 : 200, pixelRatio: Math.min(window.devicePixelRatio || 1, 2) });
      layer.addTo(m); g = layer.getMaplibreMap(); light(provs[i][1] === streetStyle);
    } catch (e) {                                                                                 // z. B. kein Grafikspeicher mehr frei
      if (layer && !layer._glMap) layer._glMap = { remove() { } };                                // sonst laesst sich die halb gebaute Ebene nicht entfernen und wirft bei jeder Bewegung Fehler
      return spare();
    }
    let alive = false, bad = 0, gone = 0, t0 = Date.now(), tick = t0; const lost = new Map();
    g.on("sourcedata", e => { if (e.tile) alive = true; });
    g.on("error", e => {
      if (e.tile && e.tile.tileID) { const c = e.tile.tileID.canonical; lost.set(e.sourceId + c.key, [e.sourceId, { x: c.x, y: c.y, z: c.z }]); if (!alive && ++bad >= 3) spare(); }
      else if (!alive) spare();
    });
    g.on("webglcontextlost", () => { gone = Date.now(); }); g.on("webglcontextrestored", () => { gone = 0; alive = false; bad = 0; t0 = Date.now(); lost.clear(); });   // laedt alles neu, auch das kann scheitern
    timer = setInterval(() => {
      if (my !== run) return;
      const now = Date.now(), slept = now - tick > 8000; tick = now;
      if (document.hidden || slept) { t0 = now; return; }                                         // Zeit im Hintergrund zaehlt nicht als Wartezeit
      if (gone && Date.now() - gone > 4000) return use(i);                                        // iPhone hat die Grafik weggeraeumt und nicht zurueckgegeben
      if (!alive && Date.now() - t0 > 15000) return spare();                                      // Dienst antwortet nicht
      if (!lost.size || navigator.onLine === false) return;                                       // im Funkloch fehlende Kacheln nachholen
      const l = [...lost.values()]; lost.clear(); l.forEach(([s, id]) => { try { g.refreshTiles(s, [id]); } catch (e) { } });
    }, 5000);
  };
  // Wer die Karte waehrend des Flugs zu "Mein Standort" anfasst, bricht ihn ohne zoomend ab. Die Bruecke bliebe sonst stehen.
  m.on("dragstart", () => { if (layer && layer._zooming && layer._glMap && layer._zoomEnd) layer._zoomEnd(); });
  m.on("unload", () => { dead = true; run++; clearInterval(timer); });
  use(0);
  if (withSwitch === false) return;
  const ctl = L.control({ position: "topright" });
  ctl.onAdd = () => { const d = L.DomUtil.create("div", "mapsw"); provs.forEach((p, i) => { const b = L.DomUtil.create("button", "", d); b.textContent = p[0]; b.onclick = e => { e.stopPropagation(); use(i); }; }); L.DomEvent.disableClickPropagation(d); return d; };
  ctl.addTo(m);
}
