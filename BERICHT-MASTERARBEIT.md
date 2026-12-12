# AugmentAble – Bericht zu Evaluation, Tests und Auslieferung

Stand: 9. Dezember 2026 · Userscript/Erweiterung v141.6 (Chrome Web Store: v141.3 in Prüfung) · Repository `sarahmayrhofer/AugmentAble---test`

Dieser Bericht fasst zusammen, wie AugmentAble seit der ersten Evaluation weiterentwickelt, geprüft und ausgeliefert wurde. Alle Zahlen stammen aus der automatisierten Testumgebung dieses Repositorys und lassen sich über die angegebenen GitHub-Actions-Läufe nachvollziehen (Abschnitt 8). Hypothesen, Kennzahlen und Entscheidungsregeln wurden am 8.12.2026 **vor** der Hauptevaluation festgelegt (`studie/PRAEREGISTRIERUNG.md`).

---

## 1. Zusammenfassung

- **Präregistrierte Hypothesen** (maßgeblich ist die zurückgehaltene Testmenge, 174 Seiten): **7 von 11 bestätigt**, 3 nicht bestätigt, 1 nur berichtet. Nicht bestätigt sind H3 (neue Verstöße), H4 (Kontrast) und H5 (A/AA-Delta). Bei allen dreien liegt die Differenz zugunsten von v141 oder um 0, das Intervall ist auf 174 Seiten aber zu breit für die festgelegte Grenze. Auf allen 573 Seiten sind H4 und H5 erfüllt. Kein Ergebnis zeigt, dass v141 bei einer Hauptkennzahl schlechter ist (Abschnitt 4.0).
- **Weniger Schaden:** Warntexte im `title` sinken von 1,79 auf **0** je Seite, Verstöße des eigenen Panels von 2,32 auf 0,15 je Seite (seit v141.6 voraussichtlich 0). Überschriebene Namen sinken im Live-Netz von 4,67 auf 1,70 je Seite, offline (ohne Seitendynamik) von 2,69 auf **0,04** je Seite (1553 → 26 Elemente).
- **KI-Bildbeschreibung:** Auf 100 VizWiz-Fotos ist der KI-Text den menschlichen Beschreibungen so nah wie Menschen untereinander: Differenz **+0,019 [−0,003; +0,039]**, Äquivalenzgrenze −0,03 eingehalten. CIDEr-D: KI 0,806, Mensch 0,777. Deutsche Seiten bekommen deutsche Alt-Texte (20/20), die Stabilität zwischen zwei Läufen liegt bei 0,87.
- **Kontrast:** Alle 293 Fälle unter AA werden behoben, 0 verschlechtert (v140: 262 behoben, 25 verschlechtert). Seit v141.5 wird der tatsächlich gezeichnete Hintergrund verwendet. Damit sinken neue AA-Kontrastmeldungen von 0,51 auf 0,27 je Seite.
- **Recall gegen AccessGuru:** Nach axe sinkt er (20,1 % → 13,7 % auf der Testmenge). **Streng gemessen bleibt er gleich** (6,1 % → 6,0 %). Der Rückgang kommt daher, dass v141 keine Platzhalter-Namen wie „Button“ mehr setzt, die axe als behoben zählt.
- **Testqualität:** Die korrigierte Version besteht alle **35 Testfälle**, v140 besteht 7. Ein Mutationstest belegt, dass die Testfälle typische Fehler erkennen: Alle nicht äquivalenten Mutationen werden gefunden. Ein Ende-zu-Ende-Test läuft über den echten Proxy und das echte Modell, ohne Cache-Treffer.
- **Auslieferung:** Chrome-Erweiterung (Manifest V3), am 8.12.2026 im Chrome Web Store eingereicht (nicht gelistet). Testpersonen nutzen die KI über einen Proxy mit **Zugangscode**.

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
| Userscript (einzige Quelle der Logik) | Tampermonkey-Skript, v140 → v141.6 | `userscript/` |
| Chrome-Erweiterung | Manifest V3, aus dem Userscript erzeugt; `GM_*`-Funktionen werden auf `chrome.storage` und einen Service Worker abgebildet | `scripts/build-extension.mjs`, `extension/` |
| Proxy | Cloudflare Worker mit D1-Datenbank: Zugangscodes, Tages- und Monatslimit, Cache (nur Hash und Text, keine Bilder), Datenschutzseite | `proxy/` |
| Studienunterlagen | Präregistrierung, Interviewleitfaden, Screenreader-Protokoll, Handbewertung | `studie/` |

