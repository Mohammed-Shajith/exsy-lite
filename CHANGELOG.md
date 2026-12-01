# exsylite versions

Newest first. Each version is tagged in git (`v0.1`, `v0.2` …).

## 0.10.1 - 2026-11-29

- Settings no longer has the "Saved animation" preview. The animation still
  plays when you add a payment.

## 0.10 - 2026-11-29 - reminders that take you there

- "2 payments don't say which account" is now a button. It opens just those
  payments, each with your accounts as one-tap choices (or "It was cash");
  one tap files it and the next comes up. The fox cheers when all are done.
- Home shows the same kind of reminder for this month's payments with no
  account, no category or no name.
- Cash payments no longer count as missing an account.

## 0.9 - 2026-11-27 - about, privacy, and a brighter repo

- New pages at `/about.html` and `/privacy.html`, covering the web and
  Android apps - for Google's branding check and for friends. Linked from
  the welcome page and Settings.
- The offline worker leaves those pages alone (it would have shown the app
  instead).
- README: banner, screenshots (sample data) and the fox.

## 0.8.2 - 2026-11-27 - friend-ready

- The sample data greets nobody by name; Home shows one only once you're
  signed in.

## 0.8.1 - 2026-11-26 - the big "saved" pill is back

- The larger animation reads better: the pill is 0.7's size again
  (nearly the screen's width), still just below the Dynamic Island.

## 0.8 - 2026-11-26 - everything moves, like exsy

- The "saved" pill is compact (272 × 52 instead of nearly the whole width).
  It sits just under the island: iPhone Home Screen apps don't draw behind
  the status bar with the normal style, and the style that does makes the
  clock and battery white, unreadable on exsy's light page.
- The bottom bar moves as exsy's: the chosen tab grows into its white pill
  while the others fold back.
- Charts draw themselves when they come into view and when their figures
  change: the line draws in, then the fill, the dotted part, the dot and
  bubble; the dot glides between points. The pace arc, the ring and the
  category bars grow in too.
- Fixed: every redraw (a backup, a chart tap) replayed the cards' rise-in.

## 0.7.1 - 2026-11-26 - a ✓ always at hand

- The + sheet and Edit details save with a green ✓ ball at the bottom
  right, like the + button - it stays in reach, no scrolling down to Save.
- Settings → Appearance → Saved animation: Preview plays the island with a
  made-up payment. Nothing is saved or backed up (exsylite has no delete,
  so a real test payment would stay).

## 0.7 - 2026-11-26 - "saved", the Dynamic Island way

- Adding a payment: a black pill the size of the iPhone's Dynamic Island
  grows out of it, shows the amount, payee, category and app with a check
  drawing itself, then shrinks back in (about 2.5 seconds; tap it to close
  sooner). Where the page can't reach the island (in Safari, or a phone
  without one) it drops from the top instead. A real Dynamic Island needs a
  native app - this is drawn by exsylite.
- A small tap you can feel on Add (iOS 18 and later).
- The chosen UPI app is unmistakable: a dark tile with a green tick, the
  others fade back.

## 0.6 - 2026-11-26 - paid by UPI or cash

- + sheet: a UPI / Cash switch under Money out / Money in (UPI by
  default). Under UPI, your app logos - GPay, super.money, PhonePe, YONO
  SBI - to say which app you paid with; the one used last is already
  picked, tap it again for "not saying". Cash hides the account.
- Each payment shows it: the app's logo (or a gold wallet for cash) on the
  corner of its icon, and a pill in its details.
- Edit details can change it on payments added by hand.
- History: Cash and UPI apps filters; search finds the app's name too.
- The CSV has a "Paid with" column.
- Saved in exsy's own field for the app (`appPackage`, the app's Android
  name - the same exsy records when it catches a GPay payment); cash is
  "cash" there.

## 0.5.1 - 2026-11-26 - the + sheet stays put

