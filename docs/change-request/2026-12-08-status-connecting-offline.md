# CR — Status labels "Connecting" and "Offline"

Status: implemented (2026-12-08, feature `btc-chart`)
Requested by: owner, 2026-12-08

## Request

The mockup showed that DATA-8 has no status label for two moments: the first load, and the error when the price
history cannot be loaded and there is no cache. The owner chose to add "Connecting" and "Offline" instead of
showing a dash.

## Affects

### Requirements baseline

- §4.1 Market data: the data status gains two labels. Nothing else in the baseline changes.

### Functionality entries

- change DATA-8 — adds the status labels "Connecting" and "Offline" to Live, Polling, Reconnecting and Stale

## Decisions (locked)

- **Connecting**: shown from the moment the app opens until the first live price arrives, from the stream or from
  polling, whether or not a cache exists.
- **Offline**: shown when the price history could not be loaded and there is no cache, which is the error state of
  CHART-8. It stays until a Retry succeeds, and then becomes Connecting.
- Live, Polling, Reconnecting and Stale keep their meaning. With a cache and no network, the status goes from
  Connecting to Stale after 60 seconds without a price, as DATA-8 already says.
- The status is never a dash.
- Connecting uses the look of the Reconnecting pill and Offline the look of the Stale pill, so no new mockup frame
  is needed. The dash drawn in the mockup's Loading and Error frames is superseded by this CR.
- The header price and change still show a dash until the first price arrives (CHART-7 is unchanged).

## Contract

Status labels, exactly: `Connecting`, `Live`, `Polling`, `Reconnecting`, `Stale`, `Offline`.

## Impact

- API: none.
- Client: two more values of the data status in `features/data-status`.
- Design docs: none; the existing pill styles are reused.
- Tests: none yet (Unit Test Rules).
- Deployment notes: none.

## Implemented by

`tasks/done/btc-chart/00-chart-live-data.md`, the chunk that finished this CR. Commit: not yet committed (the owner
commits after review). Functionality docs synced: DATA-8 (area file, index change log).
