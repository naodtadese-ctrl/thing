# Thing: Einrichtung (ca. 20 Minuten, alles kostenlos)

## 1. Routen
Kein Schluessel noetig. Die App nutzt den freien Open-Source-Router BRouter (brouter.de), ersatzweise OSRM.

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
