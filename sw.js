// Omni Part Maker service worker: offline app shell, network-first for the page so updates arrive.
const VERSION = "opm-20261221231201";
const SHELL = ["./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png",
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js", "https://cdn.jsdelivr.net/npm/earcut@2.2.4/dist/earcut.min.js",
  "https://cdn.jsdelivr.net/npm/manifold-3d@3.5.5/manifold.js", "https://cdn.jsdelivr.net/npm/manifold-3d@3.5.5/manifold.wasm"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('opm-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", event => {
  const req=event.request;
  if (req.method!=="GET") return;
  const url=new URL(req.url);
  const page=url.origin===location.origin && (url.pathname===new URL("./",self.location).pathname || url.pathname===new URL("./index.html",self.location).pathname);
  const asset=url.origin===location.origin || ["cdnjs.cloudflare.com","cdn.jsdelivr.net","fonts.googleapis.com","fonts.gstatic.com"].includes(url.hostname);
  if (!page && !asset) return;
  event.respondWith((async()=>{
    const cache=await caches.open(VERSION);
    const key=page?"./index.html":req;
    if (!page) {
      const hit=await cache.match(key);
      if (hit) return hit;
    }
    try {
      const response=await fetch(req);
      if (page && !response.ok) return (await cache.match(key)) || response;
      if (response.ok || (!page && response.type==="opaque")) {
        const copy=response.clone();
        event.waitUntil(cache.put(key,copy).catch(()=>{}));
      }
      return response;
    } catch(e) {
      const hit=await cache.match(key);
      if (hit) return hit;
      throw e;
    }
  })());
});
