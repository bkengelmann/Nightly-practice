// Offline copy for Nightly Rotation, so it opens with no signal. Bump CACHE when you push an update.
const CACHE = "nightly-rotation-2026-12-29a";
const FILES = ["./", "index.html", "apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Network first so updates show up; the saved copy covers no signal or a weak one.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(quick(fetch(e.request), e.request, CACHE).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || caches.match("index.html"))));
});
// Weak signal: if the network has not answered in 2.5 s, open the saved copy now
// and let the network finish in the background so the next launch has the update.
const QUICK_MS = 2500;
let slowAt = 0; // when the network last fell behind; files right after it come from the saved copy too
function quick(p, req, name) {
  if (new URL(req.url).origin !== self.location.origin) return p;
  const saved = () => caches.match(req, { ignoreSearch: true })
    .then(m => m || (req.mode === 'navigate' ? caches.match('index.html') : null));
  return new Promise((ok, no) => {
    let done = false;
    const use = m => { if (m && !done) { done = true; slowAt = Date.now(); ok(m); } };
    const t = setTimeout(() => saved().then(use), Date.now() - slowAt < 15000 ? 0 : QUICK_MS);
    p.then(r => { clearTimeout(t); if (!done) { done = true; ok(r); } else if (r && r.ok) caches.open(name).then(c => c.put(req, r)); },
      err => { clearTimeout(t); if (!done) { done = true; no(err); } });
  });
}
