# Calorie Snap

![Status: Active Development](https://img.shields.io/badge/status-active_development-blue.svg)
[![CI](https://github.com/alexwang-engineering/calorie-snap/actions/workflows/ci.yml/badge.svg)](https://github.com/alexwang-engineering/calorie-snap/actions/workflows/ci.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

> 🚧 **Work in progress** — under active development, not medical or dietary
> advice. See [`docs/ROADMAP.md`](docs/ROADMAP.md) for known limitations and next steps.

A mobile-first React/TypeScript food tracker built around the UK front-of-pack
nutrition label. Food data comes from Open Food Facts and USDA FoodData Central;
an Anthropic tool-calling workflow turns a typed meal or a photo into foods.
It runs as a web/PWA app and is packaged for Electron, Capacitor iOS and Android.

## Try it in your browser

**https://alexwang-engineering.github.io/calorie-snap/**

This is the real app, built from this repository by the `Web page` workflow.
It opens in English or Chinese (it follows your browser, and there is a switch
in the top bar). You can skip the set-up screen and start logging straight
away; everything you enter stays in your own browser.

The page is a static site with no server behind it, so the two entry methods
that need the AI proxy (photo and "describe a meal") are switched off there.
Barcode lookup, food search, manual entry, goals and the 7-day trend all work.
To use the AI methods, run the app locally with your own key as described below.

## A tour on a phone

Real screenshots of the [web version](https://alexwang-engineering.github.io/calorie-snap/)
on a 390 × 844 phone screen. The six days before today were filled with sample
entries for these pictures; today's porridge was found through the real search
and logged with the real food sheet.

### Set-up

Name (optional), sex, age, height, weight, activity and goal. The daily goal
comes from the Mifflin-St Jeor equation with a standard activity factor, and is
shown before you start. Everything stays on the device, and the step can be
skipped.

<table>
<tr>
<td width="33%"><img src="docs/screenshots/setup.jpg" alt="Set-up screen: name, sex, age, height, weight, daily activity and goal, with Skip for now and Start"></td>
<td width="33%"><img src="docs/screenshots/setup-goal.jpg" alt="The same screen filled in, showing the daily goal: 1970 kcal, protein 109 g, carbs 260 g, fat 55 g"></td>
<td width="33%"><img src="docs/screenshots/today-empty.jpg" alt="Today with nothing logged: 1,970 kcal left and an empty front-of-pack label"></td>
</tr>
</table>

### Today

One big number, calories left, then the day so far as a UK front-of-pack label:
energy, fat, saturates, sugars and salt as a share of an adult's reference
intake. **Your usual** turns foods you log often into tiles for the chosen meal:
hold one to log your usual portion again, tap to change the portion first.
Under the label, protein, carbs and fat show against the day's goals.
Tap anything under **Eaten today** to change its name, portion, day or meal.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/today.jpg" alt="Today: 1,320 kcal left of 1,970, the front-of-pack label at 33% energy, and the usual-food tiles for breakfast"></td>
<td width="50%"><img src="docs/screenshots/eaten-today.jpg" alt="Eaten today, by meal: porridge oats 150 kcal at breakfast, a chicken salad sandwich at lunch and an apple as a snack, each with its traffic-light strip"></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/edit-entry.jpg" alt="Changing a logged chicken salad sandwich: the food sheet at 190 g with its label, the meal chips and a Save changes button"></td>
<td width="50%"><img src="docs/screenshots/year.jpg" alt="The year at a glance: one small square per day from January to December, green near the goal, amber over, grey under, and the summary Past year: 217 days logged, 65 near the goal, 92 over, 60 under"></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/nutrients.jpg" alt="Month by month showing salt: Show Salt picked, and for each month the days logged, salt a day (for example November 2026, 6 g, marked as possibly low) and the share of the 6 g reference intake (101%)"></td>
<td width="50%"></td>
</tr>
</table>

### Adding food

Search asks Open Food Facts (UK packaged food) and USDA FoodData Central at the
same time, and says so when one of them is not answering. The food sheet shows
the portion and the label for that portion, coloured low, medium or high by the
UK criteria per 100 g.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/search.jpg" alt="Searching for porridge oats: results from Open Food Facts with their kcal per 100 g and traffic-light strips, and a note that USDA is not answering"></td>
<td width="50%"><img src="docs/screenshots/food-sheet.jpg" alt="Food sheet for Quaker porridge oats: 40 g portion, 150 kcal, fat 3.2 g medium (amber), saturates, sugars and salt low (green), and Add to Breakfast"></td>
</tr>
<tr>
<td><img src="docs/screenshots/barcode.jpg" alt="Barcode: type a barcode number and look it up, or scan with the camera"></td>
<td><img src="docs/screenshots/by-hand.jpg" alt="By hand: copy the per 100 g column from the back of the pack, leaving blank what you don't know"></td>
</tr>
</table>

Photo and Describe use the AI meal parser, which needs the app's own server, so
on the static web page they are switched off and the page says so.

### Week

Seven days against the goal, with today striped because it is not over, then
the daily averages against the reference intakes and the foods logged most.
The wording stays gentle: an occasional bigger day is normal.
Tap a bar to see that day's food, and change or delete any of it.
Below them, a month calendar shows each day against the goal, with
**the year at a glance** (a square for each day of the last 53 weeks, in the
same colours) and a **Month by month** table of the last 12 months, which can
also show protein, saturates, sugars or salt a day against the reference intake.
Below that, **Your data** saves a backup file, restores one, or exports the
log as a CSV spreadsheet.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/week.jpg" alt="Last 7 days: a bar for each day against the 1970 kcal goal line, today striped"></td>
<td width="50%"><img src="docs/screenshots/week-averages.jpg" alt="Daily averages against the reference intakes (energy 1493 kcal, 75%) and the foods logged most this week"></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/week-day.jpg" alt="Sunday's bar picked: below the chart, Sunday 13 December at 1377 kcal with breakfast, lunch and dinner listed"></td>
<td width="50%"><img src="docs/screenshots/your-data.jpg" alt="Your data: 22 entries over 7 days, with Download backup, Export spreadsheet (CSV) and Restore from backup buttons"></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/months.jpg" alt="November 2026 as a calendar, each day with its calories and a green, amber or grey line against the goal, and below it Month by month: November 26 days, 2,102 kcal a day, 21 near goal; October 7 days; September 3 days"></td>
<td width="50%"></td>
</tr>
</table>

### 中文

The whole interface is also in Chinese; it follows the browser's language, and
the switch is in the top bar.

<img src="docs/screenshots/chinese.jpg" width="300" alt="The Today screen in Chinese">

### Dark mode

When the phone or computer is in dark mode, so is the app. The label's red,
amber and green stay as they are on the pack.

<img src="docs/screenshots/dark.jpg" width="300" alt="The Today screen in dark mode: 1,210 kcal left of 1,820, the day's label on a black background and three usual-food tiles in deep brown, red and green">


## What it does

- **Today**: calories left against your goal, and the day's energy, fat,
  saturates, sugars and salt as a percentage of the adult reference intakes.
- **Your usual**: foods you log often become tiles, those for the chosen meal
  first; hold one to log your usual portion again, tap to change the portion
  first, undo from the message. A meal you had yesterday can be logged again
  in one tap.
- **Add**: search Open Food Facts and USDA FoodData Central together (the app
  says if one of them is not answering); foods you logged before show first,
  at once and offline, with your last portion; scan or type a barcode, copy the
  per-100 g column from a pack, or use the AI photo and describe options.
- **Drinks** are measured in ml and judged by the UK criteria for drinks.
- **Food sheet**: portion stepper or typed amount, the day it was eaten, and the front-of-pack label, coloured low,
  medium or high by the UK criteria per 100 g (per portion above 100 g).
- **Week**: 7 days against your goal, daily averages against the reference
  intakes, and the foods you logged most. Tap a day's bar to see what you
  ate that day. **← Previous 7 days** steps back through earlier weeks.
- **Month** (Week tab): a calendar with each day's calories and a line for
  how it went against the goal (within 10%, over or under), and a **Month by
  month** table with days logged, the average per day and the days near the
  goal; tap a month to open it in the calendar.
- **Fix a mistake**: tap any logged food (today or earlier in the week) to
  change its name, portion, day or meal; × deletes it. **Find in your log**
  (Week tab) finds any food you ever logged.
- Goals from the Mifflin-St Jeor equation with standard activity factors, or
  your own daily kcal. Height and weight in cm and kg, or feet and stone.
- Entries stay in your own browser (`localStorage`); no account.
- **Your data** (end of the Week tab): download a backup file and restore it on
  another phone or after clearing the browser. Restoring only adds entries
  that are missing. Today reminds you after a month without a backup. There is
  also a CSV export for spreadsheets, and a day can be shared as text.
- English or Chinese (`src/i18n.ts`); a test checks every interface string
  has an English translation.

Sources for the label rules and reference intakes:
[Front-of-pack nutrition labelling guidance (DHSC/FSA, 2016)](https://www.gov.uk/government/publications/front-of-pack-nutrition-labelling-guidance)
and the reference intakes in Retained Regulation (EU) No 1169/2011, Annex XIII.

## AI workflow

The backend proxy keeps the Anthropic API key out of the browser, answers only
the app's own pages (`server/guard.mjs`), and checks both what it is sent and
what the model replies. The meal
parser runs a bounded multi-turn tool-calling loop: it asks the model to
structure the meal, uses Open Food Facts for nutrition grounding when needed,
then returns a reviewable result to the client. Users remain responsible for
checking quantities and nutrition values before saving.

An eight-case evaluation harness compares prompt variants for output structure
and calorie accuracy. The retained baseline produced eight structurally valid
responses with 5.1% mean calorie error on the checked fixture set; this is a
development benchmark, not a clinical accuracy claim.

## Research notes

- Packaged food barcode data: [Open Food Facts API v2](https://openfoodfacts.github.io/openfoodfacts-server/api/ref-v2/).
- Broader food nutrition search for a future backend: [USDA FoodData Central API](https://fdc.nal.usda.gov/api-guide).
- Scanning: the browser's own [BarcodeDetector](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector) where it can read EAN-13 (Chrome on Android), otherwise the [barcode-detector](https://github.com/Sec-ant/barcode-detector) ZXing WebAssembly build of the same API (Safari, Firefox). The `.wasm` file is served by the app and loaded only when the camera opens. Typing the number always works.

## Run locally

```bash
npm install
npm run dev -- --host 127.0.0.1
```

Then open `http://127.0.0.1:5173/`.

To use natural-language meal logging, copy `.env.example` to `.env`, add your
own `ANTHROPIC_API_KEY`, and run the local proxy in a second terminal:

```bash
npm run proxy
```

## Build & deploy

The app builds to a single web bundle and reuses it across every platform
target. All commands assume `npm install` has already run.

| Target | Command | Output |
|---|---|---|
| Web / PWA | `npm run build` | `dist/` — static, installable bundle (via `vite-plugin-pwa`) |
| macOS (Electron) | `npm run electron:build` | `dist-electron/` — signed-less `.dmg` for `arm64` and `x64` |
| iOS (Capacitor) | `npm run ios` | Builds the web bundle, `cap sync ios`, then opens Xcode |
| Android (Capacitor) | `npm run android` | Builds the web bundle, `cap sync android`, then opens Android Studio |

- **Local Electron dev:** `npm run electron:dev` runs Vite and Electron together
  with hot reload.
- **Resync native shells after a web change:** `npm run cap:sync` rebuilds and
  pushes the bundle into the iOS and Android projects without opening an IDE.
- **AI features on native builds:** the natural-language parser calls the local
  proxy, so a native build must be able to reach a running `npm run proxy`
  instance. The proxy holds the `ANTHROPIC_API_KEY`; it is never bundled into
  the client. `npm run proxy:lan` serves the proxy on the LAN for on-device
  testing.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how the frontend, proxy
and platform shells fit together.

## Verify

```bash
npm ci
npm audit --audit-level=high
npm run lint
npm test
npm run build
npm run test:e2e   # first time: npx playwright install chromium
```

The GitHub Actions workflow ([`ci.yml`](.github/workflows/ci.yml)) runs the same
dependency audit, lint, unit-test and production-build checks on every push and
pull request without requiring an API key. The Vitest suite covers the
Mifflin-St Jeor goal calculation, storage migration of legacy entries, the
evaluation scoring logic and fixtures, and the model-output JSON parser.

A second job runs the Playwright journeys in [`e2e/`](e2e/) against the built
app in a phone-sized Chromium: first-run goals, adding a food by hand and then
changing and deleting it, searching both food databases (with stubbed
responses, so no test touches the network), restoring a backup in a fresh
browser, the Week view and month calendar across real days (the test moves the
clock), logging an earlier meal again and undoing a delete, and scanning a
barcode through the ZXing fallback with a fake camera that shows an EAN-13.
It also runs axe on every screen in light and dark mode, with food logged,
and fails on any WCAG A or AA finding (including 2.5.3 Label in Name, which axe
otherwise leaves off).

The live prompt-evaluation harness (`npm run eval`, described under
[AI workflow](#ai-workflow)) calls the Anthropic API, so it runs in a separate,
manually triggered workflow ([`eval.yml`](.github/workflows/eval.yml)) that
needs an `ANTHROPIC_API_KEY` repository secret.

## Dependencies

Direct dependencies use caret ranges. Five transitive security overrides are
recorded in `package.json`: `@xmldom/xmldom@0.9.12` (via `@capacitor/cli →
plist`), `fast-uri@^3.1.4`, `brace-expansion@5.0.12`, `postcss@8.5.23`, and
`tar@8.2.1` (via `@capacitor/cli` and `electron-builder`; `npm audit` reports
high-severity advisories for `tar <=8.2.0`). `fast-uri` arrives through `electron-builder → ajv`;
versions `3.0.0–3.1.3` carry a high-severity advisory
([GHSA-v2hh-gcrm-f6hx](https://github.com/advisories/GHSA-v2hh-gcrm-f6hx)).
The overrides keep the audited dependency tree on patched releases while
upstream packages catch up.

## License

Licensed under the [Apache License 2.0](LICENSE).
