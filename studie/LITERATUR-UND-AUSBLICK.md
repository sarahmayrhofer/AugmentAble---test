# Literatur zu Overlays und Recht, Ausblick für AugmentAble

Arbeitsgrundlage für die Kapitel „Verwandte Arbeiten“, „Abgrenzung“ und „Ausblick“. Zahlen und Fassungen vor dem Zitieren an der Originalquelle prüfen; Abrufdatum in der Arbeit angeben.

## Teil A: Quellen

### Overlays

| Quelle | Kernaussage | Hinweis |
|---|---|---|
| Overlay Fact Sheet, https://overlayfactsheet.com (Repository: https://github.com/IntrepidRealist/overlayfactsheet) | Gemeinschaftliche Stellungnahme: Overlays können die versprochene Barrierefreiheit nicht herstellen; Unterzeichnende u. a. Mitwirkende an WCAG, ARIA und HTML | Zahl der Unterzeichnenden wächst (Start 2021: 233; spätere Angaben 570 bis über 800). Aktuelle Zahl mit Abrufdatum zitieren. |
| European Disability Forum und IAAP: Joint statement on accessibility overlays (Mai 2023), https://www.edf-feph.org/publications/joint-statement-on-accessibility-overlays/ | Overlays stellen keine Konformität mit EU-Recht her; sie dürfen assistive Technologien nicht behindern; das Erkennen assistiver Technologie verrät Behinderungsdaten; Verantwortung liegt beim Betreiber | europäische Perspektive, für die Arbeit besonders passend |
| Europäische Kommission, Web accessibility, https://digital-strategy.ec.europa.eu/en/policies/web-accessibility | verweist auf die Bedenken von EDF, Nutzer:innen und Fachleuten; Leitfaden der Kommission zu Overlays (Dezember 2023) | Leitfaden selbst noch lesen |
| FTC: Final Order gegen accessiBe (April 2025), https://www.ftc.gov/news-events/news/press-releases/2025/04/ftc-approves-final-order-requiring-accessibe-pay-1-million; Vorschlag Januar 2025: https://www.ftc.gov/news-events/news/press-releases/2025/01/ftc-order-requires-online-marketer-pay-1-million-deceptive-claims-its-ai-product-could-make-websites | 1 Mio. US-Dollar; Verbot der Behauptung, ein automatisches Produkt mache Websites WCAG-konform, ohne Beleg | US-Verbraucherschutz, kein EU-Recht |
| WebAIM: Survey of Web Accessibility Practitioners #3, https://webaim.org/projects/practitionersurvey3/ | 67 % aller Befragten und 72 % der Befragten mit Behinderung halten Overlays, Plugins oder Widgets für „not at all“ oder „not very effective“; 2,4 % der Befragten mit Behinderung „very effective“ | Umfrage unter Fachleuten (Teilgruppe mit Behinderung), nicht unter Nutzer:innen allgemein; Stichprobe nicht kontrolliert |

### Häufigste Barrieren

| Quelle | Kernaussage |
|---|---|
| WebAIM Million 2025, https://webaim.org/projects/million/2025 | 94,8 % der 1 Mio. meistbesuchten Startseiten mit erkennbaren WCAG-2-A/AA-Fehlern; 96 % aller Fehler in sechs Kategorien, seit fünf Jahren dieselben: geringer Kontrast, fehlende Alt-Texte, fehlende Formular-Labels, leere Links, leere Buttons, fehlende Dokumentsprache. Genau diese sechs adressiert AugmentAble. |
| WebAIM Screen Reader User Survey #11 (2026), https://webaim.org/projects/screenreadersurvey11/ | Nutzung von Screenreadern, häufigste Probleme (in #10: CAPTCHA) |

### Datensätze und verwandte Systeme

| Quelle | Bezug |
|---|---|
| N. Fathallah, D. Hernández, S. Staab: AccessGuru: Leveraging LLMs to Detect and Correct Web Accessibility Violations in HTML Code. ASSETS 2025. arXiv:2507.19549, https://arxiv.org/abs/2507.19549 | Quelle des Benchmarks. Korrigiert Verstöße mit einem Sprachmodell im HTML-Code (Werkzeug für Entwickler:innen), berichtet bis zu 84 % Rückgang eines gewichteten Verstoß-Scores. Nicht direkt mit AugmentAble vergleichbar: andere Kennzahl, Korrektur im Quellcode statt zur Laufzeit im Browser der Nutzerin. |
| D. Gurari et al.: Captioning Images Taken by People Who Are Blind. ECCV 2020 | VizWiz-Captions |
| W3C: WCAG 2.1 und 2.2 | Maßstab |

### Recht (EU und Österreich)

