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

export function deletionHandler(env: (name: string) => string | undefined, transport = fetch) {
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
