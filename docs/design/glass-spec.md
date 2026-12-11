# Harmony OS: "Glass" design specification

Status: Phase 1 spec (no app code yet). Target: installed iPhone home-screen PWA in Safari (iOS 26), 390 x 844 CSS px
viewport as the design size, working from 320 to 440 px wide. All numbers are CSS px at 390 width unless stated.

The glass look **replaces** the current light design. The existing colour schemes become accent variants of it.

---

## (a) Measured analysis of the reference

Source: `reference.png`, 379 x 639 photo of a tilted phone (rotated ~10-12 degrees clockwise and turned away on its
vertical axis, so horizontal distances are compressed more than vertical ones and the top is farther than the bottom).

### Method
- Screen inner width at the card band (image y = 300) runs from x = 73 to x = 291, i.e. 218 image px = 390 CSS px, so the
  horizontal factor is **k = 1.79 px(CSS) per image px** there. Near the top (dynamic island, 59 px wide = 126 pt) the
  factor is ~2.1, confirming the perspective; measurements were taken with the local factor of each band.
- Vertical sizes were derived from elements that are round in reality (header buttons, nav circles, icon circle): their
  height/width ratio in the photo gives the local vertical factor, and the slant of chips was removed (a 69 px wide chip
  with a 15 px slant spans 40 px vertically but is ~25 px tall -> ~45 CSS px).
- All values are then rounded to the 2/4 px grid. Accuracy is about +-2 px for sizes and +-4 px for spacing.
- Colours were sampled with PIL away from reflections (the photo has a strong diagonal sheen; sampled values range
  between the two numbers given and the final tokens use the matte value).

