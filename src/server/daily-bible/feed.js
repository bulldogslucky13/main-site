// MacArthur's notes, from Grace to You's public feed. It holds about five days: today and the few before it.
// Each day is also saved to the store, for catching up later. The book repeats every year, so one copy per day is enough.
// The notes are © Thomas Nelson.
import { fail } from './route.js';
import { cleanNotes } from './clean.js';
import { get, set } from './store.js';

const FEED = 'https://feeds.gty.org/GTYDailyBible';
const KEEP = 10 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…' };
const REF = /^((?:[1-3] )?[A-Z][a-z]+(?: (?:of )?[A-Z][a-z]+)*) (\d+(?::\d+)?[a-c]?(?:\s?[-–,]\s?\d+(?::\d+)?[a-c]?)*)[.:]?\s*/;

const decode = (s) =>
  s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => {
    const code = dec ? Number(dec) : hex ? parseInt(hex, 16) : null;
    if (code !== null) return code <= 0x10ffff ? String.fromCodePoint(code) : '';
    return NAMED[name] ?? all;
  });
const plain = (html) => decode(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ');

/** Splits a paragraph into runs of bold and regular text, joining bold pieces that only a space separates. */
function runs(html) {
  const out = [];
  let bold = false;
  for (const piece of html.split(/(<\/?(?:strong|b)>)/i)) {
    if (/^<\/?(?:strong|b)>$/i.test(piece)) { bold = piece[1] !== '/'; continue; }
    const text = plain(piece);
    if (!text) continue;
    const last = out.at(-1);
    if (last && (last.bold === bold || !text.trim())) last.text += text;
    else out.push({ bold, text });
  }
  return out.map((r) => ({ bold: r.bold, text: r.text.replace(/\s+/g, ' ').trim() })).filter((r) => r.text);
}

/** One day's HTML -> { notes: [{ ref, heading, text }], qa: { title, text } | null } */
export function parseDay(html) {
  const body = html.split(/From\s*<(?:i|em)>\s*The MacArthur Daily Bible|Additional Resources/i)[0];
  const start = body.search(/Notes:/);
  const notes = [];
  let qa = null;
  for (const [, inner] of (start < 0 ? body : body.slice(start)).matchAll(/<(?:p|li)\b[^>]*>([\s\S]*?)(?=<\/(?:p|li)>|<(?:p|li)\b|$)/gi)) {
    const parts = runs(inner);
    if (!parts.length) continue;
    const whole = parts.map((r) => r.text).join(' ');
    const day = /^DAY \d+:\s*/i.exec(whole);
    if (day) {
      const title = parts[0].bold && parts[0].text.length > day[0].length ? parts[0].text : whole;
      qa = { title: title.slice(day[0].length), text: whole.slice(title.length).trim() };
    } else if (qa) qa.text += `${qa.text ? '\n\n' : ''}${whole}`;
    else {
      const ref = parts[0].bold && REF.exec(parts[0].text);
      // Later bold phrases in the same note each start a new line, and keep their bold as **phrase**.
      const lines = (list) => list.map((r, i) => (i ? (r.bold ? '\n' : ' ') : '') + (r.bold ? `**${r.text}**` : r.text)).join('');
      if (ref) notes.push({ ref: `${ref[1]} ${ref[2]}`, heading: parts[0].text.slice(ref[0].length), text: lines(parts.slice(1)) });
      else if (notes.length) notes.at(-1).text += `\n${lines(parts)}`;
    }
  }
  return cleanNotes({ notes, qa });
}

/** Feed XML -> Map of "2026-12-23" -> that day's notes */
export function parseFeed(xml) {
  const days = new Map();
  for (const [item] of xml.matchAll(/<item\b[\s\S]*?<\/item>/g)) {
    // The date is read as written, so the server's own time zone cannot move it.
    const when = /<pubDate>\s*(?:\w+,\s*)?(\d{1,2}) (\w{3}) (\d{4})/.exec(item);
    const month = when ? MONTHS.indexOf(when[2]) + 1 : 0;
    const raw = /<(content:encoded|description)>([\s\S]*?)<\/\1>/.exec(item)?.[2].trim();
    if (!month || !raw) continue;
    const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(raw);
    const notes = parseDay(cdata ? cdata[1] : decode(raw));
    if (notes.notes.length || notes.qa) days.set(`${when[3]}-${String(month).padStart(2, '0')}-${when[1].padStart(2, '0')}`, notes);
  }
  return days;
}

/** The book repeats every year, so a day also matches the same month and day in another year. */
export function pick(days, date) {
  const dates = [...days.keys()].sort();
  const hit = days.get(date) ?? days.get(dates.find((d) => d.slice(5) === date.slice(5)));
  return { notes: hit ?? null, first: dates[0], last: dates.at(-1) };
}

async function download() {
  let xml;
  try {
    const res = await fetch(FEED, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Feed responded ${res.status}`);
    xml = await res.text();
  } catch (error) {
    console.error('[daily-bible] feed', error.message);
    throw fail(502, 'Grace to You did not answer, so MacArthur’s notes could not load.');
  }
  const days = parseFeed(xml);
  if (!days.size) throw fail(502, 'Grace to You sent no notes that could be read.');
  return days;
}

/** Saves each day by month and day. A day already saved the same way is left alone. */
async function save(days) {
  let added = 0;
  for (const [date, notes] of days) {
    const key = date.slice(5);
    if (JSON.stringify(await get('commentary', key)) === JSON.stringify(notes)) continue;
    await set('commentary', key, notes);
    added += 1;
  }
  return added;
}

let kept = null;
async function recent() {
  if (kept && Date.now() - kept.at <= KEEP) return kept.days;
  const days = await download();
  try {
    await save(days);
    kept = { at: Date.now(), days };
  } catch (error) {
    console.error('[daily-bible] notes not saved', error.message); // Still shown, and tried again on the next visit.
  }
  return days;
}

/** The daily job. */
export async function collect() {
  const days = await download();
  return { days: [...days.keys()].sort(), saved: await save(days) };
}

export async function feedFor(date) {
  let live = { notes: null };
  let problem = null;
  try { live = pick(await recent(), date); } catch (error) { problem = error; }
  live.notes ??= await get('commentary', date.slice(5));
  if (!live.notes && problem) throw problem;
  return live;
}
