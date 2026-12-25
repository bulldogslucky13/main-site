# Daily Bible

A personal daily reader at `/daily-bible`: the MacArthur Daily Bible's schedule, the ESV text, and MacArthur's notes from Grace to You.

**This repo is public.** Never commit saved notes, progress, accounts or login links. The notes are © Thomas Nelson and the app is for personal use.

## Where things are

- `public/daily-bible/`: the page itself, in plain JavaScript with no build step
- `src/pages/api/daily-bible/`: API routes
- `src/server/daily-bible/`: storage, the notes feed and the schedule
- `test/daily-bible/`: tests, run with `npm test`

## Run it

Put an ESV key in `.env.local` (see `.env.example`), run `npm run dev`, and open http://localhost:3000/daily-bible. With the Upstash values set, local runs share the live site's accounts and progress.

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

## Accounts

- Signed out, the page works in full and keeps progress on that device only. Signing in adds it to the account.
- **First admin:** set `DAILY_BIBLE_SETUP_CODE`, open `/daily-bible#setup`, and enter the code. That account takes over the progress from before there were accounts. The same page later resets a forgotten admin password.
- **Everyone else** makes their own account with a username and password, no email. New accounts are limited to 10 per 15 minutes for each address (online only).
- **Invites:** the admin can also add people under the initial at the top right, then Manage readers, and sends the login link. A link works for 7 days on any number of devices. A new one replaces it, but does not sign anyone out.
- **Reset password** signs a reader out everywhere and makes a login link that asks them for a new password. There is no reset by email.
- **Lock out** signs a reader out everywhere and cancels their password and link. **Remove** also deletes their progress.
- Passwords are stored as scrypt hashes, and sessions and links as hashes of random tokens. Tries are limited to 10 passwords per 15 minutes for each address (online only).

## Reminders

- Readers with an account can turn on one reminder on each device, up to 10 devices. The app offers it once after signing up or in, and it stays in the account panel.
- `/api/daily-bible/remind` sends it at about 3 PM Central, only to readers who have not finished the day. Vercel calls it at 20:00 and 21:00 UTC because of daylight saving time, and it does nothing before 3 PM or for anyone already reminded that day. On Vercel's free plan it can arrive any time within the hour.
- A device's reminders belong to its sign-in. Signing out, a lock out, a password reset or removal stops them.
- iPhones and iPads allow notifications only after the app is added to the Home Screen, so the app shows how.
- The keys that sign the notifications are made on first use and kept in storage (`push-keys`). Nothing needs setting up. If they are lost, each device signs up again the next time it opens the app.

## Sharing

`/daily-bible` and login links (`/daily-bible/invite#in=…`) each have their own preview title and image, `share.png` and `invite.png`. The invite page only forwards to the app. The token stays after the `#`, so it never reaches a server or a preview service. Previews use the images on the live site, so they show only once those are deployed.

## Cross references

`public/daily-bible/refs.js` finds the Bible references in MacArthur's notes. Hovering or tapping one opens a card with the ESV verses (`/api/daily-bible/verses`). References longer than about a chapter link to esv.org instead, to stay within the ESV limits.

## Online

Set these in Vercel: an ESV key, `CRON_SECRET`, `DAILY_BIBLE_SETUP_CODE`, and the Upstash values (Vercel's Upstash integration adds them as `KV_REST_API_URL` and `KV_REST_API_TOKEN`). Anyone with the address can read the page, but progress needs an account. Search engines are told to skip it.

## ESV terms

The text comes live from api.esv.org and is never stored. It must stay non-commercial, link to www.esv.org, and never be sent to an AI. No request and no page may hold more than half a book (one- and two-chapter books may be requested whole), so the app shows every reading one chapter at a time.
