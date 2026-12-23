# Delkareth – Arbeitsanweisungen

Die Spielleitung pflegt die D&D-Kampagne als Markdown unter `wiki/`. Node.js erzeugt daraus das Chronikband mit SVG-Karten und Browser-JavaScript. Die Gruppe liest das Chronikband auf GitHub Pages. Neue Abhängigkeiten und Veröffentlichungen brauchen einen eigenen Auftrag.

## Je nach Auftrag lesen

- **Wiki-Artikel oder Kartenpositionen ändern.** Lies den [Redaktionsablauf](docs/wiki-redaktion.md). Die [Wiki-Struktur](docs/wiki-struktur.md) zeigt, wo die Artikel liegen. Die [YAML-Feldregeln](README.md#yaml-metadaten-im-delkareth-wiki) stehen im README.
- **Chronikband, Kartenlogik oder Workflow ändern.** Lies [scripts/AGENTS.md](scripts/AGENTS.md). Die [Skriptübersicht](scripts/README.md) zeigt die Einstiegspunkte.
- **Lokal prüfen oder die Lesefassung exportieren.** Die Befehle stehen im [README](README.md#chronikband-lokal-öffnen). Entwürfe und erzeugte Dateien unter `.delkareth/` bleiben lokal.

## Git-Linien der Zeitachse

- Eine Git-Linie steht für einen Handlungsstrang. Nimm ein Ereignis als Etappe auf, wenn es den Strang beginnt, voranbringt oder abschliesst. Dazu zählen Entscheidungen, neue Erkenntnisse und Folgen, die den weiteren Verlauf prägen.
- Die erste Etappe legt den Ursprung fest. Gehört sie auch zu einem früher begonnenen Strang, zweigt die neue Linie am gemeinsamen Ereignis von ihm ab. Gibt es mehrere solche Stränge, zählt der zuletzt begonnene. Eigenständige Stränge und Stränge mit ausgeblendetem Ursprung zweigen von der Hauptlinie ab.
- Erfasse ein gemeinsames Ereignis einmal und ordne es allen betroffenen Strängen zu. Markiere mit `abschluesse` genau die Stränge, die an diesem Knoten enden. Die übrigen beteiligten Stränge laufen weiter. Die Feldregeln stehen im [README](README.md#spielreihenfolge-parallelität-und-abschluss).

## Kartenmarker und Verbindungen

- Pflege Marker für Gebiete, Orte, Personen und Ereignisse über `karte` im Wiki-Artikel. Verwende für Spielercharaktere den letzten belegten Kampagnenort und aktualisiere ihren Ortsbezug, wenn die Gruppe weiterzieht. Verweise bei vergangenen Auftritten ohne eigenen Standort auf das Ereignis oder den Ort.
- Pflege geografische Linien über `verbindungen` mit Ziel-ID und Routentyp. Zeichne eine Linie zwischen zwei Markern auf demselben Kartenblatt, wenn die Verbindung belegt oder von der Spielleitung festgelegt ist. Geografische Zugehörigkeit steht unter `uebergeordnet`. Die genaue Landschaft einer schematischen Karte darf die belegte Abfolge der Schauplätze ausgestalten.

## GitHub-Issues bearbeiten

Wir erfassen neue Features und Bugs als GitHub-Issues. Für neue Issues gilt der [Leitfaden zur Issue-Erstellung](ISSUE_CREATION.md).

1. Sortiere die offenen Issues nach Priorität und technischer Abhängigkeit. Ziehe Refactorings und andere vorbereitende Arbeiten vor, wenn sie die Umsetzung nachfolgender Issues vereinfachen oder erst ermöglichen.
2. Erstelle für das Issue einen Branch mit der Issue-Nummer und einer Kurzbeschreibung, zum Beispiel `codex/123-kartenfilter`.
3. Setze das Issue gemäß seiner Beschreibung um.
4. Starte in Codex vor dem Commit einen unabhängigen Review-Subagenten mit dem Aufgabennamen `bugbot`. Lass ihn den lokalen Feature-Branch gegen `main` prüfen, einschliesslich uncommitteter Änderungen. Bearbeite bestätigte Befunde vor dem Commit.
5. Committe und pushe den Branch nach dem Bugbot-Review und erstelle einen Pull Request, der auf das Issue verweist.
6. Merge den Pull Request nach dessen Review und lösche den Feature-Branch auf `origin`.
7. Wechsle auf `main`, lösche den lokalen Feature-Branch und aktualisiere `main` mit `git pull origin main`.

## Entwicklungsgrundsätze

- Schreibe Code so, dass er sich gezielt erweitern lässt. Orientiere dich an etablierten Entwicklungsgrundsätzen wie SOLID. Lesbarkeit und Wartbarkeit haben Vorrang.
- Erweitere oder passe vorhandenen Code bevorzugt an. Führe neue Klassen oder Funktionen ein, wenn sie eine eigene Verantwortung übernehmen oder den Code verständlicher machen.
- Pflege Konfiguration bevorzugt in Markdown-Dateien, etwa im vorhandenen YAML-Frontmatter, und lies die Werte im Code ein.
- Prüfe vor jedem Pull Request, ob die Änderungen toten Code hinterlassen oder Ineffizienzen im betroffenen Code vorliegen.
- Aktualisiere die betroffenen `README.md`- und `AGENTS.md`-Dateien, wenn die Änderung dort dokumentierte Informationen betrifft.
