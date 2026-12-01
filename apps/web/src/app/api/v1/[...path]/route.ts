/**
 * Relais vers l'API : le navigateur appelle /api/v1/* sur le même hôte que la page,
 * ce serveur Next.js transmet à l'API. Pas de CORS, cookie de session « first-party ».
 *
 * On passe par une route plutôt qu'un rewrite pour transmettre X-Forwarded-For
 * (que Next.js renseigne avec l'IP du client) : sans lui, l'API verrait toutes les
 * requêtes venir de 127.0.0.1 et la limitation de débit du login serait commune à tous.
 */
const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

export const dynamic = "force-dynamic";

// En-têtes propres à chaque connexion HTTP, à ne pas recopier d'un saut à l'autre.
const HOP_BY_HOP = ["host", "connection", "keep-alive", "transfer-encoding", "upgrade", "content-length"];

async function proxy(request: Request, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  const { search } = new URL(request.url);
  const target = `${API_INTERNAL_URL}/api/v1/${path.map(encodeURIComponent).join("/")}${search}`;

  const headers = new Headers(request.headers);
  for (const name of HOP_BY_HOP) headers.delete(name);
  const hasBody = request.method !== "GET" && request.method !== "HEAD";

  let response: Response;
  try {
    response = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    return Response.json({ error: "API injoignable" }, { status: 502 });
  }

  const responseHeaders = new Headers(response.headers);
  // fetch a déjà décompressé le corps : ces en-têtes ne correspondent plus.
  for (const name of [...HOP_BY_HOP, "content-encoding"]) responseHeaders.delete(name);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: responseHeaders });
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
