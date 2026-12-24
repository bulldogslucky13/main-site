import { fail, route } from '~/server/daily-bible/route.js';
import { parseDate } from '~/server/daily-bible/clean.js';
import { feedFor } from '~/server/daily-bible/feed.js';

export default route(async (req, res) => {
  if (req.method !== 'GET') throw fail(405, 'Use GET.');
  res.status(200).json(await feedFor(parseDate(req.query.date).date));
});
