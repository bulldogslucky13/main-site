import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';

const dir = await mkdtemp(join(tmpdir(), 'daily-bible-'));
after(() => rm(dir, { recursive: true }));
for (const k of ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'VERCEL']) delete process.env[k];
Object.assign(process.env, { DAILY_BIBLE_STORE_FILE: join(dir, 'store.json'), CRON_SECRET: 'job', DAILY_BIBLE_SETUP_CODE: 'the code' });

const item = (when, word) => `<item><pubDate>${when} 00:00:00 -0800</pubDate><description><![CDATA[<p>Notes:</p><p><strong>Micah 1:1 a.</strong> ${word}</p>]]></description></item>`;
let feed = '';
let down = false;
globalThis.fetch = async () => { if (down) throw new Error('down'); return new Response(feed); };

const routes = {};
for (const name of ['account', 'readers', 'merge', 'day', 'year', 'feed', 'backup', 'collect']) routes[name] = (await import(`../../src/pages/api/daily-bible/${name}.js`)).default;

async function call(name, { method = 'GET', query = {}, body, authorization, cookie } = {}) {
  const out = { code: 200, headers: {} };
  const res = { setHeader: (k, v) => (out.headers[k] = v), status: (c) => ((out.code = c), res), json: (v) => (out.body = v) };
  await routes[name]({ method, query, body, headers: { authorization, cookie } }, res);
  return out;
}

const enter = async (body) => { const out = await call('account', { method: 'POST', body }); return { ...out, cookie: out.headers['Set-Cookie']?.split(';')[0] }; };
const stored = async () => JSON.parse(await readFile(process.env.DAILY_BIBLE_STORE_FILE, 'utf8'));
const code = async (name, options) => (await call(name, options)).code;
const query = { date: '2027-01-04' };
let me;

test('the first admin needs the setup code, and takes over earlier progress', async () => {
  const { set } = await import('~/server/daily-bible/store.js');
  await set('marks', '2026-12-23', { done: [1, 2] });
  assert.equal((await call('account')).body.needsAdmin, true);
  const setup = { way: 'setup', username: 'Cam', password: 'long enough' };
  assert.equal((await enter({ ...setup, code: 'wrong' })).code, 401);
  assert.equal((await enter({ ...setup, code: 'the code', password: 'short' })).code, 400);
  me = await enter({ ...setup, code: 'the code' });
  assert.deepEqual(me.body.user, { name: 'Cam', admin: true, hasPassword: true });
  assert.match(me.headers['Set-Cookie'], /HttpOnly; SameSite=Strict; Secure/);
  assert.deepEqual((await call('day', { query: { date: '2026-12-23' }, cookie: me.cookie })).body.mark.done, [1, 2]);
  assert.equal((await call('account')).body.needsAdmin, false);
  assert.equal((await enter({ ...setup, code: 'the code', username: 'Mallory' })).code, 409);
});

test('without an account, readings show but nothing is saved or shown', async () => {
  const day = (await call('day', { query: { date: '2026-12-23' } })).body;
  assert.deepEqual([day.readings.length, day.mark, day.user], [4, { done: [] }, null]);
  assert.equal(await code('day', { method: 'PUT', query, body: { mark: { done: [1] } } }), 401);
  assert.deepEqual((await call('year', { query: { y: '2026' } })).body.done, {});
  assert.deepEqual([await code('backup'), await code('merge', { method: 'POST', body: {} }), await code('readers')], [401, 401, 401]);
});

test('passwords', async () => {
  assert.equal((await enter({ way: 'password', username: ' cam ', password: 'long enough' })).code, 200);
  for (const [username, password] of [['Cam', 'wrong one'], ['nobody', 'long enough'], ['constructor', ''], ['', '']]) {
    assert.equal((await enter({ way: 'password', username, password })).code, 401);
  }
  assert.equal((await enter({ way: 'constructor' })).code, 400);
});

