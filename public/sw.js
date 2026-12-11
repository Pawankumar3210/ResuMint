// ResuMint service worker.
//
// Hand-written rather than built with next-pwa -- that package had known
// reliability issues under Turbopack/Next 16. The app shell and the exact
// assets it references are precached on install, then same-origin static
// requests are kept up to date with stale-while-revalidate. This is what
// lets the builder itself work offline, not just the empty page shell.

const CACHE_NAME = "resumint-v6";
const APP_SHELL = "/";
const BUILD_ASSET_MANIFEST = "/sw-assets.json";

const STATIC_ASSETS = [
  "/manifest.json",
  "/favicon.png",
  "/favicon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-192.png",
  "/icon-maskable-512.png",
  "/logo-mark.png",
  "/logo-mark-dark.png",
  "/team-udbhav-badge.png",
  "/pdf.worker.min.mjs",
  "/fonts/CMUSerif-Regular.woff2",
  "/fonts/CMUSerif-Bold.woff2",
  "/fonts/CMUSerif-Italic.woff2",
  "/fonts/CMUSerif-BoldItalic.woff2",
  "/fonts/CMUSerif-Regular.ttf",
  "/fonts/CMUSerif-Bold.ttf",
  "/fonts/CMUSerif-Italic.ttf",
  "/fonts/CMUSerif-BoldItalic.ttf",
  "/fonts/EBGaramond-Regular.woff",
  "/fonts/EBGaramond-Medium.woff",
  "/fonts/EBGaramond-SemiBold.woff",
  "/fonts/EBGaramond-Bold.woff",
  "/fonts/EBGaramond-Italic.woff",
  "/fonts/EBGaramond-BoldItalic.woff",
];

function addAssetUrl(urls, rawValue, baseUrl = self.location.origin) {
  try {
    const base = new URL(baseUrl, self.location.origin);
    const url = new URL(rawValue.replace(/&amp;/g, "&"), base);
    if (url.origin === self.location.origin && url.pathname !== "/sw.js") {
      urls.add(`${url.pathname}${url.search}`);
    }
  } catch {
    // Ignore malformed URLs in the document.
  }
}

function extractAssetUrls(html) {
  const urls = new Set();
  const patterns = [
    /<script\b[^>]*\bsrc=["']([^"']+)["']/gi,
    /<link\b[^>]*\bhref=["']([^"']+)["']/gi,
    /<img\b[^>]*\bsrc=["']([^"']+)["']/gi,
  ];
  const srcsetPatterns = [/\bsrcset=["']([^"']+)["']/gi, /\bimagesrcset=["']([^"']+)["']/gi];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(html)) !== null) addAssetUrl(urls, match[1]);
  }

  for (const pattern of srcsetPatterns) {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      for (const candidate of match[1].split(",")) {
        const raw = candidate.trim().split(/\s+/)[0];
        if (raw) addAssetUrl(urls, raw);
      }
    }
  }

  return urls;
}

function extractCssAssetUrls(css, cssUrl) {
  const urls = new Set();
  const pattern = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
  let match;
  while ((match = pattern.exec(css)) !== null) {
    const raw = match[2].trim();
    if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) continue;
    addAssetUrl(urls, raw, cssUrl);
  }
  return urls;
}

async function cacheUrl(cache, url) {
  try {
    const response = await fetch(url, { cache: "reload" });
    if (response.ok) await cache.put(url, response);
  } catch {
    // A missing optional asset should never block the rest of the install.
  }
}

async function fetchBuildAssets() {
  try {
    const response = await fetch(BUILD_ASSET_MANIFEST, { cache: "no-store" });
    if (!response.ok) return [];
    const assets = await response.json();
    return Array.isArray(assets) ? assets.filter((asset) => typeof asset === "string") : [];
  } catch {
    return [];
  }
}

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  const urls = new Set([APP_SHELL, ...STATIC_ASSETS, BUILD_ASSET_MANIFEST]);

  for (const asset of await fetchBuildAssets()) {
    try {
      const url = new URL(asset, self.location.origin);
      if (url.origin === self.location.origin) urls.add(`${url.pathname}${url.search}`);
    } catch {
      // Ignore malformed entries in the generated manifest.
    }
  }

  try {
    const shell = await fetch(APP_SHELL, { cache: "reload" });
    if (shell.ok) {
      await cache.put(APP_SHELL, shell.clone());
      const html = await shell.text();
      for (const url of extractAssetUrls(html)) urls.add(url);
    }
  } catch {
    // Offline installs are not expected; still cache the known static files.
  }

  const cssUrls = [...urls].filter((url) => {
    try {
      return new URL(url, self.location.origin).pathname.endsWith(".css");
    } catch {
      return false;
    }
  });

  await Promise.allSettled([...urls].map((url) => cacheUrl(cache, url)));

  await Promise.allSettled(
    cssUrls.map(async (cssUrl) => {
      try {
        const cached = await cache.match(cssUrl);
        if (!cached) return;
        const extraUrls = extractCssAssetUrls(await cached.text(), cssUrl);
        await Promise.allSettled([...extraUrls].map((url) => cacheUrl(cache, url)));
      } catch {
        // CSS parsing is an enhancement; never block the app shell on it.
      }
    })
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request, fallbackToShell = false) {
  const cache = await caches.open(CACHE_NAME);

  try {
    const response = await fetch(request);
    if (response.ok) {
      const copy = response.clone();
      cache.put(request, copy).catch(() => {});
      if (fallbackToShell) cache.put(APP_SHELL, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    const cached = (await cache.match(request)) || (fallbackToShell ? await cache.match(APP_SHELL) : undefined);
    if (cached) return cached;
    return offlineResponse();
  }
}

function offlineResponse(message = "You're offline and this file isn't cached yet.") {
  return new Response(message, {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

function staleWhileRevalidate(event, request, fallback) {
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone()).catch(() => {});
          return response;
        })
        .catch(() => undefined);

      if (cached) {
        event.waitUntil(network);
        return cached;
      }

      const response = await network;
      if (response) return response;
      if (fallback) {
        const fallbackResponse = await fallback(cache);
        if (fallbackResponse) return fallbackResponse;
      }
      return offlineResponse();
    })()
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js" || url.searchParams.has("_rsc") || request.headers.get("RSC") === "1") return;
  if (request.headers.has("Range")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, true));
    return;
  }

  if (url.pathname === "/_next/image") {
    staleWhileRevalidate(event, request, async (cache) => {
      const source = url.searchParams.get("url");
      if (!source) return undefined;
      try {
        const sourceUrl = new URL(source, url.origin);
        if (sourceUrl.origin !== url.origin) return undefined;
        return (await cache.match(sourceUrl.pathname)) || undefined;
      } catch {
        return undefined;
      }
    });
    return;
  }

  // PDF.js requires its worker to match the library version. The app requests
  // it with the library version in the URL, so a cached copy is safe: a new
  // pdfjs version produces a new URL automatically. Cache-first avoids
  // re-downloading this 1.3 MB worker every time the A4 preview opens.
  if (url.pathname === "/pdf.worker.min.mjs") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok) cache.put(request, response.clone()).catch(() => {});
          return response;
        } catch {
          const fallback = await cache.match(url.pathname);
          if (fallback) return fallback;
          return offlineResponse("The PDF worker isn't cached yet.");
        }
      })()
    );
    return;
  }

  staleWhileRevalidate(event, request);
});
