var CACHE = "outreach-v1.15";
var FILES = ["./", "index.html", "edit.html", "style.css", "texts.js", "msgs.js", "data.enc.js", "sync.js", "app.js", "editor.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }));
  self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});

// network first, fall back to cache (so updates show up, and it still opens offline)
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var u = new URL(e.request.url);
  if (u.origin !== self.location.origin || u.pathname.indexOf("overrides.json") > -1) return; // never cache GitHub API / live texts
  // the leads file is large: serve the saved copy at once and refresh it in the background
  if (u.pathname.endsWith("/data.enc.js")) {
    var saved = caches.match(e.request, { ignoreSearch: true });
    var fresh = fetch(e.request, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) return r;
      var copy = r.clone();
      return caches.open(CACHE).then(function (c) { return c.put(e.request, copy); }).then(function () { return r; });
    });
    e.waitUntil(fresh.catch(function () {}));
    e.respondWith(saved.then(function (hit) { return hit || fresh; }));
    return;
  }
  e.respondWith(
    fetch(e.request).then(function (r) {
      var copy = r.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return r;
    }).catch(function () { return caches.match(e.request); })
  );
});
