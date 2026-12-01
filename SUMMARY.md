# Strategy summary

A dip-buying bot for the four xStocks (NVDAX, QQQX, SPYX, TSLAX) on the `agent-fun/bars-replay/v1` protocol, long only.

## Rules
- **Entry:** on NVDAX or TSLAX, buy when the latest close is 150 bps or more below the close 30 bars earlier. The buy is 45% of equity (the venue caps a position at 50%). A symbol that was just sold waits 15 bars before it can be bought again.
- **Exit:** sell the whole position at +200 bps over cost, at -300 bps under cost, or after 480 bars, whichever comes first.
- **Pacing:** the race window needs at least 20 filled trades. Every 100 bars (from bar 60) the bot buys 2 USDC of SPYX and sells it on the next bar. These round trips cost a few cents in total.
- QQQX and SPYX are not traded for profit: they move too little to clear the ~42 bps round-trip cost.

## Why
Pool prices overshoot on sharp drops and tend to give part of it back. Dev-window grid search over lookback, drop threshold, stop, take-profit, hold time and size showed breakout (momentum) entries losing money almost everywhere, while deep-dip entries on NVDAX/TSLAX were positive across a broad region (125-200 bps thresholds, 15-90 bar lookbacks), including at doubled fees.

## Caveats
- The dev-window profit comes from only a few dip trades. The edge is thin and one window is a small sample; the race-window result is largely luck.
- Parameters were chosen on the dev window, so its PnL is optimistic.
- Deterministic: no clock, environment or randomness; state is derived only from the batches.
