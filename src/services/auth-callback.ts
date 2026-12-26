export function authParams(url: string): Record<string, string> {
  const invalid = { error: 'Invalid token' };
  if (url.length > 32768 || url.split('#').length > 2 || /%(?![a-f0-9]{2})/i.test(url)) return invalid;
  const [beforeHash, hash = ''] = url.split('#');
  const result: Record<string, string> = Object.create(null);
  for (const part of [beforeHash.split('?').slice(1).join('?'), hash]) {
    for (const [key,value] of new URLSearchParams(part)) {
      if (!callbackKeys.has(key)) continue;
      if (key in result) return invalid;
      result[key] = value;
    }
  }
  const groups = [result.code, result.token_hash, result.access_token || result.refresh_token];
  if (groups.filter(Boolean).length > 1) return invalid;
  return result;
}

// Never pass the URL, params or the deduplication key to Metro.
export function traceAuthFields(source: 'runtime' | 'route' | 'linking', url: string) {
  if (!__DEV__) return;
  const p = authParams(url);
  console.info('[Frelio auth] fields', source, 'fragment', url.includes('#'),
    'code', !!p.code, 'access', !!p.access_token, 'refresh', !!p.refresh_token,
    'hash', !!p.token_hash, 'type', !!p.type, 'error', !!(p.error || p.error_code || p.error_description));
}

const callbackKeys = new Set([
  'code', 'type', 'access_token', 'refresh_token', 'token_hash',
  'error', 'error_code', 'error_description', 'error_uri', 'expires_in', 'expires_at', 'token_type',
]);

export function routeCallbackUrl(base: string, params: Record<string, string | string[]>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (!callbackKeys.has(key)) continue;
    for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
  }
  const hash = params['#'];
  const fragment = Array.isArray(hash) ? hash[0] : hash;
  return base + (query.toString() ? '?' + query : '') + (fragment ? '#' + fragment : '');
}

// A single tap can surface as both a native fragment and Router query params.
// Compare the credential, not the serialized URL or its changing metadata.
export function nextAuthCallback(urls: (string | null)[], previousKey: string | null, hasSession: boolean) {
  let recoveryUrl: string | null = null;
  for (const url of urls) {
    if (!url) continue;
    const p = authParams(url);
    let kind: 'error' | 'code' | 'session' | 'otp';
    let credential: string;
    if (p.error || p.error_code || p.error_description) {
      kind = 'error';
      credential = p.error_code || p.error || p.error_description;
    } else if (p.code) {
      kind = 'code';
      credential = p.code;
    } else if (p.access_token && p.refresh_token) {
      kind = 'session';
      credential = p.access_token;
    } else if (p.token_hash && p.type) {
      kind = 'otp';
      credential = p.token_hash;
    } else {
      if (hasSession && p.type === 'recovery') recoveryUrl = url;
      continue;
    }
    const key = kind + ':' + credential;
    return key === previousKey ? null : { url, key, kind };
  }
  return recoveryUrl && !previousKey ? { url: recoveryUrl, key: 'recovery', kind: 'recovery' as const } : null;
}