**Datenschutz:** Ohne KI verlässt nichts den Browser. Mit KI werden das verkleinerte Bild (max. 512 px) und ein kurzer Seitenkontext (max. 200 Zeichen) übertragen. Der Proxy speichert pro Code nur Zähler und im Cache einen SHA-256-Hash mit der erzeugten Beschreibung.

### Versionen

| Version | Wesentliche Änderungen |
|---|---|
| v140 | Stand der ersten Evaluation |
| v141 / v141.2 | Korrekturen K1–K10 nach dem Betreuer-Feedback (`BETREUER-FEEDBACK.md`), KI opt-in |
| v141.3 | Panel verschiebbar, Farben wie augmentable.eu, AAA-Kontrast; im Store eingereicht |
| v141.4 | Bereinigung von KI-Antworten mit mehreren Vorschlägen |
| v141.5 | Kontrast: Hintergrund wie gezeichnet (`elementsFromPoint`), auch aus Geschwister-Elementen wie Cookie-Dialogen; Submit-Buttons gelten als benannt (Mutationstest) |
| v141.6 | Panel gegen Seiten-CSS abgeschirmt (nach der Hauptevaluation, siehe 4.5) |

---

## 3. Methodik

### 3.1 Testarten

| # | Test | Was geprüft wird | Wann |
|---|---|---|---|
| 1 | **Testfälle je Kritikpunkt** | 35 kleine Seiten mit je einer erwarteten Eigenschaft (z. B. „Kontrast danach ≥ 4,5:1“, „vorhandener Name bleibt“), gegen v140 und v141 | jeder Push |
| 2 | **Mutationstest** | 15 absichtlich eingebaute typische Fehler; mindestens ein Testfall muss jeden erkennen | jeder Push |
| 3 | **Chrome-Erweiterung** | dieselben Testfälle mit der echten Erweiterung in Chromium, dazu Einstellungsseite, Sperre fremder Hosts, KI-Pfad (simuliert) | jeder Push |
| 4 | **Proxy** | 14 Fälle: Codes, Limits, Cache, Bereinigung, Azure-Umschaltung, Datenschutzseite | jeder Push |
| 5 | **KI-Check** | echte Aufrufe an jedes Modell der Ersatzkette mit Prüfung der Brauchbarkeit; Ende-zu-Ende über den echten Proxy mit eigenem CI-Zugangscode: je Lauf ein neues Bild (Cache-Fehlschlag, Modell wird wirklich gefragt), dann dasselbe Bild (Cache-Treffer), dann falscher Code (401) | manuell / bei Modelländerung |
| 6 | **Volle Evaluation** | AccessGuru-Seiten vorher/nachher mit axe-core 4.10.3; Recall gegen die annotierten Verstöße; VizWiz (n = 100, zwei Läufe) | manuell |
| 7 | **Modellvergleich** | dieselbe VizWiz-Stichprobe mit jedem Ersatzmodell | manuell |
| 8 | **Mit Menschen** | Handbewertung, Screenreader-Protokoll, Interviews mit blinden und sehbeeinträchtigten Nutzer:innen (`studie/`) | vorbereitet, noch nicht durchgeführt |

### 3.2 Statistik und Datenaufteilung

- **Gepaart je Seite:** v140 und v141 laufen auf denselben Seiten. Verglichen wird die Differenz je Seite.
- **Intervalle:** 95-%-Bootstrap über Seiten (Cluster = Seite), 2000 Ziehungen, Seed 7. Für VizWiz wird über Bilder gebootstrappt.
- **Testmenge:** 30 % der Seiten, fest über einen Hash des Dateinamens (`scripts/paired.mjs`). Ab dem 8.12.2026 wird an diesen Seiten nicht mehr entwickelt. Maßgeblich für die Hypothesen ist die Testmenge, die Gesamtmenge wird ergänzend berichtet.
- **Zwei axe-Versionen:** Die AccessGuru-Annotationen entstanden mit axe 4.4. Deshalb wird jede Annotation zusätzlich mit axe 4.4.3 zugeordnet, und beide Recall-Werte werden berichtet.
- **Bildbeschreibung:** SBERT-Ähnlichkeit (all-MiniLM-L6-v2) zu den 5 menschlichen Beschreibungen. Als Obergrenze dient die Ähnlichkeit eines Menschen zu den anderen 4. Dazu CIDEr-D, die übliche Metrik für VizWiz-Captions. Für einen fairen Vergleich werden KI und Mensch dabei gegen dieselben 4 Referenzen bewertet (leave-one-out).

