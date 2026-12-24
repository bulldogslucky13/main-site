// ESV terms: https://api.esv.org/ (500 verses or half a book per query, do not store more than 500 verses,
// no more than half a book on one page, link to www.esv.org, never pass the text to an AI). Nothing is stored here.
// Readings are asked for one chapter at a time, which stays inside those limits.
import { fail, route } from '~/server/daily-bible/route.js';
import { parseDate } from '~/server/daily-bible/clean.js';
import schedule from '~/server/daily-bible/schedule.js';
import { partsOf } from '~/server/daily-bible/parse.js';

export default route(async (req, res) => {
  const { key } = parseDate(req.query.date);
  const ref = schedule[key]?.[Number(req.query.i)];
  const part = ref && partsOf(ref)[Number(req.query.part || 0)];
  if (!part) throw fail(400, 'No reading there.');
  const token = process.env.ESV_API_KEY_V2 || process.env.ESV_API_KEY;
  if (!token) throw fail(503, 'Add ESV_API_KEY to show the ESV text.');
  const params = new URLSearchParams({
    q: part.ref.replaceAll('–', '-'),
    'include-passage-references': 'false',
    'include-verse-numbers': 'true',
    'include-first-verse-numbers': 'true',
    'include-footnotes': 'false',
    'include-footnote-body': 'false',
    'include-headings': 'false',
    'include-short-copyright': 'false',
    'include-copyright': 'false',
    'include-passage-horizontal-lines': 'false',
    'include-heading-horizontal-lines': 'false',
    'include-selahs': 'true',
    'indent-using': 'space',
    'indent-paragraphs': '0',
    'line-length': '0',
  });
  let response;
  try {
    response = await fetch(`https://api.esv.org/v3/passage/text/?${params}`, {
      headers: { Authorization: `Token ${token}` },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw fail(502, 'esv.org did not answer. Try again.');
  }
  if (response.status === 401 || response.status === 403) throw fail(502, 'esv.org did not accept the API key.');
  if (response.status === 429) throw fail(429, 'esv.org is limiting requests. Wait a minute.');
  if (!response.ok) throw fail(502, 'esv.org had a problem. Try again.');
  const { passages } = await response.json();
  if (!passages?.length) throw fail(502, 'esv.org returned no text for this reading.');
  res.status(200).json({ ref: part.ref, text: passages.join('\n\n') });
});
