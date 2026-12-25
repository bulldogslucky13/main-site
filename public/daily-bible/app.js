import { blockFor, inReading, isComplete, parsePassage, parseRef, partFor, partsOf } from './parse.js';
import { findRefs, isShort, subjectOf } from './refs.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const shift = (s, n) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d); };

let date = null;
let day = null;
let parts = []; // Each reading's chapters.
let at = []; // Which chapter each reading is open to.
let texts = []; // Only the chapter on screen. ESV text is never saved.
let token = 0; // Guards against a slow answer landing on another day.

async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(`/api/daily-bible/${path}`, options.body ? { ...options, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(options.body) } : options);
  } catch {
    throw new Error('No connection. Try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { status: res.status });
  return data;
}

let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').textContent = ''), 3500);
}

/* ---------- Drawing the day ---------- */

function noteNode(note) {
  const ref = parseRef(note.ref);
  const box = el('aside', { className: 'note' });
  const [first, ...rest] = note.text.split(/\n+/);
  box.append(el('p', {}, el('b', { className: 'n', textContent: ref ? `${ref.chapter}:${ref.verse} ` : `${note.ref} ` }), el('b', { textContent: `${note.heading} ` }), ...linked(first, ref)));
  for (const p of rest) {
    const [, phrase, text] = /^\*\*(.+?)\*\*\s*(.*)$/.exec(p) || [null, '', p];
    box.append(phrase ? el('p', {}, el('b', { textContent: `${phrase} ` }), ...linked(text, ref)) : el('p', {}, ...linked(text, ref)));
  }
  return box;
}

const notesOn = (i, part) => shownNotes().notes.filter((n) => inReading(n, day.readings[i]) && partFor(parts[i], parseRef(n.ref).chapter) === part);

/** A paragraph or stanza of Scripture. `number` draws a verse number. */
function blockNode(block, number) {
  const p = el('p');
  for (const line of block.lines) {
    const target = block.poetry ? el('span', { className: 'line' }) : p;
    for (const part of line.parts) target.append(part.verse ? number(part) : part.text);
    if (target !== p) { target.style.display = 'block'; target.style.setProperty('--i', line.indent); p.append(target); }
  }
  return p;
}

function drawText(i) {
  const box = $(`text${i}`);
  const ref = day.readings[i];
  const state = texts[i];
  const notes = notesOn(i, at[i]);
  if (card && box.contains(card.link)) closeCard();
  box.replaceChildren();
  if (!state) {
    box.append(bookNode('Loading'));
    return;
  }
  if (state.error) {
    const retry = el('button', { textContent: 'Try again', onclick: () => loadText(i) });
    box.append(el('p', { className: 'error', textContent: state.error }), retry, ...notes.map(noteNode));
    return;
  }
  const { chapter } = parts[i][at[i]];
  const blocks = parsePassage(state.text, `${parseRef(ref).book} ${chapter}:1`);
  const byBlock = new Map();
  const noted = new Set();
  for (const note of notes) {
    const r = parseRef(note.ref);
    noted.add(`${r.chapter}:${r.verse}`);
    const at = blockFor(blocks, r.chapter, r.verse);
    byBlock.set(at, [...(byBlock.get(at) || []), note]);
  }
  for (const n of byBlock.get(-1) || []) box.append(noteNode(n));
  blocks.forEach((block, b) => {
    const p = blockNode(block, (part) => {
      const start = part.verse === 1;
      return el('span', { className: `v${start ? ' ch' : ''}${noted.has(`${part.chapter}:${part.verse}`) ? ' has' : ''}`, textContent: start ? part.chapter : part.verse });
    });
    box.append(p, ...(byBlock.get(b) || []).map(noteNode));
  });
  if (at[i] === parts[i].length - 1 && !isComplete(blocks, ref)) {
    box.append(el('p', { className: 'status' }, 'esv.org sent only part of this chapter. ', el('a', { href: esvLink(ref), textContent: 'Read the rest at esv.org' })));
  }
}

const esvLink = (ref) => `https://www.esv.org/${encodeURIComponent(ref.replaceAll('–', '-')).replace(/%20/g, '+').replace(/%3A/g, ':')}/`;

async function loadText(i) {
  const [mine, part] = [token, at[i]];
  const box = $(`text${i}`);
  box.style.minHeight = `${box.offsetHeight}px`; // Holds the page still while it loads.
  texts[i] = undefined;
  drawText(i);
  let result;
  try { result = await api(`passage?date=${date}&i=${i}&part=${part}`); } catch (error) { result = { error: error.message }; }
  if (mine !== token || part !== at[i]) return;
  texts[i] = result;
  box.style.minHeight = '';
  drawText(i);
  $('wait').querySelector(`.b${i}`).classList.add('in');
}

/* ---------- Ribbons and chapters ---------- */

const SHORT = { Deuteronomy: 'Deut.', Ecclesiastes: 'Eccles.', Lamentations: 'Lam.', Philippians: 'Phil.', 'Song of Solomon': 'Song', '1 Corinthians': '1 Cor.', '2 Corinthians': '2 Cor.', '1 Thessalonians': '1 Thess.', '2 Thessalonians': '2 Thess.' };
const chapterName = (i, part) => (parseRef(day.readings[i]).book === 'Psalm' ? `Psalm ${parts[i][part].chapter}` : `chapter ${parts[i][part].chapter}`);
const range = (ref) => ref.slice(parseRef(ref).book.length + 1);
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const allRead = () => day.readings.length > 0 && day.mark.done.length >= day.readings.length;

/** Four ribbons, one per reading. Each drops further as its chapters are turned, and all the way once it is read. */
function drawRibbons() {
  const nav = $('refs');
  if (nav.children.length !== day.readings.length) {
    nav.replaceChildren(...day.readings.map((ref, i) => {
      const { book } = parseRef(ref);
      return el('a', { href: `#reading${i}`, className: `ribbon r${i}` },
        el('b', { className: 'long', textContent: book }), el('b', { className: 'short', textContent: SHORT[book] || book }), el('span', { textContent: range(ref) }), el('i', { ariaHidden: 'true' }));
    }));
  }
  day.readings.forEach((ref, i) => {
    const done = day.mark.done.includes(i);
    const ribbon = nav.children[i];
    ribbon.classList.toggle('done', done);
    ribbon.style.setProperty('--p', done ? 1 : at[i] / parts[i].length);
    ribbon.ariaLabel = `${ref}${done ? ', read' : ''}`;
    ribbon.lastChild.textContent = done ? '✓' : '';
  });
}

