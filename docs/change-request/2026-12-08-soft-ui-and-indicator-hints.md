# CR — Soft, friendly look and hover hints on indicators

Status: implemented (2026-12-08, feature `btc-chart`)
Requested by: owner, 2026-12-08

## Request

After reviewing the first mockup: "enhance the overall UI to make it more cute and modern and easy on eyes", and
"for every indicator can we add a hint or info icon that can hover to see what it does and its purpose".

## Affects

### Requirements baseline

- §9 UI mockups: the direction changes from "a dark trading-terminal look" to a soft, friendly dark look. Still
  desktop only and dark only (§3.2 and §7.7 are unchanged).
- §4.4 Confluence: the explanation of each indicator gains a short hint shown on hover, in front of the existing
  full note.

### Functionality entries

- change CONF-6 — the info control shows a short hint on hover and keyboard focus (what the indicator does, and its
  purpose); clicking it still opens the full note

## Decisions (locked)

- **Theme**: soft dark. Warmer, lower-glare dark surfaces in place of near-black, off-white text, pastel chart and
  state colours. No light theme and no theme switch.
- **Character**: soft and friendly. Rounded cards and pills, generous spacing, a rounded friendly typeface, pastel
  accents, gentle shadows, small friendly icons. No mascot, no emoji faces, no decorative illustrations. It must
  still read as a serious chart tool, and the chart stays the largest element.
- **Accessibility is unchanged** (§7.5): text and interface colours meet WCAG 2.2 AA contrast on their surfaces,
  states are never conveyed by colour alone, and every control is keyboard-operable with a visible focus indicator.
- **Numbers** keep tabular figures so prices do not shift as they update.
- **Fonts** are open-licence and bundled with the app; nothing is loaded from another site at run time.
- **Hint behaviour**: hovering the info control, or moving keyboard focus to it, shows a small tooltip with two
  lines, "What it does" and "Purpose", and the line "Click for details". It closes when the pointer leaves, focus
  moves away, or Escape is pressed. Clicking, or pressing Enter or Space, opens the full note of CONF-6 with its four
  parts unchanged. All eighteen indicators have a hint.
- Layout, wording and behaviour not named here stay as in the functionality docs.

## Contract

Hint text, exactly as shown:

| Indicator | What it does | Purpose |
| --------- | ------------ | ------- |
| Bull Market Support Band | Shades the zone between the 20-week SMA and the 21-week EMA. | Shows whether price is holding above the zone that has tended to support bull markets. |
| 200-week SMA | Averages the last 200 weekly closes. | Marks the very long-term trend. Price has spent little time below it. |
| 50/200-day SMA cross | Compares the 50-day and 200-day averages and marks where they cross. | Shows whether the medium-term trend is above or below the long-term one. |
| RSI | Measures recent gains against recent losses on a 0–100 scale. | Shows whether momentum is with buyers (above 50) or sellers (below 50), and when it is stretched. |
| MACD | Tracks the gap between a fast and a slow average, with a signal line. | Shows whether momentum is strengthening or fading. |
| Pi Cycle Top | Compares the 111-day average with twice the 350-day average. | Warns when price has run up unusually fast, as it did near some past cycle tops. |
| 2-Year MA Multiplier | Draws the 2-year average and five times that average. | Frames where price sits between historically cheap and historically overheated. |
| Mayer Multiple | Divides price by its 200-day average. | Shows how far price is stretched above or below its long-term trend. |
| Fear & Greed Index | Scores market mood from 0 (extreme fear) to 100 (extreme greed). | A contrarian gauge: extreme fear has tended to come with low prices, extreme greed with high ones. |
| MVRV Z-score | Compares Bitcoin's market value with the value at which its coins last moved. | Shows whether holders overall sit on large profits (overheated) or on losses (cheap). |
| Bollinger Bands | Draws a band two standard deviations either side of the 20-bar average. | Shows how volatile price is and when it is stretched to an edge. |
| Volume | Shows how much bitcoin traded on Bitstamp in each bar, with a 20-bar average. | Helps judge whether a move had real participation behind it. |
| Halving markers | Marks the dates when the new-bitcoin reward was halved. | Gives the four-year supply cycle as context for the chart. |
| ATR | Averages the size of recent price ranges. | Shows how much price typically moves per bar. |
| OBV | Adds volume on up bars and subtracts it on down bars. | Shows whether volume is flowing in or out over time. |
| Stochastic RSI | Shows where the RSI sits within its own recent range. | A faster, more sensitive read of momentum swings. |
| Golden Ratio Multiplier | Draws the 350-day average multiplied by 1.6, 2, 3, 5, 8, 13 and 21. | Offers reference levels where past cycles met resistance. |
| Power-law trend | Draws a fixed long-term growth curve fitted to Bitcoin's whole history. | A rough reference for where price sits against its long-run path. |

## Impact

- API: none.
- Client: the visual tokens (colours, radii, spacing, typeface) and one new tooltip on the info control.
- Design docs: the mockup in `docs/design-system/btc-pro/` is revised to this direction and gains a frame showing
  the hover hint.
- Tests: none yet (Unit Test Rules).
- Deployment notes: none.

## Implemented by

`tasks/done/btc-chart/02-confluence-hints.md`, the chunk that finished this CR. The visual direction is applied from
chunk 00 on, through the design tokens. Commit: not yet committed (the owner commits after review). Functionality docs
synced: CONF-6 (area file, index change log).
