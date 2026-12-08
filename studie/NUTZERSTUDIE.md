# Nutzerstudie mit Testpersonen (Empfehlung 9)

## Infrastruktur (vorhanden)

| Was | Wie |
|---|---|
| Installation | Store-Link (nicht gelistet), sobald Google die Erweiterung freigegeben hat |
| Zugang zur KI | Zugangscode je Person: `npm run code -- neu "P01"` (nur Pseudonyme, keine Namen oder E-Mail-Adressen) |
| Nutzung messen | `npm run code -- nutzung`: Anfragen je Code und Tag; es werden keine Bilder und keine Seitenadressen gespeichert |
| Beenden | `npm run code -- sperren AA-…` |
| Datenschutz | https://augmentable-proxy.augmentable.workers.dev/datenschutz |

## Ablauf

1. **Einverständnis** (schriftlich oder aufgezeichnet mündlich, barrierefrei vorgelesen): Zweck, freiwillig, jederzeit abbrechbar, Pseudonym, was gespeichert wird (Zugangscode, Zahl der Anfragen, Zeitpunkt), keine Bilder und keine Seiteninhalte. Klären, ob die Hochschule eine Ethikprüfung verlangt.
2. **Vorgespräch** (10 min): Screenreader, Browser, Erfahrung, typische Webseiten, größte Hürden.
3. **Einrichtung** gemeinsam: Erweiterung installieren, Zugangscode eintragen, Panel finden (Tastatur: Tab zum Griff ⠿).
4. **Aufgabenteil** nach `SCREENREADER-PROTOKOLL.md`.
5. **Alltagsphase** (1–2 Wochen): normal surfen, AugmentAble an. Kurzes Tagebuch oder Sprachnachricht bei Auffälligkeiten.
6. **Abschlussgespräch** (20 min): SUS, offene Fragen, „Würden Sie es weiter verwenden?“
7. Codes sperren, Nutzung exportieren (`npm run code -- nutzung > studie/nutzung.txt`).

## Leitfragen Abschlussgespräch

- Wann hat AugmentAble geholfen? Beispiel?
- Wurde etwas Falsches vorgelesen? Wie gemerkt?
- Waren die Bildbeschreibungen zu lang, zu kurz, passend?
- Hat das Panel gestört (Fokus, Ansagen)?
- Was fehlt?

## Stichprobe

5–8 Personen genügen, um die meisten Bedienprobleme zu finden. Für Zeitvergleiche ohne/mit sind mehr Personen nötig; die Ergebnisse deshalb vor allem qualitativ berichten.
