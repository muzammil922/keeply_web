const SHARE_CACHE = "keeply-share-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.pathname === "/share-target") {
    event.respondWith(handleShare(event.request));
  }
});

async function handleShare(request) {
  const form = await request.formData();
  const cache = await caches.open(SHARE_CACHE);
  const files = form.getAll("media").filter((item) => item instanceof File);
  const meta = {
    title: String(form.get("title") || ""),
    text: String(form.get("text") || ""),
    url: String(form.get("url") || ""),
    fileCount: files.length,
  };
  await cache.put("/share-meta", new Response(JSON.stringify(meta), { headers: { "Content-Type": "application/json" } }));
  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    await cache.put(
      `/share-file-${i}`,
      new Response(file, {
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "X-Keeply-Filename": encodeURIComponent(file.name || `shared-${i}`),
        },
      }),
    );
  }
  return Response.redirect("/share?incoming=1", 303);
}
