# Delkareth – Produktkonzept

## Entwicklungsstand – Chronikband entkoppeln und React entfernen

Node.js erzeugt Atlas und Chronik aus `wiki/`. Die eigenständige HTML-Vorschau läuft mit dem vorhandenen JavaScript direkt im Browser.

- [x] **Weltkarte zu Chronikband verschieben.** `scripts/wiki-atlas.cjs` lädt `scripts/assets/chronikband/delkareth.svg`. SVG-Inhalt und Valryndor-Ausschnitt sind erhalten. Die Vorschau wurde erzeugt und alle vier Kartenblätter wurden im Navigationstest geöffnet.
- [x] **Node-Abhängigkeiten direkt deklarieren.** `js-yaml` gehört zum Generator und `jsdom` zu den Tests. Das npm-Lockfile und die lokalen Befehle in `README.md` sind aktualisiert.
- [x] **React-Prototyp entfernen.** Die Prototypdateien, npm-Pakete, Skripte und Paketkonfiguration sind aus dem Arbeitsstand entfernt.
- [x] **Eigenständigkeit mit frischer Installation prüfen.** `npm ci`, Wiki-Prüfung, alle zehn Tests und die Vorschau liefen in einem frischen Arbeitsverzeichnis erfolgreich. Der installierte Paketbaum ist frei von React, React DOM, D3 und `react-scripts`. In Edge wurden bei 1280 × 800 sowie bei 390 × 844 Pixeln mit Touch-Emulation alle vier Kartenblätter, Zoom, Marker, alle vier Filter und der Weg Session 1 → Tannwacht → Atlas → Hesta Rell → Session 1 geprüft. Die Prüfung verwendete die lokalen Ersatzschriften. Die Smartphone-Abnahme steht in Todo 9.
- [x] **Pages-Umstellung separat freigeben.** Die Spielleitung hat die Veröffentlichung freigegeben. Der Pages-Workflow prüft und veröffentlicht den statischen Export aus `master`.

## Auftrag und aktueller Stand

Die Spielleitung pflegt die D&D-Kampagne in Markdown, beispielsweise mit Obsidian oder Codex. Die Gruppe soll Atlas und Chronik online lesen können. Der lokale redaktionelle Ablauf ist verfügbar. Neue Abhängigkeiten und Veröffentlichungen brauchen einen eigenen Auftrag.

`wiki/` enthält 99 Markdown-Dateien mit vier Session-Recaps. Die letzte Wiki-Prüfung hat 616 interne Markdown-Links geprüft. Die bestehenden Artikel, Bilder, Datumsangaben und World-Anvil-Quellen bilden die Grundlage für die lokale Vorschau.

## Vereinbarter Umfang

- **Atlas als Einstieg.** Die Gruppe öffnet die Weltkarte, sucht nach Einträgen oder zoomt zum gewünschten Schauplatz. Orte, Personen und Ereignisse haben getrennte Ebenen. Die Ebene für Beziehungen lässt sich ebenfalls schalten.
- **Chronik als Buch.** Jede Session ist ein Kapitel. Ein Inhaltsverzeichnis, fortlaufender Text und Vor- und Zurückblättern ermöglichen das Lesen am Stück. Ein ausdrücklich als Atlaslink beschrifteter Verweis führt zur Karte. Ein Karteneintrag verweist auf die Kapitel, in denen er erscheint.
- **Beziehungen im Kontext.** Ein gewählter Eintrag zeigt sein direktes Umfeld. Die Karte zeichnet nur Verbindungen mit einem geografischen Bezug. Beziehungen ohne sichtbaren Kartenpunkt bleiben im Eintrag zugänglich.
- **Schreiben in Markdown.** Alle Orte, Gebiete und Personen, die in den Markdown-Dateien unter `wiki/` erwähnt werden, werden verlinkt. Vorhandene Links liefern Rückverweise. Die Spielleitung prüft Linkvorschläge in einer lokalen Vorschau und beantwortet Rückfragen zu neuen oder unklaren Einträgen.
- **Öffentliche Lesefassung.** Die Spielleitung bearbeitet die Inhalte. Für die erste Lesefassung hat sie alle vorhandenen Kapitel, Artikel, Bilder und Karten freigegeben. Die Lesefassung wird auf GitHub Pages (`github.io`) veröffentlicht.

## Nutzung und Navigation

| Situation | Ablauf |
| --- | --- |
| Vor der Session schnell nachschlagen | Im Atlas einen Namen oder Alias suchen. Den Eintrag öffnen, die Beziehungen sehen und bei Bedarf zur passenden Session springen. |
| Nach einer Pause wieder einsteigen | In der Chronik beim letzten gelesenen Kapitel einsteigen, weiterblättern und bei einem unklaren Ortsnamen auf der Karte nachsehen. |
| Während der Session einen Schauplatz zeigen | Im Atlas ein Land öffnen und aus der Landeskarte in die passende Detailkarte zoomen. Eine ausgewählte Figur oder ein Ereignis öffnet den passenden Eintrag. |
| Nach der Session einen Bericht ergänzen | Ein Markdown-Kapitel schreiben, Linkvorschläge prüfen und relevante Ortsbezüge oder Beziehungen ergänzen. Anschliessend die Lesefassung prüfen. |

### Abgestimmter Entwurf «Chronikband»

**Atlas und Kartenhierarchie.** Die Karte erhält den grössten Teil der Fläche. Delkareth ist die Wurzel, darunter liegen Länder und deren Schauplätze. Die Weltkarte zeigt die Reiche. Auf der Landeskarte von Valryndor liegen Aurelion, Tannwacht und der Fichtenwall auf derselben Stufe. Tannwacht hat einen Dorfplan, der Fichtenwall eine eigene Waldkarte. Personen und Ereignisse erscheinen auf der Stufe, die ihrem Ortsbezug entspricht. Jede Stufe zeigt die ihr zugeordneten Kartenelemente. Die Suche findet auch Einträge, deren Marker ausgeblendet sind. Filter für Orte, Personen, Ereignisse und geografische Verbindungen wirken innerhalb der aktuellen Stufe.

