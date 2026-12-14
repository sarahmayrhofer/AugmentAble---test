# AugmentAble – Testumgebung und Evaluation

AugmentAble v141.7 (Userscript und Chrome-Erweiterung), Repository `sarahmayrhofer/AugmentAble---test`

Dieser Bericht beschreibt die Testumgebung von AugmentAble und ihre Ergebnisse. Alle Zahlen stammen aus automatisierten, öffentlich nachvollziehbaren GitHub-Actions-Läufen (Abschnitt 8). Hypothesen, Kennzahlen und Entscheidungsregeln sind vorab festgelegt (`studie/PRAEREGISTRIERUNG.md`).

## 1. Zusammenfassung

AugmentAble ist eine Browser-Erweiterung, mit der blinde und sehbeeinträchtigte Menschen Barrieren auf fremden Webseiten selbst abmildern: Kontrast, fehlende Namen von Bedienelementen und eingebetteten Inhalten, gesperrter Zoom, Sprache der Seite, Landmarks und, nach ausdrücklicher Zustimmung, KI-Bildbeschreibungen. Verglichen wird die aktuelle Version v141 mit der Ausgangsversion v140.

Die Testumgebung hat sieben automatisierte Ebenen, von 40 Testfällen über einen Mutationstest bis zur gepaarten Evaluation auf rund 575 Seiten des AccessGuru-Benchmarks und 100 Fotos aus VizWiz. Dazu kommen ein präregistrierter Auswertungsplan, eine zurückgehaltene Testmenge und Bootstrap-Intervalle. Interviews mit Screenreader-Nutzer:innen bilden die achte, qualitative Ebene.

Von 11 präregistrierten Hypothesen sind auf der Testmenge 6 live und offline bestätigt, 2 weitere nur live; 1 ist nicht bestätigt (vereinzelte neue Kontrastmeldungen), 1 teilweise, 1 wird nur berichtet. Eine nachträgliche Holm-Korrektur ändert kein Urteil. v141 setzt keine vorgelesenen Warntexte mehr und überschreibt kaum noch vorhandene Namen (offline 0,05 statt 2,69 je Seite). Alle 293 Kontrastfälle unter AA werden behoben. Die KI-Beschreibungen sind den menschlichen so ähnlich wie Menschen untereinander.

Bezogen auf alle annotierten Verstöße behebt AugmentAble inhaltlich nur einen kleinen Teil (strenger Recall rund 10 %, v140 rund 7 %), weil es Strukturfehler bewusst nicht behandelt. Bei den Barrieren, für die es gebaut ist, behebt v141 rund 40 % inhaltlich belegt, etwa doppelt so viel wie v140 (Testmenge: live 40,2 % gegen 18,9 %, offline 39,2 % gegen 20,3 %). Ob es die Nutzung erleichtert, beantworten die geplanten Interviews.

## 2. Gegenstand und Abgrenzung

AugmentAble verändert Webseiten im Browser der Nutzer:innen. Technisch gehört es damit zur Klasse der Overlays. Overlays stehen in der Barrierefreiheits-Community zu Recht in der Kritik. Sie werden von Website-Betreibern eingebunden, versprechen rechtliche Konformität und greifen oft in die Bedienung von Hilfstechnologien ein.

AugmentAble unterscheidet sich davon in drei Punkten:

| | typisches Overlay | AugmentAble |
|---|---|---|
| Wer setzt es ein | Betreiber der Website, für alle Besucher:innen | die Nutzerin selbst, nur in ihrem Browser |
| Versprechen | Konformität mit WCAG, EAA oder ADA | keines: Selbsthilfe bei konkreten Barrieren; ersetzt keine barrierefreie Website |
| Eingriff | häufig eigene Bedienmodi, Eingriff in Screenreader | nur fehlende Information ergänzen; vorhandene Namen bleiben unverändert (H1); KI nur nach Zustimmung |

Die Kernanforderung an die Testumgebung leitet sich daraus ab: AugmentAble darf nichts verschlechtern, was die Seite oder der Screenreader bereits richtig macht. Deshalb misst die Testumgebung Schäden mindestens so genau wie Verbesserungen.

## 3. System und Datenschutz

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
| Userscript (einzige Quelle der Logik) | Tampermonkey-Skript | `userscript/` |
| Chrome-Erweiterung | Manifest V3, aus dem Userscript erzeugt | `scripts/build-extension.mjs`, `extension/` |
| Proxy | Cloudflare Worker mit D1-Datenbank: Zugangscodes, Limits, Cache | `proxy/` |
| Studienunterlagen | Präregistrierung, Interviewleitfaden, Screenreader-Protokoll, Handbewertung | `studie/` |

