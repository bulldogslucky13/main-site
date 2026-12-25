// Your own account. GET: who is signed in. POST: sign in or sign up. PUT: change password. DELETE: sign out.
import { changePassword, needsAdmin, setUp, shown, signIn, signInByLink, signOut, signUp, userOf } from '~/server/daily-bible/accounts.js';
import { fail, route } from '~/server/daily-bible/route.js';

const WAYS = { password: signIn, signup: signUp, link: signInByLink, setup: setUp };

export default route(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (req.method === 'GET') {
    const user = await userOf(req);
    return res.status(200).json({ user: shown(user), needsAdmin: !user && (await needsAdmin()) });
  }
  if (req.method === 'POST') {
    const way = Object.hasOwn(WAYS, body.way) && WAYS[body.way];
    if (!way) throw fail(400, 'Choose how to sign in.');
    return res.status(200).json({ user: shown(await way(req, res, body)) });
  }
  if (req.method === 'DELETE') {
    await signOut(req, res);
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'PUT') throw fail(405, 'That is not allowed.');
  const user = await userOf(req);
  if (!user) throw fail(401, 'Sign in to continue.');
  await changePassword(req, user, body);
  res.status(200).json({ ok: true });
});