**Kartenpfad und Zoom.** Der Kartenpfad im Header beginnt mit Delkareth und endet bei der aktuellen Ebene. Frühere Glieder führen auf die jeweilige übergeordnete Karte zurück. Beispiele sind «Delkareth › Valryndor › Tannwacht» und «Delkareth › Valryndor › Fichtenwall». Beim Öffnen einer Ebene wird der Ort am Ende des Kartenpfads im Register ausgewählt. Die Gruppe kann die Auswahl ändern oder durch einen Klick auf die freie Karte aufheben. **+** öffnet die Detailkarte des ausgewählten Eintrags und ist ohne passendes Ziel deaktiviert. **−** führt eine Ebene zurück und ist auf der Weltkarte deaktiviert. Am Desktop öffnet ein Klick den Eintrag und ein Doppelklick auf den Marker oder den geöffneten Artikel direkt dessen Detailkarte. Im Eintrag gibt es dafür auch die Aktion «Hineinzoomen».

Beim freien Hineinzoomen öffnet ein Fokuspunkt ab 2,5-facher Vergrösserung seine Detailkarte, wenn sein Marker ungefähr in der Mitte des sichtbaren Kartenausschnitts liegt. Wer über die kleinste Vergrösserung hinaus herauszoomt, gelangt auf die übergeordnete Karte. Dort liegt der Marker der verlassenen Detailkarte in der Mitte eines vergrösserten Ausschnitts. Eine laufende Geste wechselt höchstens eine Ebene.

**Register und Einträge.** Die einklappbare Seitenleiste bündelt Suche, Titel, Beschreibung, Ortsbezug, Beziehungen und Kapitelverweise. «Register» öffnet oder schliesst sie manuell. Sie öffnet sich bei der automatischen Vorauswahl einer Kartenebene, bei einer ausdrücklich gewählten Kartenmarke und bei einem Sprung aus der Chronik. Einträge ohne verlässliche Position bleiben im Register auffindbar. Der Fichtenwall erscheint auf der Landeskarte als ungefähr verortete Waldfläche, mit Verweisen zu Tannwacht und den passenden Chronikkapiteln.

«Atlas» in der Kopfzeile stellt die letzte Kartenebene, Auswahl, Registersichtbarkeit, Filter und den Kartenausschnitt aus dem Browserspeicher wieder her. Ein Atlas-Direktlink öffnet sein jeweiliges Ziel. Beim ersten Aufruf erscheint die Weltkarte.

**Personen und Ereignisse.** Eine Person kann mehrere Ortsbezüge haben, etwa einen bekannten Aufenthaltsort oder eine Rolle in einer Stadt. Ereignisse haben eigene Einträge mit einem oder mehreren Ortsbezügen und gegebenenfalls einem Zeitraum. Das Ritual hat seinen Schauplatz auf dem Dorfplatz von Tannwacht und ist auf dem Dorfplan sichtbar. Ein Krieg kann mehrere Länder betreffen. Er erscheint als gemeinsamer Eintrag auf der entsprechenden Kartenstufe und in den betroffenen Länderartikeln. Einzelne Schlachten können eigene Schauplätze und Marker erhalten.

**Chronik.** Jede Session ist ein Kapitel mit eigener Adresse. Ein Inhaltsverzeichnis, eine gut lesbare Textspalte und Vor- und Zurückblättern bilden die Buchansicht. «Im Atlas» führt zum passenden Karteneintrag. Ausdrücklich als Kapitelverweise beschriftete Links führen zurück zur Chronik. Sprünge zum genauen Absatz sind eine mögliche Erweiterung.

**Gestaltung und mobile Ansicht.** Die vorhandenen Küsten und Reichsgrenzen bilden die Grundlage für den Atlas in Petrol, Salbei und Messing. Die Chronik nutzt einen warmen Papierton und Buchtypografie. Symbole und Text unterscheiden Orte, Personen und Ereignisse auch ohne Farbe. Einträge und Kapitel sind über Tastatur und Direktlinks erreichbar. Auf schmalen Bildschirmen erscheint das Register unter der Karte. Ein Tipp öffnet den Eintrag und scrollt zu ihm. Marker und wichtige Bedienelemente haben ausreichend Abstand und etwa 44 Pixel grosse Touch-Ziele. Das aufklappbare Inhaltsverzeichnis steht oberhalb des Kapitels neben dem Link zum Atlas. Die Touch-Abläufe wurden simuliert und die Markerabstände für schmale Breiten berechnet. Die Sichtprüfung auf einem Smartphone steht noch aus.

Die lokale Vorschau verwendet die SVG-Weltkarte und einen SVG-Ausschnitt für Valryndor. Schematische SVG-Pläne zeigen Tannwacht und den Fichtenwall. Register, Marker und Kapitel werden aus den Wiki-Artikeln erzeugt.

## Beziehungen und redaktioneller Ablauf

Eine **Erwähnung** ergibt sich aus einem bestätigten Markdown-Link. Wenn Session 1 auf Tannwacht verweist, erscheint Session 1 auch im Tannwacht-Eintrag. Eine **inhaltliche Beziehung** wird gezielt erfasst. Sie enthält Ausgangseintrag, Bezeichnung, Zieleintrag und bei Bedarf eine Quelle. Hesta Rell kann mit Tannwacht über «war Bürgermeisterin von» verknüpft sein. Umgekehrt steht im Ortsartikel «ehemalige Bürgermeisterin». Eine Quelle verweist auf das Kapitel, das den Zusammenhang belegt. Spätere Zeit- und Wissensstände können diesen Beziehungen hinzugefügt werden.

Die **geografische Hierarchie** steht jeweils im untergeordneten Artikel als `uebergeordnet`. Aus `uebergeordnet: delkareth` im Valryndor-Artikel erzeugt die Vorschau in Valryndor «Übergeordnet · Delkareth» und in Delkareth «Enthält · Valryndor». Im Kartenpfad verwendet sie das nächste übergeordnete Gebiet oder den nächsten übergeordneten Ort mit eigener Karte. Die Titel der Kartenebenen stammen aus den Artikelüberschriften.

