import { route } from '~/server/daily-bible/route.js';
import { all } from '~/server/daily-bible/store.js';

export default route(async (req, res) => {
  const marks = await all('marks');
  res.setHeader('Content-Disposition', 'attachment; filename="daily-bible-backup.json"');
  res.status(200).json({ marks });
});
