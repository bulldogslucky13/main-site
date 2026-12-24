import { marksOf, shown, touch, userOf } from '~/server/daily-bible/accounts.js';
import { cleanMark, parseDate } from '~/server/daily-bible/clean.js';
import { fail, route } from '~/server/daily-bible/route.js';
import schedule from '~/server/daily-bible/schedule.js';
import { get, set } from '~/server/daily-bible/store.js';

/** Without an account, the reading still shows, and the page keeps progress on that device. */
export default route(async (req, res) => {
  const { date, key } = parseDate(req.query.date);
  const user = await userOf(req);
  if (req.method === 'PUT') {
    if (!user) throw fail(401, 'Sign in to continue.');
    if (!req.body?.mark) throw fail(400, 'Nothing to save.');
    await set(marksOf(user), date, cleanMark(req.body.mark));
    return res.status(200).json({ ok: true });
  }
  if (user) await touch(user);
  res.status(200).json({
    readings: schedule[key] ?? [],
    mark: (user && (await get(marksOf(user), date))) ?? { done: [] },
    user: shown(user),
  });
});
