# Chronikband – Arbeitsanweisungen

Die Aufgaben der Skripte und der Aufbau der Vorschau stehen in der [Skriptübersicht](README.md).

## Änderungen prüfen

- Führe im Projektordner `node scripts/wiki-workflow.cjs check`, `node --test scripts/wiki-workflow.test.cjs` und `node scripts/wiki-workflow.cjs preview` aus.
- Prüfe den betroffenen Ablauf in `.delkareth/preview.html` im Browser. Prüfe Änderungen an Kartenbedienung und Layout auch auf schmalen Ansichten.
- Die [offene Smartphone-Abnahme](README.md#offene-abnahme) enthält den durchgängigen Prüffall.

## Verhalten bei Änderungen am Chronikband

- **Navigation.** Gewöhnliche Entitätslinks, Suchtreffer und Beziehungsverweise bleiben in der aktuellen Ansicht. «Atlas», «Chronik», «Ganzer Artikel», «‹Name› im Atlas» und gekennzeichnete Kapitelverweise erlauben einen ausdrücklichen Ansichtswechsel. Direktlinks öffnen ihr Ziel und Browser-Zurück bleibt bedienbar. Die Kopfzeile stellt die zuletzt besuchte Chronikseite beziehungsweise Kartenebene samt Auswahl, Register, Filtern und Ausschnitt wieder her. Beim ersten Einstieg öffnen Weltkarte und Session 1.
- **Atlas.** Der Kartenpfad führt von Delkareth über Valryndor nach Tannwacht oder Fichtenwall. Beim ersten Einstieg ohne Direktlink ist der Weltkartenmarker mit den meisten unterschiedlichen Beziehungen ausgewählt und sein Artikel geöffnet. Bei Gleichstand entscheidet die Artikel-ID. Beim Ebenenwechsel wird der Ortsartikel der neuen Ebene im Register geöffnet, sofern vorhanden. Ein ausdrücklich gewählter Eintrag hat Vorrang. Ein Klick auf freie Kartenfläche wählt den Ortsartikel der aktuellen Ebene und behält den Kartenausschnitt und den offenen oder geschlossenen Zustand des Registers bei. Die Registersuche findet auch Einträge ohne sichtbaren Marker. Die Filter für Orte, Personen, Ereignisse und geografische Verbindungen bleiben beim Ebenenwechsel erhalten. Eine Linie setzt zwei sichtbare Marker auf demselben Blatt voraus.
- **Kartenbedienung.** Ziehen und freies Zoomen bewegen SVG, Marker, Flächen und Linien gemeinsam. `+` öffnet die Detailkarte zur Auswahl, `−` die übergeordnete Karte. Freies Hineinzoomen öffnet ab 2,5-facher Vergrösserung eine Detailkarte bei einem Fokuspunkt nahe der Kartenmitte. Über das untere Zoomlimit hinaus führt die Geste zur übergeordneten Karte und zentriert den verlassenen Ort. Pro Geste ist höchstens ein Ebenenwechsel möglich.
- **Register.** «Register» in der Kopfzeile öffnet und schliesst das Atlasregister. Wenn eine Detailkarte verfügbar ist, steht «Hineinzoomen» direkt unter dem Eintragstitel. Längere Auszüge enden nach drei Zeilen mit Auslassungspunkten. Wenn ein Link im Auszug den Fokus erhält, wird der Auszug vollständig angezeigt.
- **Chronik und mobile Ansicht.** Jedes Kapitel hat eine eigene Adresse, ein Inhaltsverzeichnis und Vor- und Zurückblättern. Die Chroniksuche durchsucht Titel und Lesetext der Kapitel. Auf breiten Fenstern stehen Eintragsinfos, Lesetext und Kapitelliste nebeneinander. Auf schmalen Fenstern steht das aufklappbare Inhaltsverzeichnis über dem Kapitel, die Eintragsinfos folgen darunter. Das Atlasregister liegt auf schmalen Fenstern unter der Karte. Ein Tipp auf einen Marker öffnet den Eintrag und scrollt zu ihm. Marker und wichtige Bedienelemente haben etwa 44 Pixel grosse Touch-Ziele. Die Kopfzeile bleibt sichtbar und die Navigation ist per Tastatur bedienbar.
- **Handlungsstränge.** Die Suche umfasst Stränge und alle Ereignisse und Szenen des Graphen. Der Sessionbereich begrenzt den Graphen. Suchtreffer übernehmen das Linkziel des Strangs, Ereignisses oder der Szene.
