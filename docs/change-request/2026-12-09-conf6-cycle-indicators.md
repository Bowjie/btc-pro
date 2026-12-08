# CR — Which indicators carry the "fitted to past tops" weakness (CONF-6)

Status: implemented (2026-12-09, feature `btc-chart`)
Requested by: owner, 2026-12-09

## Request

At the close of chunk 02, the reviewer noted that CONF-6 asks the weakness text of "the cycle indicators" to say that
they are fitted to a small number of past tops, without naming them.
- Fear & Greed is in the Cycle Valuation group, but it is a sentiment index, so the sentence would be false for it.
- The app gives the sentence to the five indicators that the research file supports.

The owner chose to keep the app as built and to name those five in CONF-6.

## Affects

### Requirements baseline

- §4.4 Confluence: names the indicators that "the cycle indicators" covers in the explanation of each indicator.
  Nothing else changes.

### Functionality entries

- change CONF-6 — the weakness bullet names the five indicators whose note says they are fitted to a small number of
  past tops

## Decisions (locked)

- **The weakness text says the indicator is fitted to a small number of past tops** for:
  - Pi Cycle Top;
  - 2-Year MA Multiplier;
  - Mayer Multiple;
  - MVRV Z-score;
  - Golden Ratio Multiplier.
- **Fear & Greed is left out.** It is a sentiment index, so its weakness text is about how its score is built, not
  about past tops.
- **Halving markers and the Power-law trend are left out:** their notes describe their own limits.
- **No code change:** the app has behaved this way since chunk 02.

## Contract

None.

## Impact

- API: none.
- Client: none; this matches the notes built in chunk 02.
- Design docs: none.
- Tests: chunk 03's QA may check the five notes against CONF-6.
- Deployment notes: none.

## Implemented by

This is a small doc-only change, made without a task folder and synced in the same session (2026-12-09). The
behaviour was built by `tasks/done/btc-chart/02-confluence-hints.md`. Commit: not yet committed (the owner commits
after review). Functionality docs synced: CONF-6 (area file and index change log).
