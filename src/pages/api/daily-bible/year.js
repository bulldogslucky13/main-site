import { marksOf, userOf } from '~/server/daily-bible/accounts.js';
import { route } from '~/server/daily-bible/route.js';
import { all } from '~/server/daily-bible/store.js';

export default route(async (req, res) => {
  const year = String(req.query.y || '').slice(0, 4);
  const user = await userOf(req);
  const done = {};
  for (const [date, mark] of Object.entries(user ? await all(marksOf(user)) : {})) {
    if (date.startsWith(`${year}-`) && mark.done.length) done[date.slice(5)] = mark.done;
  }
  res.status(200).json({ done });
});
