# Präregistrierung der Evaluation (festgelegt am 8.12.2026, vor dem Lauf mit v141.5)

Dieses Dokument legt Hypothesen, Kennzahlen, Datenaufteilung und Entscheidungsregeln **vor** der nächsten vollen Evaluation fest. Der Commit-Zeitpunkt in Git belegt das. Spätere Änderungen werden unten mit Datum und Grund protokolliert, die ursprüngliche Fassung bleibt in der Git-Historie.

## Warum

Bisher wurden einzelne Kennzahlen erst nach Kenntnis der Ergebnisse eingeführt oder erklärt (z. B. „Recall streng“ nach dem Rückgang des axe-Recalls, „ohne Aufrücker AA→AAA“ nach den vielen neuen AAA-Meldungen). Das ist begründbar, aber anfällig für den Vorwurf, Kennzahlen passend zu wählen. Ab jetzt gelten nur die hier genannten Kennzahlen als Hauptergebnis.

## Daten

| Was | Festlegung |
|---|---|
| Seiten | AccessGuru-Seiten (DaRUS-Snapshot), Netz `live` (Bilder und CSS werden geladen) und `offline` |
| Testmenge | 30 % der Seiten, fest über `sha256("augmentable-split-2026-12-08|" + Dateiname)`, erstes Byte mod 10 < 3 (`scripts/paired.mjs`, `isTest`). An diesen Seiten wird ab heute nicht mehr entwickelt: Fehleranalysen und Korrekturen nur anhand der Entwicklungsmenge |
| Bilder | VizWiz-Validierung, feste Stichprobe n = 100 (Seed 42), alle 100 zweimal ohne Cache |
| Versionen | v140 (Original) gegen die jeweils aktuelle v141.x |

## Hypothesen und Hauptkennzahlen

Ausgewertet je Seite, gepaart (v140 und v141 auf derselben Seite), 95-%-Bootstrap über Seiten, 2000 Ziehungen, Seed 7. **Maßgeblich ist die Testmenge**; die Gesamtmenge wird ergänzend berichtet.

| Nr | Hypothese | Kennzahl | Bestätigt, wenn |
|---|---|---|---|
| H1 | v141 richtet weniger Schaden an | überschriebene Namen je Seite | Intervall der Differenz ganz unter 0 |
| H2 | v141 setzt keine vorgelesenen Diagnosetexte | Warntexte in `title` je Seite | v141 = 0 |
| H3 | v141 erzeugt nicht mehr neue Verstöße als v140 | neue axe-Verstöße je Seite, ohne Aufrücker AA→AAA | obere Grenze der Differenz ≤ 0,5 |
| H4 | v141 verschlechtert keine Kontraste (nach v141.5) | neue AA-Kontrastverstöße je Seite | obere Grenze der Differenz ≤ 0,05 |
| H5 | v141 behebt mindestens so viele A/AA-Verstöße | axe-Delta je Seite, nur A/AA | obere Grenze der Differenz ≤ 0 |
| H6 | Der Rückgang des axe-Recalls geht auf entfernte Schein-Namen zurück | Recall streng (nur belegte Namen) | Intervall der Differenz enthält 0 oder liegt über 0 |
| H7 | KI-Beschreibungen sind so nah an menschlichen wie Menschen untereinander | VizWiz SBERT: KI − Mensch (gepaart je Bild) | untere Grenze ≥ −0,03 (Äquivalenzgrenze) |
| H8 | dasselbe mit der Standardmetrik des Fachgebiets | VizWiz CIDEr-D: KI gegen Mensch, beide gegen dieselben 4 Referenzen | wird berichtet; keine Grenze festgelegt, da CIDEr kurze Texte bevorzugt |
| H9 | Alt-Texte kommen in der Sprache der Seite | deutsche Seite → deutscher Alt-Text | ≥ 19/20 |
| H10 | Die KI ist stabil | SBERT Lauf 1 ↔ Lauf 2, n = 100 | Mittel ≥ 0,7 |
| H11 | Die Zuordnung mit axe 4.4.3 (Version der Annotationen) ändert die Aussage zu H6 nicht | Recall streng, Zuordnung mit axe 4.4 | gleiche Schlussfolgerung wie H6; mehr Annotationen zuordenbar als mit axe 4.10.3 |

