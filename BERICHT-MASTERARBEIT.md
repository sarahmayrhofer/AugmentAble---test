# AugmentAble – Bericht zu Evaluation, Tests und Auslieferung

Stand: 8. Dezember 2026 · Userscript/Erweiterung v141.4 (Chrome Web Store: v141.3 in Prüfung) · Repository `sarahmayrhofer/AugmentAble---test`

Dieser Bericht fasst zusammen, wie AugmentAble seit der ersten Evaluation weiterentwickelt, geprüft und ausgeliefert wurde. Alle Zahlen stammen aus der automatisierten Testumgebung dieses Repositorys und lassen sich über die angegebenen GitHub-Actions-Läufe nachvollziehen (Abschnitt 9).

---

## 1. Zusammenfassung

- **Korrektheit:** Die korrigierte Version besteht alle **30 Testfälle** zu den Kritikpunkten des Betreuers, die ursprüngliche Version v140 nur 6. Dieselben Testfälle laufen zusätzlich gegen die echte Chrome-Erweiterung.
- **KI-Bildbeschreibung:** Auf 100 Fotos blinder Menschen (VizWiz) liegt die Ähnlichkeit zwischen KI-Text und menschlichen Beschreibungen bei **0,575**. Das ist auf dem Niveau, mit dem Menschen untereinander übereinstimmen (0,557). Deutsche Seiten erhalten deutsche Alt-Texte (**20/20**).
- **Kontrast:** Alle **293** Fälle unter AA werden behoben, **0** verschlechtert (v140: 262 behoben, 25 verschlechtert).
- **Weniger Schaden:** Überschriebene vorhandene Namen sinken von **1536 auf 21**, Warntexte im `title` von **1027 auf 0**, Verstöße des eigenen Panels von **1147 auf 9** (seit v141.3 voraussichtlich 0, siehe 4.5).
- **Recall gegen AccessGuru:** sinkt nach axe von 18,1 % auf 10,9 %, bleibt **streng gemessen aber gleich** (5,3 % → 5,1 %). Der Rückgang entsteht, weil v141 keine Platzhalter-Namen („Button“, „Link“) mehr setzt, die axe als „behoben“ zählt (Abschnitt 4.4).
- **Auslieferung:** AugmentAble läuft als Chrome-Erweiterung (Manifest V3) und wurde am 8.12.2026 im Chrome Web Store eingereicht (nicht gelistet). Ein Proxy (Cloudflare Worker) ermöglicht Testpersonen den KI-Zugang über einen **Zugangscode**, ohne eigenes KI-Konto.
- **Neu gefunden und behoben** (KI-Check 8.12.2026): Das Ersatzmodell gemma-3 antwortet mit einer Liste von Vorschlägen statt einem Alt-Text. v141.4 bereinigt solche Antworten, ein eigener Testfall sichert das ab.

---

## 2. System

```
 Webseite ──► Content Script (Userscript, unverändert eingebettet)
                 │  Kontrast, Namen, Landmarks, Überschriften: lokal im Browser
                 │  KI-Bildbeschreibung: nur nach Zustimmung (opt-in)
                 ▼
            Service Worker (nur erlaubte Hosts, nur https)
                 │
       ┌─────────┴──────────────┐
       ▼                        ▼
 AugmentAble-Proxy          HuggingFace-Router
 (Zugangscode, Limits,      (eigener API-Key,
  Cache, Key bleibt dort)    optional)
       │
       ▼
 HuggingFace-Router  oder  Azure OpenAI (umschaltbar)
```

| Komponente | Umsetzung | Ort im Repository |
|---|---|---|
| Userscript (einzige Quelle der Logik) | Tampermonkey-Skript, v140 → v141.4 | `userscript/` |
| Chrome-Erweiterung | Manifest V3, aus dem Userscript erzeugt; `GM_*`-Funktionen werden auf `chrome.storage` und einen Service Worker abgebildet | `scripts/build-extension.mjs`, `extension/` |
| Proxy | Cloudflare Worker mit D1-Datenbank: Zugangscodes, Tages- und Monatslimit, Cache (nur Hash und Text, keine Bilder), Datenschutzseite | `proxy/` |
| Store-Paket | Icons, Screenshots, Werbekachel und ZIP werden automatisch erzeugt | `scripts/build-store.mjs`, `store/` |