---

## 4. Ergebnisse

Quelle, soweit nicht anders angegeben: präregistrierte Hauptevaluation vom 9.12.2026 (Lauf 48186319442, v140 gegen v141.5, KI an, Netz live, 573 auswertbare Seiten, davon 174 in der Testmenge).

### 4.0 Präregistrierte Hypothesen

Bewertet auf der Testmenge (n = 174 Seiten), Differenz v141 − v140 [95-%-Intervall].

| Nr | Hypothese | Ergebnis Testmenge | Regel | Urteil | alle 573 Seiten |
|---|---|---|---|---|---|
| H1 | weniger überschriebene Namen | −2,80 [−4,91; −1,22] je Seite | Intervall < 0 | **bestätigt** | −2,97 [−4,70; −1,68] |
| H2 | keine Warntexte im `title` | v141: 0,00 | = 0 | **bestätigt** | 0,00 |
| H3 | nicht mehr neue Verstöße (ohne AA→AAA) | +0,57 [−1,03; +3,02] | obere Grenze ≤ 0,5 | **nicht bestätigt** (zu unpräzise) | +0,20 [−1,21; +1,56] |
| H4 | keine neuen AA-Kontrastverstöße | −0,06 [−0,42; +0,25] | obere Grenze ≤ 0,05 | **nicht bestätigt** (zu unpräzise) | −0,23 [−0,49; −0,02], erfüllt |
| H5 | mindestens so viele A/AA-Verstöße behoben | −2,40 [−6,34; +0,56] | obere Grenze ≤ 0 | **nicht bestätigt** (knapp) | −5,61 [−8,61; −2,91], erfüllt |
| H6 | strenger Recall unverändert | −0,1 P. [−0,6; +0,3] | Intervall enthält 0 oder > 0 | **bestätigt** | −0,1 P. [−0,4; +0,1] |
| H7 | KI so nah an Menschen wie Menschen untereinander (SBERT) | +0,019 [−0,003; +0,039] | untere Grenze ≥ −0,03 | **bestätigt** | – |
| H8 | dasselbe mit CIDEr-D | KI 0,806 [0,664; 0,948], Mensch 0,777; Differenz [−0,123; +0,173] | nur berichtet | **kein Unterschied nachweisbar** | – |
| H9 | Alt-Text in der Sprache der Seite | 20/20 | ≥ 19/20 | **bestätigt** | – |
| H10 | KI stabil | 0,872 [0,849; 0,893], n = 100 | Mittel ≥ 0,7 | **bestätigt** | – |
| H11 | Zuordnung mit axe 4.4 ändert H6 nicht; mehr Annotationen zuordenbar | strenger Recall −0,5 P. [−1,4; +0,4]; zuordenbar 1398 statt 2446 | gleiche Aussage und mehr zuordenbar | **teilweise**: gleiche Aussage, aber *weniger* zuordenbar | – |

**Deutung:**
- H3–H5 sind nicht widerlegt. Die Punktschätzer liegen bei H4 und H5 zugunsten von v141, bei H3 nahe 0. Auf 174 Seiten sind die Intervalle aber breiter als die vorab gewählten Grenzen. Die Grenzen waren für diese Stichprobengröße streng gewählt. Das ist ein Befund über die Teststärke, kein Hinweis auf Schaden.
- H11: axe 4.4.3 findet auf den heutigen Seiten weniger annotierte Elemente wieder als axe 4.10.3. Die Annahme, dass die ältere Version besser passt, trifft nicht zu. Die Schlussfolgerung zum strengen Recall bleibt mit beiden Versionen gleich.
- **Offline-Lauf** (Lauf 48273217094, präregistriert als Ergänzung, 578 Seiten, Testmenge 175): gleiche Urteile für H1, H2 und H6. H1 wird deutlicher: −3,02 [−5,09; −1,45], v141 nur noch 0,10 überschriebene Namen je Seite. H3 bleibt unpräzise (+0,09 [−0,51; +0,77]), H5 ebenfalls (−0,57 [−2,63; +1,25]). **H4 fällt offline ungünstiger aus:** v140 erzeugt auf der Testmenge keine neuen AA-Kontrastverstöße, v141 0,13 je Seite (+0,13 [0,00; +0,34]). Über alle Seiten sind beide gleich (0,07 je Seite). Eine mögliche Ursache (ungeprüft): Offline fehlen Hintergrundbilder, sodass v141 Farben gegen einen Hintergrund berechnet, der online nicht so aussieht. Ganz frei von Kontrast-Verschlechterungen ist v141 damit nicht. Die Testmenge wird dafür nicht angesehen (Präregistrierung); eine Analyse ist nur an der Entwicklungsmenge zulässig.
- **Nicht präregistriert, explorativ:** Das gesamte axe-Delta (alle Regeln, auch AAA und Best Practice) ist auf der Testmenge schlechter (+4,03 [+1,48; +7,90]). Auf A/AA beschränkt ist es besser. Der Unterschied entsteht in den AAA- und Best-Practice-Regeln, vor allem durch Texte, die nach der Korrektur AA erfüllen und deshalb erst unter der AAA-Regel gemeldet werden (4.3). Eine Aufschlüsselung je Regel auf der Testmenge steht noch aus.

