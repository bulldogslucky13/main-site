import { fail } from './route.js';
import schedule from './schedule.js';

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function cleanNotes(doc) {
  const notes = (Array.isArray(doc?.notes) ? doc.notes : [])
    .slice(0, 40)
    .map((n) => ({ ref: str(n?.ref, 60), heading: str(n?.heading, 400), text: str(n?.text, 8000) }))
    .filter((n) => n.ref && (n.heading || n.text));
  const qa = { title: str(doc?.qa?.title, 400), text: str(doc?.qa?.text, 12000) };
  return { notes, qa: qa.title || qa.text ? qa : null };
}

export function cleanMark(mark) {
  const done = [...new Set((Array.isArray(mark?.done) ? mark.done : []).filter((n) => [0, 1, 2, 3].includes(n)))].sort();
  return { done };
}

/** "2027-01-04" -> { date, key: "01-04" }. Feb 29 has no reading in the book. */
export function parseDate(value) {
  const m = /^(\d{4})-(\d{2}-\d{2})$/.exec(String(value || ''));
  if (!m || !(schedule[m[2]] || m[2] === '02-29')) throw fail(400, 'That date is not valid.');
  return { date: value, key: m[2] };
}