1. Die Spielleitung legt einen Session-Bericht in `wiki/Kampagne/Recap/` mit dem bestehenden Muster `session-N.md` an und schreibt den Text in Markdown.
2. Das Werkzeug löst vorhandene relative Links auf, auch bei Umlauten und Leerzeichen in Pfaden. Die Kapitelansicht sortiert Einträge mit `typ: session` nach `sessionnummer` im YAML.
3. Die lokale Vorschau zeigt Linkvorschläge mit Kontext für unverlinkte Erwähnungen von Orten, Gebieten und Personen in den Markdown-Dateien unter `wiki/`. «Aurin» kann zu «Vyranrakis Aurin» führen. Die Spielleitung prüft Aliasse anhand der Fundstelle und des vorgeschlagenen Eintrags. Bei neuen oder unklaren Einträgen, etwa bei mehreren möglichen Linkzielen, fragt das Werkzeug bei der Spielleitung nach. Die Stelle bleibt bis zur Klärung offen.
4. Die Spielleitung bestätigt einzelne Vorschläge. Pro Artikel wird das erste Vorkommen eines Linkziels verlinkt. Weitere Erwähnungen bleiben als Text stehen. Relative Markdown-Links liefern die Rückverweise.
5. Kartenpositionen werden in der Kartenansicht gewählt und mit dem Eintrag gespeichert. Ein Ort kann bis dahin einem bekannten Gebiet zugeordnet sein. Beziehungen lassen sich mit einer Bezeichnung und einem Quellenkapitel erfassen.
6. Vor der Freigabe prüft die Spielleitung die tatsächliche Spieleransicht. Wenn Artikel private Absätze enthalten, braucht es vor der Veröffentlichung entweder eine geprüfte Lesefassung oder einen eigenen öffentlichen Artikel. Auch der sichtbare Anzeigetext eines Verweises, Bilder und die Basiskarte können Informationen offenlegen.

### YAML-Metadaten in Markdown

Strukturierte Metadaten stehen als YAML-Frontmatter am Anfang der Markdown-Dateien. Stabile IDs verbinden Einträge mit Ländern, Schauplätzen und Karten. Der redaktionelle Text nutzt weiterhin normale relative Markdown-Links.

Die Koordinaten im Beispiel entsprechen der vorläufigen Lage auf der Valryndor-Karte.

```yaml
---
id: fichtenwall
typ: ort
untertyp: wald
freigabe: entwurf
uebergeordnet: valryndor
karte:
  id: valryndor
  x: 27
  y: 64
  sichtbar_auf: [land]
  flaeche: {x: 17, y: 54, breite: 20, hoehe: 19}
---
```

- Die Kartenblätter der lokalen Vorschau haben eigene Koordinatensysteme. `x: 0, y: 0` liegt jeweils oben links, `x: 100, y: 100` unten rechts. Die Werte beziehen sich auf das ganze Kartenbild und bleiben beim Zoomen und Verschieben gültig. `karte.id` ist `delkareth` für die Weltkarte, `valryndor` für die Landeskarte und `tannwacht` oder `fichtenwall` für die Detailkarten. `sichtbar_auf` kann `[welt]`, `[land]` oder `[detail]` entsprechend dem Blatt angeben. Fehlt das Feld, ist der Marker auf seinem Blatt sichtbar. Eine leere Liste blendet ihn aus. Zoomschwellen und Kartenausschnitte stehen in der Kartenkonfiguration.
- Eine ungefähre Fläche kann mit `flaeche` eingezeichnet werden. Ihre Koordinaten beginnen an der linken oberen Ecke des umschliessenden Rechtecks. `breite` und `hoehe` sind Anteile des Kartenbilds auf der gleichen Skala. Markerpunkt und Flächenumriss können unabhängig angepasst werden.
- Bei eng stehenden Beschriftungen kann `beschriftung_mobil: oben` oder `unten` das Label auf schmalen Bildschirmen leicht versetzen. Die geografischen Koordinaten und Linienendpunkte bleiben am Markerpunkt.
- `verbindungen` ist eine Liste aus `ziel` (stabile Eintrags-ID) und `typ` (kurze ID wie `reise` oder `handel`). Tannwacht enthält den Eintrag `{ziel: aurelion, typ: reise}`. Die Verbindung wird einmal pro Ortspaar und Typ gezeichnet. Weitere Typen am selben Ortspaar erhalten eigene Linien. Beide Marker müssen auf demselben Blatt und durch die Filter sichtbar sein.
- Für eine Kartenposition im Atlasregister «Kartenposition wählen» öffnen und auf die Karte klicken oder x und y eingeben. Den angezeigten Befehl im Projektordner ausführen. Danach `node scripts/wiki-workflow.cjs check` und `node scripts/wiki-workflow.cjs preview` ausführen und die Vorschau neu laden. Beispiel für Tannwacht

  ```powershell
  node scripts/wiki-workflow.cjs position --id tannwacht --karte valryndor --x 35 --y 47
  ```

- Ereignisse können eine Liste `schauplaetze` oder `betroffene_laender` referenzieren. Für die Zeit in der Spielwelt stehen `beginn`, `ende` und bei Bedarf `kalender` zur Verfügung. Sessionnummer und reales Spieldatum gehören zum Chronikkapitel. Unbekannte Zeitangaben bleiben offen.

### Lokaler Ablauf mit Codex

Die Spielleitung gibt Codex einen Markdown-Entwurf oder eine Nachricht mit Name, Typ und Inhalt. Bei einer Session kommen Sessionnummer und, wenn bekannt, das reale Spieldatum dazu. Je nach Eintrag gibt sie bekannte Aliasse, den übergeordneten Ort, Schauplätze, Quellen oder eine gewünschte Beziehung an. Eine Kartenposition kann später ergänzt werden. Die Regeln stehen in `AGENTS.md`. Die Angaben zu einem Eintrag stehen in seiner Markdown-Datei.

Für einen ersten durchgängigen Testfall genügen die folgenden Metadaten. Die Artikelüberschrift liefert den Anzeigenamen und die relativen Links im Text liefern die Erwähnungen.

