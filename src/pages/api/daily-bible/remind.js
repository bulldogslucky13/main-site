// Sends the afternoon reminder. Vercel calls this twice a day (see vercel.json) and sends CRON_SECRET.
import { remind } from '~/server/daily-bible/reminders.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'Set CRON_SECRET to turn on reminders.' });
  if (req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'Not allowed.' });
  try {
    res.status(200).json(await remind());
  } catch (error) {
    console.error('[daily-bible] remind', error.message);
    res.status(502).json({ error: 'The reminders could not be sent.' });
  }
}