/**
 * The same control on every reading. Above: a tab per chapter. Below: a folded page corner that turns to the next
 * chapter or, after the last one, a ribbon that fills as it is scrolled past and marks the reading as read.
 */
function drawControls(i) {
  const last = at[i] === parts[i].length - 1;
  const done = day.mark.done.includes(i);
  const single = parts[i].length === 1;
  $(`tabs${i}`).replaceChildren(...parts[i].map((part, n) => {
    const read = done || n < at[i];
    const tab = el(single ? 'span' : 'button', { className: `tab${n === at[i] ? ' on' : ''}${read ? ' past' : ''}`, textContent: part.chapter });
    if (!single) {
      tab.ariaLabel = `${chapterName(i, n)}${read ? ', read' : ''}`;
      if (n === at[i]) tab.setAttribute('aria-current', 'true');
      tab.onclick = () => turn(i, n);
    }
    return tab;
  }));
  $(`next${i}`).replaceChildren(last ? sealNode(i) : cornerNode(i, at[i] + 1));
}

function cornerNode(i, next) {
  const corner = el('button', { className: 'corner', ariaLabel: `Turn to ${chapterName(i, next)}`, onclick: () => turnPage(i, next) },
    el('span', { className: 'hint', textContent: 'Turn the page' }),
    el('span', { className: 'fold' }, el('i', { textContent: parts[i][next].chapter })));
  peek.observe(corner);
  return corner;
}
// The corner lifts a little when it first comes into view.
const peek = new IntersectionObserver((seen) => seen.forEach((s) => { if (s.isIntersecting) { s.target.classList.add('peek'); peek.unobserve(s.target); } }), { threshold: 1 });

const readingName = (i) => { const r = parseRef(day.readings[i]); return r.book === 'Psalm' ? `Psalm ${r.chapter}` : r.book; };

function sealNode(i) {
  const done = day.mark.done.includes(i);
  const words = done ? `✓ ${readingName(i)} read` : held[i] ? `Tap to mark ${readingName(i)} read` : `Scroll past to finish ${readingName(i)}`;
  const seal = el('button', { className: `seal${done ? ' done' : ''}`, disabled: done, ariaLabel: done ? `${readingName(i)}, read` : `Mark ${readingName(i)} as read`, onclick: () => { setRead(i, true); $(`next${i}`).querySelector('.undo').focus({ preventScroll: true }); } },
    el('span', { textContent: words }), el('span', { className: 'fill', ariaHidden: 'true', textContent: words }));
  if (!done) return seal;
  return el('div', { className: 'sealed' }, seal, el('button', { className: 'undo', textContent: 'Undo', ariaLabel: `Undo, ${readingName(i)} not read`, onclick: () => { held[i] = true; setRead(i, false); $(`next${i}`).querySelector('.seal').focus({ preventScroll: true }); } }));
}

function turn(i, part, fromBelow) {
  if (part === at[i]) return;
  // The tabs slide the text. A page turn moves the whole sheet instead.
  if (fromBelow) delete $(`text${i}`).dataset.turn;
  else $(`text${i}`).dataset.turn = part > at[i] ? 'on' : 'back';
  at[i] = part;
  held[i] = false;
  pref('at', JSON.stringify({ date, at }));
  drawControls(i);
  drawRibbons();
  const loaded = loadText(i);
  // Keep the reader's place for keyboard and screen readers, since the pressed button was redrawn.
  if (fromBelow) { if ($(`reading${i}`).getBoundingClientRect().top < 0) $(`reading${i}`).scrollIntoView(); $(`title${i}`).focus({ preventScroll: true }); } else $(`tabs${i}`).children[part].focus({ preventScroll: true });
  return loaded;
}

const GAP = 18; // Paper around a reading, inside the space between it and its neighbors.

/** A piece of what is on screen now, cut to a box given in screen pixels. */
function cutOut(className, { left, top, width, height }) {
  const page = el('div', { className: 'page' }, $('top').cloneNode(true), $('main').cloneNode(true), document.querySelector('footer').cloneNode(true));
  Object.assign(page.style, { top: `${-scrollY - top}px`, left: `${-left}px`, width: `${document.documentElement.clientWidth}px` });
  const piece = el('div', { className, ariaHidden: 'true', inert: true }, page);
  Object.assign(piece.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  return piece;
}

/**
 * Turns one reading like a sheet of paper. Its neighbors hold still, and once the sheet is over, whatever comes after
 * it slides to make room for the new chapter. Copies cover the screen meanwhile, so the scroll back to the top of the
 * reading and the new chapter's loading happen out of sight.
 */
let turning = false;
async function turnPage(i, part) {
  if (turning) return;
  closeCard();
  if (still()) { turn(i, part, true); return; }
  turning = true;
  const forward = part > at[i];
  const mine = token;
  const section = $(`reading${i}`);
  const { top, bottom } = section.getBoundingClientRect();
  const { left, width } = $('main').getBoundingClientRect();
  const from = Math.max(0, top - 6); // Just clear of the ribbons.
  const to = Math.min(innerHeight, bottom + GAP);
  const sheet = () => { const x = cutOut('sheet', { left, top: from, width, height: to - from }); x.append(el('div', { className: 'shade' })); return x; };
  const book = el('div', { className: 'flip' });
  book.style.perspectiveOrigin = `50% ${(from + to) / 2}px`;
  const play = (node, frames, duration, easing, delay = 0) => node.animate(frames, { duration, easing, delay, fill: 'both' }).finished;
  const pose = (deg) => ({ transform: `rotateY(${deg}deg)` });
  try {
    const old = sheet();
    // Everything after this reading. It runs a screen longer, in case it has to slide up.
    const rest = to < innerHeight ? cutOut('rest', { left: 0, top: to, width: document.documentElement.clientWidth, height: innerHeight * 2 - to }) : null;
    book.append(...[forward && rest, old, !forward && rest].filter(Boolean)); // The moving sheet passes over its neighbors, or lands beside them.
    document.body.append(book);
    if (rest) section.classList.add('here'); // Hides the real neighbors below, so they never show twice.
    const ready = Promise.race([turn(i, part, true), new Promise((r) => setTimeout(r, 1500))]);
    if (forward) await Promise.all([ready, play(old, [pose(0), pose(-7)], 220, 'ease-out'), play(old.lastChild, [{ opacity: 0 }, { opacity: 0.25 }], 220, 'ease-out')]);
    else await ready;
    if (mine !== token) return;
    // The new chapter can change how far the page scrolls, so settle it where it belongs.
    scrollBy({ top: section.getBoundingClientRect().top - (top < 0 ? 16 : top), behavior: 'instant' });
    const moves = [];
    if (rest) {
      const by = Math.min(section.getBoundingClientRect().bottom + GAP, innerHeight + 30) - to;
      moves.push(play(rest, [{ transform: 'none' }, { transform: `translateY(${by}px)` }], 420, 'cubic-bezier(.3,.05,.2,1)', forward ? 380 : 480));
    }
    if (forward) {
      moves.push(play(old, [pose(-7), pose(-96)], 620, 'cubic-bezier(.45,.05,.55,.95)'), play(old.lastChild, [{ opacity: 0.25 }, { opacity: 1 }], 620, 'ease-in'));
    } else {
      // Going back, the earlier page comes over from the left and lands on top.
      const back = sheet();
      old.after(back);
      moves.push(play(back, [pose(-96), pose(0)], 620, 'cubic-bezier(.3,.05,.4,1)'), play(back.lastChild, [{ opacity: 1 }, { opacity: 0 }], 620, 'ease-out'));
    }
    await Promise.all(moves);
  } finally {
    section.classList.remove('here');
    book.remove();
    turning = false;
  }
}

/** Swipe left or right on the text to turn between chapters. */
function swipes(box, i) {
  let from = null;
  box.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  box.addEventListener('touchend', (e) => {
    if (!from) return;
    const [dx, dy] = [e.changedTouches[0].clientX - from.clientX, e.changedTouches[0].clientY - from.clientY];
    // Swipes from the very edge belong to the browser's own back gesture.
    const edge = from.clientX < 28 || from.clientX > innerWidth - 28;
    from = null;
    if (edge || Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) / 2 || String(getSelection())) return;
    if (dx < 0 && at[i] < parts[i].length - 1) turnPage(i, at[i] + 1);
    if (dx > 0 && at[i] > 0) turnPage(i, at[i] - 1);
  }, { passive: true });
}

