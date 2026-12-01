// AUTOMATISCH ERZEUGT von scripts/build-extension.mjs – nicht von Hand ändern.
const $ = (id) => document.getElementById(id);
chrome.storage.local.get(['hf_api_key', 'ai_enabled'], (s) => {
  $('key').value = s.hf_api_key || '';
  $('ai').checked = !!s.ai_enabled;
});
$('save').addEventListener('click', () => {
  const key = $('key').value.trim();
  const ai = $('ai').checked;
  if (ai && !key) { $('status').textContent = 'Für die KI wird ein API Key benötigt.'; $('key').focus(); return; }
  chrome.storage.local.set({ hf_api_key: key, ai_enabled: ai }, () => {
    $('status').textContent = 'Gespeichert. Bitte die Seite neu laden.';
  });
});
