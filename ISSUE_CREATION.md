# GitHub-Issues erstellen

## Checkliste

- [ ] Suche in den offenen und geschlossenen GitHub-Issues nach Stichwörtern, betroffenen Ansichten und Fehlermeldungen. Ergänze ein passendes Issue, wenn es dieselbe Aufgabe abdeckt. Verlinke verwandte Issues und nenne bei Abhängigkeiten, welches Issue zuerst erledigt werden muss.
- [ ] Gib dem Issue einen kurzen Titel, der die Änderung oder das beobachtete Problem benennt. Beschreibe im Kontext die betroffene Ansicht und den Anlass. Halte das gewünschte Ergebnis unter «Ziel» und die betroffenen Bereiche unter «Umfang» fest. Formuliere Akzeptanzkriterien als überprüfbare Checkliste.
- [ ] Ergänze bei Fehlern das Ist- und Soll-Verhalten sowie die kürzeste bekannte Folge von Reproduktionsschritten. Nenne Gerät, Browser oder Fensterbreite, wenn sie für den Fehler relevant sind.
- [ ] Ergänze einen Screenshot, wenn er einen sichtbaren Zustand verständlicher macht. Hänge die benötigte Vorlage oder Beispieldatei an, wenn die Umsetzung oder Reproduktion davon abhängt. Verlinke bekannte betroffene Dateien und Pull Requests, wenn sie beim Auffinden der Ursache helfen oder eine Abhängigkeit erklären.
- [ ] Verwende vorhandene Labels und Prioritäten, wenn die Anfrage oder die Projektkonventionen sie begründen.
- [ ] Frage nach, wenn fehlende Angaben das Ziel, den Umfang oder die Abnahme wesentlich verändern würden oder eine benötigte Vorlage fehlt. Wenn eine leicht korrigierbare Entscheidung die Umsetzung zulässt, halte sie im Issue ausdrücklich unter «Annahme» fest.

Für die anschliessende Umsetzung gilt der [Ablauf zur Bearbeitung von GitHub-Issues](AGENTS.md#github-issues-bearbeiten).

## Kopierbares Feature-Beispiel

Titel **Atlasauswahl als Direktlink kopieren**

```markdown
## Kontext
Die Gruppe möchte einen ausgewählten Atlasartikel direkt mit anderen teilen.

## Ziel
Wer den kopierten Link öffnet, landet auf der passenden Kartenebene beim ausgewählten Artikel.

## Umfang
Im Atlasregister für ausgewählte Artikel eine Aktion «Link kopieren» ergänzen.

## Akzeptanzkriterien
- [ ] «Link kopieren» übernimmt den Direktlink zum ausgewählten Artikel in die Zwischenablage.
- [ ] Nach dem Kopieren erscheint eine sichtbare Bestätigung.
- [ ] Der Link öffnet in einem neuen Tab die richtige Kartenebene und den gewählten Artikel.
```

## Kopierbares Fehlerbeispiel

Titel **Der Atlas verliert beim Zurückblättern die Artikelauswahl**

```markdown
## Kontext
In der lokalen Vorschau tritt der Fehler beim Wechsel zwischen Atlas und Chronik auf.

## Ziel
Beim Zurückblättern ist der zuvor ausgewählte Atlasartikel wieder geöffnet.

## Umfang
Die Wiederherstellung der Atlasauswahl beim Zurückblättern im Browser korrigieren.

## Reproduktionsschritte
1. In der lokalen Vorschau den Atlas öffnen und den Marker «Valryndor» auswählen.
2. Über die Hauptnavigation zur Chronik wechseln.
3. Im Browser auf «Zurück» klicken.

## Ist-Verhalten
Der Atlas erscheint mit der Weltübersicht.

## Soll-Verhalten
Der Marker «Valryndor» ist ausgewählt und sein Artikel ist im Register geöffnet.

## Akzeptanzkriterien
- [ ] Nach den Reproduktionsschritten ist «Valryndor» auf derselben Kartenebene ausgewählt und im Register geöffnet.
```
