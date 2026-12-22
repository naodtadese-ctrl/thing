# Thing: Übergabe für die Weiterarbeit in Claude Code

Stand: 2. Dezember 2026, spät abends. Diese Datei beschreibt, was fertig ist, was offen ist und was man über das Projekt wissen muss, bevor man etwas anfasst.

## Kurzfassung

- **Was:** Thing ist Naods persönliche Fitness-App. Web-App ohne Build-Schritt, läuft auf dem iPhone als Home-Bildschirm-App und im Browser am PC.
- **Live:** https://naodtadese-ctrl.github.io/thing/ (GitHub Pages, Branch `main`, Ordner `/`)
- **Repo:** https://github.com/naodtadese-ctrl/thing (öffentlich)
- **Stand:** Die Live-Aufzeichnung ist eingebaut und am 2. Dezember 2026 auf Wunsch des Nutzers nach `main` zusammengeführt worden, also live. Mit simuliertem GPS getestet, auf einem echten iPhone noch nie gelaufen. Der Branch `tracking-wip` steht auf demselben Stand wie `main`.
- **Nächster Schritt:** vom Nutzer einen echten Lauf und Screenshots erbitten, danach die Filter-Schwellen nachstellen.

## Was der Nutzer wollte

Wörtlich: "kannst du die app so machen das sie wie strava deine route mitgeht und dir am ende ein zusammenfassung der route gibt mit zeit und allem. und das du auch eigene random touren machen kannst und es die einfach mitverfolgt und aufnimmt. und so das deine läufe gespeichert werden damit man sein progress sehen kann das soll verbunden werden mit dem belohnungssystem"

Alle vier Punkte sind gebaut:
1. Erzeugte oder gespeicherte Route live mitlaufen: "Route starten" im Ergebnis, Start-Symbol bei gespeicherten Routen.
2. Freie Tour: "Frei loslaufen" (Routen) und "Lauf aufzeichnen" (Journal).
3. Zusammenfassung mit Karte, Kennzahlen, Kilometerzeiten, Höhenprofil, Rekorden. Speichern ins Journal, dort Streckenvorschau, Block "Entwicklung" (Kilometer pro Woche, Bestwerte).
4. Belohnungssystem: Punkte über `runPoints()` inklusive Höhenmeter, drei neue Abzeichen (`gps1`, `plan1`, `hm500`).

## Schon länger live (seit Commit 1a70e49)

- **Routen:** Rundkurs nach eingegebenen Kilometern (Joggen oder Wandern), ohne API-Schlüssel. Routing über BRouter, Ersatz OSRM. Karte mit Leaflet, seit `thing-v12` von OpenFreeMap (siehe "Karten"). Routen speichern, GPX-Export.
- **Journal:** Läufe von Hand eintragen (Datum, Art, km, Minuten, Gefühl, Notiz), Verlauf, Wochenzahlen.
- **Essen:** Mahlzeiten pro Tag mit kcal und Eiweiss.
- **Ziele:** Wochenziel km, Kalorienziel, Gewohnheiten zum Abhaken mit Serie.
- **Growth:** sechs Kraft-Reihen von Calisthenics bis Einzelhantel mit automatischem Aufstieg, Mobilitäts-Flows, geführter Timer mit Pausen je Übung, gezeichnete animierte Strichfiguren für alle 47 Übungen.
- **Fortschritt:** Punkte aus allen Einträgen, zehn Schweizer Gipfel als Stufen, Serie, Wochenübersicht, Abzeichen, eigene Belohnungen pro Gipfel, Feier-Animation. Chip oben rechts in jeder Ansicht.
- **iPhone-Korrekturen:** Vollbild ohne toten Streifen unten, Datumsfelder laufen nicht mehr über.

Nicht vom Nutzer bestätigt: ob die letzte iPhone-Korrektur (Streifen unten, Datumsfelder) auf seinem Gerät wirklich sitzt. Bei Gelegenheit nachfragen oder Screenshot zeigen lassen.