| Feld | Regel |
| --- | --- |
| `id` | Jeder Eintrag und jede Session hat eine stabile, eindeutige ID. Codex schlägt sie bei der Anlage vor. Bei Änderungen an Titel oder Pfad bleibt sie erhalten. |
| `typ` | Pflichtfeld mit einem der Werte `gebiet`, `ort`, `person`, `organisation`, `kreatur`, `gegenstand`, `ereignis`, `session`, `uebersicht`, `karte` oder `artikel`. Untertypen wie `wald`, `npc` und `spielercharakter` können bei Bedarf ergänzt werden. |
| `freigabe` | `entwurf` oder `oeffentlich`. Neue Einträge und bestehende Dateien ohne ausdrückliche Freigabe gelten als Entwurf. |
| `aliase` | Optionale Liste bestätigter Varianten, beispielsweise `Aurin`. Ein Alias mit mehreren möglichen Zielen führt zu einer Rückfrage. |
| `sessionnummer`, `spieldatum` | `typ: session` kennzeichnet ein Kapitel. Die Pflichtangabe `sessionnummer` bestimmt die Kapitelreihenfolge. Das reale Spieldatum wird als `YYYY-MM-DD` erfasst, sobald es bekannt ist. |
| `hauptartikel` | Optionale ID des ausführlichen Wiki-Artikels zu einem Chronikkapitel. |
| `quellen` | Optionale Liste mit `ziel` (Eintrags-ID) und `text` (Anzeigetext). Ohne `text` erscheint der Titel des Ziels. Ein Eintrag mit nur `text` erscheint als Quellenangabe ohne Link. Verlinkte Quellen und Hauptartikel liefern Rückverweise. |
| `uebergeordnet`, `ortsbezuege`, `schauplaetze`, `karte` | Gebiete und Orte können eine übergeordnete Eintrags-ID erhalten. `schauplaetze` nennt Orts-IDs. Bei einem Kapitel öffnet «Im Atlas» den ersten angegebenen Schauplatz mit einem Atlasziel. Für einen Marker braucht es zusätzlich eine Karten-ID und die Koordinaten x und y. |
| `portraet` | Optionaler lokaler Bildpfad relativ zum Artikel. Das Porträt erscheint in der Infospalte. |
| `tags` | Optionale Liste mit Stichwörtern als Text, etwa Volk, Klasse oder Zugehörigkeit. Die Stichwörter stehen im YAML und erscheinen in der Infospalte. |
| `beziehungen` | Optional. Eine Beziehung hat eine Ziel-ID und eine fachliche Bezeichnung. Eine umgekehrte Bezeichnung sowie eine Quellen-ID können ergänzt werden. |

1. **Entwurf prüfen.** Codex sucht anhand stabiler IDs, Namen und bestätigter Aliasse nach vorhandenen Zielen. Es sammelt fehlende Angaben und mehrdeutige Stellen mit Textkontext in einer Rückfrage. Sind genügend Angaben vorhanden, kann es den Entwurf im selben Lauf verarbeiten.
2. **Änderungen anwenden.** Nach Bestätigung der Vorschläge erstellt oder aktualisiert Codex die betreffenden Markdown-Dateien. Es schreibt die Metadaten und die relativen Links. Bei einem erneut gestarteten Lauf verwendet es dieselben IDs und erzeugt keine doppelten Dateien oder Links.
3. **Automatisch prüfen und lokal anzeigen.** Ein lokales Skript prüft eindeutige IDs, Feldwerte, Referenzen, Linkziele und Sessionnummern. Aus Markdown erzeugt es Register, Rückverweise und Inhaltsverzeichnis für die Vorschau. Ausdrücklich erfasste Beziehungen bleiben von den automatisch erzeugten Rückverweisen unterscheidbar.
4. **Öffentliche Fassung getrennt erzeugen.** Beim Build für GitHub Pages gelangen nur ausdrücklich freigegebene Artikel, Medien und Kartendaten in die Ausgabe. Der Build meldet Links aus öffentlichen Artikeln auf Entwürfe zur Prüfung. Die Spielleitung prüft die öffentliche Vorschau und gibt die Veröffentlichung frei.

Alle Markdown-Dateien unter `wiki/` haben YAML-Frontmatter mit `id` und `typ` sowie eine Hauptüberschrift. Die Vorschau übernimmt den Typ aus dem YAML und den Anzeigenamen aus der Hauptüberschrift. Alle Wiki-Seiten nutzen dieselbe Artikelvorlage. Vorhandene Metadaten bestimmen die zusätzlichen Angaben und Aktionen.

#### Arbeitsanweisung für Codex

1. Lies den Auftrag und die betroffenen Wiki-Artikel. Schreibe erzählende Texte im Präteritum. Erhalte den Wortlaut wörtlicher Rede. Verwende bei Korrekturen vorhandene IDs und verlinke je Artikel nur die erste Erwähnung desselben Ziels. Leite neue IDs aus dem Eintragsnamen ab, sofern die Spielleitung keine vorgibt. Sammle unbekannte Namen und mehrdeutige Zuordnungen mit Fundstelle. Frage nach, wenn ein neuer Artikel oder ein Alias nicht eindeutig bestätigt ist.
2. Lege vollständige Markdown-Entwürfe mit YAML-Frontmatter und einer Hauptüberschrift in `.delkareth/eingang/` ab. Übergib je Datei ein `--draft DATEI`. Relative Links im Entwurf beziehen sich auf den späteren Pfad unter `wiki/`. Mit `--link PFAD` lässt sich eine vorhandene Wiki-Datei zur Linkprüfung hinzufügen. Der Pfad beginnt unterhalb von `wiki/`.
3. Führe `plan` aus und zeige der Spielleitung die Vorschläge mit Kontext. `preview` kann mit denselben Eingaben schon vor dem Anwenden eine HTML-Vorschau erzeugen. Nach Bestätigung verwendet `apply` je Link `--accept BESTÄTIGUNGS-ID`. Bei ausdrücklicher Sammelbestätigung übernimmt `--accept-all` alle eindeutigen Vorschläge. Mehrdeutige Stellen bleiben offen, bis die Spielleitung ein Ziel bestätigt. Trage ein bestätigtes Ziel direkt als relativen Markdown-Link ein oder ergänze einen bestätigten Alias und führe `plan` erneut aus.
4. Führe `check` und `preview` aus und gib die lokale HTML-Datei an die Spielleitung weiter. `preview` zeigt auch Entwürfe. `.delkareth/` bleibt lokal. Der Ablauf enthält keinen Veröffentlichungsbefehl.

