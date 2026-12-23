# Delkareth – Chronikband

Das Chronikband verbindet den Atlas von Delkareth mit der Zeitachse und den Session-Kapiteln der Kampagne. Die Artikel unter `wiki/` sind die gemeinsame Quelle für die lokale Vorschau und die öffentliche Lesefassung.

- [Wiki-Struktur](docs/wiki-struktur.md) und [Redaktionsablauf](docs/wiki-redaktion.md) für die Kampagnenpflege
- [Skriptübersicht](scripts/README.md) für die technische Arbeit am Chronikband

## Wiki-Einträge nach Sessions gliedern

Allgemeine Beschreibungen stehen am Anfang des Artikels. Was in einer Session geschah, steht in einem eigenen Abschnitt. Verwende pro Session eine `##`-Unterüberschrift mit dem genauen Titel des Hauptartikels. Verlinke den Titel mit einem relativen Markdown-Link auf das Sessionkapitel. Ergänze weitere Abschnitte in Spielreihenfolge und sammle mehrere Ereignisse derselben Session unter derselben Überschrift. Im Text kannst du bei Bedarf direkt auf eine Szene verlinken.

Im Artikel über Elia Bommel steht zum Beispiel `## [Schatten der Vergangenheit](../../Kampagne/Session/session-1.md)`. In den Sessionkapiteln selbst bezeichnen `##`-Überschriften weiterhin die einzelnen Szenen.

## Chronikband lokal öffnen

Im Projektordner mit Node.js 26 und npm ausführen. Der GitHub-Pages-Workflow verwendet ebenfalls Node.js 26.

```powershell
npm ci
node scripts/wiki-workflow.cjs check
node --test scripts/wiki-workflow.test.cjs
node scripts/wiki-workflow.cjs preview
```

`check` prüft unter anderem YAML-Pflichtfelder, IDs, Sessionnummern, Kartenmetadaten und interne Markdown-Links. `preview` erzeugt `.delkareth/preview.html` aus dem Wiki und den Karten unter `scripts/assets/chronikband/`. Mit `--draft DATEI` lassen sich lokale Entwürfe in die Vorschau aufnehmen. Die HTML-Datei direkt im Browser öffnen. Bei verfügbarer Verbindung lädt der Browser die Schriften über Google Fonts. Offline verwendet er Ersatzschriften.