### 4.1 Testfälle und Mutationstest

| Version | Testfälle bestanden |
|---|---|
| v140 | 7/35 |
| v141.6 | **35/35** |

Die Testfälle decken die Kritikpunkte K1–K10 ab: Kontrast auf dunklem Grund und mit Hintergrund in Eltern- oder Geschwister-Elementen, Warntext im `title`, Platzhalter-Namen, überschriebene Namen, `aria-label` auf `<a>` ohne `href`, versteckte SVG-Links, falsches `lang`, Absturz bei ungewöhnlichen IDs, KI ohne Zustimmung (auch mit gespeichertem Key), Vorschlagslisten der KI und Barrieren im eigenen Panel, auch auf Seiten mit globalem CSS.

**Mutationstest** (`npm run test:mutation`): 15 Mutationen bauen je einen typischen Fehler ein, zum Beispiel „Kontrastschwelle 3 statt 4,5“, „nur Elternkette als Hintergrund“, „KI ohne Zustimmung“, „falsche Sprache im Prompt“, „vorhandenes `title` ignorieren“ oder „Panel ohne CSS-Schutz“. Eine Mutation ist äquivalent: Sie ändert das Verhalten nicht und wird nicht gezählt. Alle übrigen **14 von 14** werden erkannt (Lauf 48274689988). Zwei Lücken hat der Mutationstest gefunden und durch neue Testfälle geschlossen: „Submit-Button neben Text“ (dabei wurde ein echter Fehler gefunden) und „Key gespeichert, KI aus“.

### 4.2 KI-Bildbeschreibung

**VizWiz, Standardmodell Qwen3-VL-30B** (n = 100, alle 100 Bilder zweimal ohne Cache):

| Kennzahl | Wert | Einordnung |
|---|---|---|
| beschrieben | 100/100 | |
| SBERT KI ↔ Menschen | 0,576 [0,551; 0,600] | Mensch ↔ Mensch: 0,557 [0,535; 0,580] |
| Differenz KI − Mensch (gepaart je Bild) | +0,019 [−0,003; +0,039] | äquivalent (H7) |
| CIDEr-D | 0,806 [0,664; 0,948] | Mensch gegen dieselben 4 Referenzen: 0,777 |
| Stabilität (Lauf 1 ↔ Lauf 2) | 0,872 [0,849; 0,893] | 1,0 = identisch |
| deutsche Seite → deutscher Alt-Text | 20/20 | v140: 0/20 (Prompt fest englisch) |
| Länge (Median) / über 125 Zeichen | 82 Zeichen / 2 | |
| beginnt mit „Image of …“ | 0 | |

**Modellvergleich** (Lauf 48186325598, gleiche Stichprobe):

| Modell | beschrieben | SBERT [95 %] | KI − Mensch | CIDEr-D | deutsch auf de-Seite |
|---|---|---|---|---|---|
| Qwen/Qwen3-VL-30B-A3B-Instruct (Standard) | 100/100 | 0,579 [0,555; 0,602] | +0,022 [+0,002; +0,040] | 0,802 | 20/20 |
| google/gemma-4-26B-A4B-it | 100/100 | 0,567 [0,543; 0,592] | +0,010 [−0,010; +0,028] | 0,628 | 20/20 |
| google/gemma-3-27b-it (derzeit 1. Ersatz) | 100/100 | 0,533 [0,504; 0,562] | −0,024 [−0,049; −0,001] | 0,777 | 17/20 |

