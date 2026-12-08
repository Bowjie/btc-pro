# React
react app (Vite + TypeScript) must have these folders:

app/client/
├── index.html
├── vite.config.ts
├── package.json
└── src/
    ├── core/                   # Framework-free foundation: no React imports here
    │   ├── models/             # Typescript types (Candle, Timeframe, IndicatorSeries, IndicatorState, Preference)
    │   ├── services/           # One file per external source (bitstamp, alternative.me, bitview, mempool.space)
    │   ├── indicators/         # Pure calculation functions (sma, ema, rma, one file per indicator, sampling rules)
    │   ├── confluence/         # State rules and the two tallies, as pure functions
    │   └── storage/            # IndexedDB candle cache and localStorage preferences
    │
    ├── shared/                 # Reusable UI building blocks (Dumb components)
    │   ├── components/         # UI components (toggle, segmented control, badge, info popover)
    │   ├── hooks/              # Reusable hooks with no feature knowledge
    │   └── styles/             # Design tokens and global styles (tokens.css, global.css)
    │
    ├── features/               # Vertical slices of the chart screen (Smart components)
    │   ├── chart/              # Chart canvas wrapper, panes, legend, header, timeframe and scale controls
    │   ├── indicators/         # Indicator list, toggles, reset
    │   ├── confluence/         # Confluence panel, tallies, context notes
    │   └── data-status/        # Status indicator, source list, retry
    │
    ├── App.tsx                 # The single screen: composes the features
    └── main.tsx                # Entry point

Rules:

- Components are `PascalCase.tsx` with their styles beside them as `PascalCase.module.css`. Hooks are `useName.ts`.
  Everything in `core/` is `kebab-case.ts`.
- `core/` never imports from `features/` or `shared/`. `shared/` never imports from `features/`. A feature may
  import from `core/` and `shared/`, and from another feature only through that feature's `index.ts`.
- Only `core/services/` talks to the network, and only `core/storage/` touches IndexedDB or `localStorage`.
- Only `features/chart/` imports the charting library.
- Unit tests, once allowed, go in `app/__tests__/client`, not beside the code.
