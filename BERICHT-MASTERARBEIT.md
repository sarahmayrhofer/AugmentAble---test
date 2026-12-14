# AugmentAble – Testumgebung und Evaluation

AugmentAble v141.6 (Userscript und Chrome-Erweiterung), Repository `sarahmayrhofer/AugmentAble---test`

Dieser Bericht beschreibt die Testumgebung von AugmentAble und ihre Ergebnisse. Alle Zahlen stammen aus automatisierten, öffentlich nachvollziehbaren GitHub-Actions-Läufen (Abschnitt 8). Hypothesen, Kennzahlen und Entscheidungsregeln sind vorab festgelegt (`studie/PRAEREGISTRIERUNG.md`).

## 1. Zusammenfassung

AugmentAble ist eine Browser-Erweiterung, mit der blinde und sehbeeinträchtigte Menschen Barrieren auf fremden Webseiten selbst abmildern: Kontrast, fehlende Namen von Bedienelementen, Sprache der Seite, Landmarks und, nach ausdrücklicher Zustimmung, KI-Bildbeschreibungen. Verglichen wird die aktuelle Version v141 mit der Ausgangsversion v140.

Die Testumgebung hat sieben automatisierte Ebenen, von 35 Testfällen über einen Mutationstest bis zur gepaarten Evaluation auf rund 575 Seiten des AccessGuru-Benchmarks und 100 Fotos aus VizWiz. Dazu kommen ein präregistrierter Auswertungsplan, eine zurückgehaltene Testmenge und Bootstrap-Intervalle. Interviews mit Screenreader-Nutzer:innen bilden die achte, qualitative Ebene.

Von 11 präregistrierten Hypothesen sind auf der Testmenge 6 live und offline bestätigt, 2 weitere nur live; 1 ist nicht bestätigt (vereinzelte neue Kontrastmeldungen), 1 teilweise, 1 wird nur berichtet. Eine nachträgliche Holm-Korrektur ändert kein Urteil. v141 setzt keine vorgelesenen Warntexte mehr und überschreibt kaum noch vorhandene Namen (offline 0,04 statt 2,69 je Seite). Alle 293 Kontrastfälle unter AA werden behoben. Die KI-Beschreibungen sind den menschlichen so ähnlich wie Menschen untereinander.

Bezogen auf alle annotierten Verstöße behebt AugmentAble inhaltlich nur einen kleinen Teil (strenger Recall rund 6 %), weil es Strukturfehler bewusst nicht behandelt. Bei den Barrieren, für die es gebaut ist, behebt v141 rund ein Drittel inhaltlich belegt, signifikant mehr als v140 (Testmenge: live 33,9 % gegen 21,0 %, offline 32,1 % gegen 22,6 %). Ob es die Nutzung erleichtert, beantworten die geplanten Interviews.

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
| 1 | Testfälle je Kritikpunkt (35) | Erfüllt v141 jede Anforderung aus der Betreuer-Kritik K1–K10? | WCAG-Kontrastformel, Accessible-Name-Berechnung des Browsers, axe-core, Kritikpunkte des Betreuers | jeder Push |
| 2 | Mutationstest (15 Mutationen) | Erkennen die Testfälle typische Fehler? | eingebaute Fehler müssen mindestens einen Testfall brechen | jeder Push |
| 3 | Chrome-Erweiterung | Verhält sich die ausgelieferte Erweiterung wie das Skript? | dieselben 35 Testfälle, dazu Einstellungen, Host-Sperre, KI-Pfad | jeder Push |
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
| Testfälle | eigene Minimalseiten, je eine Anforderung | 35 | Regression, Mutationstest |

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

Quelle, soweit nicht anders angegeben: volle Evaluation live (Lauf 49174063015, 572 Seiten, Testmenge 174) und offline (Lauf 49035553972, 578 Seiten, Testmenge 175), jeweils v140 gegen v141.6, KI an.

### 5.1 Präregistrierte Hypothesen

Testmenge, Differenz v141 − v140 [95-%-Intervall]. Die Präregistrierung legt nicht fest, welcher Netzmodus maßgeblich ist. Es gilt deshalb die strengere Lesart: Eine Hypothese ist bestätigt, wenn sie live und offline erfüllt ist.