**Datenschutz:** Ohne KI verlässt nichts den Browser. Mit KI werden das verkleinerte Bild (max. 512 px) und ein kurzer Seitenkontext (max. 200 Zeichen) übertragen. Der Proxy speichert pro Code nur Zähler und im Cache einen SHA-256-Hash mit der erzeugten Beschreibung. Die Datenschutzerklärung liegt unter `https://augmentable-proxy.augmentable.workers.dev/datenschutz`.

### Versionen

| Version | Wesentliche Änderungen |
|---|---|
| v140 | Stand der ersten Evaluation |
| v141 / v141.2 | Korrekturen K1–K10 nach dem Betreuer-Feedback (siehe `BETREUER-FEEDBACK.md`), KI opt-in, Modellliste nach KI-Check |
| v141.3 | Panel verschiebbar (Maus, Touch, Tastatur), Farben und Logo wie augmentable.eu bei AAA-Kontrast; im Chrome Web Store eingereicht |
| v141.4 | Bereinigung von KI-Antworten mit mehreren Vorschlägen |

---

## 3. Testmethodik

Es gibt sechs Arten von Tests. Die ersten drei laufen automatisch bei jedem Push.

| # | Test | Was geprüft wird | Wann | Dauer |
|---|---|---|---|---|
| 1 | **Testfälle je Kritikpunkt** | 30 kleine Seiten, je eine erwartete Eigenschaft (z. B. „Kontrast danach ≥ 4,5:1“, „vorhandener Name bleibt“), gegen v140 und v141 | jeder Push | ~1 min |
| 2 | **Chrome-Erweiterung** | dieselben 30 Fälle mit der echten Erweiterung in Chromium, dazu Einstellungsseite, Sperre fremder Hosts, KI-Pfad mit eigenem Key und mit Zugangscode über den Proxy (KI simuliert) | jeder Push | ~3 min |
| 3 | **Proxy** | 14 Fälle: fehlender/falscher/gesperrter Code, Limits, Cache, Bereinigung der Anfrage, Azure-Umschaltung, Datenschutzseite | jeder Push | < 1 min |
| 4 | **KI-Check** | echte Aufrufe an jedes Modell der Ersatzkette, verfügbare Modelle beim Anbieter, seit v141.4 auch Brauchbarkeit der Antworten; danach Erweiterung mit echtem Aufruf | manuell / bei Modelländerung | ~5 min |
| 5 | **Volle Evaluation** | 569 Seiten des AccessGuru-Benchmarks vorher/nachher mit axe-core 4.10.3, Recall gegen 3.376 annotierte Verstöße, 55 semantische Fälle gegen Expertenkorrekturen, Kontrastfälle, VizWiz-Stichprobe (n = 100) | manuell | 20–120 min |
| 6 | **Manuell** | Spielwiese im Browser, Screenreader (NVDA), blinde Bewertungsbögen (`rating_sheet.csv`, `manual_review_sample.csv`), Testpersonen | nach Bedarf | – |

**Simulierte und echte KI:** Die Tests 1–3 simulieren die KI-Antwort (Mock), damit sie schnell, kostenlos und reproduzierbar sind. Echte Aufrufe laufen in den Tests 4 und 5 sowie bei der manuellen Prüfung des Proxys.

---

## 4. Ergebnisse

Quelle, soweit nicht anders angegeben: volle Evaluation vom 1.12.2026 (Lauf 46724297190, v140 gegen v141.2, KI an, 569 Seiten). Die Änderungen in v141.3 und v141.4 betreffen nur das Panel und die Bereinigung der KI-Antwort. Die übrigen Kennzahlen ändern sie nicht.

