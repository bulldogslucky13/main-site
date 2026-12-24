/** Wraps an API route: nothing is cached, and errors come back as a short message. There is no sign-in: anyone with the address can use it. */
export function route(handler) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    try {
      await handler(req, res);
    } catch (error) {
      console.error('[daily-bible]', error.message);
      res.status(error.status || 500).json({ error: error.status ? error.message : 'Something went wrong. Try again.' });
    }
  };
}

export const fail = (status, message) => Object.assign(new Error(message), { status });