## Live-Aufzeichnung (neu auf `main`)

### Was eingebaut ist

- `track.js` ist in `index.html` und `sw.js` (`thing-v6`) eingebunden. `mapTiles(m, withSwitch)` (heute in `map.js`) liefert die Kacheln für alle drei Karten.
- `app.js`: "Frei loslaufen" und "Route starten" in der Ansicht Routen, Start-Symbol bei gespeicherten Routen, im Journal "Lauf aufzeichnen", Einträge mit Strecke (`runThumb`, Tipp öffnet `runView`), Block "Entwicklung". `boot()` ruft `trackRestore()`.
- `progress.js`: `pcalc()` nutzt `runPoints()`, liefert `gpsN`, `planOk`, `gainBest`. 21 Abzeichen.
- `style.css`: alle Klassen `.tk*`, `.lk-*`, `.me-dot`, `.end-dot`, `.sum-map`, `.spl`, `.elev`, `.rth`, `.wkb`, `.icb`. Nichts ist `position: fixed`. Die Toast-Meldung liegt jetzt über allen Ebenen (`z-index: 70`).
- `ANLEITUNG.md`: Abschnitt "Tour aufzeichnen (GPS)".

### Funktionen in `track.js`

| Funktion | Zweck |
|---|---|
| `trackOpen(plan, restored)` | Öffnet die Aufnahme als Vollbild-Ebene. `plan` ist `{ name, km, coords: [[lat,lng],...], profile }` oder `null` für eine freie Tour. |
| `tfix(pos)` | Verarbeitet einen GPS-Punkt: filtert ungenaue Punkte, Zittern und Sprünge, zählt Distanz und Höhenmeter, bildet Kilometerzeiten, sagt jeden Kilometer an. |
| `tplan(p)` | Abgleich mit der geplanten Route: besuchte Abschnitte, Warnung ab 60 m Abstand, Ansage am Ziel. |
| `tstart`, `tpause`, `tresume`, `tfinish`, `tcancel` | Ablauf der Aufnahme. Nach einer Pause beginnt ein neues Streckenstück, damit die Pause keine Distanz zählt. |
| `tlock()` | Sperrbildschirm gegen versehentliche Berührungen, Entsperren durch Halten. |
| `trackData()` | Baut aus der Aufnahme den Journal-Eintrag (Felder siehe Datenmodell). |
| `runView(d, opt)` | Zusammenfassung. Mit `opt.fresh` direkt nach der Aufnahme (Speichern, Verwerfen, weiter aufzeichnen), mit `opt.run` später aus dem Journal. |
| `runThumb(track, size)` | Kleine SVG-Vorschau einer Strecke für die Journal-Liste. |
| `runRecords(list)` | Bestwerte über alle Läufe. |
| `runPoints(d)` | Punkte für einen Lauf: `20 + 15 pro km + 1 pro 10 Höhenmeter`. |
| `trackRestore()` | Nimmt eine unterbrochene Aufnahme nach dem App-Start pausiert wieder auf (`localStorage`, Schlüssel `thing-rec`). |
| `tenc`, `tdec`, `tsimplify`, `tdense` | Strecke kodieren, dekodieren, ausdünnen, verdichten. |

### Beim ersten Durchlauf gefunden und behoben

- `append(null)` schrieb das Wort "null" in die Zusammenfassung. `runView` und `viewJournal` filtern leere Einträge jetzt heraus. Merke: `h(...)` verträgt `null` als Kind, das native `append` nicht.
- Balkenbreite der Kilometerzeiten ist jetzt schlicht `schnellstes Tempo / dieses Tempo * 100`.
- Beim Ansehen einer gespeicherten Route stand im Namensfeld ein erzeugter Name statt des gespeicherten.
- Der GPS-Fehler-Callback konnte nach dem Schliessen auf `T === null` zugreifen.

### Unabhängige Prüfung am 2. Dezember

