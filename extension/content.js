// AUTOMATISCH ERZEUGT von scripts/build-extension.mjs – nicht von Hand ändern.
// Quelle: userscript/augmentable.user.js (v141.9, sha256 4c33268dd9bf120fb6b421c47234b1cb064c0cfe3757a931343f114cb7705c1e)
chrome.storage.local.get(null, (store) => {
  store = store || {};
  const PROXY = "https://augmentable-proxy.augmentable.workers.dev";
  const HF = 'https://router.huggingface.co';
  // Zugangscode-Modus: Code statt HF-Key, Anfragen an den Proxy (gleiches API-Format)
  const useCode = () => !!PROXY && (store.mode || 'code') === 'code';
  const has = (k) => Object.prototype.hasOwnProperty.call(store, k);
  const GM_getValue = (k, d) => {
    if (k === 'hf_api_key') return (useCode() ? store.access_code : store.hf_api_key) || d;
    return has(k) ? store[k] : d;
  };
  const GM_setValue = (k, v) => {
    if (k === 'hf_api_key' && useCode()) k = 'access_code';
    store[k] = v; chrome.storage.local.set({ [k]: v });
  };
  const GM_xmlhttpRequest = (details) => {
    let url = details.url;
    if (useCode() && url.startsWith(HF + '/')) url = PROXY + url.slice(HF.length);
    chrome.runtime.sendMessage(
      { type: 'augmentable-xhr', method: details.method || 'GET', url, headers: details.headers || {}, data: details.data },
      (res) => {
        if (chrome.runtime.lastError || !res || res.status === 0) { details.onerror && details.onerror(res || {}); return; }
        details.onload && details.onload({ status: res.status, responseText: res.responseText });
      }
    );
  };
  // Abfrage beim Einschalten im Panel: im Zugangscode-Modus nach dem Code fragen
  const prompt = (msg, d) => window.prompt(useCode()
    ? '♿ AugmentAble: Zugangscode eingeben (erhalten Sie vom AugmentAble-Team).\nHinweis: Bilder und Symbole dieser Seite werden zur Beschreibung an den AugmentAble-Dienst übertragen.'
    : msg, d);
  // ─── Userscript (unverändert) ───────────────────────────────────────────────
// ==UserScript==
// @name         AugmentAbleDemo
// @namespace    http://tampermonkey.net/
// @version      141.9
// @description  AI Image and Icon Description (opt-in), Contrast, ARIA, Forms, Landmarks, Page Overview, Heading Check & Focus Enforcer
// @author       AugmentAble
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @connect      router.huggingface.co
// @run-at       document-idle
// ==/UserScript==

/*
 * Änderungen gegenüber v140 (Bezug: Evaluation gegen AccessGuru, Review-Kritikpunkte)
 *
 *  K1  Kontrast: effektiver Hintergrund über die Elternkette (inkl. Transparenz), Hintergrundbilder
 *      werden nicht angefasst; Farbe wird in die Richtung verschoben, die die Schwelle erreicht
 *      (auf dunklem Grund heller statt schwärzer). Marker nur, wenn die Farbe sich wirklich ändert.
 *  K2  Keine Diagnosetexte mehr in title: Heading-/Label-Befunde stehen nur im Panel und in
 *      data-Attributen (für Screenreader unsichtbar).
 *  K3  Keine Platzhalter-Namen ("Button", "Link", "Field", Feldtyp, URL). Namen nur aus inhaltlichen
 *      Quellen; ohne Quelle wird nichts gesetzt, sondern im Panel gemeldet. Quelle steht in
 *      data-a11y-src.
 *  K4  Vorhandene Namen werden nicht überschrieben: Prüfung über el.labels (umschließende und
 *      for-Labels), aria-labelledby, title, alt bei input[type=image], Standardnamen von submit/reset,
 *      Text/Bild-alt in Buttons und Links.
 *  K5  <a> ohne href ist kein Link und bekommt kein aria-label (aria-prohibited-attr).
 *  K6  SVGs mit Links, fokussierbarem Inhalt oder Text werden nicht mehr versteckt.
 *  K7  lang wird nur gesetzt, wenn die Sprache erkannt ist (Meta-Angaben oder Stoppwort-Heuristik);
 *      sonst Hinweis im Panel.
 *  K8  Kein Absturz mehr durch ungewöhnliche IDs (kein querySelector mit interpolierter ID);
 *      jedes Modul läuft isoliert (ein Fehler stoppt nicht die übrigen).
 *  K9  KI-Bildbeschreibung ist opt-in (Schalter im Panel), der API-Key wird erst dann abgefragt.
 *      Bilder in bereits benannten Links/Buttons bekommen alt="" statt einer KI-Beschreibung.
 *      Der Prompt enthält Seitensprache und Kontext (figcaption/Überschrift); bei CORS-Fehler wird
 *      die Bild-URL statt Canvas-Daten gesendet. Das Overlay erscheint nur im Hervorhebungsmodus.
 *      Modellliste aktualisiert (KI-Check 2026-10), Fallback auf das nächste Modell bei jedem
 *      Modellfehler; bei fehlendem Guthaben/ungültigem Key Hinweis im Panel statt weiterer Anfragen.
 *      v141.2: Reihenfolge nach KI-Check 2026-12 (Qwen3-VL zuerst, aya-vision zuletzt).
 *  K10 Panel: Farben mit AAA-Kontrast, Landmark (aside mit Namen), scrollbare Bereiche fokussierbar.
 *      v141.3: Panel verschiebbar (Maus/Touch am Kopf, Tastatur am Griff ⠿, Pos1 = zurück), Position gespeichert.
 *      v141.3: Farben und Logo wie augmentable.eu (Dunkelgrün/Hellgrün), weiterhin AAA-Kontrast.
 *      v141.4: KI-Antworten mit mehreren Vorschlägen ("Here are … Option 1: …") werden auf einen Alt-Text gekürzt.
 *      v141.5: Kontrast – Hintergrund wie gezeichnet (auch aus Geschwister-Elementen, z. B. Cookie-Dialoge), nicht nur aus der Elternkette.
 *      v141.6: Panel gegen Seiten-CSS abgeschirmt (Kontrast im Panel auch auf Seiten mit globalen span/div-Regeln).
 *      v141.7: Zoom wieder erlaubt (user-scalable=no, maximum-scale < 5 entfernt); iframes ohne Namen erhalten einen Namen aus ihrer Herkunft.
 *      v141.8: KI-Namen für Symbol-Schaltflächen (nur mit KI-Zustimmung, nur ohne belegte Quelle, als KI-Vorschlag
 *              per aria-description gekennzeichnet; unerkannt oder zu lang → nichts gesetzt).
 *              Seitenübersicht im Panel: Bereiche, Überschriften und optisch hervorgehobene Texte; Auswahl setzt
 *              den Fokus dorthin, ohne die Struktur der Seite zu verändern.
 *      v141.9: Kontrast – Text über Bild, Video oder Canvas und gerade nicht dargestellter Text (ausgeblendete
 *              Slides) werden nicht mehr umgefärbt; der Hintergrund ist dort unbekannt (oebb.at: weißer Slider-Text wurde grau).
 */

(function() {
    'use strict';

    // ─── Einstellungen ───────────────────────────────────────────────────────
    let AI_ENABLED = !!GM_getValue('ai_enabled', false);
    let HF_KEY     = GM_getValue('hf_api_key', '');

    const API_URL = 'https://router.huggingface.co/v1/chat/completions';
    // Stand KI-Check 2026-10: die v140-Modelle Qwen2.5-VL-7B (nebius) und Qwen2-VL-7B sind bei
    // HuggingFace nicht mehr verfügbar. Kein fester Provider mehr – der Router wählt selbst.
    // KI-Check 2026-12: Qwen3-VL am schnellsten (3/3, ~0,8 s); aya-vision nur, wenn der Anbieter
    // Cohere im HuggingFace-Konto freigeschaltet ist – daher an letzter Stelle.
    const MODELS  = [
        'Qwen/Qwen3-VL-30B-A3B-Instruct',
        'google/gemma-3-27b-it',
        'CohereLabs/aya-vision-32b'
    ];
    let aiBlocked = false; // z. B. kein Guthaben – dann keine weiteren Anfragen
    let modelIndex  = 0;
    let highlightOn = false;
    let stats       = { altText:0, ariaLabels:0, contrast:0, forms:0, misc:0, headings:0, labels:0 };
    const reported  = new Set();

    // Jedes Modul isoliert ausführen (K8)
    function safe(name, fn) {
        try { fn(); }
        catch (e) { console.warn('AugmentAble: Modul ' + name + ' fehlgeschlagen:', e); logIssue('⚙ ' + name + ': ' + (e && e.message || e)); }
    }

    // ─── Hilfsfunktionen: zugänglicher Name ──────────────────────────────────
    const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const textOf = (el) => norm(el && el.textContent);
    function idrefText(el, attr) {
        return norm((el.getAttribute(attr) || '').split(/\s+/).filter(Boolean)
            .map(id => { const t = document.getElementById(id); return t ? textOf(t) : ''; }).join(' '));
    }
    function isInPanel(el) { return !!(el.closest && el.closest('#a11y-panel')); }

    function hasAccessibleName(el) {
        if (norm(el.getAttribute('aria-label'))) return true;
        if (el.hasAttribute('aria-labelledby') && idrefText(el, 'aria-labelledby')) return true;
        if (el.labels && Array.prototype.some.call(el.labels, l => textOf(l))) return true;
        if (norm(el.getAttribute('title'))) return true;
        if (el.tagName === 'INPUT') {
            const t = (el.getAttribute('type') || 'text').toLowerCase();
            if (t === 'image') return !!norm(el.getAttribute('alt'));
            if (t === 'submit' || t === 'reset') return true;           // Browser-Standardname
            if (t === 'button') return !!norm(el.value);
        }
        const role = el.getAttribute('role');
        if (el.tagName === 'BUTTON' || el.tagName === 'A' || role === 'button' || role === 'link') {
            if (textOf(el)) return true;
            if (Array.prototype.some.call(el.querySelectorAll('img[alt]'), i => norm(i.alt))) return true;
            if (Array.prototype.some.call(el.querySelectorAll('[aria-label]'), x => norm(x.getAttribute('aria-label')))) return true;
        }
        return false;
    }

    function setName(el, value, source, marker) {
        el.setAttribute('aria-label', value);
        el.setAttribute('data-a11y-src', source);
        el.setAttribute(marker, '1');
    }

    // ─── HIGHLIGHT ───────────────────────────────────────────────────────────────────────
    function enableHighlights() {
        if (document.getElementById('a11y-hl-style')) return;
        const s = document.createElement('style');
        s.id = 'a11y-hl-style';
        s.textContent = `
            [data-ai-done="done"], [data-ai-icon="done"], [data-a11y-aria="1"], [data-a11y-form="1"], [data-a11y-contrast="1"],
            [data-a11y-heading], [data-a11y-label] {
                outline: 6px solid #0b3d2e !important; outline-offset: 4px !important;
                box-shadow: 0 0 0 9px rgba(198,243,107,0.75), 0 0 16px 4px rgba(11,61,46,0.45) !important;
            }
            .ai-overlay { display: block !important; }
        `;
        document.head.appendChild(s);
    }
    function disableHighlights() {
        const s = document.getElementById('a11y-hl-style');
        if (s) s.remove();
    }
    function toggleHighlight() {
        highlightOn = !highlightOn;
        const btn = document.getElementById('a11y-toggle-btn');
        if (btn) {
            btn.textContent      = highlightOn ? '🟢 Outlines ON' : '⚪ Outlines OFF';
            btn.setAttribute('aria-pressed', String(highlightOn));
        }
        highlightOn ? enableHighlights() : disableHighlights();
    }

    function toggleAI() {
        if (!AI_ENABLED) {
            if (!HF_KEY) {
                HF_KEY = prompt('♿ AugmentAble: HuggingFace API Key eingeben (wird lokal gespeichert).\nHinweis: Bilder und Symbole dieser Seite werden zur Beschreibung an HuggingFace übertragen.', '') || '';
                if (!HF_KEY) return;
                GM_setValue('hf_api_key', HF_KEY);
            }
            AI_ENABLED = true;
        } else {
            AI_ENABLED = false;
        }
        GM_setValue('ai_enabled', AI_ENABLED);
        const b = document.getElementById('a11y-ai-btn');
        if (b) { b.textContent = AI_ENABLED ? '🤖 KI-Bildbeschreibung: an' : '🤖 KI-Bildbeschreibung: aus'; b.setAttribute('aria-pressed', String(AI_ENABLED)); }
    }

    // ─── UI PANEL (K10) ────────────────────────────────────────────────────────────────────
    function createPanel() {
        if (!document.body || document.getElementById('a11y-panel')) return;
        const panel = document.createElement('aside');
        panel.id = 'a11y-panel';
        panel.setAttribute('aria-label', 'AugmentAble');
        panel.style.cssText = `
            position:fixed; bottom:15px; right:15px; z-index:2147483647;
            background:#0b3d2e; color:#ffffff; font:11px/1.5 sans-serif;
            padding:12px; border-radius:14px; border:2px solid #c6f36b;
            box-shadow:0 10px 25px rgba(0,0,0,0.6); min-width:240px;
        `;
        panel.innerHTML = `
            <div id="a11y-head" style="font-weight:bold;color:#c6f36b;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;cursor:move;touch-action:none;user-select:none;">
                <span style="display:flex;gap:6px;align-items:center;">
                    <button id="a11y-move" aria-label="Panel verschieben: Pfeiltasten bewegen, mit Umschalt größere Schritte, Pos1 setzt zurück" title="Ziehen zum Verschieben · Doppelklick: zurück nach unten rechts" style="background:none;border:none;color:#e2e8f0;cursor:move;font-size:14px;padding:0 2px;line-height:1;">⠿</button>
                    <svg viewBox="0 0 32 32" width="16" height="16" aria-hidden="true" focusable="false" style="flex:none"><rect width="32" height="32" rx="8" fill="#14201b"/><circle cx="16" cy="8.5" r="3" fill="#c6f36b"/><path d="M7 13.5h18M16 13.5v6m0 0-5 7m5-7 5 7" stroke="#c6f36b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg><span>AugmentAble</span>
                </span>
                <div style="display:flex;gap:6px;align-items:center;">
                    <span id="a11y-badge" style="background:#c6f36b;color:#0b3d2e;padding:1px 7px;border-radius:10px;font-size:10px;">0 fixes</span>
                    <button id="a11y-collapse" aria-label="Panel einklappen" aria-expanded="true" style="background:none;border:none;color:#e2e8f0;cursor:pointer;font-size:14px;padding:0;">−</button>
                </div>
            </div>
            <div id="a11y-body">
                <div id="a11y-log" role="log" aria-label="Protokoll" tabindex="0" style="max-height:110px;overflow-y:auto;font-size:10px;margin-bottom:8px;border-bottom:1px solid #1f5443;padding-bottom:6px;"></div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:8px;font-size:10px;">
                    <span>🖼 alt: <b id="s-img">0</b></span>
                    <span>🏷 aria: <b id="s-aria">0</b></span>
                    <span>🎨 contrast: <b id="s-contrast">0</b></span>
                    <span>📋 forms: <b id="s-forms">0</b></span>
                    <span>🔧 misc: <b id="s-misc">0</b></span>
                    <span>🔝 headings: <b id="s-head">0</b></span>
                    <span>🏷 labels: <b id="s-lab">0</b></span>
                </div>
                <button id="a11y-toggle-btn" aria-pressed="false" style="
                    width:100%;padding:6px 0;border-radius:8px;border:none;cursor:pointer;
                    background:#c6f36b;color:#0b3d2e;font-weight:bold;font-size:11px;margin-bottom:4px;
                ">⚪ Outlines OFF</button>
                <button id="a11y-ai-btn" aria-pressed="${AI_ENABLED}" style="
                    width:100%;padding:6px 0;border-radius:8px;border:none;cursor:pointer;
                    background:#14201b;color:#fff;font-weight:bold;font-size:11px;box-shadow:inset 0 0 0 1px #c6f36b;
                ">${AI_ENABLED ? '🤖 KI-Bildbeschreibung: an' : '🤖 KI-Bildbeschreibung: aus'}</button>
                <button id="a11y-map-btn" aria-expanded="false" aria-controls="a11y-map" style="
                    width:100%;padding:6px 0;border-radius:8px;border:none;cursor:pointer;margin-top:4px;
                    background:#14201b;color:#fff;font-weight:bold;font-size:11px;box-shadow:inset 0 0 0 1px #c6f36b;
                ">🧭 Seitenübersicht</button>
                <div id="a11y-map" hidden style="margin-top:8px;max-height:240px;max-width:300px;overflow-y:auto;font-size:11px;"></div>
                <div id="a11y-issues" role="log" aria-label="Gefundene Probleme" tabindex="0" style="margin-top:8px;max-height:90px;overflow-y:auto;
                    font-size:10px;color:#fecaca;display:none;"></div>
            </div>
        `;
        // v141.6: Seiten-CSS (z. B. "div { background:#fdfdff }", "span { color:#777 }") darf nicht ins Panel
        // durchschlagen. Doppelte ID für hohe Spezifität; Inline-Styles des Panels gelten weiter; SVG ausgenommen,
        // weil "all" sonst fill/stroke zurücksetzt.
        if (!document.getElementById('a11y-panel-reset')) {
            const r = document.createElement('style');
            r.id = 'a11y-panel-reset';
            r.textContent = '#a11y-panel#a11y-panel *:not(svg):not(svg *) { all: revert; }';
            (document.head || document.documentElement).appendChild(r);
        }
        document.body.appendChild(panel);
        document.getElementById('a11y-toggle-btn').addEventListener('click', toggleHighlight);
        document.getElementById('a11y-ai-btn').addEventListener('click', toggleAI);
        document.getElementById('a11y-map-btn').addEventListener('click', toggleMap);
        document.getElementById('a11y-collapse').addEventListener('click', function() {
            const body      = document.getElementById('a11y-body');
            const collapsed = body.style.display === 'none';
            body.style.display = collapsed ? '' : 'none';
            this.textContent   = collapsed ? '−' : '+';
            this.setAttribute('aria-expanded', String(collapsed));
            if (GM_getValue('panel_pos', null)) placePanel(panel, panel.offsetLeft, panel.offsetTop);
        });
        makeMovable(panel);
    }

    // ─── SEITENÜBERSICHT (v141.8) ────────────────────────────────────────────
    // Liste der Bereiche, Überschriften und optisch hervorgehobenen Texte. Die Seite wird nicht umgebaut:
    // Die Auswahl setzt nur den Fokus (nicht fokussierbare Ziele bekommen dafür kurz tabindex="-1").
    const LANDMARKS = [
        ['main, [role="main"]', 'Hauptinhalt'],
        ['nav, [role="navigation"]', 'Navigation'],
        ['search, [role="search"]', 'Suche'],
        ['header, [role="banner"]', 'Kopfbereich'],
        ['footer, [role="contentinfo"]', 'Fußbereich'],
        ['aside, [role="complementary"]', 'Ergänzender Bereich'],
        ['form, [role="form"]', 'Formular'],
        ['section, [role="region"]', 'Abschnitt'],
    ];
    function ownName(el) {
        return norm(el.getAttribute('aria-label')) || (el.hasAttribute('aria-labelledby') ? idrefText(el, 'aria-labelledby') : '');
    }
    function isShown(el) {
        if (el.closest('[aria-hidden="true"], [hidden]')) return false;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return false;
        const s = window.getComputedStyle(el);
        return s.visibility !== 'hidden' && s.display !== 'none';
    }
    function mapEntries() {
        const seen = new Set();
        const areas = [];
        LANDMARKS.forEach(([sel, label]) => {
            document.querySelectorAll(sel).forEach(el => {
                if (seen.has(el) || isInPanel(el) || !isShown(el)) return;
                const name = ownName(el);
                // header/footer zählen nur außerhalb von Artikeln usw. als Bereich; form/section nur mit Namen
                if (/^(HEADER|FOOTER)$/.test(el.tagName) && !el.getAttribute('role') && el.parentElement && el.parentElement.closest('article, aside, main, nav, section')) return;
                if (/^(FORM|SECTION)$/.test(el.tagName) && !el.getAttribute('role') && !name) return;
                if (/^(form|region)$/.test(el.getAttribute('role') || '') && !name) return;
                seen.add(el);
                areas.push({ el, text: name ? label + ': ' + name : label });
            });
        });
        const heads = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]'))
            .filter(h => !isInPanel(h) && isShown(h) && textOf(h))
            .map(h => ({ el: h, text: 'H' + (/^H\d$/.test(h.tagName) ? h.tagName[1] : (h.getAttribute('aria-level') || '2')) + ' · ' + textOf(h).substring(0, 80) }));
        // Optisch hervorgehoben, aber nicht als Überschrift ausgezeichnet: kurzer, großer oder fetter Text
        const base = parseFloat(window.getComputedStyle(document.body).fontSize) || 16;
        const headTexts = new Set(heads.map(h => textOf(h.el)));
        const visual = [];
        const cand = document.querySelectorAll('p, div, span, strong, b, td, dt, li');
        for (let i = 0; i < cand.length && visual.length < 25 && i < 4000; i++) {
            const el = cand[i];
            if (!hasOwnText(el) || isInPanel(el)) continue;
            const t = textOf(el);
            if (t.length < 3 || t.length > 80 || headTexts.has(t)) continue;
            if (el.closest('h1,h2,h3,h4,h5,h6,[role="heading"],a,button,label,nav,[role="navigation"],[role="button"],[role="link"]')) continue;
            if (el.querySelector('h1,h2,h3,h4,h5,h6,p,div,li')) continue;
            const s = window.getComputedStyle(el);
            const size = parseFloat(s.fontSize), weight = parseInt(s.fontWeight, 10) || 400;
            if (!(size >= base * 1.5 || (size >= base * 1.2 && weight >= 600))) continue;
            if (!isShown(el)) continue;
            headTexts.add(t);
            visual.push({ el, text: t });
        }
        return { areas, heads, visual };
    }
    function jumpTo(t) {
        if (!t || !t.isConnected) { buildMap(); return; }
        if (!t.matches('a[href], button, input, select, textarea, [tabindex]')) {
            t.setAttribute('tabindex', '-1');
            t.setAttribute('data-a11y-tmp-focus', '1');
            t.addEventListener('blur', () => {
                if (t.getAttribute('data-a11y-tmp-focus')) { t.removeAttribute('tabindex'); t.removeAttribute('data-a11y-tmp-focus'); }
            }, { once: true });
        }
        t.scrollIntoView({ block: 'center' });
        t.focus({ preventScroll: true });
    }
    function buildMap() {
        const box = document.getElementById('a11y-map');
        if (!box) return;
        box.textContent = '';
        const { areas, heads, visual } = mapEntries();
        const groups = [
            ['Bereiche', areas, 'Keine Bereiche ausgezeichnet.'],
            ['Überschriften', heads, 'Keine Überschriften ausgezeichnet.'],
            ['Optisch hervorgehoben, ohne Überschrift-Auszeichnung', visual, null],
        ];
        groups.forEach(([title, items, empty], gi) => {
            if (!items.length && !empty) return;
            const grp = document.createElement('div');
            grp.setAttribute('role', 'group');
            grp.setAttribute('aria-labelledby', 'a11y-map-g' + gi);
            grp.style.cssText = 'margin-bottom:6px;';
            const cap = document.createElement('div');
            cap.id = 'a11y-map-g' + gi;
            cap.style.cssText = 'color:#c6f36b;font-weight:bold;margin:4px 0 2px;';
            cap.textContent = title + ' (' + items.length + ')';
            grp.appendChild(cap);
            if (!items.length) {
                const p = document.createElement('div');
                p.style.cssText = 'color:#e2e8f0;';
                p.textContent = empty;
                grp.appendChild(p);
            } else {
                const ul = document.createElement('ul');
                ul.style.cssText = 'list-style:none;margin:0;padding:0;';
                items.forEach(it => {
                    const li = document.createElement('li');
                    li.style.cssText = 'margin:0;padding:0;';
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.style.cssText = 'display:block;width:100%;text-align:left;background:none;border:none;border-bottom:1px solid #1f5443;color:#ffffff;font:inherit;padding:3px 2px;cursor:pointer;';
                    b.textContent = it.text;
                    b.addEventListener('click', () => jumpTo(it.el));
                    li.appendChild(b);
                    ul.appendChild(li);
                });
                grp.appendChild(ul);
            }
            box.appendChild(grp);
        });
    }
    function toggleMap() {
        const btn = document.getElementById('a11y-map-btn');
        const box = document.getElementById('a11y-map');
        if (!btn || !box) return;
        const open = btn.getAttribute('aria-expanded') !== 'true';
        if (open) buildMap();
        box.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
    }

    // ─── Panel verschieben (Maus/Touch am Kopf, Tastatur am Griff ⠿); Position bleibt gespeichert ─
    function placePanel(panel, x, y) {
        x = Math.max(0, Math.min(x, window.innerWidth  - panel.offsetWidth));
        y = Math.max(0, Math.min(y, window.innerHeight - panel.offsetHeight));
        panel.style.left = x + 'px'; panel.style.top = y + 'px';
        panel.style.right = 'auto';  panel.style.bottom = 'auto';
    }
    function savePanel(panel) {
        GM_setValue('panel_pos', { x: Math.round(panel.offsetLeft), y: Math.round(panel.offsetTop) });
    }
    function resetPanel(panel) {
        panel.style.left = ''; panel.style.top = ''; panel.style.right = '15px'; panel.style.bottom = '15px';
        GM_setValue('panel_pos', null);
    }
    function makeMovable(panel) {
        const head   = document.getElementById('a11y-head');
        const handle = document.getElementById('a11y-move');
        const saved  = GM_getValue('panel_pos', null);
        if (saved && typeof saved.x === 'number') placePanel(panel, saved.x, saved.y);

        let drag = null;
        head.addEventListener('pointerdown', e => {
            if (e.button !== 0) return;
            const btn = e.target.closest && e.target.closest('button');
            if (btn && btn !== handle) return;                     // Einklappen-Knopf normal bedienbar
            drag = { dx: e.clientX - panel.offsetLeft, dy: e.clientY - panel.offsetTop, id: e.pointerId, moved: false };
            try { head.setPointerCapture(e.pointerId); } catch (_) {}
            e.preventDefault();
        });
        head.addEventListener('pointermove', e => {
            if (!drag || e.pointerId !== drag.id) return;
            drag.moved = true;
            placePanel(panel, e.clientX - drag.dx, e.clientY - drag.dy);
        });
        const end = e => {
            if (!drag || e.pointerId !== drag.id) return;
            if (drag.moved) savePanel(panel);
            drag = null;
        };
        head.addEventListener('pointerup', end);
        head.addEventListener('pointercancel', end);
        handle.addEventListener('dblclick', () => resetPanel(panel));
        handle.addEventListener('keydown', e => {
            if (e.key === 'Home') { resetPanel(panel); e.preventDefault(); return; }
            const s = e.shiftKey ? 50 : 10;
            const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
            if (!d) return;
            e.preventDefault();
            placePanel(panel, panel.offsetLeft + d[0], panel.offsetTop + d[1]);
            savePanel(panel);
        });
        // Fenstergröße ändert sich → Panel bleibt sichtbar
        window.addEventListener('resize', () => { if (GM_getValue('panel_pos', null)) placePanel(panel, panel.offsetLeft, panel.offsetTop); });
    }

    function log(msg, color) {
        const el = document.getElementById('a11y-log');
        if (!el) return;
        const line = document.createElement('div');
        line.style.cssText = `color:${color||'#cbd5e1'};padding:1px 0;border-bottom:1px solid #1f5443;`;
        line.textContent = msg;
        el.insertBefore(line, el.firstChild);
        while (el.children.length > 40) el.removeChild(el.lastChild);
    }

    function updateStat(type, n) {
        stats[type] = (stats[type] || 0) + n;
        const map = { altText:'s-img', ariaLabels:'s-aria', contrast:'s-contrast', forms:'s-forms', misc:'s-misc', headings:'s-head', labels:'s-lab' };
        const el = document.getElementById(map[type]);
        if (el) el.textContent = stats[type];
        const total = Object.values(stats).reduce((a,b) => a+b, 0);
        const badge = document.getElementById('a11y-badge');
        if (badge) badge.textContent = total + ' fixes';
    }

    function logIssue(msg) {
        if (reported.has(msg)) return;
        reported.add(msg);
        const box = document.getElementById('a11y-issues');
        if (!box) return;
        box.style.display = 'block';
        const line = document.createElement('div');
        line.style.cssText = 'border-bottom:1px solid #1f5443;padding:2px 0;';
        line.textContent = msg;
        box.appendChild(line);
    }

    // ─── CONTRAST FIX (K1) ───────────────────────────────────────────────────
    function parseRGBA(str) {
        const m = str && str.match(/rgba?\((\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)(?:,\s*([\d.]+))?/);
        return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null;
    }
    function luminance(r, g, b) {
        return [r,g,b].reduce((sum, v, i) => {
            v /= 255;
            v = v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4);
            return sum + v * [0.2126, 0.7152, 0.0722][i];
        }, 0);
    }
    function contrastRatio(c1, c2) {
        const l1 = luminance(c1[0],c1[1],c1[2]);
        const l2 = luminance(c2[0],c2[1],c2[2]);
        return (Math.max(l1,l2)+0.05) / (Math.min(l1,l2)+0.05);
    }
    const blend = (top, alpha, below) => top.map((v, i) => Math.round(v * alpha + below[i] * (1 - alpha)));

    // Effektiver Hintergrund wie axe: Elternkette hoch, Transparenz mischen; Bild → unbekannt (null)
    // v141.5: Liegt das Element im sichtbaren Bereich, zählt der tatsächlich darunter gezeichnete
    // Stapel (elementsFromPoint), nicht nur die Elternkette. Sonst wird ein Hintergrund in einem
    // Geschwister-Element übersehen (z. B. Google-Cookie-Dialog: <div class="fc-button-background">
    // neben dem Text) und weißer Text auf blauem Knopf grau gefärbt (Evaluation 1.12.: 26 von 71 neuen AA-Meldungen).
    function stackBelow(el) {
        if (!document.elementsFromPoint) return null;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return null;
        const x = r.left + Math.min(r.width / 2, 8), y = r.top + r.height / 2;
        if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return null;
        const stack = document.elementsFromPoint(x, y).filter(n => !isInPanel(n));
        const i = stack.indexOf(el);
        return i >= 0 ? stack.slice(i) : null;
    }
    function effectiveBackground(el) {
        const layers = [];
        const stack = stackBelow(el);
        if (stack) {
            for (const n of stack) {
                const s = window.getComputedStyle(n);
                if (s.backgroundImage && s.backgroundImage !== 'none') return null;
                const c = parseRGBA(s.backgroundColor);
                if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
            }
            let bg = [255, 255, 255];
            for (let i = layers.length - 1; i >= 0; i--) bg = blend(layers[i].slice(0, 3), layers[i][3], bg);
            return bg;
        }
        for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
            const s = window.getComputedStyle(n);
            if (s.backgroundImage && s.backgroundImage !== 'none') return null;
            const c = parseRGBA(s.backgroundColor);
            if (c && c[3] > 0) {
                layers.push(c);
                if (c[3] >= 1) break;
            }
        }
        let bg = [255, 255, 255];
        for (let i = layers.length - 1; i >= 0; i--) bg = blend(layers[i].slice(0, 3), layers[i][3], bg);
        return bg;
    }
    function hasOwnText(el) {
        return Array.prototype.some.call(el.childNodes, n => n.nodeType === 3 && n.textContent.trim());
    }
    function adjustColor(fg, bg, target) {
        let best = null;
        for (const pole of [[0,0,0], [255,255,255]]) {
            if (contrastRatio(pole, bg) < target) continue;
            let lo = 0, hi = 1;
            for (let i = 0; i < 24; i++) {
                const m = (lo + hi) / 2;
                const c = fg.map((v, k) => Math.round(v + (pole[k] - v) * m));
                if (contrastRatio(c, bg) >= target) hi = m; else lo = m;
            }
            const c = fg.map((v, k) => Math.round(v + (pole[k] - v) * hi));
            if (contrastRatio(c, bg) >= target && (!best || hi < best.t)) best = { c, t: hi };
        }
        if (best) return best.c;
        return contrastRatio([0,0,0], bg) >= contrastRatio([255,255,255], bg) ? [0,0,0] : [255,255,255];
    }
    // v141.9: Liegt ein Bild, Video oder Canvas unter der Textmitte, ist die Hintergrundfarbe
    // unbekannt – nichts ändern. Sonst wird weißer Text auf Fotos (Slider, Teaser) grau gefärbt,
    // weil <img> keine Hintergrundfarbe hat (oebb.at, 18.12.: 21 Texte schlechter statt besser).
    // Gilt auch für Text außerhalb des Bildschirms (nicht sichtbare Slides): getBoundingClientRect
    // liefert dort ebenfalls Koordinaten.
    function mediaRects() {
        return Array.prototype.map.call(document.querySelectorAll('img,picture,video,canvas,iframe,object,embed'), m => m.getBoundingClientRect())
            .filter(r => r.width > 1 && r.height > 1);
    }
    function overMedia(el, rects) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return false;
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        return rects.some(m => x >= m.left && x <= m.right && y >= m.top && y <= m.bottom);
    }
    function fixContrast() {
        let fixed = 0, media = null;
        document.querySelectorAll('p,span,a,li,td,th,label,h1,h2,h3,h4,h5,h6,button,div,dt,dd,strong,em,b,small').forEach(el => {
            if (el.getAttribute('data-a11y-contrast') || isInPanel(el) || !hasOwnText(el)) return;
            const s  = window.getComputedStyle(el);
            if (s.visibility === 'hidden' || s.display === 'none') return;
            // Nicht dargestellt (z. B. ausgeblendete Slide, display:none weiter oben): Hintergrund unbekannt.
            // Wird das Element später sichtbar, prüft der nächste Durchlauf es mit dem echten Hintergrund.
            if (!el.getClientRects().length) return;
            const fgA = parseRGBA(s.color);
            const bg  = effectiveBackground(el);
            if (!fgA || !bg) return;
            const fg  = fgA[3] < 1 ? blend(fgA.slice(0, 3), fgA[3], bg) : fgA.slice(0, 3);
            const size = parseFloat(s.fontSize), weight = parseInt(s.fontWeight, 10) || 400;
            const isLarge   = size >= 24 || (weight >= 700 && size >= 18.66);
            const threshold = isLarge ? 3.0 : 4.5;
            if (contrastRatio(fg, bg) >= threshold) return;
            if (!media) media = mediaRects();
            if (overMedia(el, media)) return;
            const c = adjustColor(fg, bg, threshold + 0.05);
            if (c.join() === fg.join()) return;
            el.style.setProperty('color', `rgb(${c[0]},${c[1]},${c[2]})`, 'important');
            el.setAttribute('data-a11y-contrast', '1');
            fixed++;
        });
        if (fixed > 0) { updateStat('contrast', fixed); log(`🎨 ${fixed} contrast issues fixed`, '#fde68a'); }
    }

    // ─── ARIA FIX (K3, K4, K5, K6) ───────────────────────────────────────────
    // Eindeutige Icon-Klassen → Name (nur ganze Wörter, genau ein Treffer)
    const ICON_WORDS = { close:'Close', menu:'Menu', search:'Search', play:'Play', pause:'Pause', next:'Next', prev:'Previous',
        previous:'Previous', share:'Share', download:'Download', upload:'Upload', settings:'Settings', help:'Help', delete:'Delete', edit:'Edit' };
    function classGuess(el) {
        const words = ((el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || '')
            .toString().toLowerCase().split(/[^a-z]+/).filter(w => ICON_WORDS[w]);
        const uniq = Array.from(new Set(words.map(w => ICON_WORDS[w])));
        return uniq.length === 1 ? uniq[0] : null;
    }

    function fixAriaLabels() {
        let fixed = 0;
        document.querySelectorAll('button, [role="button"], a[href], [role="link"]').forEach(el => {
            if (isInPanel(el) || el.id === 'a11y-skip' || el.getAttribute('data-a11y-aria') || el.getAttribute('data-a11y-label')) return;
            if (hasAccessibleName(el)) return;
            const svgTitle = el.querySelector('svg title');
            const guess    = classGuess(el);
            if (svgTitle && textOf(svgTitle))  { setName(el, textOf(svgTitle), 'svg-title', 'data-a11y-aria'); fixed++; }
            else if (guess)                    { setName(el, guess, 'klasse', 'data-a11y-aria'); fixed++; }
            else {
                // Kein verlässlicher Name → nichts erfinden, nur melden (K3)
                el.setAttribute('data-a11y-label', el.tagName === 'A' ? 'link-ohne-namen' : 'button-ohne-namen');
                logIssue(`🏷 ${el.tagName === 'A' ? 'Link' : 'Button'} ohne Namen (keine verlässliche Quelle)`);
                updateStat('labels', 1);
            }
        });
        // SVGs: nur rein grafische verstecken, interaktive/textuelle in Ruhe lassen (K6)
        document.querySelectorAll('svg:not([aria-label]):not([aria-labelledby]):not([aria-hidden]):not([role]):not([data-a11y-aria])').forEach(svg => {
            if (isInPanel(svg)) return;
            const title = svg.querySelector('title');
            if (title && textOf(title)) {
                const inNamedControl = svg.parentElement && svg.parentElement.closest('button, a[href], [role="button"], [role="link"]');
                if (inNamedControl) return; // Name des Buttons/Links kommt bereits aus dem title
                svg.setAttribute('role', 'img');
                svg.setAttribute('aria-label', textOf(title));
                svg.setAttribute('data-a11y-src', 'svg-title');
                svg.setAttribute('data-a11y-aria', '1');
                fixed++;
                return;
            }
            if (svg.querySelector('a, [tabindex], text, foreignObject')) return;
            svg.setAttribute('aria-hidden', 'true');
            svg.setAttribute('data-a11y-aria', '1');
            fixed++;
        });
        if (fixed > 0) { updateStat('ariaLabels', fixed); log(`🏷 ${fixed} ARIA labels added`, '#7dd3fc'); }
    }

    // ─── FORM FIX (K3, K4, K8) ───────────────────────────────────────────────
    // Sichtbarer Text direkt vor dem Feld im selben Elternelement ("E-Mail: <input>")
    function neighbourText(el) {
        let n = el.previousSibling;
        // Leerraum und Kommentare überspringen
        while (n && (n.nodeType === 8 || (n.nodeType === 3 && !n.textContent.trim()))) n = n.previousSibling;
        if (!n) return null;
        if (n.nodeType === 1) {
            // nur kurze Inline-Elemente; kein Label, das zu einem anderen Feld gehört
            if (!n.matches('span,b,strong,em,i,small,label')) return null;
            if (n.tagName === 'LABEL' && n.htmlFor && n.htmlFor !== el.id) return null;
            if (n.querySelector('input,select,textarea,button')) return null;
        } else if (n.nodeType !== 3) return null;
        const t = norm(n.textContent).replace(/[:*]\s*$/, '');
        return t && t.length <= 60 ? t : null;
    }
    function fixForms() {
        let fixed = 0;
        document.querySelectorAll('input,select,textarea').forEach(el => {
            if (el.getAttribute('data-a11y-form') || el.getAttribute('data-a11y-label') || isInPanel(el)) return;
            const type = (el.getAttribute('type') || '').toLowerCase();
            if (type === 'hidden') return;
            if (hasAccessibleName(el)) return;
            const ph = norm(el.getAttribute('placeholder'));
            const nb = neighbourText(el);
            if (ph)      { setName(el, ph, 'placeholder', 'data-a11y-form'); fixed++; }
            else if (nb) { setName(el, nb, 'nachbartext', 'data-a11y-form'); fixed++; }
            else {
                el.setAttribute('data-a11y-label', 'feld-ohne-label');
                logIssue(`📋 ${el.tagName.toLowerCase()}${type ? '[' + type + ']' : ''} ohne Label (keine verlässliche Quelle)`);
                updateStat('labels', 1);
            }
        });
        if (fixed > 0) { updateStat('forms', fixed); log(`📋 ${fixed} form labels added`, '#c6f36b'); }
    }

    // ─── SPRACHE (K7) ────────────────────────────────────────────────────────────────────────
    const STOPWORDS = {
        en: 'the and of to is in that for with you this are was on as be it',
        de: 'der die und das ist nicht mit ein eine sie für auf den zu von im sich des',
        fr: 'le la les et est des une pour dans que qui pas sur au du ce il',
        es: 'el la los las y que en por para una con es del se lo al',
        it: 'il di che la per non una con sono gli del della le è un',
        nl: 'het een en van is niet dat op voor met zijn te er ook',
        pt: 'o os que do da em um para com não uma as dos no'
    };
    function detectLanguage() {
        const meta = document.querySelector('meta[http-equiv="content-language" i]');
        if (meta && norm(meta.content)) return norm(meta.content).split(/[,;]/)[0].split(/[-_]/)[0].toLowerCase();
        const og = document.querySelector('meta[property="og:locale"]');
        if (og && /^[a-z]{2}([_-][A-Za-z]{2})?$/.test(norm(og.content))) return norm(og.content).slice(0, 2).toLowerCase();
        const words = ((document.body && document.body.innerText) || '').toLowerCase().slice(0, 8000).match(/[\p{L}]+/gu) || [];
        if (words.length < 40) return null;
        const scores = Object.entries(STOPWORDS).map(([lang, list]) => {
            const set = new Set(list.split(' '));
            return [lang, words.filter(w => set.has(w)).length / words.length];
        }).sort((a, b) => b[1] - a[1]);
        const [best, second] = scores;
        return best[1] >= 0.06 && best[1] >= 1.5 * second[1] ? best[0] : null;
    }

    // ─── LANDMARKS & MISC ────────────────────────────────────────────────────
    function fixLandmarks() {
        let fixed = 0;
        if (!document.documentElement.getAttribute('lang')) {
            const lang = detectLanguage();
            if (lang) {
                document.documentElement.setAttribute('lang', lang);
                document.documentElement.setAttribute('data-a11y-lang', 'erkannt');
                fixed++; log(`🌐 lang="${lang}" gesetzt (erkannt)`, '#e7f9c4');
            } else {
                logIssue('🌐 Seite ohne lang – Sprache nicht sicher erkennbar, nichts gesetzt');
            }
        }
        if (!document.getElementById('a11y-skip')) {
            const main = document.querySelector('main,[role="main"],#main,#content,.main');
            const existing = Array.prototype.slice.call(document.querySelectorAll('a[href^="#"]'), 0, 5)
                .some(a => /skip|springen|zum inhalt|main content|hauptinhalt/i.test(a.textContent));
            if (main && !existing) {
                if (!main.id) main.id = 'a11y-main-content';
                const skip = document.createElement('a');
                skip.id = 'a11y-skip';
                skip.href = '#' + main.id;
                skip.textContent = 'Skip to main content';
                skip.style.cssText = 'position:absolute;top:-40px;left:0;z-index:2147483646;background:#000;color:#fff;padding:8px 16px;font:bold 14px sans-serif;text-decoration:none;border-radius:0 0 4px 0;transition:top 0.2s';
                skip.addEventListener('focus', () => skip.style.top = '0');
                skip.addEventListener('blur',  () => skip.style.top = '-40px');
                document.body.insertBefore(skip, document.body.firstChild);
                fixed++; log('⏭ Skip-to-content added', '#e7f9c4');
            }
        }
        if (!document.getElementById('a11y-focus-style')) {
            const style = document.createElement('style');
            style.id = 'a11y-focus-style';
            style.textContent = `
                *:focus-visible { outline: 3px solid #1a56db !important; outline-offset: 2px !important; }
                @media (prefers-reduced-motion: reduce) {
                    *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
                }
            `;
            document.head.appendChild(style);
            fixed++; log('🔵 Focus indicators set', '#e7f9c4');
        }
        // nav-Namen nur, wenn es mehrere unbenannte nav gibt (landmark-unique)
        const navs = Array.prototype.filter.call(document.querySelectorAll('nav'), n => !isInPanel(n) && !hasAccessibleName(n) && !n.getAttribute('data-a11y-misc'));
        if (navs.length > 1) navs.forEach((nav, i) => {
            nav.setAttribute('aria-label', i === 0 ? 'Main navigation' : `Navigation ${i+1}`);
            nav.setAttribute('data-a11y-misc','1'); fixed++;
        });
        document.querySelectorAll('video[autoplay]:not([data-a11y-misc])').forEach(v => {
            v.muted = true;
            v.setAttribute('controls','');
            v.setAttribute('data-a11y-misc','1'); fixed++;
        });
        document.querySelectorAll('[tabindex]').forEach(el => {
            if (el.getAttribute('data-a11y-misc') || isInPanel(el)) return;
            if (parseInt(el.getAttribute('tabindex'), 10) > 0) {
                el.setAttribute('tabindex','0');
                el.setAttribute('data-a11y-misc','1'); fixed++;
            }
        });
        if (fixed > 0) updateStat('misc', fixed);
    }

    // ─── ZOOM UND EINGEBETTETE INHALTE (v141.7) ─────────────────────────────
    // Zoom: user-scalable=no und maximum-scale < 5 verhindern Vergrößern (WCAG 1.4.4). Beides wird entfernt,
    // der Rest des viewport-Inhalts bleibt; der ursprüngliche Wert steht in data-a11y-orig.
    function fixViewport() {
        let fixed = 0;
        document.querySelectorAll('meta[name="viewport" i]:not([data-a11y-misc])').forEach(m => {
            const orig = m.getAttribute('content') || '';
            const parts = orig.split(/[,;]/).map(p => p.trim()).filter(Boolean);
            const keep = parts.filter(p => {
                const [k, v] = p.split('=').map(x => (x || '').trim().toLowerCase());
                if (k === 'user-scalable') return !(v === 'no' || v === '0');
                if (k === 'maximum-scale') return parseFloat(v) >= 5;
                return true;
            });
            if (keep.length === parts.length) return;
            m.setAttribute('data-a11y-orig', orig);
            m.setAttribute('content', keep.join(', '));
            m.setAttribute('data-a11y-misc', '1');
            fixed++; log('🔍 Zoom wieder erlaubt', '#e7f9c4');
        });
        if (fixed > 0) updateStat('misc', fixed);
    }

    // iframes ohne Namen: Name aus der Herkunft (Adresse) ableiten, nie raten.
    // Bekannte Dienste bekommen einen sprechenden Namen, sonst "Eingebetteter Inhalt von <Domain>".
    const EMBEDS = [
        [/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/, 'YouTube-Video', 'YouTube video'],
        [/(^|\.)vimeo\.com$/, 'Vimeo-Video', 'Vimeo video'],
        [/(^|\.)google\.[a-z.]+$/, null, null],                       // Google: nach Pfad unterscheiden
        [/(^|\.)openstreetmap\.org$/, 'Karte (OpenStreetMap)', 'Map (OpenStreetMap)'],
        [/(^|\.)spotify\.com$/, 'Spotify-Player', 'Spotify player'],
        [/(^|\.)soundcloud\.com$/, 'SoundCloud-Player', 'SoundCloud player'],
        [/(^|\.)(twitter\.com|x\.com)$/, 'Beitrag auf X', 'Post on X'],
        [/(^|\.)instagram\.com$/, 'Instagram-Beitrag', 'Instagram post'],
        [/(^|\.)facebook\.com$/, 'Facebook-Inhalt', 'Facebook content'],
        [/(^|\.)(doubleclick\.net|googlesyndication\.com|adnxs\.com|amazon-adsystem\.com|criteo\.com)$/, 'Werbung', 'Advertisement'],
    ];
    function embedName(src, de) {
        let u;
        if (!norm(src)) return null;                                   // ohne src (about:blank, srcdoc): keine Herkunft
        try { u = new URL(src, location.href); } catch (e) { return null; }
        if (!/^https?:$/.test(u.protocol)) return null;
        const host = u.hostname.replace(/^www\./, '');
        for (const [re, nameDe, nameEn] of EMBEDS) {
            if (!re.test(host)) continue;
            if (nameDe) return de ? nameDe : nameEn;
            if (/\/maps/.test(u.pathname)) return de ? 'Google-Karte' : 'Google map';
            if (/\/recaptcha/.test(u.pathname)) return 'reCAPTCHA';
            break;
        }
        return de ? `Eingebetteter Inhalt von ${host}` : `Embedded content from ${host}`;
    }
    function fixFrames() {
        const de = /^de\b/i.test(document.documentElement.getAttribute('lang') || '');
        let fixed = 0;
        document.querySelectorAll('iframe:not([data-a11y-misc])').forEach(f => {
            if (isInPanel(f) || hasAccessibleName(f) || f.closest('[aria-hidden="true"]')) return;
            let name = null;
            try { name = norm(f.contentDocument && f.contentDocument.title); } catch (e) { /* fremde Herkunft */ }
            if (!name) name = embedName(f.getAttribute('src') || '', de);
            if (!name) return;
            setName(f, name.substring(0, 80), 'iframe-Herkunft', 'data-a11y-misc');
            fixed++;
        });
        if (fixed > 0) { updateStat('misc', fixed); log(`🪟 ${fixed} eingebettete Inhalte benannt`, '#e7f9c4'); }
    }

    // ─── HEADING CHECK (K2: nur melden, nichts in title schreiben) ───────────
    function checkHeadings() {
        if (document.body.getAttribute('data-a11y-headings-done')) return;
        document.body.setAttribute('data-a11y-headings-done','1');
        const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).filter(h => !isInPanel(h));
        const h1s = headings.filter(h => h.tagName === 'H1');
        if (h1s.length === 0) logIssue('⚠ No H1 on this page');
        else if (h1s.length > 1) logIssue(`⚠ ${h1s.length}× H1 found (multiple H1s)`);
        let prevLevel = 0;
        headings.forEach(h => {
            const level = parseInt(h.tagName[1], 10);
            const text  = textOf(h);
            let problem = '';
            if (!text) problem = `Empty ${h.tagName}`;
            else if (prevLevel > 0 && level > prevLevel + 1) problem = `${h.tagName} jumps H${prevLevel}→H${level}: "${text.substring(0,30)}"`;
            if (problem) {
                h.setAttribute('data-a11y-heading', problem);
                logIssue('🔝 ' + problem);
                updateStat('headings', 1);
            }
            if (text) prevLevel = level;
        });
    }

    // ─── AI IMAGE ANALYSIS (K9) ───────────────────────────────────────────────
    function showOverlay(img, text, color) {
        const parent = img.parentElement;
        if (!parent) return;
        const old = parent.querySelector('.ai-overlay');
        if (old) old.remove();
        const div = document.createElement('div');
        div.className = 'ai-overlay';
        div.setAttribute('aria-hidden', 'true');
        div.style.cssText = `display:none;position:absolute;bottom:0;left:0;right:0;background:${color||'rgba(0,70,0,0.92)'};color:#fff;font-size:11px;font-family:sans-serif;padding:3px 6px;pointer-events:none;z-index:99999;word-break:break-word;line-height:1.4`;
        div.textContent = text;
        if (window.getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
        parent.appendChild(div);
    }

    const LANG_NAMES = { en:'English', de:'German', fr:'French', es:'Spanish', it:'Italian', nl:'Dutch', pt:'Portuguese', pl:'Polish', sv:'Swedish', da:'Danish', fi:'Finnish', cs:'Czech', tr:'Turkish', ja:'Japanese', zh:'Chinese', ko:'Korean', ru:'Russian', ar:'Arabic' };
    function imageContext(img) {
        const fig = img.closest('figure');
        const cap = fig && fig.querySelector('figcaption');
        if (cap && textOf(cap)) return textOf(cap).slice(0, 200);
        let n = img;
        while (n && n !== document.body) {
            let p = n.previousElementSibling;
            while (p) {
                if (/^H[1-6]$/.test(p.tagName) && textOf(p)) return textOf(p).slice(0, 200);
                const h = p.querySelector && p.querySelector('h1,h2,h3,h4,h5,h6');
                if (h && textOf(h)) return textOf(h).slice(0, 200);
                p = p.previousElementSibling;
            }
            n = n.parentElement;
        }
        return document.title.slice(0, 200);
    }

    // Modellantwort → ein einzelner Alt-Text. Manche Modelle (z. B. gemma-3) antworten mit
    // "Here are a few alt text options … **Option 1 (Concise):** …" – dann nur die erste Option.
    function cleanAlt(raw) {
        let t = String(raw || '').trim();
        t = t.replace(/^(?:sure[,!.]?\s*)?here(?:'s| is| are)[^:\n]{0,160}:\s*/i, '');
        const opt = t.match(/\*{0,2}option\s*1\b[^:\n]{0,40}:\s*\*{0,2}\s*([\s\S]*?)(?=\s*\*{0,2}option\s*2|\n\s*\n|$)/i);
        if (opt) t = opt[1];
        t = t.split(/\n\s*\n/)[0];
        t = t.replace(/\*\*|__/g, '').replace(/^\s*(?:[-*•>]\s*)+/, '');
        return norm(t).replace(/^["'„“]+|["'“”]+$/g, '').slice(0, 200);
    }

    // Ein Modellaufruf mit Ersatzkette. h.ok(text, model) bei Erfolg, h.retry() beim Wechsel auf das
    // nächste Modell, h.fail() bei endgültigem Fehler. Bilder und Symbole nutzen denselben Weg.
    function callModel(imageUrl, promptText, maxTokens, h) {
        if (!HF_KEY || !AI_ENABLED) return;
        const model = MODELS[modelIndex];
        GM_xmlhttpRequest({
            method: 'POST',
            url: API_URL,
            headers: { 'Authorization': `Bearer ${HF_KEY}`, 'Content-Type': 'application/json' },
            data: JSON.stringify({
                model: model,
                messages: [{ role:'user', content:[
                    { type:'image_url', image_url:{ url: imageUrl } },
                    { type:'text', text: promptText }
                ]}],
                max_tokens: maxTokens
            }),
            onload: (res) => {
                try {
                    const data = JSON.parse(res.responseText);
                    if (res.status === 200) {
                        h.ok(data.choices[0].message.content, model);
                    } else if (res.status === 401 || res.status === 402 || res.status === 403) {
                        // Konto-Problem: weitere Modelle helfen nicht, nichts mehr senden
                        aiBlocked = true;
                        h.fail();
                        logIssue(res.status === 402 ? '🤖 HuggingFace: kein Guthaben mehr – KI pausiert' : '🤖 HuggingFace-Key ungültig oder ohne Berechtigung – KI pausiert');
                    } else if ([400, 404, 422, 429, 500, 502, 503].includes(res.status) && modelIndex < MODELS.length - 1) {
                        // Modell nicht (mehr) verfügbar oder überlastet → nächstes Modell der Kette
                        modelIndex++;
                        h.retry();
                    } else {
                        h.fail();
                        console.warn('HF error:', data.error || res.responseText);
                    }
                } catch(e) { h.fail(); }
            },
            onerror: () => h.fail()
        });
    }

    function sendToHF(imageUrl, img) {
        const langCode = (document.documentElement.getAttribute('lang') || 'en').slice(0, 2).toLowerCase();
        const langName = LANG_NAMES[langCode] || 'English';
        const context  = imageContext(img);
        callModel(imageUrl, `Write alt text for this image for a screen reader user, in ${langName}. One concise sentence, at most 125 characters. Describe what matters for the image's purpose on the page. Do not start with "Image of" or "Picture of". Context on the page: "${context}"`, 120, {
            ok: (text, model) => {
                const desc = cleanAlt(text);
                img.setAttribute('alt', desc);
                img.setAttribute('data-ai-done','done');
                img.setAttribute('data-ai-model', model);
                showOverlay(img, '🤖 ' + desc);
                updateStat('altText', 1);
                log('🖼 ' + desc.substring(0,55) + '…', '#bae6fd');
            },
            retry: () => { img.setAttribute('data-ai-done',''); setTimeout(() => processImage(img), 1500); },
            fail:  () => img.setAttribute('data-ai-done','failed')
        });
    }

    function processImage(img) {
        img.setAttribute('data-ai-done','trying');
        showOverlay(img, '⏳ Analyzing...', 'rgba(80,80,0,0.92)');
        const src = img.currentSrc || img.src;
        const tmp = new Image();
        tmp.crossOrigin = 'anonymous';
        const viaUrl = () => {
            // Canvas nicht lesbar (CORS) → öffentliche URL direkt senden
            if (/^https:\/\//.test(src)) { img.setAttribute('data-ai-via', 'url'); sendToHF(src, img); }
            else img.setAttribute('data-ai-done','failed');
        };
        tmp.onload = function() {
            try {
                const c     = document.createElement('canvas');
                const scale = Math.min(1, 512 / Math.max(tmp.naturalWidth||1, tmp.naturalHeight||1));
                c.width  = Math.round((tmp.naturalWidth  || 300) * scale);
                c.height = Math.round((tmp.naturalHeight || 300) * scale);
                c.getContext('2d').drawImage(tmp, 0, 0, c.width, c.height);
                const dataUrl = c.toDataURL('image/jpeg', 0.8);
                if (dataUrl.indexOf('data:image/jpeg') === 0 && dataUrl.length > 100) { img.setAttribute('data-ai-via', 'canvas'); sendToHF(dataUrl, img); }
                else viaUrl();
            } catch(e) { viaUrl(); }
        };
        tmp.onerror = viaUrl;
        tmp.src = src;
    }

    const MEANINGLESS_ALT = /^(image|img|photo|foto|bild|picture|pic|graphic|grafik|logo|icon|banner)?[\s_-]*\d*$/i;
    function needsDescription(i) {
        if (!i.hasAttribute('alt')) return true;
        const alt = norm(i.getAttribute('alt'));
        if (alt === '') return false;                                  // bewusst dekorativ
        const file = (i.src || '').split(/[?#]/)[0].split('/').pop();
        return alt === i.src || alt === file || /\.(jpe?g|png|gif|webp|svg|avif)$/i.test(alt) || MEANINGLESS_ALT.test(alt);
    }
    function markDecorativeImages() {
        // Bilder in Links/Buttons, die bereits einen Textnamen haben, sind dekorativ → alt=""
        document.querySelectorAll('a[href] img:not([alt]), button img:not([alt])').forEach(img => {
            if (isInPanel(img)) return;
            const ctl = img.closest('a[href], button');
            if (ctl && textOf(ctl)) { img.setAttribute('alt', ''); img.setAttribute('data-a11y-src', 'dekorativ'); img.setAttribute('data-a11y-aria', '1'); }
        });
    }

    // ─── KI-NAMEN FÜR SYMBOL-SCHALTFLÄCHEN (v141.8) ──────────────────────────
    // Nur mit KI-Zustimmung und nur für Buttons/Links, für die fixAriaLabels keine belegte Quelle fand
    // (data-a11y-label). Das Symbol wird lokal auf ein kleines Bild (128 px) gezeichnet und mit der Frage
    // nach der Funktion gesendet. Erkennt das Modell es nicht oder antwortet es zu lang, wird nichts gesetzt.
    // Der Name ist als KI-Vorschlag gekennzeichnet (aria-description) und als Quelle "ki-symbol" vermerkt.
    const ICON_PX = 128;
    const PUA = /[\uE000-\uF8FF]/;
    function iconSource(el) {
        const img = el.querySelector('img');
        if (img && (img.currentSrc || img.src)) return { kind: 'img', node: img };
        const svg = el.querySelector('svg');
        if (svg) return { kind: 'svg', node: svg };
        const nodes = [el].concat(Array.prototype.slice.call(el.querySelectorAll('i, span'), 0, 5));
        for (const n of nodes) {
            for (const pseudo of ['::before', '::after']) {
                const ps = window.getComputedStyle(n, pseudo);
                const c = (ps.content || '').replace(/^["']|["']$/g, '');
                if (c && c.length <= 2 && PUA.test(c)) return { kind: 'font', char: c, font: `${ps.fontStyle} ${ps.fontWeight} ${Math.round(ICON_PX * 0.7)}px ${ps.fontFamily}`, color: ps.color };
            }
        }
        const st = window.getComputedStyle(el);
        const m = (st.backgroundImage || '').match(/^url\(["']?(.+?)["']?\)$/);
        // Sprites (verschobener Ausschnitt) nicht senden: das ganze Sprite-Bild wäre irreführend
        if (m && !/-\d/.test(st.backgroundPosition)) return { kind: 'bg', url: m[1] };
        return null;
    }
    function iconBackground(el, color) {
        const bg = effectiveBackground(el);
        if (bg) return bg;
        const c = parseRGBA(color) || [0, 0, 0];
        return luminance(c[0], c[1], c[2]) > 0.4 ? [32, 32, 32] : [255, 255, 255];
    }
    // Zeichnet das Symbol auf eine Leinwand; done(dataUrl) oder done(null), wenn nichts Sichtbares entsteht
    function renderIcon(el, src, done) {
        const color = window.getComputedStyle(el).color;
        const bg = iconBackground(el, src.color || color);
        const c = document.createElement('canvas');
        c.width = c.height = ICON_PX;
        const ctx = c.getContext('2d');
        ctx.fillStyle = `rgb(${bg[0]},${bg[1]},${bg[2]})`;
        ctx.fillRect(0, 0, ICON_PX, ICON_PX);
        const finish = () => {
            try {
                const px = ctx.getImageData(0, 0, ICON_PX, ICON_PX).data;
                let ink = 0;
                for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i] - bg[0]) + Math.abs(px[i+1] - bg[1]) + Math.abs(px[i+2] - bg[2]) > 60) ink++;
                done(ink >= 20 ? c.toDataURL('image/png') : null);
            } catch (e) { done(null); }
        };
        const drawUrl = (url, cross) => {
            const im = new Image();
            if (cross) im.crossOrigin = 'anonymous';
            im.onload = () => {
                const w = im.naturalWidth || ICON_PX, h = im.naturalHeight || ICON_PX;
                const k = Math.min((ICON_PX - 16) / w, (ICON_PX - 16) / h);
                try { ctx.drawImage(im, (ICON_PX - w * k) / 2, (ICON_PX - h * k) / 2, w * k, h * k); } catch (e) { done(null); return; }
                finish();
            };
            // Fremde Herkunft ohne CORS: wie bei Fotos die öffentliche Adresse senden
            im.onerror = () => done(cross && /^https:\/\//.test(url) ? url : null);
            im.src = url;
        };
        if (src.kind === 'font') {
            // Symbolschrift erst zeichnen, wenn sie geladen ist (Icon-Fonts werden oft nachgeladen)
            const draw = () => {
                ctx.fillStyle = src.color;
                ctx.font = src.font;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(src.char, ICON_PX / 2, ICON_PX / 2);
                finish();
            };
            if (document.fonts && document.fonts.load) document.fonts.load(src.font, src.char).then(draw, draw);
            else draw();
        } else if (src.kind === 'svg') {
            const orig = src.node;
            const clone = orig.cloneNode(true);
            // Farben aus CSS übernehmen (currentColor, fill/stroke aus Stylesheets gehen beim Serialisieren verloren)
            const o = [orig].concat(Array.prototype.slice.call(orig.querySelectorAll('*'), 0, 300));
            const k = [clone].concat(Array.prototype.slice.call(clone.querySelectorAll('*'), 0, 300));
            o.forEach((n, i) => {
                if (!k[i]) return;
                const cs = window.getComputedStyle(n);
                k[i].style.fill = cs.fill; k[i].style.stroke = cs.stroke; k[i].style.strokeWidth = cs.strokeWidth; k[i].style.color = cs.color;
            });
            // <use href="#id"> auf Symbole derselben Seite mitnehmen (getElementById statt Selektor, K8)
            const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            clone.querySelectorAll('use').forEach(u => {
                const ref = (u.getAttribute('href') || u.getAttribute('xlink:href') || '');
                if (ref.charAt(0) !== '#') return;
                const t = document.getElementById(ref.slice(1));
                if (t && !t.contains(u)) defs.appendChild(t.cloneNode(true));
            });
            if (defs.childNodes.length) clone.insertBefore(defs, clone.firstChild);
            const r = orig.getBoundingClientRect();
            clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
            clone.setAttribute('width', Math.max(1, Math.round(r.width)) || 24);
            clone.setAttribute('height', Math.max(1, Math.round(r.height)) || 24);
            clone.removeAttribute('aria-hidden');
            drawUrl('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone)), false);
        } else {
            drawUrl(src.kind === 'img' ? (src.node.currentSrc || src.node.src) : src.url, true);
        }
    }
    function cleanIconName(raw) {
        let t = norm(String(raw || '').split('\n')[0]).replace(/\*\*|__/g, '');
        t = t.replace(/^["'„“]+|["'“”.!:]+$/g, '').trim();
        if (!t || /^(unknown|unbekannt)\b/i.test(t)) return null;
        if (t.split(' ').length > 4 || t.length > 40) return null;              // Erklärung statt Name
        return t.charAt(0).toUpperCase() + t.slice(1);
    }
    function nextIcon() {
        const list = document.querySelectorAll('[data-a11y-label="button-ohne-namen"]:not([data-ai-icon]), [data-a11y-label="link-ohne-namen"]:not([data-ai-icon])');
        for (const el of list) {
            if (isInPanel(el) || hasAccessibleName(el)) continue;
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height) continue;                               // unsichtbar (z. B. eingeklapptes Menü): später erneut
            if (r.width > 200 || r.height > 200) { el.setAttribute('data-ai-icon', 'kein-symbol'); continue; }
            const src = iconSource(el);
            if (!src) { el.setAttribute('data-ai-icon', 'kein-symbol'); continue; }
            return { el, src };
        }
        return null;
    }
    function processIcon(el, src) {
        el.setAttribute('data-ai-icon', 'trying');
        renderIcon(el, src, (dataUrl) => {
            if (!dataUrl) { el.setAttribute('data-ai-icon', 'kein-bild'); return; }
            const langCode = (document.documentElement.getAttribute('lang') || 'en').slice(0, 2).toLowerCase();
            const langName = LANG_NAMES[langCode] || 'English';
            const isLink = el.tagName === 'A' || el.getAttribute('role') === 'link';
            const kind = isLink ? 'link' : 'button';
            // Linkziel nur, wenn der letzte Pfadteil ein Wort ist (z. B. /cart) – keine IDs, keine Parameter
            let hint = '';
            if (isLink && el.href) { try { const seg = new URL(el.href).pathname.split('/').filter(Boolean).pop() || ''; if (/^[a-z][a-z-]{1,29}$/i.test(seg)) hint = ` The link goes to "/${seg}".`; } catch (e) {} }
            callModel(dataUrl, `This picture shows the icon of a ${kind} on a web page.${hint} What does the ${kind} do? Reply only with a short accessible name for it in ${langName}: 1 to 3 words, no punctuation, no quotes, no explanation. If you cannot tell what it does, reply exactly UNKNOWN.`, 20, {
                ok: (text, model) => {
                    const name = cleanIconName(text);
                    el.setAttribute('data-ai-model', model);
                    if (!name || hasAccessibleName(el)) {
                        el.setAttribute('data-ai-icon', 'unbekannt');
                        return;
                    }
                    setName(el, name, 'ki-symbol', 'data-a11y-aria');
                    el.removeAttribute('data-a11y-label');
                    if (!el.hasAttribute('aria-description') && !el.hasAttribute('aria-describedby'))
                        el.setAttribute('aria-description', /^de$/.test(langCode) ? 'Name von KI vorgeschlagen' : 'Name suggested by AI');
                    el.setAttribute('data-ai-icon', 'done');
                    updateStat('ariaLabels', 1);
                    log('🤖 Symbol benannt: ' + name, '#bae6fd');
                },
                retry: () => { el.removeAttribute('data-ai-icon'); },
                fail:  () => el.setAttribute('data-ai-icon', 'failed')
            });
        });
    }

    let aiTurn = 0;
    function processNextImage() {
        if (!HF_KEY || !AI_ENABLED || aiBlocked) return;
        // Bilder und Symbole abwechselnd, damit keines das andere aushungert
        if (aiTurn++ % 2 === 0) { const ic = nextIcon(); if (ic) { processIcon(ic.el, ic.src); return; } }
        const img = Array.from(document.querySelectorAll('img')).find(i =>
            i.width > 100 && i.height > 50
            && needsDescription(i)
            && !i.getAttribute('data-ai-done')
            && !isInPanel(i)
            && (i.currentSrc || i.src)
            && !(i.src || '').startsWith('data:image/gif')
            && !(i.src || '').startsWith('data:image/svg')
            && i.naturalWidth > 50
        );
        if (img) { processImage(img); return; }
        const ic = nextIcon();
        if (ic) processIcon(ic.el, ic.src);
    }

    // ─── MUTATION OBSERVER ───────────────────────────────────────────────────
    let mutationTimer = null;
    const observer = new MutationObserver(mutations => {
        if (mutations.some(m => Array.prototype.some.call(m.addedNodes, n => !(n.nodeType === 1 && (n.id === 'a11y-panel' || n.className === 'ai-overlay' || isInPanel(n)))))) {
            clearTimeout(mutationTimer);
            mutationTimer = setTimeout(runAllFixes, 800);
        }
    });

    function runAllFixes() {
        safe('Kontrast', fixContrast);
        safe('ARIA', fixAriaLabels);
        safe('Formulare', fixForms);
        safe('Landmarks', fixLandmarks);
        safe('Zoom', fixViewport);
        safe('Eingebettete Inhalte', fixFrames);
        safe('Überschriften', checkHeadings);
        safe('Dekorative Bilder', markDecorativeImages);
    }

    function init() {
        safe('Panel', createPanel);
        runAllFixes();
        observer.observe(document.body, { childList:true, subtree:true });
        setInterval(processNextImage, 6000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();

  // ─── Ende Userscript ────────────────────────────────────────────────────────
});
