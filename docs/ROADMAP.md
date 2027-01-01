# Roadmap and known limitations

## Known limitations

- No backend, login or cloud sync: entries live in `localStorage` on one
  device. **Your data** in the Week tab can download a backup file and restore
  it on another device, but nothing syncs on its own.
- Photos are only used to estimate a meal; the app does not keep them.
- Barcode lookup only covers products present in Open Food Facts.
- The camera scanner needs camera permission and a secure context (HTTPS or
  localhost); typing the barcode number always works.
- Food search calls USDA FoodData Central from the browser with the public
  `DEMO_KEY`, which USDA rate-limits per IP address. When USDA stops answering,
  the app says so and keeps the Open Food Facts results.
- The photo and "describe a meal" methods need the local AI proxy, so they are
  switched off on the public web page.
- AI meal parsing returns editable suggestions, not medical-grade nutrition data.

## Done

- English and Chinese interface, following the browser, with a switch in the
  top bar.
- Generic food search over Open Food Facts and USDA FoodData Central together.
- 7-day view against the goal, with each day's foods one tap away, and earlier
  weeks one tap back.
- Month calendar against the goal, and a month-by-month summary of the last
  12 months.
- Change, rename, move to another day or delete any entry, and find any food
  in the whole log.
- Protein, carbs and fat against the day's goals, and a kcal goal of your own.
- Drinks in ml, judged by the UK criteria for drinks.
- The same meal as yesterday in one tap, and a day shared as text.
- Search finds foods you logged before, with your last portion.
- Backup, restore and CSV export, with a reminder after a month without a
  backup.
- Camera scanning in browsers without a native `BarcodeDetector` (Safari,
  Firefox), through a ZXing WebAssembly build loaded only when the camera opens.
- Playwright journeys in CI: first run, add by hand, change and delete,
  search with stubbed databases, backup restore in a fresh browser, the Week
  view and month calendar across real days, repeat-meal and delete undo, and
  the camera scanner through the ZXing fallback (fake camera stream).

## Next steps

1. **USDA key behind the proxy** — route USDA search through the server proxy
   with a real key, so heavy use does not hit the `DEMO_KEY` limit.
2. **Backend and sync** — user accounts and cloud sync behind the existing
   proxy boundary.
3. **Longer history** — the Week tab now has a month calendar, the year at a
   glance and a month-by-month table that also shows protein, saturates,
   sugars or salt over the months; next would be trends across years.
