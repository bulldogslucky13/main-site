---
name: add-portfolio-work
description: Add a new piece of web work (a product, app, site or interactive page Cameron built) to the portfolio home page at cameronbristol.xyz - the "Selected work" row, the "On screen" figure with its wide and phone screenshots, the copy, and the pull request. Use this whenever Cameron asks to add, feature, show off or list a project on his portfolio, site or home page; says something he built "should be on the portfolio"; or asks to update or replace the screenshots or blurb of a work that is already there. Use it even when he only names the project ("put Holy Nudge on my site").
---

# Add a work to the portfolio

The home page shows each web work in up to two places, both driven by one file,
`src/client/domains/portfolio/home-page/content.ts`:

- **Selected work** (`projects[]`, drawn by `components/work-section.tsx`): a text row with name, year, role, a
  short body and tags.
- **On screen** (`screens[]`, drawn by `components/screens-section.tsx`): a wide screenshot in a drawn browser
  window with a phone screenshot overlapping it, and a blurb.

Adding a work is mostly data and two images. Component files change only when the work earns its own motion (see
"Signature motion").

This skill covers web work. Slide decks live on the "slides desk" (`prints[]`) and follow a different pattern; if
Cameron asks for one of those, say so and work from `components/slides-section.tsx` instead.

## 1. Learn the work

Before writing a word, find out what the thing is. Read the product's README and enough of its code to know what
it does and what it is built with, and open the live site if there is one. Copy that is guessed reads as generic,
and this page's whole argument is that the work is specific.

Ask Cameron only for what you cannot find: where the work lives (repo path, live URL), the year, and his role
("Design & build", "Co-creator", "Engineer" are the ones in use).

## 2. Start from the latest main

Work in a fresh worktree on a new branch cut from `origin/main` (fetch first). Do not build on whatever the main
checkout has checked out: it is often a stale feature branch with uncommitted edits, and those are Cameron's.

Run `npm install` in the worktree. Node is pinned in `.nvmrc`.

## 3. Capture two screenshots

| File | Exact size | How to get it |
| --- | --- | --- |
| `public/work/web/<slug>-wide.jpg` | 1600x1000 | 1280x800 viewport at 1.25x, or 1600x1000 at 1x |
| `public/work/web/<slug>-phone.jpg` | 780x1688 | 390x844 viewport at 2x |

The sizes are fixed because `screens-section.tsx` hard-codes them (`WIDE`, `PHONE`); a different ratio distorts
the frame. Check with `sips -g pixelWidth -g pixelHeight <file>`. Save as JPEG at about quality 86, which has kept
every shot so far between 70 and 210 KB.

What makes a good pair:

- **Raw screen content only.** No browser chrome, no device bezel, no status bar mockups. The frames are drawn in
  code from the page's palette.
- **Stage the most telling state**, not the default one. The Advent calendar was shot on Christmas Eve with ten
  doors open, not on December 1 with one. An empty list or a login screen shows nothing.
- **The two shots should show different things.** Wide for the view with the most going on; phone for what the
  product is like in the hand.
- **No real people's data.** Several of these products hold names of students, family or church members. Use the
  product's sample or seed data, and look at the finished image for names before using it.

If the product needs a login or seeded data to look right, capture from inside the product's own repo, where its
dev server and fixtures are. Save to `portfolio-assets/` there, leave that folder uncommitted, and copy the files
over. If that needs a separate session in the other repo, brief it with the exact file names and sizes above.

## 4. Decide whether it gets a link

Open the live URL the way a stranger would: signed out, no personal link, no invite. If they would land on a wall,
leave `href` off the entry and add a comment saying why. Holy Nudge has no link for exactly this reason. The
`url` field is separate: it is only the text typed into the drawn address bar, so it is always set.

Add the destination to the `links` object at the top of `content.ts` and refer to it from both entries.

## 5. Write the copy

Read the existing entries in `content.ts` first and match them. The voice is Cameron's: first person, plain, and
specific, with one concrete detail doing the work that adjectives would otherwise do. Dry humour is welcome when
it is true ("reminders that know a 6:00 dinner does not start at 6:00").

- `projects[].body`: one or two sentences. What it is, who it is for, and the detail that makes it this product
  and not the category.
- `projects[].tags`: two or three, the real technologies or disciplines, taken from the code.
- `screens[].blurb`: shorter than the body and not a repeat of it. It sits beside the pictures, so it can lean on
  them.
- `alt` on both shots: describe what is actually in the image, including the on-screen specifics a sighted
  visitor would notice. Write it after the shot is final.

Say nothing the product does not do. No superlatives, no "seamless", no "powerful".

## 6. Place it

The order of both lists is curated, not chronological: Tailwind (the day job) leads Selected work, and On screen
opens with the strongest pictures. Propose a position in each list with a one-line reason and let Cameron confirm
before opening the pull request.

On screen alternates sides by index (phone on the left for even rows), so inserting a figure flips every row
below it. Look at the whole section afterwards, not only the new figure.

A work can be in one list without the other. Tailwind and Teachings have rows but no figure; Holy Nudge has a
figure but no row. Default to both unless there is a reason: nothing worth showing, or nothing a visitor can
visit.

The `strengths[]` proof lines at the top of `content.ts` cite specific works. If the new work is clearly better
proof for one of them, suggest the change to Cameron; do not make it unasked.

## 7. Signature motion (optional)

Each figure already animates in: the window opens, the address types, the page loads, the phone is set down. That
is enough for most works.

Add more only when the work has one obvious physical gesture of its own, as the Advent calendar does: door 24
swings open (`components/door-opens.tsx`, the optional `door` field on `Screen`). If you add one, keep the rule
that one follows:

- The plain screenshot shows the **finished** state, so the page is right with no JavaScript and with reduced
  motion.
- The motion is layered on top and plays into that state.
- Reduced motion never hides or moves anything. `hooks/use-reveal.ts` already works this way; build on it.

Model it as an optional field on `Screen` with its own small component, so entries without it are untouched.

## 8. Check it

Start the dev server (`dev` in `.claude/launch.json`, port 3000) and look at `/`:

- desktop width and phone width
- light and dark
- reduced motion on
- both new entries, and the rows below the new figure that changed sides

Then run `npm run type-check`, `npm run lint` and `npm run build`. Report anything that fails as it is.

## 9. Open the pull request

One pull request to `main`. In the description say what was added, where each entry sits and why, what the two
screenshots show, and why the link is missing if it is. Show Cameron the page before asking him to merge; he
merges.
