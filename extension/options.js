// AUTOMATISCH ERZEUGT von scripts/build-extension.mjs – nicht von Hand ändern.
const PROXY = "https://augmentable-proxy.sarah-mayrhofer2.workers.dev";
const $ = (id) => document.getElementById(id);
const mode = () => (PROXY && $('mode-code').checked ? 'code' : 'own');
const show = () => { $('box-code').hidden = mode() !== 'code'; $('box-own').hidden = mode() !== 'own'; };
chrome.storage.local.get(['hf_api_key', 'access_code', 'ai_enabled', 'mode'], (s) => {
  $('key').value = s.hf_api_key || '';
  $('code').value = s.access_code || '';
  $('ai').checked = !!s.ai_enabled;
  const m = PROXY ? (s.mode || 'code') : 'own';
  $('mode-' + m).checked = true;
  show();
});
$('mode-code').addEventListener('change', show);
$('mode-own').addEventListener('change', show);
$('save').addEventListener('click', () => {
  const m = mode();
  const key = $('key').value.trim();
  const code = $('code').value.trim().toUpperCase();
  const ai = $('ai').checked;
  if (ai && m === 'code' && !code) { $('status').textContent = 'Für die KI wird ein Zugangscode benötigt.'; $('code').focus(); return; }
  if (ai && m === 'own' && !key) { $('status').textContent = 'Für die KI wird ein API Key benötigt.'; $('key').focus(); return; }
  chrome.storage.local.set({ mode: m, hf_api_key: key, access_code: code, ai_enabled: ai }, () => {
    $('status').textContent = 'Gespeichert. Bitte die Seite neu laden.';
  });
});