Zwei Blickwinkel (iOS-Laufzeit, Aufzeichnungslogik) sind durchgelaufen, ihre elf Funde sind behoben: Entsperren klickt nicht mehr durch, Ansage nach Wiederherstellen, nur ein Wake Lock, Doppeltipp auf Pause/Weiter/Beenden/Speichern, Tempo beim Wandern, Strecke bleibt über Pausen getrennt (`track` ist jetzt stückweise kodiert, Stücke durch Leerzeichen getrennt), gespeicherte Routen formtreu ausgedünnt, `vendor/` in `SHELL`. Zwei Blickwinkel sind wegen eines Nutzungslimits ausgefallen und **nicht geprüft**: Einbindung in den Rest der App (Supabase-Zweig, alte Einträge) sowie Layout und Texte auf schmalen iPhones.

### Noch offen, nur auf dem echten iPhone prüfbar

- **Filter-Schwellen in `tfix`** sind Schätzwerte: Genauigkeit schlechter als 40 m wird verworfen, Mindestbewegung 4 bis 8 m, Sprünge über 11 m/s werden verworfen. Erst ein echter Lauf zeigt, ob das passt.
- **Wake Lock** in der Home-Bildschirm-App (laut WebKit-Fehlerbericht 254545 erst seit iOS 18.4) und **Sprachansage** über `speechSynthesis`. Der Piepton kommt in jedem Fall.
- **Restdistanz bei geplanter Route** ist bewusst einfach: geplante Länge minus gelaufene Distanz. Bei Routen mit Hin- und Rückweg auf demselben Stück zählt die Prozentzahl zu grosszügig.
- Falls der Nutzer unterwegs die Ansichten wechseln will: `mapTiles(m, true)` in `trackOpen` gibt ihm den Umschalter.

### Grenze, die man dem Nutzer klar sagen muss

Eine Web-App bekommt auf dem iPhone nur GPS, solange sie im Vordergrund offen ist und der Bildschirm an ist. Anders als Strava kann sie nicht mit gesperrtem Handy in der Tasche aufzeichnen. Abgefedert ist das so:
- Der Bildschirm wird per Wake Lock wach gehalten.
- Der Sperrmodus (`tlock`) verhindert versehentliche Berührungen.
- Die Aufnahme wird alle 8 Sekunden gesichert und nach einem Absturz oder Schliessen wiederhergestellt.
- Lücken werden gezählt und in der Zusammenfassung erwähnt.
- Seit 22. Dezember (`thing-v11`) füllt `tfill()` in `track.js` eine Lücke statt mit einem geraden Strich: mit geplanter Route über deren Abschnitt (`tfillPlan`, geht ohne Netz), sonst über `fetchRoute` zwischen den zwei Punkten. Umwege, die in der Zeit nicht möglich wären, werden verworfen. `trecalc()` rechnet danach Strecke und Kilometerzeiten neu. Das ist geschätzt, nicht gemessen; `data.fill` hält die ergänzten Meter.

Wenn dem Nutzer das nicht reicht, ist der ehrliche Weg eine echte iOS-App (zum Beispiel die Web-App in Capacitor verpackt, mit Hintergrund-Ortung). Das braucht einen Mac mit Xcode und ein Apple-Entwicklerkonto.

## Training, Plan, Rekorde, Vergleich (3. Dezember, `plan.js`, Cache `thing-v9`)

