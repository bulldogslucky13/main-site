// Readings are asked for one chapter at a time, which stays inside the ESV limits (see esv.js).
import { esvText } from '~/server/daily-bible/esv.js';
import { fail, route } from '~/server/daily-bible/route.js';
import { parseDate } from '~/server/daily-bible/clean.js';
import schedule from '~/server/daily-bible/schedule.js';
import { partsOf } from '~/server/daily-bible/parse.js';

export default route(async (req, res) => {
  const { key } = parseDate(req.query.date);
  const ref = schedule[key]?.[Number(req.query.i)];
  const part = ref && partsOf(ref)[Number(req.query.part || 0)];
  if (!part) throw fail(400, 'No reading there.');
  res.status(200).json({ ref: part.ref, text: await esvText(part.ref) });
});
