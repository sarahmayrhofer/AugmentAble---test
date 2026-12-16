// Datenschutzerklärung der Erweiterung, ausgeliefert unter /datenschutz und /privacy.
// Herausgeber und Kontakt kommen aus wrangler.toml (PUBLISHER, CONTACT_EMAIL).
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function privacyPage(env) {
  const publisher = esc(env.PUBLISHER || 'AugmentAble');
  const mail = esc(env.CONTACT_EMAIL || '');
  const contact = mail ? `<a href="mailto:${mail}">${mail}</a>` : '(Kontaktadresse folgt)';
  const contactEn = mail ? `<a href="mailto:${mail}">${mail}</a>` : '(contact address to follow)';
  const updated = esc(env.PRIVACY_UPDATED || '2026-12-02');
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AugmentAble – Datenschutzerklärung / Privacy Policy</title>
<style>
  body { font: 17px/1.6 system-ui, sans-serif; max-width: 46rem; margin: 0 auto; padding: 1.5rem; color: #111; background: #fff; }
  h1 { font-size: 1.6rem; } h2 { font-size: 1.25rem; margin-top: 2rem; } h3 { font-size: 1.05rem; margin-top: 1.4rem; }
  a { color: #0b57d0; } a:focus-visible { outline: 3px solid #0b57d0; outline-offset: 2px; }
  .lang { border-top: 2px solid #ccc; margin-top: 3rem; padding-top: 1rem; }
  small { color: #444; }
</style>
</head>
<body>
<main>
<h1>AugmentAble – Datenschutzerklärung</h1>
<p><small>Stand: ${updated} · <a href="#en" hreflang="en">English version below</a></small></p>

<h2>Verantwortlich</h2>
<p>${publisher}<br>Kontakt: ${contact}</p>

<h2>Kurz gesagt</h2>
<ul>
  <li>Alle Verbesserungen (Kontrast, Beschriftungen, Landmarks, Überschriften) laufen <strong>nur lokal</strong> in Ihrem Browser.</li>
  <li>Die <strong>KI-Bildbeschreibung ist standardmäßig ausgeschaltet</strong>. Nur wenn Sie sie einschalten, werden Bilder und Symbole an einen KI-Dienst gesendet.</li>
  <li>Wir speichern <strong>keine Bilder</strong>, keine besuchten Adressen und keinen Browserverlauf. Es gibt kein Tracking, keine Werbung und keinen Verkauf von Daten.</li>
</ul>

<h2>Welche Daten werden verarbeitet?</h2>
<h3>Im Browser (lokal)</h3>
<p>Ihre Einstellungen (KI an/aus, Zugangscode oder eigener HuggingFace-Key) werden im Speicher der Erweiterung in Ihrem Browser abgelegt (<code>chrome.storage.local</code>) und nicht an uns übertragen, außer der Zugangscode bei jeder KI-Anfrage.</p>

<h3>Bei eingeschalteter KI-Bildbeschreibung</h3>
<p>Für Bilder ohne Beschreibung und für Schaltflächen oder Links, die nur ein Symbol ohne Namen zeigen, sendet die Erweiterung nacheinander (etwa eine Anfrage alle 6 Sekunden):</p>
<ul>
  <li>das Bild, verkleinert auf höchstens 512 Pixel, oder – wenn die Website das Auslesen nicht erlaubt – die öffentliche Adresse des Bildes; bei Symbolen ein kleines Bild des Symbols (128 Pixel) und, falls vorhanden, das letzte Wort der Linkadresse (z. B. „/warenkorb“, ohne Parameter),</li>
  <li>einen kurzen Kontext von der Seite (Bildunterschrift, nächste Überschrift oder Seitentitel, höchstens 200 Zeichen) und die Seitensprache,</li>
  <li>Ihren Zugangscode.</li>
</ul>
<p><strong>Mit Zugangscode</strong> gehen diese Daten an den AugmentAble-Dienst (betrieben auf Cloudflare Workers). Der Dienst leitet Bild und Kontext an ein KI-Modell weiter – derzeit über den HuggingFace Inference Router (HuggingFace wählt den ausführenden Anbieter) oder über Microsoft Azure OpenAI – und gibt die Beschreibung zurück. Der Dienst speichert:</p>
<ul>
  <li>den Zugangscode und eine frei gewählte Bezeichnung (Pseudonym),</li>
  <li>pro Code und Tag die Anzahl der Anfragen (für Nutzungsgrenzen),</li>
  <li>einen Zwischenspeicher aus einem SHA-256-Prüfwert der Anfrage und der erzeugten Beschreibung, damit dasselbe Bild nicht erneut an die KI gesendet wird. Aus dem Prüfwert lässt sich das Bild nicht wiederherstellen.</li>
</ul>
<p>Cloudflare verarbeitet als technischer Betreiber kurzzeitig Verbindungsdaten wie die IP-Adresse. Wir werten diese nicht aus.</p>
<p><strong>Mit eigenem HuggingFace-Key</strong> sendet die Erweiterung die Daten direkt an HuggingFace; es gelten die Datenschutzbestimmungen von HuggingFace. Der AugmentAble-Dienst ist dann nicht beteiligt.</p>

<h2>Zweck und Rechtsgrundlage</h2>
<p>Die Daten werden ausschließlich verarbeitet, um Bildbeschreibungen für Screenreader zu erzeugen, auf Ihren ausdrücklichen Wunsch (Einschalten der Funktion; Art. 6 Abs. 1 lit. a und b DSGVO). Sie können die Funktion jederzeit im Panel oder in den Einstellungen ausschalten.</p>

<h2>Speicherdauer und Löschung</h2>
<p>Zugangscodes, Nutzungszähler und Zwischenspeicher werden gelöscht, sobald sie für den Dienst nicht mehr benötigt werden, spätestens mit Ende des Projekts. Auf Anfrage löschen wir Ihren Zugangscode und die zugehörigen Zähler sofort. Lokale Einstellungen entfernen Sie, indem Sie die Erweiterung deinstallieren.</p>

<h2>Ihre Rechte</h2>
<p>Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Widerspruch und Datenübertragbarkeit sowie das Recht, eine Einwilligung zu widerrufen und sich bei einer Datenschutz-Aufsichtsbehörde zu beschweren. Wenden Sie sich dazu an ${contact}.</p>

<section class="lang" id="en" lang="en">
<h1>AugmentAble – Privacy Policy</h1>
<p><small>Last updated: ${updated}</small></p>
<h2>Controller</h2>
<p>${publisher}<br>Contact: ${contactEn}</p>
<h2>Summary</h2>
<ul>
  <li>All fixes (contrast, labels, landmarks, headings) run <strong>locally</strong> in your browser.</li>
  <li><strong>AI image description is off by default.</strong> Images and icons are only sent to an AI service after you turn it on.</li>
  <li>We do <strong>not store images</strong>, visited URLs or browsing history. No tracking, no ads, no sale of data.</li>
</ul>
<h2>What is processed</h2>
<p><strong>Locally:</strong> your settings (AI on/off, access code or your own HuggingFace key) are kept in the extension's browser storage.</p>
<p><strong>With AI description turned on</strong>, for images without a description and for buttons or links that only show an icon without a name, the extension sends, one at a time (about one request every 6 seconds): the image scaled to at most 512 px, or its public URL if the site does not allow reading it (for icons: a small 128 px picture of the icon and, if present, the last word of the link address such as "/cart", without parameters); a short page context (caption, nearest heading or page title, max. 200 characters) and the page language; and your access code.</p>
<p><strong>With an access code</strong>, this goes to the AugmentAble service (hosted on Cloudflare Workers), which forwards image and context to an AI model – currently via the HuggingFace Inference Router (HuggingFace selects the provider) or Microsoft Azure OpenAI – and returns the description. The service stores the access code with a pseudonymous label, a per-code daily request count (for usage limits), and a cache of a SHA-256 hash of the request plus the generated description. The image cannot be reconstructed from the hash. Cloudflare briefly processes connection data such as IP addresses as the hosting provider; we do not analyse it.</p>
<p><strong>With your own HuggingFace key</strong>, data goes directly to HuggingFace under their privacy policy; the AugmentAble service is not involved.</p>
<h2>Purpose, retention, your rights</h2>
<p>Data is processed solely to generate image descriptions for screen reader users, at your explicit request (GDPR Art. 6(1)(a),(b)). Codes, counters and cache are deleted when no longer needed, at the latest when the project ends; on request we delete your code and counters immediately. You have the right to access, rectification, erasure, restriction, objection, portability, to withdraw consent, and to lodge a complaint with a supervisory authority. Contact: ${contactEn}.</p>
</section>
</main>
</body>
</html>`;
}
