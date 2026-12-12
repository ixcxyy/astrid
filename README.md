<p align="center">
  <img src="docs/astrid.svg" width="82" height="82" alt="Astrid">
</p>

<h1 align="center">Astrid für ChatGPT</h1>

<p align="center">
  Sortiere deine Chats in einer flexiblen Seitenleiste und wähle, wie viel Platz du zum Lesen brauchst.
</p>

<p align="center">
  <strong><a href="https://github.com/ixcxyy/astrid/releases/download/v1.0.0/astrid-1.0.0.zip">Astrid 1.0.0 kostenlos herunterladen</a></strong>
  · <a href="#installation">Installation</a>
  · <a href="https://github.com/ixcxyy/astrid/releases">Alle Versionen</a>
  · <a href="LICENSE">MIT-Lizenz</a>
</p>

![Full Experience mit zentriertem Gespräch und aufgeklapptem Projekt](docs/full-experience.png)

## Installation

Du brauchst Chrome, Edge oder Brave auf einem Computer. Diese Version lässt sich als entpackte Erweiterung installieren.

1. Lade die [ZIP-Datei von Astrid](https://github.com/ixcxyy/astrid/releases/download/v1.0.0/astrid-1.0.0.zip) herunter. Wähle im Downloadordner per Rechtsklick **Alle extrahieren** oder entpacke die Datei per Doppelklick.
2. Verschiebe den entpackten Ordner an einen festen Platz. Darin liegt die Datei `manifest.json`. Behalte diesen Ordner, solange du Astrid verwendest.
3. Kopiere die passende Adresse aus der Tabelle in die Adresszeile des Browsers und drücke die Eingabetaste.
4. Schalte **Entwicklermodus** ein und klicke auf **Entpackte Erweiterung laden** oder **Entpackte Erweiterung auswählen**.
5. Wähle den Ordner mit der `manifest.json`. Öffne [ChatGPT](https://chatgpt.com/) oder lade einen bereits geöffneten Tab einmal neu.
6. Über das Erweiterungssymbol des Browsers kannst du Astrid an die Symbolleiste anheften.

| Browser | Adresse |
| --- | --- |
| Google Chrome | `chrome://extensions` |
| Microsoft Edge | `edge://extensions` |
| Brave | `brave://extensions` |

**Update durchführen** — Sichere wichtige lokale Dateien. Ersetze den Inhalt des bisherigen Erweiterungsordners durch die neue Version und klicke in der Erweiterungsverwaltung auf das Symbol zum Neuladen. Lade anschließend ChatGPT neu. Entpackte Versionen aktualisieren sich nicht automatisch. Bei einer Installation aus dem Quellcode wählst du den Unterordner [extension](extension).

## Zwei Ansichten

Öffne **Einstellungen** unten in der Sidebar oder klicke im Browser auf Astrid. Beide Ansichten speichern Änderungen sofort im aktuellen Browserprofil. Das Umschalten funktioniert bei geöffnetem Chat.

| | Sidebar Only | Full Experience |
| --- | --- | --- |
| Sidebar, Projekte, Suche, Favoriten | Ja | Ja |
| Darstellung des Chats | Original von ChatGPT | Zentrierte Nachrichten und Eingabe |
| Chatbreite und Schriftgröße | Vorgaben von ChatGPT | 520–1100 px und 13–22 px |
| Fokusmodus | – | Blendet die Sidebar aus |

**Full Experience** ist voreingestellt. Der Chat richtet sich mittig im freien Bereich neben der Sidebar aus. Auf schmalen Bildschirmen passt sich die Breite an. Astrid folgt dem hellen oder dunklen Design von ChatGPT und bietet sechs Akzentfarben, einen kompakten Modus und abschaltbare Animationen.

![Sidebar Only mit unverändertem Chatbereich im dunklen Design](docs/sidebar-only.png)

<details>
<summary>Einstellungen in ChatGPT ansehen</summary>

![Astrid-Einstellungen mit beiden Layouts, Reglern, Farben und Schaltern](docs/einstellungen.png)
</details>

Die Screenshots zeigen die installierte Erweiterung auf einer [nachgebildeten ChatGPT-Seite mit Beispieldaten](tests/fixture.html).

## Bedienung

| Ziel | So geht es |
| --- | --- |
| Einen Chat beginnen | **Neuer Chat** oder `Alt+N` |
| Suchen | `Alt+K` filtert geladene Titel. **In ChatGPT suchen** öffnet die native Suche. `Esc` schließt den Filter. |
| Anpinnen, favorisieren oder umbenennen | Rechtsklick oder **…** am Chat. Lokale Namen lassen sich mit einem leeren Eingabefeld zurücksetzen. |
| Reihenfolge ändern | Wähle neben **Letzte Chats** den Sortierpfeil für Aktivität, Datum oder Name. |
| Projekte öffnen und verwalten | Klicke auf den Namen zum Aufklappen. **+** am Projekt zeigt Aktionen auch im geschlossenen Zustand. **…** öffnet weitere Optionen. |
| Chats zuordnen | Ziehe einen Chat auf das Ziel oder wähle im Kontextmenü **In Projekt verschieben**. |
| Sidebar anpassen | Ziehe den rechten Rand oder nutze dort die Pfeiltasten. Doppelklick setzt die Breite auf 290 px zurück. Oben rechts kannst du die Leiste einklappen. |
| Originalfunktionen nutzen | Das Symbol **ChatGPT-Navigation** neben den Einstellungen zeigt die native Oberfläche. **Zurück zu Astrid** bringt dich wieder in die gewählte Ansicht. |
| Astrid pausieren | **Originaldesign wiederherstellen** deaktiviert die Anpassungen. Im Browser-Popup kannst du Astrid wieder aktivieren. |

## ChatGPT-Projekte und lokale Ordner

Das **+** neben **Projekte** bietet zwei Möglichkeiten.

**ChatGPT-Projekt** nutzt die vorhandenen Bedienelemente von ChatGPT. Du kannst einen Chat starten, Dateien hinzufügen, die Projekteinstellungen öffnen und Chats zuordnen, umbenennen oder aus einem Projekt entfernen. Astrid öffnet dafür bei Bedarf die Projektseite oder die Originalnavigation. Das Hochladen und Bearbeiten erfolgt in ChatGPT. Prüfe bei geteilten Projekten das Ziel, bevor du bestätigst. Das Entfernen aus einem Projekt löscht den Chat nicht. Einzelheiten zu Rechten und verfügbaren Aktionen stehen in der [Projektanleitung von OpenAI](https://help.openai.com/en/articles/10169521-projects-in-chatgpt).

**Lokaler Ordner** bündelt Verweise auf Chats, Dokumente und Notizen in diesem Browserprofil. Lokale Dateien und Anweisungen bleiben bei dir und werden von ChatGPT nicht als Kontext verwendet. Über **Dokumente** kannst du Dateien bis 10 MiB pro Datei ablegen, herunterladen oder löschen. Die Projektsuche filtert geladene Chattitel, lokale Dateinamen und lokale Notizen. Das Löschen eines Ordners entfernt dessen Dateien und Notizen dauerhaft. Die Chats bleiben bestehen.

Favoriten, Pins, lokale Namen sowie die in Astrid gewählten Farben und Symbole sind lokal. Eine Zuordnung zu einem lokalen Ordner ändert die native Projektmitgliedschaft nicht.

## Grenzen und Fehlerbehebung

- Astrid liest die von ChatGPT geladenen Navigationseinträge aus. Bei langen oder eingeklappten Listen fehlen eventuell Chats. Öffne das Projekt oder scrolle in der Originalnavigation, um weitere Einträge zu laden. Nachrichten und Dokumentinhalte werden nicht für eine Volltextsuche erfasst.
- **Datum** verwendet die Zeitangaben, die ChatGPT im Seitenelement bereitstellt. Fehlen sie, bleibt für diese Einträge die Reihenfolge der Seite erhalten. **Letzte Aktivität** berücksichtigt zusätzlich das letzte Öffnen mit Astrid.
- ChatGPT kann seine Oberfläche ändern. Astrid erkennt gängige deutsche und englische Bedienelemente. Fehlt ein Element, zeigt Astrid einen Hinweis und die Originalansicht. Bei uneindeutigen Projektzielen wählst du das Ziel in ChatGPT selbst. Verfügbarkeit und Rechte hängen von deinem Konto ab.
- Die Zuordnung eines neuen Chats zu einem lokalen Ordner gilt im aktuellen Tab und setzt voraus, dass ChatGPT den neuen Eintrag innerhalb von 30 Minuten ohne vollständiges Neuladen anzeigt. Alternativ kannst du den Chat nachträglich auf den Ordner ziehen.
- Fehlt Astrid, prüfe die Websiteberechtigung für `chatgpt.com`, öffne das Popup und lade ChatGPT neu. Auf Anmelde-, Freigabe- und Prüfseiten bleibt Astrid inaktiv. Auf kleinen Bildschirmen öffnet der linke Schalter die Leiste über dem Chat.

## Datenschutz

Astrid benötigt nur die Berechtigung `storage` und läuft auf `https://chatgpt.com/*`. Die Erweiterung verwendet keine privaten ChatGPT-APIs, externen Dienste für Analysen, externen Schriftarten oder nachgeladenen Skripte. Die ChatGPT-Seite selbst kommuniziert weiterhin mit ihren Diensten.

- `chrome.storage.local` enthält Einstellungen, lokale Ordner und Notizen, Darstellungsoptionen, bewusst markierte Chatverweise mit Titel und URL sowie die IDs und Öffnungszeiten der letzten 500 besuchten Chats. Astrid speichert keine Nachrichtentexte.
- Lokale Dateien liegen in IndexedDB im Speicher der Erweiterung. Die Browser-Speichergrenzen gelten zusätzlich zum Limit je Datei.
- Die Daten gelten für das **Browserprofil**. Ein Wechsel des ChatGPT-Kontos im selben Profil trennt oder löscht sie nicht. Verwende getrennte Browserprofile für unterschiedliche Personen oder Arbeitsbereiche. Gespeicherte Verweise können nach einer Löschung in ChatGPT bestehen bleiben.
- Pausieren behält die Daten. Lade benötigte Dateien vor der Deinstallation herunter. Beim Entfernen der Erweiterung können die lokalen Daten verloren gehen.

## Entwicklung und Qualitätssicherung

Der vollständige Laufzeitcode liegt in [extension](extension). Für die Installation ist kein Build erforderlich. Für Tests und Paketierung wird Node.js 24 verwendet.

```sh
npm test
npm run package
```

Diese Befehle benötigen keine installierten npm-Pakete. Das ZIP enthält die Manifestdatei auf oberster Ebene, die Laufzeitdateien und die Lizenz. Es liegt anschließend in `dist/astrid-1.0.0.zip`.

```sh
npm ci
npx playwright install chromium
npm run test:browser
npm run test:browser -- --screenshots
npm run icons
```

Der Browsertest lädt die Erweiterung in einem frischen Profil und beantwortet die Aufrufe von ChatGPT mit der lokalen Testseite. Mit `ASTRID_BROWSER` kannst du den Pfad zur Browserdatei festlegen, mit `ASTRID_EXTENSION` den Pfad zu einer entpackten ZIP. Der letzte Befehl erzeugt die PNG-Größen und das lokale Icon-Modul aus [dem Astrid-Logo](docs/astrid.svg) und Lucide.

**Stand der Tests für 1.0.0** — Die entpackte Erweiterung wurde mit Chrome for Testing, Edge und Brave auf der Testseite geprüft. Die Tests simulieren auch die nativen Projektmenüs und dynamische Navigation. Die Browserprüfung von ChatGPT verhinderte einen angemeldeten Live-Test. Eine Übersicht der noch manuell zu prüfenden Abläufe steht im [Testprotokoll](docs/TESTS.md).

Der [GitHub-Actions-Workflow](.github/workflows/release.yml) testet und baut das ZIP für Pull Requests und `main`. Ein Tag `vX.Y.Z`, der zur Manifestversion passt, erstellt zusätzlich ein öffentliches GitHub Release mit direktem Download.

## Lizenz

[MIT](LICENSE) · [Lizenzhinweise zu Lucide und Feather](extension/THIRD_PARTY_NOTICES.txt) · [Änderungsprotokoll](CHANGELOG.md)

Astrid ist ein unabhängiges Projekt und wird weder von OpenAI entwickelt noch von OpenAI unterstützt.
