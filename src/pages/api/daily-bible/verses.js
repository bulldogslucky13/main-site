// The verses behind one of MacArthur's cross references. Only short references are allowed (see isShort).
import { esvText } from '~/server/daily-bible/esv.js';
import { isShort } from '~/server/daily-bible/refs.js';
import { fail, route } from '~/server/daily-bible/route.js';

export default route(async (req, res) => {
  if (req.method !== 'GET') throw fail(405, 'Use GET.');
  const ref = String(req.query.ref || '');
  if (!isShort(ref)) throw fail(400, 'That reference is not valid.');
  res.status(200).json({ ref, text: await esvText(ref) });
});