| Nr | Hypothese | live | offline | Regel | Urteil |
|---|---|---|---|---|---|
| H1 | weniger überschriebene Namen | −2,78 [−4,86; −1,20] | −3,02 [−5,09; −1,45] | Intervall < 0 | bestätigt |
| H2 | keine Warntexte im `title` | v141: 0 | v141: 0 | = 0 | bestätigt |
| H3 | nicht mehr neue Verstöße | −0,74 [−2,18; +0,28] | +0,09 [−0,51; +0,77] | obere Grenze ≤ 0,5 | nur live erfüllt |
| H4 | keine neuen AA-Kontrastverstöße | +0,07 [−0,09; +0,30] | +0,13 [0,00; +0,34] | obere Grenze ≤ 0,05 | nicht bestätigt |
| H5 | mindestens so viele A/AA-Verstöße behoben | −2,81 [−6,75; −0,04] | −0,58 [−2,66; +1,24] | obere Grenze ≤ 0 | nur live erfüllt |
| H6 | strenger Recall unverändert | −0,1 P. [−0,6; +0,3] | −0,3 P. [−0,9; +0,3] | Intervall enthält 0 oder > 0 | bestätigt |
| H7 | KI so nah an Menschen wie Menschen untereinander (SBERT) | +0,015 [−0,005; +0,034] | | untere Grenze ≥ −0,03 | bestätigt |
| H8 | dasselbe mit CIDEr-D | KI 0,745, Mensch 0,777; Differenz [−0,198; +0,121] | | nur berichtet | kein Unterschied nachweisbar |
| H9 | Alt-Text in der Sprache der Seite | 20/20 | | ≥ 19/20 | bestätigt |
| H10 | KI stabil (zwei Läufe) | 0,893 [0,874; 0,911] | | Mittel ≥ 0,7 | bestätigt |
| H11 | Zuordnung mit axe 4.4 ändert H6 nicht und ordnet mehr zu | strenger Recall −0,5 P. [−1,4; +0,4]; zuordenbar 1394 statt 2433 | | gleiche Aussage und mehr zuordenbar | teilweise (gleiche Aussage, aber weniger zuordenbar) |

Damit sind 6 Hypothesen bestätigt (H1, H2, H6, H7, H9, H10), 2 nur live erfüllt (H3, H5), 1 nicht bestätigt (H4), 1 teilweise bestätigt (H11) und 1 nur berichtet (H8).

Über alle Seiten (live) sind H3 (−0,60 [−1,73; +0,24]), H4 (−0,15 [−0,41; +0,03]) und H5 (−5,48 [−8,44; −2,79]) erfüllt.

Sensitivitätsanalyse (nachträglich): Die Holm-Korrektur über H1, H3, H4 und H5 ändert kein Urteil. Auf der Testmenge live bleiben H1 (p = 0,001), H3 (p = 0,021) und H5 (p = 0,048) erfüllt, H4 nicht (p = 0,57). Offline ist nur H1 erfüllt (p = 0,001; H3 p = 0,34, H4 p = 0,82, H5 p = 0,60). Als Äquivalenztest formuliert ist H6 ab einer Grenze von ±0,52 Prozentpunkten (live) bzw. ±0,79 (offline) bestätigt.

Deutung:
- H3 und H5: Live liegen beide Intervalle innerhalb der Grenzen, offline sind sie zu breit. Die Punktschätzer liegen in beiden Modi zugunsten von v141 oder nahe 0. Ein Nachteil von v141 zeigt sich nicht.
- H4: v141 erzeugt auf der Testmenge vereinzelt neue AA-Kontrastmeldungen (live 0,14, offline 0,13 je Seite). Über alle Seiten ist v141 live nicht schlechter als v140 (0,26 gegen 0,42 je Seite), offline gleich (0,07). Die Ursache ist offen und wird an der Entwicklungsmenge untersucht.
- H11: axe 4.4.3 findet auf den heutigen Seiten-Snapshots weniger annotierte Elemente wieder als axe 4.10.3. Die Schlussfolgerung zum strengen Recall hängt nicht von der Version ab.

### 5.2 Testfälle, Mutationstest, Erweiterung, Proxy

| Ebene | Ergebnis |
|---|---|
| Testfälle je Kritikpunkt | v141: 35/35, v140: 7/35 |
| Mutationstest | 14/14 erkannt; 1 Mutation ist äquivalent (ändert das Verhalten nicht) und wird nicht gezählt |
| Chrome-Erweiterung | 40/40 |
| Proxy | 14/14 |
| KI-Check mit Ende-zu-Ende über den echten Proxy | 40/40: neues Bild vom Modell beschrieben, dasselbe Bild aus dem Cache, falscher Code abgelehnt |

Die Testfälle decken die Kritikpunkte K1–K10 ab:
- Kontrast auf dunklem Grund und mit Hintergrund in Eltern- oder Geschwister-Elementen
- Warntext im `title`, Platzhalter-Namen, überschriebene Namen
- `aria-label` auf `<a>` ohne `href`, versteckte SVG-Links
- falsches `lang`, robuste Verarbeitung ungewöhnlicher IDs
- KI ohne Zustimmung (auch mit gespeichertem Key), Vorschlagslisten der KI
- Barrieren im eigenen Panel, auch auf Seiten mit globalem CSS

### 5.3 KI-Bildbeschreibung

VizWiz, Standardmodell Qwen3-VL-30B (n = 100, jedes Bild zweimal ohne Cache):

