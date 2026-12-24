// Reading progress and saved notes. Upstash Redis when configured, otherwise a JSON file for local runs.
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

/** table: "marks" (field YYYY-MM-DD) or "commentary" (field MM-DD) */
export async function get(table, field) {
  assertStorage();
  if (hasRedis) {
    const raw = await redis('HGET', PREFIX + table, field);
    return raw ? JSON.parse(raw) : null;
  }
  return (await readAll())[table]?.[field] ?? null;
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
  const job = queue.then(async () => {
    const data = await readAll();
    (data[table] ??= {})[field] = value;
    await mkdir(FILE.replace(/[^/]*$/, '') || '.', { recursive: true });
    await writeFile(`${FILE}.tmp`, JSON.stringify(data, null, 1));
    await rename(`${FILE}.tmp`, FILE);
  });
  queue = job.catch(() => {});
  return job;
}
