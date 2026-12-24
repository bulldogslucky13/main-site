import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';

const dir = await mkdtemp(join(tmpdir(), 'daily-bible-'));
after(() => rm(dir, { recursive: true }));
for (const k of ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'VERCEL']) delete process.env[k];
Object.assign(process.env, { DAILY_BIBLE_STORE_FILE: join(dir, 'store.json'), CRON_SECRET: 'job' });

const item = (when, word) => `<item><pubDate>${when} 00:00:00 -0800</pubDate><description><![CDATA[<p>Notes:</p><p><strong>Micah 1:1 a.</strong> ${word}</p>]]></description></item>`;
let feed = '';
let down = false;
globalThis.fetch = async () => { if (down) throw new Error('down'); return new Response(feed); };

const routes = {};
for (const name of ['day', 'year', 'feed', 'backup', 'collect']) routes[name] = (await import(`../../src/pages/api/daily-bible/${name}.js`)).default;

async function call(name, { method = 'GET', query = {}, body, authorization } = {}) {
  const out = { code: 200, headers: {} };
  const res = { setHeader: (k, v) => (out.headers[k] = v), status: (c) => ((out.code = c), res), json: (v) => (out.body = v) };
  await routes[name]({ method, query, body, headers: { authorization } }, res);
  return out;
}

test('progress saves, and shows in the year and the backup', async () => {
  const query = { date: '2027-01-04' };
  await call('day', { method: 'PUT', query, body: { mark: { done: [0, 1] } } });
  assert.deepEqual((await call('day', { query })).body.mark.done, [0, 1]);
  assert.deepEqual((await call('year', { query: { y: '2027' } })).body.done, { '01-04': [0, 1] });
  assert.deepEqual((await call('backup')).body.marks, { '2027-01-04': { done: [0, 1] } });
  assert.equal((await call('day', { method: 'PUT', query, body: {} })).code, 400);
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