/* ---------- Reading to the end marks it read ---------- */

let held = []; // Undone by hand, so scrolling leaves it alone until the chapter is opened again.
let seen = []; // How long each last chapter has been on screen, in ms.

/** Long enough that a quick flick past does not count: 2 to 5 seconds, by length. */
const enough = (i) => Math.min(Math.max(texts[i].text.split(/\s+/).length * 40, 2000), 5000);

let lastLook = performance.now();
function look() {
  const now = performance.now();
  const passed = Math.min(now - lastLook, 250);
  lastLook = now;
  if (!day || document.hidden || turning || document.body.classList.contains('loading') || document.querySelector('dialog[open]')) return;
  day.readings.forEach((_, i) => {
    if (held[i] || day.mark.done.includes(i) || !texts[i]?.text || at[i] !== parts[i].length - 1) return;
    const text = $(`text${i}`)?.getBoundingClientRect();
    const seal = $(`next${i}`)?.querySelector('.seal');
    if (!text || !seal) return;
    if (text.top < innerHeight && text.bottom > 0) seen[i] = (seen[i] || 0) + passed;
    // The ribbon fills while it rises from the bottom of the screen to 70% of the way down. Jumping past it does nothing.
    const line = seal.getBoundingClientRect();
    if (line.bottom < 0 || line.top > innerHeight) return;
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    const scrolled = atEnd ? 1 : Math.min(Math.max((innerHeight - line.bottom) / (innerHeight * 0.3), 0), 1);
    const filled = Math.min(scrolled, (seen[i] || 0) / enough(i));
    seal.style.setProperty('--f', filled);
    if (filled >= 1) setRead(i, true);
  });
}
setInterval(look, 100);
addEventListener('scroll', look, { passive: true });

function setRead(i, yes) {
  const { mark } = day;
  if (mark.done.includes(i) === yes) return;
  const focused = $(`next${i}`).contains(document.activeElement);
  mark.done = yes ? [...mark.done, i] : mark.done.filter((n) => n !== i);
  drawControls(i);
  drawRibbons();
  drawFinish();
  if (yes) {
    $(`next${i}`).firstChild.classList.add('new');
    $('said').textContent = `${readingName(i)} marked as read`;
    if (focused) $(`next${i}`).querySelector('.undo')?.focus({ preventScroll: true });
    if (allRead()) celebrate();
  }
  saveMark(date, mark);
}

function drawFinish() {
  $('finish').replaceChildren(...(allRead() ? [el('section', { className: 'finish' },
    el('div', { className: 'bands', ariaHidden: 'true' }, ...day.readings.map((_, i) => el('i', { className: `r${i}` }))),
    el('h2', { textContent: `You finished ${longDate(date)}` }),
    el('button', { textContent: `Go to ${longDate(shift(date, 1))}`, onclick: () => show(shift(date, 1)) }))] : []));
}

/** Scraps of the four ribbons fall once, when the last reading is marked. */
function celebrate() {
  toast('All four read');
  if (still()) return;
  const scraps = el('div', { className: 'scraps', ariaHidden: 'true' }, ...Array.from({ length: 36 }, (_, n) => {
    const scrap = el('i', { className: `r${n % 4}` });
    scrap.style.cssText = `left:${Math.random() * 100}%;--spin:${Math.random() * 900 - 450}deg;--drift:${Math.random() * 160 - 80}px;animation-delay:${Math.random() * 0.5}s;animation-duration:${1.8 + Math.random() * 1.4}s`;
    return scrap;
  }));
  document.body.append(scraps);
  setTimeout(() => scraps.remove(), 4000);
}

/* ---------- Loading ---------- */

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** The icon with a page turning, for one chapter. */
function bookNode(label) {
  const book = $('wait').querySelector('.book').cloneNode(true);
  book.querySelectorAll('.b').forEach((b) => b.classList.add('in'));
  return el('div', { className: 'mini', role: 'status', ariaLabel: label }, book);
}

let slow;
/** Covers the readings until all of them are here. A ribbon drops into the book as each one arrives. */
function startWait() {
  document.body.classList.add('loading');
  $('wait').querySelectorAll('.b').forEach((b) => b.classList.remove('in'));
  $('waitText').textContent = `Opening ${longDate(date)}`;
  clearTimeout(slow);
  slow = setTimeout(() => ($('waitText').textContent = 'Still opening. This is slower than usual.'), 6000);
}

/** Waits for every reading, then briefly for the notes, so the text does not move once it shows. */
async function allHere([readings, notes]) {
  await Promise.race([readings.then(() => Promise.race([notes, pause(2500)])), pause(15000)]);
  if (!still()) await pause(380); // Lets the last ribbon land.
}