Datenschutz:
- Ohne KI verlässt nichts den Browser.
- Mit KI werden das verkleinerte Bild (höchstens 512 px) und ein kurzer Seitenkontext (höchstens 200 Zeichen) übertragen.
- Proxy: Er speichert je Code nur Zähler, im Cache außerdem einen SHA-256-Hash des Bildes mit der erzeugten Beschreibung. Bilder und Seitenadressen speichert er nicht.
- Anbieter: HuggingFace leitet die Anfrage an einen Inferenzanbieter weiter, den es selbst wählt. Für sensible Umgebungen ist der Proxy auf Azure OpenAI mit EU-Rechenzentrum umschaltbar.
- Zustimmung: Die KI ist standardmäßig aus. Die Zustimmung ist jederzeit widerrufbar, und dekorative Bilder werden nicht gesendet.
- Die Datenschutzerklärung liegt unter `https://augmentable-proxy.augmentable.workers.dev/datenschutz`.

## 4. Testumgebung

### 4.1 Ebenen

| # | Ebene | Frage | Orakel (woher die Erwartung kommt) | Ausführung |
|---|---|---|---|---|
| 1 | Testfälle je Kritikpunkt (40) | Erfüllt v141 jede Anforderung aus der Betreuer-Kritik K1–K10 und die Zusatzfunktionen? | WCAG-Kontrastformel, Accessible-Name-Berechnung des Browsers, axe-core, Kritikpunkte des Betreuers | jeder Push |
| 2 | Mutationstest (18 Mutationen) | Erkennen die Testfälle typische Fehler? | eingebaute Fehler müssen mindestens einen Testfall brechen | jeder Push |
| 3 | Chrome-Erweiterung | Verhält sich die ausgelieferte Erweiterung wie das Skript? | dieselben 40 Testfälle, dazu Einstellungen, Host-Sperre, KI-Pfad | jeder Push |
| 4 | Proxy (14 Fälle) | Codes, Limits, Cache, Bereinigung, Datenschutzseite | Spezifikation des Proxys | jeder Push |
| 5 | KI-Check | Liefern alle Modelle der Ersatzkette brauchbare Alt-Texte? Funktioniert der Weg Erweiterung → Proxy → Modell? | Formatregeln (ein Satz, ≤ 125 Zeichen, keine Listen); je Lauf ein neues Bild, damit das Modell wirklich gefragt wird, dann Cache-Treffer, dann falscher Code | manuell, bei Modelländerung |
| 6 | Volle Evaluation | Wirkung auf echten Seiten und Bildern | axe-core 4.10.3 und 4.4.3, AccessGuru-Expertenannotationen, VizWiz-Beschreibungen von Menschen | manuell; live und offline |
| 7 | Modellvergleich | Welche Modelle eignen sich als Ersatz? | wie 6, gleiche Stichprobe | manuell |
| 8 | Interviews mit Screenreader-Nutzer:innen | Erleichtert AugmentAble die Nutzung? Wem vertrauen die Nutzer:innen? | die Nutzer:innen selbst | geplant (`studie/INTERVIEWLEITFADEN.md`) |

Die Erwartungen der Ebenen 1–7 stammen aus Quellen außerhalb des Codes: WCAG, Browser, axe-core von Deque, Expertenannotationen, menschliche Bildbeschreibungen und die Kritikpunkte des Betreuers. Ebene 2 prüft, ob die Testfälle Fehler tatsächlich finden.

### 4.2 Daten

| Datensatz | Herkunft | Umfang | Verwendung |
|---|---|---|---|
| AccessGuru | Benchmark der Universität Stuttgart (DaRUS): Snapshots realer Webseiten mit annotierten Verstößen (Syntax, Layout, Semantik) und Expertenkorrekturen | ca. 575 auswertbare Seiten, 3.432 annotierte Verstöße, 55 semantische Fälle | Recall, Schäden, Kontrast, Laufzeit |
| VizWiz Captions | Fotos, die blinde Menschen aufgenommen haben, mit je 5 Beschreibungen von Menschen (Gurari et al., 2020) | feste Stichprobe n = 100 (Seed 42), davon 20 mit deutscher Seite | Qualität und Sprache der KI-Beschreibungen |
| Testfälle | eigene Minimalseiten, je eine Anforderung | 40 | Regression, Mutationstest |

