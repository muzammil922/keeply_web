const SOURCE = "https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist";
const ALLOWED = /^(resources\.json|[a-f0-9]{64})$/;

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  if (!ALLOWED.test(file)) return new Response("Not found", { status: 404 });

  const upstream = await fetch(`${SOURCE}/${file}`, { cache: "force-cache" });
  if (!upstream.ok || !upstream.body) {
    return new Response("Background remover files are unavailable.", { status: 502 });
  }

  const headers = new Headers();
  headers.set("Content-Type", upstream.headers.get("Content-Type") || (file.endsWith(".json") ? "application/json" : "application/octet-stream"));
  headers.set("Cache-Control", "public, max-age=86400, immutable");
  const length = upstream.headers.get("Content-Length");
  if (length) headers.set("Content-Length", length);

  return new Response(upstream.body, { status: 200, headers });
}
