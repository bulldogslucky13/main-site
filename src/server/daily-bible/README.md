# Daily Bible

A personal daily reader at `/daily-bible`: the MacArthur Daily Bible's schedule, the ESV text, and MacArthur's notes from Grace to You.

**This repo is public.** Never commit saved notes, or progress. The notes are © Thomas Nelson and the app is for personal use.

## Where things are

- `public/daily-bible/`: the page itself, in plain JavaScript with no build step
- `src/pages/api/daily-bible/`: API routes
- `src/server/daily-bible/`: storage, the notes feed and the schedule
- `test/daily-bible/`: tests, run with `npm test`

## Run it

Put an ESV key in `.env.local` (see `.env.example`), run `npm run dev`, and open http://localhost:3000/daily-bible. With the Upstash values set, local runs share the live site's progress.

## MacArthur's notes

The app gets MacArthur's in-line notes and daily question from [Grace to You's feed](https://feeds.gty.org/GTYDailyBible). No key is needed.

- The feed holds about five days: today and the few before it. The app saves each day, so you can read it later when you are behind.
- Saving happens once a day online (`/api/daily-bible/collect`, run by Vercel), and whenever you open a day. A day is missed only if nothing runs for about five days.
- The book repeats every year, so after a full year every day is saved.
- A day that is not saved still shows Scripture and says when its notes will come around.
- Feed notes come from the 2003 edition and quote the NKJV.
- Saved notes sit beside your progress in the store. The backup holds progress only.

## Reading

- Long readings go one chapter at a time. Tap the folded page corner, swipe, or use the tabs.
- Scrolling past the ribbon at the end of a reading marks it read. Tap the ribbon to do it yourself, or **Undo** to take it back. A quick flick past does not count.

## Cross references

`public/daily-bible/refs.js` finds the Bible references in MacArthur's notes. Hovering or tapping one opens a card with the ESV verses (`/api/daily-bible/verses`). References longer than about a chapter link to esv.org instead, to stay within the ESV limits.

## Online

Set these in Vercel: an ESV key, `CRON_SECRET`, and the Upstash values (Vercel's Upstash integration adds them as `KV_REST_API_URL` and `KV_REST_API_TOKEN`). There is no sign-in: anyone with the address can read the page and change the progress. Search engines are told to skip it. On a phone, open the page, then Share > Add to Home Screen.

## ESV terms

The text comes live from api.esv.org and is never stored. It must stay non-commercial, link to www.esv.org, and never be sent to an AI. No request and no page may hold more than half a book (one- and two-chapter books may be requested whole), so the app shows every reading one chapter at a time.