Ein Vorlauf mit Kimi-K3.1 beschrieb nur 18/100 Bilder. Auf dieser Grundlage wäre **gemma-4 der bessere erste Ersatz**: gleich gute SBERT-Werte, 20/20 deutsch. Seine CIDEr-Werte sind niedriger, weil seine Texte länger sind (Median 94 Zeichen), und CIDEr bevorzugt kurze Texte. gemma-3 liegt bei SBERT knapp unter der menschlichen Obergrenze und liefert nur nach Bereinigung brauchbare Texte (Vorschlagslisten, siehe 5).

**Ende-zu-Ende über den echten Proxy** (KI-Check, Lauf 48169504271): neues Bild beschrieben (Cache-Fehlschlag), dasselbe Bild aus dem Cache, falscher Code abgelehnt. Insgesamt 40/40 Prüfungen.

**Auf echten Seiten** (live): Die KI ersetzt nichtssagende Alt-Texte wie Dateinamen („Regional Councils.jpg“) oder „Logo“ durch Beschreibungen. Das ist beabsichtigt, wird in 4.5 aber als „überschriebener Name“ mitgezählt. Ob diese Beschreibungen auf echten Seiten passen, misst bisher nur der Vergleich mit 6 Expertenkorrekturen (Ähnlichkeit 0,48–0,94). Die Handbewertung steht aus.

### 4.3 Kontrast

| | v140 | v141 |
|---|---|---|
| Fälle unter AA behoben | 262 | **293** (alle) |
| verschlechtert | 25 | **0** |
| neue AA-Kontrastmeldungen je Seite (alle Seiten) | 0,51 | **0,27** (−0,23 [−0,49; −0,02]) |

v141 bestimmt den Hintergrund so, wie er gezeichnet wird (`elementsFromPoint`). Das schließt Transparenz und Hintergründe aus Geschwister-Elementen ein. Auf dunklem Grund hellt v141 auf, statt abzudunkeln. Die Änderung in v141.5 folgte einer Fehleranalyse der 71 neuen AA-Meldungen aus dem Vorlauf: 26 davon waren Knöpfe im Google-Cookie-Dialog, deren Farbe in einem darunterliegenden Geschwister-Element steckt.

**Nebenwirkung:** Texte, die vorher AA verfehlten und nachher AA erfüllen, meldet axe danach unter der AAA-Regel `color-contrast-enhanced`. Deshalb werden „neue Verstöße“ ohne diese Aufrücker gezählt (H3).

### 4.4 AccessGuru: Recall und Präzision

| Kennzahl (Testmenge) | v140 | v141 | Differenz [95 %] |
|---|---|---|---|
| Recall (axe 4.10) | 20,1 % | 13,7 % | −6,4 P. [−9,5; −3,6] |
| Recall streng (nur inhaltlich belegte Namen) | 6,1 % | 6,0 % | −0,1 P. [−0,6; +0,3] |
| Recall, Zuordnung mit axe 4.4 | 11,7 % | 7,9 % | −3,8 P. [−7,3; −0,7] |
| Recall streng, Zuordnung mit axe 4.4 | 1,6 % | 1,2 % | −0,5 P. [−1,4; +0,4] |

| Kennzahl (alle Seiten) | v140 | v141 |
|---|---|---|
| Präzision gesetzter Labels: streng / großzügig | 53,9 % / 61,7 % | 38,0 % / 100 % |
| semantische Fälle: verändert / näher an Experten / weiter weg | 8 / 2 / 4 | 0 / 0 / 0 |

**Deutung:** Der Recall nach axe sinkt, weil v140 viele Elemente mit Platzhaltern wie „Button“ oder „Link“ benennt. axe zählt das als behoben, Screenreader-Nutzer:innen gewinnen dadurch aber keine Information. Im AccessGuru-Sinn entsteht damit sogar eine neue semantische Violation. Der strenge Recall bleibt gleich (H6). Absolut ist er mit 6 % niedrig: Beide Versionen beheben nur einen kleinen Teil der annotierten Verstöße inhaltlich.

**Offene Schwäche:** v141 benennt Buttons und Links teilweise aus CSS-Klassennamen (`btn-close` → „btn close“). Die großzügige Präzision von 100 % setzt voraus, dass diese Namen korrekt sind. Die echte Präzision kann nur die Handbewertung zeigen (`studie/HANDBEWERTUNG.md`).

