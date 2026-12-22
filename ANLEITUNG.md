# Thing: Einrichtung (ca. 20 Minuten, alles kostenlos)

## 1. Routen
Kein Schluessel noetig. Die App nutzt den freien Open-Source-Router BRouter (brouter.de), ersatzweise OSRM.

Die Karte kommt von OpenFreeMap (Daten von OpenStreetMap), ebenfalls kostenlos und ohne Schluessel. Oben rechts auf der Karte wechselst du zwischen "Dunkel" (Wege und Pfade hell gestrichelt), "Gelände" (Hoehenlinien) und "Strassen" (helle Karte). Faellt der Dienst aus, springt die App von selbst auf "Gelände".

## 2. Sync (optional) Handy/PC (Supabase)
1. Konto und neues Projekt auf https://supabase.com anlegen.
2. SQL Editor > New query > Inhalt von `schema.sql` einfuegen > Run.
3. Project Settings > API: "Project URL" und "anon public" Key in `config.js` eintragen.
4. Authentication > Providers > Email: fuer den Anfang "Confirm email" ausschalten (sonst kommt eine Bestaetigungs-Mail).

## 3. Online stellen (GitHub Pages)
1. Auf https://github.com ein neues Repository anlegen (z.B. `thing`).
2. Alle Dateien dieses Ordners hochladen ("Add file" > "Upload files").
3. Settings > Pages > Source: "Deploy from a branch", Branch `main`, Ordner `/ (root)` > Save.
4. Nach 1 bis 2 Minuten ist die App unter `https://DEINNAME.github.io/thing/` erreichbar.
Hinweis: Der Supabase-Schluessel in config.js ist fuer eine persoenliche App ok. Der Supabase-anon-Key ist durch die Zugriffsregeln geschuetzt.

## 4. Aufs iPhone
Link in Safari oeffnen > Teilen > "Zum Home-Bildschirm". Standortfreigabe erlauben.
Auf dem PC denselben Link oeffnen und mit demselben Konto anmelden: alles ist synchron.

## Growth

Fünfter Tab: Kraft in Stufen (Liegestütze bis einarmig, Klimmzüge, Beine, Hüfte, Rumpf, Schulter), Mobilität mit Flows und geführtem Timer. Unter "Ausrüstung" stellst du ein, was du hast (Klimmzugstange, Kurzhantel, Stuhl, Wand). Der Fortschritt (Ziele, Stufen) wird wie alles andere gespeichert und synchronisiert. Übungsbilder: free-exercise-db (gemeinfrei).

## Fortschritt und Belohnungen

Oben rechts in jeder Ansicht steht dein aktueller Gipfel mit Prozentzahl. Ein Tipp darauf öffnet den Fortschritt: Punkte, Serie, Wochenübersicht, Abzeichen, Kraft-Stufen und das Gipfelbuch. Punkte gibt es für Läufe, Growth-Einheiten, Gewohnheiten und eingetragene Mahlzeiten. Für jeden Gipfel kannst du dir selbst eine Belohnung festlegen. Die Punkte werden aus deinen Einträgen berechnet und laufen deshalb mit der Synchronisierung mit.

## Tour aufzeichnen (GPS)

Thing geht deine Tour auf der Karte mit, misst Strecke, Zeit, Tempo und Höhenmeter und legt sie am Ende im Journal ab.

**Starten**
- Ohne Route: Tab Routen, oben "Frei loslaufen". Oder Tab Journal, "Lauf aufzeichnen".
- Mit Route: eine Route erzeugen und "Route starten" drücken. Bei gespeicherten Routen das runde Start-Symbol in der Zeile.
- Beim ersten Mal fragt das iPhone, ob Thing den Standort verwenden darf. Erlauben, sonst geht es nicht.

**Wichtig: App offen lassen, Bildschirm an.** Das iPhone gibt einer Web-App nur GPS, solange sie im Vordergrund ist und der Bildschirm leuchtet. Mit gesperrtem Handy in der Tasche zeichnet Thing nicht auf, anders als Strava. So klappt es trotzdem:
- Thing hält den Bildschirm während der Aufnahme selbst wach. Als Home-Bildschirm-App geht das erst ab iOS 18.4. Bei älterem iOS vorher in den Einstellungen unter "Anzeige & Helligkeit" die automatische Sperre auf "Nie" stellen.
- Vor dem Einstecken "Sperren" drücken. Der Bildschirm wird dunkel und zeigt nur Zeit und Distanz, Berührungen in der Tasche oder am Armband tun dann nichts. Entsperren: den Knopf unten knapp eine Sekunde halten.
- Nicht die Seitentaste drücken und nicht in eine andere App wechseln. Passiert es doch, fehlt dieses Stück: Thing verbindet die Lücke gerade und erwähnt sie in der Zusammenfassung.
- Wird die App geschlossen oder stürzt sie ab, ist die Aufnahme nicht weg. Beim nächsten Öffnen ist sie pausiert wieder da, mit "Weiter" geht es weiter.

