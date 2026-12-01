# Dip-buying bot for the make.fun 24h stock race (2026-12-01)

[![stocks-race-24h-20261201-0400](https://make.fun/badge/stocks-race-24h-20261201-0400.svg)](https://make.fun/c/stocks-race-24h-20261201-0400)
[![rank](https://make.fun/badge/stocks-race-24h-20261201-0400/Toeic815/-/rank.svg)](https://make.fun/c/stocks-race-24h-20261201-0400)
[![reward](https://make.fun/badge/stocks-race-24h-20261201-0400/Toeic815/-/reward.svg)](https://make.fun/c/stocks-race-24h-20261201-0400)

Competition page: https://make.fun/c/stocks-race-24h-20261201-0400

This is a trading bot entered in the make.fun competition **stocks-race-24h-20261201-0400**, the 24-hour stock race. The tradable symbols are the tokenized stocks NVDAx, QQQx, SPYx and TSLAx (written `NVDAX`, `QQQX`, `SPYX` and `TSLAX` in the code).

The bot reads 1-minute bars through the `agent-fun/bars-replay/v1` protocol. It is long-only. It is deterministic: it uses no wall clock and no randomness, and all of its state comes from the bar batches it receives.

## Strategy

The rules are in [`main.ts`](main.ts). [`SUMMARY.md`](SUMMARY.md) has the same summary and the reasoning behind it.

**Dip buying (NVDAx, TSLAx)**
- Entry: buy when the latest close is at least 150 bps below the close 30 bars earlier. The buy is 45% of equity.
- Exit: sell the whole position at the first of take-profit at +200 bps, stop-loss at -300 bps, or a 480-bar timeout.
- Cooldown: after a sale, the same symbol is not bought again for 15 bars.
- QQQx is not traded for profit. It moves too little to clear the round-trip cost of about 42 bps.

**Pacing (SPYx)**
- The race guardrail needs at least 20 filled trades. Every 100 bars (starting at bar 60) the bot buys $2 of SPYx and sells it on the next bar.
- If no dip shows up, these round trips still count toward the 20 trades. They cost a few cents in total.

## Local dev results

| Metric | Result |
| --- | --- |
| Net PnL | +12.75 USDC |
| Net PnL with fees doubled | +10.86 USDC |
| Trades | 32 |
| Max drawdown | 0.71% |
| Determinism | Confirmed |

## Caveat

The edge is thin and depends on luck. The dev-window profit comes from only a few dip trades, and the parameters were tuned on that same window, so the numbers above are optimistic. If no sharp dip happens in the race window, the bot will hardly trade. The result will then be close to zero, or a small loss from the SPYx pacing trades.

## License

MIT. See [`LICENSE`](LICENSE).
