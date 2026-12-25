// Accounts against an in-memory stand-in for Upstash, which is also where tries are limited.
import assert from 'node:assert/strict'; import test from 'node:test';
const h = {}, n = {}, ttl = {};
globalThis.fetch = async (_u, { body }) => { const [c, k, f, v] = JSON.parse(body); let r = null;
  if (c === 'HGET') r = h[k]?.[f] ?? null; else if (c === 'HSET') { (h[k] ??= {})[f] = v; r = 1; } else if (c === 'HGETALL') r = Object.entries(h[k] || {}).flat();
  else if (c === 'HSETNX') { r = h[k]?.[f] ? 0 : 1; if (r) (h[k] ??= {})[f] = v; }
  else if (c === 'HDEL') { delete h[k]?.[f]; r = 1; } else if (c === 'DEL') { delete h[k]; r = 1; } else if (c === 'INCR') r = n[k] = (n[k] || 0) + 1; else if (c === 'EXPIRE') { ttl[k] = f; r = 1; } else throw new Error('unknown ' + c);
  return Response.json({ result: r }); };
Object.assign(process.env, { KV_REST_API_URL: 'http://x', KV_REST_API_TOKEN: 't', DAILY_BIBLE_SETUP_CODE: 'c' });
const A = await import('~/server/daily-bible/accounts.js');
const res = { setHeader(k, v) { this.c = v; } }; const req = (ip, cookie) => ({ headers: { 'x-forwarded-for': ip, cookie } });
test('accounts work on Upstash, and wrong passwords are limited', async () => {
  await A.setUp(req('1'), res, { code: 'c', username: 'Cam', password: 'long enough' });
  assert.equal((await A.userOf(req('1', res.c.split(';')[0]))).name, 'Cam');
  const id = await A.addUser('Ann'); const { link } = await A.makeLink(id); await A.signInByLink(req('2'), res, { link }); await A.removeUser(id);
  assert.equal(await A.userOf(req('2', res.c.split(';')[0])), null);
  const codes = []; for (let i = 0; i < 12; i++) codes.push(await A.signIn(req('9'), res, { username: 'cam', password: 'no' }).catch((e) => e.status));
  assert.deepEqual(codes, [...Array(10).fill(401), 429, 429]);
  await A.signIn(req('8'), res, { username: 'cam', password: 'long enough' });
  const joins = []; for (let i = 0; i < 12; i++) joins.push(await A.signUp(req('7'), res, { username: i ? `Reader ${i}` : 'CAM', password: 'long enough' }).then(() => 200, (e) => e.status));
  assert.deepEqual(joins, [409, ...Array(9).fill(200), 429, 429]);
  assert.ok(Object.values(ttl).every((t) => t === 900));
});
