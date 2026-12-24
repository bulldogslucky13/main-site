// ESV terms: https://api.esv.org/ (500 verses or half a book per query, do not store more than 500 verses,
// no more than half a book on one page, link to www.esv.org, never pass the text to an AI). Nothing is stored here.
import { fail } from './route.js';

/** The ESV text of a reference, live from esv.org. */
export async function esvText(ref) {
  const token = process.env.ESV_API_KEY_V2 || process.env.ESV_API_KEY;
  if (!token) throw fail(503, 'Add ESV_API_KEY to show the ESV text.');
  const params = new URLSearchParams({
    q: ref.replaceAll('–', '-'),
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
  return passages.join('\n\n');
}