| Kennzahl | Wert | Einordnung |
|---|---|---|
| beschrieben | 100/100 | |
| SBERT KI ↔ Menschen | 0,572 [0,548; 0,596] | Mensch ↔ Mensch: 0,557 [0,535; 0,580] |
| Differenz KI − Mensch (gepaart) | +0,015 [−0,005; +0,034] | äquivalent (H7) |
| CIDEr-D | 0,745 [0,601; 0,898] | Mensch: 0,777 [0,639; 0,931] |
| Stabilität | 0,893 [0,874; 0,911] | 1,0 = identisch |
| deutsche Seite → deutscher Alt-Text | 20/20 | v140: 0/20 |
| Länge (Median) / über 125 Zeichen | 82 Zeichen / 1 | |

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
| neue AA-Kontrastmeldungen je Seite (alle Seiten, live) | 0,42 | 0,26 |

v141 ermittelt den Hintergrund so, wie er tatsächlich gezeichnet wird (`elementsFromPoint`), einschließlich Transparenz und Hintergründen aus Geschwister-Elementen. Auf dunklem Grund hellt es auf, statt abzudunkeln.

### 5.5 AccessGuru: Recall und Präzision

| Kennzahl (Testmenge, live) | v140 | v141 | Differenz [95 %] |
|---|---|---|---|
| Recall (axe 4.10) | 20,2 % | 13,9 % | −6,3 P. [−9,0; −3,9] |
| Recall streng | 6,2 % | 6,1 % | −0,1 P. [−0,6; +0,3] |
| Recall, Zuordnung mit axe 4.4 | 11,6 % | 8,2 % | −3,4 P. [−6,9; −0,2] |
| Recall streng, Zuordnung mit axe 4.4 | 1,7 % | 1,2 % | −0,5 P. [−1,4; +0,4] |

| Kennzahl (alle Seiten) | v140 | v141 |
|---|---|---|
| Präzision gesetzter Labels: streng / großzügig | 53,1 % / 60,9 % | 38,0 % / 100 % |
| semantische Fälle: verändert / näher an Experten / weiter weg | 8 / 2 / 4 | 0 / 0 / 0 |

Der Recall nach axe ist bei v141 niedriger, weil v141 keine Platzhalter wie „Button“ oder „Link“ setzt. axe zählt solche Platzhalter als behoben, Screenreader-Nutzer:innen gewinnen dadurch aber keine Information. Der strenge Recall ist bei beiden Versionen gleich und absolut niedrig. Das hat drei Gründe:

1. Rund zwei Drittel der annotierten Verstöße sind Strukturfehler (`region`, doppelte IDs, fehlender Hauptbereich oder H1, Überschriftenreihenfolge, ARIA-Rollen). AugmentAble behandelt sie bewusst nicht, weil eine automatische Änderung die Struktur verschiebt, mit der Screenreader-Nutzer:innen navigieren.
2. Leere Links (186 zuordenbare Fälle, größter Einzelblock) erhalten keinen Namen, wenn es keine inhaltliche Quelle gibt; v141 rät nicht.
3. Die präregistrierte Definition des strengen Recalls bewertet nur gesetzte Namen. Kontrastkorrekturen setzen keinen Namen und zählen deshalb nicht, obwohl sie über die WCAG-Formel objektiv geprüft sind.

Zwei nachträglich ergänzte Kennzahlen ordnen das ein (protokolliert in `studie/PRAEREGISTRIERUNG.md`; Testmenge):

| Kennzahl | live: v140 / v141, Differenz [95 %] | offline: v140 / v141, Differenz [95 %] |
|---|---|---|
| Recall streng, korrigiert (Kontrastkorrekturen zählen) | 6,8 % / 11,0 %, +4,2 P. [+2,7; +5,9] | 7,2 % / 10,1 %, +3,0 P. [+1,6; +4,7] |
| Recall im Zielbereich (nur Verstoßtypen, für die AugmentAble Funktionen hat), nach axe | 50,7 % / 41,3 %, −9,4 P. [−18,0; −1,2] | 53,3 % / 37,7 %, −15,6 P. [−25,2; −5,7] |
| Recall im Zielbereich, streng korrigiert | 21,0 % / 33,9 %, +13,0 P. [+8,3; +17,7] | 22,6 % / 32,1 %, +9,4 P. [+5,1; +14,5] |

Im Zielbereich behebt v141 rund ein Drittel der Verstöße inhaltlich belegt, signifikant mehr als v140. Der höhere axe-Recall von v140 geht auf Platzhalter zurück.

Einen Teil der Namen leitet v141 aus CSS-Klassen ab (`btn-close` → „btn close“). Die großzügige Präzision von 100 % setzt voraus, dass diese Namen stimmen. Die tatsächliche Präzision ermittelt die Handbewertung (`studie/HANDBEWERTUNG.md`).