```powershell
node scripts/wiki-workflow.cjs plan --draft .delkareth/eingang/session-5.md
node scripts/wiki-workflow.cjs preview --draft .delkareth/eingang/session-5.md
node scripts/wiki-workflow.cjs apply --draft .delkareth/eingang/session-5.md --accept-all
node scripts/wiki-workflow.cjs check
node scripts/wiki-workflow.cjs preview
node --test scripts/wiki-workflow.test.cjs
```

Das Skript erkennt Hauptüberschriften und bestätigte Aliasse. Codex erkennt mögliche neue Entitäten aus dem Text und klärt ihre Anlage mit der Spielleitung. Der Session-4-Test arbeitet mit einer temporären Wiki-Kopie. Er prüft das Anlegen fehlender Einträge, passende Links und wiederholte Läufe ohne Duplikate.

## Umsetzungs-Todos in Entwicklungsreihenfolge

### Einstieg für einen neuen Kontext

Die aktuelle App für diese Arbeiten ist die **lokale Chronikband-Vorschau**. `npm ci` installiert die Node-Abhängigkeiten. `node scripts/wiki-workflow.cjs preview` erzeugt `.delkareth/preview.html` aus dem Wiki. `scripts/wiki-preview.cjs` rendert das HTML und das Navigationsmodell. `scripts/wiki-preview-client.js` steuert Ansichten, Routen und Register. `scripts/wiki-atlas.cjs` definiert Kartenebenen und aktuelle Markierungen. Weltkarte, Stil und schematische Detailpläne liegen in `scripts/assets/chronikband/`. Die Vorschau bleibt lokal.

Nach jedem Todo `node scripts/wiki-workflow.cjs check`, `node --test scripts/wiki-workflow.test.cjs` und `node scripts/wiki-workflow.cjs preview` ausführen. Den betroffenen Ablauf in der neuen HTML-Vorschau im Browser prüfen. Den bestehenden Session-1-Test bei Nummer 1 auf die ausdrücklich beschrifteten Links umstellen. Kartenbedienung und mobile Anordnung zusätzlich visuell prüfen.

### Gewünschte Änderungen für die nächsten Aufgaben

- [x] **1. Ansichten trennen und Atlas-Entitäten in beide Richtungen verlinken.** Der Modus Atlas oder Chronik ist ein eigener Teil der Navigation. Ein Klick auf einen gewöhnlichen Entitätsnamen, einen Register-Suchtreffer oder einen Beziehungsverweis bleibt in der aktuellen Ansicht. Nur die Schaltflächen «Atlas» und «Chronik» in der Kopfzeile und ausdrücklich beschriftete Links dürfen die Ansicht wechseln. Für jede Entität mit Atlasziel bietet das Atlasregister «Ganzer Artikel» und die Leseansicht «‹Name› im Atlas». «Ganzer Artikel» öffnet den vollständigen Wiki-Artikel in der Leseansicht. «‹Name› im Atlas» öffnet die richtige Kartenebene mit ausgewähltem Eintrag und Register. Kapitelverweise im Register sind als Wechsel zur Chronik erkennbar. Einstiegspunkte sind `renderBody`, `renderPreview`, `createAtlas` und die Routen in `wiki-preview-client.js`.
  - **Abnahme.** In Session 1 öffnet der gewöhnliche Textlink «Tannwacht» den Artikel in der Leseansicht. «Tannwacht im Atlas» wechselt zum Marker. Von dort führen «Ganzer Artikel» zum Artikel und der gekennzeichnete Kapitelverweis zurück zu Session 1. Ein Link auf Hesta Rell im Atlas bleibt im Atlas. Für jede Atlas-Entität erscheint bei Direktaufruf und Browser-Zurück nur die Aktion zur jeweils anderen Ansicht.
- [x] **2. Vorschau über die ganze Fensterhöhe auslegen.** Den Aussenrand und die bisherige Kartenhöhe auf Basis von `--map-height: clamp(...)` durch ein Layout ersetzen, das den verfügbaren Viewport nutzt. Die Kopfzeile bleibt sichtbar. Im Atlas füllt die Karte den verbleibenden Raum. Das Register scrollt auf breiten Fenstern bei Bedarf für sich. Auf schmalen Fenstern bleibt es unter der Karte erreichbar. In der Chronik scrollt der Inhalt unter der Kopfzeile. Das Erscheinungsbild des Chronikbands beibehalten. Einstiegspunkt ist `scripts/assets/chronikband/chronikband.css` mit `.mast`, `.atlas`, `.map`, `.register` und `.chronicle`.
  - **Abnahme.** Auf Desktop und im schmalen Hochformat gibt es keinen ungenutzten Rand um die App. Kartensteuerung, Register und Kapitelende sind erreichbar, ohne dass zwei vertikale Scrollbereiche um dieselbe Geste konkurrieren.
- [x] **3. Karte stufenlos zoomen und verschieben.** Ziehen mit der Maus oder per Touch verschiebt die Karte. Mausrad, Trackpad und Zweifinger-Pinch zoomen innerhalb der aktiven Kartenebene. Karte, Marker, Waldfläche und Verbindungslinien teilen dieselbe Transformation. Kompass, Rahmen und Bedienelemente bleiben am Kartenfenster. Die vorhandenen Schaltflächen `+` und `−` behalten ihre Bedeutung als Wechsel zur Detailkarte beziehungsweise zur übergeordneten Karte. In der lokalen Vorschau bilden `.map` und `.sheet` die Ansatzpunkte.
  - **Abnahme.** Verschieben und Zoomen funktionieren auf Weltkarte, Valryndor, Waldkarte und Dorfplan. Nach dem Verschieben liegen die Marker weiter an ihrer Bildposition und bleiben anklickbar. Ein Drag löst keinen Markerklick aus. Innerhalb einer Ebene bleiben Kartenpfad und Auswahl beim freien Zoomen erhalten. Die drei Detailkarten öffnen sich am jeweiligen Fokuspunkt. Weiteres Herauszoomen am unteren Limit führt zurück zur übergeordneten Karte. Die Chronik bleibt normal scrollbar.
  - In Chrome bei 1280 × 800 Pixeln mit Maus- und Radereignissen sowie bei 390 × 844 Pixeln mit emuliertem Touch auf allen vier Karten geprüft. Alle drei Ebenenwechsel wurden in beide Richtungen geprüft, einschliesslich des zentrierten Rücksprungs und des anschliessenden Weiterzoomens. Das Register bleibt im Hochformat per Wischgeste erreichbar.
