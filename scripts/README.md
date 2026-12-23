# Chronikband – Skriptübersicht

`wiki-workflow.cjs` liest die Markdown-Artikel unter `wiki/`. Für Vorschau und Export erzeugt `wiki-preview.cjs` das HTML und die Navigationsdaten. `wiki-atlas.cjs` bereitet die Karten auf. Im Browser übernehmen `wiki-preview-client.js` und `chronikband.css` die Bedienung und Darstellung.

Die Weltkarte verwendet den gesamten `viewBox` von `assets/chronikband/delkareth.svg`. Valryndor verwendet einen Ausschnitt derselben Vektorkarte. Die Marker-Koordinaten im Wiki beziehen sich jeweils auf das dargestellte Blatt.

Weltkarte und Valryndor verwenden den aus der Vorlage übernommenen Massstab von einer halben Meile pro SVG-Einheit. Der Balken passt sich dem Kartenblatt, der Fenstergrösse und dem freien Zoom an. Die schematischen Detailkarten zeigen «Ohne Massstab».

Die Befehle stehen unter [Chronikband lokal öffnen](../README.md#chronikband-lokal-öffnen). Für Änderungen gelten die [Arbeitsanweisungen zum Chronikband](AGENTS.md).

In Tannwacht öffnet «Hineinzoomen» an der Taverne und den Hütten von Maerun, Ruven und Torven den jeweiligen schematischen Grundriss. Personen erhalten über die Gebäude-ID unter `karte.id` und ihre Prozentkoordinaten einen Marker im Innenraum.

In Tannwacht und im Fichtenwall verwenden die Grundkarte und die Hervorhebung dieselben SVG-Wegabschnitte. Welche Abschnitte der Verbindungsfilter anzeigt, bestimmt `verbindungen.pfad` in den Wiki-Artikeln.

## Einstiegspunkte im Code

| Datei | Aufgabe |
| --- | --- |
| [wiki-workflow.cjs](wiki-workflow.cjs) | Wiki prüfen, Änderungen planen und anwenden, Kartenpositionen schreiben, Vorschau und Export erzeugen |
| [wiki-preview.cjs](wiki-preview.cjs) | HTML und Navigationsdaten erzeugen |
| [wiki-markdown.cjs](wiki-markdown.cjs) | Markdown für die Darstellung in Blöcke und Zeilen gliedern |
| [wiki-threads.cjs](wiki-threads.cjs) | Die Zeitachse aus den Handlungssträngen und Session-Metadaten im Wiki rendern |
| [wiki-preview-client.js](wiki-preview-client.js) | Ansichten, Navigation, Suche, Register und Kartenbedienung steuern |
| [wiki-atlas.cjs](wiki-atlas.cjs) | Kartenblätter, Ausschnitte, Marker und geografische Verbindungen erzeugen |
| [wiki-icons.cjs](wiki-icons.cjs) | Gemeinsame SVG-Symbole für Navigation, Kartenmarker und Filter rendern |
| [chronikband.css](assets/chronikband/chronikband.css) | Layout, responsives Verhalten und Typografie |
| [wiki-workflow.test.cjs](wiki-workflow.test.cjs) | Redaktionellen Ablauf, Export und Navigation prüfen |

Der Workflow prüft die [Session-Metadaten für Handlungsstränge](../README.md#handlungsstränge) und löst Ereignisse, Szenen und Abschlüsse auf. Die Git-Spuren stehen links, die Ereigniskarten in der mittleren Lesespalte. Gemeinsame Ereignisse haben einen Knoten, solange mindestens eine ihrer Questspuren sichtbar ist. Die Filter im Menü «Quests» werden im Browser gespeichert.

Der Client bestimmt Abzweigungen anhand der ersten Etappe eines Strangs. Eine gemeinsame erste Etappe verbindet die neue Spur mit dem jüngsten bereits begonnenen Strang dieses Ereignisses.

## Offene Abnahme

- [x] **Zeitachse lokal prüfen.** «Chronik» öffnen, «Befreiung der Ältesten» anklicken und die Landeposition in Session 4 prüfen. Zur Zeitachse zurückkehren und die abgeschlossenen Quests ausblenden. «Bürgermeisterwahl in Tannwacht» bleibt sichtbar. Auf einem schmalen Fenster die Ausrichtung der Knoten links zu den Ereigniskarten prüfen.

- [ ] **Auf einem echten Smartphone prüfen.** App-Höhe, Scrollen, Touch-Zoom, Markerabstände, Register unter der Karte, Chroniksuche und Inhaltsverzeichnis prüfen. Den Weg Session 1 → Tannwacht → «Tannwacht im Atlas» → Blutritual → «Szene lesen» durchspielen.
- [x] **Inhaltsverzeichnis und Tastaturfokus prüfen.** Auf einem schmalen Fenster das Inhaltsverzeichnis öffnen und schliessen. Der Pfeil zeigt abwechselnd nach oben und unten und bleibt auf gleicher Höhe. Per Tastatur ein Kapitel und über die Suche eine Szene öffnen. Die jeweilige Überschrift erhält den Fokus ohne sichtbaren Rand. Mit Tab zu einem Link oder Button weitergehen und den sichtbaren Fokusrand prüfen.
