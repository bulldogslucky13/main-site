// Accounts. Passwords are kept only as scrypt hashes, and sessions and login links only as hashes of their tokens.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { fail } from './route.js';
import { add, all, allow, drop, get, remove, set } from './store.js';

const DAY = 864e5;
const SESSION_DAYS = 365;
const LINK_DAYS = 7;
const COOKIE = 'db_in';
const derive = promisify(scrypt);
const sha = (text) => createHash('sha256').update(String(text)).digest('hex');
const same = (a, b) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));

export const idOf = (name) => String(name || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
export const marksOf = (user) => `marks:${user.id}`;

async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const key = await derive(password.normalize('NFC'), salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 26 });
  return `${salt}:${key.toString('hex')}`;
}
async function passwordFits(password, stored) {
  // Someone who does not exist takes as long as someone who does.
  const [salt] = (stored || 'none:').split(':');
  const hash = await hashPassword(String(password || '').slice(0, 200), salt);
  return Boolean(stored) && same(hash, stored);
}
function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 8) throw fail(400, 'Use at least 8 characters for the password.');
  if (password.length > 200) throw fail(400, 'That password is too long.');
  return password;
}

/** What the page may know about the person signed in. */
export const shown = (user) => (user ? { name: user.name, admin: Boolean(user.admin), hasPassword: Boolean(user.password), ...(user.reset && { reset: true }) } : null);

/* ---------- Sessions ---------- */

const attributes = () => `Path=/api/daily-bible; HttpOnly; SameSite=Strict${process.env.NODE_ENV === 'development' ? '' : '; Secure'}`;
const tokenIn = (req) => new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]{43})(?:;|$)`).exec(req.headers.cookie || '')?.[1];

export const sessionOf = (req) => sha(tokenIn(req));

export async function userOf(req) {
  const token = tokenIn(req);
  const session = token && (await get('sessions', sha(token)));
  if (!session || session.expires < Date.now()) return null;
  const user = await get('users', session.user);
  return user && { ...user, id: session.user };
}

async function endSessions(which) {
  for (const [key, session] of Object.entries(await all('sessions'))) if (session.expires < Date.now() || which(session, key)) await remove('sessions', key);
}

async function startSession(res, id) {
  await endSessions(() => false); // Clears out the expired ones.
  const token = randomBytes(32).toString('base64url');
  await set('sessions', sha(token), { user: id, expires: Date.now() + SESSION_DAYS * DAY });
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Max-Age=${SESSION_DAYS * 86400}; ${attributes()}`);
  return { ...(await get('users', id)), id };
}

export async function signOut(req, res) {
  const token = tokenIn(req);
  if (token) await remove('sessions', sha(token));
  res.setHeader('Set-Cookie', `${COOKIE}=; Max-Age=0; ${attributes()}`);
}

/* ---------- Signing in ---------- */

export async function limit(req, what, tries) {
  const ip = String(req.headers['x-forwarded-for'] || 'local').split(',')[0].trim();
  if (!(await allow(`${what}:${ip}`, tries))) throw fail(429, 'Too many tries. Wait 15 minutes.');
}

export async function signIn(req, res, { username, password }) {
  await limit(req, 'password', 10);
  const id = idOf(username);
  const user = id && (await get('users', id));
  if (!(await passwordFits(password, user?.password))) throw fail(401, 'That username and password do not match.');
  return startSession(res, id);
}

/** Anyone can make their own account. There is no email, so the admin resets forgotten passwords. */
export async function signUp(req, res, { username, password }) {
  await limit(req, 'signup', 10);
  checkPassword(password);
  return startSession(res, await addUser(username, { password: await hashPassword(password) }));
}

/** A login link holds "<user>.<token>". It works on any number of devices until it expires or a newer one replaces it. */
export async function signInByLink(req, res, { link }) {
  await limit(req, 'link', 30);
  const at = String(link || '').lastIndexOf('.');
  const id = String(link || '').slice(0, Math.max(at, 0));
  const saved = id && (await get('links', id));
  if (!saved || saved.expires < Date.now() || !same(sha(link.slice(at + 1)), saved.hash) || !(await get('users', id))) {
    throw fail(401, 'This login link has expired or been replaced. Ask for a new one.');
  }
  return startSession(res, id);
}

