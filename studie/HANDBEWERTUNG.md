# Handbewertung (Empfehlung 2)

Zwei Bögen entstehen bei jeder vollen Evaluation (GitHub → Actions → Evaluation → Artefakt `evaluation-…`):

| Datei | Was wird bewertet | Umfang |
|---|---|---|
| `results/fixed/manual_review_sample.csv` | Vom Skript gesetzte Namen (aria-label) – stimmen sie? | 300 zufällige Fälle (Seed 42) |
| `results/fixed/rating_sheet.csv` | KI-Alt-Text gegen menschliche Beschreibung, **blind** (Text A/B, Herkunft verdeckt) | 100 VizWiz-Bilder |

## Ablauf

1. Beide CSV in Excel oder LibreOffice öffnen (Trennzeichen Komma, UTF-8).
2. **Zwei Personen** bewerten unabhängig voneinander. Die zweite Person sieht die Bewertungen der ersten nicht.
3. `rating_key.csv` erst **nach** der Bewertung öffnen.
4. Ausgefüllte Dateien als `…_person1.csv` und `…_person2.csv` speichern und in `studie/bewertungen/` ablegen.

## Namen (`manual_review_sample.csv`)

Spalte `bewertung_mensch`:

| Wert | Bedeutung | Beispiel |
|---|---|---|
| `korrekt` | Der Name beschreibt die Funktion so, dass man ohne Bild weiß, was passiert | Lupen-Button → „Search“ |
| `teilweise` | Richtung stimmt, aber ungenau oder unvollständig | Warenkorb-Link → „Link“ mit Ziel-URL |
| `falsch` | Irreführend oder beschreibt etwas anderes | Menü-Button → „Close“ |

Zum Nachsehen die Spalte `url` öffnen. Ist die Seite nicht mehr erreichbar, reicht `html`.

**Auswertung:** Präzision = korrekt / (korrekt + teilweise + falsch), getrennt nach `herkunft` (vor allem „aus CSS-Klasse geraten“: bisher zwischen 39,6 % und 100 % eingegrenzt). Übereinstimmung zwischen beiden Personen mit Cohens κ.

## Alt-Texte (`rating_sheet.csv`)

| Spalte | Skala |
|---|---|
| `korrekt_1-5` | 1 = falsch … 5 = alles stimmt |
| `relevant_1-5` | 1 = Nebensache beschrieben … 5 = das Wichtigste für eine blinde Person |
| `laenge_ok_ja_nein` | passt die Länge für einen Screenreader? |
| `erfunden_ja_nein` | enthält der Text etwas, das nicht im Bild ist? |

**Auswertung:** Mittelwerte KI gegenüber Mensch mit gepaartem Wilcoxon-Test, Anteil erfundener Inhalte je Herkunft, κ (gewichtet) zwischen den Personen.
