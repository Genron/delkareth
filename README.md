# Delkareth – Chronikband

## Chronikband lokal öffnen

Im Projektordner mit Node.js 26 LTS und npm ausführen.

```powershell
npm ci
node scripts/wiki-workflow.cjs check
node --test scripts/wiki-workflow.test.cjs
node scripts/wiki-workflow.cjs preview
```

`check` prüft die Wiki-Daten und ihre Verweise. `preview` erzeugt `.delkareth/preview.html` aus dem Wiki und den Karten unter `scripts/assets/chronikband/`. Die HTML-Datei direkt im Browser öffnen. Sie enthält auch Entwürfe und bleibt lokal.

## Öffentliche Lesefassung lokal prüfen

```powershell
node scripts/wiki-workflow.cjs export
```

`export` erzeugt `.delkareth/pages/index.html` aus Artikeln mit `freigabe: oeffentlich`. Der Export meldet Verweise auf Entwürfe als Fehler. Zur Freigabe eines Artikels gehört die Prüfung seines vollständigen Texts, der Linktexte und der darin verwendeten Bilder. Lokale Bilder werden eingebettet. Externe Bildverweise bleiben Links. Die Karten-SVGs sind Teil der freigegebenen Lesefassung.

**GitHub Pages.** Der Workflow «Publish Delkareth» prüft Wiki und Tests und veröffentlicht den statischen Export nach einem Push auf `master`. Er lässt sich auch manuell für `master` starten.

## YAML-Metadaten im Delkareth-Wiki

Der YAML-Block steht am Anfang einer Markdown-Datei unter `wiki/`, zwischen zwei Zeilen mit `---`. Links vom Doppelpunkt steht der Feldname, rechts der Wert. Eingerückte Felder gehören zum darüberstehenden Block. Listen lassen sich kurz als `[tannwacht, aurelion]` oder mit einem Bindestrich pro Eintrag schreiben. Die erste Markdown-Überschrift unter dem Block liefert den Anzeigenamen.

### Beispiel Aurelion

```yaml
---
id: aurelion
typ: ort
freigabe: entwurf
uebergeordnet: valryndor
karte:
  id: valryndor
  x: 76
  y: 39
  sichtbar_auf: [land]
---
```

`id: aurelion` identifiziert den Artikel. `uebergeordnet: valryndor` ordnet Aurelion dem Königreich zu. `karte.id: valryndor` wählt das Kartenblatt für den Marker. In diesem Beispiel heissen Königreich und Kartenblatt beide `valryndor`. [Artikel Aurelion](wiki/Geographie/St%C3%A4dte%20%26%20D%C3%B6rfer/aurelion.md)

### Eintrag und Chronik

Jede Markdown-Datei unter `wiki/` enthält `id` und `typ` im YAML-Frontmatter und eine Hauptüberschrift. Alle Einträge nutzen dieselbe Artikelvorlage.

| Feld | Bedeutung |
| --- | --- |
| `id` | Eindeutige, dauerhafte Kennung in Kleinbuchstaben und Ziffern, bei Bedarf mit Bindestrichen. Andere Einträge können darauf verweisen. Bei Änderungen an Titel oder Dateiname bleibt die ID gleich. |
| `typ` | Art des Eintrags. Gültig sind `gebiet`, `ort`, `person`, `organisation`, `kreatur`, `gegenstand`, `ereignis`, `session`, `uebersicht`, `karte` und `artikel`. |
| `untertyp` | Optionale genauere Einordnung, etwa `dorf`, `wald` oder `npc`. |
| `freigabe` | `entwurf` oder `oeffentlich`. Fehlt das Feld, gilt der Artikel als Entwurf. Die lokale Vorschau zeigt auch Entwürfe. |
| `aliase` | Optionale Liste bestätigter Namensvarianten für die Suche und Linkvorschläge, etwa `[Tannwachts]`. |
| `uebergeordnet` | Eintrags-ID des übergeordneten Ortes oder Gebiets. |
| `ortsbezuege` | Liste von Orts- oder Gebiets-IDs, die zu einem Eintrag gehören, etwa Aufenthaltsorte einer Person. |
| `schauplaetze` | Liste der IDs der Orte oder Gebiete eines Ereignisses oder Kapitels. Der erste Schauplatz mit Atlasziel bestimmt den Atlaslink des Kapitels. |
| `betroffene_laender` | Liste von Gebiets-IDs, etwa der von einem Krieg betroffenen Länder. |
| `nahe` | Liste von Orts- oder Gebiets-IDs zur ungefähren geografischen Einordnung. |
| `sessionnummer` | Positive, eindeutige Nummer für `typ: session`. Sie bestimmt die Reihenfolge der Kapitel. |
| `spieldatum` | Optionales reales Datum der Session im Format `YYYY-MM-DD`. |
| `hauptartikel` | Optionale ID des ausführlichen Wiki-Artikels zu einem Chronikkapitel. |
| `quellen` | Optionale Liste aus `ziel` (Eintrags-ID) und `text` (Anzeigetext). Ohne `text` erscheint der Titel des Ziels. Ein Eintrag mit nur `text` erscheint als Quellenangabe ohne Link. |
| `portraet` | Optionaler lokaler Bildpfad relativ zum Artikel. Das Porträt erscheint in der Infospalte. |
| `tags` | Optionale Liste mit Stichwörtern als Text. Die Vorschau zeigt sie in der Infospalte. |

