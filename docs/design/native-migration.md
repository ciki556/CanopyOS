# Moving Harmony OS to a native app (React Native)

Harmony OS is a PWA today: React 19, strict TypeScript, Vite, plain CSS with custom properties. This note says
which parts carry over to a future React Native (Expo) app as they are, which must be rewritten, and in what
order to do it. It was written at the end of the "glass" redesign (docs/design/glass-spec.md), so the design
token names below are the current ones.

## Summary

| Layer | Where it lives | Carries over? |
| --- | --- | --- |
| Data model | `src/lib/types.ts` | As is |
| Business logic | `src/lib/*.ts` (dates, selectors, normalize, merge, constants), the feature logic files | As is (pure TypeScript) |
| Stat Check content and rules | `src/features/stats/data/*`, `src/features/stats/logic/{scoring,session,training,trend}.ts` | As is |
| Store | `src/lib/store.ts` | Mostly: the snapshot, `add`/`patch`/`remove`/`setDoc` and `useStore()` (React's `useSyncExternalStore` exists in RN) carry over; boot, lock and adapters change |
| Storage | `src/lib/storage/local.ts`, `cloud.ts` | Rewrite the adapter behind the same `Adapter` interface |
| PIN lock and encryption | `src/lib/lock/*` | Logic (attempt limits, record format, the `canopy-os` vault check) carries over; Web Crypto calls must be swapped |
| Design tokens | `src/styles/base.css` (`:root`) and `src/styles/themes.css` (five accent schemes) | Values carry over, as a JS token object |
| Components and screens | `src/components/*`, `src/features/*/*.tsx` | Rewrite (DOM elements and CSS classes) |
| CSS | `src/styles/*.css`, `src/features/*/*.css` | Rewrite as `StyleSheet` objects |
| PWA pieces | `vite.config.ts` (VitePWA, CSP), `public/sw-notify.js`, `public/theme-boot.js`, `src/lib/platform.ts`, `src/lib/viewport.ts` | Drop; replaced by native equivalents |
| Tests | `*.test.ts` next to logic (vitest), `e2e/*` (Playwright) | Logic tests carry over (run under Jest or vitest); e2e tests are replaced by Detox or Maestro flows |

## Reusable as is

These files have no DOM, `window`, `localStorage` or Web Crypto in them, so they can be moved into a shared
package (for example `packages/core`) and imported by both the PWA and the native app:

- **Data model**: `src/lib/types.ts` (habits, projects, tasks, goals, routine, events, Stat Check runs, quests,
  the documents such as focus, wheel, statQuiz, training).
- **General logic**: `src/lib/dates.ts`, `selectors.ts`, `normalize.ts` (what makes stored data safe to load),
  `merge.ts`, `constants.ts`, `themes.ts` (the list of schemes), `lock/attempts.ts` (PIN attempt limits).
- **Feature logic**:
  - Home: `features/home/tools.ts` (tool cards, chip filters, alerts), `features/home/search.ts`
  - Habits: `features/habits/week.ts`
  - Projects: `features/projects/logic.ts`
  - Goals: `features/goals/quarters.ts`, `features/goals/wheel.ts`
  - Dialogs: `features/modals/actions.ts`, `features/modals/taskForm.ts`
  - Stat Check: `features/stats/data/*` (questions, stats, paths, quests) and `features/stats/logic/scoring.ts`,
    `session.ts`, `training.ts`, `trend.ts`
- **Their tests**: every `*.test.ts` beside those files, including the scoring tests that lock Stat Check to the
  original's outputs.

## Reusable with a thin platform layer

- **Store** (`src/lib/store.ts`): the snapshot, `getState`, `subscribe`, `useStore`, `add`, `patch`, `remove`,
  `setDoc`, `exportData`/`importData` (the backup kind `canopy-os-backup` must stay) are plain TypeScript.
  What has to change is what it calls: the storage adapter and the lock (below). The `Adapter` interface already
  isolates saving, so a native adapter slots in where `local`/`cloud` are chosen in `boot()`.
- **Storage** (`src/lib/storage/local.ts`): `lsGet`/`lsSet` and the snapshot under `canopy-os:data` become an
  async key-value adapter (`expo-secure-store` for the small lock record, `expo-file-system` or MMKV for the
  encrypted data). Keep the key names (`canopy-os:*`) so a backup from the PWA imports unchanged.
- **Lock** (`src/lib/lock/crypto.ts`, `vault.ts`, `gate.ts`): the record format (salt, iterations, wrapped key,
  AES-GCM boxes) and the vault check `canopy-os` carry over. `crypto.subtle` (PBKDF2, AES-GCM) is not in React
  Native: use `react-native-quick-crypto` (WebCrypto-compatible API, so most of `crypto.ts` stays) and keep the
  same iteration count so a PIN set in one app opens data exported from the other. Face ID can then unlock a key
  held in the Keychain (`expo-local-authentication` + `expo-secure-store`) instead of typing the PIN each time.
- **Small settings stored outside the vault**: `lib/theme.ts` (`canopy-os:theme`), `lib/iconStyle.ts`
  (`canopy-os:icons`), `features/stats/logic/reminder.ts` (`canopy-os:reminder`), `lib/timer.ts`. Their parse
  and validate code is reusable; only the read/write calls change.
- **Reminders**: `reminder.ts` decides *when* to remind (pure); `showReminder` uses the service worker's
  notification. On native, schedule a local notification with `expo-notifications` from the same decision.
- **Share card** (`features/stats/logic/card.ts`): the layout maths and the `CARD_COLORS`/`CARD_VARS` palette
  are reusable; drawing uses `<canvas>`. Port the drawing to `@shopify/react-native-skia` (its canvas API is
  close), or render the card as a view and capture it with `react-native-view-shot`.

## Design tokens -> a JS token object

All colours, radii and the glass recipe are CSS custom properties: shared ones in `:root` of
`src/styles/base.css`, accent ones per scheme in `src/styles/themes.css` (`html[data-scheme="..."]`). Move them
into one typed object and generate the CSS from it, so both apps read the same source:

```ts
// packages/core/tokens.ts (sketch)
export const shared = {
  bg: '#0f0f0f', top: '#101010',
  text: '#f5f5f5', text2: '#b0b0b0', text3: '#a6a6a6', textTitle1: '#a3a3a3', textOff: '#6b6b6b',
  glass1: 'rgba(255,255,255,0.1)', glass2: 'rgba(255,255,255,0.035)', glassSolid: '#1f1f1f',
  fill1: 'rgba(255,255,255,0.05)', fill2: 'rgba(255,255,255,0.08)', fill3: 'rgba(255,255,255,0.12)',
  // rims, tag pairs (t-green-bg/fg ...), radii (card 32, tile 28, pill 999), spacing, type scale
}
export const schemes = {
  graphite: { accent: '#e8e8e8', pillFrom: '#f5f5f5', pillMid: '#d6d6d6', pillTo: '#a8a8a8', onAccent: '#141414' /* ... */ },
  volt: { accent: '#ffe817', pillFrom: '#fff88a', pillMid: '#ffe817', pillTo: '#ffc400', onAccent: '#141100' /* ... */ },
  // sage, lagoon, dusk, mist
} as const
```

- The PWA keeps using CSS variables: a tiny build step (or a test) writes/checks `:root` and the scheme blocks
  against this object.
- Native reads the object directly through a `ThemeProvider` keyed by the stored `canopy-os:theme` value (with the
  same fallback to Graphite for unknown values).
- Composite tokens need native equivalents: the glass card gradient -> `expo-linear-gradient`; the rim -> a 1px
  border; `--highlight` (inset top edge) -> a 1px top border or an absolutely positioned line; `--shadow-float`
  -> `shadowColor/shadowOpacity/shadowRadius` (iOS) and `elevation` (Android); the floating layers' blur
  (`backdrop-filter`) -> `expo-blur` `BlurView` on the bottom bar, sheets and toast only, as on the web.
- Fonts: Poppins 300/400/500/600 (bundled today through `@fontsource/poppins`) -> `expo-font` with the same four
  weights. There is no 700 in the design.
- Icons (`src/components/Icon.tsx`, two styles: Rounded Bold and Soft Line, stroke from `--icon-stroke`) are SVG
  paths on a 24 grid -> `react-native-svg` with the same path data.

## Needs rewriting

- **Components and screens**: every `.tsx` under `src/components` and `src/features/*` renders `div`, `button`,
  `input`, `select`, `details`, `dialog`-like sheets and SVG with CSS classes. Rebuild them with `View`, `Text`,
  `Pressable`, `TextInput`, `ScrollView`/`FlatList`. Native selects (status, priority) become action sheets or
  `@react-native-picker/picker`; the bottom sheet becomes `@gorhom/bottom-sheet`; the board's drag and drop
  becomes `react-native-draggable-flatlist` or a long-press menu.
- **Layout and CSS**: all of `src/styles/*.css` and the feature CSS. Media queries for 320-440 widths become
  `useWindowDimensions()`; container queries become measured layouts. Safe areas move from `env(safe-area-inset-*)`
  to `react-native-safe-area-context`.
- **Routing**: `src/lib/router.ts` (hash routes such as `#home-focus`, `#stats-training`) -> React Navigation or
  Expo Router with the same route names, so deep links keep their meaning.
- **Shell-level platform code**: `src/lib/platform.ts`, `viewport.ts` (iOS standalone height fixes), `chrome.ts`
  (minimal chrome for the quiz: becomes hiding the tab bar on that screen), `lock/useAutoLock.ts` (visibility
  events -> `AppState`), `useToday.ts` (date roll-over timer: keep, it is just a timer).
- **PWA bits**: the service worker and precache (`vite-plugin-pwa`), `public/sw-notify.js`, `public/theme-boot.js`,
  the manifest and icons, the CSP in `vite.config.ts`, the "add to home screen" guidance in the README. None of
  these exist in a native build; the app icon and splash move to `app.json`.
- **Claude artifact mode** (`src/lib/storage/cloud.ts`, `npm run build:artifact`): web only; leave it in the PWA.

## Concrete steps

1. **Split the repo into a workspace**: `packages/core` (types, logic, data, store without adapters, tokens),
   `apps/web` (this PWA) and `apps/native` (Expo). Move files without changing them; fix imports; keep all
   vitest unit tests green in `core`.
2. **Tokens object**: create `packages/core/tokens.ts` from `base.css` and `themes.css`; add a unit test in the web
   app that the CSS variables equal the object, so they cannot drift.
3. **Adapter interfaces**: make storage async-first (it already is for `cloud`), and put the crypto primitives
   behind a small `CryptoProvider` (`deriveKey`, `encrypt`, `decrypt`, `randomBytes`) that `lock/crypto.ts`
   calls. Web passes `crypto.subtle`; native passes `react-native-quick-crypto`.
4. **Native shell**: Expo app with Poppins, a `ThemeProvider` reading the tokens, the safe-area provider, the
   five tabs (Home, Habits, Projects, Goals, Stats) in the same order, the lock screen first.
5. **Port screens in the order of use**: Lock -> Home (cards and detail screens) -> Habits -> Projects -> Goals ->
   Stat Check (quiz, results, history, training) -> sheets (task, habit, project, goal, reminder, settings).
6. **Data compatibility**: test that a `canopy-os-backup` file exported from the PWA imports into the native
   app and back, and that the same PIN opens it.
7. **Notifications and share card**: `expo-notifications` for the daily training reminder; Skia or view-shot
   for the card.
8. **End-to-end tests**: replace the Playwright flows in `e2e/` with Maestro or Detox flows covering the same
   behaviour (unlock, add/edit/complete, timer keeps running across tabs, quiz to results, backup round trip).

## Refactors made in this pass

- **App notices are now rendered under each screen's header row** through `src/components/NoticeSlot.tsx`: each
  header (`ScreenHeader` in `components/Headers.tsx`, `HomeHeader`) leaves a slot and the shell (`App.tsx`)
  portals its notices into it. In a native app the same idea is a "banner area" prop of the screen header that
  reads the store; the notice conditions (`s.slow`, `s.failed`, `s.saveFailed`, `s.unreadable`, `s.readOnly`,
  and the reminder's `noticeDue`) are already plain store/logic values.
- No business logic had to be moved: the logic already sat in plain `.ts` files separate from the screens
  (listed above), each with its own unit tests. The remaining coupling worth undoing before a port is small:
  `features/stats/logic/card.ts` (canvas drawing mixed with layout maths) and `reminder.ts`
  (`showReminder` uses the service worker next to the pure `reminderDue`/`noticeDue` decisions); split each into a
  pure file and a platform file when the port starts.