function endWait() {
  clearTimeout(slow);
  const wait = $('wait');
  document.body.classList.remove('loading');
  $('top').inert = false;
  $('refs').classList.add('hang');
  setTimeout(() => $('refs').classList.remove('hang'), 800);
  if (!wait.classList.contains('cover')) return;
  if (still()) { wait.classList.remove('cover'); return; }
  wait.classList.add('leaving');
  setTimeout(() => wait.classList.remove('cover', 'leaving'), 400);
}

function drawDay() {
  const main = $('main');
  main.replaceChildren();
  parts = day.readings.map(partsOf);
  at = parts.map(() => 0);
  held = [];
  seen = [];
  try {
    const kept = JSON.parse(pref('at'));
    if (kept?.date === date) at = parts.map((p, i) => Math.min(Math.max(Math.trunc(kept.at[i]) || 0, 0), p.length - 1));
  } catch { /* nothing kept */ }
  $('refs').replaceChildren();
  drawRibbons();
  if (!day.readings.length) main.append(el('p', { className: 'status', textContent: 'The Daily Bible has no reading for February 29. Use it to catch up.' }));
  day.readings.forEach((ref, i) => {
    main.append(el('section', { id: `reading${i}`, className: `reading r${i}` },
      el('h2', { id: `title${i}`, tabIndex: -1, textContent: parseRef(ref).book }),
      el('div', { className: 'chapters' }, el('div', { id: `tabs${i}`, className: 'tabs' }), el('span', { className: 'range', textContent: range(ref) }, el('a', { href: esvLink(ref), textContent: 'ESV.org' }))),
      el('div', { id: `text${i}`, className: 'text' }),
      el('div', { id: `next${i}`, className: 'next' })));
    swipes($(`text${i}`), i);
    drawControls(i);
  });
  main.append(el('div', { id: 'after' }));
  main.append(el('div', { id: 'finish' }));
  drawFinish();
  drawAfter();
  return [Promise.all(day.readings.map((_, i) => loadText(i))), loadFeed()];
}

/* ---------- MacArthur's notes, from Grace to You ---------- */

const shownNotes = () => day.feed?.notes || { notes: [], qa: null };

const longDate = (s) => fromIso(s).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

/** Why there are no notes, for a day that is neither in the feed nor saved. */
function missingReason() {
  const today = iso(new Date());
  if (date === today) return 'MacArthur’s notes for today are not up yet. Check back soon.';
  if (date > today) return `MacArthur’s notes arrive on the day itself. Come back on ${longDate(date)}.`;
  // The book repeats every year, so a day that was missed comes around again.
  const sameDay = `${today.slice(0, 4)}${date.slice(4)}`;
  return `MacArthur’s notes for this day were not saved. They will be the next time they are posted, on ${longDate(sameDay)}${sameDay > today ? '' : ' next year'}.`;
}

/** Everything about notes that comes after the last reading. */
function drawAfter() {
  const { notes, qa } = shownNotes();
  const box = $('after');
  if (card && box.contains(card.link)) closeCard();
  box.replaceChildren();
  const strays = notes.filter((n) => !day.readings.some((r) => inReading(n, r)));
  if (strays.length) box.append(el('section', {}, el('h2', { textContent: 'Other notes' }), ...strays.map((n) => { const x = noteNode(n); x.prepend(el('p', { textContent: n.ref })); return x; })));
  if (qa) box.append(el('section', { className: 'qa' }, el('h2', { textContent: qa.title }), ...qa.text.split(/\n+/).map((p) => el('p', {}, ...linked(p, subjectOf(qa.title, qa.text))))));
  if (!day.readings.length) return;

  const tools = el('div', { className: 'tools' });
  if (notes.length || qa) {
    tools.append(el('p', { className: 'status' }, 'Notes from The MacArthur Daily Bible, © 2003 Thomas Nelson, by way of ',
      el('a', { href: 'https://www.gty.org/devotionals?tab=daily-bible', textContent: 'Grace to You' }), '. They quote the NKJV.'));
  } else {
    const { feed } = day;
    if (!feed) tools.append(el('p', { className: 'status', textContent: 'Loading MacArthur’s notes…' }));
    else if (feed.error) tools.append(el('p', { className: 'error', textContent: feed.error }), el('button', { textContent: 'Try again', onclick: () => { day.feed = null; drawAfter(); loadFeed(); } }));
    else tools.append(el('p', { className: 'status', textContent: missingReason() }));
  }
  box.append(tools);
}

async function loadFeed() {
  if (!day.readings.length || day.feed) return;
  const [mine, target] = [token, day];
  let feed;
  try { feed = await api(`feed?date=${date}`); } catch (error) { feed = { error: error.message }; }
  target.feed = feed;
  if (mine !== token || target !== day) return;
  drawAfter();
  if (feed.notes) day.readings.forEach((_, i) => { drawControls(i); drawText(i); });
}

const saving = new Map(); // One save at a time per day, always ending with the newest version.
function saveMark(d, mark) {
  const run = async () => {
    if (!user) { keepHere(d, mark); return; }
    try { await api(`day?date=${d}`, { method: 'PUT', body: { mark } }); } catch (error) {
      if (error.status !== 401) { toast(`Not saved. ${error.message}`); return; }
      // Signed out from somewhere else. Keep it here, and add it once they are back.
      keepHere(d, mark);
      setUser(null);
      askToSignIn('You were signed out. Sign in to keep syncing.');
    }
  };
  saving.set(d, (saving.get(d) || Promise.resolve()).then(run));
}

async function show(next, keepScroll) {
  date = next;
  const mine = ++token;
  closeCard();
  texts = [];
  const d = fromIso(date);
  const now = new Date();
  $('date').textContent = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
  $('dayOf').textContent = [d.toLocaleDateString('en-US', { weekday: 'long' }), date.endsWith('-02-29') ? '' : `day ${(Date.UTC(2027, d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 31)) / 864e5} of 365`].filter(Boolean).join(', ');
  $('today').disabled = date === iso(now);
  $('refs').replaceChildren();
  $('main').replaceChildren();
  startWait();
  if (!keepScroll) scrollTo(0, 0);
  try {
    await saving.get(date);
    const result = await api(`day?date=${date}`);
    if (mine !== token) return;
    day = result;
    setUser(result.user);
    if (!user) day.mark = marksHere()[date] || { done: [] };
    await allHere(drawDay());
    if (mine !== token) return;
  } catch (error) {
    if (mine !== token) return;
    $('main').replaceChildren(el('p', { className: 'error', textContent: error.message }), el('button', { textContent: 'Try again', onclick: () => show(date) }));
  }
  endWait();
}

/* ---------- Cross references: hover or tap to see the verses ---------- */

