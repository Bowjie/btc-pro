# CR — When an indicator value becomes final (IND-2)

Status: implemented (2026-12-08, feature `btc-chart`)
Requested by: owner, 2026-12-08

## Request

Chunk 01's QA found that IND-2 contradicts itself. Its sampling rule makes some bars before the right-most one change
while the app is open, but its acceptance says that earlier bars do not change:
- on 1D, the days of the forming week show the forming week's weekly-defined value;
- on 1M, a just-closed month whose last day falls in the still-forming week shows that week's value.

The owner chose to clarify the entry rather than change the behaviour: an earlier bar may change only while the daily
or weekly period its value is taken from is still forming.

## Affects

### Requirements baseline

- §4.3 Indicators: clarifies what "closed" means for an indicator value, namely that the period it is taken from has
  closed. Nothing else changes.

### Functionality entries

- change IND-2 — a value is final once the period it is taken from has closed; the acceptance line about earlier bars
  names the two cases where they still change

## Decisions (locked)

- **When a value is final:** once the period it is taken from has closed.
  - Native values: when the bar's own candle closes.
  - Daily-defined values: when their daily candle closes.
  - Weekly-defined values: when their week closes (Monday 00:00 UTC of the next week).
- **1D:** every day of the forming week shows the forming week's weekly-defined value (Bull Market Support Band,
  200-week SMA). That value changes live until the week closes.
- **1M:** a month whose last day falls in the forming week shows that week's weekly-defined value until the week
  closes.
- **1W and 1M:** the forming bar shows the daily-defined values of the latest daily candle, which change live.
- **Recalculation rate:** the forming values are still recalculated at most once per second.
- **No code change:** the app has behaved this way since chunk 01, so no code changes.

## Contract

None.

## Impact

- API: none.
- Client: none; this matches the behaviour built in chunk 01.
- Design docs: none.
- Tests: chunk 03's QA checks the changed acceptance line of IND-2.
- Deployment notes: none.

## Implemented by

This is a small doc-only change, made without a task folder and synced in the same session (2026-12-08). The behaviour
was built by `tasks/done/btc-chart/01-indicators.md`. Commit: not yet committed (the owner commits after review).
Functionality docs synced: IND-2 (area file and index change log).
