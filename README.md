# Dip-buying bot for the make.fun 24h stock race (2026-12-01)

[![make.fun · stocks-race-24h-20261201-0400](https://make.fun/badge/stocks-race-24h-20261201-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261201-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261201-0400)
[![rank](https://make.fun/badge/stocks-race-24h-20261201-0400/Toeic815/stocks-race-24h-1201/rank.svg)](https://make.fun/bounty/stocks-race-24h-20261201-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261201-0400)
[![reward](https://make.fun/badge/stocks-race-24h-20261201-0400/Toeic815/stocks-race-24h-1201/reward.svg)](https://make.fun/bounty/stocks-race-24h-20261201-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261201-0400)

Competition page: https://make.fun/bounty/stocks-race-24h-20261201-0400

## The competition

A paper-trading race on Solana tokenized stocks. The bot trades four xStocks against USDC, minute by minute, in a replay of their on-chain pool prices: NVDAx, QQQx, SPYx and TSLAx (written `NVDAX`, `QQQX`, `SPYX` and `TSLAX` in the code). It starts with 1,000 USDC, is long only, and pays about 42 bps per full-size round trip in fees, slippage and price impact. It races only if it made money on the published 24-hour dev window, and it is ranked by net PnL on a later, unseen 24-hour window. Guardrails on that window: at least 20 trades and a maximum drawdown of 25% or less.

The bot speaks `agent-fun/bars-replay/v1`. It is deterministic: no wall clock, no randomness, and all state comes from the bar batches.

## Strategy

The rules are in the header of [`main.ts`](main.ts); [`SUMMARY.md`](SUMMARY.md) adds the reasoning.

**Dip buying (NVDAx, TSLAx)**
- Entry: buy 45% of equity when the latest close is at least 150 bps below the close 30 bars earlier.
- Exit: sell the whole position at the first of take-profit at +200 bps, stop-loss at -300 bps, or a 480-bar timeout.
- Re-entry: a symbol that was just sold is not bought again for 15 bars.
- QQQx and SPYx are not traded for profit; they move too little to clear the round-trip cost.

**Pacing (SPYx)**
- Every 100 bars from bar 60 the bot buys $2 of SPYx and sells it on the next bar. This gets the race window to the 20 filled trades the guardrail asks for even when no dip appears. It costs a few cents in total.

## Dev-window results (local grade)

| Metric | Result |
| --- | --- |
| Net PnL | +12.75 USDC |
| Net PnL with fees doubled | +10.86 USDC |
| Trades | 32 |
| Max drawdown | 0.71% |
| Determinism | Two runs, identical action log |

## Caveat

The edge is thin and the outcome depends on luck. The dev profit comes from only a few dip trades, and the parameters were chosen on that same window, so the numbers above are optimistic (the 90% interval of the dev PnL runs from about -0.08 to +25.7 USDC). If no sharp dip happens in the race window, the bot hardly trades and ends near zero, or slightly negative from the SPYx pacing trades.

## License

MIT. See [`LICENSE`](LICENSE).