/** Text with each Bible reference made into a link that opens a card. Without the card, it is a plain link to esv.org. */
function linked(text, here) {
  const out = [];
  let at = 0;
  for (const { start, end, ref } of findRefs(text, here || {})) {
    const link = el('a', { href: esvLink(ref), textContent: text.slice(start, end) });
    if (isShort(ref)) {
      link.className = 'xref';
      link.dataset.ref = ref;
      link.setAttribute('aria-haspopup', 'dialog');
    }
    out.push(text.slice(at, start), link);
    at = end;
  }
  return [...out, text.slice(at)];
}

const looked = new Map(); // The last few verses looked up, in memory only.
function lookUp(ref) {
  if (!looked.has(ref)) {
    looked.set(ref, api(`verses?ref=${encodeURIComponent(ref)}`).catch((error) => { looked.delete(ref); throw error; }));
    if (looked.size > 25) looked.delete(looked.keys().next().value);
  }
  return looked.get(ref);
}

let card = null; // { link, box, pinned }. Pinned by a click or tap, so it stays until closed.
let cardTimer;
const soon = (run, ms) => { clearTimeout(cardTimer); cardTimer = setTimeout(run, ms); };

function closeCard() {
  clearTimeout(cardTimer);
  card?.box.remove();
  card?.link.classList.remove('open');
  card = null;
}

/** Puts the card under its reference, or above when there is more room there. */
function placeCard() {
  const { link, box } = card;
  const spot = link.getClientRects()[0];
  if (!spot) return closeCard();
  const last = [...link.getClientRects()].at(-1);
  const safe = parseFloat(getComputedStyle(document.body, '::before').height) || 0;
  const [above, below] = [spot.top - safe - 20, innerHeight - last.bottom - 20];
  const under = below >= Math.min(box.scrollHeight, 340) || below >= above;
  box.style.maxHeight = `${Math.max(140, Math.min(340, under ? below : above))}px`;
  box.style.left = `${scrollX + Math.max(12, Math.min(spot.left + spot.width / 2 - box.offsetWidth / 2, document.documentElement.clientWidth - box.offsetWidth - 12))}px`;
  box.style.top = `${scrollY + (under ? last.bottom + 8 : spot.top - 8 - box.offsetHeight)}px`;
}

async function openCard(link, pinned) {
  clearTimeout(cardTimer);
  if (card?.link === link) { card.pinned ||= pinned; return; }
  closeCard();
  const { ref } = link.dataset;
  const body = el('div', { className: 'verses' }, el('p', { className: 'status', textContent: 'Loading…' }));
  body.setAttribute('aria-live', 'polite');
  const box = el('div', { className: 'card' },
    el('div', { className: 'top' }, el('h3', { textContent: ref }), el('a', { href: esvLink(ref), textContent: 'ESV' }), el('button', { textContent: '×', ariaLabel: 'Close', onclick: () => { closeCard(); link.focus({ preventScroll: true }); } })),
    body);
  box.setAttribute('role', 'dialog');
  box.ariaLabel = ref;
  box.style.setProperty('--rt', getComputedStyle(link).getPropertyValue('--rt') || 'var(--mark)');
  box.onpointerenter = () => clearTimeout(cardTimer);
  box.onpointerleave = (e) => { if (e.pointerType === 'mouse' && !card?.pinned) soon(closeCard, 250); };
  const mine = { link, box, pinned };
  card = mine;
  link.classList.add('open');
  document.body.append(box);
  placeCard();
  try {
    const { text } = await lookUp(ref);
    const { book, chapter } = parseRef(ref);
    // A reference that runs into the next chapter shows the chapter there.
    body.replaceChildren(...parsePassage(text, /:/.test(ref) ? `${book} ${chapter}:1` : `${ref}:1`).map((block) => blockNode(block, (part) => el('span', { className: 'v', textContent: part.verse === 1 ? `${part.chapter}:1` : part.verse }))));
  } catch (error) {
    body.replaceChildren(el('p', { className: 'error', textContent: error.message }));
  }
  if (card === mine) placeCard();
}

document.addEventListener('pointerover', (e) => {
  const link = e.pointerType === 'mouse' && e.target.closest?.('.xref');
  if (!link || (card?.pinned && card.link !== link)) return;
  soon(() => { if (link.isConnected) openCard(link, false); }, card ? 80 : 180);
});
document.addEventListener('pointerout', (e) => {
  if (e.pointerType === 'mouse' && e.target.closest?.('.xref') && !card?.pinned) soon(closeCard, 250);
});
document.addEventListener('click', (e) => {
  const link = e.target.closest?.('.xref');
  if (!link) { if (card && !card.box.contains(e.target)) closeCard(); return; }
  if (e.metaKey || e.ctrlKey || e.shiftKey) return; // Opens esv.org in a new tab, like any link.
  e.preventDefault();
  if (card?.link === link && card.pinned) closeCard();
  else openCard(link, true);
  if (e.detail === 0) card?.box.querySelector('button').focus({ preventScroll: true }); // Opened from the keyboard.
});
addEventListener('resize', () => { if (card) placeCard(); });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !card) return;
  const { link, box } = card;
  const inside = box.contains(document.activeElement);
  closeCard();
  if (inside) link.focus({ preventScroll: true });
});

/* ---------- Calendar and settings ---------- */

let year;
async function drawYear() {
  const shown = year;
  $('yearTitle').textContent = shown;
  let data = { done: {} };
  if (!user) for (const [d, mark] of Object.entries(marksHere())) if (d.startsWith(`${shown}-`)) data.done[d.slice(5)] = mark.done;
  const paint = () => {
    const { scrollTop } = $('year');
    $('months').replaceChildren(...Array.from({ length: 12 }, (_, m) => {
      const first = new Date(shown, m, 1);
      const grid = el('div', { className: 'grid' });
      for (let n = 1; n <= new Date(shown, m + 1, 0).getDate(); n++) {
        const full = iso(new Date(shown, m, n));
        const key = full.slice(5);
        const done = data.done[key] || [];
        const button = el('button', { textContent: n, className: `${done.length >= 4 ? 'full' : ''}${full === date ? ' now' : ''}`, onclick: () => { $('year').close(); show(full); } });
        button.ariaLabel = `${first.toLocaleDateString('en-US', { month: 'long' })} ${n}${done.length >= 4 ? ', read' : done.length ? `, ${done.length} of 4 read` : ''}`;
        if (n === 1) button.style.gridColumnStart = first.getDay() + 1;
        if (done.length >= 4) button.append(el('span', { className: 'tick', textContent: '✓', ariaHidden: 'true' }));
        else if (done.length) button.append(el('span', { className: 'bands' }, ...[0, 1, 2, 3].map((i) => el('i', { className: done.includes(i) ? `r${i}` : '' }))));
        grid.append(button);
      }
      return el('div', {}, el('h3', { textContent: first.toLocaleDateString('en-US', { month: 'long' }) }), grid);
    }));
    $('year').scrollTop = scrollTop; // Redrawing must not lose the place.
  };
  paint();
  if (!user) return;
  try {
    await Promise.all(saving.values());
    const result = await api(`year?y=${shown}`);
    if (year === shown) { data = result; paint(); }
  } catch (error) { toast(error.message); }
}
$('openYear').onclick = () => {
  const open = fromIso(date);
  year = open.getFullYear();
  $('year').showModal();
  drawYear();
  // Starts at the open day's month, just under the bar that stays at the top.
  const month = $('months').children[open.getMonth()].getBoundingClientRect().top - $('year').querySelector('.head').getBoundingClientRect().bottom;
  $('year').scrollTop += open.getMonth() ? month - 12 : 0;
};
$('yearBack').onclick = () => { year--; drawYear(); };
$('yearNext').onclick = () => { year++; drawYear(); };
$('prev').onclick = () => show(shift(date, -1));
$('next').onclick = () => show(shift(date, 1));
$('today').onclick = () => show(iso(new Date()));
$('openSize').onclick = () => $('size').showModal();
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));