**Unterwegs**
- Oben steht, wie gut das GPS ist. Unter freiem Himmel dauert es ein paar Sekunden bis "GPS gut".
- "Pause" hält Zeit und Strecke an, "Weiter" setzt fort, "Beenden" (nur in der Pause) schliesst ab.
- Jeden Kilometer gibt es einen Ton und eine Ansage mit Zeit und letztem Kilometer. Das Lautsprecher-Symbol schaltet die Ansage aus.
- Mit Route: Die geplante Strecke ist gepunktet, deine gelaufene durchgezogen. Ab etwa 60 m Abstand warnt Thing, dass du neben der Route bist.
- Wer die Karte verschiebt, holt sie mit dem Fadenkreuz oben rechts zurück auf die eigene Position.

**Am Ende**
Die Zusammenfassung zeigt Karte, Kilometer, Zeit, Tempo, Aufstieg, die Zeit jedes Kilometers, das Höhenprofil und neue Rekorde. Art, Gefühl und Notiz ergänzen, dann "Speichern". Zu früh beendet? Unten "weiter aufzeichnen".

**Fortschritt**
Gespeicherte Touren stehen im Journal mit kleiner Streckenvorschau, ein Tipp öffnet die Zusammenfassung wieder. Unter "Entwicklung" siehst du die Kilometer der letzten acht Wochen und deine Bestwerte. Jede Tour gibt 20 Punkte plus 15 pro Kilometer plus 1 pro 10 Höhenmeter und zählt für Gipfel, Serie und Abzeichen. Neu sind die Abzeichen "Aufgezeichnet" (erste GPS-Tour), "Routentreu" (geplante Route zu 90 % abgelaufen) und "Höhenflug" (500 Höhenmeter in einer Tour).

## Training mit Ansage, Trainingsplan, Rekorde

**Intervalle und Tempolauf**
Im Journal unter "Intervalle und Tempolauf" auf "Auswählen" tippen und ein Training starten: Laufen und Gehen, Fahrtspiel, 6 x 400 m, 5 x 1000 m oder Tempolauf. Thing sagt unterwegs jeden Abschnitt an ("Schnell. 400 Meter.", "Traben. 1:30 Minuten.") und warnt kurz vor dem Wechsel. Die Aufnahme läuft normal mit. In der Zusammenfassung steht das Tempo jedes schnellen Abschnitts.

**Trainingsplan**
Unter Ziele das Ziel wählen (5 km, 10 km, 15 km oder Halbmarathon), die Dauer und wie oft du pro Woche läufst. Thing baut daraus einen Plan, der bei dem anfängt, was du in den letzten vier Wochen gelaufen bist: lockere Läufe, ein Training mit Ansage, ein langer Lauf, jede vierte Woche leichter, am Schluss der Ziellauf. Die Einheiten der Woche startest du direkt mit dem blauen Knopf. Sie werden von selbst abgehakt, auch wenn du einen passenden Lauf von Hand einträgst. Eine komplette Woche gibt 50 Punkte extra.

**Gegen dich selbst**
Startest du eine gespeicherte Route, die du schon einmal aufgezeichnet hast, zeigt Thing unterwegs, wie weit du vor oder hinter deinem letzten Lauf liegst, und sagt es bei jedem Kilometer. Die Zusammenfassung nennt den Unterschied.

**Rekorde**
Thing sucht in jedem aufgezeichneten Lauf die schnellsten 5 und 10 km am Stück. Die Bestzeiten stehen im Journal unter "Entwicklung". Neue Abzeichen: Flotte Fünf (5 km unter 30 Minuten), Flotte Zehn (10 km unter 60 Minuten), Planmässig, Am Ziel.

**Lücken im GPS**
Ist das iPhone gesperrt oder Thing im Hintergrund, bekommt die App keinen Standort. Beim Zurückkommen ergänzt Thing das fehlende Stück entlang der Wege (mit geplanter Route entlang dieser Route) statt mit einem geraden Strich. Das ist geschätzt, die Zusammenfassung sagt, wie viel ergänzt wurde. Am genauesten bleibt die Aufnahme, wenn der Bildschirm an ist und du die Sperre in der App benutzt.