### 4.5 Schäden und Nebenwirkungen

| Kennzahl (alle Seiten) | v140 | v141 | Differenz je Seite [95 %] |
|---|---|---|---|
| `title` mit Warntext | 1,79 je Seite (1025) | **0** | −1,79 [−2,28; −1,36] |
| vorhandene Namen überschrieben oder entfernt | 4,67 je Seite (2675) | 1,70 je Seite (974) | −2,97 [−4,70; −1,68] |
| `lang` gesetzt / davon falsche Sprache | 48 / 2 | 32 / 1 | |
| `aria-label` auf `<a>` ohne `href` | 275 | 0 | |
| Verstöße des eingeblendeten Panels | 2,32 je Seite (1334) | 0,15 je Seite (86) | −2,17 [−2,24; −2,11] |
| Seiten mit Skriptabsturz | 1 | 0 | |

**Überschriebene Namen im Live-Netz:** Von den 974 Fällen bei v141 stammen 711 von drei Seiten (npr.org, samsung.com, lenovo.com), die ihren Inhalt nach dem Laden selbst umbauen. Dort verschwinden unter v140 fast gleich viele Namen (713). Das ist Seitendynamik, nicht Skriptwirkung. Weitere 97 sind Dateinamen oder Platzhalter-Alt-Texte, die die KI beabsichtigt ersetzt (4.2). Durch das Skript gesetzte `aria-label` oder versteckte SVGs verursachen 15 Fälle. Die übrigen rund 150 verteilen sich auf wenige Seiten, darunter Karussells, die zwischen den Messungen weiterlaufen. Sie wurden nicht einzeln geprüft. Der gepaarte Vergleich ist von der Seitendynamik nicht verzerrt, weil sie beide Versionen gleich trifft. Der Offline-Lauf (Lauf 48273217094) bestätigt das: Ohne Live-Inhalte sinken überschriebene Namen von **1553 auf 26** (2,69 → 0,04 je Seite, −2,64 [−3,48; −1,89]). Auch die Panel-Verstöße sind offline fast null (10 Elemente, vor v141.6).

**Panel:** Die 86 Meldungen betreffen 11 Seiten, deren globales CSS (z. B. `div { background: … }`, `span { color: … }`) ins Panel durchschlägt. Der Einzeltestfall konnte das nicht zeigen, weil seine Seite kein solches CSS hat. v141.6 schirmt das Panel ab. Der neue Testfall `k10-panel-seiten-css` schlägt ohne die Änderung mit 10 Verstößen fehl und besteht mit ihr. Diese Änderung erfolgte nach der präregistrierten Auswertung und ist dort protokolliert.

### 4.6 Erweiterung und Proxy

| Test | Ergebnis |
|---|---|
| Testfälle (Push-CI, Commit e15f692, v141.6) | 35/35 (v140: 7/35) |
| Mutationstest (Push-CI, Commit e15f692) | 14/14 erkannt, 1 äquivalent |
| Erweiterung in Chromium (Push-CI, Commit e15f692) | 40/40 |
| Proxy | 14/14 |
| Ende-zu-Ende über den echten Proxy (KI-Check) | 40/40, Cache-Fehlschlag und Cache-Treffer getrennt geprüft |
| Testperson (eigener Code) | 2 Bilder beschrieben, Anfragen im Proxy protokolliert |

---

## 5. In dieser Phase gefundene und behobene Probleme

| Problem | Gefunden durch | Behebung |
|---|---|---|
| gemma-3 liefert „Here are a few alt text options … Option 1 …“ als Alt-Text | KI-Check | `cleanAlt()` (v141.4), Testfall `k9-mehrere-vorschlaege` |
| KI-Check wertete solche Antworten als „erfolgreich“ | Durchsicht der Rohantworten | KI-Check prüft jetzt die Brauchbarkeit |
| 71 neue AA-Kontrastmeldungen, 26 davon im Google-Cookie-Dialog | Fehleranalyse (Entwicklungsmenge) | Hintergrund über `elementsFromPoint` (v141.5), Testfall `k1-hintergrund-geschwister` |
| Submit-Button neben Text übernahm den Nachbartext als Namen | Mutationstest | Submit/Reset gelten als benannt (v141.5), Testfall `k2-submit-neben-text` |
| Panel-Kontrast auf Seiten mit globalem CSS | Hauptevaluation | Panel abgeschirmt (v141.6), Testfall `k10-panel-seiten-css` |
| Harness brach auf 9 Seiten ab (`reading 'startsWith'`) | Evaluation | Harness liest `title` als Attribut; Smoke-Test „Seiten-Evaluation ohne Abbruch“ |
| Auswertung brach ab („ci is not defined“) | Evaluation | Dateien mit Windows-Zeilenenden wurden beim Patchen nicht verändert; behoben |
| Proxy-Test wäre auch mit einem Cache-Treffer bestanden | kritische Durchsicht | je Lauf ein neues Bild; Cache-Status aus dem Header `X-AugmentAble-Cache` |

