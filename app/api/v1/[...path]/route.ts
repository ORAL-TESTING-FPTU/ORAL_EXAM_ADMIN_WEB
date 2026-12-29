// Keep `origin` so the backend's CSRF/origin allowlist sees the real caller.
const DROP_REQUEST_HEADERS = ['connection', 'content-length', 'host'];
const DROP_RESPONSE_HEADERS = ['connection', 'content-encoding', 'content-length', 'transfer-encoding'];

async function proxy(request: Request, context: { params: Promise<{ path: string[] }> }) {
  // Checked per request, not at module load: Next evaluates route modules during
  // `next build`, and a missing env must fail the request, not the build.
  const apiBase = process.env.ORAL_EXAM_API_URL;
  if (!apiBase) {
    return Response.json({ error: 'ORAL_EXAM_API_URL must be configured for the admin API proxy' }, { status: 500 });
  }
  const { path } = await context.params;
  const incomingUrl = new URL(request.url);
  const destination = new URL(`/api/v1/${path.map(encodeURIComponent).join('/')}${incomingUrl.search}`, apiBase);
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
  // Preserve separate cookies when a sign-in clears its transaction and sets a session.
  responseHeaders.delete('set-cookie');
  for (const cookie of upstream.headers.getSetCookie()) responseHeaders.append('set-cookie', cookie);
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