Alle Recall-Kennzahlen werden mit beiden Zuordnungen berichtet: axe 4.10.3 (Prüfwerkzeug der Evaluation) und axe 4.4.3 (Version, mit der die AccessGuru-Annotationen entstanden). Der **axe-Recall** (nicht streng) wird berichtet, ist aber keine Hauptkennzahl: Er belohnt Platzhalter-Namen wie „Button“, die axe als behoben zählt (Bericht, Abschnitt 4.4).

## Prüfung der Testfälle

Die Testfälle je Kritikpunkt (40, Stand v141.7) sind Regressionstests, keine Wirksamkeitsmessung. Ihre Empfindlichkeit wird mit **Mutationstests** geprüft (`npm run test:mutation`): Jede Mutation baut einen typischen Fehler ins Skript ein, und mindestens ein Testfall muss sie erkennen. Ziel: alle Mutationen erkannt; nicht erkannte Mutationen werden als Lücke berichtet und durch neue Testfälle geschlossen.

## Was nicht vorab festgelegt ist

- Unterkategorien der Fehleranalyse (z. B. Ursachen neuer Kontrastmeldungen): explorativ, als solche gekennzeichnet.
- Ergebnisse der Nutzerstudie: qualitativ, siehe `INTERVIEWLEITFADEN.md`.

## Änderungen nach der Festlegung

| Datum | Änderung | Grund |
|---|---|---|
| 9.12.2026 | Auswertung des präregistrierten Laufs (v141.5, live) in BERICHT-MASTERARBEIT.md, Abschnitt 4.0. Zusätzlich der vorgesehene Offline-Lauf. | – |
| 9.12.2026 | v141.6: Panel gegen Seiten-CSS abgeschirmt, neuer Testfall `k10-panel-seiten-css` und Mutation `panel-ohne-css-schutz`. Anlass: 86 Panel-Kontrastmeldungen auf 11 Seiten. Die Liste der 11 Seiten enthielt eine Seite der Testmenge (dequeuniversity …form_field_multiple_labels); ausgewertet wurde nur, welche Panel-Elemente betroffen sind; der Testfall bildet allgemeine Muster nach (globale div-/span-Regeln), keine bestimmte Seite. Betrifft nur das Panel, keine Hauptkennzahl außer „Verstöße des Panels“. | Transparenz: Kontakt mit der Testmenge |
| 12.12.2026 | Nachträgliche Sensitivitätsanalyse: Holm-Korrektur über H1, H3, H4, H5 (einseitige Bootstrap-p-Werte) und H6 als Äquivalenztest (kleinste Grenze, bei der das 90-%-Intervall eingeschlossen ist). Zusätzliche, nicht präregistrierte Kennzahl: Laufzeit (Hauptthread). | Einwände zu multiplem Testen und zur Formulierung von H6; Laufzeit war nicht gemessen. Präregistrierte Urteile bleiben maßgeblich. |
| 14.12.2026 | Zwei nachträgliche Recall-Kennzahlen: (a) strenger Recall, korrigiert: Kontrastkorrekturen zählen als belegt, weil sie keinen Namen setzen und über die WCAG-Formel objektiv geprüft sind; (b) Recall im Zielbereich: nur Verstoßtypen, für die AugmentAble Funktionen hat (Liste in `scripts/paired.mjs`, `ZIEL`). Berichtet neben, nicht anstelle der präregistrierten Kennzahlen. | Definitionsfehler gefunden: Der strenge Recall wertete 94 objektiv behobene Kontrastfälle als nicht belegt. Einordnung der 6 % (Strukturregeln werden bewusst nicht behandelt). |
| 14.12.2026 | v141.7: Zoom wieder erlaubt, iframes ohne Namen erhalten einen Namen aus ihrer Herkunft. Zielbereich um `frame-title`, `meta-viewport`, `meta-viewport-large` erweitert. 5 neue Testfälle, 3 neue Mutationen. | neue Funktionen; Zielbereich = Verstoßtypen, für die AugmentAble Funktionen hat |