export async function makeLink(id) {
  if (!(await get('users', id))) throw fail(404, 'That reader does not exist.');
  const token = randomBytes(32).toString('base64url');
  const expires = Date.now() + LINK_DAYS * DAY;
  await set('links', id, { hash: sha(token), expires });
  return { link: `${id}.${token}`, expires };
}

/* ---------- Setting up ---------- */

const admins = (users) => Object.entries(users).filter(([, u]) => u.admin).map(([id]) => id);
export const needsAdmin = async () => admins(await all('users')).length === 0;

/**
 * Makes the first admin, using DAILY_BIBLE_SETUP_CODE. Later the same code only resets the password of an existing
 * admin, in case it is forgotten. The first admin takes over the progress saved before there were accounts.
 */
export async function setUp(req, res, { code, username, password }) {
  await limit(req, 'setup', 10);
  const real = process.env.DAILY_BIBLE_SETUP_CODE;
  if (!real) throw fail(503, 'Set DAILY_BIBLE_SETUP_CODE first.');
  if (!same(code || '', real)) throw fail(401, 'That setup code is not right.');
  checkPassword(password);
  const existing = admins(await all('users'));
  const id = idOf(username);
  if (existing.length && !existing.includes(id)) throw fail(409, 'There is already an admin. Use that username to reset its password.');
  if (existing.length) {
    await set('users', id, { ...(await get('users', id)), password: await hashPassword(password) });
    await endSessions((s) => s.user === id);
  } else {
    await addUser(username, { admin: true, password: await hashPassword(password) });
    for (const [date, mark] of Object.entries(await all('marks'))) await set(`marks:${id}`, date, mark);
  }
  return startSession(res, id);
}

/* ---------- Managing accounts ---------- */

export async function addUser(username, more = {}) {
  const name = String(username || '').normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ._'’-]{0,29}$/u.test(name)) throw fail(400, 'Start the username with a letter or number. After that, spaces, dots, dashes and apostrophes are fine, up to 30 characters.');
  const id = idOf(name);
  if (!(await add('users', id, { name, created: Date.now(), ...more }))) throw fail(409, `The username ${name} is taken.`);
  return id;
}

export async function changePassword(req, user, { current, password }) {
  await limit(req, 'password', 10);
  if (user.password && !(await passwordFits(current, user.password))) throw fail(401, 'Your current password is not right.');
  checkPassword(password);
  const { id, ...kept } = user;
  await set('users', id, { ...kept, reset: undefined, password: await hashPassword(password) });
  const here = sessionOf(req);
  await endSessions((s, key) => s.user === id && key !== here);
}

/** Notes when someone last opened the app. Kept apart from the account, so it can never undo a change made there. */
export const touch = (user) => set('seen', user.id, Date.now());

export async function listUsers() {
  const [links, seen] = [await all('links'), await all('seen')];
  return Object.entries(await all('users'))
    .sort(([, a], [, b]) => a.created - b.created)
    .map(([id, u]) => ({ id, ...shown(u), seen: seen[id] || null, linkUntil: links[id]?.expires > Date.now() ? links[id].expires : null }));
}

/** Signs a reader out everywhere and cancels their password and login link. Their progress stays. */
export async function lockOut(id, more = {}) {
  const user = await get('users', id);
  if (!user) throw fail(404, 'That reader does not exist.');
  await set('users', id, { ...user, password: null, ...more });
  await remove('links', id);
  await endSessions((s) => s.user === id);
}

/** Locks a reader out, then makes a link that lets them back in to choose a new password. */
export async function resetPassword(id) {
  await lockOut(id, { reset: true });
  return makeLink(id);
}

export async function removeUser(id) {
  await lockOut(id);
  await remove('users', id);
  await remove('seen', id);
  await remove('reminded', id);
  await drop(`marks:${id}`);
}
