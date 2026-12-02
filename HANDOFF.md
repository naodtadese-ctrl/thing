# Thing: Übergabe für die Weiterarbeit in Claude Code

Stand: 2. Dezember 2026, abends. Diese Datei beschreibt, was fertig ist, was mitten in der Arbeit liegt und was man über das Projekt wissen muss, bevor man etwas anfasst.

## Kurzfassung

- **Was:** Thing ist Naods persönliche Fitness-App. Web-App ohne Build-Schritt, läuft auf dem iPhone als Home-Bildschirm-App und im Browser am PC.
- **Live:** https://naodtadese-ctrl.github.io/thing/ (GitHub Pages, Branch `main`, Ordner `/`)
- **Repo:** https://github.com/naodtadese-ctrl/thing (öffentlich)
- **Dieser Branch (`tracking-wip`):** `main` plus die angefangene Live-Aufzeichnung (`track.js`), diese Datei und der Ordner `tests/`. Auf `main` ist davon noch nichts.
- **Nächster Schritt:** die Live-Aufzeichnung fertig einbauen, siehe Abschnitt "In Arbeit".

## Was der Nutzer zuletzt wollte (noch offen)

Wörtlich: "kannst du die app so machen das sie wie strava deine route mitgeht und dir am ende ein zusammenfassung der route gibt mit zeit und allem. und das du auch eigene random touren machen kannst und es die einfach mitverfolgt und aufnimmt. und so das deine läufe gespeichert werden damit man sein progress sehen kann das soll verbunden werden mit dem belohnungssystem"

Also vier Dinge:
1. Eine erzeugte oder gespeicherte Route live mitlaufen (GPS, Karte folgt).
2. Freie Touren ohne geplante Route aufzeichnen.
3. Am Ende eine Zusammenfassung (Zeit, Distanz, Tempo und so weiter), der Lauf wird gespeichert und der Fortschritt ist sichtbar.
4. Alles zählt für das Belohnungssystem (Punkte, Gipfel, Abzeichen).

## Fertig und live (Branch `main`, Commit 1a70e49)

- **Routen:** Rundkurs nach eingegebenen Kilometern (Joggen oder Wandern), ohne API-Schlüssel. Routing über BRouter, Ersatz OSRM. Karte mit Leaflet, Kacheln von Esri mit automatischem Wechsel auf andere Anbieter. Routen speichern, GPX-Export.
- **Journal:** Läufe von Hand eintragen (Datum, Art, km, Minuten, Gefühl, Notiz), Verlauf, Wochenzahlen.
- **Essen:** Mahlzeiten pro Tag mit kcal und Eiweiss.
- **Ziele:** Wochenziel km, Kalorienziel, Gewohnheiten zum Abhaken mit Serie.
- **Growth:** sechs Kraft-Reihen von Calisthenics bis Einzelhantel mit automatischem Aufstieg, Mobilitäts-Flows, geführter Timer mit Pausen je Übung, gezeichnete animierte Strichfiguren für alle 47 Übungen.
- **Fortschritt:** Punkte aus allen Einträgen, zehn Schweizer Gipfel als Stufen, Serie, Wochenübersicht, 18 Abzeichen, eigene Belohnungen pro Gipfel, Feier-Animation. Chip oben rechts in jeder Ansicht.
- **iPhone-Korrekturen:** Vollbild ohne toten Streifen unten, Datumsfelder laufen nicht mehr über.

Nicht vom Nutzer bestätigt: ob die letzte iPhone-Korrektur (Streifen unten, Datumsfelder) auf seinem Gerät wirklich sitzt. Er hat danach direkt die nächste Funktion bestellt. Bei Gelegenheit nachfragen oder Screenshot zeigen lassen.

## In Arbeit: Live-Aufzeichnung

### Was es schon gibt

`track.js` ist komplett geschrieben, aber **noch nie gelaufen** und **nirgends eingebunden**. Es fehlen die Einbindung in `index.html`, die Aufrufe aus `app.js`, das gesamte CSS und die Verbindung zum Punktesystem. Die Live-App ist davon unberührt.

Was `track.js` enthält:

| Funktion | Zweck |
|---|---|
| `trackOpen(plan, restored)` | Öffnet die Aufnahme als Vollbild-Ebene. `plan` ist `{ name, km, coords: [[lat,lng],...], profile }` oder `null` für eine freie Tour. |
| `tfix(pos)` | Verarbeitet einen GPS-Punkt: filtert ungenaue Punkte, Zittern und Sprünge, zählt Distanz und Höhenmeter, bildet Kilometerzeiten, sagt jeden Kilometer an. |
| `tplan(p)` | Abgleich mit der geplanten Route: besuchte Abschnitte, Warnung ab 60 m Abstand, Ansage am Ziel. |
| `tstart`, `tpause`, `tresume`, `tfinish`, `tcancel` | Ablauf der Aufnahme. Nach einer Pause beginnt ein neues Streckenstück, damit die Pause keine Distanz zählt. |
| `tlock()` | Sperrbildschirm gegen versehentliche Berührungen, Entsperren durch Halten. |
| `trackData()` | Baut aus der Aufnahme den Journal-Eintrag (Felder siehe Datenmodell). |
| `runView(d, opt)` | Zusammenfassung: Karte, Kennzahlen, Kilometerzeiten, Höhenprofil, neue Rekorde. Mit `opt.fresh` direkt nach der Aufnahme (Speichern oder Verwerfen), mit `opt.run` später aus dem Journal. |
| `runThumb(track, size)` | Kleine SVG-Vorschau einer Strecke für die Journal-Liste. |
| `runRecords(list)` | Bestwerte über alle Läufe (längste Strecke, bestes Tempo, schnellster Kilometer, meiste Höhenmeter). |
| `runPoints(d)` | Punkte für einen Lauf: `20 + 15 pro km + 1 pro 10 Höhenmeter`. |
| `trackRestore()` | Nimmt eine unterbrochene Aufnahme nach dem App-Start wieder auf (liegt in `localStorage` unter `thing-rec`). |
| `tenc`, `tdec`, `tsimplify`, `tdense` | Strecke kodieren, dekodieren, ausdünnen, verdichten. |

### Was noch zu tun ist, in dieser Reihenfolge

1. **`app.js`: Kacheln auslagern.** `track.js` ruft `mapTiles(map, mitUmschalter)` auf, die Funktion gibt es noch nicht. Den Anbieter-Teil aus `initMap` (Liste `provs`, `useProv`, Umschalter oben rechts) in `mapTiles(m, withSwitch)` verschieben und `initMap` sie aufrufen lassen. Bei `withSwitch === false` keinen Umschalter anzeigen.
2. **`index.html`:** `<script src="track.js"></script>` nach `progress.js` und vor `app.js`.
3. **`sw.js`:** `"track.js"` in `SHELL` aufnehmen und `CACHE` auf `thing-v6` erhöhen.
4. **`style.css`: alle Klassen für `track.js` schreiben.** Es gibt noch keine einzige davon:
   - Aufnahme: `.tk` und `.tk.in` (Vollbild-Ebene, einblenden), `.tk-map`, `.tk-top`, `.tk-ic`, `.tk-gps` mit Zuständen `.ok`, `.mid`, `.bad` (erstes Kind `<i>` ist der Statuspunkt), `.tk-panel`, `.tk-plan`, `.tk-big` (drei Spalten, je `<b>` und `<span>`), `.tk-sub`, `.tk-hint` und `.tk-hint.warn`, `.tk-btns`, `.tk-go`
   - Sperre: `.tk-lock`, `.lk-t`, `.lk-d`, `.lk-b` und `.lk-b.hold`
   - Karte: `.me-dot` (eigene Position, pulsierend), `.end-dot` (Ziel)
   - Zusammenfassung: `.sum-map`, `.card.stat.sum`, `.spl` (Zeilen aus `<span>`, `<i><u></u></i>`, `<b>`, schnellste Zeile `.best`), `.elev` (SVG mit `polygon` und `polyline`), `.rth` (SVG mit `polyline`)
   - **Wichtig:** kein `position: fixed` verwenden, siehe "iPhone-Fallen". Ebenen `position: absolute; inset: 0` im `body`, wie `.gp` und `.pcel`.
5. **`app.js`, Ansicht Routen (`viewRoutes`, `savedRoutes`):**
   - oben eine Zeile "Frei loslaufen" mit Start-Knopf: `trackOpen(null)`
   - im Ergebnis einer erzeugten Route (`showOut`) ein Knopf "Route starten": `trackOpen({ name: name.value, km: current.km, coords: current.coords, profile: current.profile })`
   - bei gespeicherten Routen ein Start-Knopf (nur Symbol, sonst wird die Zeile auf dem iPhone zu eng)
