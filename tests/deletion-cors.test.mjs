import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deletionHandler } from '../supabase/functions/delete-account/handler.ts';

const origin = 'https://beta.example.test';
const owner = '00000000-0000-4000-8000-000000000001';
const headers = {
  'x-account-id': owner, 'x-confirm-deletion': 'DELETE',
  authorization: 'Bearer a.' + Buffer.from(JSON.stringify({
    sub: owner, role: 'authenticated', amr: [{ method: 'password', timestamp: Math.floor(Date.now()/1000) }],
  })).toString('base64url') + '.b',
};
const preflight = {
  origin, 'access-control-request-method': 'POST',
  'access-control-request-headers': 'authorization, Apikey, content-type, x-client-info, x-account-id, x-confirm-deletion',
};
function setup(allowed = origin) {
  const calls = [];
  const handler = deletionHandler(k => k === 'FRELIO_WEB_ORIGIN' ? allowed : 'fixture',
    async (url, init) => {
      calls.push([url,init.method]);
      return Response.json({ id: owner });
    });
  return { calls, send: (method, h) => handler(new Request('https://example.test/', {method, headers:h})) };
}
test('preflight permits only the configured HTTPS origin, POST and known headers', async () => {
  const {send,calls} = setup();
  const r = await send('OPTIONS', preflight);
  assert.equal(r.status,204);
  assert.equal(r.headers.get('access-control-allow-origin'),origin);
  assert.equal(r.headers.get('access-control-allow-methods'),'POST');
  assert.equal(r.headers.get('access-control-allow-credentials'),null);
  assert.match(r.headers.get('vary'),/Origin/);
  for (const name of preflight['access-control-request-headers'].toLowerCase().split(', ')) {
    assert.ok(r.headers.get('access-control-allow-headers').split(', ').includes(name));
  }
  for (const extra of [{'access-control-request-method':'GET'},{'access-control-request-headers':'X-Other'}]) {
    assert.equal((await send('OPTIONS',{...preflight,...extra})).status,403);
  }
  for (const other of ['null',origin+'.evil.test', 'http://beta.example.test', origin+'/', 'https://*.example.test']) {
    for (const h of [setup(),setup(''),...(other.endsWith('.evil.test') ? [] : [setup(other)])]) {
      const result = await h.send('POST',{...headers,origin:other});
      assert.equal(result.status,403);
      assert.equal(result.headers.get('access-control-allow-origin'),null);
      assert.deepEqual(h.calls,[]);
    }
  }
  assert.deepEqual(calls,[]);
});
test('browser and native deletion retain identical proof and ownership requirements',async()=>{
  for(const base of [{origin},{}]){
    const {send,calls}=setup();
    for(const [extra,status] of [[{authorization:''},401],[{'x-confirm-deletion':'no'},400],
      [{'x-account-id':owner.replace(/1$/,'2')},403],[{},200]]){
      const r=await send('POST',{...headers,...base,...extra});
      assert.equal(r.status,status);
      assert.equal(r.headers.get('access-control-allow-origin'),base.origin??null);
      assert.equal(r.headers.get('cache-control'),'no-store');
    }
    assert.deepEqual(calls.filter(c=>c[1]==='DELETE'),[['fixture/auth/v1/admin/users/'+owner,'DELETE']]);
  }
});
