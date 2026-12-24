import { marksOf, userOf } from '~/server/daily-bible/accounts.js';
import { fail, route } from '~/server/daily-bible/route.js';
import { all } from '~/server/daily-bible/store.js';

export default route(async (req, res) => {
  const user = await userOf(req);
  if (!user) throw fail(401, 'Sign in to continue.');
  const marks = await all(marksOf(user));
  res.setHeader('Content-Disposition', 'attachment; filename="daily-bible-backup.json"');
  res.status(200).json({ marks });
});
