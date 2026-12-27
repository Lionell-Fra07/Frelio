const reply = (status: number) =>
  Response.json({ deleted: status === 200 }, { status, headers: { 'Cache-Control': 'no-store' } });
export function recentPassword(token: string, owner: string, now: number) {
  const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const claims = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '=')));
  return (
    claims.sub === owner &&
    claims.role === 'authenticated' &&
    Array.isArray(claims.amr) &&
    claims.amr.some(
      (a: { method: string; timestamp: number }) =>
        a.method === 'password' &&
        Number.isInteger(a.timestamp) &&
        a.timestamp <= now + 5 &&
        now - a.timestamp <= 120,
    )
  );
}

const allowedHeaders = [
  'authorization', 'apikey', 'content-type', 'x-client-info', 'x-account-id', 'x-confirm-deletion',
];

function approved(origin: string, configured?: string) {
  if (!configured || origin !== configured) return false;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === 'https:' && parsed.origin === origin && !origin.includes('*');
  } catch {
    return false;
  }
}

export function deletionHandler(env: (name: string) => string | undefined, transport = fetch) {
  const remove = authenticatedDeletion(env, transport);
  return async (req: Request) => {
    const origin = req.headers.get('origin');
    // Native clients have no browser Origin. Every deletion still checks the same bearer.
    if (origin === null) return remove(req);
    if (!approved(origin, env('FRELIO_WEB_ORIGIN'))) return reply(403);
    if (req.method === 'OPTIONS') {
      const names = req.headers.get('access-control-request-headers')?.toLowerCase().split(',') ?? [];
      if (req.headers.get('access-control-request-method') !== 'POST' ||
          names.some(name => !allowedHeaders.includes(name.trim()))) return reply(403);
      return new Response(null, { status: 204, headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': allowedHeaders.join(', '),
        'Cache-Control': 'no-store',
        Vary: 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers',
      } });
    }
    const response = await remove(req);
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Vary', 'Origin');
    return response;
  };
}

function authenticatedDeletion(env: (name: string) => string | undefined, transport: typeof fetch) {
  return async (req: Request) => {
    if (req.method !== 'POST') return reply(405);
    const url = env('SUPABASE_URL'),
      key = env('SUPABASE_ANON_KEY'),
      admin = env('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key || !admin) return reply(503);
    const bearer = req.headers.get('authorization') ?? '';
    if (!/^Bearer [^ ]+$/.test(bearer)) return reply(401);
    if (req.headers.get('x-confirm-deletion') !== 'DELETE') return reply(400);
    const expected = req.headers.get('x-account-id');
    if (!expected || !/^([\da-f]{8})-([\da-f]{4}-){3}[\da-f]{12}$/i.test(expected)) return reply(400);
    try {
      // Authentication must succeed with this exact token before reading signed claims.
      const lookup = await transport(url + '/auth/v1/user', {
        headers: { apikey: key, Authorization: bearer },
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      });
      if (!lookup.ok) return reply(lookup.status >= 500 ? 503 : 401);
      const user = await lookup.json();
      if (
        user.id !== expected ||
        user.is_anonymous ||
        !recentPassword(bearer.slice(7), user.id, Date.now() / 1000)
      )
        return reply(403);
      const result = await transport(url + '/auth/v1/admin/users/' + user.id, {
        method: 'DELETE',
        headers: { apikey: admin, Authorization: 'Bearer ' + admin },
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
      });
      return reply(result.ok ? 200 : 503);
    } catch {
      return reply(503);
    }
  };
}
