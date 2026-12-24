import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDay, parseFeed, pick } from '~/server/daily-bible/feed.js';
import schedule from '~/server/daily-bible/schedule.js';
import { blockFor, endOf, isComplete, parsePassage, parseRef, partFor, partsOf } from '~/server/daily-bible/parse.js';

test('schedule covers 365 days with four readings that parse', () => {
  assert.equal(Object.keys(schedule).length, 365);
  for (const refs of Object.values(schedule)) {
    assert.equal(refs.length, 4);
    for (const ref of refs) assert.ok(parseRef(ref) && endOf(ref).verse > 0, ref);
  }
  assert.deepEqual(schedule['01-04'], ['Genesis 7:1–8:22', 'Psalm 3:1–4', 'Proverbs 1:20–22', 'Matthew 4:1–25']);
});

test('verses are tracked across a chapter break, marked or not', () => {
  for (const marker of ['[8:1]', '[1]']) {
    const blocks = parsePassage(`[1] a [2] b\n\n[24] c\n\n${marker} d [2] e\n\n[22] f (ESV)`, 'Genesis 7:1–8:22');
    assert.deepEqual(blocks.map((b) => b.verses), [['7:1', '7:2'], ['7:24'], ['8:1', '8:2'], ['8:22']]);
    assert.equal(blockFor(blocks, 7, 11), 0);
    assert.equal(blockFor(blocks, 8, 1), 2);
    assert.ok(isComplete(blocks, 'Genesis 7:1–8:22'));
  }
});

test('poetry keeps its indents, and short answers are noticed', () => {
  const blocks = parsePassage('    [1] O LORD, x\n        y\n    [2] z', 'Psalm 3:1–4');
  assert.deepEqual(blocks[0].lines.map((l) => l.indent), [0, 2, 0]);
  assert.ok(!isComplete(blocks, 'Psalm 3:1–4'));
});

test('one-chapter and one-verse readings', () => {
  assert.deepEqual(parseRef('Jude 3'), { book: 'Jude', chapter: 1, verse: 3 });
  assert.deepEqual(endOf('Jude 1–25'), { chapter: 1, verse: 25 });
  assert.deepEqual(endOf('Proverbs 10:8'), { book: 'Proverbs', chapter: 10, verse: 8 });
  assert.ok(isComplete(parsePassage('[8] a', 'Proverbs 10:8'), 'Proverbs 10:8'));
});

const paragraph = `<p><strong>Reading for Today:</strong></p><ul><li>Micah 1:1&ndash;3:12</li></ul><p><strong>Notes:</strong></p>
<p><strong>Micah</strong> <strong>2:4 made </strong><strong><em>up </em></strong><strong>phrase. </strong>First &amp; text (v. 3). <strong>second phrase. </strong>More.</p>
<p>A second paragraph.</p>
<p><strong>1 John 3:1, 2 another.</strong> Text.</p><hr />
<p><strong>DAY 9: Is this a question?</strong></p><p>One.</p><p>Two.</p><p><br><span>From <i>The MacArthur Daily Bible</i> Copyright</span></p><ul><li>Ad</li></ul>`;
const item = (when, body) => `<item><title>x</title><pubDate>${when} 00:00:00 -0800</pubDate><description><![CDATA[${body}]]></description></item>`;

test('feed notes become in-line notes and a question, without the credits and links', () => {
  assert.deepEqual(parseDay(paragraph), {
    notes: [
      { ref: 'Micah 2:4', heading: 'made up phrase.', text: 'First & text (v. 3).\n**second phrase.** More.\nA second paragraph.' },
      { ref: '1 John 3:1, 2', heading: 'another.', text: 'Text.' },
    ],
    qa: { title: 'Is this a question?', text: 'One.\n\nTwo.' },
  });
});

test('days outside the feed come back empty with the range it holds', () => {
  const days = parseFeed(item('Fri, 01 Jan 2027', paragraph) + item('Thu, 31 Dec 2026', paragraph) + item('Wed, 30 Dec 2026', '<p>nothing</p>'));
  assert.deepEqual([...days.keys()], ['2027-01-01', '2026-12-31']);
  assert.deepEqual(pick(days, '2027-01-04'), { notes: null, first: '2026-12-31', last: '2027-01-01' });
  assert.equal(pick(days, '2026-12-20').notes, null);
  assert.ok(pick(days, '2027-01-01').notes.qa);
  assert.ok(pick(days, '2025-12-31').notes.qa, 'same day in another year');
});

test('every reading splits into chapters that stay in order', () => {
  assert.deepEqual(partsOf('Habakkuk 1:1–3:19').map((p) => p.ref), ['Habakkuk 1', 'Habakkuk 2', 'Habakkuk 3:1-19']);
  assert.deepEqual(partsOf('Proverbs 16:33–17:1').map((p) => p.ref), ['Proverbs 16:33-999', 'Proverbs 17:1-1']);
  assert.deepEqual(partsOf('Jude 1–25'), [{ chapter: 1, ref: 'Jude 1–25' }]);
  assert.deepEqual(partsOf('Psalm 146:1–10'), [{ chapter: 146, ref: 'Psalm 146:1–10' }]);
  for (const ref of Object.values(schedule).flat()) {
    const parts = partsOf(ref);
    assert.equal(parts[0].chapter, parseRef(ref).chapter, ref);
    assert.equal(parts.at(-1).chapter, endOf(ref).chapter, ref);
  }
});

test('notes go to their own chapter, or the nearest one', () => {
  const parts = partsOf('Nahum 1:1–3:19');
  assert.deepEqual([1, 3, 9].map((c) => partFor(parts, c)), [0, 2, 2]);
  assert.equal(partFor(partsOf('Genesis 7:1–8:22'), 2), 0);
});
