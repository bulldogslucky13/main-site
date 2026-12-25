// One afternoon reminder, sent to the devices of readers who have not finished the day. Uses the Web Push standard.
import { createHash } from 'node:crypto';
import { generateVAPIDKeys, sendNotification } from 'web-push';
import { fail } from './route.js';
import schedule from './schedule.js';
import { add, all, get, remove, set } from './store.js';

const HOUR = 15; // 3 PM Central.
const DEVICES = 10; // The most devices each reader can have.
const LASTS = 6 * 3600; // A phone that is off this long skips the reminder.
// Only real push services, so that nobody can make the server call an address of their choice.
const SERVICES = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/;

const idOf = (endpoint) => createHash('sha256').update(String(endpoint)).digest('hex');

/** The keys that prove reminders come from this app. Made once, then kept with the accounts. */
async function keys() {
  const saved = await get('push-keys', 'v1');
  if (saved) return saved;
  await add('push-keys', 'v1', generateVAPIDKeys());
  return get('push-keys', 'v1');
}
export const publicKey = async () => (await keys()).publicKey;

function cleanDevice(given) {
  let url = null;
  try { url = new URL(given?.endpoint); } catch { /* Refused below. */ }
  const { p256dh, auth } = given?.keys || {};
  const good = url?.protocol === 'https:' && !url.port && SERVICES.test(url.hostname) && url.href.length < 1000
    && /^[\w-]{87}=?$/.test(p256dh) && /^[\w-]{22}(==)?$/.test(auth);
  if (!good) throw fail(400, 'This browser cannot get reminders.');
  return { endpoint: url.href, keys: { p256dh, auth } };
}

/** Sends to one device, and forgets it if its push service says it is gone. Returns whether it was sent. */
async function send(id, device, message) {
  try {
    await sendNotification({ endpoint: device.endpoint, keys: device.keys }, JSON.stringify(message), {
      vapidDetails: { subject: 'https://www.cameronbristol.xyz/daily-bible', ...(await keys()) },
      TTL: LASTS,
      timeout: 8000,
    });
    return true;
  } catch (error) {
    if (error.statusCode === 404 || error.statusCode === 410) await remove('push', id);
    else console.error('[daily-bible] reminder', error.statusCode || error.message);
    return false;
  }
}

/**
 * Turns reminders on for a device. They belong to the session as well as the reader, so signing out, being locked out
 * or changing the password elsewhere also stops them. `hello` sends a first notification, to prove that it works.
 */
export async function addDevice(user, session, given, hello) {
  const device = cleanDevice(given);
  const id = idOf(device.endpoint);
  const mine = Object.entries(await all('push')).filter(([key, d]) => d.user === user.id && key !== id).sort(([, a], [, b]) => a.added - b.added);
  for (const [key] of mine.slice(0, Math.max(0, mine.length - DEVICES + 1))) await remove('push', key);
  await set('push', id, { ...device, user: user.id, session, added: Date.now() });
  if (!hello || (await send(id, device, { title: 'Reminders are on', body: 'You will hear from us only on days you have not finished by mid-afternoon.' }))) return;
  await remove('push', id);
  throw fail(502, 'Your device’s notification service did not answer. Try again in a minute.');
}

export async function removeDevice(user, endpoint) {
  const id = idOf(endpoint);
  if ((await get('push', id))?.user === user.id) await remove('push', id);
}

const COUNT = ['', 'One reading', 'Two readings', 'Three readings'];
export function messageFor(readings, done) {
  const left = readings.filter((_, i) => !done.includes(i));
  if (!left.length) return null;
  return { title: left.length === readings.length ? 'Today’s readings are waiting' : `${COUNT[left.length]} to go today`, body: left.join(' · ') };
}

/** "2026-12-24" and the hour, in Central time. */
function central(now) {
  const part = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${part.year}-${part.month}-${part.day}`, key: `${part.month}-${part.day}`, hour: Number(part.hour) };
}

/** Vercel runs this at 20:00 and 21:00 UTC, because 3 PM Central is one or the other by season. Nobody hears twice in a day. */
export async function remind(now = new Date()) {
  const { date, key, hour } = central(now);
  if (hour < HOUR || !schedule[key]) return { sent: 0, readers: 0 };
  const [devices, sessions, reminded] = await Promise.all(['push', 'sessions', 'reminded'].map(all));
  const readers = new Map(); // Not a plain object, since a reader may be named "constructor".
  for (const [id, device] of Object.entries(devices)) {
    const session = sessions[device.session];
    if (session?.user === device.user && session.expires > now.getTime()) readers.set(device.user, [...(readers.get(device.user) || []), [id, device]]);
    else await remove('push', id); // Signed out since.
  }
  const results = await Promise.all([...readers].map(async ([user, list]) => {
    if (reminded[user] === date) return [];
    const message = messageFor(schedule[key], (await get(`marks:${user}`, date))?.done || []);
    if (!message) return [];
    await set('reminded', user, date);
    return Promise.all(list.map(([id, device]) => send(id, device, message)));
  }));
  return { sent: results.flat().filter(Boolean).length, readers: results.filter((r) => r.length).length };
}