const forget = (key) => { try { localStorage.removeItem(`daily-bible:${key}`); } catch { /* private mode */ } };
const pref = (key, v) => { const k = `daily-bible:${key}`; try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* private mode */ } return null; };
const applySize = (v) => document.documentElement.style.setProperty('--size', `${v}px`);
$('sizeRange').value = pref('size') || 18;
applySize($('sizeRange').value);
$('sizeRange').oninput = (e) => { applySize(e.target.value); pref('size', e.target.value); };
$('showNotes').checked = pref('notes') !== 'off';
const applyNotes = () => document.body.classList.toggle('hide', !$('showNotes').checked);
$('showNotes').onchange = () => { applyNotes(); pref('notes', $('showNotes').checked ? 'on' : 'off'); };
applyNotes();

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'ArrowLeft') $('prev').click();
  if (e.key === 'ArrowRight') $('next').click();
});
// Left open overnight, the app moves on to the new day if you were on today.
let openedOn = iso(new Date());
document.addEventListener('visibilitychange', () => {
  const now = iso(new Date());
  if (document.hidden || now === openedOn) return;
  if (date === openedOn && !document.querySelector('dialog[open]')) show(now);
  openedOn = now;
});
/* ---------- Accounts ---------- */

// Without an account, progress is kept on this device. Signing in adds it to the account.
let user = null; // { name, admin, hasPassword } once signed in.

function marksHere() {
  try { return JSON.parse(pref('marks')) || {}; } catch { return {}; }
}
function keepHere(d, mark) {
  const marks = marksHere();
  if (mark.done.length) marks[d] = mark; else delete marks[d];
  pref('marks', JSON.stringify(marks));
}

/** The top right corner: "Sign in", or your initial. */
function setUser(next) {
  user = next;
  const who = $('who');
  who.className = user ? 'me' : 'in';
  who.textContent = user ? [...user.name][0].toUpperCase() : 'Sign in';
  who.ariaLabel = user ? `Your account, ${user.name}` : 'Sign in';
}
$('who').onclick = () => (user ? openAccount() : askToSignIn());

// The dialog has three uses. Each sends its name to the server as the way in.
const WAYS = {
  password: { title: 'Welcome back', why: 'Sign in to sync your progress on every device.', go: 'Sign in', hint: 'Forgot your password? Ask Cameron to reset it.', swap: 'New here? Create an account' },
  signup: { title: 'Daily Bible', why: 'Create an account to keep your progress on every device.', go: 'Create account', hint: 'At least 8 characters.', swap: 'Already have an account? Sign in' },
  setup: { title: 'Set up Daily Bible', why: 'Make the admin account, or reset its password. The code is DAILY_BIBLE_SETUP_CODE in Vercel.', go: 'Create account', hint: 'At least 8 characters.', swap: 'Sign in instead' },
};
let way = 'password';

function askToSignIn(why, next = 'password') {
  way = next;
  const setup = way === 'setup';
  $('signinTitle').textContent = WAYS[way].title;
  $('signinWhy').textContent = why || WAYS[way].why;
  $('codeRow').hidden = !setup;
  $('code').required = setup;
  $('password').autocomplete = way === 'password' ? 'current-password' : 'new-password';
  $('password').minLength = way === 'password' ? 0 : 8;
  $('signinHint').textContent = WAYS[way].hint;
  $('swap').textContent = WAYS[way].swap;
  $('signinGo').textContent = WAYS[way].go;
  $('signinError').textContent = '';
  $('firstTime').hidden = true;
  if (!$('signin').open) $('signin').showModal();
  if (!setup) api('account').then((a) => { $('firstTime').hidden = !a.needsAdmin || way === 'setup'; }, () => {});
}
$('swap').onclick = () => { askToSignIn('', way === 'password' ? 'signup' : 'password'); $('username').focus(); };
$('firstTime').onclick = () => askToSignIn('', 'setup');
$('guest').onclick = () => { pref('guest', 'yes'); $('signin').close(); };
$('signin').oncancel = () => pref('guest', 'yes');

/** After signing in, by any route. */
async function welcome(next, isNew) {
  setUser(next);
  forget('guest');
  pref('known', 'yes'); // From now on, this device is asked to sign in, not to sign up.
  if ($('signin').open) $('signin').close();
  const marks = marksHere();
  let note = isNew ? `Welcome, ${user.name}. Your account is ready.` : `Signed in as ${user.name}.`;
  if (Object.keys(marks).length) {
    try {
      await api('merge', { method: 'POST', body: { marks } });
      forget('marks');
      note += ' Your progress from this device was added.';
    } catch { note += ' Your progress from this device could not be added yet.'; }
  }
  await show(date || openedOn);
  toast(note);
  if (user?.reset) openAccount(); else if (!syncReminders()) offerReminders();
}

/** Runs a form's work with its button off, and puts any problem next to it. */
function onSubmit(form, errorBox, run) {
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    errorBox.textContent = '';
    button.disabled = true;
    try { await run(); } catch (error) { errorBox.textContent = error.message; } finally { button.disabled = false; }
  };
}

onSubmit($('signinForm'), $('signinError'), async () => {
  const isNew = way === 'signup';
  const result = await api('account', { method: 'POST', body: { way, code: $('code').value, username: $('username').value, password: $('password').value } });
  $('signinForm').reset();
  await welcome(result.user, isNew);
});

