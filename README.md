<p align="center"><img src="docs/img/banner.svg" alt="exsylite - your spending, in your own Drive" width="100%"></p>

<p align="center"><img src="docs/img/public-version.svg" alt="Public version" width="220"></p>

<p align="center"><sub>This is the public showcase copy of exsylite. Personal details, notes and keys are left out.</sub></p>

<p align="center">
  <a href="https://exsylite.vercel.app"><img src="https://img.shields.io/badge/open-exsylite.vercel.app-3B901A?style=for-the-badge" alt="Open exsylite"></a>
</p>

<p align="center"><b>exsy in the browser</b>, made for the iPhone. Add a payment in seconds, see where the money goes,<br>and keep it all in your own Google Drive. No servers.</p>

<table align="center">
  <tr>
    <td><img src="app/img/welcome.jpg" width="170" alt="Welcome"></td>
    <td><img src="app/img/home.jpg" width="170" alt="Home"></td>
    <td><img src="app/img/add.jpg" width="170" alt="Add a payment"></td>
    <td><img src="app/img/insights.jpg" width="170" alt="Insights"></td>
    <td><img src="app/img/accounts.jpg" width="170" alt="Accounts"></td>
  </tr>
  <tr align="center"><td>Welcome</td><td>Home</td><td>Add</td><td>Insights</td><td>Accounts</td></tr>
</table>

<p align="center"><sub>Screenshots show sample data.</sub></p>

## Meet the fox

<table align="center">
  <tr>
    <td align="center"><img src="docs/img/fox-phone.svg" width="130" alt=""><br><b>Add it</b><br><sub>Amount first, like a UPI app.<br>UPI (which app) or cash.</sub></td>
    <td align="center"><img src="docs/img/fox-check.svg" width="130" alt=""><br><b>See it</b><br><sub>Charts you can drag,<br>categories, accounts, history.</sub></td>
    <td align="center"><img src="docs/img/fox-boxes.svg" width="130" alt=""><br><b>Split it</b><br><sub>Spaces keep Personal<br>and Shop apart.</sub></td>
    <td align="center"><img src="docs/img/fox-cloud.svg" width="130" alt=""><br><b>Keep it</b><br><sub>Backed up to your own Drive.<br>Opens offline.</sub></td>
  </tr>
</table>

## On your iPhone

Open the site in Safari → **Share** → **Add to Home Screen**. Sign in with Google **before** adding payments.

## How it's built

- Plain web page: HTML, CSS and JavaScript in `app/`, no framework and no
  build step, so Safari scrolls and types natively.
- Records are kept in the browser (IndexedDB) with the same tables and field
  names as exsy's Drive backup file, so both apps read the same backup.
- 0.1 was a Flutter web build of exsy's code; it was too slow in iPhone
  Safari and was replaced.
- It began as the web side of **exsy**, an Android app that records UPI
  payments on its own.
- README art: `node docs/make-art.mjs` redraws it from the app's own fox.

<details>
<summary><b>Files</b></summary>

| Path | What |
|---|---|
| `app/index.html` | The page |
| `app/styles.css` | exsy 3.0's colours and shapes, light and dark |
| `app/js/main.js` | Start, tabs, spaces, theme |
| `app/js/home.js` | Home |
| `app/js/add.js` | The + sheet |
| `app/js/numbers.js` | Home's maths (exsy's HomeNumbers rules) |
| `app/js/store.js` | The browser database |
| `app/js/sample.js` | Sample payments until you sign in |
| `app/js/google.js` | Google sign-in and Drive calls |
| `app/js/backup.js` | exsy's backup file: read, write, lock, merge |
| `app/js/sync.js` | Sign-in restore, spare code, backing up |
| `app/js/settings.js` | Settings, CSV download |
| `app/js/stats.js` | At a glance, pace, where it went, month figures (exsy's rules) |
| `app/js/charts.js` | Bars, pace arc, where it went, Insights' curve |
| `app/js/txlist.js` | A payment's row and its details, shared by every list |
| `app/js/edit.js` | Edit details |
| `app/js/history.js` | History: search and filters |
| `app/js/month.js` | A month's (or day's, or account's) payments |
| `app/js/calendar.js` | The spending calendar |
| `app/js/insights.js` | Insights |
| `app/js/accounts.js` | Accounts, adding an account |
| `app/js/spaces.js` | Spaces & accounts |
| `app/js/attention.js` | Reminders (no account, category or name) and their one-tap fix page |
| `app/js/welcome.js` | The welcome / sign-in page |
| `app/js/fox.js` | exsy's fox mascot and the X |
| `app/js/island.js` | The Dynamic Island-style "saved" pill, and the haptic tick |
| `app/js/apps.js` | Paid by UPI (which app) or cash; the app logos are in `app/icons/apps/` |
| `app/sw.js` | Keeps the app on the phone so it opens offline (bump `VERSION` each release) |
| `app/vendor/` | hash-wasm 4.12.0 Argon2 (MIT) |
| `checks/` | `node checks/backup-check.mjs` - backup code against real exsy files; `fake-drive.js` - a stand-in Google for checks at 127.0.0.1/app/?fake |
| `app/about.html`, `app/privacy.html` | The public home and privacy pages |

</details>

## Run your own

The app is the folder `app/`: plain files, no build. Serve it with any static
host (it runs on Vercel via `vercel.json`).

For Google sign-in, create your own OAuth **web client** with the Drive API
enabled and the `drive.appdata` scope, add your site's address to its
JavaScript origins and redirect URIs, and put the client ID in
`app/js/google.js`. Put your own contact in `app/privacy.html`.

Versions are in [CHANGELOG.md](CHANGELOG.md). Shared to show the work; no
licence is granted for reuse.

<p align="center"><img src="docs/img/fox-cheer.svg" width="110" alt="The exsy fox cheering"></p>
