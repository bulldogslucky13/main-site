// Finds the Bible references in MacArthur's notes, such as "(Is. 63:2, 3; Lam. 1:15)", "(3:17–19)" and "(v. 9)".

/** Name: [chapters, ...short forms]. A short form may end in a period. */
const BOOKS = {
  Genesis: [50, 'Gen'], Exodus: [40, 'Ex', 'Exod'], Leviticus: [27, 'Lev'], Numbers: [36, 'Num'], Deuteronomy: [34, 'Deut'],
  Joshua: [24, 'Josh'], Judges: [21, 'Judg'], Ruth: [4], '1 Samuel': [31, '1 Sam'], '2 Samuel': [24, '2 Sam'],
  '1 Kings': [22, '1 Kin', '1 Kgs'], '2 Kings': [25, '2 Kin', '2 Kgs'], '1 Chronicles': [29, '1 Chr', '1 Chron'], '2 Chronicles': [36, '2 Chr', '2 Chron'],
  Ezra: [10], Nehemiah: [13, 'Neh'], Esther: [10, 'Esth'], Job: [42], Psalm: [150, 'Psalms', 'Pss', 'Ps'], Proverbs: [31, 'Prov'],
  Ecclesiastes: [12, 'Eccl', 'Eccles'], 'Song of Solomon': [8, 'Song of Songs', 'Song'], Isaiah: [66, 'Isa', 'Is.'], Jeremiah: [52, 'Jer'],
  Lamentations: [5, 'Lam'], Ezekiel: [48, 'Ezek'], Daniel: [12, 'Dan'], Hosea: [14, 'Hos'], Joel: [3], Amos: [9], Obadiah: [1, 'Obad'],
  Jonah: [4, 'Jon'], Micah: [7, 'Mic'], Nahum: [3, 'Nah'], Habakkuk: [3, 'Hab'], Zephaniah: [3, 'Zeph'], Haggai: [2, 'Hag'],
  Zechariah: [14, 'Zech'], Malachi: [4, 'Mal'], Matthew: [28, 'Matt'], Mark: [16], Luke: [24], John: [21], Acts: [28], Romans: [16, 'Rom'],
  '1 Corinthians': [16, '1 Cor'], '2 Corinthians': [13, '2 Cor'], Galatians: [6, 'Gal'], Ephesians: [6, 'Eph'], Philippians: [4, 'Phil'],
  Colossians: [4, 'Col'], '1 Thessalonians': [5, '1 Thess'], '2 Thessalonians': [3, '2 Thess'], '1 Timothy': [6, '1 Tim'], '2 Timothy': [4, '2 Tim'],
  Titus: [3], Philemon: [1, 'Philem'], Hebrews: [13, 'Heb'], James: [5], '1 Peter': [5, '1 Pet'], '2 Peter': [3, '2 Pet'],
  '1 John': [5], '2 John': [1], '3 John': [1], Jude: [1], Revelation: [22, 'Rev'],
};

const NAMES = new Map(Object.entries(BOOKS).flatMap(([book, [, ...short]]) => [book, ...short].map((name) => [name.replace('.', ''), book])));
const forms = Object.entries(BOOKS).flatMap(([book, [, ...short]]) => [book, ...short]).sort((a, b) => b.length - a.length);
const NAME = forms.map((f) => f.replace('.', '\\.').replaceAll(' ', '\\s+')).join('|');
const DASH = '\\s*[–—-]\\s*';
const START = new RegExp(
  `(?<![\\w])(?<name>${NAME})\\.?\\s*(?:(?<c1>\\d+)(?::(?<v1>\\d+))?|\\(\\s*(?<c2>\\d+):(?<v2>\\d+))` + // Is. 63:2, Ps. 2, Hebrews (10:38)
    '|\\b(?:vv?|[Vv]erses?)\\.?\\s*(?<v3>\\d+)' + // v. 9
    '|\\b(?:[Cc]haps?|[Cc]hapters?)\\.?\\s*(?<c4>\\d+)(?::(?<v4>\\d+))?' + // chap. 13
    '|(?<![\\d:.,/–-])(?<c5>\\d+):(?<v5>\\d+)', // 3:18, in the book being read
  'g',
);
const RANGE = new RegExp(`^[a-c]?${DASH}(?:(\\d+):)?(\\d+)(?![\\d:/])[a-c]?`);
const LIST = new RegExp(`^[a-c]?,\\s*(\\d+)(?![\\d:/])(?!\\s+(?:${NAME})\\b)`);
const MORE_CHAPTERS = new RegExp(`^\\s*[;,]\\s*(\\d+)(?![\\d:/])(?!\\s+(?:${NAME})\\b)`);
const JOINS = /^[\s;,]*(?:and|or|also|see|cf\.)?\s*$/;
const COUNTED = /^\s+(?:years?|months?|weeks?|days?|hours?|times|men|people)\b/;