Netz: Jede Seite läuft zweimal. *live* lädt Bilder und CSS aus dem Netz, damit die KI und der echte Hintergrund wirksam sind. *offline* blockiert Netzanfragen und ist deshalb stabil, ohne Seitendynamik.

### 4.3 Kennzahlen

| Kennzahl | Definition |
|---|---|
| Recall (axe) | Anteil der annotierten Verstöße, die axe nach dem Skript nicht mehr meldet |
| Recall streng | wie oben, aber nur, wenn alle gesetzten Namen aus einer inhaltlichen Quelle stammen (sichtbarer Text, `title`, Label, Alt-Text). Ein Platzhalter wie „Button“ zählt nicht als Behebung. |
| überschriebene Namen | Elemente, die vorher einen zugänglichen Namen hatten und nachher einen anderen oder keinen |
| Warntexte im `title` | Diagnosetexte („⚠ …“), die im `title` landen und dann vorgelesen werden |
| neue Verstöße | axe-Meldungen nachher, die vorher nicht da waren. Nicht mitgezählt werden Texte, die durch die Korrektur AA erfüllen und nur noch unter der AAA-Regel gemeldet werden. |
| axe-Delta A/AA | Verstöße nachher minus vorher, nur WCAG A und AA |
| Panel-Verstöße | axe-Meldungen im eingeblendeten Bedienfeld von AugmentAble |
| SBERT-Ähnlichkeit | Kosinus (all-MiniLM-L6-v2) zwischen KI-Text und den 5 menschlichen Beschreibungen. Als Obergrenze dient die Ähnlichkeit eines Menschen zu den anderen 4. |
| CIDEr-D | Standardmetrik für VizWiz. KI und Mensch werden gegen dieselben 4 Referenzen bewertet (leave-one-out). |
| Laufzeit | Hauptthread-Zeit (Chrome DevTools, TaskDuration) nach dem Einfügen des Skripts, abzüglich der Grundlast der Seite |

### 4.4 Statistik und Präregistrierung

- Gepaart: v140 und v141 laufen auf denselben Seiten. Ausgewertet wird die Differenz je Seite.
- Intervalle: 95-%-Bootstrap über Seiten (Cluster = Seite), 2000 Ziehungen, Seed 7. Bei VizWiz wird über Bilder gebootstrappt.
- Testmenge: 30 % der Seiten, fest über einen Hash des Dateinamens. An diesen Seiten wird nicht entwickelt, Fehleranalysen laufen nur an der Entwicklungsmenge. Maßgeblich für die Hypothesen ist die Testmenge.
- Präregistrierung: 11 Hypothesen mit festen Entscheidungsregeln (`studie/PRAEREGISTRIERUNG.md`). Spätere Änderungen sind dort mit Datum und Grund protokolliert. Die Fassung ist durch einen Git-Commit datiert.
- Sensitivitätsanalyse, nachträglich und als solche gekennzeichnet: Holm-Korrektur über die gerichteten Hypothesen, Äquivalenztest (TOST) für den strengen Recall.
- Zwei axe-Versionen: Die Annotationen entstanden mit axe 4.4. Jede Annotation wird deshalb sowohl mit axe 4.10.3 als auch mit 4.4.3 zugeordnet.

### 4.5 Automatisierung

Bei jedem Push laufen Testfälle, Mutationstest, Erweiterung und Proxy (Workflow *Evaluation*, Job *smoke* und *mutation*). Die volle Evaluation, der KI-Check und der Modellvergleich werden von Hand gestartet. Sie laden AccessGuru und VizWiz selbst, verwenden feste Seeds und legen alle Rohdaten als Artefakte ab. Echte KI-Aufrufe gibt es nur in den Ebenen 5–7. Die übrigen Ebenen verwenden eine simulierte Antwort und sind deshalb schnell, kostenlos und reproduzierbar.

## 5. Ergebnisse

Quelle, soweit nicht anders angegeben: volle Evaluation live (Lauf 49276839455, 573 Seiten, Testmenge 174) und offline (Lauf 49276846400, 578 Seiten, Testmenge 175), jeweils v140 gegen v141.7, KI an.

### 5.1 Präregistrierte Hypothesen

Testmenge, Differenz v141 − v140 [95-%-Intervall]. Die Präregistrierung legt nicht fest, welcher Netzmodus maßgeblich ist. Es gilt deshalb die strengere Lesart: Eine Hypothese ist bestätigt, wenn sie live und offline erfüllt ist.

