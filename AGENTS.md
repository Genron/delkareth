# Delkareth – Arbeitsanweisungen

Die Spielleitung pflegt die D&D-Kampagne als Markdown unter `wiki/`. Node.js erzeugt daraus das Chronikband mit SVG-Karten und Browser-JavaScript. Die Gruppe liest das Chronikband auf GitHub Pages. Neue Abhängigkeiten und Veröffentlichungen brauchen einen eigenen Auftrag.

## Wiki und Chronik redigieren

- Lies den Auftrag und die betroffenen Wiki-Artikel. Schreibe erzählende Texte im Präteritum und erhalte den Wortlaut wörtlicher Rede.
- Jede Wiki-Datei hat YAML-Frontmatter mit `id` und `typ` sowie eine Hauptüberschrift als Anzeigenamen. Verwende bei Korrekturen die bestehende ID. Leite neue IDs aus dem Namen ab, sofern die Spielleitung keine vorgibt. Feldregeln und Beispiele stehen im [README](README.md#yaml-metadaten-im-delkareth-wiki).
- Lege Kapitel unter `wiki/Kampagne/Recap/session-N.md` mit `typ: session` und eindeutiger `sessionnummer` an. Erfasse das reale `spieldatum` als `YYYY-MM-DD`, sobald es bekannt ist. Unbekannte Zeitangaben bleiben offen.
- Suche bei erwähnten Orten, Gebieten und Personen nach vorhandenen Zielen anhand von IDs, Namen und bestätigten Aliasen. Verlinke pro Artikel nur die erste Erwähnung desselben Ziels als relativen Markdown-Link. Kläre neue Artikel, unbestätigte Aliasse und mehrdeutige Ziele mit der Spielleitung anhand der Fundstelle und ihres Kontexts.
- Markdown-Links liefern Erwähnungen und Rückverweise. Erfasse fachliche Beziehungen mit Bezeichnung und, falls vorhanden, einem Quellenkapitel. Pflege die geografische Hierarchie über `uebergeordnet` im untergeordneten Artikel. Kartenmarker und geografische Verbindungen stammen aus den Wiki-Metadaten. Ein Ort kann bis zur Verortung einem bekannten Gebiet zugeordnet bleiben.

### Änderungen planen und übernehmen

1. Lege vollständige Markdown-Entwürfe in `.delkareth/eingang/` ab. Richte ihre relativen Links am späteren Pfad unter `wiki/` aus.
2. Führe `plan` mit einem `--draft DATEI` je Entwurf aus. Mit `--link PFAD` kannst du vorhandene Wiki-Dateien in die Linkprüfung aufnehmen. Gib diesen Pfad relativ zu `wiki/` an. Zeige der Spielleitung die Vorschläge mit Kontext. `preview` mit denselben Eingaben erzeugt bei Bedarf vorab eine HTML-Vorschau.
3. Übernimm bestätigte Vorschläge mit `apply`, denselben Eingaben und einem `--accept BESTÄTIGUNGS-ID` je Vorschlag. Verwende `--accept-all` nur nach ausdrücklicher Sammelbestätigung. Lass mehrdeutige Stellen bis zur Klärung offen. Trage das bestätigte Ziel als relativen Link ein oder ergänze den bestätigten Alias und führe `plan` erneut aus.
4. Führe nach dem Anwenden `check` und `preview` aus und gib der Spielleitung die lokale HTML-Datei. `.delkareth/` bleibt lokal.

Für neue Kartenpositionen im Atlasregister «Kartenposition wählen» öffnen, auf die Karte klicken oder x und y eingeben und den angezeigten `node scripts/wiki-workflow.cjs position …`-Befehl im Projektordner ausführen. Anschliessend `check` und `preview` ausführen und die Vorschau neu laden.

## Vorschau und Veröffentlichung

Die [Befehle für Installation, Wiki-Prüfung, Tests, Vorschau und Export](README.md#chronikband-lokal-öffnen) stehen im README. Nach Änderungen am Chronikband `check`, `node --test scripts/wiki-workflow.test.cjs` und `preview` ausführen. Den betroffenen Ablauf in `.delkareth/preview.html` im Browser prüfen. Änderungen an Kartenbedienung und Layout auch auf schmalen Ansichten prüfen.

- Der Export umfasst alle Artikel unter `wiki/`. Entwürfe in `.delkareth/eingang/` bleiben lokal und lassen sich mit `preview --draft DATEI` ansehen.
- Die öffentliche Fassung lässt sich im lokalen Export `.delkareth/pages/index.html` prüfen. Der Workflow «Publish Delkareth» veröffentlicht den Export bei einem Push auf `master`.

### Einstiegspunkte im Code

| Datei | Aufgabe |
| --- | --- |
| [wiki-workflow.cjs](scripts/wiki-workflow.cjs) | Wiki prüfen, Änderungen planen und anwenden, Kartenpositionen schreiben, Vorschau und Export erzeugen |
| [wiki-preview.cjs](scripts/wiki-preview.cjs) | HTML und Navigationsdaten erzeugen |
| [wiki-preview-client.js](scripts/wiki-preview-client.js) | Ansichten, Navigation, Suche, Register und Kartenbedienung steuern |
| [wiki-atlas.cjs](scripts/wiki-atlas.cjs) | Kartenblätter, Ausschnitte, Marker und geografische Verbindungen erzeugen |
| [chronikband.css](scripts/assets/chronikband/chronikband.css) | Layout, responsives Verhalten und Typografie |
| [wiki-workflow.test.cjs](scripts/wiki-workflow.test.cjs) | Redaktionellen Ablauf, Export und Navigation prüfen |

## Verhalten bei Änderungen am Chronikband

- **Navigation.** Gewöhnliche Entitätslinks, Suchtreffer und Beziehungsverweise bleiben in der aktuellen Ansicht. «Atlas», «Chronik», «Ganzer Artikel», «‹Name› im Atlas» und gekennzeichnete Kapitelverweise erlauben einen ausdrücklichen Ansichtswechsel. Direktlinks öffnen ihr Ziel und Browser-Zurück bleibt bedienbar. Die Kopfzeile stellt die zuletzt besuchte Chronikseite beziehungsweise Kartenebene samt Auswahl, Register, Filtern und Ausschnitt wieder her. Beim ersten Einstieg öffnen Weltkarte und Session 1.
- **Atlas.** Der Kartenpfad führt von Delkareth über Valryndor nach Tannwacht oder Fichtenwall. Beim Ebenenwechsel wird der Ortsartikel der neuen Ebene im Register geöffnet, sofern vorhanden. Ein ausdrücklich gewählter Eintrag hat Vorrang. Eine leere Karte erlaubt das Abwählen. Die Registersuche findet auch Einträge ohne sichtbaren Marker. Die Filter für Orte, Personen, Ereignisse und geografische Verbindungen bleiben beim Ebenenwechsel erhalten. Eine Linie setzt zwei sichtbare Marker auf demselben Blatt voraus.
- **Kartenbedienung.** Ziehen und freies Zoomen bewegen SVG, Marker, Flächen und Linien gemeinsam. `+` öffnet die Detailkarte zur Auswahl, `−` die übergeordnete Karte. Freies Hineinzoomen öffnet ab 2,5-facher Vergrösserung eine Detailkarte bei einem Fokuspunkt nahe der Kartenmitte. Über das untere Zoomlimit hinaus führt die Geste zur übergeordneten Karte und zentriert den verlassenen Ort. Pro Geste ist höchstens ein Ebenenwechsel möglich.
- **Chronik und mobile Ansicht.** Jedes Kapitel hat eine eigene Adresse, ein Inhaltsverzeichnis und Vor- und Zurückblättern. Die Chroniksuche durchsucht Titel und Lesetext der Kapitel. Auf breiten Fenstern stehen Eintragsinfos, Lesetext und Kapitelliste nebeneinander. Auf schmalen Fenstern steht das aufklappbare Inhaltsverzeichnis über dem Kapitel, die Eintragsinfos folgen darunter. Das Atlasregister liegt auf schmalen Fenstern unter der Karte. Ein Tipp auf einen Marker öffnet den Eintrag und scrollt zu ihm. Marker und wichtige Bedienelemente haben etwa 44 Pixel grosse Touch-Ziele. Die Kopfzeile bleibt sichtbar und die Navigation ist per Tastatur bedienbar.

## Offene Abnahme

- [ ] **Auf einem echten Smartphone prüfen.** App-Höhe, Scrollen, Touch-Zoom, Markerabstände, Register unter der Karte, Chroniksuche und Inhaltsverzeichnis prüfen. Den Weg Session 1 → Tannwacht → «Tannwacht im Atlas» → Hesta Rell → zurück zu Session 1 durchspielen.