### 4.1 Testfälle je Kritikpunkt

| Version | bestanden |
|---|---|
| v140 | 6/30 |
| v141.4 | **30/30** |

Die 24 Fälle, die v140 nicht besteht, decken die Kritikpunkte K1–K10 ab: Kontrast auf dunklem Grund, Warntext im `title`, Platzhalter-Namen, überschriebene Namen, `aria-label` auf `<a>` ohne `href`, versteckte SVG-Links, falsches `lang`, Absturz bei ungewöhnlichen IDs, KI ohne Zustimmung, Barrieren im eigenen Panel und die Vorschlagslisten aus 4.2.

### 4.2 KI-Bildbeschreibung

**Qualität (VizWiz, n = 100, SBERT all-MiniLM-L6-v2, Kosinus):**

| Kennzahl | Wert | Einordnung |
|---|---|---|
| beschrieben | 100/100 | |
| Ähnlichkeit KI ↔ menschliche Beschreibungen | **0,575** | Mensch ↔ Mensch: 0,557 |
| Ähnlichkeit KI ↔ bester menschlicher Text | 0,70 | |
| Stabilität (zwei Läufe, n = 20) | 0,85 | 1,0 = identisch |
| deutsche Seite → deutscher Alt-Text | 20/20 | v140: 0/20 (Prompt fest englisch) |
| Länge (Median) | 83 Zeichen | über 125 Zeichen: 3 |
| beginnt mit „Image of …“ | 0 | |

**Gegen Expertenkorrekturen (AccessGuru-Bildfälle, n = 6):** Ähnlichkeit 0,48–0,94. Am niedrigsten ist sie bei einem Infografik-Fall, in dem die Expert:innen nur „Solar Panels“ schreiben und die KI das ganze Bild beschreibt.

**KI-Check vom 8.12.2026** (echte Aufrufe, drei Testbilder):

| Modell (Ersatzkette) | Antwort (HTTP 200) | Rohantwort brauchbar | gesetzter Alt-Text brauchbar (v141.4) | Ø Antwortzeit |
|---|---|---|---|---|
| Qwen/Qwen3-VL-30B-A3B-Instruct (Standard) | 3/3 | **3/3** | 3/3 | 1,2–2,0 s |
| google/gemma-3-27b-it (1. Ersatz) | 3/3 | **0/3** (Vorschlagsliste, Markdown, zu lang) | 3/3 nach Bereinigung | 2,2–2,5 s |
| CohereLabs/aya-vision-32b (2. Ersatz) | 0/1 (HTTP 400: Anbieter nicht freigeschaltet) | – | – | – |

Beispiel gemma-3, Rohantwort: *„Here are a few alt text options for the W3C logo, keeping in mind the context … **Option 1 (Concise):** W3C logo: …“*. Nach der Bereinigung: *„W3C logo: blue "W3" and black "C" with a registered trademark symbol.“*

**Erkenntnis für die Methodik:** Eine Prüfung nur auf HTTP 200 hätte gemma als voll funktionsfähig gewertet. In Version v141.3 wäre bei jedem Ausfall von Qwen ein unbrauchbarer Text im `alt` gelandet und vom Screenreader vorgelesen worden. Seit dem 8.12.2026 prüft der KI-Check deshalb auch das Format der Antwort.

Die Erweiterung besteht im selben Lauf **36/36** Prüfungen, darunter einen echten KI-Aufruf über den Service Worker.

Unter den aktuell angebotenen Bildmodellen liefern `google/gemma-4-26B-A4B-it` und `moonshotai/Kimi-K3.1-Pro` brauchbare Alt-Texte. Einige andere antworten mit HTTP 200, aber ohne Text (`null`). Das bestätigt, dass HTTP 200 allein kein Qualitätsmerkmal ist.

### 4.3 Kontrast

| | v140 | v141 |
|---|---|---|
| Fälle unter AA behoben | 262 | **293** (alle) |
| verschlechtert | 25 | **0** |
| Hintergrund am Elternelement erkannt (Variante B) | 0 | 293 |