Für Ereignisse sieht das Konzept auch `beginn`, `ende` und bei Bedarf `kalender` für Zeitangaben in der Spielwelt vor. Weitere redaktionelle Regeln stehen in [AGENTS.md](AGENTS.md#yaml-metadaten-in-markdown).

### Kartenposition und Sichtbarkeit

Der optionale Block `karte` legt eine Markerposition für einen Eintrag vom Typ `gebiet`, `ort`, `person` oder `ereignis` fest.

| Feld | Bedeutung |
| --- | --- |
| `karte.id` | Kartenblatt. `delkareth` ist die Weltkarte, `valryndor` die Landeskarte. `tannwacht` und `fichtenwall` sind Detailkarten. |
| `karte.x`, `karte.y` | Position auf dem Kartenblatt. Beide Werte reichen von 0 bis 100. `x` nimmt nach rechts zu, `y` nach unten. `76, 39` liegt 76 % vom linken und 39 % vom oberen Bildrand entfernt. |
| `karte.sichtbar_auf` | Optionale Liste für die Ebene des Kartenblatts. `[welt]` steht für die Weltkarte, `[land]` für die Landeskarte und `[detail]` für eine Detailkarte. Fehlt das Feld, wird der Marker auf seinem Blatt angezeigt. `[]` blendet ihn aus. |
| `karte.flaeche` | Optionale Darstellung einer ungefähren Fläche, etwa des Fichtenwalls. `x` und `y` geben die linke obere Ecke des umschliessenden Rechtecks an, `breite` und `hoehe` dessen Ausdehnung auf derselben Skala. |
| `karte.beschriftung_mobil` | Optional verschiebt `oben` oder `unten` das Markerlabel auf schmalen Bildschirmen. Der geografische Punkt bleibt an seinen Koordinaten. |

### Kartenverbindungen, Beziehungen und Erwähnungen

`verbindungen` enthält geografische Linien. Jede Verbindung braucht `ziel` (Eintrags-ID des anderen Endpunkts) und `typ` (etwa `reise` oder `handel`). Dasselbe Ortspaar kann mehrere Typen haben. Eine Linie erscheint, wenn beide Marker auf demselben Kartenblatt sichtbar sind und der Verbindungsfilter aktiv ist.

```yaml
verbindungen:
  - ziel: aurelion
    typ: reise
```

`beziehungen` enthält fachliche Verweise im Register. Jede Beziehung braucht `ziel` und `bezeichnung`. Optional gibt `umgekehrt` den Text beim Zieleintrag an und `quelle` verweist über eine Session-ID auf das belegende Kapitel. Das folgende Beispiel steht bei [Hesta Rell](wiki/Charaktere/NPCs/hesta-rell.md).

```yaml
beziehungen:
  - ziel: tannwacht
    bezeichnung: war Bürgermeisterin von
    umgekehrt: ehemalige Bürgermeisterin
    quelle: session-1
```

Relative Markdown-Links liefern Erwähnungen und Rückverweise. Auch die YAML-Verweise `hauptartikel` und `quellen.ziel` liefern Rückverweise.