6. **`app.js`, Ansicht Journal (`viewJournal`):**
   - Knopf "Lauf aufzeichnen" oben
   - Einträge mit `r.data.track` bekommen `runThumb(...)` links und öffnen bei Tipp `runView(r.data, { run: r })`
   - neuer Block "Entwicklung": Kilometer pro Woche für die letzten 8 Wochen als Balken, dazu die Bestwerte aus `runRecords(store.of("run"))`
7. **`app.js`, `boot()`:** nach `setupShell(); show(true);` einmal `trackRestore()` aufrufen.
8. **`progress.js`: Belohnungssystem anbinden.**
   - In `pcalc()` bei Läufen `+ Math.round((r.data.gain || 0) / 10)` ergänzen, damit es zu `runPoints()` passt. Am besten `runPoints(r.data)` direkt verwenden.
   - Drei Abzeichen ergänzen: `gps1` "Aufgezeichnet" (erste Tour mit GPS, Feld `gps`), `plan1` "Routentreu" (eine geplante Route zu mindestens 90 % abgelaufen, Feld `plan.done`), `hm500` "Höhenflug" (500 Höhenmeter in einer Tour, Feld `gain`). Symbole `navigation-arrow`, `flag-checkered`, `mountains` sind in der eingebundenen Phosphor-Schrift vorhanden.
   - Den Text "So gibt es Punkte" um die Höhenmeter ergänzen.
9. **`ANLEITUNG.md`:** Abschnitt zur Aufzeichnung, vor allem der Hinweis "App offen lassen, Bildschirm an".
10. **Testen**, siehe Abschnitt "Testen". Danach nach `main` zusammenführen und pushen.

### Bekannte Stellen in `track.js`, die man prüfen sollte

- **Ungetestet als Ganzes.** Tippfehler und Denkfehler sind wahrscheinlich. Zuerst im Browser mit simulierten GPS-Punkten laufen lassen.
- **Balkenbreite der Kilometerzeiten** in `runView` (Klasse `.spl`): Die Formel ist unnötig verschachtelt. Gemeint ist schlicht `schnellstes Tempo / dieses Tempo * 100`.
- **Filter-Schwellen in `tfix`** sind Schätzwerte: Genauigkeit schlechter als 40 m wird verworfen, Mindestbewegung 4 bis 8 m, Sprünge über 11 m/s werden verworfen. Erst ein echter Lauf zeigt, ob das passt.
- **Restdistanz bei geplanter Route** ist bewusst einfach: geplante Länge minus gelaufene Distanz. Der Abgleich mit der Route dient nur der Warnung "neben der Route" und der Prozentzahl in der Zusammenfassung. Bei Routen mit Hin- und Rückweg auf demselben Stück zählt die Prozentzahl zu grosszügig.
- **Sprachansage** nutzt `speechSynthesis`. Ob iOS sie in der Home-Bildschirm-App zuverlässig spricht, ist offen. Der Piepton kommt in jedem Fall.

### Grenze, die man dem Nutzer klar sagen muss

Eine Web-App bekommt auf dem iPhone nur GPS, solange sie im Vordergrund offen ist und der Bildschirm an ist. Anders als Strava kann sie nicht mit gesperrtem Handy in der Tasche aufzeichnen. Abgefedert ist das so:
- Der Bildschirm wird per Wake Lock wach gehalten. In Home-Bildschirm-Apps funktioniert das laut WebKit-Fehlerbericht 254545 erst seit iOS 18.4.
- Der Sperrmodus (`tlock`) verhindert versehentliche Berührungen.
- Die Aufnahme wird alle 8 Sekunden gesichert und nach einem Absturz oder Schliessen wiederhergestellt.
- Lücken werden gezählt und in der Zusammenfassung erwähnt.

Wenn dem Nutzer das nicht reicht, ist der ehrliche Weg eine echte iOS-App (zum Beispiel die Web-App in Capacitor verpackt, mit Hintergrund-Ortung). Das braucht einen Mac mit Xcode und ein Apple-Entwicklerkonto.

## Aufbau des Projekts

Vanilla JavaScript, kein Framework, kein Build. Klassische `<script>`-Dateien (keine Module, damit `index.html` auch per Doppelklick läuft). Die Reihenfolge in `index.html` ist wichtig, weil die Dateien globale Namen voneinander benutzen:

```
vendor/leaflet/leaflet.js  Karte
config.js                  Supabase-Werte (leer = nur lokal)
growth-data.js             Übungen, Reihen, Programme, Flows (window.GROWTH)
growth-poses.js            Posen der Strichfiguren (window.POSES)
growth-fig.js              Zeichnen und Animieren der Figuren (window.Fig)
growth.js                  Growth-Ansicht, Timer, Aufstieg
progress.js                Punkte, Gipfel, Abzeichen, Belohnungen
track.js                   Live-Aufzeichnung (neu, noch nicht eingebunden)
app.js                     Helfer, Speicher, Navigation, Routen, Journal, Essen, Ziele, Start
```

Weitere Dateien: `style.css`, `sw.js` (Service Worker, erst Netz, dann Cache), `manifest.webmanifest`, `schema.sql` (Supabase), `ANLEITUNG.md` (für den Nutzer), `vendor/` (Leaflet, Phosphor-Icons, Schriften, alles lokal).

### Wichtige Helfer in `app.js`

- `h(tag, attrs, ...kinder)` baut DOM-Elemente. Elemente mit Klasse `card` bekommen automatisch eine innere Hülle `.in` und die Klasse `reveal`. `h2` ebenfalls `reveal`.
- `icon(name)` ergibt `<i class="ph-light ph-NAME">`. Vor Gebrauch prüfen, ob es `.ph-light.ph-NAME:before` in `vendor/phosphor/style.css` gibt.
- `cta(text, icon, onclick, extraKlasse)` ist der blaue Hauptknopf.
- `stat(wert, beschriftung, nachkommastellen)` ist eine Kennzahl mit Hochzähl-Animation.
- `store`: `load()`, `of(kind)`, `add(kind, data)`, `update(id, data)`, `remove(id)`. Speichert in Supabase (Tabelle `entries`, Spalten `kind` und `data` als jsonb) oder in `localStorage` unter `thing-data`.
- `show(anim)` zeichnet die aktive Ansicht neu und ruft am Ende `progressCheck()`. `rerender()` macht dasselbe und behält die Scroll-Position.
- `act(fn, msgEl)` führt etwas Asynchrones aus und zeigt Fehler an.
- `today()`, `ymd(date)`, `weekStart(date)` arbeiten in Ortszeit, nicht UTC.
- Vollbild-Ebenen: `growthOverlay()` in `growth.js` liefert ein `.gp`-Element mit `close()`.

### Datenmodell (alles Zeilen in `entries`, unterschieden durch `kind`)

| kind | data |
|---|---|
| `run` | `date, type, km, min, feel, note`. Neu mit GPS zusätzlich: `gps: 1, sec, el, gain, loss, splits: [Sekunden je km], last, track (kodierte Strecke), alt: [Höhen], at (ISO-Zeit), plan: { name, km, done } oder null, gaps` |
| `route` | `name, km, ascent, descent, profile, coords: [[lat,lng,höhe],...], start: { lat, lng }` |
| `meal` | `date, name, kind, kcal, p` |
| `goal` | `weeklyKm, dailyKcal` (eine Zeile) |
| `habit` | `name` |
| `habitlog` | `habitId, date` |
| `gstate` | `lvl: { reihe: stufe }, tgt: { übung: ziel }, eq: { bar, db, stuhl, wand }, warm, cool` (eine Zeile) |
| `gsess` | `date, name, mins, mode: "kraft" oder "mob", n, up` |
| `pstate` | `badges: [ids], peaks` (was schon gefeiert wurde, eine Zeile) |
| `reward` | `peak, text, claimed` |

Zusätzlich in `localStorage`: `thing-rec` (laufende Aufnahme), `thing-voice` (Ansagen an oder aus).

### Punkte (alles wird aus den Einträgen berechnet, es gibt keinen gespeicherten Punktestand)

- Lauf: 20 plus 15 pro km (geplant: plus 1 pro 10 Höhenmeter)
- Krafteinheit: `min(100, 20 + Minuten * 2)`, Mobilitäts-Flow: `min(50, 10 + Minuten * 4)`, je Aufstieg plus 50
- Gewohnheit abgehakt: 5, Mahlzeit: 5 (höchstens 15 pro Tag)
- Serie: ab dem dritten aktiven Tag in Folge 10 extra pro Tag
- Gipfel (`PEAKS` in `progress.js`): Uetliberg 870, Rigi 1798, Pilatus 2128, Säntis 2502, Titlis 3238, Eiger 3967, Piz Bernina 4049, Jungfrau 4158, Matterhorn 4478, Dufourspitze 4634. Die Punkte je Gipfel entsprechen seiner Höhe in Metern und werden nacheinander abgearbeitet.