- [x] **4. Aktuellen Kartenort auswählen und das Register öffnen.** Beim Start und nach einem Ebenenwechsel öffnet der Atlas den Artikel zum Ort der aktuellen Karte. Ein ausdrücklich geöffnetes Atlasziel hat Vorrang. Manuelles Schliessen oder ein Klick auf die freie Karte bleibt bis zur nächsten Navigation wirksam. Fehlt der Artikel zur Kartenebene, bleibt das Register zunächst geschlossen.
  - **Abnahme.** Die Weltkarte zeigt Delkareth, die Landeskarte Valryndor, der Dorfplan Tannwacht und die Waldkarte Fichtenwall. Die Tests decken Ebenenwechsel, den gezielten Sprung aus Session 1 und eine Ebene ohne Ortsartikel ab. Zoomen und Ziehen innerhalb der Ebene öffnen ein manuell geschlossenes Register nicht erneut.
  - In Brave auf dem Desktop wurden die Weltkarte, die Landeskarte und der Dorfplan geprüft. Im Hochformat bleibt die Karte bei der Vorauswahl im Blick. Ein Tipp auf einen Marker scrollt zum Register.
  - [x] Blauen Fokusrahmen am Registertitel entfernt und beim Hineinzoomen nach Valryndor in Brave geprüft.
- [x] **5. Chroniksuche links in die Kopfzeile setzen.** Im Chronikmodus links in der Kopfzeile ein Suchfeld analog zur Registersuche anbieten. Die Schaltflächen «Atlas» und «Chronik» bleiben rechts. Die Suche durchsucht die Titel und den lesbaren Text der Session-Kapitel, zeigt Kapitelname und eine kurze Fundstelle und öffnet den Treffer innerhalb der Chronik. Im Atlas bleibt an dieser Stelle der Kartenpfad. Die Atlasregister-Suche bleibt eine getrennte Suche nach Einträgen. Einstiegspunkte sind `.mast`, die bestehende Registersuche in `scripts/wiki-preview-client.js` und die Kapitel aus `renderPreview`.
  - **Abnahme.** «Tannwacht» findet passende Kapitel. Nach Auswahl eines Treffers bleibt «Chronik» aktiv. Gross- und Kleinschreibung, leere Eingaben, keine Treffer und Bedienung per Tastatur sind geprüft. Im Smartphone-Layout bleiben Eingabe, Treffer und Hauptnavigation erreichbar.
  - In Brave per Tab, Enter und Browser-Zurück geprüft. Im emulierten Hochformat bei 390 × 844 Pixeln einen Treffer angetippt und das Kapitel geöffnet.

### Weitere offene Arbeiten aus dem Konzept

- [x] **6. Ebenenfilter im Atlas ergänzen.** Vier Schalter unten rechts an der Karte steuern Orte, Personen, Ereignisse und geografische Verbindungen. Der Filterzustand bleibt beim Ebenenwechsel erhalten. Die Verbindung Tannwacht–Aurelion erscheint, wenn beide Endpunkte und die Verbindungsebene sichtbar sind. Beziehungen bleiben im Register zugänglich. Die Suche findet auch ausgeblendete Marker.
  - In Chrome bei 1280 × 800 Pixeln per Tastatur und Maus sowie bei 390 × 844 Pixeln mit emuliertem Touch geprüft. Die Schalter sind bei geschlossenem Register bedienbar.
- [x] **7. Kartenmarker und Verbindungen aus Wiki-Metadaten rendern.** Die Koordinaten, Kartenebenen und Sichtbarkeit der Marker sowie geografische Verbindungen in den YAML-Metadaten der Wiki-Einträge pflegen. Verbindungen referenzieren ihre Ziele über stabile Eintrags-IDs. `scripts/wiki-atlas.cjs` rendert Marker und Verbindungslinien dynamisch aus diesen Angaben. Eine Verbindung erscheint auf einer Kartenebene, wenn beide Endpunkte dort sichtbar sind. Die Koordinatensysteme der Kartenebenen dokumentieren, ungefähre Flächen wie den Fichtenwall kennzeichnen und einen lokalen Ablauf schaffen, der gewählte Kartenpositionen in den betreffenden Markdown-Eintrag schreibt.
  - **Abnahme.** Die Spielleitung bestätigt die ersten Verortungen für Tannwacht, Aurelion und den Fichtenwall. Die bisher fest im Code definierte Verbindung Tannwacht–Aurelion wird aus den Wiki-Metadaten gerendert. Ändert sich eine Markerposition im Wiki, folgt ihr der Endpunkt der Linie beim nächsten Erzeugen der Vorschau. Neue Marker und Verbindungen lassen sich über die Wiki-Metadaten ergänzen, ohne den Rendercode anzupassen.
  - Die lokale Umsetzung ist geprüft. In Chrome wurden Linienendpunkte, Kartenfilter und Positionswahl am Desktop sowie mit emuliertem Touch geprüft.
