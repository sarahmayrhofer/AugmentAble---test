// AUTOMATISCH ERZEUGT von scripts/build-extension.mjs – nicht von Hand ändern.
// Führt die Anfragen des Content-Scripts aus (wie GM_xmlhttpRequest mit @connect).
// Erlaubt sind nur die Hosts aus @connect und der AugmentAble-Proxy, nur über https.
const ALLOWED = ["router.huggingface.co","augmentable-proxy.sarah-mayrhofer2.workers.dev"];
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'augmentable-xhr') return;
  let url;
  try { url = new URL(msg.url); } catch { sendResponse({ status: 0, error: 'bad url' }); return; }
  if (url.protocol !== 'https:' || !ALLOWED.includes(url.hostname)) { sendResponse({ status: 0, error: 'host not allowed' }); return; }
  fetch(url.href, { method: msg.method, headers: msg.headers, body: msg.method === 'GET' ? undefined : msg.data })
    .then(async (r) => sendResponse({ status: r.status, responseText: await r.text() }))
    .catch((e) => sendResponse({ status: 0, error: String(e) }));
  return true; // Antwort kommt asynchron
});