## iPhone-Fallen (hart erarbeitet, bitte nicht zurückbauen)

1. **Kein `position: fixed`.** In Home-Bildschirm-Apps mit `viewport-fit=cover` und Statusleiste `black-translucent` legt iOS fest verankerte Elemente in einen zu kurzen Bereich, unten bleibt ein toter Streifen (WebKit-Fehler 237961). Lösung im Projekt: Ein kleines Script im `<head>` von `index.html` setzt auf dem iPhone `--H` auf die echte Bildschirmhöhe, `body` hat `height: var(--H)` und `position: relative`, alle Ebenen (`#app`, `nav`, `.gp`, `.pcel`, `.toast`) liegen `position: absolute` darin.
2. **Datumsfelder** brauchen `-webkit-appearance: none`, sonst ignoriert iOS die Breite und sie laufen aus der Karte.
3. **Safe Areas** über die Variablen `--sat` und `--sab` (oben, unten), nicht direkt `env()`. So lassen sie sich im Test überschreiben.
4. **Statusleisten-Stil** wird beim Hinzufügen zum Home-Bildschirm festgeschrieben. Wer das Meta-Tag ändert, muss die App vom Home-Bildschirm löschen und neu hinzufügen. Dabei gehen lokal gespeicherte Daten verloren.
5. **Service Worker:** bei jeder Änderung an den Dateien `CACHE` in `sw.js` hochzählen und neue Dateien in `SHELL` eintragen.
6. **Ton** (`beep` in `growth.js`) und Sprache funktionieren erst nach einer Berührung des Nutzers.

## Vorgaben des Nutzers

- **Keine Emojis**, weder in der App noch in Antworten.
- Sprache der App: Deutsch, Schweizer Schreibweise (ss statt ß).
- Design: dunkel, Schwarz mit Blau, vier Farben (`--ink0 #06070b`, `--ink1 #0d1220`, `--blue #3d73ff`, `--ice #cfe0ff`). Offenes Layout ohne Kacheln: Abschnitte sind durch feine Linien getrennt, keine Kästen.
- Animation auf jedem Knopf und beim Scrollen. `prefers-reduced-motion` wird beachtet (Variable `reduce`).
- Übungsbilder: gezeichnete Figuren, keine Fotos echter Personen.
- Keine API-Schlüssel für Karte und Routing.
- Die App muss auch laufen, wenn `index.html` am PC per Doppelklick geöffnet wird.

## Veröffentlichen

GitHub Pages baut aus `main`, Ordner `/`. Ein Push auf `main` ist nach ein bis zwei Minuten live. Auf dem iPhone die App danach ganz schliessen und neu öffnen. Supabase ist nicht eingerichtet (`config.js` ist leer), die Daten liegen also nur auf dem jeweiligen Gerät.

## Testen

Im Ordner `tests/` liegen drei Playwright-Skripte (Python). Sie starten selbst einen kleinen Server und legen Screenshots in `tests/out/` ab.

```
pip install playwright && playwright install chromium
python3 tests/test_iphone_layout.py   # iPhone-Geometrie nachgestellt, Navigation und Datumsfelder
python3 tests/test_fortschritt.py     # Punkte, Gipfel, Feier, Punktezuwachs
python3 tests/test_growth.py          # komplette Einheit im Timer durchklicken
```

Für die Aufzeichnung ist eine Testnaht eingebaut: `window.__tnow` ersetzt die Uhr in `track.js`. Ein Test kann `navigator.geolocation.watchPosition` per Init-Script abfangen, die Uhr vorstellen und Punkte direkt einspeisen. So lässt sich ein Lauf über mehrere Kilometer in Sekunden durchspielen.

Was sich nur auf dem echten iPhone prüfen lässt: Vollbild ohne Streifen, Datumsfelder, GPS-Genauigkeit, Wake Lock, Sprachansage, Verhalten bei gesperrtem Bildschirm. Dafür Screenshots vom Nutzer erbitten.

## Weitere offene Punkte

- Supabase-Abgleich zwischen Handy und PC ist vorbereitet, aber nicht eingerichtet. Anleitung in `ANLEITUNG.md`.
- Die Routenerzeugung (BRouter) wurde auf der Live-Seite nie von mir geprüft, nur mit nachgestellten Antworten. Die Karte selbst lädt live.
- Einige Strichfiguren sind nur Näherungen (Seitstütz, Schmetterling, Rotation im Liegen).
- Idee, nicht bestellt: Körperbild mit markierten Muskeln, Punktewerte anpassen.
