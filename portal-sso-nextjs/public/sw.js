const CACHE_NAME = "portal-perumdam-shell-v1";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Network-only untuk API, auth, dan navigasi agar SSO & data HRD selalu real-time
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/api/")) return;

  // Untuk navigasi halaman ketika offline, tampilkan pesan ringkas tanpa merusak sesi online
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response(
            '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline - Portal Perumdam Kota Magelang</title><style>body{font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}.card{max-width:360px;padding:24px;border-radius:16px;background:#1e293b;border:1px solid #334155}button{margin-top:16px;padding:10px 18px;border:0;border-radius:10px;background:#0891b2;color:#fff;font-weight:600;cursor:pointer}</style></head><body><div class="card"><h2>Koneksi Terputus</h2><p>Pastikan perangkat terhubung ke internet untuk mengakses Portal Perumdam Kota Magelang.</p><button onclick="location.reload()">Coba Lagi</button></div></body></html>',
            { headers: { "Content-Type": "text/html; charset=utf-8" } }
          )
      )
    );
  }
});