| Nr | Hypothese | live | offline | Regel | Urteil |
|---|---|---|---|---|---|
| H1 | weniger überschriebene Namen | −2,78 [−4,86; −1,19] | −3,02 [−5,09; −1,45] | Intervall < 0 | bestätigt |
| H2 | keine Warntexte im `title` | v141: 0 | v141: 0 | = 0 | bestätigt |
| H3 | nicht mehr neue Verstöße | −0,95 [−1,94; −0,05] | +0,09 [−0,51; +0,77] | obere Grenze ≤ 0,5 | nur live erfüllt |
| H4 | keine neuen AA-Kontrastverstöße | −0,05 [−0,41; +0,26] | +0,13 [0,00; +0,34] | obere Grenze ≤ 0,05 | nicht bestätigt |
| H5 | mindestens so viele A/AA-Verstöße behoben | −3,22 [−7,18; −0,31] | −0,82 [−2,95; +1,03] | obere Grenze ≤ 0 | nur live erfüllt |
| H6 | strenger Recall nicht niedriger | +3,2 P. [+1,9; +4,5] | +3,4 P. [+1,9; +5,0] | Intervall enthält 0 oder > 0 | bestätigt (v141 höher) |
| H7 | KI so nah an Menschen wie Menschen untereinander (SBERT) | +0,011 [−0,011; +0,031] | | untere Grenze ≥ −0,03 | bestätigt |
| H8 | dasselbe mit CIDEr-D | KI 0,769, Mensch 0,777; Differenz [−0,147; +0,129] | | nur berichtet | kein Unterschied nachweisbar |
| H9 | Alt-Text in der Sprache der Seite | 20/20 | | ≥ 19/20 | bestätigt |
| H10 | KI stabil (zwei Läufe) | 0,875 [0,853; 0,895] | | Mittel ≥ 0,7 | bestätigt |
| H11 | Zuordnung mit axe 4.4 ändert H6 nicht und ordnet mehr zu | strenger Recall +3,1 P. [+1,1; +5,2], offline +4,2 P. [+1,8; +6,8]; zuordenbar 1395 statt 2440 | | gleiche Aussage und mehr zuordenbar | teilweise (gleiche Aussage, aber weniger zuordenbar) |

Damit sind 6 Hypothesen bestätigt (H1, H2, H6, H7, H9, H10), 2 nur live erfüllt (H3, H5), 1 nicht bestätigt (H4), 1 teilweise bestätigt (H11) und 1 nur berichtet (H8).

Über alle Seiten sind H3 und H5 live und offline erfüllt (H3: −0,36 [−1,05; +0,38] bzw. −0,09 [−0,46; +0,29]; H5: −5,48 [−8,16; −3,10] bzw. −2,68 [−4,82; −0,85]), H4 nur live (−0,23 [−0,57; +0,02]; offline 0,00 [−0,15; +0,12]).

Sensitivitätsanalyse (nachträglich): Die Holm-Korrektur über H1, H3, H4 und H5 ändert kein Urteil. Auf der Testmenge live bleiben H1 (p = 0,001), H3 (p = 0,002) und H5 (p = 0,017) erfüllt, H4 nicht (p = 0,31). Offline ist nur H1 erfüllt (p = 0,001; H3 p = 0,34, H4 p = 0,82, H5 p = 0,43). Für H6 ist kein Äquivalenztest mehr nötig, weil der strenge Recall in beiden Modi signifikant steigt.

Deutung:
- H3 und H5: Live liegen beide Intervalle innerhalb der Grenzen, offline sind sie zu breit. Die Punktschätzer liegen in beiden Modi zugunsten von v141 oder nahe 0. Ein Nachteil von v141 zeigt sich nicht.
- H4: v141 erzeugt auf der Testmenge vereinzelt neue AA-Kontrastmeldungen (live 0,14 gegen 0,18 bei v140, offline 0,13 gegen 0,00 je Seite). Über alle Seiten ist v141 live nicht schlechter als v140 (0,22 gegen 0,45 je Seite), offline gleich (0,07). Die Ursache ist offen und wird an der Entwicklungsmenge untersucht.
- H6 und H11: Der strenge Recall steigt mit beiden axe-Versionen, die Schlussfolgerung hängt also nicht von der Version ab. axe 4.4.3 findet auf den heutigen Seiten-Snapshots aber weniger annotierte Elemente wieder als axe 4.10.3, deshalb ist H11 nur teilweise erfüllt.

### 5.2 Testfälle, Mutationstest, Erweiterung, Proxy