function openAccount() {
  $('accountName').textContent = user.name;
  $('openReaders').hidden = !user.admin;
  drawReminders();
  $('passwordTitle').textContent = user.hasPassword ? 'Change your password' : user.reset ? 'Choose a new password' : 'Set a password';
  $('passwordWhy').textContent = user.hasPassword ? 'This signs you out on your other devices.' : `Then you can sign in on any device as “${user.name}”, without a link.`;
  $('passwordFor').value = user.name;
  $('currentRow').hidden = !user.hasPassword;
  $('current').required = user.hasPassword;
  $('passwordForm').reset();
  $('passwordError').textContent = '';
  $('account').showModal();
}

onSubmit($('passwordForm'), $('passwordError'), async () => {
  await api('account', { method: 'PUT', body: { current: $('current').value, password: $('fresh').value } });
  Object.assign(user, { hasPassword: true, reset: false });
  $('account').close();
  toast('Password saved.');
});

$('signOut').onclick = async () => {
  try {
    await Promise.all(saving.values());
    await api('account', { method: 'DELETE', body: {} });
  } catch (error) { toast(error.message); return; }
  forget('at');
  $('account').close();
  setUser(null);
  await show(iso(new Date()));
  askToSignIn();
};

/* ---------- Reminders, and adding the app to a phone ---------- */

const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const onPhone = iPhone || /Android/.test(navigator.userAgent);
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const mustInstall = iPhone && !installed && !canPush; // iPhones allow notifications only from the Home Screen.
const BLOCKED = 'Notifications are blocked for Daily Bible. Allow them in your settings, then try again.';

let install = null; // Android's own way to add the app, when the browser offers it.
addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); install = event; });

