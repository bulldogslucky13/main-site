// Turns ESV plain text into blocks, and works out which block each note belongs under.

/** "Genesis 7:11" -> { book: "Genesis", chapter: 7, verse: 11 }. "Jude 3" counts as chapter 1. */
export function parseRef(ref) {
  const m = /^\s*(.+?)\s+(\d+)(?::(\d+))?/.exec(ref || '');
  if (!m) return null;
  const book = m[1].replace(/^Psalms$/i, 'Psalm').replace(/^Song of Songs$/i, 'Song of Solomon');
  return m[3] ? { book, chapter: +m[2], verse: +m[3] } : { book, chapter: 1, verse: +m[2] };
}

/** The end of a reading: "Genesis 7:1–8:22" -> { chapter: 8, verse: 22 } */
export function endOf(ref) {
  const start = parseRef(ref);
  const m = /[–-](?:(\d+):)?(\d+)$/.exec(ref);
  return m ? { chapter: m[1] ? +m[1] : start.chapter, verse: +m[2] } : start;
}

/**
 * A reading, one chapter at a time: "Habakkuk 1:1–3:19" -> chapters 1, 2 and 3, each with the ref to ask esv.org for.
 * Every reading is shown this way. It also keeps each request and each screen within half a book, as the ESV terms require.
 */
export function partsOf(ref) {
  const start = parseRef(ref);
  const end = endOf(ref);
  if (start.chapter === end.chapter) return [{ chapter: start.chapter, ref }];
  return Array.from({ length: end.chapter - start.chapter + 1 }, (_, n) => {
    const chapter = start.chapter + n;
    // esv.org stops at the end of the chapter when asked for a verse past it.
    const verses = n === 0 && start.verse > 1 ? `:${start.verse}-999` : chapter === end.chapter ? `:1-${end.verse}` : '';
    return { chapter, ref: `${start.book} ${chapter}${verses}` };
  });
}

/** Which part a note belongs in. A chapter outside the reading goes to the nearest part. */
export function partFor(parts, chapter) {
  const at = parts.findLastIndex((p) => p.chapter <= chapter);
  return Math.max(at, 0);
}

/** Blocks of { lines: [{ indent, parts: [{ verse } | { text }] }], verses: ["7:11"] } */
export function parsePassage(text, ref) {
  let { chapter } = parseRef(ref);
  let last = 0;
  const blocks = [];
  for (const raw of text.replace(/\r/g, '').replace(/\s*\(ESV\)\s*$/, '').split(/\n[ \t]*\n/)) {
    const rows = raw.split('\n').filter((l) => l.trim());
    if (!rows.length) continue;
    const base = Math.min(...rows.map((l) => l.search(/\S/)));
    const verses = [];
    const lines = rows.map((row) => {
      const parts = [];
      for (const piece of row.trim().split(/(\[\d+(?::\d+)?\])/)) {
        const m = /^\[(?:(\d+):)?(\d+)\]$/.exec(piece);
        if (m) {
          const verse = +m[2];
          if (m[1]) chapter = +m[1];
          else if (verse <= last) chapter += 1;
          last = verse;
          verses.push(`${chapter}:${verse}`);
          parts.push({ verse, chapter });
        } else if (piece) parts.push({ text: piece });
      }
      return { indent: Math.round((row.search(/\S/) - base) / 2), parts };
    });
    blocks.push({ lines, verses, poetry: rows.length > 1 });
  }
  return blocks;
}

/** Index of the block holding a verse, or the nearest one before it. -1 when it comes before everything. */
export function blockFor(blocks, chapter, verse) {
  let found = -1;
  blocks.forEach((block, i) => {
    if (block.verses.some((v) => {
      const [c, n] = v.split(':').map(Number);
      return c < chapter || (c === chapter && n <= verse);
    })) found = i;
  });
  return found;
}

/** False when esv.org sent less than the whole reading, which it does for more than half a book. */
export function isComplete(blocks, ref) {
  const verses = blocks.flatMap((b) => b.verses);
  const end = endOf(ref);
  const [c, v] = (verses.at(-1) || '0:0').split(':').map(Number);
  return c > end.chapter || (c === end.chapter && v >= end.verse);
}

export const inReading = (note, ref) => {
  const n = parseRef(note.ref);
  return Boolean(n) && n.book.toLowerCase() === parseRef(ref).book.toLowerCase();
};