| Ebene | Ergebnis |
|---|---|
| Testfälle je Kritikpunkt | v141: 40/40, v140: 10/40 |
| Mutationstest | 17/17 erkannt; 1 Mutation ist äquivalent (ändert das Verhalten nicht) und wird nicht gezählt |
| Chrome-Erweiterung | 45/45 |
| Proxy | 14/14 |
| KI-Check mit Ende-zu-Ende über den echten Proxy | 40/40: neues Bild vom Modell beschrieben, dasselbe Bild aus dem Cache, falscher Code abgelehnt |

Die Testfälle decken die Kritikpunkte K1–K10 ab:
- Kontrast auf dunklem Grund und mit Hintergrund in Eltern- oder Geschwister-Elementen
- Warntext im `title`, Platzhalter-Namen, überschriebene Namen
- `aria-label` auf `<a>` ohne `href`, versteckte SVG-Links
- falsches `lang`, robuste Verarbeitung ungewöhnlicher IDs
- KI ohne Zustimmung (auch mit gespeichertem Key), Vorschlagslisten der KI
- Barrieren im eigenen Panel, auch auf Seiten mit globalem CSS
- gesperrter Zoom, eingebettete Inhalte (iframes) ohne Namen; vorhandene Namen bleiben, ohne Herkunft wird nicht geraten

### 5.3 KI-Bildbeschreibung

VizWiz, Standardmodell Qwen3-VL-30B (n = 100, jedes Bild zweimal ohne Cache):

| Kennzahl | Wert | Einordnung |
|---|---|---|
| beschrieben | 100/100 | |
| SBERT KI ↔ Menschen | 0,568 [0,542; 0,594] | Mensch ↔ Mensch: 0,557 [0,535; 0,580] |
| Differenz KI − Mensch (gepaart) | +0,011 [−0,011; +0,031] | äquivalent (H7) |
| CIDEr-D | 0,769 [0,630; 0,912] | Mensch: 0,777 [0,639; 0,931] |
| Stabilität | 0,875 [0,853; 0,895] | 1,0 = identisch |
| deutsche Seite → deutscher Alt-Text | 20/20 | v140: 0/20 |
| Länge (Median) / über 125 Zeichen | 82 Zeichen / 3 | |

Modellvergleich (Lauf 48186325598, gleiche Stichprobe):

| Modell | beschrieben | SBERT [95 %] | KI − Mensch | CIDEr-D | deutsch |
|---|---|---|---|---|---|
| Qwen/Qwen3-VL-30B-A3B-Instruct (Standard) | 100/100 | 0,579 [0,555; 0,602] | +0,022 [+0,002; +0,040] | 0,802 | 20/20 |
| google/gemma-4-26B-A4B-it | 100/100 | 0,567 [0,543; 0,592] | +0,010 [−0,010; +0,028] | 0,628 | 20/20 |
| google/gemma-3-27b-it | 100/100 | 0,533 [0,504; 0,562] | −0,024 [−0,049; −0,001] | 0,777 | 17/20 |

gemma-4 erreicht bei SBERT dasselbe Niveau wie Qwen und liefert immer deutsche Texte. Es ist damit der geeignetste Ersatz. Seine niedrigeren CIDEr-Werte erklären sich durch längere Texte (Median 94 Zeichen), denn CIDEr bevorzugt kurze Beschreibungen.

Auf echten Seiten ersetzt die KI nichtssagende Alt-Texte wie Dateinamen („Regional Councils.jpg“) oder „Logo“ durch Beschreibungen. Gegen die 6 Expertenkorrekturen der AccessGuru-Bildfälle liegt die Ähnlichkeit bei 0,48–0,94.

### 5.4 Kontrast

| | v140 | v141 |
|---|---|---|
| Fälle unter AA behoben | 262 | 293 (alle) |
| verschlechtert | 25 | 0 |
| neue AA-Kontrastmeldungen je Seite (alle Seiten, live) | 0,45 | 0,22 |

v141 ermittelt den Hintergrund so, wie er tatsächlich gezeichnet wird (`elementsFromPoint`), einschließlich Transparenz und Hintergründen aus Geschwister-Elementen. Auf dunklem Grund hellt es auf, statt abzudunkeln.

### 5.5 AccessGuru: Recall und Präzision