v141 bestimmt den tatsächlichen Hintergrund über die Elternkette, einschließlich Transparenz, und hellt auf dunklem Grund auf, statt abzudunkeln.

**Nebenwirkung:** Von 2.165 neuen `color-contrast-enhanced`-Meldungen (AAA) sind 1.840 Elemente, die vorher AA verfehlten und jetzt AA erfüllen. Diese meldet axe erst nach der Korrektur unter der AAA-Regel. Das ist eine Verbesserung. Dazu kommen 71 neue AA-Meldungen an Elementen, deren Farbe das Skript geändert hat. Sie sollten einzeln untersucht werden (Abschnitt 6).

### 4.4 AccessGuru: Recall und Präzision

| Kennzahl | v140 | v141 |
|---|---|---|
| Recall (axe) | 18,1 % | 10,9 % |
| Recall streng (nur inhaltlich belegte Namen) | 5,3 % | 5,1 % |
| Präzision gesetzter Labels: streng / großzügig | 54,2 % / 60,9 % | 39,6 % / 100 % |
| semantische Fälle: verändert / näher an Experten / weiter weg | 8 / 2 / 4 | 0 / 0 / 0 |

**Deutung:** Der Recall nach axe sinkt, weil v140 viele Elemente mit Platzhaltern wie „Button“ oder „Link“ benannt hat. axe zählt das als behoben, für Screenreader-Nutzer ist es aber keine Information. Im AccessGuru-Sinn entsteht damit sogar eine neue semantische Violation. Der strenge Recall, der nur Namen aus inhaltlichen Quellen zählt, bleibt mit 5,3 % bzw. 5,1 % praktisch gleich.

Am besten behebt v141 `tabindex` (100 %), `color-contrast` (88 %), `html-has-lang` (68 % streng) und `landmark-unique` (47 % streng).

**Offene Schwäche:** 235 Buttons und 79 Links benennt v141 noch aus CSS-Klassennamen, zum Beispiel `btn-close` → „btn close“. Diese Namen sind *ungeprüft*. Die großzügige Präzision von 100 % setzt voraus, dass sie korrekt sind. Die echte Präzision muss die Handbewertung in `manual_review_sample.csv` zeigen.

### 4.5 Schäden und Nebenwirkungen

| Kennzahl | v140 | v141 |
|---|---|---|
| `title` mit Warntext (davon als Name vorgelesen) | 1027 (192) | **0** |
| vorhandene Namen überschrieben oder entfernt | 1536 | **21** |
| `lang` gesetzt / davon falsche Sprache | 52 / 2 | 29 / 0 |
| `aria-label` auf `<a>` ohne `href` | 269 | 0 |
| Verstöße des eingeblendeten Panels | 1147 | 9 |
| Seiten mit Skriptabsturz | 1 | 0 |

Die 9 Panel-Verstöße betrafen den Kontrast der alten violetten Farben. Seit v141.3 erreichen alle Texte im Panel mindestens 7:1 (AAA), die meisten 9–12:1. Der Testfall `k10-panel-barrierefrei` meldet keine Verstöße. Die volle Evaluation mit v141.3+ steht noch aus.

Von den 21 überschriebenen Namen stammen 6 aus gesetztem `aria-label`, etwa wenn ein Platzhalter „e.g. John“ das Label „First Name“ ersetzt (deeplearning.ai) oder doppelte Labels zusammengefasst werden (hackaday.com). 15 sind indirekte Änderungen auf zwei Seiten: Bei boomplay.com fließt der neu gesetzte Name eines Schließen-Knopfs („Close“) in den Namen der umgebenden Überschrift ein, bei smh.com.au ändern sich Namen von SVG-Grafiken.

### 4.6 Erweiterung und Proxy

