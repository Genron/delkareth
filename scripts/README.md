# Chronikband – Skriptübersicht

`wiki-workflow.cjs` liest die Markdown-Artikel unter `wiki/`. Für Vorschau und Export erzeugt `wiki-preview.cjs` das HTML und die Navigationsdaten. `wiki-atlas.cjs` bereitet die Karten auf. Im Browser übernehmen `wiki-preview-client.js` und `chronikband.css` die Bedienung und Darstellung.

Die Befehle stehen unter [Chronikband lokal öffnen](../README.md#chronikband-lokal-öffnen). Für Änderungen gelten die [Arbeitsanweisungen zum Chronikband](AGENTS.md).

## Einstiegspunkte im Code

| Datei | Aufgabe |
| --- | --- |
| [wiki-workflow.cjs](wiki-workflow.cjs) | Wiki prüfen, Änderungen planen und anwenden, Kartenpositionen schreiben, Vorschau und Export erzeugen |
| [wiki-preview.cjs](wiki-preview.cjs) | HTML und Navigationsdaten erzeugen |
| [wiki-markdown.cjs](wiki-markdown.cjs) | Markdown für die Darstellung in Blöcke und Zeilen gliedern |
| [wiki-threads.cjs](wiki-threads.cjs) | Den Graphen aus den Handlungssträngen und Session-Metadaten im Wiki rendern |
| [wiki-preview-client.js](wiki-preview-client.js) | Ansichten, Navigation, Suche, Register und Kartenbedienung steuern |
| [wiki-atlas.cjs](wiki-atlas.cjs) | Kartenblätter, Ausschnitte, Marker und geografische Verbindungen erzeugen |
| [wiki-icons.cjs](wiki-icons.cjs) | Gemeinsame SVG-Symbole für Navigation, Kartenmarker und Filter rendern |
| [chronikband.css](assets/chronikband/chronikband.css) | Layout, responsives Verhalten und Typografie |
| [wiki-workflow.test.cjs](wiki-workflow.test.cjs) | Redaktionellen Ablauf, Export und Navigation prüfen |

Der Workflow prüft die [Session-Metadaten für Handlungsstränge](../README.md#handlungsstränge) und löst Ereignisse, Szenen und Abschlüsse auf. Der Von-bis-Filter begrenzt den angezeigten Sessionbereich. Abgeschlossene Stränge laufen am Abschlussknoten auf die Sessionachse zurück und geben ihre Spur für spätere Verzweigungen frei.

## Offene Abnahme

- [ ] **Auf einem echten Smartphone prüfen.** App-Höhe, Scrollen, Touch-Zoom, Markerabstände, Register unter der Karte, Chroniksuche und Inhaltsverzeichnis prüfen. Den Weg Session 1 → Tannwacht → «Tannwacht im Atlas» → Hesta Rell → zurück zu Session 1 durchspielen.
- [ ] **Inhaltsverzeichnis und Tastaturfokus prüfen.** Auf einem schmalen Fenster das Inhaltsverzeichnis öffnen und schliessen. Der Pfeil zeigt abwechselnd nach oben und unten und bleibt auf gleicher Höhe. Per Tastatur ein Kapitel und über die Suche eine Szene öffnen. Die jeweilige Überschrift erhält den Fokus ohne sichtbaren Rand. Mit Tab zu einem Link oder Button weitergehen und den sichtbaren Fokusrand prüfen.