| Kennzahl (Testmenge, live) | v140 | v141 | Differenz [95 %] |
|---|---|---|---|
| Recall (axe 4.10) | 20,3 % | 17,5 % | −2,8 P. [−6,0; +0,2] |
| Recall streng | 6,3 % | 9,4 % | +3,2 P. [+1,9; +4,5] |
| Recall, Zuordnung mit axe 4.4 | 12,0 % | 11,3 % | −0,7 P. [−4,9; +3,2] |
| Recall streng, Zuordnung mit axe 4.4 | 1,6 % | 4,7 % | +3,1 P. [+1,1; +5,2] |

| Kennzahl (alle Seiten) | v140 | v141 |
|---|---|---|
| Präzision gesetzter Labels: streng / großzügig | 54,0 % / 61,6 % | 38,2 % / 100 % |
| semantische Fälle: verändert / näher an Experten / weiter weg | 8 / 2 / 4 | 0 / 0 / 0 |

Der Recall nach axe ist bei v141 etwas niedriger (offline signifikant: −4,3 P. [−8,2; −0,8]), weil v141 keine Platzhalter wie „Button“ oder „Link“ setzt. axe zählt solche Platzhalter als behoben, Screenreader-Nutzer:innen gewinnen dadurch aber keine Information. Der strenge Recall ist bei v141 signifikant höher, vor allem weil v141 gesperrten Zoom aufhebt und eingebetteten Inhalten einen Namen aus ihrer Herkunft gibt (Abschnitt 5.6). Absolut bleibt er niedrig. Das hat drei Gründe:

1. Rund zwei Drittel der annotierten Verstöße sind Strukturfehler (`region`, doppelte IDs, fehlender Hauptbereich oder H1, Überschriftenreihenfolge, ARIA-Rollen). AugmentAble behandelt sie bewusst nicht, weil eine automatische Änderung die Struktur verschiebt, mit der Screenreader-Nutzer:innen navigieren.
2. Leere Links (186 zuordenbare Fälle, größter Einzelblock) erhalten keinen Namen, wenn es keine inhaltliche Quelle gibt; v141 rät nicht.
3. Die präregistrierte Definition des strengen Recalls bewertet nur gesetzte Namen. Kontrastkorrekturen setzen keinen Namen und zählen deshalb nicht, obwohl sie über die WCAG-Formel objektiv geprüft sind.

Zwei nachträglich ergänzte Kennzahlen ordnen das ein (protokolliert in `studie/PRAEREGISTRIERUNG.md`; Testmenge):

| Kennzahl | live: v140 / v141, Differenz [95 %] | offline: v140 / v141, Differenz [95 %] |
|---|---|---|
| Recall streng, korrigiert (Kontrastkorrekturen zählen) | 6,8 % / 14,3 %, +7,5 P. [+5,6; +9,5] | 7,2 % / 13,9 %, +6,7 P. [+4,7; +8,8] |
| Recall im Zielbereich (nur Verstoßtypen, für die AugmentAble Funktionen hat), nach axe | 45,7 % / 46,9 %, +1,2 P. [−7,7; +9,4] | 47,7 % / 44,3 %, −3,4 P. [−13,9; +6,7] |
| Recall im Zielbereich, streng korrigiert | 18,9 % / 40,2 %, +21,3 P. [+16,5; +26,4] | 20,3 % / 39,2 %, +19,0 P. [+13,5; +24,5] |

Zum Zielbereich gehören Kontrast, Alt-Texte, Namen von Buttons, Links und Formularfeldern, Sprache, Landmark-Namen, `tabindex`, Namen eingebetteter Inhalte (`frame-title`) und gesperrter Zoom (`meta-viewport`). Dort behebt v141 rund 40 % der Verstöße inhaltlich belegt, etwa doppelt so viel wie v140. Nach axe gezählt sind beide Versionen gleichauf; der Vorsprung von v140 dort geht auf Platzhalter zurück.

Einen Teil der Namen leitet v141 aus CSS-Klassen ab (`btn-close` → „btn close“). Die großzügige Präzision von 100 % setzt voraus, dass diese Namen stimmen. Die tatsächliche Präzision ermittelt die Handbewertung (`studie/HANDBEWERTUNG.md`).

### 5.6 Zoom und eingebettete Inhalte

v141 hebt eine Zoom-Sperre der Seite auf (`user-scalable=no`, `maximum-scale` unter 5) und lässt den übrigen viewport-Inhalt unverändert. iframes ohne zugänglichen Namen erhalten den Titel des eingebetteten Dokuments oder einen Namen aus ihrer Herkunft (etwa „YouTube-Video“, „Google-Karte“, sonst „Eingebetteter Inhalt von <Host>“). Vorhandene Namen bleiben, ohne Adresse wird nichts gesetzt.

