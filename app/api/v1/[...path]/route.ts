const API_BASE = process.env.ORAL_EXAM_API_URL;
if (!API_BASE) throw new Error('ORAL_EXAM_API_URL must be configured for the admin API proxy');
// Keep `origin` so the backend's CSRF/origin allowlist sees the real caller.
const DROP_REQUEST_HEADERS = ['connection', 'content-length', 'host'];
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