- **Training mit Ansage:** `WOS` in `plan.js` hält die Vorlagen (`lg`, `fs`, `i400`, `i1000`, `tempo`), `woMake(key)` baut die Schritte `{ t, k: "fast"|"easy", sec oder m }`. `trackOpen(plan, restored, wo)` nimmt das Training als drittes Argument, `TR.wo` hält den Stand (`i, s0, d0, pre, res`). `two()` in `track.js` schaltet die Schritte weiter (aus Timer und `tfix`), `wsay()` formuliert die Ansage. Auswahl: `viewWorkouts()`, Karte im Journal.
- **Trainingsplan:** Eintrag `kind: "plan"`, erzeugt von `planMake(goalKm, weeks, per, base)`. `planWeek(p, wi)` rechnet aus den Läufen aus, was erledigt ist (zuerst über `data.ps`, dann über Kilometer oder `wo.key`), gespeichert wird davon nichts. `planCards()` liefert die Karten für Ziele, `planStats()` die kompletten Wochen für `pcalc()` (je 50 Punkte).
- **Gegen dich selbst:** `tghost(plan)` sucht den letzten GPS-Lauf mit gleichem Routennamen, `tghostAt()` dessen Zeit bei einer Strecke, `tvs()` den Vergleich für die Zusammenfassung (`data.vs`).
- **Rekorde:** `runBest(d, n)` findet die schnellsten n Kilometer am Stück aus `splits`, `runRecords` liefert `k5` und `k10`. Abzeichen `t5`, `t10`, `pw1`, `pgoal` (jetzt 25).
- Test: `tests/test_training.py` (Port 8773) spielt alle vier durch.
- Nicht geprüft: echtes iPhone, und ob die Ansagen bei gesperrtem Bildschirm kommen (vermutlich nicht, siehe Grenze oben).

## Karten (22. Dezember, `map.js`, Cache `thing-v12`)

- **Warum umgestellt:** Die alten Esri-Ebenen ("Dunkel", "Strassen") sind ohne Schlüssel nur für Esri-Kunden gedacht, CARTO ("Dunkel 2") verlangt seit September 2026 einen Schlüssel. OpenFreeMap ist kostenlos, ohne Schlüssel und ohne Abruflimit, auch für öffentliche und kommerzielle Apps. Pflicht ist nur die Quellenangabe (`OFM_ATTR`). Es gibt keine Verfügbarkeitsgarantie, das Projekt lebt von Spenden.
- **Technik:** OpenFreeMap liefert Vektordaten. MapLibre GL 5.24.2 zeichnet sie als Ebene in Leaflet (`vendor/maplibre/leaflet-maplibre-gl.js` ist die Brücke). Nicht auf MapLibre 6 wechseln: Die gibt es nur als Modul, und das lädt nicht per Doppelklick auf `index.html`. Die Bibliothek (1 MB, rund 280 KB übertragen) lädt `glLoad()` erst, wenn eine Karte aufgeht.
- **Ansichten:** "Dunkel" ist ein eigener Stil in den App-Farben (`mapStyle()`), Wege und Pfade sind bewusst heller als kleine Strassen. "Strassen" ist der fertige Stil `liberty` mit Namen wie vor Ort, braunen Wegen ab Zoom 13 und zurückhaltenden Kantonsgrenzen (`streetStyle()`). "Gelände" bleibt OpenTopoMap.
- **Ausfälle:** Lädt OpenFreeMap nicht, hängt es länger als 15 Sekunden, fehlt WebGL oder die Bibliothek, kommt OpenTopoMap. Von dort geht es zurück, sobald OpenFreeMap wieder antwortet (alle 15 Sekunden gefragt, höchstens zweimal, wenn die Ersatzkarte überwiegend lädt). Kacheln aus einem Funkloch werden alle 5 Sekunden nachgeholt. Räumt iOS die Grafik weg und gibt sie nicht zurück, wird die Karte neu aufgebaut. Zeit im Hintergrund zählt nicht als Wartezeit.
- **Aufzeichnung:** `tme()` fängt Kartenfehler ab, damit ein Problem der Karte nie das Zählen stoppt. Bei gesperrtem Bildschirm steht die Karte still (spart Akku) und springt beim Entsperren zur Position. Die geplante Route ist eine helle Linie (`.plan-line`), auf hellen Karten (`.map-light`) eine dunkle.
- **Brücke:** `glLoad()` ersetzt `_transitionEnd` durch eine Fassung, die prüft, ob die Karte noch da ist. `dragstart` löst eine Sperre, die beim Abbrechen eines Flugs hängen bliebe. Beim Aktualisieren der Brücke beides nachprüfen.
- **Zoom-Grenzen** setzt `mapTiles` an der Karte selbst (3 bis 19), weil die Vektorebene keine mitbringt. Ohne sie zoomt `fitBounds` bei einem sehr kurzen Lauf ins Unendliche.
- Test: `tests/test_karte.py` (Ports 8774 bis 8778, Dienst nachgestellt). Mit echten Kacheln angeschaut am 22. Dezember, nicht auf einem echten iPhone. OpenTopoMap liess sich in der Testumgebung nicht laden.