| axe-Regel (alle Seiten), Knoten vorher → nachher | v140 live | v141 live | v140 offline | v141 offline |
|---|---|---|---|---|
| `frame-title` | 87 → 101 | 89 → 37 | 76 → 76 | 76 → 21 |
| `meta-viewport` | 44 → 44 | 44 → 0 | 45 → 45 | 45 → 0 |
| `meta-viewport-large` | 9 → 9 | 9 → 0 | 9 → 9 | 9 → 0 |

Von den 52 annotierten Zoom-Verstößen behebt v141 alle (live 51 von 51 zuordenbaren), v140 keinen. Die verbleibenden `frame-title`-Meldungen betreffen iframes ohne Adresse oder solche, die erst nach der Korrektur nachgeladen werden.

### 5.7 Schäden und Nebenwirkungen

| Kennzahl (alle Seiten) | v140 | v141 |
|---|---|---|
| `title` mit Warntext je Seite | 1,8 | 0 |
| überschriebene Namen je Seite, offline | 2,69 (1553) | 0,05 (27) |
| überschriebene Namen je Seite, live | 3,42 (1999) | 0,99 (569) |
| `lang` gesetzt / davon falsche Sprache | 48 / 2 | 31 / 1 |
| `aria-label` auf `<a>` ohne `href` | 274 | 0 |
| Verstöße des eingeblendeten Panels je Seite (live / offline) | 2,32 / 2,02 | 0 / 0 |
| Seiten mit Skriptabsturz | 1 | 0 |

Live sind die absoluten Zahlen höher, weil sich Seiten zwischen den Messungen selbst ändern: Einige Seiten bauen ihren Inhalt nach dem Laden um, und die KI ersetzt beabsichtigt Dateinamen und Platzhalter-Alt-Texte. Der Unterschied ist trotzdem in beiden Modi signifikant, live über alle Seiten −2,42 [−3,35; −1,60]. Der gepaarte Vergleich gleicht die Seitendynamik aus, die Offline-Messung zeigt die Wirkung des Skripts allein.

### 5.8 Laufzeit

Hauptthread-Zeit nach dem Einfügen des Skripts (Chrome DevTools, TaskDuration), offline, 578 Seiten. Die Zusatzlast ist die Differenz zu einem gleich langen Fenster ohne Skript auf derselben Seite (jede fünfte Seite, fest über einen Hash).

| | v140 | v141 |
|---|---|---|
| synchrone Laufzeit beim Start, Median / 95. Perzentil | 13 ms / 50 ms | 26 ms / 98 ms |
| Zusatzlast durch das Skript, Median / 95. Perzentil (n = 115) | 11 ms / 54 ms | 20 ms / 97 ms |

Die Zusatzlast liegt im Median bei rund einem Bild bei 60 Hz (16,7 ms) und bleibt auch im 95. Perzentil knapp unter 100 ms, der üblichen Grenze für wahrnehmbare Verzögerung. v141 kostet etwas mehr als v140, weil es den Hintergrund über `elementsFromPoint` bestimmt und mehr Korrekturen ausführt. KI-Anfragen laufen asynchron und sind nicht enthalten. Live liegt die Zusatzlast von v141 im Median bei 25 ms (v140: 13 ms); das 95. Perzentil (v141: 572 ms, v140: 261 ms) wird dort von nachladenden Seiteninhalten bestimmt und ist zwischen den Messfenstern nicht vergleichbar.

## 6. Grenzen