| Quelle | Inhalt |
|---|---|
| Richtlinie (EU) 2019/882 (European Accessibility Act) | Barrierefreiheit bestimmter Produkte und Dienstleistungen, anwendbar seit 28.6.2025 |
| Barrierefreiheitsgesetz (BaFG), BGBl. I Nr. 76/2023, https://www.ris.bka.gv.at/eli/bgbl/I/2023/76 | österreichische Umsetzung; Marktüberwachung beim Sozialministeriumservice (Landesstelle Oberösterreich); Kleinstunternehmen mit Dienstleistungen ausgenommen; Vermutung der Konformität bei Einhaltung harmonisierter Normen |
| Richtlinie (EU) 2016/2102 und Web-Zugänglichkeits-Gesetz (WZG), BGBl. I Nr. 59/2019 | öffentliche Stellen; Erklärung zur Barrierefreiheit |
| EN 301 549 (V3.2.1, 2021-03) | harmonisierte Norm, verweist für Webinhalte auf WCAG 2.1 AA; Überarbeitung im Zuge des EAA angekündigt, aktuelle Fassung prüfen |
| Sozialministerium, https://www.sozialministerium.gv.at/Themen/Soziales/Menschen-mit-Behinderungen/Barrierefreiheitsgesetz.html; WKO-FAQ, https://www.wko.at/internetrecht/barrierefreiheitsgesetz-im-e-commerce-faq | Erläuterungen |

Kernaussage für die Arbeit: Das Recht verbietet Overlays nicht, misst aber das Ergebnis. Verantwortlich bleibt der Betreiber. AugmentAble ist kein Werkzeug des Betreibers, sondern ein Hilfsmittel der Nutzerin, und erhebt keinen Anspruch auf Konformität.

## Teil B: Mögliche Verbesserungen von AugmentAble

Geordnet nach Nutzen und Risiko. „Messung“ nennt, wie die Testumgebung die Verbesserung prüfen kann.

### Mehr Barrieren abdecken

| # | Verbesserung | Nutzen | Risiko | Messung |
|---|---|---|---|---|
| 1 | Zoom wieder erlauben (`user-scalable=no`, `maximum-scale` entfernen) | hoch für Menschen mit Restsehen; 52 Fälle im Benchmark | sehr gering | Regel `meta-viewport`, Testfall |
| 2 | Namen für `iframe` aus Titel oder Herkunft („YouTube-Video“, „Karte“) | mittel | gering | Regel `frame-title` |
| 3 | Icon-Buttons per Bildmodell benennen: Ausschnitt des Buttons an das Modell („Lupe“ → „Suche“) | hoch: leere Buttons gehören zu den sechs häufigsten Fehlern | mittel (Fehlbenennung) | `button-name`, Handbewertung |
| 4 | Leere Links per Sprachmodell benennen (Ziel-URL, Umgebungstext, Icon) | hoch: größter Block im Benchmark (186), bisher kaum behoben | mittel; als automatisch gekennzeichnet | `link-name`, Handbewertung |
| 5 | Formularfelder über die sichtbare Nähe beschriften (Position auf dem Bildschirm statt DOM-Nachbar) | mittel | mittel | `label`, Testfälle |
| 6 | Hauptbereich (`main`) nur setzen, wenn eindeutig erkennbar (Leseansicht-Verfahren) | mittel | mittel bis hoch | `landmark-one-main`, Screenreader-Protokoll |

Strukturänderungen (Überschriftenebenen, ARIA-Rollen, doppelte IDs) bleiben bewusst ausgenommen.

### Vertrauen und Kontrolle

| # | Verbesserung | Bezug |
|---|---|---|
| 7 | Automatisch Ergänztes kennzeichnen, wählbar: Präfix („Automatisch: …“), `aria-description` oder nur im Panel | Interviewfrage L12 |
| 8 | Unsichere Beschreibungen nicht setzen oder als unsicher kennzeichnen (Modell gibt Sicherheit mit an) | Halluzinationen; L10, L11 |
| 9 | Sensible Seiten ausnehmen (Banking, Webmail, Gesundheit): Liste und Schalter je Seite | Datenschutz; L11 |
| 10 | „Beschreibung falsch“ per Tastenkürzel: lokal entfernen, optional anonym melden | Fehlerquote im Betrieb messbar |
| 11 | Auf Wunsch ausführlicher beschreiben oder Text im Bild vorlesen (Tastenkürzel am Bild) | kurze Alt-Texte bleiben Standard; L7 |

### Bedienung

| # | Verbesserung |
|---|---|
| 12 | Tastenkürzel für alle Funktionen; Ansagen sparsam und abschaltbar |
| 13 | Einstellungen je Funktion (Kontrast, Namen, KI) und je Seite |
| 14 | Panel ganz ausblendbar; Bedienung nur über Tastenkürzel und Optionsseite |

### Technik und Datenschutz

| # | Verbesserung |
|---|---|
| 15 | Modell im Browser (lokal, z. B. über WebGPU oder eingebaute Browser-KI): keine Bilder an Dritte |
| 16 | Firefox und Edge (Edge mit geringem Aufwand, da Chromium) |
| 17 | Verhalten auf Single-Page-Apps und nachgeladenen Inhalten gezielt testen |

### Evaluation

| # | Verbesserung |
|---|---|
| 18 | Evaluation auf aktuellen echten Seiten (österreichische und deutsche Behörden, Shops, Banken, Nachrichten) mit Bewertungsbogen für echte Webseitenbilder |
| 19 | Vergleich der KI-Beschreibungen mit nutzerseitigen Werkzeugen (Chrome-Bildbeschreibungen, JAWS Picture Smart, Be My AI) |
| 20 | Barrierefreiheit der Optionsseite und des Store-Eintrags mit Screenreader prüfen |

Für die Arbeit: 1 und 2 lassen sich mit wenig Aufwand umsetzen und messen; 3, 4, 7 und 8 sind der natürliche nächste Schritt und gehören in den Ausblick, ergänzt um die Ergebnisse der Interviews.