---

## 6. Kritische Einordnung

### 6.1 Was nach der kritischen Durchsicht umgesetzt wurde

| Einwand | Umsetzung |
|---|---|
| Kennzahlen wurden nach Kenntnis der Ergebnisse gewählt | Präregistrierung mit Entscheidungsregeln vor dem Hauptlauf; Änderungen danach protokolliert |
| Entwickelt und gemessen auf denselben Seiten | zurückgehaltene Testmenge (30 %) |
| Nur Mittelwerte, keine Unsicherheit | gepaarter Bootstrap je Seite, Intervalle für alle Hauptkennzahlen und VizWiz |
| Benchmark mit anderer axe-Version annotiert | zusätzliche Zuordnung mit axe 4.4.3 |
| Nur ein selbst gewähltes Ähnlichkeitsmaß | zusätzlich CIDEr-D, fair gegen dieselben Referenzen wie der Mensch |
| Testfälle selbst geschrieben, Empfindlichkeit unbekannt | Mutationstest |
| Proxy-Test könnte nur den Cache prüfen | Cache-Fehlschlag und -Treffer getrennt |
| Ersatzmodelle ungeprüft | Modellvergleich auf derselben Stichprobe |
| Wirkung der KI auf echten Seiten nicht gemessen (offline) | Hauptlauf im Live-Netz, Offline-Lauf ergänzend |

### 6.2 Was offen bleibt

1. **Keine vollständig unberührte Testmenge.** Die Testmenge wurde erst am 8.12.2026 festgelegt. In früheren Entwicklungsphasen waren alle Seiten sichtbar, auch die der heutigen Testmenge. Ein Teil der Korrekturen (v141 bis v141.4) entstand also mit Kenntnis dieser Seiten. Erst ab v141.5 ist die Trennung sauber.
2. **axe ist der Maßstab, nicht die Nutzung.** axe misst Regeln. Ob ein Name hilft, zeigt erst die Handbewertung. Die Bögen sind vorbereitet (`rating_sheet.csv`, `manual_review_sample.csv`, `studie/HANDBEWERTUNG.md`), aber noch nicht ausgefüllt. Das ist die wichtigste offene Zahl, vor allem für die Präzision der aus CSS-Klassen geratenen Namen.
3. **Bildqualität nur indirekt gemessen.** SBERT und CIDEr messen Nähe zu menschlichen Texten, nicht Korrektheit. Ein flüssiger, aber falscher Alt-Text kann gut abschneiden. VizWiz-Fotos sind zudem keine Webseitenbilder.
4. **Anbieter-Drift.** HuggingFace wählt den ausführenden Anbieter selbst, und Modelle werden ohne Ankündigung abgeschaltet (aya-vision: HTTP 400). Die Ergebnisse gelten für den Messzeitpunkt. Der KI-Check und der Modellvergleich sind deshalb wiederholbar angelegt.
5. **Synthetische Testfälle.** Die 35 Testfälle sind von der Autorin selbst gebaute Minimalseiten. Der Mutationstest zeigt, dass sie typische Fehler finden, aber nicht, dass sie alle relevanten Fehler abdecken.
6. **Keine Screenreader-Automatisierung.** Was NVDA oder JAWS tatsächlich vorlesen, wird nur über den berechneten zugänglichen Namen angenähert. Ein Protokoll für die manuelle Prüfung liegt vor (`studie/SCREENREADER-PROTOKOLL.md`).
7. **Kein Vergleich mit anderen Werkzeugen.** Verglichen wird nur v140 mit v141, nicht mit Overlays oder anderen Forschungsprototypen.
8. **Teststärke.** Auf 174 Seiten sind manche Intervalle breiter als die vorab gewählten Grenzen (H3–H5). Mehr Seiten oder weniger strenge Grenzen hätten andere Urteile ergeben. Nachträglich angepasst wurden die Grenzen nicht.
9. **Live-Netz.** Seiten ändern sich zwischen den Messungen. Der gepaarte Vergleich gleicht das aus, absolute Zahlen (z. B. 974 überschriebene Namen) sind aber nur mit Einordnung lesbar (4.5).
10. **Interessenkonflikt und KI-gestützte Entwicklung.** Entwicklung, Testfälle und Auswertung stammen von derselben Person, unterstützt durch einen KI-Assistenten. Präregistrierung, öffentlicher Code und reproduzierbare Läufe sollen das prüfbar machen. Eine unabhängige Bewertung ersetzen sie nicht.
11. **Nutzerstudie fehlt.** Ob AugmentAble die Nutzung tatsächlich erleichtert, können nur blinde und sehbeeinträchtigte Nutzer:innen beantworten. Ein halbstrukturierter Interviewleitfaden mit SUS liegt vor (`studie/INTERVIEWLEITFADEN.md`). Die Infrastruktur mit Store-Link, Zugangscodes je Testperson und Nutzungszähler steht.