- [x] **8. Letzte Position in Chronik und Atlas wieder öffnen.** «Chronik» in der Kopfzeile öffnet das zuletzt angezeigte Session-Kapitel oder den zuletzt angezeigten vollständigen Wiki-Artikel. «Ganzer Artikel» öffnet den gewählten Artikel in der Chronik und speichert ihn als neue Position. Ohne gespeicherte Position öffnet sich Session 1. «Atlas» stellt Kartenebene, Auswahl, Registersichtbarkeit, Filter und Kartenausschnitt wieder her. Ohne gespeicherten Atlaszustand öffnet sich die Weltkarte. Direktlinks öffnen ihr jeweiliges Ziel. Den Wiedereinstieg in beiden Ansichten nach dem Neuladen der lokalen Vorschau in Chrome geprüft.
- [ ] **9. Smartphone-Abnahme durchführen.** Nach den Änderungen App-Höhe, Scrollen, Touch-Zoom, Markerabstände, Register unter der Karte, Chroniksuche und Inhaltsverzeichnis auf einem echten Smartphone prüfen. Den Weg Session 1 → Tannwacht → Hesta Rell → zurück zur Chronik am Gerät durchspielen.
- [x] **10. Umfang der ersten öffentlichen Fassung festlegen und den Export lokal prüfen.** Alle 99 Wiki-Einträge sind freigegeben, darunter vier Kapitel. Die fünf lokalen Bilder und vier Kartenblätter gehören zur Lesefassung. `node scripts/wiki-workflow.cjs export` erzeugt `.delkareth/pages/index.html`. Ein Test prüft, dass Entwürfe fehlen und auf sie verweisende öffentliche Einträge den Export abbrechen. Der Export wurde in Edge auf dem Desktop und bei 390 × 844 Pixeln mit Touch-Emulation geprüft.
- [x] **11. Spielercharaktere um Porträts ergänzen.** Die fünf Charakterartikel binden die Miniaturen aus der [D&D-Beyond-Kampagne](https://www.dndbeyond.com/campaigns/7694607) als lokale Bilder ein. Alle fünf Porträts wurden in der Chronikband-Vorschau in Brave geprüft.
- [x] **12. Dreispaltenlayout der Chronik übernehmen.** Auf breiten Fenstern stehen die Eintragsinfos links, der Lesetext in der Mitte und die beim Scrollen sichtbare Kapitelliste rechts. Bei Spielercharakteren stehen Porträt und Charakterdaten in der linken Spalte. Auf schmalen Fenstern steht das aufklappbare Inhaltsverzeichnis oberhalb des Textes und die Eintragsinfos folgen darunter. Die Kopfzeile bietet «Atlas» und «Chronik». Session 1 und Saint wurden in Chrome bei 1440 × 900 und im emulierten Smartphone-Format bei 390 × 844 geprüft. Die Spielleitung hat das Layout bestätigt.
- [x] **13. Schriftgrössen der Chronik für Desktop, Tablet und Smartphone abstimmen.** Die Grössen und Zeilenhöhen von Titel, Fliesstext, Metadaten, Kapitelliste und Chroniksuche im übernommenen Layout überarbeiten. Auch Zwischenbreiten, lange Namen und den Wechsel von drei Spalten zur einspaltigen Ansicht berücksichtigen. Einstiegspunkt ist `scripts/assets/chronikband/chronikband.css`.
  - **Abnahme.** Session 1 und den Charakterartikel zu Saint in der lokalen Vorschau bei 4K, QHD, Full HD und HD (3840 × 2160, 2560 × 1440, 1920 × 1080 und 1366 × 768) sowie auf Tablet und Smartphone im Hoch- und Querformat prüfen. Auf einem schmalen Smartphone ab 320 CSS-Pixeln und bei 200 % Browserzoom prüfen, dass Überschriften und Kapitellinks vollständig umbrechen, die Kopfzeile bedienbar bleibt und kein horizontales Scrollen nötig ist. Der Fliesstext behält auf grossen Bildschirmen eine angenehme Zeilenlänge.
  - Session 1 und Saint wurden in Chrome bei allen vier Desktopgrössen, bei 960 und 961 CSS-Pixeln, in emulierten Tablet- und Smartphone-Formaten bis hinunter zu 320 CSS-Pixeln und bei 200 % Browserzoom geprüft. HD, Full HD, QHD und 4K verwenden dieselben Schriftgrössen. Die aktuellen Werte stehen unter «Typografie der lokalen Vorschau».
  - [x] Die Chronik-Initiale ist wieder dreimal so gross wie der Fliesstext. In Chrome mit Session 1 und Saint geprüft.
- [x] **14. SVG-Karten in der lokalen Atlasvorschau verwenden.** Die Weltkarte und den Ausschnitt für Valryndor aus `scripts/assets/chronikband/delkareth.svg` rendern. Für Tannwacht und den Fichtenwall schematische SVG-Detailkarten einbinden. Karten-Screenshots aus der Vorschau entfernen.
  - **Abnahme.** Alle vier Kartenblätter werden lokal als Vektoren gerendert. Marker, Flächen und Verbindungen sitzen am selben Kartenpunkt, wenn die Karte gezoomt oder verschoben wird. Ebenenwechsel und Direktlinks bleiben bedienbar.
  - Die vier Kartenblätter, Ebenenwechsel, Direktlinks und die gemeinsame Transformation von Karte und Einträgen wurden in Chrome bei 1280 × 800 und im emulierten Hochformat bei 390 × 844 Pixeln geprüft.

## Ideen für später

- **Zeitmaschine.** Eine Session auswählen und sehen, wo sich Figuren damals befanden, welche Route die Gruppe zurückgelegt hatte und welche Beziehungen zu diesem Zeitpunkt bestanden.
- **Ermittlungswand.** Für einen offenen Handlungsfaden gezielt Figuren, Schauplätze, Belege und Vermutungen anzeigen. Eine Verbindung führt zurück zur Szene, aus der der Hinweis stammt.
- **Atlas aus Sicht einer Figur.** Orte und Gerüchte nach Wissensstand einer Figur oder Fraktion anzeigen. Dasselbe Gebiet kann je nach Perspektive andere Namen und sichtbare Wege haben.
- **Weitere Kartenmassstäbe.** Von einer Detailkarte mit Stadt- oder Waldplan in eine einzelne Szene springen. Ein Kapitel kann mehrere Schauplätze auf verschiedenen Karten haben.
- **Die Reise nacherzählen.** Ein Kapitel oder Handlungsbogen spielt Reisestationen nacheinander auf der Karte ab. Beim Lesen folgt die Karte der Reise, sobald die Gruppe den nächsten Ort erreicht.

## Technik und Umsetzungsvorschlag

### Typografie der lokalen Vorschau

Header, Atlas mit Karte und Register sowie Chronik verwenden dieselben Schriftgrössen aus `scripts/assets/chronikband/chronikband.css`. Die Grössen stehen dort als zentrale `rem`-Werte. Die Angaben in der Tabelle gelten bei einer Browserschriftgrösse von 16 px.

| Rolle | Schrift und Grösse | Verwendung |
| --- | --- | --- |
| Kompakt | DM Sans, 14 px | Kurze Zusatzangaben, Metadatenlabels, Auszüge in Suchtreffern, Kartenmarker, Filter, Massstab und Nordangabe |
| Standard | DM Sans, 16 px | Hauptnavigation, Kartenpfad, Suchfelder, Ergebnistitel, Register, Kapitelliste, Metadatenwerte, Formulare und Schaltflächen |
| Lesetext | DM Sans, 20 px | Chroniktext mit Zeilenhöhe 1,6. Bis 420 CSS-Pixel Breite nutzt der Lesetext die Standardgrösse. |
| Abschnitt | Instrument Serif, 32 px | Registertitel, Informationsspalten und Hauptabschnitte in Artikeln. Tiefere Zwischenüberschriften verwenden DM Sans in Lesetext- oder Standardgrösse und Fettdruck. |
| Artikeltitel | Instrument Serif, bis 72 px | Haupttitel in der Chronik. Auf schmalen Ansichten verkleinert sich der Titel stufenlos bis zur Abschnittsgrösse. |

Die Initiale am Anfang des Chroniktexts steht in Instrument Serif und ist dreimal so gross wie der Fliesstext.

Reichsnamen auf der Karte stehen in Instrument Serif in Lesetextgrösse und bis 620 CSS-Pixel Breite in Standardgrösse. Kartensymbole nutzen vorhandene Grössenstufen. Lauftext steht in normaler Stärke. Fettdruck kennzeichnet aktive Navigation, wichtige Aktionen, Marker und kompakte Überschriften. Beide Schriftfamilien haben Systemschriften als Rückfall. Neue Komponenten verwenden diese Rollen und übernehmen Schriftgrösse und Schriftfamilie bei Bedarf vom Elternelement.

Bei einer Fensterbreite bis 60 rem stehen Zoom und Massstab oben auf der Karte und die Ebenenfilter unten. Bei niedrigen, breiteren Fenstern steht die Filterleiste unter dem sichtbaren Kartenausschnitt, damit sie die Marker am unteren Kartenrand freilässt.

Auf Fenstern über 60 rem erhalten das Atlasregister und beide Chronik-Seitenspalten je 20 % der Fensterbreite. Bis 60 rem verwendet das Atlasregister neben der Karte bis zu 30 % der Breite und höchstens 18,125 rem. Bis 620 CSS-Pixel steht es unter der Karte. In der einspaltigen Chronik folgen die Eintragsinfos unter dem Lesetext.

Das Atlasregister übernimmt die Fläche, Innenabstände, Überschriften, Abschnittstrenner und Linkgestaltung der linken Chronikspalte. Die Trennlinie liegt jeweils auf der Seite zum Hauptinhalt. Suche und Kartenaktionen gehören zum Atlasregister.

### Technischer Ansatz

| Ansatz | Einschätzung |
| --- | --- |
| Chronikband mit SVG und JavaScript | Die lokale Vorschau verbindet Karte, Chronik und Einträge. Das Browser-JavaScript steuert Zoom und Ebenenwechsel. |
| Obsidian mit Karten-Plugin | Gut für die lokale Redaktion mit Markdown und internen Links. Fantasy Map bietet Ebenen und beschriftete Beziehungen. Simple Map unterstützt SVG. Die bestehenden SVG-Zoomregeln und die gemeinsame Spieleransicht müssten für diese Variante geprüft werden. [Obsidian-Links](https://obsidian.md/help/links) · [Fantasy Map](https://community.obsidian.md/plugins/fantasy-map) · [Simple Map](https://community.obsidian.md/plugins/simple-map) |
| Leaflet mit flachen Kartenkoordinaten | Eine Alternative, wenn später mehrere Rasterkarten und Kartenhierarchien im Vordergrund stehen. Leaflet unterstützt flache Koordinaten und SVG-Overlays. Die bestehenden SVG-Zoomregeln bleiben Teil der eigenen Logik. [Leaflet CRS.Simple](https://leafletjs.com/examples/crs-simple/) · [Leaflet SVG-Overlays](https://leafletjs.com/examples/overlays/) |

Markdown bleibt die Inhaltsquelle. Obsidian ist als Editor optional. Der lokale Generator löst Markdown-Links auf, leitet Rückverweise ab und erzeugt die Chronikband-Vorschau sowie den separaten statischen Export.

**Bestehender Testfall in der lokalen Vorschau.** Der Textlink «Tannwacht» in Session 1 öffnet den vollständigen Artikel in der Leseansicht. «Tannwacht im Atlas» zeigt Tannwacht auf der Valryndor-Karte und öffnet das Register. Der Beziehungsverweis zu Hesta Rell bleibt im Atlas. «Ganzer Artikel» öffnet die Leseansicht und der beschriftete Kapitelverweis führt zurück zu Session 1. `scripts/wiki-workflow.test.cjs` prüft den Ablauf, die Direktlinks und Browser-Zurück. Die Sichtprüfung der Todos 1 und 2 erfolgte in Brave auf dem Desktop und im emulierten Hochformat bei 390 × 844 Pixeln. Im gleichen Testlauf prüft eine temporäre Kopie von Session 4 das Anlegen von Einträgen und Links.

## Offene Entscheidungen

1. **Kartenpositionen.** Welche Orte sollen zum Start genau verortet werden? Tannwacht, Aurelion und der Fichtenwall eignen sich als erste Beispiele aus den vorhandenen Artikeln.