- The number pad no longer opens by itself with the + sheet: on the iPhone
  it pushed the sheet up and scrolled the amount off the screen. The big
  amount is the first thing you see - tap it to type ("Tap to enter the
  amount").
- When the keyboard opens for any field in a sheet, that field is kept in
  sight above it.

## 0.5 - 2026-11-26 - checked against exsy, line by line

Every screen was put next to exsy 3.0 (see `docs/audit-0.5.md`).

- Welcome page as exsy's: cards to swipe, "Welcome to exsy", the waving
  fox, Continue with Google; the fox holds a cloud while your Drive is
  checked. "Look around with sample payments first" is still there.
- + sheet: the amount first, big and centred like UPI apps, commas as you
  type and the amount in words under it; the number pad opens at once.
- Charts: one smooth line for Home's At a glance and Insights, as exsy's -
  tap **or drag along it**; the bubble stays inside the card; the month
  still under way is dotted. Fixes the dot sitting on the month names.
- The green cards move again: soft round blobs drifting under the ribbed
  glass (hero, insight cards, month vs month, biggest payment, accounts,
  Settings, Payments) - moved with transforms only, so the phone stays smooth.
- Home: spending pace as a full-width card; where it went as a ring; a
  moving Payments card (exsy's UPI moves, for payments you add).
- Insights: month vs month as exsy's (amounts in thousands, date ranges,
  % pill, "You spent ₹… less"), "31% · 9 payments" per category, biggest
  payment in green with the time, "Open November history".
- Accounts: the exsy X drifting behind each card, the bank's full name,
  Primary / Linked, and an "Add a bank account" card at the end.
- Settings as exsy's: your account as a green card with the backup on it,
  Your data, Appearance, Sign out.
- A payment's details open with pills (where it came from, money out or in)
  and the time.
- Opens offline: the app is kept on the phone. Changes made with no signal
  wait and back up once you're online ("Offline" chip meanwhile).
- New screens' cards rise in one after another; cards and rows press in.

## 0.4 - 2026-11-26 - the whole app

- Home: "At a glance" (day, week or six months; tap a bar for its amount),
  spending pace with last month's rate, where it went, the spending
  calendar (tap a day for its payments), a link to this month's payments,
  and See all.
- History: every payment by month with what went out, search (payee, note,
  category or amount) and filters (out, in, added by hand, with a note).
  A month's heading opens that month.
- Month page: spending or everything, with totals; also one day (from the
  calendar) or one account.
- Insights: six months as a curve (tap a month), this month against the
  one before, by category (tap one for its payments), biggest payment.
- Accounts: each bank account as a card (swipe), this month's figures and
  latest payments; add an account by hand.
- Settings → Spaces & accounts: make and rename spaces, add accounts, move
  an account to another space (its payments go with it, as in exsy).
- Edit details on any payment: category, account and note; the name too
  when exsy recorded none or it was added by hand; amount and time only on
  payments added by hand. Still no delete (exsy's rule).
- Settings → Download a copy (CSV) of every payment.

## 0.3 - 2026-11-26 - your exsy records

- Sign in with Google (Google's own page; exsylite never sees the
  password). Your exsy backup comes in from Drive: payments, spaces, bank
  accounts, categories and notes take the place of the sample payments.
- exsy's own lock: type the spare code once; wrong codes are refused. Only
  the opened key is kept in the browser, never the code.
- Every change is backed up a moment later to the same file the exsy app
  uses. Drive's copy is read and merged first, so nothing on either side is
  lost; an empty copy never goes over a backup with payments.
- Before exsylite first writes over exsy's file, the original is kept
  beside it as `exsy-backup-before-exsylite.json.gz`.
- Settings: your account, the backup (last backup, payments, size, lock,
  Back up now), the look (light, dark, like the phone), sign out.
- Home: a "These are sample payments - Sign in" banner, and a chip when the
  backup needs you.
- Checked both ways with exsy's own code: exsylite opens exsy's files (open,
  exsy-made code, own code) and exsy opens the files exsylite uploads.

## 0.2.1 - 2026-11-26 - opens where 0.1 was opened

- 0.2 couldn't open in a browser that had opened 0.1: both used a
  database called "exsylite". Records now live in "exsylite-records", a
  missing table is added on its own, and 0.1's leftover sample data is
  cleared.

## 0.2 - 2026-11-26 - plain web

- Rebuilt as a plain web page (HTML, CSS, JavaScript) after 0.1 felt slow
  and jittery on the iPhone. About 75 KB of code (much less compressed) instead of 1 MB.
- Home: greeting, space switcher, this month's hero card (spent so far,
  against last month, day of month, accounts, daily average, out and in),
  the week's insight cards, and the last 7 days. Tap a payment to see its
  details in place and add a note.
- + sheet: money out or in, payee (with quick picks from earlier ones),
  amount, category (picked for you from the payee's last one), when,
  account and note.
- Light and dark, saved. Spaces Personal and Shop.
- Still sample payments, kept in the browser. Insights, Accounts and
  Settings say "Coming in 0.3".

## 0.1 - 2026-11-25 - feel test

- exsy 3.0's screens running in the browser: Home, Insights, Accounts,
  Settings and the + sheet to add a payment by hand.
- Opens on sample payments (about six months, spaces Personal and Shop),
  kept in the browser. No Google sign-in or Drive yet.
- Purpose: see on the iPhone whether Flutter in Safari feels good enough.
- Live at https://exsylite.vercel.app.
- Known: Accounts still shows exsy's Android "Sources" switches (GPay, SMS).
- Known: the very first visit shows a blank screen for about 15 seconds
  while the sample payments are created in the browser; later visits are
  quick.
- Known: the browser tab is titled "exsy" once the app starts.
