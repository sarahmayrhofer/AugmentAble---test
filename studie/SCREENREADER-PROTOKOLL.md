# Screenreader-Protokoll (Empfehlung 8)

Ziel: prüfen, ob sich die Nutzung mit AugmentAble **tatsächlich** verbessert, nicht nur die axe-Zahlen.

## Aufbau

- **Screenreader:** NVDA (aktuelle Version) mit Chrome; wenn möglich zusätzlich JAWS.
- **Bedingungen:** jede Aufgabe einmal **ohne** und einmal **mit** AugmentAble. Die Reihenfolge wechselt je Person (A/B, B/A), damit der Lerneffekt sich ausgleicht.
- **Seiten:** 4 Seiten aus dem AccessGuru-Datensatz mit vielen gefundenen Problemen, dazu die Spielwiese (GitHub Pages) als Kontrolle.
- **Aufzeichnung:** Bildschirm und Sprachausgabe mitschneiden (NVDA: Sprachbetrachter). Nur mit Einverständnis, siehe Nutzerstudie.

## Aufgaben (je Seite)

| Nr | Aufgabe | Gemessen |
|---|---|---|
| 1 | Finde die Suche und suche nach „Kontakt“. | Zeit, gelöst ja/nein, Zahl der Tastendrücke |
| 2 | Wechsle zum Hauptinhalt und lies die erste Überschrift vor. | Zeit, gelöst, Navigationsweg (H, D, Tab) |
| 3 | Beschreibe das erste große Bild. | Was wurde vorgelesen? Stimmt es? |
| 4 | Fülle das erste Formularfeld aus. Wofür ist es? | Feldname verstanden ja/nein |
| 5 | Öffne das Menü und nenne drei Punkte. | Zeit, gelöst |

## Protokollbogen (je Aufgabe)

```
Person: P__   Seite: ________   Bedingung: ohne / mit   Reihenfolge: A/B
Aufgabe: __   Start: __:__   Ende: __:__   gelöst: ja / teilweise / nein
Vorgelesen (wörtlich, wichtigste Stelle): ______________________________
Irreführend oder störend vorgelesen: ________________________________
Hilfe nötig: ja / nein    Kommentar: ____________________________________
```

## Nach jeder Bedingung

- **SUS** (System Usability Scale, 10 Fragen, deutsche Fassung)
- „Was war hilfreich, was hat gestört?“ (offen)
- Speziell: „Wurde etwas vorgelesen, das nicht stimmte?“ (Schaden, vergleiche Abschnitt 4.5 im Bericht)

## Auswertung

Gelöst-Quote und Zeit ohne/mit (gepaart, Wilcoxon), SUS-Differenz, Liste aller irreführenden Ansagen mit Ursache (KI, geratener Name, Kontrast).
