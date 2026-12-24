import { fail, route } from '~/server/daily-bible/route.js';
import { cleanMark, parseDate } from '~/server/daily-bible/clean.js';
import schedule from '~/server/daily-bible/schedule.js';
import { get, set } from '~/server/daily-bible/store.js';

export default route(async (req, res) => {
  const { date, key } = parseDate(req.query.date);
  if (req.method === 'PUT') {
    if (!req.body?.mark) throw fail(400, 'Nothing to save.');
    await set('marks', date, cleanMark(req.body.mark));
    return res.status(200).json({ ok: true });
  }
  res.status(200).json({
    readings: schedule[key] ?? [],
    mark: (await get('marks', date)) ?? { done: [] },
  });
});
