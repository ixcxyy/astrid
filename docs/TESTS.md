# Testprotokoll für Astrid 1.0.0

## Automatisch geprüft

Die neun Tests in `npm test` prüfen Einstellungen und Synchronisierung, Fehler beim Speichern, lokale Markierungen und Ordner, Sortierung, Datumsgrenzen, Manifest, Berechtigungen und tatsächliche Icon-Abmessungen.

[Der Browsertest](../tests/browser.mjs) verwendet die entpackte Erweiterung in einem frischen Profil und eine [lokale Testseite](../tests/fixture.html) mit 16 erfundenen Chats und zwei Projekten. Keine der Beispielanfragen geht an ChatGPT. Der Testtreiber kann nur im Test auf das geschlossene Shadow DOM der Sidebar zugreifen.

| Browser unter Windows | Getesteter Umfang |
| --- | --- |
| Google Chrome for Testing 145.0.7632.6 | Erweiterung einschließlich Popup und lokalem Dateispeicher |
| Microsoft Edge 159.0.4402.55 | Erweiterung einschließlich Popup und lokalem Dateispeicher |
| Brave mit Chromium 159.0.8154.59 | Erweiterung einschließlich Popup und lokalem Dateispeicher |
| Google Chrome 158.0.8127.89 | DOM-Erkennung und CSS auf der lokalen Testseite. Der automatisierte Start mit entpackter Erweiterung gelang hier nicht. |

Geprüft wurden unter anderem die Zentrierung mit ausgeklappter, eingeklappter und ausgeblendeter Sidebar sowie die schmale Ansicht mit 390 px, der Layoutwechsel ohne Neuladen, Hell- und Dunkelmodus, gespeicherte Einstellungen, Wiederherstellung des Originals, Tastaturkürzel, Drag-and-drop, lokale Dateien mit bytegleichem Download, Notizen und die Suche. Der Test simuliert auch ChatGPT-Menüs, Projektaktionen und nachträglich geladene Chats.

## Live-Kompatibilität

Der öffentliche Aufruf von ChatGPT in frischen automatisierten Browserprofilen endete bei der Browserprüfung mit HTTP 403. Astrid blieb dort inaktiv. Es wurde kein privates ChatGPT-Profil geöffnet. Die Tests bestätigen die Funktion mit der Teststruktur. Sie belegen keine erfolgreiche serverseitige Projektänderung oder Dateiübertragung bei OpenAI.

### Manuelle Prüfung mit angemeldetem Testkonto

1. Einen Testchat öffnen und in beiden Layouts eine Nachricht schreiben. Die Eingabe, Antworten, Aktionen, Codeblöcke und das Scrollen prüfen. Während einer laufenden Antwort zwischen den Layouts wechseln.
2. Ein privates Testprojekt anlegen. Über **+** einen Chat beginnen, eine unkritische Testdatei hinzufügen und die Projektanweisungen bearbeiten. Ergebnisse in der Originalansicht prüfen.
3. Einen Testchat hineinziehen, umbenennen und wieder aus dem Projekt entfernen. Den Erhalt des Chats in der Originalansicht kontrollieren.
4. Zwischen Projekten, normalen Chats und einem neuen Tab wechseln. Die Seite neu laden und lokale Pins, Namen und Einstellungen kontrollieren.
5. Sidebar einklappen, Fenster verkleinern, Fokusmodus und Originaldesign testen. Modellwahl, Suche, Kontomenü und Dateiauswahl in der Originalnavigation prüfen.

Bei einem abweichenden Menü helfen Sprache, Browser-Version und der betroffene Bedienschritt für einen Fehlerbericht. Bitte keine privaten Chatverläufe, Identifikationsnummern oder Kontodaten veröffentlichen.
