import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import https from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';

const dir = await mkdtemp(join(tmpdir(), 'daily-bible-'));
after(() => rm(dir, { recursive: true }));
for (const k of ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'VERCEL']) delete process.env[k];
Object.assign(process.env, { DAILY_BIBLE_STORE_FILE: join(dir, 'store.json'), CRON_SECRET: 'job' });

// Stands in for the push services.
let sent = [];
const gone = new Set();
https.request = (options, done) => {
  const call = new EventEmitter();
  const to = `https://${options.hostname}${options.path}`;
  Object.assign(call, { write() {}, setTimeout() {}, destroy() {}, end() {
    sent.push({ to, headers: options.headers });
    const res = Object.assign(new EventEmitter(), { statusCode: gone.has(to) ? 410 : 201, headers: {} });
    done(res);
    setImmediate(() => { res.emit('data', ''); res.emit('end'); });
  } });
  return call;
};

const A = await import('~/server/daily-bible/accounts.js');
const { messageFor, remind } = await import('~/server/daily-bible/reminders.js');
const { all, set } = await import('~/server/daily-bible/store.js');
const routes = { reminders: (await import('../../src/pages/api/daily-bible/reminders.js')).default, remind: (await import('../../src/pages/api/daily-bible/remind.js')).default };

async function call(name, method, body, headers = {}) {
  const out = {};
  const res = { setHeader() {}, status: (c) => ((out.code = c), res), json: (v) => (out.body = v) };
  await routes[name]({ method, body, headers }, res);
  return out;
}
async function join_(username) {
  let cookie;
  await A.signUp({ headers: {} }, { setHeader: (_k, v) => { cookie = v.split(';')[0]; } }, { username, password: 'long enough' });
  return { cookie };
}
function phone(name) {
  const ecdh = createECDH('prime256v1');
  return { endpoint: `https://web.push.apple.com/${name}`, keys: { p256dh: ecdh.generateKeys('base64url'), auth: randomBytes(16).toString('base64url') } };
}
const reached = async (when) => { sent = []; await remind(new Date(when)); return sent.map((s) => s.to.split('/').pop()).sort(); };

const [ann, ben] = [await join_('Ann'), await join_('Ben')];

test('a device needs an account and a real push service', async () => {
  assert.equal((await call('reminders', 'POST', { device: phone('x') })).code, 401);
  for (const endpoint of ['http://web.push.apple.com/x', 'https://169.254.169.254/x', 'https://evil.com/push.apple.com', 'https://evilpush.apple.com.evil.com/', 'https://web.push.apple.com:8443/x', '']) {
    assert.equal((await call('reminders', 'POST', { device: { ...phone('x'), endpoint } }, ann)).code, 400, endpoint);
  }
  assert.equal((await call('reminders', 'POST', { device: { endpoint: phone('x').endpoint } }, ann)).code, 400);
  const { key } = (await call('reminders', 'GET', undefined, ann)).body;
  assert.match(key, /^[\w-]{87}$/);
  assert.equal((await call('reminders', 'GET', undefined, ben)).body.key, key);
  assert.deepEqual(await all('push'), {});
});

test('a device that cannot be reached is not turned on', async () => {
  gone.add('https://web.push.apple.com/broken');
  assert.equal((await call('reminders', 'POST', { device: phone('broken'), hello: true }, ann)).code, 502);
  assert.deepEqual(await all('push'), {});
});

test('one reminder after 3 PM Central, on every device, only for the unfinished', async () => {
  for (const [who, name] of [[ann, 'ann-phone'], [ann, 'ann-laptop'], [ben, 'ben-phone']]) assert.equal((await call('reminders', 'POST', { device: phone(name), hello: true }, who)).code, 200);
  await set('marks:ben', '2026-12-28', { done: [0, 1, 2, 3] });
  assert.deepEqual(await reached('2026-12-28T20:30:00Z'), [], 'winter: 2:30 PM');
  assert.deepEqual(await reached('2026-12-28T21:30:00Z'), ['ann-laptop', 'ann-phone']);
  assert.deepEqual(await reached('2026-12-28T21:40:00Z'), [], 'only once');
  assert.deepEqual(await reached('2027-07-01T20:05:00Z'), ['ann-laptop', 'ann-phone', 'ben-phone'], 'summer: 3:05 PM');
  assert.deepEqual(await reached('2027-07-01T21:05:00Z'), []);
});

test('a reader named like a built-in property does not stop the job', async () => {
  const odd = await join_('constructor');
  assert.equal((await call('reminders', 'POST', { device: phone('odd') }, odd)).code, 200);
  assert.deepEqual(await reached('2027-01-03T21:00:00Z'), ['ann-laptop', 'ann-phone', 'ben-phone', 'odd']);
  await A.removeUser('constructor');
});

test('signing out, turning off, and a device that is gone all stop reminders', async () => {
  gone.add('https://web.push.apple.com/ann-laptop');
  await reached('2027-01-04T21:00:00Z');
  assert.deepEqual(await reached('2027-01-05T21:00:00Z'), ['ann-phone', 'ben-phone']);
  await call('reminders', 'DELETE', { device: { endpoint: 'https://web.push.apple.com/ben-phone' } }, ann);
  assert.deepEqual(await reached('2027-01-06T21:00:00Z'), ['ann-phone', 'ben-phone'], 'nobody can turn off another reader');
  await call('reminders', 'DELETE', { device: { endpoint: 'https://web.push.apple.com/ann-phone' } }, ann);
  await A.signOut({ headers: ben }, { setHeader() {} });
  assert.deepEqual(await reached('2027-01-07T21:00:00Z'), []);
  assert.deepEqual(await all('push'), {});
});

test('a device belongs to whoever turned it on last, and each reader has at most ten', async () => {
  const cat = await join_('Cat');
  const shared = phone('shared');
  await call('reminders', 'POST', { device: shared }, ann);
  await call('reminders', 'POST', { device: shared }, cat);
  assert.deepEqual(Object.values(await all('push')).map((d) => d.user), ['cat']);
  for (let i = 0; i < 12; i++) await call('reminders', 'POST', { device: phone(`cat-${i}`) }, cat);
  assert.equal(Object.keys(await all('push')).length, 10);
});

test('the message says what is left', () => {
  const day = ['Zephaniah 1:1–3:20', 'Psalm 146:1–10', 'Proverbs 31:1–7', 'Revelation 15:1–8'];
  assert.deepEqual(messageFor(day, []), { title: 'Today’s readings are waiting', body: day.join(' · ') });
  assert.deepEqual(messageFor(day, [0, 1, 2]), { title: 'One reading to go today', body: day[3] });
  assert.equal(messageFor(day, [0, 1, 2, 3]), null);
});

test('the job needs its secret', async () => {
  assert.equal((await call('remind', 'GET')).code, 401);
  assert.equal((await call('remind', 'GET', undefined, { authorization: 'Bearer job' })).code, 200);
});