1. Testmenge erst spät getrennt. Die zurückgehaltene Testmenge wurde nach mehreren Entwicklungsrunden festgelegt. Frühere Korrekturen entstanden mit Kenntnis aller Seiten. Die Ergebnisse auf der Testmenge sind deshalb aussagekräftiger als auf der Gesamtmenge, aber nicht völlig unberührt.
2. axe als Maßstab. axe prüft Regeln, nicht Verständlichkeit. Ob ein gesetzter Name hilft, zeigen die Handbewertung und die Interviews.
3. Bildqualität indirekt gemessen. SBERT und CIDEr messen die Nähe zu menschlichen Texten, nicht die Korrektheit. Halluzinationen werden nicht eigens gezählt. VizWiz ist seit 2020 öffentlich und könnte in den Trainingsdaten der Modelle enthalten sein.
4. Anbieter-Drift. HuggingFace wählt den Inferenzanbieter selbst, und Modelle können abgeschaltet werden. Die Ergebnisse gelten für den Messzeitpunkt. KI-Check und Modellvergleich sind deshalb wiederholbar angelegt.
5. Synthetische Testfälle. Der Mutationstest zeigt, dass die 40 Testfälle typische Fehler finden, aber nicht, dass sie alle relevanten Fehler abdecken.
6. Screenreader nur angenähert. Automatisch geprüft wird der berechnete zugängliche Name, nicht die Ausgabe von NVDA oder JAWS. Dafür gibt es das Screenreader-Protokoll (`studie/SCREENREADER-PROTOKOLL.md`).
7. Vergleichsgrundlage. Verglichen werden die Ausgangs- und die aktuelle Version sowie der Zustand ohne Skript (axe vorher), nicht andere Werkzeuge.
8. Teststärke. Auf rund 175 Seiten sind einige Intervalle breiter als die vorab gewählten Grenzen (H3 und H5 offline).
9. Nur Chrome. Andere Browser sind nicht getestet.

### Geplante Schritte

| Schritt | Ziel |
|---|---|
| Interviews mit blinden und sehbeeinträchtigten Screenreader-Nutzer:innen (5–8 Personen, halbstrukturiert, mit Kurzfragebogen und SUS; `studie/INTERVIEWLEITFADEN.md`, `studie/NUTZERSTUDIE.md`) | Nützlichkeit, Vertrauen in KI-Beschreibungen, kritische Situationen |
| Handbewertung (zwei Bewertende, Übereinstimmung berichten) | Präzision der Namen, Korrektheit der Alt-Texte auf echten Seiten |
| Ersatzkette Qwen3-VL → gemma-4 → gemma-3 | Ergebnis des Modellvergleichs umsetzen |
| neue AA-Kontrastmeldungen offline an der Entwicklungsmenge analysieren | H4 |

## 7. Eigenleistung und Rolle der KI-Unterstützung

> Von der Autorin zu ergänzen: eigene Anteile an Forschungsfrage, Konzept, Entwurfsentscheidungen, Präregistrierung, Interviews und Interpretation.

Bei Code, Testfällen, Auswertungsskripten und Textentwürfen wurde ein KI-Assistent (Claude Code) eingesetzt. Damit die Ergebnisse nicht nur auf Code beruhen, den dieselbe KI geschrieben und geprüft hat, ist die Testumgebung so angelegt:

| Maßnahme | Wirkung |
|---|---|
| Orakel außerhalb des Codes (WCAG-Formel, Browser, axe-core, Expertenannotationen, menschliche Bildbeschreibungen, Betreuer-Kritik) | Die Erwartungen stammen nicht aus der Implementierung. |
| Mutationstest | zeigt, dass die Testfälle Fehler tatsächlich finden |
| Präregistrierung vor dem Hauptlauf, Änderungen protokolliert | Kennzahlen und Grenzen sind nicht nachträglich gewählt. |
| Zurückgehaltene Testmenge | Entwicklung und Messung sind getrennt. |
| Öffentlicher Code, feste Seeds, Rohdaten als Artefakte | Jeder Lauf ist nachvollziehbar und wiederholbar. |
| Interviews und Handbewertung durch Menschen | Bewertung unabhängig von automatischen Metriken |

## 8. Reproduzierbarkeit

| Was | Befehl / Ort |
|---|---|
| Testfälle | `npm test` (Windows: `PW_CHANNEL=chrome npm test`) |
| Mutationstest | `npm run test:mutation` |
| Erweiterung / Proxy | `npm run test:extension`, `npm run test:proxy` |
| Gepaarte Auswertung mit Sensitivitätsanalyse und Laufzeit | `npm run paired` (nach einer Evaluation) |
| KI-Check, Evaluation, Modellvergleich | GitHub → Actions → jeweiliger Workflow → Run workflow |

| Lauf | Inhalt |
|---|---|
| 49276839455 | volle Evaluation live, v140 ↔ v141.7 |
| 49276846400 | volle Evaluation offline, v140 ↔ v141.7 |
| 48186325598 | Modellvergleich Qwen3-VL, gemma-4, gemma-3 |
| 49276830643 | Testfälle 40/40, Mutationstest 17/17, Erweiterung 45/45, Proxy 14/14 |
| 48169504271 | KI-Check mit Ende-zu-Ende über den echten Proxy |

Rohdaten (CSV, JSON, Bewertungsbögen, `PAIRED.md`, `COMPARE.md`) liegen jeweils unter *Artifacts* des Laufs.