### 5.6 Schäden und Nebenwirkungen

| Kennzahl (alle Seiten) | v140 | v141 |
|---|---|---|
| `title` mit Warntext je Seite | 1,79 | 0 |
| überschriebene Namen je Seite, offline | 2,69 (1553) | 0,04 (26) |
| überschriebene Namen je Seite, live | 3,28 (1878) | 1,72 (982) |
| `lang` gesetzt / davon falsche Sprache | 48 / 2 | 31 / 1 |
| `aria-label` auf `<a>` ohne `href` | 275 | 0 |
| Verstöße des eingeblendeten Panels je Seite (live / offline) | 2,32 / 2,02 | 0 / 0 |
| Seiten mit Skriptabsturz | 1 | 0 |

Live sind die absoluten Zahlen höher, weil sich Seiten zwischen den Messungen selbst ändern. Drei Seiten (npr.org, samsung.com, lenovo.com) bauen ihren Inhalt nach dem Laden um und machen unter beiden Versionen rund 700 der „überschriebenen“ Namen aus. Dazu kommen etwa 100 Dateinamen und Platzhalter-Alt-Texte, die die KI beabsichtigt ersetzt. Über alle Seiten ist der Unterschied live deshalb nicht signifikant (−1,57 [−2,87; +0,08]), auf der Testmenge und offline schon. Der gepaarte Vergleich gleicht die Seitendynamik aus, die Offline-Messung zeigt die Wirkung des Skripts allein.

### 5.7 Laufzeit

Hauptthread-Zeit nach dem Einfügen des Skripts (Chrome DevTools, TaskDuration), offline, 578 Seiten. Die Zusatzlast ist die Differenz zu einem gleich langen Fenster ohne Skript auf derselben Seite (jede fünfte Seite, fest über einen Hash).

| | v140 | v141 |
|---|---|---|
| synchrone Laufzeit beim Start, Median / 95. Perzentil | 11 ms / 42 ms | 22 ms / 77 ms |
| Zusatzlast durch das Skript, Median / 95. Perzentil (n = 115) | 12 ms / 44 ms | 16 ms / 69 ms |

Die Zusatzlast liegt im Median unter der Dauer eines Bildes bei 60 Hz (16,7 ms) und bleibt auch im 95. Perzentil unter 100 ms, der üblichen Grenze für wahrnehmbare Verzögerung. v141 kostet etwas mehr als v140, weil es den Hintergrund über `elementsFromPoint` bestimmt. KI-Anfragen laufen asynchron und sind nicht enthalten. Live liegt die Zusatzlast von v141 im Median bei 23 ms (v140: 16 ms); das 95. Perzentil (v141: 422 ms, v140: 734 ms) wird dort von nachladenden Seiteninhalten bestimmt und ist zwischen den Messfenstern nicht vergleichbar.

## 6. Grenzen

1. Testmenge erst spät getrennt. Die zurückgehaltene Testmenge wurde nach mehreren Entwicklungsrunden festgelegt. Frühere Korrekturen entstanden mit Kenntnis aller Seiten. Die Ergebnisse auf der Testmenge sind deshalb aussagekräftiger als auf der Gesamtmenge, aber nicht völlig unberührt.
2. axe als Maßstab. axe prüft Regeln, nicht Verständlichkeit. Ob ein gesetzter Name hilft, zeigen die Handbewertung und die Interviews.
3. Bildqualität indirekt gemessen. SBERT und CIDEr messen die Nähe zu menschlichen Texten, nicht die Korrektheit. Halluzinationen werden nicht eigens gezählt. VizWiz ist seit 2020 öffentlich und könnte in den Trainingsdaten der Modelle enthalten sein.
4. Anbieter-Drift. HuggingFace wählt den Inferenzanbieter selbst, und Modelle können abgeschaltet werden. Die Ergebnisse gelten für den Messzeitpunkt. KI-Check und Modellvergleich sind deshalb wiederholbar angelegt.
5. Synthetische Testfälle. Der Mutationstest zeigt, dass die 35 Testfälle typische Fehler finden, aber nicht, dass sie alle relevanten Fehler abdecken.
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
| 49174063015 | volle Evaluation live, v140 ↔ v141.6 |
| 49035553972 | volle Evaluation offline, v140 ↔ v141.6 |
| 48186325598 | Modellvergleich Qwen3-VL, gemma-4, gemma-3 |
| 48274689988 | Testfälle 35/35, Mutationstest 14/14, Erweiterung 40/40, Proxy 14/14 |
| 48169504271 | KI-Check mit Ende-zu-Ende über den echten Proxy |

Rohdaten (CSV, JSON, Bewertungsbögen, `PAIRED.md`, `COMPARE.md`) liegen jeweils unter *Artifacts* des Laufs.
