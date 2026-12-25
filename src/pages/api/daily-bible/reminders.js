// Reminders on this device. GET: the key a browser needs. POST: turn on. DELETE: turn off.
import { limit, sessionOf, userOf } from '~/server/daily-bible/accounts.js';
import { addDevice, publicKey, removeDevice } from '~/server/daily-bible/reminders.js';
import { fail, route } from '~/server/daily-bible/route.js';

export default route(async (req, res) => {
  const user = await userOf(req);
  if (!user) throw fail(401, 'Sign in to continue.');
  const { device, hello } = req.body && typeof req.body === 'object' ? req.body : {};
  if (req.method === 'GET') return res.status(200).json({ key: await publicKey() });
  if (req.method === 'POST') {
    if (hello) await limit(req, 'hello', 10);
    await addDevice(user, sessionOf(req), device, hello === true);
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'DELETE') throw fail(405, 'That is not allowed.');
  await removeDevice(user, device?.endpoint);
  res.status(200).json({ ok: true });
});
