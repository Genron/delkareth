# Aufbau des Delkareth-Wikis

In der Chronik führt **Wiki-Übersicht** zu den Bereichen des Wikis. Vorschau und Export erzeugen für jeden Ordner eine `index.md`-Übersicht mit seinen direkten Unterordnern und Dateien. Markdown-Artikel lassen sich von dort öffnen. Andere Dateien wie Porträts erscheinen mit ihrem Dateinamen.

| Bereich | Inhalt |
| --- | --- |
| `Kampagne/` | Hauptartikel in `Kampagne/Session/`, Recaps in `Kampagne/Session/Recap/`, Ereignisse in `Kampagne/Ereignisse/` und neue Handlungsstränge in `Kampagne/Handlungsstränge/` |
| `Geographie/` | Länder, Städte und Dörfer, Schauplätze und Wahrzeichen |
| `Charaktere/` | Spielercharaktere und NPCs. Porträts der Spielercharaktere liegen in `Charaktere/Spielercharaktere/bilder/`. |
| `Organisationen/` | Gruppen, Gilden und Kulte |
| `Bestiary/` | Kreaturen |
| `Gegenstände/` | Ausrüstung und besondere Fundstücke |
| [Karte von Delkareth](../wiki/Karten/delkareth.md) und [Welt-Meta](../wiki/welt-meta.md) | Kartenartikel und Angaben zur Welt |

Die Verzeichnisse helfen beim Auffinden der Artikel. Die geografische Hierarchie ergibt sich aus `uebergeordnet`. Feldregeln und Beispiele stehen in den [YAML-Metadaten](../README.md#yaml-metadaten-im-delkareth-wiki).

Der Wiki-Workflow liest Markdown-Dateien unter `wiki/` als Artikel. Projekt- und Redaktionsdokumentation liegt ausserhalb dieses Verzeichnisses. Lokale Entwürfe gehören nach `.delkareth/eingang/`. [Redaktionsablauf](wiki-redaktion.md)
