# Canopy OS

A personal dashboard that runs in the browser: habits, projects and tasks, quarterly goals, a focus
timer, and **Stat Check**, an RPG-style self-assessment with a training mode. It works on a phone
like an app (add it to the home screen) and keeps working offline.

Everything you enter is stored **on your device, in the browser**, encrypted and locked with a PIN you
choose. There is no account and no server.

## The five tabs

| Tab | What it does |
| --- | --- |
| **Home** | Today's habits, focus (Pomodoro) timer, quick to-dos, reminders, this week's tasks, wheel of life, today's training quests |
| **Habits** | Weekly tick grid with streaks, a morning routine that resets daily, a month heat map, 30-day consistency |
| **Projects** | Tasks grouped by project (status, due date, priority, tags, blocked by), a drag-and-drop board, a flat list, weekly throughput |
| **Goals** | Goals per quarter and the wheel-of-life scores |
| **Stats** | Stat Check: 32 questions, ten stats graded D to S, a class, best-fit money paths, quests for the three weakest stats, history, a shareable character card, and training mode |

### Stat Check training mode

After a test you pick one quest for each of your three weakest stats (or write your own), then check
in every day.

- **The chain rule:** missing one day is fine. Missing two days in a row breaks the chain.
- Quests about volume ("conversations started", "hours studied") are counters with a weekly target.
- After 30 days the app asks you to retake the test, then shows before and after.

## The PIN lock

The app has one PIN, and it asks for it every time the app is opened from scratch (and after *Lock now*,
in Settings, the round gear button at the top of every screen). Switching to another app and back does not lock it. There is no setup and no way to
change or reset the PIN from inside the app, so someone who finds the public link cannot get in.

- The PIN is not written in this repository. `src/lib/lock/gate.ts` holds only a one-way fingerprint of
  it (PBKDF2-SHA256, 600,000 rounds), enough to check an entered PIN but not to read it back. The comment
  in that file shows how to change the PIN. A 6-digit PIN has only a million possibilities, so someone
  determined could still work it out from the fingerprint with a fast computer; it keeps casual visitors
  out, it is not a vault.
- What you save never leaves your device. Everything is encrypted (AES-GCM) under a random key that the
  PIN unlocks, so someone looking at the browser's storage sees nothing readable.
- You get five tries. After the fifth wrong one in a row you have to wait 30 seconds, and each further
  wrong try doubles the wait, up to 15 minutes.
- **Backup files are not encrypted.** *Export backup* writes a plain file so it can be restored on any
  device. Keep it somewhere safe.
- **The lock needs a secure page:** the published site (https) or `localhost`. Opened over plain http
  (for example the dev server's "Network" address on your phone), the browser offers no encryption, so
  the app runs without a PIN and stores data unencrypted.
- Small non-personal settings (timer lengths, reminder time, the last tab you used) are stored unencrypted.
- The copy that runs inside Claude as an artifact has no PIN; it is behind your Claude login instead.

The site also ships a content security policy (only its own scripts may run), and every push is
checked with `npm audit` and GitHub code scanning (CodeQL).

## Use it on your phone

1. Open the site (see "Put it online" below) in Safari on iPhone or Chrome on Android.
2. **iPhone:** Share button, then *Add to Home Screen*. **Android:** menu, then *Install app* (or *Add to Home screen*).
3. Open it from the new icon. It now runs full screen and works without a connection.

Installing matters for more than looks: iPhones delete the saved data of websites you have not
opened for a week, but not of apps added to the home screen.

**Back up now and then.** In Settings (the round gear button at the top of every screen) use *Export backup*
to save a file, and *Import backup* to restore it or move to another device.

**About the daily reminder.** A website can only show a notification while it is open or was used
recently; it cannot wake itself up like a native app. The reminder setting therefore also offers an
*Add to calendar* file, which makes your phone's calendar remind you every day at the time you chose.

## Put it online (GitHub Pages)

One-time setup, in this repository on github.com:

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. Open the **Actions** tab, pick *Build and deploy*, and press **Run workflow** (or just push a change).

After a minute or two the app is live at `https://<your-username>.github.io/<repository-name>/`.
From then on every push to `main` is checked and published automatically.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the address it prints (usually http://localhost:5173). To try it on your phone while
developing, run `npm run dev -- --host` and open the "Network" address from a phone on the same Wi-Fi
(that address is plain http, so the PIN lock is off there; see above).

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app with live reload |
| `npm run build` | Type-check and build the production site into `dist/` |
| `npm run preview` | Serve the built site locally |
| `npm test` | Unit tests |
| `npm run e2e` | Browser tests against the built site (needs `npx playwright install chromium` once) |
| `npm run check` | Type-check, lint and unit tests in one go |

## Editing Stat Check's content

The questions, stats, money paths and quests live in plain data files, separate from the screens:

| File | Contents |
| --- | --- |
| `src/features/stats/data/stats.ts` | The ten stats: name, short label, class name |
| `src/features/stats/data/questions.ts` | The question bank (three per stat, five logic puzzles) |
| `src/features/stats/data/paths.ts` | Money paths and how much each depends on each stat |
| `src/features/stats/data/quests.ts` | Two quests per stat and how each is tracked in training |

Change the text or add questions there; the test, scoring and charts adapt. `npm test` checks the
files for mistakes (a missing option, an unknown stat in a path, and so on).

The scoring rules are in `src/features/stats/logic/scoring.ts`. They are a one-to-one port of the
original Stat Check and are locked by tests that compare them with outputs recorded from the original.

## How the code is organised

```
src/
  App.tsx              the shell: notices, the current tab, dialogs, the bottom bar (Home is the raised button in the middle)
  components/          shared pieces (icons, panels, forms, task table, dialogs, radar chart)
  lib/                 dates, data types, the store, storage adapters, the PIN lock (lock/), timer, router
  features/
    home/ habits/ projects/ goals/ modals/
    stats/
      data/            questions, stats, paths, quests   <- edit these
      logic/           scoring, quiz session, training (chains, counters, 30-day cycle), reminders, card
      ui/              the screens
  styles/              design tokens and shared styles
public/img/            photos
e2e/                   browser tests
```

State lives in one store (`src/lib/store.ts`). Screens read a snapshot with `useStore()` and change
data through `add`, `patch`, `remove` and `setDoc`; a storage adapter then saves it. In the normal web
app that is the browser's `localStorage`, encrypted (see `src/lib/lock/`). The same code can also run as a Claude artifact
(`npm run build:artifact`), where it saves to the artifact's database instead.

## Photo credits

Photos are from Wikimedia Commons, cropped:
*Morning fog over Danum Valley* by Christopher Michel (CC BY 2.0);
*Antarctic beech trees, Lamington National Park* by Alan Wigginton (CC BY-SA 4.0);
*Waterfall in Kells Bay* by Hauke Musicaloris (CC BY 2.0);
*Monteverde bosque* by Haakon S. Krohn (CC BY-SA 3.0);
*Early dawn on Cheow Lan Lake* by Vyacheslav Argenberg (CC BY 4.0);
*Cyathea walkeriae* by Javith Dulnita (CC0);
*Shiratani Unsui Gorge* by Σ64 (CC BY 3.0).
