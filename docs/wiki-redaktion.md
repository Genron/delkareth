# Wiki und Chronik redigieren

- Lies den Auftrag und die betroffenen Wiki-Artikel. Schreibe erzählende Texte im Präteritum und erhalte den Wortlaut wörtlicher Rede.
- Jede Wiki-Datei hat YAML-Frontmatter mit `id` und `typ` sowie eine Hauptüberschrift als Anzeigenamen. Verwende bei Korrekturen die bestehende ID. Leite neue IDs aus dem Namen ab, sofern die Spielleitung keine vorgibt. Feldregeln und Beispiele stehen im [README](../README.md#yaml-metadaten-im-delkareth-wiki).
- Lege die Hauptartikel unter `wiki/Kampagne/Session/session-N.md` mit `typ: session` und eindeutiger `sessionnummer` an. Sie bilden die Kapitel der Chronik. Erfasse das reale `spieldatum` als `YYYY-MM-DD`, sobald es bekannt ist. Unbekannte Zeitangaben bleiben offen.
- Gib in Sessionkapiteln nur Ereignissen eine Zwischenüberschrift und setze sie einheitlich mit `##`. Erfasse die Ereignisse unter `momente` im Frontmatter. Verweise mit `szene` auf die Überschrift im selben Kapitel. Ihre Schreibweise bestimmt den sichtbaren Titel und das Sprungziel in der Zeitachse.
- Gliedere sessionbezogene Ergänzungen in Wiki-Artikeln nach der [Regel für Sessiontitel im README](../README.md#wiki-einträge-nach-sessions-gliedern).
- Lege den Strang als Markdown-Artikel mit `typ: handlungsstrang` an. Die Etappenlinks im Artikel und die optionalen `straenge` am Ereignis bestimmen seine Spur. Für ein gemeinsames Ereignis ordne demselben Eintrag unter `ereignisse` mehrere Stränge zu. Mit `abschluesse` markierst du, welche davon bei diesem Ereignis enden. [Feldregeln und Beispiel](../README.md#spielreihenfolge-parallelität-und-abschluss)
- Lege Recaps unter `wiki/Kampagne/Session/Recap/` mit `typ: recap` an. Verwende für neue Recaps eine eigene ID wie `recap-5` und setze `hauptartikel` auf die ID des passenden Session-Artikels. Trage im Frontmatter des Session-Artikels unter `recap` die ID des Recaps ein.
- Suche bei erwähnten Orten, Gebieten und Personen nach vorhandenen Zielen anhand von IDs, Namen und bestätigten Aliasen. Verlinke pro Artikel nur die erste Erwähnung desselben Ziels als relativen Markdown-Link. Kläre neue Artikel, unbestätigte Aliasse und mehrdeutige Ziele mit der Spielleitung anhand der Fundstelle und ihres Kontexts.
- Markdown-Links liefern Erwähnungen und Rückverweise. Erfasse fachliche Beziehungen mit Bezeichnung und, falls vorhanden, einem Quellenkapitel. Pflege die geografische Hierarchie über `uebergeordnet` im untergeordneten Artikel. Kartenmarker und geografische Verbindungen stammen aus den Wiki-Metadaten. Ein Ort kann bis zur Verortung einem bekannten Gebiet zugeordnet bleiben.

## Markdown im Chronikband

| Format | Schreibweise |
| --- | --- |
| Zitat oder Stimmen | Eine Zeile mit `> …` pro Stimme. Aufeinanderfolgende Zeilen bilden einen Zitatblock. |
| Dialog | `> **Name:** Gesprochener Text` hebt den Sprecher hervor. |
| Überschrift | `## Szene` bis `###### Detail`. Die erste `#`-Überschrift liefert den Artikeltitel. |
| Liste und Aufgaben | `- Eintrag`, `1. Schritt`, `- [ ] Offen` und `- [x] Erledigt`. Rücke Unterpunkte ein. |
| Tabelle | Trenne Spalten mit senkrechten Strichen und setze unter die Kopfzeile eine Zeile mit Bindestrichen je Spalte. Doppelpunkte am Anfang oder Ende dieser Trennfelder legen die Ausrichtung fest. |
| Hinweiskasten | Beginne mit `> [!NOTE]` und schreibe den Inhalt auf den folgenden Zeilen mit `>`. Weitere Typen sind `TIP`, `IMPORTANT`, `WARNING` und `CAUTION`. |
| Szenentrenner | Setze `---` auf eine eigene Zeile im Artikeltext. |

Absätze können Fett- und Kursivschrift, Durchstreichungen, Links, Bilder und Inline-Code enthalten. Für mehrzeilige Codeblöcke verwende drei Backticks oder Tilden auf eigenen Zeilen.

Für einen ausdrücklichen Wechsel zur Welt- oder Regionalkarte verwende einen Markdown-Link mit dem Atlasziel `#atlas/delkareth` oder `#atlas/valryndor`. Gewöhnliche Links auf Wiki-Artikel behalten die aktuelle Ansicht bei.

## Zeitachse erzeugen

Vorschau und Export erzeugen die Zeitachse bei jedem Lauf aus denselben Markdown-Dateien. Pflegbar sind die Sessionnummern, Ereignisreihenfolge und Parallelität, Überschriften, Kurztexte, Quellenartikel, Strangzugehörigkeiten und Abschlüsse. Zusammenfassungen stehen entweder unter `zusammenfassung` im Moment oder im ersten Absatz des verknüpften Ereignisartikels. Für die Zeitachse gibt es keinen eigenen Artikel zu pflegen.

Wenn du eine Szenenüberschrift änderst, aktualisiere `szene` und vorhandene Direktlinks auf ihren neuen Anker. `check` meldet ungültige Szenenverweise. Entfernte Zwischenüberschriften können mit `<!-- anker: bisheriger-anker -->` als Sprungziel für vorhandene Lesezeichen erhalten bleiben. [Befehle für die lokale Vorschau](../README.md#chronikband-lokal-öffnen)

## Änderungen planen und übernehmen

1. Lege vollständige Markdown-Entwürfe in `.delkareth/eingang/` ab. Richte ihre relativen Links am späteren Pfad unter `wiki/` aus.
2. Führe `plan` mit einem `--draft DATEI` je Entwurf aus. Mit `--link PFAD` kannst du vorhandene Wiki-Dateien in die Linkprüfung aufnehmen. Gib diesen Pfad relativ zu `wiki/` an. Zeige der Spielleitung die Vorschläge mit Kontext. `preview` mit denselben Eingaben erzeugt bei Bedarf vorab eine HTML-Vorschau.
3. Übernimm bestätigte Vorschläge mit `apply`, denselben Eingaben und einem `--accept BESTÄTIGUNGS-ID` je Vorschlag. Verwende `--accept-all` nur nach ausdrücklicher Sammelbestätigung. Lass mehrdeutige Stellen bis zur Klärung offen. Trage das bestätigte Ziel als relativen Link ein oder ergänze den bestätigten Alias und führe `plan` erneut aus.
4. Führe nach dem Anwenden `check` und `preview` aus und gib der Spielleitung die lokale HTML-Datei. `.delkareth/` bleibt lokal.

Für neue Kartenpositionen im Atlasregister «Kartenposition wählen» öffnen, auf die Karte klicken oder x und y eingeben und den angezeigten `node scripts/wiki-workflow.cjs position …`-Befehl im Projektordner ausführen. Anschliessend `check` und `preview` ausführen und die Vorschau neu laden.
