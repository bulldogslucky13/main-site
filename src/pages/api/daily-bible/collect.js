// Saves the days now in Grace to You's feed. Vercel calls this once a day (see vercel.json) and sends CRON_SECRET.
import { collect } from '~/server/daily-bible/feed.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'Set CRON_SECRET to turn on the daily job.' });
  if (req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'Not allowed.' });
  try {
    res.status(200).json(await collect());
  } catch (error) {
    console.error('[daily-bible] collect', error.message);
    res.status(502).json({ error: 'The notes could not be saved.' });
  }
}