## Aufbau des Projekts

Vanilla JavaScript, kein Framework, kein Build. Klassische `<script>`-Dateien (keine Module, damit `index.html` auch per Doppelklick läuft). Die Reihenfolge in `index.html` ist wichtig, weil die Dateien globale Namen voneinander benutzen:

```
vendor/leaflet/leaflet.js  Karte
config.js                  Supabase-Werte (leer = nur lokal)
map.js                     Kartenebenen, dunkler Kartenstil, Ersatzkarte
growth-data.js             Übungen, Reihen, Programme, Flows (window.GROWTH)
growth-poses.js            Posen der Strichfiguren (window.POSES)
growth-fig.js              Zeichnen und Animieren der Figuren (window.Fig)
growth.js                  Growth-Ansicht, Timer, Aufstieg
progress.js                Punkte, Gipfel, Abzeichen, Belohnungen
track.js                   Live-Aufzeichnung, Zusammenfassung, Bestwerte, Punkte je Lauf
plan.js                    Trainings mit Ansage und Trainingsplan
app.js                     Helfer, Speicher, Navigation, Routen, Journal, Essen, Ziele, Start
```

Weitere Dateien: `style.css`, `sw.js` (Service Worker, erst Netz, dann Cache), `manifest.webmanifest`, `schema.sql` (Supabase), `ANLEITUNG.md` (für den Nutzer), `vendor/` (Leaflet, MapLibre, Phosphor-Icons, Schriften, alles lokal).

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
| `plan` | `key, goalKm, weeks, per, start (Montag), w: [[{ id, t: easy/long/qual/goal, km oder wo }]]` (eine Zeile). Läufe tragen dazu `ps` (Plan-Einheit), `wo` (Training), `vs` (Vergleich) |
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

- Lauf: 20 plus 15 pro km, mit GPS plus 1 pro 10 Höhenmeter (`runPoints` in `track.js`)
- Krafteinheit: `min(100, 20 + Minuten * 2)`, Mobilitäts-Flow: `min(50, 10 + Minuten * 4)`, je Aufstieg plus 50
- Gewohnheit abgehakt: 5, Mahlzeit: 5 (höchstens 15 pro Tag)
- Serie: ab dem dritten aktiven Tag in Folge 10 extra pro Tag
- Gipfel (`PEAKS` in `progress.js`): Uetliberg 870, Rigi 1798, Pilatus 2128, Säntis 2502, Titlis 3238, Eiger 3967, Piz Bernina 4049, Jungfrau 4158, Matterhorn 4478, Dufourspitze 4634. Die Punkte je Gipfel entsprechen seiner Höhe in Metern und werden nacheinander abgearbeitet.

## iPhone-Fallen (hart erarbeitet, bitte nicht zurückbauen)

