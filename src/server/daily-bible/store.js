// Accounts, reading progress and saved notes. Upstash Redis when configured, otherwise a JSON file for local runs.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const FILE = process.env.DAILY_BIBLE_STORE_FILE || 'data/daily-bible.json';
const PREFIX = 'daily-bible:';

const hasRedis = Boolean(URL_ && TOKEN);

async function redis(...command) {
  const res = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Storage responded ${res.status}`);
  return (await res.json()).result;
}

function assertStorage() {
  if (!hasRedis && process.env.VERCEL) {
    throw Object.assign(new Error('Storage is not connected. Add the Upstash variables in Vercel.'), { status: 503 });
  }
}

async function readAll() {
  try {
    return JSON.parse(await readFile(/*turbopackIgnore: true*/ FILE, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error; // A damaged file must not be mistaken for an empty one and overwritten.
  }
}

let queue = Promise.resolve();

/**
 * Tables: "users" (by lowercase name), "sessions" (by token hash), "links" and "seen" (by user), "marks:<user>" (by YYYY-MM-DD) and
 * "commentary" (by MM-DD). A plain "marks" table is progress from before there were accounts.
 */
export async function get(table, field) {
  assertStorage();
  if (hasRedis) {
    const raw = await redis('HGET', PREFIX + table, field);
    return raw ? JSON.parse(raw) : null;
  }
  const rows = (await readAll())[table];
  return rows && Object.hasOwn(rows, field) ? rows[field] : null;
}

export async function all(table) {
  assertStorage();
  if (hasRedis) {
    const flat = (await redis('HGETALL', PREFIX + table)) || [];
    const out = {};
    for (let i = 0; i < flat.length; i += 2) out[flat[i]] = JSON.parse(flat[i + 1]);
    return out;
  }
  return (await readAll())[table] ?? {};
}

export async function set(table, field, value) {
  assertStorage();
  if (hasRedis) return redis('HSET', PREFIX + table, field, JSON.stringify(value));
  return change((data) => { (data[table] ??= {})[field] = value; });
}

/** Like set, but only if nothing is there yet. Returns whether it was added. */
export async function add(table, field, value) {
  assertStorage();
  if (hasRedis) return (await redis('HSETNX', PREFIX + table, field, JSON.stringify(value))) === 1;
  let added = false;
  await change((data) => {
    added = !Object.hasOwn((data[table] ??= {}), field);
    if (added) data[table][field] = value;
  });
  return added;
}

export async function remove(table, field) {
  assertStorage();
  if (hasRedis) return redis('HDEL', PREFIX + table, field);
  return change((data) => { delete data[table]?.[field]; });
}

export async function drop(table) {
  assertStorage();
  if (hasRedis) return redis('DEL', PREFIX + table);
  return change((data) => { delete data[table]; });
}

/** Counts tries for 15 minutes at a time. Returns false once there are too many. Local runs are not limited. */
export async function allow(what, limit) {
  assertStorage();
  if (!hasRedis) return true;
  const key = `${PREFIX}tries:${what}`;
  const tries = await redis('INCR', key);
  if (tries === 1) await redis('EXPIRE', key, 900);
  return tries <= limit;
}

function change(edit) {
  const job = queue.then(async () => {
    const data = await readAll();
    edit(data);
    await mkdir(FILE.replace(/[^/]*$/, '') || '.', { recursive: true });
    await writeFile(`${FILE}.tmp`, JSON.stringify(data, null, 1));
    await rename(`${FILE}.tmp`, FILE);
  });
  queue = job.catch(() => {});
  return job;
}
