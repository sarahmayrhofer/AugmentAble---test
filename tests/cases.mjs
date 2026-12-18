// Ein Testfall je Kritikpunkt. Jeder Fall ist eine eigene kleine Seite (damit sich
// seitenweite Eingriffe wie lang oder Skip-Link nicht gegenseitig stören).
//
//   id        Kurzname
//   kritik    Bezug zum Review / zur Evaluation
//   erwartung Was ein korrektes Skript tun soll (Klartext, erscheint auch auf der Spielwiese)
//   html      Die Testseite
//   ai        true = mit KI-Zustimmung laufen (Mock-Antwort, kein echter API-Aufruf)
//   check     Läuft nach dem Skript im Browser; liefert { pass, detail }
//
// Hilfsfunktionen im Browser (von scripts/test-cases.mjs bereitgestellt):
//   __name(el)   zugänglicher Name nach axe
//   __ratio(el)  Kontrast Text/effektiver Hintergrund nach axe

const page = (body, { lang = 'en', title = 'Testfall', head = '' } = {}) =>
  `<!doctype html><html${lang ? ` lang="${lang}"` : ''}><head><meta charset="utf-8"><title>${title}</title>${head}</head><body><main id="inhalt"><h1>${title}</h1>${body}</main></body></html>`;

const GERMAN = 'Dies ist eine deutschsprachige Seite. Sie enthält genug Text, damit man die Sprache sicher erkennen kann. Wir verkaufen Bücher und Spiele für die ganze Familie, und die Lieferung ist in Österreich und Deutschland kostenlos. Bei Fragen ist unser Kundendienst von Montag bis Freitag für Sie da und hilft gerne weiter.';
const ENGLISH = 'This is an English page. It contains enough text so that the language can be detected reliably. We sell books and games for the whole family, and delivery is free in the United Kingdom and Ireland. If you have questions, our customer service is there for you from Monday to Friday and is happy to help.';