| Test | Ergebnis (Commit df7421b, eingereichte Version) |
|---|---|
| Erweiterung in Chromium | 34/34 (v141.4 mit echtem KI-Aufruf: 36/36) |
| Proxy | 14/14 |
| Proxy live, mit echtem Foto | Beschreibung in ~3 s, gleiches Bild aus dem Cache in 0,36 s, falscher Code abgelehnt |
| Testperson (eigener Code) | 2 Bilder beschrieben, Anfragen im Proxy protokolliert |

---

## 5. In dieser Phase gefundene und behobene Probleme

| Problem | Gefunden durch | Behebung |
|---|---|---|
| gemma-3 liefert „Here are a few alt text options … Option 1 …“, der ganze Text würde zum Alt-Text | KI-Check 8.12. | `cleanAlt()` nimmt nur die erste Option und entfernt Markdown (v141.4); Testfall `k9-mehrere-vorschlaege` |
| KI-Check wertete solche Antworten als „erfolgreich“ | Durchsicht der Rohantworten | KI-Check prüft jetzt die Brauchbarkeit (Format, Länge, „Image of“) |
| Erweiterungs-Test stürzte gelegentlich ab („reading 'local'“), weil der Service Worker noch nicht bereit war | KI-Check-Lauf | Test wartet auf den Service Worker (`swEval`) |
| Panel-Kontrast unter AAA (9 Verstöße) | volle Evaluation | neue Farben, ≥ 7:1 (v141.3) |
| Tests liefen unter Windows nicht (`c:\c:\…`) | lokale Ausführung | `fileURLToPath` im Harness |
| GitHub-Runner auf Ubuntu 26: Playwright 1.56 nicht installierbar | Workflow-Fehler | Runner auf Ubuntu 24.04 festgelegt |
| Wikimedia verweigert den Bild-Download durch KI-Anbieter | Proxy-Test | betrifft nur Bilder, die als URL gesendet werden; die Erweiterung sendet bevorzugt die verkleinerte Data-URL |

---

## 6. Bewertung der Tests und Verbesserungsvorschläge

### Umgesetzt
1. **Brauchbarkeit statt nur Erreichbarkeit** im KI-Check (siehe oben).
2. **Testfall für Vorschlagslisten** über eine steuerbare Mock-Antwort (`MOCK_OPTIONS`), im Userscript-Harness und in der Erweiterung.
3. **Robuster Erweiterungs-Test** (Warten auf den Service Worker).
4. **Tests unter Windows lauffähig**, optional mit dem installierten Chrome (`PW_CHANNEL=chrome`).

### Empfohlen, nach Priorität

| Prio | Vorschlag | Warum |
|---|---|---|
| 1 | **Evaluation mit `network: live`** | Im Offline-Modus laden die meisten Seitenbilder nicht. Von 1.034 Bildern ohne `alt` gingen nur 7 an die KI. Die Wirkung der KI auf echten Seiten ist damit noch nicht gemessen, nur auf VizWiz. |
| 2 | **Handbewertung abschließen** (`manual_review_sample.csv`, `rating_sheet.csv`) | Die Präzision der aus CSS-Klassen geratenen Namen liegt zwischen 39,6 % und 100 %. Nur eine Handbewertung grenzt das ein. Das ist für die Arbeit die wichtigste offene Zahl. |
| 3 | **Harness-Absturz auf 9 Seiten** (`reading 'startsWith'`) beheben | 9 von 579 Seiten fehlen in der Auswertung. |
| 4 | **End-to-End-Test über den echten Proxy** im KI-Check, mit eigenem Test-Zugangscode als GitHub-Secret | Bisher wird der Weg Erweiterung → Proxy → Modell nur mit simulierter KI automatisch geprüft, echt nur von Hand. |
| 5 | **Modellliste aktualisieren** | aya-vision ist ohne freigeschalteten Cohere-Anbieter nicht erreichbar (HTTP 400), gemma-3 liefert nur nach Bereinigung brauchbare Texte. `google/gemma-4-26B-A4B-it` und `moonshotai/Kimi-K3.1-Pro` antworten im KI-Check direkt brauchbar und wären bessere Ersatzmodelle. Vorher durch die VizWiz-Auswertung laufen lassen. |
| 6 | **Regressionsprüfung Kontrast**: die 71 neuen AA-Meldungen einzeln ansehen | Wahrscheinlich Fälle mit Hintergrundbild oder Verlauf, bei denen das Skript den Hintergrund nicht kennt. |
| 7 | **Wiederholungen und Konfidenzintervalle** für VizWiz (z. B. 3 Läufe, Bootstrap) | n = 100 aus einem Lauf. Für die Arbeit ist ein Intervall aussagekräftiger als ein Mittelwert. |
| 8 | **Screenreader-Protokoll** (NVDA/JAWS) mit festen Aufgaben vor/nach | Automatische Prüfungen zeigen nicht, ob sich die Nutzung tatsächlich verbessert. |
| 9 | **Nutzerstudie** mit den Testpersonen (Zugangscodes, Nutzungszähler im Proxy) | Die Infrastruktur dafür steht: Store-Link, Codes je Testperson, Nutzung pro Tag. |

