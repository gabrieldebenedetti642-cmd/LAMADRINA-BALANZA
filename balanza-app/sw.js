const CACHE = "madrina-balanza-v4";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-180.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL)).catch(()=>{})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// La pantalla principal (el HTML) se pide primero por red, para que las
// actualizaciones se vean apenas haya señal. Si no hay señal, usa la
// última copia guardada. El resto (tipografías, la librería de Excel,
// íconos) sigue siendo cache-first, para que no haga falta señal cada vez.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  // La sincronización con la planilla de Google nunca se guarda en memoria.
  const host = new URL(event.request.url).hostname;
  if (host === "script.google.com" || host.endsWith(".googleusercontent.com")) return;

  const isAppShell =
    event.request.mode === "navigate" ||
    (event.request.headers.get("accept") || "").includes("text/html");

  if (isAppShell) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
    })
  );
});
