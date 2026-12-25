// The admin panel. GET: everyone. POST: add someone, with a login link. PUT: a new link, a password reset, or lock out. DELETE: remove.
import { addUser, idOf, listUsers, lockOut, makeLink, removeUser, resetPassword, userOf } from '~/server/daily-bible/accounts.js';
import { fail, route } from '~/server/daily-bible/route.js';

export default route(async (req, res) => {
  const me = await userOf(req);
  if (!me) throw fail(401, 'Sign in to continue.');
  if (!me.admin) throw fail(403, 'Only the admin can do that.');
  if (req.method === 'GET') return res.status(200).json({ readers: await listUsers() });
  const { name, action } = req.body && typeof req.body === 'object' ? req.body : {};
  if (req.method === 'POST') return res.status(200).json(await makeLink(await addUser(name)));
  const id = idOf(name);
  if (req.method === 'PUT' && action === 'link') return res.status(200).json(await makeLink(id));
  if (id === me.id) throw fail(400, 'You cannot do that to your own account.');
  if (req.method === 'PUT' && action === 'reset') return res.status(200).json(await resetPassword(id));
  if (req.method === 'PUT' && action === 'lock') await lockOut(id);
  else if (req.method === 'DELETE') await removeUser(id);
  else throw fail(400, 'That is not allowed.');
  res.status(200).json({ ok: true });
});