---

## 7. Grenzen der Aussagekraft

- **Benchmark:** Die AccessGuru-Annotationen entstanden mit axe 4.4, hier wird axe 4.10.3 verwendet. 1.120 von 3.376 Annotationen sind deshalb nicht zuordenbar und werden getrennt ausgewiesen.
- **Ähnlichkeitsmaß:** SBERT misst inhaltliche Nähe, nicht Korrektheit. Ein flüssiger, aber falscher Alt-Text kann ähnlich wirken. Deshalb die blinden Bewertungsbögen.
- **Stichproben:** VizWiz n = 100, Stabilität n = 20, AccessGuru-Bildfälle n = 6.
- **Modelle:** HuggingFace wählt den ausführenden Anbieter selbst. Ergebnisse können sich ändern, wenn Anbieter oder Modellversionen wechseln. Der KI-Check ist deshalb als wiederholbarer Test angelegt.
- **Offline-Seiten:** siehe Empfehlung 1.

---

## 8. Auslieferung und Betrieb

| Punkt | Stand |
|---|---|
| Chrome Web Store | v141.3 eingereicht am 8.12.2026, nicht gelistet, Herausgeber „AugmentAble“, Kategorie Bedienungshilfen |
| Proxy | `augmentable-proxy.augmentable.workers.dev`, Modell Qwen3-VL-30B über HuggingFace, umschaltbar auf Azure |
| Limits | 200 Modellaufrufe pro Code und Tag, 20.000 pro Monat; Cache-Treffer zählen nicht |
| Zugangscodes | `npm run code -- neu "Testperson 01"`, `liste`, `sperren`, `nutzung` |
| Webseite | augmentable.eu (Beta-Anmeldung, Paper, Datenschutz) |

---

## 9. Reproduzierbarkeit

| Was | Befehl / Ort |
|---|---|
| Testfälle | `npm test` (Windows: `PW_CHANNEL=chrome npm test`) |
| Erweiterung | `npm run test:extension` |
| Proxy | `npm run test:proxy` |
| KI-Check | GitHub → Actions → KI-Check → Run workflow |
| Volle Evaluation | GitHub → Actions → Evaluation → Run workflow (`script: both`, `ai: true`) |
| Store-Paket | `npm run build:store` |

| Lauf | Inhalt |
|---|---|
| 46724297190 (1.12.2026, Commit aa7f271) | volle Evaluation v140 ↔ v141.2 mit KI – Quelle der Abschnitte 4.1–4.5 |
| 48128977232 (8.12.2026, Commit df7421b) | Tests der eingereichten Version (29/29, 34/34, 14/14) |
| 48143070334 und 48143740752 (8.12.2026, Commits 48c08c4 / 45b68a1) | KI-Check mit echten Aufrufen, Erweiterung 36/36 – Quelle von 4.2 (KI-Check) |

Rohdaten (CSV, JSON, Bewertungsbögen) liegen jeweils unter *Artifacts* des Laufs.
