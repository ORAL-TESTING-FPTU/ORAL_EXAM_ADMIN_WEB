const API_BASE = process.env.ORAL_EXAM_API_URL ?? 'https://oral-api.oraltest.site';
const DROP_REQUEST_HEADERS = ['connection', 'content-length', 'host', 'origin'];
const DROP_RESPONSE_HEADERS = ['connection', 'content-encoding', 'content-length', 'transfer-encoding'];

async function proxy(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const incomingUrl = new URL(request.url);
  const destination = new URL(`/api/v1/${path.map(encodeURIComponent).join('/')}${incomingUrl.search}`, API_BASE);
  const headers = new Headers(request.headers);
  for (const name of DROP_REQUEST_HEADERS) headers.delete(name);

  const upstream = await fetch(destination, {
    method: request.method,
    headers,
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
    cache: 'no-store',
    redirect: 'manual',
  });
  const responseHeaders = new Headers(upstream.headers);
  for (const name of DROP_RESPONSE_HEADERS) responseHeaders.delete(name);
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