/**
 * The references in a piece of text, in order: [{ start, end, ref: "Isaiah 63:2, 3" }].
 * `here` is the { book, chapter } under discussion. It gives "(3:18)" its book and "(v. 9)" its chapter. Without it those are left alone.
 */
export function findRefs(text, here = {}) {
  const found = [];
  let last = null; // The book and end of the reference before, so "Job 1:6; 2:1" stays in Job.
  START.lastIndex = 0;
  for (let m = START.exec(text); m; m = START.exec(text)) {
    const g = m.groups;
    let book = g.name ? NAMES.get(g.name.replace('.', '').replace(/\s+/g, ' ')) : here.book;
    if (g.c5 && last && JOINS.test(text.slice(last.end, m.index))) book = last.book;
    let chapter = +(g.c1 || g.c2 || g.c4 || g.c5 || here.chapter || 0);
    let verse = +(g.v1 || g.v2 || g.v3 || g.v4 || g.v5 || 0);
    const count = BOOKS[book]?.[0];
    if (count === 1 && g.c1 && !g.v1) [chapter, verse] = [1, chapter]; // "Jude 14"
    let end = START.lastIndex;
    const whole = !verse;
    if (!count || !chapter || chapter > count || verse > 176 || (whole && COUNTED.test(text.slice(end)))) continue;
    const start = g.c2 ? m.index + m[0].search(/\d+:\d+$/) : m.index;

    if (whole) {
      found.push({ start, end, ref: `${book} ${chapter}` });
      // "Zechariah 3, 4" is two chapters.
      for (let more = MORE_CHAPTERS.exec(text.slice(end)); more && +more[1] > chapter && +more[1] <= count && !COUNTED.test(text.slice(end + more[0].length)); more = MORE_CHAPTERS.exec(text.slice(end))) {
        chapter = +more[1];
        end += more[0].length;
        found.push({ start: end - more[1].length, end, ref: `${book} ${chapter}` });
      }
    } else {
      let ref = `${book} ${chapter}:${verse}`;
      let to = chapter;
      for (;;) {
        const rest = text.slice(end);
        const range = RANGE.exec(rest);
        if (range && (range[1] ? +range[1] > to && +range[1] <= count : +range[2] > verse)) {
          if (range[1]) to = +range[1];
          verse = +range[2];
          ref += `–${range[1] ? `${to}:` : ''}${verse}`;
          end += range[0].length;
          continue;
        }
        const list = LIST.exec(rest);
        if (!list || +list[1] <= verse || +list[1] > 176) break;
        verse = +list[1];
        ref += `, ${verse}`;
        end += list[0].length;
      }
      found.push({ start, end, ref });
    }
    last = { book, end };
    START.lastIndex = end;
  }
  return found;
}

/** What a day's question is about, from its title and then its answer: { book, chapter }. */
export function subjectOf(title, text = '') {
  const [first] = findRefs(title);
  const m = first && /^(.+) (\d+)(?::|$)/.exec(first.ref);
  if (m) return { book: m[1], chapter: +m[2] };
  const full = new RegExp(`\\b(${Object.keys(BOOKS).join('|')})\\b`);
  const name = full.exec(title) || full.exec(text);
  return name ? { book: name[1] } : {};
}

/**
 * True for a reference written the way findRefs writes them, and short enough to show in a card: at most one chapter, or
 * verses that run into the next one. That keeps well within the ESV limit of half a book.
 */
export function isShort(ref) {
  const m = /^([1-3]? ?[A-Za-z ]+) (\d+)(?::(\d{1,3}(?:–(?:(\d+):)?\d{1,3})?(?:, \d{1,3}(?:–\d{1,3})?)*))?$/.exec(ref);
  const count = m && Object.hasOwn(BOOKS, m[1]) && BOOKS[m[1]][0];
  if (!count || ref.length > 80 || +m[2] < 1 || +m[2] > count) return false;
  return !m[4] || (+m[4] === +m[2] + 1 && +m[4] <= count);
}