### Screen proportions and layout hierarchy (top to bottom, 390 x 844)
| # | Element | Measured (CSS px) | Notes |
|---|---|---|---|
| 0 | Status bar / safe area | 0-59 (env top inset) | Content starts under the island. |
| 1 | Header row | top = safe-top + 8, height 50 | Logo glyph left (~40 x 36, no background). Right: bell circle 46, mail circle 46, avatar 50; gaps 8. |
| 2 | Two-line title | starts 18 below header row | Line 1 "Explore Nearby": Poppins Light (300), ~34 px, grey (#a0a0a0 to #9a9a9a). Line 2 "Properties": Poppins Regular (400), 34 px, white. Line height ~40 (tight, 1.18). Left aligned with the gutter. |
| 3 | Search pill | on line 2's row, right aligned, ~120 x 44 | Dark glass pill: 1 px light border, search icon 18 + "Search" 14/400 light grey. Its vertical centre aligns to line 2's x-height centre. |
| 4 | Chip row | 20 below title, height 46 | Horizontal scroller that bleeds off the right edge (4th chip cut: "Vil..."). Selected = light metallic pill; others = dark glass pills. Gap 8. Chip text 14/500. "Apartment" chip ~124 wide -> padding 0 22. |
| 5 | Property card | 20 below chips, width 350 (gutter 20) | Radius ~32. Inner padding ~18. Glass fill brighter top-left (#2d2d2d-#454545 sheen) to darker bottom-right (#202020-#252525). |
| 5a | Card head | icon circle 52 + gap 14 + text | Icon circle: lighter glass disc (#585858 rim), white house glyph 22. Title "Sunrise Bay Ridge" 18-19/500 white. Subtitle 13/400 grey (#5c5c5c in the photo: too low for AA, raised in the tokens). |
| 5b | Fact tags | 14 below head, wrap, gap 8 x 8 | Height ~30, padding 0 12, text 12.5-13/500 #d4d4d4, fill slightly lighter than card, 1 px border rgba(255,255,255,0.10), fully round. Two lines of tags. |
| 5c | Photo | 16 below tags, full inner width (~314), height ~248 | Radius ~24. Dark, moody, lit from the top right. |
| 5d | Photo overlay | inset ~10 at the bottom of the photo, height ~66 | Frosted dark strip (blur) with rounded corners ~20. Left: two-line caption "**5k+** tap love this property" 15 px (bold number 600 white, rest 400 light grey). Right: light pill "See Details" ~128 x 46, text 14/500 near-black. |
| 6 | Next card | 16 below | Scrolls under the nav. |
| 7 | Bottom nav capsule | floating, centred, bottom ~24 above the screen edge | Dark glass capsule, padding ~6, radius 999, height ~64. Active item: light metallic pill (icon 22 + "Home" 15/500 dark) ~110 x 52. Inactive: 52 px dark glass circles with a white outline icon 22. Gap ~6. Content visibly passes underneath (blurred). |

Fixed vs scrollable: status bar and the nav capsule are fixed; everything else (header row included) scrolls. The chip
row scrolls horizontally on its own.

### Colours sampled (matte values)
| Where | Sample | Token decision |
|---|---|---|
| Page background | #151515 - #1c1c1c, lighter haze top right | `--bg #0f0f0f` + white radial haze 7% top right (so cards read lighter than the page, as in the photo) |
| Card fill | #252525 - #2d2d2d, top edge #454545 | glass gradient rgba(255,255,255,0.10) -> 0.035 over bg, 1 px rim rgba(255,255,255,0.08), inset top highlight rgba(255,255,255,0.12) |
| Unselected chip | #353535 fill, #535353 rim | rgba(255,255,255,0.06) fill, rgba(255,255,255,0.10) rim |
| Selected chip / pill buttons | #d4d4d4 -> #afafaf -> #9da09f | linear-gradient(135deg, #f5f5f5 0%, #d6d6d6 50%, #a8a8a8 100%), text #141414 |
| Fact tags | #464646 fill, #898989 text on highlight | rgba(255,255,255,0.05) fill, rim 0.10, text #d4d4d4 |
| Icon circle | #585858 rim, glyph #fdfdfd | rgba(255,255,255,0.10) fill, rim 0.14, glyph #ffffff |
| Header circles | #212121 fill, faint rim | rgba(255,255,255,0.04) fill, rim 0.12 |
| Notification dot | orange-red | `--badge #ff5f52` |
| Nav capsule | #383838 under blur | rgba(32,32,32,0.62) + blur 24 + saturate 140% |
| Nav inactive circle | #393939 - #666666 | rgba(255,255,255,0.10) fill |
| Photo overlay strip | #6f757b (photo through blur) | rgba(18,18,18,0.38) + blur 16 |

### Typography (Poppins)
| Use | Size / line | Weight | Colour |
|---|---|---|---|
| Title line 1 | 34 / 40 | 300 | `--text-title-1` (#a3a3a3) |
| Title line 2 | 34 / 40 | 400 | `--text` |
| Card title | 18 / 24 | 500 | `--text` |
| Card subtitle | 13 / 18 | 400 | `--text-3` |
| Chip | 14 / 20 | 500 | unselected `--text`, selected `--on-accent` |
| Tag | 12.5 / 16 (use 13 at < 360) | 500 | `--text-2` |
| Pill button | 14 / 20 | 500 | `--on-accent` |
| Overlay caption | 15 / 20 | number 600, rest 400 | `--text`, `--text-2` |
| Nav label | 14 / 20 | 500 | `--on-accent` |
| Search placeholder | 14 (visual) but input 16 | 400 | `--text-2` |
Letter-spacing: -0.01em on 34 px titles, 0 elsewhere.

### Icons in the reference
Outline, ~1.6 px stroke at 22 px, round caps. Header icons 20, nav icons 22, card icon 22-24. Our own set
(`src/components/Icon.tsx`) is drawn the same way; it stays (see icon sizes below).

---

## (b) Design system

All tokens live in **one file: `src/styles/tokens.css`** (new). `base.css` keeps only resets/layout; `themes.css` is
replaced by the scheme blocks at the end of `tokens.css`. No feature CSS may contain a hex/rgb colour: they reference
tokens (exceptions: `transparent`, `currentColor`, and the per-scheme blocks in `tokens.css`).

Migration aid: the old variable names (`--accent-50..800`, `--fg`, `--fg-2`, `--fg-3`, `--surface`, `--card`, `--card-2`,
`--line`, `--line-2`, `--moss`, `--panel`, `--shadow`, `--t-*`) are re-pointed at the new tokens in a clearly marked
"legacy aliases" block in `tokens.css` so nothing renders unstyled mid-migration; each feature CSS is then moved to the
new names and the alias block is deleted at the end.

### Fonts
- Add dependency `@fontsource/poppins`. Import only the Latin files, weights 300/400/500/600, in `src/main.tsx`:
  `@fontsource/poppins/latin-300.css`, `latin-400.css`, `latin-500.css`, `latin-600.css`. Vite bundles the woff2 files
  (self-hosted, precached by the service worker).
- Remove the Google Fonts `<link>`/preconnects from `index.html` and remove `https://fonts.googleapis.com` /
  `https://fonts.gstatic.com` from the CSP in `vite.config.ts` (style-src, font-src, connect-src become `'self'` only,
  plus `'unsafe-inline'` for styles as today). Remove the fonts exception from the CSP e2e test.
- `--font: "Poppins", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;` `font-synthesis: none;`
  Numbers: `font-variant-numeric: tabular-nums` on `.num` (Poppins digits are already equal width; keep the rule).

### Colour tokens: shared (every scheme)
```
color-scheme: dark;
--bg:            #0f0f0f;   /* page */
--top:           #101010;   /* body background-color: iPhone status-bar strip + theme-color */
--haze-1:        rgba(255,255,255,0.07);  /* radial, 85% 0% */
--haze-2:        rgba(255,255,255,0.03);  /* radial, 0% 60% */
--text:          #f5f5f5;   /* 17.3:1 on bg, 13.9:1 on card */
--text-2:        #b0b0b0;   /* secondary: 5.8:1 on the lightest surface (#333) */
--text-3:        #9c9c9c;   /* tertiary/meta: 4.6:1 on #333, 6.9:1 on bg */
--text-title-1:  #a3a3a3;   /* title line 1 (large text) */
--text-off:      #6b6b6b;   /* disabled text only (exempt) */

--glass-1:       rgba(255,255,255,0.10);  /* card gradient start (top-left) */
--glass-2:       rgba(255,255,255,0.035); /* card gradient end */
--glass-solid:   #1f1f1f;   /* fallback / opaque card where blur is impossible */
--fill-1:        rgba(255,255,255,0.05);  /* tags, list rows, inputs at rest */
--fill-2:        rgba(255,255,255,0.08);  /* unselected chips, icon circles */
--fill-3:        rgba(255,255,255,0.12);  /* hover/pressed of fills, nav circles */
--rim:           rgba(255,255,255,0.08);  /* 1px card border */
--rim-2:         rgba(255,255,255,0.12);  /* chips, buttons, tags */
--rim-control:   rgba(255,255,255,0.34);  /* inputs, checkboxes, toggles off: >= 3:1 boundary */
--highlight:     inset 0 1px 0 rgba(255,255,255,0.12);   /* glass top edge */
--divider:       rgba(255,255,255,0.07);

--float:         rgba(30,30,30,0.62);  /* nav capsule, sheets' header band, toast backing (with blur) */
--float-solid:   #1c1c1c;               /* same, when backdrop-filter unsupported */
--overlay:       rgba(16,16,16,0.40);   /* frosted caption strip on card visuals (with blur) */
--scrim:         rgba(0,0,0,0.58);      /* behind sheets */
--scrim-mix:     58%;                   /* body strip colour while a sheet is open: color-mix(#000 58%, var(--top)) */

--visual-bg:     radial-gradient(120% 90% at 78% 0%, rgba(255,255,255,0.16) 0%, transparent 58%),
                 linear-gradient(180deg, #2a2a2a 0%, #141414 100%);  /* the "photo" well of tool cards */
--visual-ink:    rgba(255,255,255,0.92);  /* strokes/text drawn in visuals */
--visual-faint:  rgba(255,255,255,0.14);  /* grid, tracks, empty cells in visuals */

--badge:         #ff5f52;   /* notification dot, 6.1:1 on #1c1c1c */
--danger:        #ff8f8a;   --danger-bg: rgba(255,95,85,0.14);   --danger-rim: rgba(255,143,138,0.35);
--warn:          #ffb35c;   --warn-bg:   rgba(255,170,80,0.14);
--info-bg:       rgba(255,255,255,0.06);

/* tags (status/priority/kind): dark fill, light text, all >= 4.5:1 */
--t-gray-bg:#2a2a2a; --t-gray-fg:#d0d0d0;
--t-amber-bg:#3d2608; --t-amber-fg:#ffb067;
--t-red-bg:#40161a;   --t-red-fg:#ff8f8a;
--t-blue-bg:#112443;  --t-blue-fg:#8dc0ff;
--t-violet-bg:#261c45;--t-violet-fg:#c3b0ff;
--t-pink-bg:#3d1733;  --t-pink-fg:#ffa0d5;
--t-teal-bg:#0d302c;  --t-teal-fg:#7fe0d1;
--t-clay-bg:#2e2419;  --t-clay-fg:#dbb894;
--t-green-bg: var(--accent-soft); --t-green-fg: var(--accent-text);   /* "Done", "Low": follow the accent */

/* project / habit colours (bars, dots, swatches): light enough for 3:1 on cards */
--c-moss:#9cc47a; --c-amber:#f0b354; --c-orchid:#e58aa8; --c-sky:#82b6ea;
--c-violet:#b39cf0; --c-clay:#d9a074; --c-teal:#6fd1c2; --c-stone:#a8a29a;
```

### Colour tokens: per scheme (accent)
Each scheme sets only these (plus a tint of `--bg/--top/--haze-1`). `--pill-from/mid/to` paint every "light pill"
(selected chip, primary button, See-details pill, active nav item, toggles on, progress fills).

| Token | graphite (default) | sage | lagoon | dusk | mist | volt |
|---|---|---|---|---|---|---|
| `--accent` | #e8e8e8 | #a8cf86 | #5cc8e0 | #c99be0 | #9db8d0 | #ffe817 |
| `--accent-text` (accent as text on cards; >= 6.6:1 on #262626) | #ffffff | #a8cf86 | #5cc8e0 | #c99be0 | #9db8d0 | #ffe817 |
| `--accent-soft` (tinted fill) | rgba(255,255,255,0.12) | rgba(168,207,134,0.16) | rgba(92,200,224,0.16) | rgba(201,155,224,0.16) | rgba(157,184,208,0.16) | rgba(255,232,23,0.14) |
| `--pill-from` | #f5f5f5 | #c9e6ad | #9fe6f3 | #e3c6f2 | #c9dbea | #fff88a |
| `--pill-mid` | #d6d6d6 | #a8cf86 | #5cc8e0 | #c99be0 | #9db8d0 | #ffe817 |
| `--pill-to` | #a8a8a8 | #86b35f | #2ea3bf | #b07dcc | #7095b5 | #ffc400 |
| `--on-accent` (ink on pills; contrast vs pill-to / pill-from) | #141414 (7.8 / 16.5) | #13200b (7.0 / 12.4) | #03262f (5.4 / 11.4) | #2a1035 (5.4 / 11.1) | #102030 (5.2 / 11.6) | #141100 (11.9 / 17.2) |
| `--glow-rgb` (pill shadow tint) | 0,0,0 | 134,179,95 | 46,163,191 | 176,125,204 | 112,149,181 | 255,210,0 |
| `--bg` / `--top` | #0f0f0f / #101010 | #0e100d / #0f110e | #0d1012 / #0e1113 | #100e11 / #110f12 | #0e0f11 / #0f1012 | #070706 / #0b0b09 |
| `--haze-1` | rgba(255,255,255,0.07) | rgba(168,207,134,0.12) | rgba(92,200,224,0.12) | rgba(201,155,224,0.12) | rgba(157,184,208,0.12) | rgba(255,226,20,0.10) |
| Settings swatch (accent, haze, page) | #e8e8e8, #3a3a3a, #0f0f0f | #a8cf86, #2a3622, #0e100d | #5cc8e0, #173540, #0d1012 | #c99be0, #33263b, #100e11 | #9db8d0, #26313b, #0e0f11 | #ffe817, #604e0d, #070706 |

- **graphite** is the default: shown when nothing (or an unknown value) is stored; it has **no** `data-scheme`
  attribute (`:root` block). `DEFAULT_THEME = 'graphite'`, listed first in `THEMES` ("Graphite - Monochrome glass, as
  in the reference."). Every other scheme including **sage** is `html[data-scheme="<id>"]`. `public/theme-boot.js`
  sets the attribute for any valid stored id except `graphite` (today it skips `sage`: change that condition).
  `setTheme('graphite')` removes the key; a stored `'sage'` stays honoured.
- `index.html` theme-color and the manifest `theme_color`/`background_color` become `#101010` / `#0f0f0f`;
  `<meta name="color-scheme" content="dark">`; `apple-mobile-web-app-status-bar-style` stays `default` (with a dark
  page iOS draws a light clock, as Volt does today).
- Logo: add `public/img/logo-graphite.jpg` (the H in white/silver on near-black, same size as the others) and make
  `AppLogo` fall back to `graphite`. Re-tint the other five logo files only if they look wrong on the dark page.
- Mood lines (Settings): Sage "Soft green light on dark glass.", Lagoon "Sea-blue light on dark glass.", Dusk "Lilac
  evening light on dark glass.", Mist "Quiet slate blue on dark glass.", Volt "Electric yellow on a near-black night."

### Typography scale
`--fs-display 34px/40px` (title lines; clamp(28px, 8.7vw, 34px) so it fits 320), `--fs-h1` = display,
`--fs-h2 20px/28px 500` (section heads), `--fs-h3 17px/24px 500` (sub-sections, sheet section heads),
`--fs-title 18px/24px 500` (card titles), `--fs-body 15px/22px 400`, `--fs-sm 13px/18px 400` (meta, subtitles),
`--fs-xs 12px/16px 500` (table headers, eyebrows: uppercase + 0.06em), `--fs-num-xl 64px/1 300` (focus timer),
`--fs-num-l 40px/1 400` (big figures: year, Q4, %, level), `--fs-num-m 22px/1 500` (KPI tiles).
Weights in use: 300, 400, 500, 600 only. Body text colour `--text`; long paragraphs `--text-2`.
**Inputs, selects and textareas: 16px minimum, always** (no iOS zoom-on-focus).

### Spacing scale
`--s-1 4 · --s-2 8 · --s-3 12 · --s-4 16 · --s-5 20 · --s-6 24 · --s-7 32 · --s-8 40`.
Page gutter `--gutter: clamp(16px, 5.1vw, 20px)` (20 at 390, 16 at 320) plus safe-area left/right.
Vertical rhythm on a screen: header row -> title 18; title -> chips/controls 20; between cards 16; inside cards 14-16;
section head -> its content 12.

### Radii
`--r-card 32` (cards), `--r-visual 24` (visual wells inside cards, big tiles), `--r-tile 20` (small tiles, list
cards inside cards, overlay strip), `--r-field 18` (textareas, multi-line fields), `--r-sheet 32` (sheet top corners),
`--r-pill 999` (chips, tags, buttons, search, nav, single-line inputs), circles 50%.

### Shadows, borders and the glass recipe
```
--shadow-card:  0 24px 48px -24px rgba(0,0,0,0.75), 0 2px 6px rgba(0,0,0,0.25);
--shadow-float: 0 18px 40px -12px rgba(0,0,0,0.70), 0 2px 8px rgba(0,0,0,0.35);
--shadow-pill:  0 10px 22px -8px rgba(var(--glow-rgb),0.55), inset 0 1px 0 rgba(255,255,255,0.85),
                inset 0 -2px 6px rgba(0,0,0,0.18);
```
- **Glass card** (`.card`, `.panel`, tool cards): `background: linear-gradient(155deg, var(--glass-1) 0%,
  var(--glass-2) 55%, rgba(255,255,255,0.03) 100%), var(--bg)` (the trailing opaque layer keeps it identical without
  blur), `border: 1px solid var(--rim)`, `box-shadow: var(--highlight), var(--shadow-card)`, radius 32, padding 18.
  Cards do **not** use backdrop-filter (only the page is behind them; blur would cost GPU for nothing on iOS).
- **Floating glass** (nav capsule, sticky bands, sheets, toast, visual overlays): `background: var(--float);
  -webkit-backdrop-filter: blur(24px) saturate(140%); backdrop-filter: blur(24px) saturate(140%);` border 1px
  var(--rim-2), `box-shadow: var(--highlight), var(--shadow-float)`. Write the blur values literally in both
  properties. `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))` -> use
  `--float-solid`.
- **Light pill** ("metallic"): `background: linear-gradient(135deg, var(--pill-from) 0%, var(--pill-mid) 50%,
  var(--pill-to) 100%); color: var(--on-accent); box-shadow: var(--shadow-pill); border: 0`.
- Focus ring: `outline: 2px solid var(--accent); outline-offset: 3px` (on light pills: `outline-color: var(--text)`).

### Icon sizes (Icon.tsx, 24 grid, stroke from `--icon-stroke`)
Nav 22 · header circles 20 · card icon circle 22 · chips 16 (optional, only Home chips show none, like the reference)
· list rows/meta 14-16 · buttons 16-18 · empty states 26. Icon colour = `currentColor`. Stroke weights stay
`--icon-bold 2.4` / `--icon-line 1.4` (Settings "Icon style"); the reference itself looks like Soft Line.
Icons to add to `Icon.tsx` (same rules: geometry only, dot = zero-length segment, parallel lines >= 4.5 apart):
No `mail` icon is needed (Home uses plus there). Add `grid` (2x2 rounded squares, for the "All" chip / overview), `timer`
(stopwatch: circle r 8 at 12,13 + crown "M12 3.5v2M9.5 3.5h5" + hand), `sparkle` (optional, for the empty "no result"
visual). `bell`, `search`, `user`, `lock`, `plus`, `gear`, `home`, `habit`, `target`, `flag`, `stats` already exist.

### Components (class names in brackets; keep existing names where they exist)

**Buttons**
| Variant | Spec |
|---|---|
| Primary (`.btn.pri`) | light pill; min-height 48, padding 0 22, font 14/500, icon 16 gap 8. :active scale(0.97). Disabled: opacity 0.45 + `filter: var(--off-filter)` (all schemes: `grayscale(1)`), no shadow. |
| Secondary (`.btn`) | fill `--fill-2`, rim `--rim-2`, text `--text`, min-height 44, padding 0 18. Hover/active `--fill-3`. |
| Ghost (`.btn.ghost`) | transparent, text `--text-2`, min-height 44. |
| Danger (`.btn.danger`) | fill `--danger-bg`, rim `--danger-rim`, text `--danger`. |
| Small (`.btn.sm`) | min-height 44 still (hit area); visual 36 high via inner padding. |
| Round icon button (`.round-btn`) | 46 circle, fill `rgba(255,255,255,0.04)`, rim `--rim-2`, icon 20 `--text`. `.green` variant (Projects "New task") -> light pill circle. `.sm` -> 40 visual inside a 44 hit area. Badge: 8 px `--badge` dot at top-right (top 9, right 10) with a 2 px `--bg` ring. |
| Icon button (`.iconbtn`) | 44 x 44 transparent, icon 18 `--text-3`, hover `--fill-1` circle. |
| Text link (`.linkish`, section "View all") | `--accent-text`, 14/500, underline on hover, min hit 44 tall. |

**Chips and tabs**
- Chip row (`.chip-row`, Home filters and Projects sub-tabs): flex, gap 8, `overflow-x: auto`, scrollbar hidden,
  `scroll-snap-type: x proximity`, bleeds to the screen edge: `margin-inline: calc(-1 * var(--gutter)); padding-inline:
  var(--gutter); scroll-padding-inline: var(--gutter)`. Chip (`.chip-tab`): height 46, padding 0 22, radius 999, fill
  `--fill-2`, rim `--rim-2`, 14/500 `--text`. Selected (`aria-pressed="true"` / `aria-selected="true"`): light pill,
  rim 0. Transition background/colour 200ms.
- Segmented control (`.seg`, `.tabs.st-tabs`, WeekTasks "This week / All open", focus modes): a capsule `--fill-1`
  with rim `--rim`, padding 4, radius 999; equal-width segments min-height 44, 14/500 `--text-2`; selected segment =
  light pill. Used where all options must be visible at once (Stat Check's 4 tabs at 320 px: labels only; icons shown
  at >= 420 px).
- Live chip (`.chip.live`, running timer on other tabs): light pill, visual height 32 inside a 44 hit area,
  12-13/500, play icon 11.

**Tags** (`.pill`, fact tags): height 30, padding 0 12, radius 999, 12.5/500 (13 below 360), fill `--fill-1`, rim
`--rim-2`, text `--text-2`. Coloured status tags (`.t-*`) use the tag tokens with no rim. `.pill.dot::before` 6 px dot.

**Inputs**
- Single-line (`.field`, `.add input`, `input[type=date]`, `select.field`): min-height 48, radius 999, padding 0 18,
  fill `--fill-1`, border 1 px `--rim-control`, 16px text `--text`, placeholder `--text-3`. Focus: border `--accent`,
  plus `box-shadow: 0 0 0 3px var(--accent-soft)`. `color-scheme: dark` so the date picker is dark.
- Multi-line (`textarea`): radius 18, padding 14 16, same colours.
- Add rows (`.add`: input + Add button): input flex 1, button primary sm.
- Range (`input[type=range]`, Wheel of life): track 6 px `--fill-3`, filled part light-pill gradient (via
  background-size), thumb 28 circle `--pill-from` with `--shadow-float`; hit height 44.
- PIN field: see Lock screen.

**Search pill** (`.search`): collapsed state = 44 high, auto width (~124), radius 999, fill
`rgba(255,255,255,0.04)`, rim `--rim-2`, icon 18 `--text-2` at left 16, the `<input type=search>` itself inside with
placeholder "Search" (16px font; it is the real field, so a tap focuses it directly and raises the iOS keyboard).
Expanded (`:focus-within` or has text): the pill takes its own full-width row under the title (height 52), placeholder
"Search tasks, habits, goals, projects..." , clear "x" iconbtn at the right, and a "Cancel" ghost text button that
blurs and clears. Transition: width/row change 240ms (none under reduced motion).

**Bottom nav** (`.dock` > `.dock-in` > `.dock-item`): see the screen section (c) "Bottom nav".

**Cards**
- Plain card / panel: glass card recipe, padding 18, radius 32; section head inside: h2 20/500 + right link.
- Tool card (Home): see Home.
- List-in-card rows (`.rowlist li`, habits/tasks rows): min-height 56, padding 12 14, radius 20, fill `--fill-1`,
  gap 8 between rows (no dividers), checkbox left, text 15/500, meta 13 `--text-3`, trailing icon 16 `--text-3`.
- Task card (`.task-card`): radius 24, padding 16, fill `--fill-1`, rim `--rim`; left colour bar = 3 px rounded bar in
  the project colour (`.bar-l::before`); title 16/500; tags row; footer meta 13 `--text-3` + status/priority selects
  as tags. Done: title `--text-3` with line-through.

**Checkbox** (`.ck`): 26 circle, border 1.5 px `rgba(255,255,255,0.45)`, transparent; checked: light pill gradient
with an `--on-accent` tick (2 px); `.ck.lg` 40 circle (habit cards). Always wrapped in a 44 x 44 hit area (`.hit`).

**Toggle** (`.pv-switch`, reminder on/off): 51 x 31 track radius 999; off: fill `--fill-3`, border `--rim-control`,
knob 27 `#d9d9d9`; on: light pill gradient track, knob `--on-accent` (#141414 in graphite). Knob slides 200ms. Wrapped in a 44 high label.

**Progress**: bar (`.bar`) height 8, radius 999, track `--fill-2`, fill light pill gradient (graphite: greys). Ring
(day ring, focus dial, goals %): track stroke `--visual-faint`, value stroke `--accent` with round caps, width 8-10.

**Charts** (Radar, TrendChart, Insights bars, MonthHeat): grid `--divider`, axis labels 12/500 `--text-3`, series
stroke `--accent` 2 px, area fill `rgba(accent, 0.16)` (`--radar-fill: 0.16; --area-fill: 0.16` everywhere),
heat-map steps: `--fill-1` (0) then accent at 25/50/75/100% opacity over the card; today's cell ring `--text`.

**Sheets / modals** (`.veil`, `.modal`): bottom sheet. Veil `--scrim` + `blur(6px)` (both prefixes). Sheet: width
min(100%, 600), radius 32 32 0 0 (on >= 600 px wide screens a centred dialog with all corners 32), floating glass
recipe but `rgba(22,22,22,0.88)`, padding 8 20 calc(20px + env(safe-area-inset-bottom)), grabber 36 x 5 radius 3
`rgba(255,255,255,0.25)` centred 8 from the top (decorative), header row: title 22/500 + close `.round-btn.sm`
(aria-label "Close"). `max-height: calc(100dvh - env(safe-area-inset-top) - 12px)` (fallback 100vh) and
`overflow-y: auto; overscroll-behavior: contain`. Footer (`.modal-f`) sticky at the bottom with a fade from transparent
to the sheet colour, buttons right-aligned, primary last. Body strip while open: `color-mix(in srgb, #000
var(--scrim-mix), var(--top))` as today.

**Notices** (`.notice`): radius 20, padding 14 16, fill `--info-bg`, rim `--rim`, info icon 18, 14/400 `--text-2`.
`.warn`: `--warn-bg`, text `--warn`, rim `rgba(255,179,92,0.35)`. Placed directly under the screen's header row.

**Toast** (`.toast`): light pill, 14/500 `--on-accent`, padding 12 20, min-height 44, max-width calc(100% - 2 *
gutter), fixed, centred, bottom = nav bottom + 64 + 12. Enter: opacity 0 -> 1 and translateY(12px) -> 0 over 220ms;
leave 160ms. `role="status"` stays.

**Empty states** (`.empty`, `.st-empty`): inside a card, centred column: 56 icon circle (`--fill-2`, rim, icon 26
`--text`), message 15/400 `--text-2` max 30ch, then a primary pill. Small empties inside lists: one line 14 `--text-3`.

**Motion tokens**: `--ease: cubic-bezier(0.2, 0.8, 0.2, 1)`, `--t-fast 160ms`, `--t-med 240ms`, `--t-slow 360ms`.
Press feedback on cards, chips, pills: `transform: scale(0.97)` on `:active`, 120ms. Card entry on Home: fade +
translateY(8px) staggered 40ms (Web Animations API or CSS `animation-delay`), once per visit. Nav active pill: width
and background transition `--t-med`. Sheets: translateY(100%) -> 0 over `--t-slow`. Number changes (timer) no
animation. `@media (prefers-reduced-motion: reduce)`: all of the above become instant (`transition-duration: 0.01ms;
animation: none`); no transforms on press.

---

## (c) Screen-by-screen layout plan

Common frame for every screen:
- `#root` scrolls (unchanged); `.shell` max-width 600, padding-inline `max(var(--gutter), env(safe-area-inset-*))`,
  padding-top `calc(env(safe-area-inset-top) + 8px)`, padding-bottom `calc(var(--nav-h) + var(--nav-bottom) + 28px)`
  where `--nav-h: 64px; --nav-bottom: max(14px, calc(env(safe-area-inset-bottom) - 10px))`.
- **Header row** (`.app-head` on Home, `.screen-head` elsewhere): identical box on every screen: height 50, flex,
  align centre, gap 8. Same top and height everywhere (existing e2e rule).
- **Title block** under it (margin-top 18): line 1 = `<p class="title-1">` grey light 34; line 2 = the screen's
  `<h1>` 34/400 white. Only line 2 is the heading (tests look up `heading level 1, name exact`).
- The status-bar band (`body::before`, shows once scrolled) keeps working with the new `--top`/haze.
- Page background: `body { background-color: var(--top); background-image: radial-gradient(70% 40% at 85% 0%,
  var(--haze-1), transparent 70%), radial-gradient(60% 35% at 0% 60%, var(--haze-2), transparent 72%),
  linear-gradient(var(--bg), var(--bg)); background-attachment: fixed; }` (keep the existing `--page-art` structure so
  the iPhone strip matches).

### Home (`#home`)
Order, top to bottom:
1. **Header row** `.app-head`:
   - Left: the brand glyph: `AppLogo` (themed H, 40 x 40, radius 12, no ring), `alt=""`, followed by a visually-hidden
     "Harmony OS" text inside `.app-head` (accessible name; e2e checks `.app-head` contains "Harmony OS"). Not a control.
   - Right (gap 8): **Bell** `.round-btn` 46, aria-label "Reminders": navigates to `#home-reminders`. Shows the
     `--badge` dot when any reminder is due today..in 3 days, or Stat Check training has unchecked quests today.
     **Plus** `.round-btn` 46, aria-label "Add" (replaces the reference's mail): opens Quick add (existing modal).
     **Avatar** 50 circle with the themed H logo image filling it (object-fit cover) inside a 2 px `--rim-2` ring,
     aria-label "Settings", title "Settings": opens the Settings sheet. (So Home keeps exactly one "Settings" button.)
2. **Title block**: line 1 = the greeting (`Good evening`, same logic as today), line 2 = `<h1>Harmony OS</h1>`, both
   at `clamp(28px, 8.7vw, 34px)` (line 1 weight 300 grey, line 2 weight 400 white); the date ("Fri 11 Dec") is appended to line 1 in
   `--text-3` 15 px when width >= 375 ("Good evening · Fri 11 Dec"). The **search pill** sits on line 2's row, right
   aligned (flex, `align-items: flex-end`, gap 8, `flex-wrap: wrap` so it drops under the title if there is no room).
3. **Search** (existing `HomeSearch` logic and results, restyled): expanded state as in the component spec. While the
   query is non-empty the chip row and the tool cards are hidden and the results card shows in their place:
   glass card, count line 13 `--text-3`, rows = list rows (kind icon circle 36 `--fill-2` + title 15/500 + detail 13
   + chevron), max 12 + "n more". A reminder hit navigates to `#home-reminders`; task/habit/project open their editor
   sheet; goal links to `#goals` (as today).
4. **Chip row** (filters the tool cards; `role="group"`, aria-label "Show on Home"; buttons with `aria-pressed`):
   `All · Today · Habits · Tasks · Focus · Plans · Stats`. Membership:
   | Chip | Cards shown |
   |---|---|
   | All (default) | all 9 |
   | Today | Today, Tasks, Habits, Reminders, Time |
   | Habits | Habits, Stat Check |
   | Tasks | Tasks, Projects |
   | Focus | Focus, Time |
   | Plans | Projects, Goals |
   | Stats | Stat Check |
   The last chip picked is remembered for the visit (module variable, as today); first visit = All; when the focus
   timer is running the Focus card is moved to the top of every filter.
5. **Tool cards** (`<ul class="tools">`, gap 16), one per tool, in this order: Today, Focus, Habits, Tasks,
   Reminders, Projects, Goals, Stat Check, Time.

**Tool card anatomy** (`.tool-card`, an `<li>` containing an `<article aria-labelledby>`):
- Glass card, radius 32, padding 18.
- Head: icon circle 52 (`--fill-2`, rim `--rim-2`, `--highlight`, icon 22 `--text`) + text column: title 18/500
  (`<h2>`), subtitle 13 `--text-3` (one line, ellipsis).
- Facts: 2-5 tags (component "Tags"), margin-top 14, wrap.
- Visual well: margin-top 16, radius 24, height 248 (220 below 360 px wide), `--visual-bg`, `overflow: hidden`,
  `position: relative`. Contains the live visual (SVG/CSS, drawn from store data, `role="img"` with a full text
  `aria-label` summary) and, at the bottom, the **overlay strip**: absolute, inset auto 10 10 10, min-height 66,
  radius 20, `--overlay` + `blur(16px)` (both prefixes), rim `rgba(255,255,255,0.10)`, padding 10 10 10 16, flex
  space-between. Left: caption (2 lines max): **number 15/600 `--text`** + rest 15/400 `--text-2`. Right: the
  **light pill** (min-height 46, padding 0 20, 14/500) = the card's action (a real `<a href>` or `<button>`, with an
  aria-label that names the tool, e.g. "Open Focus timer").
- Live visuals must draw the content in the top ~170 px of the well (the overlay covers the bottom 76).
- The whole card is not a link (avoids nested interactive elements); only the pill and any controls inside are.

| Card | Subtitle | Facts (tags) | Visual (top 170 px) | Caption | Pill -> target |
|---|---|---|---|---|---|
| **Today** (icon `sun`) | weekday, date | "n tasks due", "n habits", "n reminders", "n overdue" (red tag, only if > 0) | Day ring 120 (done/total today, big number 34/300 in the centre) left; right a column of the next 3 items (task/habit/reminder rows: 8 px dot + 13 px text, `--visual-ink`) | "**2 of 4** done today" | "See today" -> `#home-today` |
| **Focus timer** (`clock`) | current mode ("Focus · 25 min") | "Focus 25", "Short 5", "Long 15", "n sessions today" | Live dial: 150 ring, remaining time 40/300 tabular in the centre, ring fill = elapsed (updates every second only while running and on screen); a 44 round play/pause light button right of the dial that starts/pauses the timer directly | "**0** sessions today" / "**18:42** left" while running | "Open timer" -> `#home-focus` |
| **Habits** (`habit`) | "n of m done today" | "Best streak n", "n% this week", "m habits" | Week grid: one row per habit (max 4, then "+n"), 7 day dots 16 px (done = accent, missed = `--visual-faint`, today ringed), habit name 13 px on the left | "**n** day best streak" | "Tick today" -> `#home-habits` |
| **Tasks** (`check`) | "n open · n this week" | "n overdue" (red), "n high", "n quick to-dos" | Stack of the next 3 open tasks as mini rows (empty circle 14 + title 13/500 + due tag), slightly offset like stacked cards | "**n** due this week" | "See tasks" -> `#home-tasks` |
| **Reminders** (`bell`) | next reminder's title | "n coming up", "next in n days" | Big date tile: day number 56/300 + month 13 uppercase, beside it the next 2 reminders with countdown | "**In 4 days**: Dentist check-up" | "See reminders" -> `#home-reminders` |
| **Projects** (`target`) | "n projects · n open tasks" | one tag per project (max 3) "Name n/m" | Per-project progress bars (max 4): name 13 + 8 px bar in the project colour + "n/m" | "**n%** of all tasks done" | "Open projects" -> `#projects` |
| **Goals** (`flag`) | "Q4 · Oct - Dec" | "n goals this quarter", "n done this year", "n days left" | Quarter ring 120 with % in the centre + four mini quarter bars Q1-Q4 (current highlighted) | "**n of m** goals done" | "Open goals" -> `#goals` |
| **Stat Check** (`stats`) | latest class + level, or "No result yet" | "Level n", "n runs", "Day n of 30" (if training) | Mini stat web (existing `Radar`, 160 px, accent stroke, labels hidden); before the first run an empty decagon outline with "?" in the centre | "**3** quests today" / "Take the test" | "See results" -> `#stats-results` (or "Take the test" -> `#stats-test` when no run) |
| **Time** (`cal`) | "How much has gone" | "Year n%", "Month n%", "Week n%" | The existing analog `Clock` (140, keeps `role="img"` "Clock showing ...") + the four `TimeBars` to its right | "**n%** of the year gone" | "See time" -> `#home-time` |

**Home detail screens** (Home sub-routes; `parseHash` already gives `sub`): `#home-today`, `#home-focus`,
`#home-habits`, `#home-tasks`, `#home-reminders`, `#home-time`. Each renders the standard `.screen-head` (back circle
-> `#home`, aria-label "Back to Home"; right: the Settings round button) + title block + the existing panels,
restyled, so nothing is lost:
| Route | Title line 1 / h1 | Content (existing components) |
|---|---|---|
| `#home-today` | weekday date / "Today" | `ProjectsRow` (horizontal project cards), `ScheduleCard` (week pills + that day's tasks, habits, reminders, "Open schedule"), `ExampleNotice` |
| `#home-focus` | mode / "Focus timer" | `FocusTimer` (mode segmented control, big dial, Start/Pause light pill, reset + settings icon buttons, minutes fields, stats tiles) |
| `#home-habits` | "n of m done" / "Today's habits" | `HabitsToday` (checkboxes; "View all" -> `#habits`), `QuestsToday` ("Training" link -> `#stats-training`) |
| `#home-tasks` | "n open" / "Tasks" | `QuickList` (quick to-dos + add row), `WeekTasks` (This week / All open segmented + task cards) |
| `#home-reminders` | "n coming up" / "Reminders" | `Reminders` (list + add row with date input) |
| `#home-time` | "How much has gone" / "Time" | `TimeCard` (clock + bars) |
Entering a detail scrolls `#root` to 0; going back restores Home's previous scroll position (store it on leave).
The `HomeChip` type grows to the new chip ids; `HomeView`'s `initial` test hook stays.

### Habits (`#habits`)
- Header row: back circle | right: Settings. Title: line 1 = selected day ("Friday, 11 Dec"), h1 "Habits".
- **Week strip** (`WeekStrip`): a glass card: top line "7 - 13 Dec" 15/500 + "This week · 60% done so far" 13
  `--text-3` between two 40 round-btn.sm arrows; then 7 date pills (each flex 1, min-width 40, height 68, radius 22,
  `--fill-1` rim `--rim`; weekday 11/500 uppercase `--text-3`, day number 18/500; dot under days with activity;
  selected day = light pill; future days 40% opacity and disabled).
- **Day habits** (`DayHabits`): one glass card per habit, radius 28, padding 16: left 3 px colour bar, name 17/500,
  progress dots (5 days) + "4 of 5 days" 13; right a 52 round tick button (`.ck.lg`-style: rim when open, light pill
  with tick when done); footer meta: streak (flame 14) + "17% in 30 days" (line icon). Add row at the end ("New
  habit, e.g. Read 20 pages" + Add) inside its own card.
- **Morning routine** (`Routine`): glass card, head (sun icon circle 40 + "Morning routine" 17/500 + "0 of 1 done"),
  progress bar, rows with checkbox + x remove iconbtn, add row.
- **Calendar** (`MonthHeat`): glass card, month nav arrows, 7-column heat grid (cells 36-40 square radius 10, steps
  per the chart rules; selected day ringed `--text`, tapping picks the day and scrolls back to the strip, as now).
- **Consistency** (`HabitStats`): glass card with stat tiles (2 columns, radius 20, `--fill-1`, number 22/500 +
  label 13 `--text-3`) and per-habit bars.

### Projects (`#projects`)
- Header row: back | right: **New task** `.round-btn.green` (light pill circle, plus icon, aria-label "New task").
- Title: line 1 = "2 projects · 4 open tasks · **1 overdue**" (overdue in `--danger`), 15/400 when longer than fits
  at 34 px (line 1 uses `--fs-display` only on Home; on other screens line 1 is 17/400 `--text-title-1` if it is a
  sentence; see decision 12), h1 "Projects".
- Sub-tabs (`.tabs.pv-tabs`, role tablist): chip row style (scrolls, bleeds right, selected = light pill) with icons
  16: By project · Board · All · Throughput. Selected tab revealed on change (existing `revealSelected`).
- Tools row: "New project" secondary button (plus icon) left; "Hide done" toggle right.
- **By project** (`ByProject`): per project a section: header row (8 px colour dot, name 18/500, count badge 24
  circle `--fill-2`, collapse chevron iconbtn), progress bar + "1 of 3 done" 13; then task cards (component spec)
  stacked with gap 10. "No project" group last.
- **Board** (`Board`): horizontal snap scroller of columns (Not started / In progress / Done), each column 280 wide
  glass card radius 28, header "Not started · 3", compact task cards inside; bleeds right like chips; no page-level
  horizontal overflow (scroller has `overflow-x: auto; max-width: 100%`).
- **All** (`AllTasks` + `TaskTable`): glass card containing a `.scroll-x` table: header 12/500 uppercase `--text-3`,
  rows min-height 52 separated by `--divider`, title 15/500, status/priority as tag selects (`select.pillsel`: 16px font, tag height 32; see decision 9), due cell coloured when
  late/soon. Narrow screens (< 430) keep the existing narrow table mode.
- **Throughput** (`Insights`): KPI tiles grid 2 x 2 (radius 20, `--fill-1`, number 26/500, label 13), "Weekly
  throughput" bar chart card, "Load per project" bars card.
- Task editor sheet (`TaskModal`): see Modals.

### Goals (`#goals`)
- Header row: back | Settings. Title: line 1 = "This year · 0 of 1 goal done", h1 "Goals".
- **Year switcher** (`.gl-year`): row: round-btn.sm prev | "2026" 40/400 tabular centred | round-btn.sm next.
- **Current quarter** (`QuarterPanel now`): glass card: "Now" light tag, "Q4" 40/400 + "Oct - Dec" 13; right big
  "0%" 40/300 + "done"; progress bar; meta "0 of 1 done · 21 days left"; goal rows (checkbox + title 15/500 + x
  remove), add row ("Add a goal" + Add).
- **Rest of the year**: h2 20/500, then the other three quarters as glass cards (left colour bar in the quarter
  colour, "Q1 Jan - Mar", bar, rows / "No goals set.", add row).
- **Wheel of life** (`WheelPanel`): glass card: h2 + updated date 13; `Radar` 280 max (accent stroke, fill 0.16,
  labels 12/500 `--text-2`); 8 area sliders (label 14/500 + value 15/500 tabular + range input per spec).

### Stat Check (`#stats`, sub-routes `-test`, `-results`, `-history`, `-training`)
- Header row: back | Settings. Title: line 1 = summary (`.st-sum`: "Ten stats, a class, and what to train next." or
  "n runs saved"), h1 "Stat Check".
- **Sub-tabs**: segmented control (all 4 visible at 320-440): Test · Results · History · Training (role tablist).
- **Test / start** (`StartScreen`): hero glass card: h2 "Build your character sheet" 24/500, intro 15 `--text-2`
  (bold spans `--text` 600); 4 fact tiles (Questions 32, Minutes 8, Stats 10, Quests 3) as a 4-column grid of tiles
  (radius 20, `--fill-1`; eyebrow 11/500 uppercase `--text-3`, number 22/500; the first tile = light pill style);
  primary "Start" full width 52 (play icon); when a test is in progress "Continue" primary + "Start over" ghost;
  then "Stat web" card with the empty radar, and the list card of what you get (icon circles 36).
- **Quiz** (`QuizScreen`, minimal chrome: the nav is hidden via `useMinimalChrome`, as now): top: progress bar
  (8 px, light pill fill) + "12 / 32" 13 tabular + kind tag; question card: h2 22/500; answers = tall buttons (min
  64, radius 22, `--fill-1`, rim `--rim-2`, number badge 32 circle `--fill-2` + text 15; chosen = light pill with
  badge inverted); Back ghost + Pause ghost row; the live stat web in a card below.
- **Results** (`ResultsScreen`): hero card: eyebrow date 12 uppercase, class name 28/500, level "Lv 7" in a light
  tag, level progress bar, copy 15 `--text-2`; stat web card (Radar 300); the ten stats as rows (name 15/500 + value
  bar + number + delta tag green/red); "Quests for your weak spots" h2 + quest cards (amber left bar); "Money paths
  that fit your stats" h2 + path cards; actions row: "Start training" primary, "Share card" secondary, "Retake"
  ghost. Not-latest banner = notice with "Show latest" link. Share card sheet (`ShareCard`): sheet with the canvas
  preview (radius 24), Save / Share / Copy buttons.
- **History** (`HistoryScreen`): level trend card (`TrendChart` area accent 0.16), per-stat small chart grid
  (2 columns, tiles radius 20), "Runs" h2 + run cards (date 13, class 17/500, level tag, foot actions Open (link) +
  delete iconbtn -> confirm danger).
- **Training** (`TrainingScreen`): cycle hero card ("Day 1 of 30" eyebrow, title, day progress bar, rule text,
  Retake prompt when done); **Today's quests** (`TodayQuests`): quest cards (radius 24, `--fill-1`, kind tag,
  title 16/500, check-in light pill / done state, `QuestCounter` stepper: two 44 round buttons around a 22/500
  number + "n / target unit this week" line); **Chain calendar** (`ChainCalendar`): glass card, 7-col grid of 40
  cells radius 12: done = light pill fill with `--on-accent` mark, skip = `--fill-2` with a dash, break = `--danger`
  ring, today ringed `--text`; legend row of 3 keys; chain length "n days" 22/500; "Add quest" (`AddQuest`) card with
  the form; "Past quests" list; `BeforeAfter` comparison card (two columns, delta tags).
- **Quest picker** (`QuestPicker`): one glass card per weak stat (amber bar heading `qp-h`), options as radio rows
  (min 56, radius 20, `--fill-1`; selected = `--accent-soft` fill + 2 px `--accent` ring + filled radio), "Own quest"
  row reveals fields (text input, kind segmented, target stepper, unit), errors 13 `--danger`; footer primary
  "Start training".
- **Daily reminder settings** (`ReminderSettings`): glass card: toggle row "Daily reminder" + time input (16px,
  pill field) beside it (drops under at < 360), hint 13, "Add to calendar" secondary + "Test" ghost buttons, status
  tags; **reminder notice** (`.rem-notice`, from `ReminderWatcher`) = notice at the top of the screen with a
  primary "Open training" pill and a close iconbtn.

### Settings sheet (`SettingsModal`) and the other sheets
Bottom sheet per component spec, title "Settings". Sections separated by 24 px and a `--divider` line, each with
h3 17/500:
1. **Colour scheme**: 2-column grid (1 column < 340) of scheme cards (radius 22, `--fill-1`, rim; selected = 2 px
   `--accent` ring + check badge 22 light pill at top-right). Each card: preview 64 high radius 16 showing the
   scheme's page + haze + a light-pill capsule in its accent (from `swatch`), name 15/500, mood 13 `--text-3`.
   Graphite first. Buttons keep `aria-pressed` and names starting with the scheme name.
2. **Icon style**: same cards, preview = three icons (home, habit, gear) at the two weights. Names "Rounded Bold",
   "Soft Line".
3. **Your data** (`Backup`): note 14 `--text-2`, Export / Import secondary buttons, import confirm block (danger
   "Replace" + "Cancel").
4. **Lock**: "Lock now" secondary (lock icon). (No PIN change, as now.)
5. **Example data** (when present): "Clear examples".
6. **Photo credit**: 13 `--text-3`, links `--accent-text`.
- **Quick add** (`QuickAddModal`, title "Add"): list of rows (min 64, radius 22, `--fill-1`): 44 icon circle in
  light pill style + title 15/500 + description 13 + chevron: New task, New habit, New project, New goal, New
  reminder.
- **Task** (`TaskModal`): big title textarea (20/500, 16px minimum satisfied) at top, then label/value rows
  (`dlg-row`: label 14 `--text-3` left, control right: project select, status/priority tag selects, due date
  input), tags input, "Blocked by" pick list (checkbox rows), notes textarea; footer: Delete (danger, two-step "Sure?")
  left, Cancel ghost + "Save task" primary right.
- **Goal / Named (habit, project) / Event (reminder)** modals: same field styles; colour swatches (`Swatches`) =
  36 circles in the `--c-*` colours inside 44 hit areas, selected = 2 px `--text` ring with 2 px gap.

### PIN lock screen (`LockScreen`)
Full-screen `.lock` over the page background (same haze), content centred vertically in `100dvh` (fallback 100vh),
padding top `env(safe-area-inset-top) + 24`, bottom `env(safe-area-inset-bottom) + 24`:
- Brand: themed H logo 76 (radius 24, `--shadow-float`), greeting 15/400 `--text-title-1`, "Harmony OS" 34/400.
- Card (glass card, radius 32, padding 24, max-width 360): h1 "Enter your PIN" 22/500 centred; label "PIN" 13
  `--text-3`; the PIN field: 56 high, radius 999, `--fill-1`, border `--rim-control`, text 22px (>= 16) centred,
  letter-spacing 0.3em, `-webkit-text-security`/mask exactly as `PinField` does now (do not change its type or
  behaviour); errors 14 `--danger` (`role="alert"`); optional backup download = secondary button; "Unlock" primary
  full width 52; disabled = opacity 0.45 + `filter: var(--off-filter)` = `grayscale(1) brightness(0.8)` (same under
  hover). Wait countdown line 14 `--danger`.
- The lock screen never uses backdrop-filter over app content (the app is hidden underneath, as now).

### Bottom nav (5 sections)
- `<nav class="dock" aria-label="Sections">`, fixed, `left: 50%; transform: translateX(-50%)`, `bottom:
  var(--nav-bottom)` (= max(14px, safe-bottom - 10px): 24 px above the screen edge on a Face ID iPhone, clear of the
  home indicator; 14 px elsewhere). z-index 40. A soft fade under it: `.shell::after` fixed full-width band of height
  `calc(var(--nav-h) + var(--nav-bottom) + 24px)` with `linear-gradient(to top, var(--bg) 20%, transparent)`,
  `pointer-events: none`, so text never collides with the capsule.
- `.dock-in`: floating glass capsule, padding 6, gap 6, radius 999, height 64, `--highlight` + `--shadow-float`.
- **Order: Home, Habits, Projects, Goals, Stats** (the reference puts Home first; decision 3). Each item is an
  `<a href="#...">` with `aria-label`, `aria-current="page"` when active, `title`.
- Inactive item: 52 circle (48 at < 390 px wide), `--fill-3` fill, rim `--rim`, icon 22 `--text`; label visually
  hidden. Active item: light pill, height 52, padding 0 18 0 14, gap 8, icon 22 + label 14/500 `--on-accent`
  (`.dock-label` visible only on the active item). Width animates (`--t-med`).
- Below 360 px wide the active item is a 48 light circle without the visible label (label stays as the accessible
  name). Total widths: 390 -> 6+120+4x52+5x6+6 = 370 max with "Projects" active (fits 390 - 2 x 10); at 360-389 with
  48 circles = 338 (fits); at 320 = 5 x 48 + 4 x 6 + 12 = 276.
- Hidden in minimal chrome (quiz) as now. Swipes/wheel starting on the capsule still scroll `#root` (keep the
  existing handling; `touch-action: pan-y` on the capsule).
- Running timer on other tabs: the `.chip.live` light mini pill moves **into the header row**, centred between the
  back circle and the right buttons (so the header box keeps its height), linking to `#home-focus`.

### Notices, toasts, empty states, errors
- App-level notices (slow/failed/save failed/unreadable/read-only) render under the header row of every screen, as
  `.notice` / `.notice.warn` (spec above), full width, never under the nav.
- `ScreenBoundary` error: glass card with the message, note 13 `--text-3`, "Reload" primary.
- Toast: spec above.
- Empty states per spec; every empty state keeps its current text and action.

---

## (d) Safari / iOS rules applied

1. **Viewport & safe areas**: keep `viewport-fit=cover`, `maximum-scale=1, user-scalable=no`, `touch-action: pan-x
   pan-y` on html and the gesture cancel. Header row top = `env(safe-area-inset-top) + 8px`. Shell side padding =
   `max(var(--gutter), env(safe-area-inset-left/right))`. Nav bottom = `max(14px, calc(env(safe-area-inset-bottom) -
   10px))`; content padding-bottom = nav height + nav bottom + 28. Sheets pad the bottom by
   `env(safe-area-inset-bottom) + 20px`.
2. **Viewport units**: sheets and the lock screen use `dvh` with a `vh` fallback line before it; the standalone
   `100lvh` fix in `base.css` and `background-size: 100% 100lvh` stay unchanged. Never `100vh` for the scroll container.
3. **Scrolling**: the page never scrolls; `#root` does (`overflow-y: auto; overscroll-behavior: none`), html/body keep
   `overscroll-behavior: none`. Inner horizontal scrollers (chip rows, board, tables) use `overscroll-behavior-x:
   contain` and `-webkit-overflow-scrolling: touch`; sheets use `overscroll-behavior: contain`.
4. **No horizontal overflow** at 320-440: every grid/flex child gets `min-width: 0`; long names `overflow-wrap:
   anywhere` (titles) or ellipsis (one-line subtitles); bleeding scrollers use negative margins equal to the gutter
   only inside `.shell` (which has `overflow-x: clip` on `#root` already). Title uses `clamp()`; search pill wraps.
   Verify with the existing `noSidewaysScroll` e2e helper at 320, 360, 390, 440.
5. **Fixed nav visible**: fixed to the layout viewport inside an installed app; in Safari the floating toolbar sits
   below the safe area (nav offset handles it). Must be checked on a real iPhone in both standalone and browser tab.
6. **Inputs**: every `input`, `select`, `textarea` computes to >= 16px font-size (search too, even if its visual
   placeholder looks small). `color-scheme: dark` on html for native pickers.
7. **Touch targets**: >= 44 x 44 for every control (chips 46, round buttons 46/50, nav 52/48, pills 46-52, list rows
   56, checkboxes via 44 `.hit`, tags that are selects 32 visual inside a 44 row; plain non-interactive tags may be 30).
8. **Tap highlight / selection**: `-webkit-tap-highlight-color: transparent` on `a, button, [role=button], label,
   summary, select, input[type=checkbox], input[type=range]`; `user-select: none; -webkit-user-select: none` on
   buttons, chips, nav, pills, tags, tiles and headers of controls; **never** on inputs, textareas, task/habit titles,
   notes, notices, results copy (text the user reads or types). `-webkit-touch-callout: none` on the nav only.
9. **Backdrop filter**: always both `-webkit-backdrop-filter` and `backdrop-filter`, literal values; used only on
   floating layers (nav, sheets, veil, toast, visual overlays, status-bar band), never on scrolling cards (iOS GPU
   cost); `@supports not` fallback to solid tokens.
10. **Contrast (WCAG AA)**: body text `--text` / `--text-2` / `--text-3` all >= 4.5:1 on every surface up to #333;
    title line 1 (34 px, large) `--text-title-1` 6.7:1; ink on light pills >= 5.2:1 at the darkest gradient end;
    accent text >= 6.6:1 on cards; tag fg/bg pairs >= 4.5:1; control boundaries (`--rim-control`, checkbox ring) >=
    3:1; the photo's own grey subtitle (#5c5c5c) is deliberately NOT copied. Focus ring 2 px `--accent` (>= 3:1).
11. **Status bar**: `--top` (dark) is `body` background-color and `theme-color`, so iOS draws a light clock;
    dialog-open dimming of the strip stays.
12. **Performance**: no box-shadow animations; animate only opacity/transform; live visuals update at most once per
    second and only for the visible timer/clock; the Home card entry animation runs once.
13. **Fonts offline**: Poppins woff2 files are bundled and precached (check `globPatterns` in the PWA config include
    `woff2`), `font-display: swap` (fontsource default).
14. To check on a real iPhone (not possible in Chromium): backdrop blur look and cost, nav position above the home
    indicator and against Safari's floating toolbar (browser tab mode), keyboard + search pill expansion, date/time
    pickers in dark, PIN field masking, status-bar clock colour, rubber-band absence.

---

## (e) Open questions resolved (decisions)

1. **Default scheme** = new `graphite` (monochrome, exact reference look); `sage` becomes an explicit
   `data-scheme="sage"`; stored `sage` keeps working; unknown/tampered values fall back to graphite.
2. **All schemes are dark.** Accent variants change the light-pill gradient, accent text/fills and a tint of the
   page haze; surfaces, text and tag tokens are shared. Volt keeps its near-black page.
3. **Nav order** follows the reference: Home first, then Habits, Projects, Goals, Stats; active item = light pill with
   label (any tab, not only Home). The e2e tests "Home is the raised round button in the middle" and the order check
   are rewritten accordingly.
4. **Header buttons on Home**: Bell = Reminders (with a due dot), Plus = Quick add (replaces mail), Avatar = H logo
   -> Settings. Left brand logo is decorative. Every button has a real action.
5. **Search** is the pill next to the title and is the real input (no separate overlay), so iOS opens the keyboard
   on the first tap; it searches tasks, habits, goals, projects and reminders (existing `searchHome`).
6. **Home chips filter tool cards** (All, Today, Habits, Tasks, Focus, Plans, Stats) instead of switching panels; the
   old chip panels live on Home detail sub-routes (`#home-today`, `-focus`, `-habits`, `-tasks`, `-reminders`,
   `-time`), so all functionality and deep links remain.
7. **Card action pills** navigate (to a Home detail or a tab); only the Focus card adds a direct play/pause control,
   because starting the timer is a one-tap job.
8. **Live visuals** are drawn with SVG/CSS from store data (no images, no new libraries), each with a text summary
   `aria-label`.
9. **Status/priority selects** keep `select` elements (native iOS picker) styled as 32 px tags but with 16 px font
   so iOS never zooms; the tag height absorbs the larger text.
10. **Clock on Home**: the analog clock now lives in the Time card's visual, still visible on Home (e2e "Clock showing").
11. **Settings stays a bottom sheet**, not a page; Settings round buttons stay on the other tabs' header rows.
12. **Title block on non-Home screens**: line 1 is a short context line at 17/400 `--text-title-1` (sentences don't fit
    at 34 px), line 2 the 34 px h1. On Home both lines are 34 px like the reference.
13. **Cards are not blurred** (only floating layers are), for iOS performance; the look comes from gradient + rim +
    highlight.
14. **Icons**: keep the owner's set and the Icon style switch; add only `grid`/`timer`/`sparkle` if used; no Lucide.
15. **Fonts**: Poppins 300/400/500/600 Latin via `@fontsource/poppins`; Google Fonts removed from HTML and CSP (CSP
    becomes stricter, never looser).
16. **Logos**: new `logo-graphite.jpg`; the home-screen icon (purple H) is unchanged.
17. **e2e tests to update** (behaviour kept, expectations changed): bottom-bar order/raised Home, "design is light,
    built from the green accent" (-> dark graphite tokens), default strip colour checks (`rgb(230, 239, 220)` -> the
    graphite `--top`), unknown scheme falls back to graphite's accent, Home chip flows ("Focus", "Habits" chips now
    filters: the timer test opens `#home-focus` or uses the Focus card's pill; the habit-tick test uses
    `#home-habits`), "Schedule" heading now on `#home-today`, CSP fonts exception removed. Storage keys, backup kind
    `canopy-os-backup` and vault check `canopy-os` are untouched; no new keys are required (optional:
    the Home chip choice stays per visit, so no `canopy-os:home-chip` key is added).
