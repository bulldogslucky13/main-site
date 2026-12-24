// Adds progress kept on a device to the account that just signed in there. Nothing already marked is lost.
import { marksOf, userOf } from '~/server/daily-bible/accounts.js';
import { cleanMark, parseDate } from '~/server/daily-bible/clean.js';
import { fail, route } from '~/server/daily-bible/route.js';
import { all, set } from '~/server/daily-bible/store.js';

export default route(async (req, res) => {
  if (req.method !== 'POST') throw fail(405, 'Use POST.');
  const user = await userOf(req);
  if (!user) throw fail(401, 'Sign in to continue.');
  const given = Object.entries(req.body?.marks || {}).slice(0, 800).map(([date, mark]) => [parseDate(date).date, cleanMark(mark).done]);
  const saved = await all(marksOf(user));
  for (const [date, done] of given) {
    const before = saved[date]?.done || [];
    const both = cleanMark({ done: [...before, ...done] });
    if (both.done.length > before.length) await set(marksOf(user), date, both);
  }
  res.status(200).json({ ok: true });
});
