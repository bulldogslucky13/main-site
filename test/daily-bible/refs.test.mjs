import assert from 'node:assert/strict';
import test from 'node:test';
import { findRefs, isShort, subjectOf } from '~/server/daily-bible/refs.js';

const refs = (text, here) => findRefs(text, here).map((r) => r.ref);
const words = (text, here) => findRefs(text, here).map((r) => text.slice(r.start, r.end));
const rev = { book: 'Revelation', chapter: 13 };

test('named references, with lists, ranges and missing spaces', () => {
  assert.deepEqual(refs('a (Is. 63:2, 3; Lam.1:15; Joel 3:13). b'), ['Isaiah 63:2, 3', 'Lamentations 1:15', 'Joel 3:13']);
  assert.deepEqual(words('a (Is. 63:2, 3; Lam.1:15; Joel 3:13). b'), ['Is. 63:2, 3', 'Lam.1:15', 'Joel 3:13']);
  assert.deepEqual(refs('(1 Sam. 17:44; 1 Kin. 14:11; Ezek. 29:5; 39:4)'), ['1 Samuel 17:44', '1 Kings 14:11', 'Ezekiel 29:5', 'Ezekiel 39:4']);
  assert.deepEqual(refs('(Joel 3:1, 2, 12–17; Col. 1:22, 23;Heb. 3:12–14)'), ['Joel 3:1, 2, 12–17', 'Colossians 1:22, 23', 'Hebrews 3:12–14']);
  assert.deepEqual(refs('(2 Chr. 34:8–35:19; Jude 14, 15; 1 John 3:8; 2 John 7)'), ['2 Chronicles 34:8–35:19', 'Jude 1:14, 15', '1 John 3:8', '2 John 1:7']);
  assert.deepEqual(refs('from Zechariah 3, 4. Then (1 Sam. 16; Matt. 2:5)'), ['Zechariah 3', 'Zechariah 4', '1 Samuel 16', 'Matthew 2:5']);
});

test('short references use the book and chapter under discussion', () => {
  assert.deepEqual(refs('(vv. 12, 14; 17:8, 11; 2 Thess. 2:9) x (v.9; 20:2)', rev), ['Revelation 13:12, 14', 'Revelation 17:8, 11', '2 Thessalonians 2:9', 'Revelation 13:9', 'Revelation 20:2']);
  assert.deepEqual(refs('(see chap. 13) and (Job 1:6; 2:1). Later (2:1)', rev), ['Revelation 13', 'Job 1:6', 'Job 2:1', 'Revelation 2:1']);
  assert.deepEqual(refs('the writer of Hebrews (10:38), they (1:12–2:1)', { book: 'Habakkuk', chapter: 2 }), ['Hebrews 10:38', 'Habakkuk 1:12–2:1']);
  assert.deepEqual(refs('the context of 5:3, 4 is made clear', { book: 'Micah' }), ['Micah 5:3, 4']);
  assert.deepEqual(refs('(3:18) and (v. 9)'), []);
});

test('other numbers are left alone', () => {
  assert.deepEqual(refs('In 701 B.C. (ca. 669–633 B.C.), 3 1/2 years, 1) is 2) not, 666. In v. 3, John saw 10 horns; 99:1. Exodus 40 years', rev), ['Revelation 13:3']);
  assert.deepEqual(refs('What it Is 5:2', {}), []);
});

test('a question is about the passage or book in its title', () => {
  assert.deepEqual(subjectOf('Is the Bethlehem of Micah 5:2–4 the birthplace of Christ?'), { book: 'Micah', chapter: 5 });
  assert.deepEqual(subjectOf('Who are the “two witnesses” of Revelation 11?'), { book: 'Revelation', chapter: 11 });
  assert.deepEqual(subjectOf('Who was Habakkuk, and where did his questions take him?'), { book: 'Habakkuk' });
});

test('only short, well-formed references can be asked for', () => {
  for (const ref of ['Isaiah 63:2, 3', 'Habakkuk 1:12–2:1', 'Psalm 119', 'Joel 3:1, 2, 12–17', 'Jude 1:14, 15']) assert.ok(isShort(ref), ref);
  for (const ref of ['Genesis 1:1–50:26', 'Joel 4', 'Genesis', 'constructor 1', 'Genesis 1:1; Exodus 1', 'Genesis 1&x=1', '']) assert.ok(!isShort(ref), ref);
});