Die [Atlas-Abnahme im Browser](scripts/README.md#atlas-abnahme-im-browser) erzeugt die Vorschau und prüft Weltkarte und Valryndor bei 1280 und 390 CSS-Pixeln. Die [Kartenwerkzeuge](scripts/README.md#delkareth-karte-vektorisieren) erzeugen aus der lokalen PNG-Vorlage eine SVG.

Im Atlas öffnet und schliesst «Register» oben rechts auf der Karte das Atlasregister. Auf schmalen Fenstern steht dort das Registersymbol. Der Kompass steht oben links. Beim Herauszoomen auf die übergeordnete Karte wählt der Atlas dort den Ort der verlassenen Kartenebene aus. So führt Herauszoomen von Steintor auf der Waldkarte zu Fichtenwall auf der Regionalkarte und danach zu Valryndor auf der Weltkarte.

Marker mit Detailkarte haben eine dunkelblaue Fläche und einen hellen Rand. Die übrigen Marker haben eine helle Fläche und einen dunkelblauen Rand. Ein goldener Ring markiert die Auswahl. Ein Klick auf den Marker öffnet den Eintrag im Register. «Hineinzoomen» im Register oder `+` auf der Karte öffnet die Detailkarte zur Auswahl.

Marker sind so gross wie die Zoomknöpfe. Beim freien Zoomen behalten Marker und Beschriftungen ihre Grösse. Der Meilenmassstab rechts der Zoomknöpfe passt sich auf der Weltkarte und der Valryndor-Karte dem Ausschnitt an. Schematische Detailkarten zeigen «Ohne Massstab».

«Chronik» öffnet beim ersten Besuch die Zeitachse. Dort führen Ereignisknoten und Titel zur passenden Szene im vollständigen Sessionkapitel. Das Menü «Quests» blendet einzelne Spuren oder alle abgeschlossenen Quests aus.

## Öffentliche Lesefassung lokal prüfen

```powershell
node scripts/wiki-workflow.cjs export
```

`export` prüft die Wiki-Daten und erzeugt lokal `.delkareth/pages/index.html` aus allen Artikeln unter `wiki/`. Entwürfe in `.delkareth/eingang/` bleiben lokal. Vorschau und Export betten vorhandene JPEG-, PNG- und WebP-Dateien unter `wiki/` ein. Bildpfade beziehen sich auf den jeweiligen Artikel. Externe HTTP(S)-Bilder erscheinen im Artikeltext als Links. Die Karten-SVGs kommen aus dem Generator.

**GitHub Pages.** Der Workflow «Publish Delkareth» prüft Wiki und Tests und veröffentlicht den statischen Export nach einem Push auf `main`. Er lässt sich auch manuell für `main` starten.

## YAML-Metadaten im Delkareth-Wiki

Der YAML-Block steht am Anfang einer Markdown-Datei unter `wiki/`, zwischen zwei Zeilen mit `---`. Links vom Doppelpunkt steht der Feldname, rechts der Wert. Eingerückte Felder gehören zum darüberstehenden Block. Listen lassen sich kurz als `[tannwacht, aurelion]` oder mit einem Bindestrich pro Eintrag schreiben. Die erste Hauptüberschrift mit `#` unter dem Block liefert den Anzeigenamen.

### Beispiel Aurelion

```yaml
---
id: aurelion
typ: ort
uebergeordnet: valryndor
karte:
  id: valryndor
  x: 46.72
  y: 49.24
  sichtbar_auf: [land]
---
```

`id: aurelion` identifiziert den Artikel. `uebergeordnet: valryndor` ordnet Aurelion dem Königreich zu. `karte.id: valryndor` wählt das Kartenblatt für den Marker. In diesem Beispiel heissen Königreich und Kartenblatt beide `valryndor`. [Artikel Aurelion](wiki/Geographie/St%C3%A4dte%20%26%20D%C3%B6rfer/aurelion.md)

### Eintrag und Chronik

Jede Markdown-Datei unter `wiki/` enthält `id` und `typ` im YAML-Frontmatter und eine Hauptüberschrift. Alle Einträge nutzen dieselbe Artikelvorlage.

| Feld | Bedeutung |
| --- | --- |
| `id` | Eindeutige, dauerhafte Kennung in Kleinbuchstaben und Ziffern, bei Bedarf mit Bindestrichen. Andere Einträge können darauf verweisen. Bei Änderungen an Titel oder Dateiname bleibt die ID gleich. |
| `typ` | Art des Eintrags. Gültig sind `gebiet`, `ort`, `person`, `organisation`, `kreatur`, `gegenstand`, `ereignis`, `handlungsstrang`, `session`, `recap`, `uebersicht`, `karte` und `artikel`. |
| `untertyp` | Optionale genauere Einordnung, etwa `dorf`, `wald` oder `npc`. |
| `aliase` | Optionale Liste bestätigter Namensvarianten für die Atlasregister-Suche und Linkvorschläge, etwa `[Aurin]`. |
| `uebergeordnet` | Eintrags-ID des übergeordneten Ortes oder Gebiets. |
| `ortsbezuege` | Liste von Orts- oder Gebiets-IDs, die zu einem Eintrag gehören, etwa Aufenthaltsorte einer Person. |
| `schauplaetze` | Liste der IDs der Orte oder Gebiete eines Ereignisses oder Kapitels. Der erste Schauplatz mit Atlasziel bestimmt den Atlaslink des Kapitels. |
| `betroffene_laender` | Liste von Gebiets-IDs, etwa der von einem Krieg betroffenen Länder. |
| `nahe` | Liste von Orts- oder Gebiets-IDs zur ungefähren geografischen Einordnung. |
| `sessionnummer` | Positive, ganzzahlige und eindeutige Pflichtangabe für `typ: session`. Sie bestimmt die Reihenfolge der Kapitel. |
| `spieldatum` | Optionales reales Datum der Session im Format `YYYY-MM-DD`. |
| `erstellt_am` | Optionales Erstelldatum eines Handlungsstrangs im Format `YYYY-MM-DD`. Die Chronik sortiert datierte Stränge vom ältesten zum neuesten. Bei gleichem Datum und bei undatierten Strängen entscheidet der Titel. Undatierte Stränge stehen am Ende. |
| `recap` | Optionale ID eines Artikels vom Typ `recap`. Bei `typ: session` erscheint der Link «Recap lesen» in den Eintragsinfos. |
| `hauptartikel` | Optionale ID des zugehörigen Hauptartikels. Ein `recap` verweist damit auf den Artikel vom Typ `session`. |
| `quellen` | Optionale Liste aus `ziel` (Eintrags-ID) und `text` (Anzeigetext). Ohne `text` erscheint der Titel des Ziels. Ein Eintrag mit nur `text` erscheint als Quellenangabe ohne Link. |
| `portraet` | Optionaler relativer Pfad zu einem vorhandenen JPEG-, PNG- oder WebP-Bild unter `wiki/`. Das Porträt erscheint in der Infospalte. |
| `tags` | Optionale Liste mit Stichwörtern als Text. Die Vorschau zeigt sie in der Infospalte. |

Der Workflow prüft die Referenzen in `ortsbezuege`, `betroffene_laender` und `nahe`. Diese Felder dienen der Datenpflege. Markerpositionen stammen aus `karte`, und `schauplaetze` erscheinen in den Eintragsinfos der Leseansicht. Zeitangaben zur Spielwelt können im Artikeltext stehen. Wie du Änderungen und Linkvorschläge mit `plan` und `apply` bearbeitest, steht im [Redaktionsablauf](docs/wiki-redaktion.md#änderungen-planen-und-übernehmen).

### Handlungsstränge

Die Suche in der Kopfzeile der Zeitachse findet Stränge, Ereignisse und Szenen anhand ihrer Namen, auch wenn ihre Spur ausgeblendet ist. Ein Strangtreffer öffnet seine Spur in der Zeitachse. Ein Ereignistreffer führt zur Szene oder zum Anfang der Session, wenn kein Szenenanker vorhanden ist.

Ein Artikel mit `typ: handlungsstrang` führt unter `## Lesespur durch die Chronik` oder `## Etappen` eine nummerierte Liste. Jede Zeile beginnt mit einem relativen Markdown-Link zu einem Ereignis oder zu einer Szene. Eine Szene lässt sich über ihre Überschrift verlinken, etwa mit `../Session/session-4.md#bürgermeisterwahl-in-tannwacht`. Das Chronikband springt zur Szene und ergänzt dort automatisch den Rücklink zum Strang. Ein Ereignis kann zu mehreren Strängen gehören. Die Reihenfolge der Ereignisse bestimmt die Navigation zwischen ihren Artikeln. [Beispiel «Verderbnis im Fichtenwall»](wiki/Kampagne/Ereignisse/verderbnis-fichtenwall.md)

Rechts in der Chronik erscheinen die Stränge der geöffneten Session. Dazu zählen die Stränge ihrer `momente`, Stränge mit einem Link auf eine Szene des Kapitels und Stränge, die das Kapitel oder seinen Recap in `quellen` nennen. Die Quellenangabe kann auch bei einem Ereignis des Strangs stehen.

#### Spielreihenfolge, Parallelität und Abschluss

Die Zeitachse liest die Liste `momente` im Frontmatter der Sessions. Die Reihenfolge der Liste entspricht der Spielreihenfolge. Mehrere Einträge unter `ereignisse` im selben Moment liefen parallel. Ein `artikel` verweist per ID auf einen Ereignisartikel. Bei einer verknüpften `szene` erscheint die Szenenüberschrift als Titel in der Zeitachse. `titel` liefert den Anzeigetitel ohne Szenenlink und bleibt mit Szenenlink als Suchbegriff verfügbar. `zusammenfassung` liefert einen optionalen Kurztext. Ohne dieses Feld erscheint der erste Absatz des verknüpften Ereignisartikels, falls vorhanden.

Wenn ein Ereignisartikel genau einer Szene zugeordnet ist, führen seine bisherigen Chroniklinks direkt dorthin. Bei mehreren Szenenzielen oder ohne Szenenziel bleibt der Artikel über seinen Direktlink lesbar.

Die Zugehörigkeit folgt aus den Ereignis- und Szenenlinks der Handlungsstränge. Mit `straenge` lassen sich weitere IDs ergänzen oder freie Beobachtungen zuordnen. `abschluesse` nennt die zugehörigen Stränge, die an diesem Ereignis enden. Ein gemeinsames Ereignis erscheint als ein Knoten.

Ein neuer Strang zweigt an seiner ersten Etappe von einem bestehenden Strang ab, wenn das Ereignis zu beiden gehört. Gehört es zu mehreren bestehenden Strängen, bestimmt der zuletzt begonnene den Ursprung. Eigenständige Stränge und Stränge mit ausgeblendetem Ursprung zweigen von der Hauptlinie ab.

```yaml
momente:
  - ereignisse:
      - artikel: befreiung-der-aeltesten
        szene: die-befreiung-der-ältesten
        abschluesse: [verderbnis-fichtenwall]
  - ereignisse:
      - artikel: buergermeisterwahl-tannwacht
        szene: bürgermeisterwahl-in-tannwacht
```

### Kartenposition und Sichtbarkeit

Der optionale Block `karte` legt eine Markerposition für einen Eintrag vom Typ `gebiet`, `ort`, `person` oder `ereignis` fest.

| Feld | Bedeutung |
| --- | --- |
| `karte.id` | Kartenblatt. `delkareth` ist die Weltkarte, `valryndor` die Landeskarte. `tannwacht` und `fichtenwall` sind Detailkarten. Die begehbaren Grundrisse in Tannwacht haben die IDs `zur-harzigen-kiefer`, `maeruns-huette`, `ruvens-huette` und `torvens-huette`. |
| `karte.x`, `karte.y` | Position auf dem Kartenblatt in Prozent. Beide Werte reichen von 0 bis 100. `x` nimmt nach rechts zu, `y` nach unten. Aurelion liegt bei 46,72 % vom linken und 49,24 % vom oberen Bildrand. |
| `karte.sichtbar_auf` | Die optionale Liste enthält die zu `karte.id` passende Ebene als `[welt]`, `[land]` oder `[detail]`. Fehlt das Feld, wird der Marker auf seinem Blatt angezeigt. `[]` blendet ihn aus. |
| `karte.flaeche` | Optionale Darstellung einer ungefähren Fläche, etwa des Fichtenwalls. `x` und `y` geben die linke obere Ecke des umschliessenden Rechtecks an, `breite` und `hoehe` dessen positive Ausdehnung auf derselben Skala. Die Fläche muss ganz auf das Kartenblatt passen. |
| `karte.beschriftung_mobil` | Optional verschiebt `oben` oder `unten` das Markerlabel auf schmalen Bildschirmen. Eine ganze Pixelzahl versetzt es individuell, wenn das Kartenblatt höchstens 500 Pixel breit dargestellt wird. Negative Werte verschieben es nach oben. Der geografische Punkt folgt weiterhin `x` und `y`. |
| `karte.kurzlabel` | Optionaler, einzeiliger Kurzname neben dem Kartensymbol. Ohne Kurzname verwendet die Karte den Artikeltitel. Der vollständige Titel erscheint im Register und bleibt der zugängliche Name des Markers. |

### Kartenverbindungen, Beziehungen und Erwähnungen

`verbindungen` enthält geografische Linien. Jede Verbindung braucht `ziel` (ID eines anderen Eintrags vom Typ `gebiet`, `ort`, `person` oder `ereignis`) und `typ` im ID-Format, etwa `reise` oder `fussweg`. Mit `pfad` kann eine Verbindung die ID eines vorhandenen SVG-Pfads auf dem gemeinsamen Kartenblatt verwenden. Der Filter hebt dann genau diesen Wegabschnitt hervor. Pro Paar und Typ erscheint eine Linie, wenn beide Marker auf demselben Kartenblatt sichtbar sind und der Verbindungsfilter aktiv ist.

```yaml
verbindungen:
  - ziel: aurelion
    typ: reise
```

`beziehungen` enthält fachliche Verweise im Register. Jede Beziehung braucht `ziel` und `bezeichnung`. Optional gibt `umgekehrt` den Text beim Zieleintrag an und `quelle` verweist über die ID eines Hauptartikels oder Recaps auf die Fundstelle. Das folgende Beispiel steht bei [Hesta Rell](wiki/Charaktere/NPCs/hesta-rell.md).

```yaml
beziehungen:
  - ziel: tannwacht
    bezeichnung: war Bürgermeisterin von
    umgekehrt: ehemalige Bürgermeisterin
    quelle: session-1
```

Relative Markdown-Links der Form `[Name](relativer/pfad.md)` liefern Erwähnungen und Rückverweise. Auch die YAML-Verweise `hauptartikel` und `quellen.ziel` liefern Rückverweise.