test('anyone can sign up, but not with a taken name or as an admin', async () => {
  const join = { way: 'signup', username: 'Joy', password: 'joyful reading' };
  assert.equal((await enter({ ...join, password: 'short' })).code, 400);
  const both = await Promise.all([enter(join), enter({ ...join, username: 'JOY', admin: true })]);
  assert.deepEqual(both.map((r) => r.code).sort(), [200, 409]);
  const joy = both.find((r) => r.code === 200);
  assert.equal(joy.body.user.admin, false);
  assert.equal(await code('readers', { cookie: joy.cookie }), 403);
  assert.equal((await enter({ ...join, username: 'cam' })).code, 409);
  assert.equal((await enter({ way: 'password', username: 'joy', password: 'joyful reading' })).code, 200);

  const { link } = (await call('readers', { method: 'PUT', body: { name: 'joy', action: 'reset' }, cookie: me.cookie })).body;
  assert.equal((await call('account', { cookie: joy.cookie })).body.user, null, 'signed out');
  assert.equal((await enter({ way: 'password', username: 'joy', password: 'joyful reading' })).code, 401);
  const back = await enter({ way: 'link', link });
  assert.equal(back.body.user.reset, true);
  assert.equal(await code('account', { method: 'PUT', body: { password: 'a new password' }, cookie: back.cookie }), 200);
  assert.deepEqual((await enter({ way: 'password', username: 'joy', password: 'a new password' })).body.user, { name: joy.body.user.name, admin: false, hasPassword: true });
});

test('a login link signs in, expires, and is replaced by a newer one', async (t) => {
  const { link } = (await call('readers', { method: 'POST', body: { name: 'Anna B' }, cookie: me.cookie })).body;
  const anna = await enter({ way: 'link', link });
  assert.deepEqual(anna.body.user, { name: 'Anna B', admin: false, hasPassword: false });
  assert.equal((await enter({ way: 'link', link })).code, 200, 'a second device');
  for (const bad of ['', 'anna b.', 'cam.' + link.split('.')[1], `${link}x`]) assert.equal((await enter({ way: 'link', link: bad })).code, 401);
  assert.equal((await enter({ way: 'password', username: 'Anna B', password: '' })).code, 401, 'no password set');

  const newer = (await call('readers', { method: 'PUT', body: { name: 'anna b', action: 'link' }, cookie: me.cookie })).body.link;
  assert.equal((await enter({ way: 'link', link })).code, 401);
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 8 * 864e5 });
  assert.equal((await enter({ way: 'link', link: newer })).code, 401);
  const text = JSON.stringify(await stored());
  for (const secret of [link.split('.')[1], newer.split('.')[1], anna.cookie.split('=')[1], 'long enough']) assert.ok(!text.includes(secret), 'secrets are stored only as hashes');
});

const addAndEnter = async (name) => enter({ way: 'link', link: (await call('readers', { method: 'POST', body: { name }, cookie: me.cookie })).body.link });

test('progress is separate, and a device adds its own when signing in', async () => {
  const ben = await addAndEnter('Ben');
  await call('day', { method: 'PUT', query, body: { mark: { done: [0, 1] } }, cookie: me.cookie });
  await call('day', { method: 'PUT', query, body: { mark: { done: [3] } }, cookie: ben.cookie });
  assert.equal(await code('merge', { method: 'POST', body: { marks: { '2027-01-04': { done: [2] }, '2027-01-05': { done: [0, 9] } } }, cookie: ben.cookie }), 200);
  assert.deepEqual((await call('year', { query: { y: '2027' }, cookie: ben.cookie })).body.done, { '01-04': [2, 3], '01-05': [0] });
  assert.deepEqual((await call('backup', { cookie: me.cookie })).body.marks['2027-01-04'], { done: [0, 1] });
  assert.equal(await code('merge', { method: 'POST', body: { marks: { nonsense: {} } }, cookie: ben.cookie }), 400);
  assert.equal(await code('day', { method: 'PUT', query, body: {}, cookie: ben.cookie }), 400);
});

test('a username can have dots, and its login link still works', async () => {
  const dotted = await addAndEnter('mary.o’neil');
  assert.equal(dotted.body.user.name, 'mary.o’neil');
  assert.equal(await code('readers', { method: 'POST', body: { name: '.hidden' }, cookie: me.cookie }), 400);
});