1. **Kein `position: fixed`.** In Home-Bildschirm-Apps mit `viewport-fit=cover` und Statusleiste `black-translucent` legt iOS fest verankerte Elemente in einen zu kurzen Bereich, unten bleibt ein toter Streifen (WebKit-Fehler 237961). Lösung im Projekt: Ein kleines Script im `<head>` von `index.html` setzt auf dem iPhone `--H` auf die echte Bildschirmhöhe, `body` hat `height: var(--H)` und `position: relative`, alle Ebenen (`#app`, `nav`, `.gp`, `.tk`, `.pcel`, `.toast`) liegen `position: absolute` darin.
2. **Datumsfelder** brauchen `-webkit-appearance: none`, sonst ignoriert iOS die Breite und sie laufen aus der Karte.
3. **Safe Areas** über die Variablen `--sat` und `--sab` (oben, unten), nicht direkt `env()`. So lassen sie sich im Test überschreiben.
4. **Statusleisten-Stil** wird beim Hinzufügen zum Home-Bildschirm festgeschrieben. Wer das Meta-Tag ändert, muss die App vom Home-Bildschirm löschen und neu hinzufügen. Dabei gehen lokal gespeicherte Daten verloren.
5. **Service Worker:** bei jeder Änderung an den Dateien `CACHE` in `sw.js` hochzählen und neue Dateien in `SHELL` eintragen (auch unter `vendor/`, sonst startet die App offline nicht). Der Service Worker fragt mit `cache: "no-cache"` am HTTP-Cache vorbei, weil GitHub Pages `max-age=600` sendet. Die App prüft beim Zurückholen auf eine neue Version und lädt einmal neu (Block "Aktualisierung" am Ende von `app.js`), aber nie während Aufnahme, Growth-Einheit oder angefangener Eingabe. Ohne hochgezähltes `CACHE` merkt das iPhone eine neue Version nicht von selbst.
7. **Klick beim Loslassen:** iOS löst nach langem Halten beim Loslassen einen Klick an der Stelle aus. Eine Ebene deshalb nie während des Haltens entfernen (siehe `tlock`), und Knöpfe, die an derselben Stelle einen anderen ersetzen, kurz träge machen (`tlate`).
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

Im Ordner `tests/` liegen vier Playwright-Skripte (Python). Sie starten selbst einen kleinen Server und legen Screenshots in `tests/out/` ab.

```
pip install playwright && playwright install chromium
python3 tests/test_iphone_layout.py   # iPhone-Geometrie nachgestellt, Navigation und Datumsfelder
python3 tests/test_fortschritt.py     # Punkte, Gipfel, Feier, Punktezuwachs
python3 tests/test_growth.py          # komplette Einheit im Timer durchklicken
python3 tests/test_aufzeichnung.py    # Aufzeichnung mit nachgestelltem GPS, meldet am Ende "alles in Ordnung" oder Fehler
python3 tests/test_karte.py          # Kartenebenen, Ersatzkarte, Funkloch, verlorene Grafik
```

Für die Aufzeichnung ist eine Testnaht eingebaut: `window.__tnow` ersetzt die Uhr in `track.js`. `test_aufzeichnung.py` fängt `navigator.geolocation.watchPosition` per Init-Script ab, stellt die Uhr vor und speist Punkte direkt ein (`__feed`, `__walk`). Es spielt durch: freie Tour mit Pause, Sperre und Speichern, geplante Route mit Abweichung, Wiederherstellen nach Neuladen, GPS-Lücke, verbotener Standort, iPhone-Geometrie, PC und Start per Doppelklick. Ohne Netz bleiben die Karten in den Screenshots leer, das ist kein Fehler.

Was sich nur auf dem echten iPhone prüfen lässt: Vollbild ohne Streifen, Datumsfelder, GPS-Genauigkeit, Wake Lock, Sprachansage, Verhalten bei gesperrtem Bildschirm. Dafür Screenshots vom Nutzer erbitten.

## Weitere offene Punkte

- Supabase-Abgleich zwischen Handy und PC ist vorbereitet, aber nicht eingerichtet. Anleitung in `ANLEITUNG.md`.
- Die Routenerzeugung (BRouter) wurde auf der Live-Seite nie von mir geprüft, nur mit nachgestellten Antworten. Die Karte selbst lädt live.
- Einige Strichfiguren sind nur Näherungen (Seitstütz, Schmetterling, Rotation im Liegen).
- Idee, nicht bestellt: Körperbild mit markierten Muskeln, Punktewerte anpassen.
