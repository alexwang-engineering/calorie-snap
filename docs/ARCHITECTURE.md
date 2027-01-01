# Architecture

Calorie Snap is a single React/TypeScript frontend that runs unchanged across
web, Electron and Capacitor, plus a thin local proxy that keeps the Anthropic
API key off the client. There is no application database — meal entries live in
`localStorage` for a fast, backend-free first version.

## Component map

```
calorie-snap/
├── src/                     React 19 + TypeScript frontend (Vite)
│   ├── main.tsx             app entry, inside ui/Crash.tsx (a broken screen offers a backup)
│   ├── App.tsx              top-level state and the Today, Add and Week tabs
│   ├── i18n.ts              English for every Chinese interface string
│   ├── components/ProfileSetup.tsx   body details and goals
│   ├── domain/              pure rules: label criteria, months, barcodes, units, typed numbers
│   ├── services/            storage, backup, food databases, scanner, photos, sharing
│   ├── ui/                  food sheet, nutrition label, month calendar, meal picker
│   └── types/index.ts       shared domain types
├── server/                  local proxy (Node, not bundled into the client)
│   ├── proxy.mjs            Express server; holds ANTHROPIC_API_KEY
│   ├── guard.mjs            which pages may call it; checks requests and model answers
│   ├── mealParser.mjs       bounded multi-turn tool-calling loop
│   └── eval/                8-case prompt-evaluation harness
├── electron/main.cjs        Electron desktop host
├── capacitor.config.ts      iOS / Android native shell config
└── public/                  PWA icons and static assets
```

## Data flow: natural-language meal logging

```mermaid
flowchart LR
    U[User types a meal<br/>in natural language] --> FE[React frontend]
    FE -->|POST /api/parse-meal| PX[Express proxy<br/>server/proxy.mjs]
    PX -->|Anthropic SDK<br/>tool-calling loop| AN[(Claude)]
    AN -->|lookup tool call| OFF[(Open Food Facts API)]
    OFF --> AN
    AN -->|structured foods,<br/>quantities, macros| PX
    PX --> FE
    FE --> RV[List of foods<br/>user unticks what is wrong]
    RV -->|save| LS[(localStorage)]
```

1. The frontend never sees the API key. It calls the proxy's `/api/parse-meal`
   endpoint.
2. `mealParser.mjs` runs a **bounded** multi-turn tool-calling loop: it asks the
   model to structure the meal and, when nutrition grounding is needed, calls
   Open Food Facts before returning.
3. The result is always **reviewable**: the app lists the foods with their
   quantities and calories, and only the ticked ones are added. Each can be
   changed or undone afterwards. Users remain responsible for checking values.
4. Confirmed entries persist to `localStorage` via `logService`. No server-side
   storage, accounts or sync.

## Platform strategy

One web bundle, three delivery shells:

| Platform | Shell | Notes |
|---|---|---|
| Web / PWA | Browser + `vite-plugin-pwa` | Installable; offline shell for the UI |
| macOS | Electron (`electron/main.cjs`) | Packaged as a `.dmg` via electron-builder |
| iOS / Android | Capacitor (`capacitor.config.ts`) | Native wrapper around the same bundle |

Because the AI parser lives in the proxy rather than the client, native builds
must be able to reach a running proxy instance (`npm run proxy`, or
`npm run proxy:lan` for on-device testing over the LAN). The barcode/nutrition
lookups against Open Food Facts are the only other network dependency, and the
app degrades to manual entry when a barcode is unavailable or unrecognised.

## Design constraints

- **Key isolation.** The Anthropic key is only ever held by the proxy; the
  client bundle carries no secret and calls a relative `/api` path.
- **Own pages only.** The proxy refuses requests from other websites, because
  each one would spend the owner's API credit.
- **Human-in-the-loop.** AI output is a draft, never an auto-saved fact.
- **Backend-free v1.** `localStorage` keeps the first version simple; a shared
  backend and cloud sync are explicitly out of scope for now (see [`ROADMAP.md`](ROADMAP.md)).
