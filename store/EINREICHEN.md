# Chrome Web Store: Einreichen

Alles, was im Developer Dashboard eingetragen werden muss, in der Reihenfolge der Formulare.
Dateien erzeugt `npm run build:store`. Sie liegen in `store/out/`.

## 0. Vorher (einmalig)

1. Auf https://chrome.google.com/webstore/devconsole mit dem Google-Konto für **augmentable.jku@gmail.com** anmelden. Die Zwei-Faktor-Anmeldung muss aktiv sein.
2. Die Registrierungsgebühr (5 $) zahlen und das Konto bestätigen.
3. Unter **Konto**:
   - Herausgebername **AugmentAble** eintragen.
   - Die Kontakt-E-Mail bestätigen.
4. Prüfen, dass `https://augmentable-proxy.augmentable.workers.dev/datenschutz` erreichbar ist. Die genaue Adresse steht in `proxy/config.json`.

## 1. Paket hochladen

Auf **Neues Element** klicken, dann `store/out/augmentable-<version>.zip` hochladen.

## 2. Store-Eintrag (Store listing)

**Sprache:** Deutsch. Englisch kann über „Übersetzung hinzufügen“ mit dem Text unten ergänzt werden.

**Kurzbeschreibung** (kommt aus dem Manifest, max. 132 Zeichen):
> Macht Webseiten zugänglicher: Kontrast, fehlende Beschriftungen, Landmarks, Überschriften – optional KI-Bildbeschreibung.

**Beschreibung (Deutsch):**
```
AugmentAble macht Webseiten für Menschen mit Seh- oder anderen Einschränkungen leichter nutzbar – direkt beim Surfen, ohne dass die Website geändert werden muss.

Was AugmentAble auf jeder Seite verbessert (lokal im Browser):
• Zu schwacher Textkontrast wird auf die WCAG-Mindestwerte angehoben.
• Formularfelder, Buttons und Links ohne Beschriftung bekommen einen Namen – nur aus Informationen, die auf der Seite stehen.
• Fehlende Landmarks („Hauptinhalt“) und ein Link „Zum Hauptinhalt springen“ werden ergänzt.
• Überschriften-Struktur und fehlende Beschriftungen werden im Panel gemeldet.
• Sichtbarer Tastaturfokus.

KI-Bildbeschreibung (optional, standardmäßig aus):
Bilder ohne Alternativtext bekommen eine kurze Beschreibung in der Sprache der Seite, die Screenreader vorlesen. Zum Einschalten genügt ein Zugangscode vom AugmentAble-Team – ein eigenes KI-Konto ist nicht nötig. Alternativ kann ein eigener HuggingFace-Key verwendet werden.

Das Panel unten rechts zeigt, was geändert wurde. Mit „Outlines ON“ werden alle Änderungen auf der Seite markiert.

Datenschutz: Ohne KI verlässt nichts den Browser. Mit KI werden nur die Bilder (verkleinert) und ein kurzer Seitenkontext zur Beschreibung übertragen; Bilder werden nicht gespeichert. Kein Tracking, keine Werbung.

AugmentAble ist ein Forschungsprojekt. Feedback gerne an augmentable.jku@gmail.com.
```

**Beschreibung (Englisch):**
```
AugmentAble makes websites easier to use for people with visual and other impairments – while you browse, without changing the website.

What AugmentAble fixes on every page (locally in your browser):
• Raises low text contrast to WCAG minimums.
• Gives unlabeled form fields, buttons and links a name – only from information already on the page.
• Adds missing landmarks ("main") and a "Skip to main content" link.
• Reports heading structure problems and missing labels in its panel.
• Visible keyboard focus.

AI image description (optional, off by default):
Images without alt text get a short description in the page's language for screen readers. All you need is an access code from the AugmentAble team – no AI account required. You can also use your own HuggingFace key.

The panel in the bottom-right corner shows what was changed. "Outlines ON" highlights every change on the page.

Privacy: without AI, nothing leaves your browser. With AI, only the images (scaled down) and a short page context are sent to be described; images are not stored. No tracking, no ads.

AugmentAble is a research project. Feedback: augmentable.jku@gmail.com.
```

**Kategorie:** Barrierefreiheit (Accessibility)

**Grafiken:**
- Store-Symbol: `store/out/store-icon-128.png`
- Screenshots: `store/out/screenshot-1-seite.png` und `store/out/screenshot-2-einstellungen.png` (1280×800)
- Kleine Werbekachel: `store/out/promo-440x280.png`

**Website/Support:** leer lassen oder die Datenschutzseite angeben.

## 3. Datenschutz (Privacy practices)

**Alleiniger Zweck (Single purpose):**
```
AugmentAble improves the accessibility of web pages for people with disabilities: it fixes low contrast, missing labels and landmarks, and – only if the user turns it on – adds AI-generated alt text to images without a description.
```

**Begründung je Berechtigung:**

| Berechtigung | Begründung (zum Einfügen) |
|---|---|
| `storage` | `Stores the user's settings locally: whether AI image description is on, and the access code or the user's own API key.` |
| Host-Berechtigung (Proxy-Adresse, `router.huggingface.co`) | `Only used when the user turns on AI image description: the image is sent to the AugmentAble service (access code) or to HuggingFace (user's own key) to generate alt text. No other hosts are contacted.` |
| Content Script auf `http://*/*`, `https://*/*` | `Accessibility problems occur on any website, so the fixes (contrast, labels, landmarks, alt text) must run on the pages the user visits. The script only changes the page for accessibility; it does not read or send browsing data unless AI image description is turned on.` |

**Remote-Code:** „Nein, ich verwende keinen Remote-Code.“ Alle Skripte sind im Paket. Vom Server kommt nur Text (die Beschreibung).

**Datennutzung** (ankreuzen):
- ☑ **Website-Inhalte**: Bilder und kurzer Textkontext, nur bei eingeschalteter KI.
- ☑ **Authentifizierungsinformationen**: der Zugangscode bzw. der eigene API-Key.
- Alles andere bleibt leer: keine personenbezogenen Daten, keine Gesundheitsdaten, keine Finanzdaten, keine Standortdaten, kein Webverlauf, keine Nutzeraktivität, keine Kommunikation.

Alle drei Bestätigungen ankreuzen:
- ☑ Keine Weitergabe oder kein Verkauf an Dritte, außer für die genannten Zwecke.
- ☑ Keine Nutzung für Zwecke, die nichts mit dem alleinigen Zweck zu tun haben.
- ☑ Keine Nutzung für Kreditwürdigkeit oder Kreditvergabe.

**URL der Datenschutzerklärung:** `https://augmentable-proxy.augmentable.workers.dev/datenschutz`

## 4. Vertrieb (Distribution)

- **Sichtbarkeit: Nicht gelistet (Unlisted).** Nur wer den Link hat, kann installieren.
- Regionen: alle.

Danach auf **Zur Überprüfung einreichen** klicken. Nach der Freigabe steht unter „Store-Eintrag“ der Link für die Testpersonen.

## Neue Version hochladen

1. `@version` im Userscript erhöhen.
2. `npm run build:store` ausführen.
3. Im Dashboard unter **Paket** die neue ZIP hochladen und einreichen.

Installierte Erweiterungen aktualisieren sich danach von selbst.