### 6.3 Nächste Schritte, nach Priorität

| Prio | Schritt | Warum |
|---|---|---|
| 1 | Handbewertung durchführen (zwei Bewertende, Übereinstimmung berichten) | Präzision der Namen und Korrektheit der Alt-Texte auf echten Seiten |
| 2 | Interviews mit 5–8 Screenreader-Nutzer:innen | einzige direkte Aussage zur Nützlichkeit |
| 3 | Ersatzkette auf Qwen3-VL → gemma-4 → gemma-3 umstellen, aya entfernen | Modellvergleich (4.2) |
| 4 | neue AA-Kontrastmeldungen offline an der Entwicklungsmenge analysieren; axe-Delta je Regel aufschlüsseln | H4 offline ungünstiger; explorativer Befund in 4.0 |
| 5 | Screenreader-Protokoll (NVDA) mit festen Aufgaben vor/nach | ergänzt die berechneten Namen |

---

## 7. Auslieferung und Betrieb

| Punkt | Stand |
|---|---|
| Chrome Web Store | v141.3 eingereicht am 8.12.2026, nicht gelistet, Kategorie Bedienungshilfen; v141.6 folgt nach der Freigabe |
| Proxy | `augmentable-proxy.augmentable.workers.dev`, Modell Qwen3-VL-30B über HuggingFace, umschaltbar auf Azure |
| Limits | 200 Modellaufrufe pro Code und Tag, 20.000 pro Monat; Cache-Treffer zählen nicht |
| Zugangscodes | `npm run code -- neu "Testperson 01"`, `liste`, `sperren`, `nutzung` |
| Webseite | augmentable.eu |

---

## 8. Reproduzierbarkeit

| Was | Befehl / Ort |
|---|---|
| Testfälle | `npm test` (Windows: `PW_CHANNEL=chrome npm test`) |
| Mutationstest | `npm run test:mutation` |
| Erweiterung / Proxy | `npm run test:extension`, `npm run test:proxy` |
| Gepaarte Auswertung | `npm run paired` (nach einer Evaluation) |
| KI-Check, Evaluation, Modellvergleich | GitHub → Actions → jeweiliger Workflow → Run workflow |

| Lauf | Inhalt |
|---|---|
| 48186319442 (9.12.2026, Commit db1a9ed) | präregistrierte Hauptevaluation v140 ↔ v141.5, KI an, live – Quelle von Abschnitt 4 |
| 48273217094 (9.12.2026, Commit db1a9ed) | dieselbe Evaluation offline (ergänzend): überschriebene Namen 1553 → 26 |
| 48186325598 (9.12.2026) | Modellvergleich Qwen3-VL, gemma-4, gemma-3 |
| 48274689988 (9.12.2026, Commit e15f692) | Push-CI v141.6: Testfälle 35/35, Mutationstest 14/14, Erweiterung 40/40, Proxy 14/14 |
| 48169504271 (8.12.2026) | KI-Check mit Ende-zu-Ende über den echten Proxy |
| 46724297190 (1.12.2026) | frühere Evaluation v140 ↔ v141.2 (vor der Präregistrierung) |

Rohdaten (CSV, JSON, Bewertungsbögen, `PAIRED.md`, `COMPARE.md`) liegen jeweils unter *Artifacts* des Laufs.