test('only the admin manages readers, and not their own account', async () => {
  const eve = await addAndEnter('Eve');
  for (const method of ['GET', 'POST', 'PUT', 'DELETE']) assert.equal(await code('readers', { method, body: { name: 'Cam', action: 'link' }, cookie: eve.cookie }), 403);
  for (const [method, action] of [['PUT', 'lock'], ['DELETE']]) assert.equal(await code('readers', { method, body: { name: 'CAM', action }, cookie: me.cookie }), 400);
  assert.equal(await code('readers', { method: 'POST', body: { name: 'eve' }, cookie: me.cookie }), 409);
  assert.equal(await code('readers', { method: 'POST', body: { name: '<b>' }, cookie: me.cookie }), 400);
  const { readers } = (await call('readers', { cookie: me.cookie })).body;
  assert.ok(readers.some((r) => r.name === 'Eve' && r.linkUntil) && !/password":"|hash/.test(JSON.stringify(readers)));
});

test('changing a password, locking out and removing all end sessions', async () => {
  const dan = await addAndEnter('Dan');
  assert.equal(await code('account', { method: 'PUT', body: { password: 'first password' }, cookie: dan.cookie }), 200);
  const other = await enter({ way: 'password', username: 'dan', password: 'first password' });
  assert.equal(await code('account', { method: 'PUT', body: { current: 'nope', password: 'second password' }, cookie: dan.cookie }), 401);
  assert.equal(await code('account', { method: 'PUT', body: { current: 'first password', password: 'second password' }, cookie: dan.cookie }), 200);
  const inside = async (who) => Boolean((await call('account', { cookie: who.cookie })).body.user);
  assert.deepEqual([await inside(dan), await inside(other)], [true, false]);

  await call('day', { method: 'PUT', query, body: { mark: { done: [1] } }, cookie: dan.cookie });
  await call('readers', { method: 'PUT', body: { name: 'Dan', action: 'lock' }, cookie: me.cookie });
  assert.equal(await inside(dan), false);
  assert.equal((await enter({ way: 'password', username: 'dan', password: 'second password' })).code, 401);
  assert.ok((await stored())['marks:dan']);
  await call('readers', { method: 'DELETE', body: { name: 'Dan' }, cookie: me.cookie });
  const after = await stored();
  assert.deepEqual([after.users.dan, after['marks:dan'], after.links.dan], [undefined, undefined, undefined]);

  const again = await enter({ way: 'password', username: 'cam', password: 'long enough' });
  await call('account', { method: 'DELETE', cookie: again.cookie });
  assert.deepEqual([await inside(again), await inside(me)], [false, true]);
});

test('the setup code resets the admin password', async () => {
  const back = await enter({ way: 'setup', code: 'the code', username: 'cam', password: 'brand new one' });
  assert.equal(back.body.user.admin, true);
  assert.equal(await code('readers', { cookie: me.cookie }), 401);
  assert.equal((await enter({ way: 'password', username: 'cam', password: 'brand new one' })).code, 200);
});

test('the daily job needs its secret, saves days once, and saved days outlive the feed', async () => {
  feed = item('Mon, 04 Jan 2027', 'four') + item('Tue, 05 Jan 2027', 'five');
  assert.equal((await call('collect')).code, 401);
  assert.equal((await call('collect', { authorization: 'Bearer job' })).body.saved, 2);
  assert.equal((await call('collect', { authorization: 'Bearer job' })).body.saved, 0);

  feed = item('Wed, 20 Jan 2027', 'twenty');
  const text = async (date) => (await call('feed', { query: { date } })).body.notes?.notes[0].text ?? null;
  assert.deepEqual([await text('2027-01-04'), await text('2027-01-20'), await text('2027-01-12')], ['four', 'twenty', null]);
  assert.deepEqual(Object.keys(JSON.parse(await readFile(process.env.DAILY_BIBLE_STORE_FILE, 'utf8')).commentary).sort(), ['01-04', '01-05', '01-20']);
});

test('saved notes still show when the feed is down', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 36e5 });
  down = true;
  assert.equal((await call('feed', { query: { date: '2027-01-05' } })).body.notes.notes[0].text, 'five');
  assert.equal((await call('feed', { query: { date: '2027-01-12' } })).code, 502);
});