export const CASES = [
  // ─── K1 Kontrast ─────────────────────────────────────────────────────────────────────────
  {
    id: 'k1-dunkler-hintergrund', kritik: 'K1 Kontrast', titel: 'Graue Schrift auf fast schwarzem Grund',
    erwartung: 'Die Schrift wird heller (nicht schwarz) und erreicht mindestens 4,5:1.',
    html: page('<p id="t" style="color:#535557;background:#141618">Graue Schrift auf Schwarz (Ausgangskontrast 2,4:1)</p>'),
    check: () => { const r = __ratio(document.getElementById('t')); return { pass: r >= 4.5, detail: `Kontrast nachher ${r.toFixed(2)}:1` }; },
  },
  {
    id: 'k1-hintergrund-am-eltern', kritik: 'K1 Kontrast', titel: 'Hintergrund am Elternelement',
    erwartung: 'Der Hintergrund des Elternelements wird berücksichtigt; Kontrast danach mindestens 4,5:1. (v140 sieht hier keinen Hintergrund und tut nichts.)',
    html: page('<div style="background:#1b1f24;padding:8px"><span id="t" style="color:#5a6068">Grau auf dunklem Kasten</span></div>'),
    check: () => { const r = __ratio(document.getElementById('t')); return { pass: r >= 4.5, detail: `Kontrast nachher ${r.toFixed(2)}:1` }; },
  },
  {
    id: 'k1-heller-hintergrund', kritik: 'K1 Kontrast', titel: 'Hellgrau auf Weiß',
    erwartung: 'Die Schrift wird dunkler und erreicht mindestens 4,5:1.',
    html: page('<p id="t" style="color:#a0a0a0;background:#ffffff">Hellgrau auf Weiß</p>'),
    check: () => { const r = __ratio(document.getElementById('t')); return { pass: r >= 4.5, detail: `Kontrast nachher ${r.toFixed(2)}:1` }; },
  },
  {
    id: 'k1-marker-nur-bei-aenderung', kritik: 'K1 Kontrast (291 vs. 293)', titel: 'Schwarz auf Dunkelgrau',
    erwartung: 'Wird das Element als korrigiert markiert, muss der Kontrast danach auch stimmen. (v140 markiert es, ohne die Farbe zu ändern.)',
    html: page('<p id="t" style="color:#000000;background:#4d4d4d">Schwarz auf Dunkelgrau (2,5:1)</p>'),
    check: () => { const el = document.getElementById('t'); const r = __ratio(el); const m = el.hasAttribute('data-a11y-contrast');
      return { pass: !m || r >= 4.5, detail: `markiert: ${m}, Kontrast nachher ${r.toFixed(2)}:1` }; },
  },
  {
    id: 'k1-hintergrund-geschwister', kritik: 'K1 Kontrast (v141.5)', titel: 'Hintergrund in einem Geschwister-Element (Cookie-Dialog)',
    erwartung: 'Weißer Text auf einem blauen Knopf, dessen Farbe in einem darunterliegenden Geschwister-Element steckt (wie im Google-Cookie-Dialog), bleibt weiß. (v141.4 hielt den Hintergrund für weiß und färbte den Text grau: 26 der 71 neuen AA-Meldungen.)',
    html: page('<button style="position:relative;border:0;padding:0;width:220px;height:44px;background:transparent"><div style="position:absolute;inset:0;background:#1a73e8;border-radius:4px"></div><p id="t" style="position:relative;margin:0;color:#ffffff;line-height:44px">Consent</p></button>'),
    check: () => { const el = document.getElementById('t'); const r = __ratio(el); const c = getComputedStyle(el).color;
      return { pass: c === 'rgb(255, 255, 255)' && r >= 4.5, detail: `Farbe ${c}, Kontrast ${r.toFixed(2)}:1, markiert: ${el.hasAttribute('data-a11y-contrast')}` }; },
  },
  {
    id: 'k1-text-auf-foto', kritik: 'K1 Kontrast (v141.9, oebb.at)', titel: 'Weißer Text auf einem Foto',
    erwartung: 'Weißer Text über einem dunklen Bild (<img>, wie in Slidern und Teasern) bleibt weiß. Ein <img> hat keine Hintergrundfarbe; v141.8 hielt den Hintergrund deshalb für weiß und färbte den Text grau.',
    html: page('<div style="position:relative;width:600px;height:200px"><img alt="" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22600%22 height=%22200%22%3E%3Crect width=%22600%22 height=%22200%22 fill=%22%23202020%22/%3E%3C/svg%3E" style="position:absolute;inset:0;width:600px;height:200px"><h2 id="t" style="position:relative;margin:0;padding:40px;color:#ffffff">Neuer Fahrplan</h2></div>'),
    check: () => { const el = document.getElementById('t'); const c = getComputedStyle(el).color;
      return { pass: c === 'rgb(255, 255, 255)', detail: `Farbe ${c}, markiert: ${el.hasAttribute('data-a11y-contrast')}` }; },
  },
  {
    id: 'k1-text-auf-foto-ausserhalb', kritik: 'K1 Kontrast (v141.9, oebb.at)', titel: 'Weißer Text auf einem Foto, Slide außerhalb des Bildschirms',
    erwartung: 'Auch auf einer gerade nicht sichtbaren Slide (außerhalb des Bildschirms) bleibt weißer Text über einem Bild weiß.',
    html: page('<div style="position:relative;width:600px;height:200px;transform:translateX(3000px)"><img alt="" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22600%22 height=%22200%22%3E%3Crect width=%22600%22 height=%22200%22 fill=%22%23202020%22/%3E%3C/svg%3E" style="position:absolute;inset:0;width:600px;height:200px"><h2 id="t" style="position:relative;margin:0;padding:40px;color:#ffffff">Nightjet</h2></div>'),
    check: () => { const el = document.getElementById('t'); const c = getComputedStyle(el).color;
      return { pass: c === 'rgb(255, 255, 255)', detail: `Farbe ${c}, markiert: ${el.hasAttribute('data-a11y-contrast')}` }; },
  },
  {
    id: 'k1-versteckte-slide', kritik: 'K1 Kontrast (v141.9, oebb.at)', titel: 'Weißer Text auf einer ausgeblendeten Slide',
    erwartung: 'Text auf einer gerade ausgeblendeten Slide (display:none an der Slide, weißer Slide-Hintergrund, Foto darüber) wird nicht umgefärbt, solange er nicht dargestellt wird; sein echter Hintergrund ist unbekannt. Wird die Slide sichtbar, bleibt der Text weiß. (v141.8 färbte ihn grau.)',
    html: page('<div id="s" style="display:none;background:#ffffff"><div style="position:relative;width:600px;height:200px"><img alt="" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22600%22 height=%22200%22%3E%3Crect width=%22600%22 height=%22200%22 fill=%22%23202020%22/%3E%3C/svg%3E" style="position:absolute;inset:0;width:600px;height:200px"><h2 id="t" style="position:relative;margin:0;padding:40px;color:#ffffff">Nightjet</h2></div></div>'),
    check: async () => { const el = document.getElementById('t'); const vorher = getComputedStyle(el).color;
      document.getElementById('s').style.display = 'block'; await new Promise((r) => setTimeout(r, 2500));
      const c = getComputedStyle(el).color;
      return { pass: vorher === 'rgb(255, 255, 255)' && c === 'rgb(255, 255, 255)', detail: `ausgeblendet: ${vorher}, sichtbar: ${c}` }; },
  },
  {
    id: 'k1-text-neben-bild', kritik: 'K1 Kontrast (v141.9)', titel: 'Hellgrauer Text neben einem Bild',
    erwartung: 'Ein Bild daneben (nicht darunter) verhindert die Korrektur nicht: Hellgrau auf Weiß wird weiterhin auf mindestens 4,5:1 gebracht.',
    html: page('<div style="display:flex;gap:12px;background:#ffffff"><img alt="" width="80" height="80" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22%3E%3Crect width=%2280%22 height=%2280%22 fill=%22%23202020%22/%3E%3C/svg%3E"><p id="t" style="color:#a0a0a0">Hellgrau neben einem Bild</p></div>'),
    check: () => { const r = __ratio(document.getElementById('t')); return { pass: r >= 4.5, detail: `Kontrast nachher ${r.toFixed(2)}:1` }; },
  },
  {
    id: 'k1-guter-kontrast-bleibt', kritik: 'K1 Kontrast', titel: 'Guter Kontrast bleibt unverändert',
    erwartung: 'Text, der AAA schon erfüllt, wird nicht angefasst.',
    html: page('<p id="t" style="color:#222222;background:#ffffff">Dunkelgrau auf Weiß</p>'),
    check: () => { const el = document.getElementById('t'); return { pass: !el.hasAttribute('data-a11y-contrast') && getComputedStyle(el).color === 'rgb(34, 34, 34)', detail: getComputedStyle(el).color }; },
  },

  // ─── K2 Diagnosetext in title ────────────────────────────────────────────────────────────
  {
    id: 'k2-kein-warntext-im-title', kritik: 'K2 title-Warntext', titel: 'Leere Überschrift, Überschriftensprung, Submit ohne value',
    erwartung: 'Befunde erscheinen im Panel, aber kein Element bekommt einen title mit Warntext (der würde vorgelesen).',
    html: page('<h3>Sprung von H1 auf H3</h3><h2></h2><form><input type="submit"></form>'),
    check: () => { const w = [...document.querySelectorAll('[title]')].filter((e) => !e.closest('#a11y-panel') && e.title.startsWith('⚠'));
      return { pass: w.length === 0, detail: w.length ? w.map((e) => `<${e.tagName.toLowerCase()} title="${e.title}">`).join(', ') : 'kein Warntext in title' }; },
  },
  {
    id: 'k2-submit-neben-text', kritik: 'K2/K4 Überschreiben (Mutationstest)', titel: 'Submit-Button neben einem Text',
    erwartung: 'Der Submit-Button behält seinen Standardnamen, übernimmt nicht den Nachbartext und wird nicht fälschlich als „Feld ohne Label“ gemeldet. Gefunden durch Mutationstest.',
    html: page('<form><p>Newsletter abonnieren</p><input id="t" type="submit"></form>'),
    check: () => { const el = document.getElementById('t'); const n = __name(el); return { pass: n === 'Submit' && !el.hasAttribute('data-a11y-form') && !el.hasAttribute('data-a11y-label'), detail: `Name: „${n}“, als unbenannt gemeldet: ${el.hasAttribute('data-a11y-label')}` }; },
  },
  {
    id: 'k2-submit-behaelt-namen', kritik: 'K2 title-Warntext', titel: 'Submit-Button behält seinen Standardnamen',
    erwartung: 'Der Name bleibt „Submit“ (Browser-Standard) und wird nicht zu „⚠ input[submit] without label“.',
    html: page('<form><input id="t" type="submit"></form>'),
    check: () => { const n = __name(document.getElementById('t')); return { pass: !n.startsWith('⚠'), detail: `Name: „${n}“` }; },
  },

  // ─── K3 Platzhalter-Namen ────────────────────────────────────────────────────────────────
  {
    id: 'k3-button-ohne-quelle', kritik: 'K3 Platzhalter', titel: 'Button ohne jede Beschriftung',
    erwartung: 'Kein erfundener Name wie „Button“; stattdessen Hinweis im Panel.',
    html: page('<button id="t" class="fancy"></button>'),
    check: () => { const n = __name(document.getElementById('t')); return { pass: n !== 'Button', detail: `Name: „${n}“` }; },
  },
  {
    id: 'k3-link-ohne-quelle', kritik: 'K3 Platzhalter', titel: 'Leerer Link',
    erwartung: 'Kein URL-Label (Screenreader lesen die URL ohnehin vor); Hinweis im Panel.',
    html: page('<a id="t" href="/angebote/sommer-2026"></a>'),
    check: () => { const n = __name(document.getElementById('t')); return { pass: !/^https?:/.test(n) && n !== 'Link', detail: `Name: „${n}“` }; },
  },
  {
    id: 'k3-feld-nur-typ', kritik: 'K3 Platzhalter', titel: 'Telefonfeld ohne Label',
    erwartung: 'Kein Name aus dem Feldtyp („Tel“); Hinweis im Panel.',
    html: page('<form><input id="t" type="tel"></form>'),
    check: () => { const n = __name(document.getElementById('t')); return { pass: n.toLowerCase() !== 'tel', detail: `Name: „${n}“` }; },
  },
  {
    id: 'k3-select-typ', kritik: 'K3 Platzhalter', titel: 'Select ohne Label',
    erwartung: 'Kein Name „Select one“ (das ist der interne Typ).',
    html: page('<form><select id="t"><option>A</option></select></form>'),
    check: () => { const n = __name(document.getElementById('t')); return { pass: n !== 'Select one', detail: `Name: „${n}“` }; },
  },
  {
    id: 'k3-nachbartext', kritik: 'K3 Platzhalter', titel: 'Feld mit sichtbarem Text davor',
    erwartung: 'Der sichtbare Text „E-Mail-Adresse“ wird als Name übernommen.',
    html: page('<form><p>E-Mail-Adresse: <input id="t" type="email"></p></form>'),
    check: () => { const n = __name(document.getElementById('t')); return { pass: n === 'E-Mail-Adresse', detail: `Name: „${n}“` }; },
  },

  // ─── K4 Vorhandene Namen überschreiben ───────────────────────────────────────────────────
  {
    id: 'k4-umschliessendes-label', kritik: 'K4 Überschreiben', titel: 'Label umschließt das Feld (AccessGuru #33)',
    erwartung: 'Name bleibt „Geburtsdatum“ (v140 macht daraus „Fname“).',
    html: page('<form><label>Geburtsdatum <input id="t" name="fname" type="text"></label></form>'),
    check: () => { const n = __name(document.getElementById('t')); return { pass: n === 'Geburtsdatum', detail: `Name: „${n}“` }; },
  },
  {
    id: 'k4-input-image-alt', kritik: 'K4 Überschreiben', titel: 'Bild-Button mit alt (AccessGuru #45)',
    erwartung: 'Name bleibt „Clear Form“ (v140 macht daraus „Image“).',
    html: page('<form><input id="t" type="image" alt="Clear Form" src="icon.svg"></form>'),
    check: () => { const n = __name(document.getElementById('t')); return { pass: n === 'Clear Form', detail: `Name: „${n}“` }; },
  },
  {
    id: 'k4-title-vor-klasse', kritik: 'K4 Überschreiben (Mutationstest)', titel: 'Button mit title und erratbarer Klasse',
    erwartung: 'Ein vorhandener title-Name bleibt, auch wenn die CSS-Klasse einen anderen Namen nahelegt („close“ → „Close“). Gefunden durch Mutationstest: Ohne diesen Fall fiel nicht auf, wenn das Skript title nicht als Namen erkennt.',
    html: page('<button id="t" class="close-icon" title="Dialog schließen"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M2 2l12 12M14 2L2 14" stroke="#000"/></svg></button>'),
    check: () => { const el = document.getElementById('t'); const n = __name(el); return { pass: n === 'Dialog schließen' && !el.hasAttribute('aria-label'), detail: `Name: „${n}“, aria-label: ${el.getAttribute('aria-label')}` }; },
  },
  {
    id: 'k4-button-title', kritik: 'K4 Überschreiben', titel: 'Icon-Button mit title (AccessGuru #49)',
    erwartung: 'Name bleibt „Dokument hochladen“ (v140 macht daraus „Button“).',
    html: page('<button id="t" title="Dokument hochladen"><img src="icon.png" alt=""></button>'),
    check: () => { const n = __name(document.getElementById('t')); return { pass: n === 'Dokument hochladen', detail: `Name: „${n}“` }; },
  },
  {
    id: 'k4-label-for-sonderzeichen', kritik: 'K4/K8', titel: 'label[for] mit Leerzeichen in der ID',
    erwartung: 'Das Label wird erkannt, der Name bleibt „Größe“.',
    html: page('<form><label for="gr ö">Größe</label><input id="gr ö" name="size"></form>'),
    check: () => { const n = __name(document.getElementById('gr ö')); return { pass: n === 'Größe', detail: `Name: „${n}“` }; },
  },

  // ─── K5 <a> ohne href ──────────────────────────────────────────────────────────────────────
  {
    id: 'k5-anker-ohne-href', kritik: 'K5 aria-prohibited-attr', titel: 'Sprungmarke <a name> ohne href',
    erwartung: 'Kein aria-label (auf einem Element ohne Rolle verboten).',
    html: page('<a id="t" name="anker1"></a><p>Text</p>'),
    check: () => { const el = document.getElementById('t'); return { pass: !el.hasAttribute('aria-label'), detail: el.outerHTML }; },
  },

  // ─── K6 SVG verstecken ─────────────────────────────────────────────────────────────────────
  {
    id: 'k6-svg-mit-link', kritik: 'K6 SVG', titel: 'Link innerhalb einer SVG-Grafik (AccessGuru #24)',
    erwartung: 'Die SVG wird nicht mit aria-hidden versteckt, der Link „Los“ bleibt erreichbar.',
    html: page('<svg width="60" height="20"><a id="t" href="/start"><text x="0" y="15">Los</text></a></svg>'),
    check: () => { const a = document.getElementById('t'); const hidden = !!a.closest('[aria-hidden="true"]'); return { pass: !hidden && __name(a) === 'Los', detail: `versteckt: ${hidden}, Name: „${__name(a)}“` }; },
  },
  {
    id: 'k6-deko-svg', kritik: 'K6 SVG', titel: 'Rein dekorative SVG',
    erwartung: 'Eine SVG ohne Text/Titel/Link darf versteckt werden (aria-hidden).',
    html: page('<svg id="t" width="10" height="10"><path d="M0 0h10v10z"/></svg>'),
    check: () => { const s = document.getElementById('t'); return { pass: s.getAttribute('aria-hidden') === 'true', detail: s.outerHTML.slice(0, 80) }; },
  },

  // ─── K7 lang ───────────────────────────────────────────────────────────────────────────
  {
    id: 'k7-deutsche-seite', kritik: 'K7 lang', titel: 'Deutsche Seite ohne lang',
    erwartung: 'Nicht lang="en" setzen. Richtig ist lang="de" oder gar nichts.',
    html: page(`<p>${GERMAN}</p>`, { lang: null, title: 'Willkommen' }),
    check: () => { const l = document.documentElement.getAttribute('lang'); return { pass: l !== 'en', detail: `lang=${JSON.stringify(l)}` }; },
  },
  {
    id: 'k7-englische-seite', kritik: 'K7 lang', titel: 'Englische Seite ohne lang',
    erwartung: 'lang="en" wird gesetzt.',
    html: page(`<p>${ENGLISH}</p>`, { lang: null, title: 'Welcome' }),
    check: () => { const l = document.documentElement.getAttribute('lang'); return { pass: l === 'en', detail: `lang=${JSON.stringify(l)}` }; },
  },
  {
    id: 'k7-zu-wenig-text', kritik: 'K7 lang', titel: 'Seite mit sehr wenig Text',
    erwartung: 'Sprache nicht sicher erkennbar → nichts raten.',
    html: page('<p>Hallo</p>', { lang: null, title: 'Kurz' }),
    check: () => { const l = document.documentElement.getAttribute('lang'); return { pass: l === null, detail: `lang=${JSON.stringify(l)}` }; },
  },

  // ─── K8 Absturz ─────────────────────────────────────────────────────────────────────────
  {
    id: 'k8-id-mit-zeilenumbruch', kritik: 'K8 Absturz (glossier.com)', titel: 'Feld-ID endet auf Zeilenumbruch',
    erwartung: 'Kein Absturz; die übrigen Module laufen (hier: Kontrast wird korrigiert).',
    html: page('<form><input id="option1-Banana Pudding\n" name="flavor"></form><p id="t" style="color:#aaaaaa;background:#ffffff">Hellgrau</p>'),
    check: () => { const r = __ratio(document.getElementById('t')); return { pass: !window.__injectError && r >= 4.5, detail: window.__injectError ? `Absturz: ${window.__injectError}` : `kein Absturz, Kontrast ${r.toFixed(2)}:1` }; },
  },

  // ─── K9 KI ─────────────────────────────────────────────────────────────────────────────
  {
    id: 'k9-keine-abfrage-ohne-zustimmung', kritik: 'K9 KI/Datenschutz', titel: 'Ohne Zustimmung keine Key-Abfrage und keine Übertragung',
    erwartung: 'Solange die KI nicht eingeschaltet ist: kein prompt()-Dialog, keine Anfrage an HuggingFace.',
    html: page('<img id="t" src="foto.png" width="300" height="200">'),
    check: () => { const L = window.__augLog; return { pass: L.prompts === 0 && L.gmXhr.length === 0, detail: `prompt(): ${L.prompts}, Anfragen: ${L.gmXhr.length}` }; },
  },
  {
    id: 'k9-key-aber-ki-aus', kritik: 'K9 KI/Datenschutz (Mutationstest)', titel: 'Key gespeichert, KI aber ausgeschaltet',
    erwartung: 'Auch wenn noch ein Key gespeichert ist (z. B. von früher), geht ohne eingeschaltete KI nichts an HuggingFace. Gefunden durch Mutationstest: Der bisherige Fall hatte keinen Key, konnte also gar nichts senden.',
    html: page('<img id="t" src="foto.png" width="300" height="200">'),
    store: { hf_api_key: 'hf_GESPEICHERT', ai_enabled: false },
    check: async () => { await new Promise((r) => setTimeout(r, 7000)); /* Skript greift alle 6 s ein Bild auf */ const L = window.__augLog; return { pass: L.prompts === 0 && L.gmXhr.length === 0 && !document.getElementById('t').getAttribute('alt'), detail: `prompt(): ${L.prompts}, Anfragen: ${L.gmXhr.length}` }; },
  },
  {
    id: 'k9-dekoratives-bild-im-link', kritik: 'K9 KI', titel: 'Bild in einem Link mit Text',
    erwartung: 'Das Bild ist dekorativ und bekommt alt="" statt einer KI-Beschreibung.',
    ai: true,
    html: page('<a href="/produkt"><img id="t" src="foto.png" width="300" height="200"> Produktseite</a>'),
    check: () => { const i = document.getElementById('t'); return { pass: i.getAttribute('alt') === '', detail: `alt=${JSON.stringify(i.getAttribute('alt'))}, KI-Anfragen: ${window.__augLog.gmXhr.length}` }; },
  },
  {
    id: 'k9-prompt-sprache-kontext', kritik: 'K9 KI', titel: 'KI-Anfrage auf deutscher Seite',
    erwartung: 'Die Anfrage verlangt einen deutschen Alt-Text und enthält den Kontext (Bildunterschrift).',
    ai: true,
    html: page('<figure><img id="t" src="foto.png" width="300" height="200"><figcaption>Unser Team beim Sommerfest 2026</figcaption></figure>', { lang: 'de', title: 'Über uns' }),
    check: () => { const p = (window.__augLog.gmXhr[0] || {}).prompt || '';
      return { pass: /German/.test(p) && /Sommerfest/.test(p), detail: p ? `Prompt: ${p.slice(0, 160)}…` : 'keine KI-Anfrage' }; },
  },
  {
    id: 'k9-alt-wird-gesetzt', kritik: 'K9 KI', titel: 'Bild ohne alt wird beschrieben',
    erwartung: 'Mit Zustimmung bekommt ein Bild ohne alt eine Beschreibung (hier Mock-Antwort).',
    ai: true,
    html: page('<img id="t" src="foto.png" width="300" height="200">'),
    check: () => { const i = document.getElementById('t'); return { pass: !!i.getAttribute('alt'), detail: `alt=${JSON.stringify(i.getAttribute('alt'))}` }; },
  },

  {
    id: 'k9-mehrere-vorschlaege', kritik: 'K9 KI (KI-Check 2026-12, v141.4)', titel: 'Modell antwortet mit mehreren Vorschlägen',
    erwartung: 'Antwortet das Modell wie gemma-3 mit „Here are a few alt text options … Option 1: …“, wird nur die erste Option als alt gesetzt.',
    ai: true,
    html: page('<figure><img id="t" src="foto.png" width="300" height="200"><figcaption>MOCK_OPTIONS</figcaption></figure>'),
    check: () => { const a = document.getElementById('t').getAttribute('alt'); return { pass: a === 'Red trail running shoe, side view.', detail: `alt=${JSON.stringify(a)}` }; },
  },

  // ─── K10 Panel ─────────────────────────────────────────────────────────────────────────
  // ─── Erweiterungen v141.7 (risikoarm, ohne Raten) ─────────────────────────────────────────
  {
    id: 'x1-zoom-erlaubt', kritik: 'Zoom (v141.7)', titel: 'Seite verbietet das Vergrößern',
    erwartung: 'user-scalable=no und maximum-scale=1 werden entfernt, der Rest des viewport-Inhalts bleibt; axe meldet meta-viewport nicht mehr.',
    html: page('<p>Mobile Seite</p>', { head: '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">' }),
    check: () => { const c = document.querySelector('meta[name="viewport"]').getAttribute('content'); const ok = !/user-scalable\s*=\s*(no|0)/i.test(c) && !/maximum-scale\s*=\s*[0-4](\.|,|$|\s)/i.test(c) && /width=device-width/.test(c) && /initial-scale=1/.test(c); return { pass: ok, detail: `content="${c}"` }; },
  },
  {
    id: 'x1-zoom-unveraendert', kritik: 'Zoom (v141.7)', titel: 'Viewport ohne Sperre bleibt',
    erwartung: 'Ein viewport, der Zoom erlaubt, wird nicht verändert.',
    html: page('<p>Mobile Seite</p>', { head: '<meta name="viewport" content="width=device-width, initial-scale=1">' }),
    check: () => { const m = document.querySelector('meta[name="viewport"]'); const c = m.getAttribute('content'); return { pass: c === 'width=device-width, initial-scale=1' && !m.hasAttribute('data-a11y-misc'), detail: `content="${c}"` }; },
  },
  {
    id: 'x2-iframe-youtube', kritik: 'iframe-Namen (v141.7)', titel: 'Eingebettetes Video ohne Namen (deutsche Seite)',
    erwartung: 'Ein iframe von YouTube ohne title erhält einen belegten Namen: „YouTube-Video“ aus der Adresse (Sprache der Seite) oder, wenn der Browser den Zugriff erlaubt, den Titel des eingebetteten Dokuments.',
    html: page('<iframe id="t" src="https://www.youtube-nocookie.com/embed/abc" width="320" height="180"></iframe>', { lang: 'de' }),
    check: () => { const n = __name(document.getElementById('t')); return { pass: /^YouTube/.test(n), detail: `Name: „${n}“` }; },
  },
  {
    id: 'x2-iframe-title-bleibt', kritik: 'iframe-Namen (v141.7)', titel: 'iframe mit eigenem title',
    erwartung: 'Ein vorhandener title bleibt der Name; es wird kein aria-label gesetzt.',
    html: page('<iframe id="t" title="Anfahrtsplan" src="https://www.google.com/maps/embed?pb=1" width="320" height="180"></iframe>', { lang: 'de' }),
    check: () => { const f = document.getElementById('t'); const n = __name(f); return { pass: n === 'Anfahrtsplan' && !f.hasAttribute('aria-label'), detail: `Name: „${n}“, aria-label: ${JSON.stringify(f.getAttribute('aria-label'))}` }; },
  },
  {
    id: 'x2-iframe-ohne-herkunft', kritik: 'iframe-Namen (v141.7)', titel: 'iframe ohne Adresse (srcdoc)',
    erwartung: 'Ohne Adresse und ohne Dokumenttitel gibt es keine belegte Quelle: kein Name wird geraten.',
    html: page('<iframe id="t" srcdoc="<p>Hallo</p>" width="200" height="60"></iframe>'),
    check: () => { const f = document.getElementById('t'); return { pass: !f.hasAttribute('aria-label'), detail: `aria-label: ${JSON.stringify(f.getAttribute('aria-label'))}` }; },
  },
  // ─── v141.8: KI-Namen für Symbol-Schaltflächen ──────────────────────────────────────────
  {
    id: 'x3-symbol-ki-name', kritik: 'Symbol-Namen (v141.8)', titel: 'Such-Button nur mit Lupen-Symbol (deutsche Seite)',
    erwartung: 'Mit KI-Zustimmung wird das Symbol als Bild an das Modell geschickt; der Button erhält den vorgeschlagenen Namen (hier Mock: „Search“), gekennzeichnet als KI-Vorschlag (aria-description). Die Anfrage verlangt Deutsch.',
    ai: true,
    html: page('<p>' + GERMAN + '</p><button id="t"><svg viewBox="0 0 24 24" width="24" height="24"><circle cx="10" cy="10" r="6" stroke="#000" fill="none" stroke-width="2"/><path d="M15 15l6 6" stroke="#000" stroke-width="2"/></svg></button>', { lang: 'de' }),
    check: () => { const b = document.getElementById('t'); const n = __name(b); const p = (window.__augLog.gmXhr.find((x) => /accessible name/.test(x.prompt || '')) || {}).prompt || '';
      const ok = n === 'Search' && b.getAttribute('data-a11y-src') === 'ki-symbol' && b.getAttribute('aria-description') === 'Name von KI vorgeschlagen' && /German/.test(p) && /button/.test(p);
      return { pass: ok, detail: `Name: „${n}“, Quelle: ${b.getAttribute('data-a11y-src')}, Beschreibung: ${JSON.stringify(b.getAttribute('aria-description'))}, Prompt: ${p.slice(0, 90)}…` }; },
  },
  {
    id: 'x3-symbol-schriftzeichen', kritik: 'Symbol-Namen (v141.8)', titel: 'Link mit Symbolschrift (Icon-Font)',
    erwartung: 'Ein Symbol aus einer geladenen Icon-Schrift (Codicons, Zeichen im Private-Use-Bereich über ::before) wird gezeichnet und benannt.',
    ai: true,
    html: page('<style>@font-face{font-family:TestIcons;src:url(testicons.ttf)}.ic::before{content:"\\ea6d";font-family:TestIcons;font-size:20px}</style><a id="t" href="/warenkorb"><i class="ic"></i></a>'),
    check: () => { const a = document.getElementById('t'); const n = __name(a); const p = (window.__augLog.gmXhr.find((x) => /accessible name/.test(x.prompt || '')) || {}).prompt || '';
      return { pass: n === 'Search' && /link/.test(p) && /\/warenkorb/.test(p), detail: `Name: „${n}“, Prompt: ${p.slice(0, 110)}…` }; },
  },
  {
    id: 'x3-symbol-ohne-zustimmung', kritik: 'Symbol-Namen (v141.8, Datenschutz)', titel: 'Symbol-Button, Key gespeichert, KI aus',
    erwartung: 'Ohne eingeschaltete KI wird kein Symbol gesendet und kein Name gesetzt.',
    html: page('<button id="t"><svg viewBox="0 0 24 24" width="24" height="24"><circle cx="10" cy="10" r="6" stroke="#000" fill="none" stroke-width="2"/></svg></button>'),
    store: { hf_api_key: 'hf_GESPEICHERT', ai_enabled: false },
    check: async () => { await new Promise((r) => setTimeout(r, 7000)); const L = window.__augLog; const b = document.getElementById('t');
      return { pass: L.gmXhr.length === 0 && !b.hasAttribute('aria-label'), detail: `Anfragen: ${L.gmXhr.length}, aria-label: ${JSON.stringify(b.getAttribute('aria-label'))}` }; },
  },
  {
    id: 'x3-symbol-unbekannt', kritik: 'Symbol-Namen (v141.8)', titel: 'Modell erkennt das Symbol nicht',
    erwartung: 'Antwortet das Modell „UNKNOWN“, bleibt der Link ohne Namen und wird weiter im Panel gemeldet; es wird nicht geraten.',
    ai: true,
    html: page('<a id="t" href="/mockunknown"><svg viewBox="0 0 24 24" width="24" height="24"><rect x="4" y="4" width="16" height="16" fill="#333"/></svg></a>'),
    check: () => { const a = document.getElementById('t'); return { pass: !a.hasAttribute('aria-label') && a.getAttribute('data-a11y-label') === 'link-ohne-namen' && a.getAttribute('data-ai-icon') === 'unbekannt', detail: `aria-label: ${JSON.stringify(a.getAttribute('aria-label'))}, Status: ${a.getAttribute('data-ai-icon')}` }; },
  },
  {
    id: 'x3-symbol-lange-antwort', kritik: 'Symbol-Namen (v141.8)', titel: 'Modell erklärt statt zu benennen',
    erwartung: 'Eine Erklärung („This icon shows …“) ist kein Name: Es wird nichts gesetzt.',
    ai: true,
    html: page('<a id="t" href="/mocklong"><svg viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="8" fill="#333"/></svg></a>'),
    check: () => { const a = document.getElementById('t'); return { pass: !a.hasAttribute('aria-label'), detail: `aria-label: ${JSON.stringify(a.getAttribute('aria-label'))}, Status: ${a.getAttribute('data-ai-icon')}` }; },
  },
  {
    id: 'x3-symbol-name-bleibt', kritik: 'Symbol-Namen (v141.8)', titel: 'Symbol-Button mit vorhandenem Namen',
    erwartung: 'Hat der Button schon einen Namen, wird nichts an die KI gesendet und nichts geändert.',
    ai: true,
    html: page('<button id="t" aria-label="Suchen"><svg viewBox="0 0 24 24" width="24" height="24"><circle cx="10" cy="10" r="6" stroke="#000" fill="none" stroke-width="2"/></svg></button>'),
    check: () => { const b = document.getElementById('t'); const n = __name(b); return { pass: n === 'Suchen' && window.__augLog.gmXhr.length === 0 && !b.hasAttribute('aria-description'), detail: `Name: „${n}“, KI-Anfragen: ${window.__augLog.gmXhr.length}` }; },
  },
  // ─── v141.8: Seitenübersicht im Panel ──────────────────────────────────────────────────
  {
    id: 'x4-uebersicht', kritik: 'Seitenübersicht (v141.8)', titel: 'Bereiche und Überschriften anspringen',
    erwartung: 'Die Seitenübersicht listet Bereiche (Hauptinhalt, benannte Navigation) und Überschriften. Die Auswahl einer Überschrift setzt den Fokus dorthin; die Seite bekommt dabei nur vorübergehend tabindex="-1".',
    html: page('<nav aria-label="Hauptmenü"><a href="/a">A</a></nav><h2 id="t">Angebote</h2><p>Text</p>'),
    check: () => {
      const btn = document.getElementById('a11y-map-btn'); if (!btn) return { pass: false, detail: 'kein Übersichts-Button' };
      btn.click();
      const box = document.getElementById('a11y-map');
      const items = [...box.querySelectorAll('button')].map((b) => b.textContent);
      const h2 = [...box.querySelectorAll('button')].find((b) => b.textContent === 'H2 · Angebote');
      if (h2) h2.click();
      const t = document.getElementById('t');
      const focused = document.activeElement === t;
      const tmp = t.getAttribute('tabindex') === '-1';
      document.getElementById('a11y-map-btn').focus();
      const cleaned = !t.hasAttribute('tabindex');
      const ok = btn.getAttribute('aria-expanded') === 'true' && !box.hidden && items.includes('Hauptinhalt') && items.includes('Navigation: Hauptmenü') && focused && tmp && cleaned;
      return { pass: ok, detail: `Einträge: ${items.join(' | ')}; Fokus auf H2: ${focused}, tabindex danach entfernt: ${cleaned}` };
    },
  },
  {
    id: 'x4-uebersicht-optisch', kritik: 'Seitenübersicht (v141.8)', titel: 'Überschrift nur optisch (großer fetter Text)',
    erwartung: 'Großer, fetter Text ohne Überschrift-Auszeichnung erscheint in der Übersicht als „optisch hervorgehoben“; die Seite selbst bleibt unverändert (kein role="heading").',
    html: page('<div id="t" style="font-size:24px;font-weight:bold">Unsere Öffnungszeiten</div><p>Montag bis Freitag</p>'),
    check: () => {
      document.getElementById('a11y-map-btn').click();
      const grp = [...document.querySelectorAll('#a11y-map [role="group"]')].find((g) => /Optisch/.test(g.textContent));
      const hit = grp && [...grp.querySelectorAll('button')].some((b) => b.textContent === 'Unsere Öffnungszeiten');
      const t = document.getElementById('t');
      return { pass: !!hit && !t.hasAttribute('role') && !t.hasAttribute('aria-level'), detail: grp ? grp.textContent.slice(0, 120) : 'Gruppe fehlt' };
    },
  },
  {
    id: 'x4-uebersicht-barrierefrei', kritik: 'Seitenübersicht (v141.8)', titel: 'Panel mit geöffneter Seitenübersicht',
    erwartung: 'Auch mit geöffneter Übersicht hat das Panel keine axe-Verstöße (Kontrast, Listen, Gruppen, Namen).',
    html: page('<nav aria-label="Hauptmenü"><a href="/a">A</a></nav><h2>Angebote</h2><div style="font-size:26px;font-weight:bold">Optisch groß</div>', { head: '<style>div{background-color:#fdfdff} span,b{color:#767676} button{background:#fff;color:#999} ul{padding-left:40px}</style>' }),
    prepare: () => { const b = document.getElementById('a11y-map-btn'); if (b) b.click(); },
    axePanel: true,
    check: () => ({ pass: !!document.getElementById('a11y-map') && !document.getElementById('a11y-map').hidden && window.__panelViolations.length === 0, detail: window.__panelViolations.length ? window.__panelViolations.join(', ') : 'keine Verstöße' }),
  },
  {
    id: 'k10-panel-barrierefrei', kritik: 'K10 Panel', titel: 'Das AugmentAble-Panel selbst',
    erwartung: 'Das Panel verursacht keine axe-Verstöße (Kontrast AA/AAA, scrollbare Bereiche, Landmark).',
    html: page('<p>Seite mit Panel</p>'),
    axePanel: true,
    check: () => ({ pass: window.__panelViolations.length === 0, detail: window.__panelViolations.length ? window.__panelViolations.join(', ') : 'keine Verstöße' }),
  },
  {
    id: 'k10-panel-seiten-css', kritik: 'K10 Panel (v141.6)', titel: 'Panel auf einer Seite mit globalem CSS',
    erwartung: 'Globale Regeln der Seite (helle div-Hintergründe wie auf example.com, graue span/b-Schrift wie auf deque-Seiten) dürfen den Kontrast im Panel nicht brechen. (v141.5: 86 Panel-Verstöße auf 11 Seiten.)',
    html: page('<div><p>Seite mit globalem CSS</p></div>', { head: '<style>div{background-color:#fdfdff;padding:2em} span,b{color:#767676} button{background:#fff;color:#999}</style>' }),
    axePanel: true,
    check: () => ({ pass: window.__panelViolations.length === 0, detail: window.__panelViolations.length ? window.__panelViolations.join(', ') : 'keine Verstöße' }),
  },
  {
    id: 'k10-panel-verschiebbar', kritik: 'K10 Panel (v141.3)', titel: 'Panel verschieben',
    erwartung: 'Der Griff ⠿ hat einen Namen; Pfeiltasten verschieben das Panel, es bleibt im Fenster; Pos1 setzt es nach unten rechts zurück.',
    html: page('<p>Seite mit Panel</p>'),
    check: () => {
      const p = document.getElementById('a11y-panel'), h = document.getElementById('a11y-move');
      if (!p || !h) return { pass: false, detail: 'Panel oder Griff fehlt' };
      const key = (k, shift = false) => h.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey: shift, bubbles: true }));
      const x0 = p.getBoundingClientRect().left, y0 = p.getBoundingClientRect().top;
      key('ArrowLeft', true); key('ArrowUp');
      const r1 = p.getBoundingClientRect();
      for (let i = 0; i < 100; i++) key('ArrowRight', true);              // weit über den Rand hinaus
      const r2 = p.getBoundingClientRect();
      key('Home');
      const r3 = p.getBoundingClientRect();
      const named = __name(h).startsWith('Panel verschieben');
      const moved = Math.round(x0 - r1.left) === 50 && Math.round(y0 - r1.top) === 10;
      const inside = r2.right <= window.innerWidth + 0.5 && r2.left >= 0;
      const reset = Math.round(window.innerWidth - r3.right) === 15 && Math.round(window.innerHeight - r3.bottom) === 15;
      return { pass: named && moved && inside && reset, detail: `Name ${named ? 'ok' : 'fehlt'}, verschoben ${Math.round(x0 - r1.left)}/${Math.round(y0 - r1.top)} px, im Fenster ${inside}, zurückgesetzt ${reset}` };
    },
  },
];