/** 3 PM Central, on the reader's clock. */
function remindTime() {
  const at = new Date();
  at.setUTCHours(20, 0, 0, 0);
  if (Number(at.toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' })) !== 15) at.setUTCHours(21);
  return at.toLocaleTimeString('en-US', { hour: 'numeric', ...(at.getMinutes() && { minute: '2-digit' }) });
}

let ready = null; // Fetched before it is needed, so that a tap leads straight to the phone's question.
function prepare() {
  ready ??= (async () => {
    const [worker, { key }] = await Promise.all([navigator.serviceWorker.register('/daily-bible/sw.js'), api('reminders')]);
    const starting = worker.installing || worker.waiting;
    if (!worker.active && starting) await new Promise((done) => { starting.onstatechange = () => { if (starting.state === 'activated') done(); }; });
    return { worker, key };
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

const remindersOn = () => Boolean(user) && canPush && Notification.permission === 'granted' && pref('remind') === user.name;

async function saveDevice(hello) {
  const { worker, key } = await prepare();
  const options = { userVisibleOnly: true, applicationServerKey: key };
  let device;
  try { device = await worker.pushManager.subscribe(options); } catch (error) {
    // Subscribed earlier with another key. Start over.
    const old = await worker.pushManager.getSubscription();
    if (!old) throw error;
    await old.unsubscribe();
    device = await worker.pushManager.subscribe(options);
  }
  await api('reminders', { method: 'POST', body: { device, hello } });
}

async function turnOn() {
  const answer = await Notification.requestPermission(); // First, while the tap still counts.
  if (answer === 'denied') throw new Error(BLOCKED);
  if (answer !== 'granted') throw new Error('Choose Allow when your device asks.');
  const name = user.name;
  try { await saveDevice(true); } catch (error) {
    console.error(error);
    throw new Error(error.status ? error.message : 'Reminders could not be turned on. Try again.', { cause: error });
  }
  pref('remind', name);
}

async function turnOff() {
  const { worker } = await prepare();
  const device = await worker.pushManager.getSubscription();
  if (device) {
    await api('reminders', { method: 'DELETE', body: { device } });
    await device.unsubscribe();
  }
  forget('remind');
}

/** Keeps this device's address current, since browsers change it now and then. Returns whether reminders are on. */
function syncReminders() {
  if (!remindersOn()) return false;
  saveDevice(false).catch(() => {});
  return true;
}

const STEPS = {
  iPhone: ['Tap Share in your browser. If you don’t see it, tap ••• first.', 'Choose Add to Home Screen, then Add.', 'Open Daily Bible from your Home Screen and sign in.'],
  Android: ['Open your browser’s ⋮ menu.', 'Choose Add to Home screen, or Install app.', 'Open Daily Bible from its new icon.'],
};

/** Invites the reader to turn on reminders, or shows how to add the app. An iPhone needs that before it can remind. */
function openNudge(guide) {
  const left = day.readings.filter((_, i) => !day.mark.done.includes(i));
  const refs = left.length ? left : day.readings;
  $('pingTitle').textContent = refs.length === 1 ? 'One reading to go today' : refs.length === 4 ? 'Today’s readings are waiting' : `${['Two', 'Three'][refs.length - 2]} readings to go today`;
  $('pingText').textContent = refs.join(' · ');
  $('nudgeTitle').textContent = guide === 'install' ? 'Keep it one tap away' : 'Never miss a day';
  const promise = `If you haven’t finished by ${remindTime()}, we’ll send one gentle nudge. Finish early and you won’t hear a thing.`;
  $('nudgeWhy').textContent = guide === 'install' ? 'Add Daily Bible to your Home Screen, and it opens like any other app.' : mustInstall ? `${promise} On an iPhone or iPad, add the app to your Home Screen first.` : promise;
  const steps = guide === 'install' || guide === 'steps';
  const list = [...STEPS[iPhone ? 'iPhone' : 'Android']];
  if (iPhone && !installed && !canPush) list.push('Say yes when it offers reminders.');
  $('steps').replaceChildren(...list.map((text, i) => el('li', { className: `r${i}`, textContent: text })));
  if (iPhone && !user.hasPassword) $('steps').prepend(el('li', { className: 'first' }, 'You’ll sign in again there, so ', el('button', { type: 'button', textContent: 'set a password', onclick: () => { $('nudge').close(); openAccount(); $('fresh').focus(); } }), ' first.'));
  $('steps').hidden = !steps;
  $('nudge').classList.toggle('guide', steps);
  $('nudgeError').textContent = '';
  const oneTap = steps && install;
  $('nudgeYes').hidden = steps && !oneTap;
  $('nudgeYes').textContent = oneTap ? 'Add it now' : 'Yes, remind me';
  $('nudgeNo').textContent = steps ? 'Done' : 'Not now';
  $('nudgeYes').onclick = async () => {
    if (oneTap) { install.prompt(); install = null; $('nudge').close(); return; }
    if (mustInstall) { openNudge('steps'); return; }
    $('nudgeYes').disabled = true;
    $('nudgeError').textContent = '';
    try { await turnOn(); $('nudge').close(); toast('Reminders are on for this device.'); } catch (error) { $('nudgeError').textContent = error.message; } finally { $('nudgeYes').disabled = false; }
  };
  if (!$('nudge').open) $('nudge').showModal();
}

/** Asks once for each reader on each device. */
function offerReminders() {
  if (!user || !day || pref('offered') === user.name || document.querySelector('dialog[open]')) return;
  if (!mustInstall && (!canPush || Notification.permission === 'denied')) return;
  pref('offered', user.name);
  if (canPush) prepare().catch(() => {});
  openNudge();
}

function drawReminders() {
  $('remindRow').hidden = !canPush && !mustInstall;
  $('remind').checked = remindersOn();
  $('remindWhy').textContent = `On this device, around ${remindTime()}, if you haven’t finished`;
  $('openInstall').hidden = !onPhone || installed;
  if (canPush) prepare().catch(() => {});
}
$('remind').onchange = async () => {
  const on = $('remind').checked;
  if (mustInstall) { $('remind').checked = false; $('account').close(); openNudge('steps'); return; }
  $('remind').disabled = true;
  try {
    await (on ? turnOn() : turnOff());
    $('remindWhy').textContent = on ? 'On. A first notification is on its way.' : 'Off for this device.';
  } catch (error) { $('remindWhy').textContent = error.message; }
  $('remind').checked = remindersOn();
  $('remind').disabled = false;
};
$('openInstall').onclick = () => { $('account').close(); openNudge('install'); };

/* ---------- Managing readers ---------- */

const dayOf = (ms) => new Date(ms).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
let made = null; // The link just made: { id, url }. It is only ever shown once.

async function drawReaders() {
  const { readers } = await api('readers');
  $('readerList').replaceChildren(...readers.map(readerNode));
}

/** Runs an admin action, then redraws the list. */
async function manage(method, body) {
  $('readersError').textContent = '';
  try {
    const result = await api('readers', { method, body });
    made = result.link ? { id: result.link.slice(0, result.link.lastIndexOf('.')), url: `${location.origin}/daily-bible/invite#in=${encodeURIComponent(result.link)}` } : null;
    await drawReaders();
    return true;
  } catch (error) { $('readersError').textContent = error.message; return false; }
}

/** A button that asks once more before it acts. */
function carefully(label, sure, run) {
  let timer;
  const button = el('button', { type: 'button', textContent: label, onclick: () => {
    if (button.classList.contains('sure')) { clearTimeout(timer); run(); return; }
    button.classList.add('sure');
    button.textContent = sure;
    timer = setTimeout(() => { button.classList.remove('sure'); button.textContent = label; }, 5000);
  } });
  return button;
}

function readerNode(r) {
  const self = r.name === user.name;
  const facts = [r.seen ? `Last opened ${dayOf(r.seen)}` : 'Has not opened it yet', r.hasPassword ? 'has a password' : r.reset ? 'waiting to choose a new password' : '', r.linkUntil ? `login link works until ${dayOf(r.linkUntil)}` : ''].filter(Boolean).join(', ');
  const item = el('li', {}, el('b', { textContent: `${r.name}${self ? ' (you)' : ''}` }), el('p', { className: 'fine', textContent: `${facts}.` }));
  if (made?.id === r.id) {
    const field = el('input', { readOnly: true, value: made.url, ariaLabel: `Login link for ${r.name}`, onfocus: () => field.select() });
    const copy = el('button', { type: 'button', className: 'main', textContent: 'Copy', onclick: async () => {
      try { await navigator.clipboard.writeText(field.value); copy.textContent = 'Copied'; } catch { field.focus(); }
    } });
    const send = navigator.share ? [el('button', { type: 'button', textContent: 'Send', onclick: () => navigator.share({ title: 'Daily Bible', text: self ? undefined : `${r.name}, here is your link to Daily Bible.`, url: made.url }).catch(() => {}) })] : [];
    item.append(el('div', { className: 'join' }, field, copy, ...send),
      el('p', { className: 'fine', textContent: `Opening it signs a device in as ${self ? 'you' : r.name}${r.reset ? ' and asks for a new password' : ''}, so send it only to ${self ? 'yourself' : 'them'}. It works for 7 days, on any number of devices.` }));
  }
  const buttons = el('div', { className: 'acts' }, el('button', { type: 'button', textContent: r.linkUntil ? 'New login link' : 'Login link', title: r.linkUntil ? 'The old link stops working' : '', onclick: () => manage('PUT', { name: r.id, action: 'link' }) }));
  if (!self) {
    if (r.hasPassword) buttons.append(carefully('Reset password', 'Sign out and make a reset link?', () => manage('PUT', { name: r.id, action: 'reset' })));
    buttons.append(carefully('Lock out', 'Sign out and cancel password?', () => manage('PUT', { name: r.id, action: 'lock' })),
      carefully('Remove', 'Delete them and their progress?', () => manage('DELETE', { name: r.id })));
  }
  item.append(buttons);
  return item;
}

$('openReaders').onclick = async () => {
  made = null;
  $('account').close();
  $('readersError').textContent = '';
  $('readerList').replaceChildren(el('li', { className: 'status', textContent: 'Loading…' }));
  $('readers').showModal();
  try { await drawReaders(); } catch (error) { $('readerList').replaceChildren(); $('readersError').textContent = error.message; }
};
onSubmit($('addForm'), $('readersError'), async () => { if (await manage('POST', { name: $('addName').value })) $('addName').value = ''; });

/* ---------- Opening the page ---------- */

/** A login link ends in #in=…, which browsers never send to a server. It leaves the address bar right away. */
async function byLink() {
  const link = /^#in=(.+)$/.exec(location.hash)?.[1];
  const setup = location.hash === '#setup';
  if (!link && !setup) return false;
  history.replaceState(null, '', location.pathname);
  if (setup) { if (!day) await show(openedOn); askToSignIn('', 'setup'); return true; }
  try {
    await welcome((await api('account', { method: 'POST', body: { way: 'link', link: decodeURIComponent(link) } })).user);
  } catch (error) {
    if (!day) await show(openedOn);
    if (user) toast(error.message); else askToSignIn(error.message);
  }
  return true;
}
addEventListener('hashchange', byLink);
if (!(await byLink())) {
  await show(openedOn);
  if (day && user && !syncReminders()) offerReminders();
  if (day && !user && !pref('guest')) askToSignIn('', pref('known') ? 'password' : 'signup');
}
