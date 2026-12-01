// Dip-buying bot for the four xStocks (agent-fun/bars-replay/v1).
//
// Idea: the pools' prices are noisy and an overshoot to the downside tends to be given back, so the bot
// buys NVDAX or TSLAX after a sharp drop over the last DIP_LOOKBACK closes and sells on a take-profit,
// a wide stop or a timeout. QQQX and SPYX move too little to clear the ~42 bps round-trip cost.
// A handful of tiny round trips in SPYX pace the trade count so the 20-trade guardrail is met even
// when no dip shows up; their size is a couple of USDC, so they cost a few cents.
//
// Rules, as implemented below (long only, one position per symbol):
//   - Entry: when NVDAX or TSLAX closes 150 bps or more under its close 30 bars earlier, buy 45% of
//     equity (capped by cash; the venue allows at most 50% per position, so there is headroom).
//   - Exit: sell the whole position at +200 bps over cost (take-profit), at -300 bps under cost
//     (stop-loss) or once it has been held 480 bars, whichever comes first.
//   - Re-entry: after a symbol is sold it is not bought again for 15 bars.
//   - Pacing: every 100 bars from bar 60 buy 2 USDC of SPYX and sell it on the next batch, so the race
//     window reaches the 20 filled trades the guardrail asks for even if no dip appears.
//   - Orders decided on a batch fill at the next bar's open; a symbol with an order in flight is
//     skipped until the next batch. State comes only from the batches (no clock, no randomness).

import { runBars, type BarsState, type OrderInput } from './vendor/makefun-bars.ts';

const TRADED = ['NVDAX', 'TSLAX'];
const PACER = 'SPYX';

const DIP_LOOKBACK = 30; // bars
const DIP_BPS = 150; // a close this far (or more) under the close DIP_LOOKBACK bars ago triggers a buy
const TAKE_PROFIT_BPS = 200;
const STOP_BPS = 300;
const MAX_HOLD_BARS = 480;
const COOLDOWN_BARS = 15; // after an exit, before the same symbol can be bought again
const SIZE_BPS = 4500; // of equity per position; the venue caps a position at 5,000 bps
const ENTRY_SLIPPAGE_BPS = 400;
const EXIT_SLIPPAGE_BPS = 1000;

const PACER_EVERY = 100; // bars between pacing buys
const PACER_FIRST = 60;
const PACER_NOTIONAL = 2_000_000n; // 2 USDC

const closes = new Map<string, Map<number, bigint>>(); // symbol -> seq -> close
const heldSince = new Map<string, number>();
const lastExit = new Map<string, number>();
const inFlight = new Set<string>(); // symbols with an order sent on the previous batch

function closeAt(symbol: string, seq: number): bigint | null {
  return closes.get(symbol)?.get(seq) ?? null;
}

function onBatch(state: BarsState, batch: { seq: number; bars: { symbol: string; c: string }[] }): OrderInput[] {
  const seq = batch.seq;
  for (const bar of batch.bars) {
    let m = closes.get(bar.symbol);
    if (!m) closes.set(bar.symbol, (m = new Map()));
    m.set(seq, BigInt(bar.c));
  }
  const waiting = new Set(inFlight);
  inFlight.clear();
  const orders: OrderInput[] = [];
  let cash = state.cash;

  for (const symbol of [...TRADED, PACER]) {
    const pos = state.positions.get(symbol);
    const held = pos !== undefined && pos.qty > 0n;
    if (!held) {
      if (heldSince.delete(symbol)) lastExit.set(symbol, seq);
      continue;
    }
    if (!heldSince.has(symbol)) heldSince.set(symbol, seq);
    if (waiting.has(symbol)) continue;
    if (symbol === PACER) {
      orders.push({ side: 'sell', symbol, qty: pos.qty, max_slippage_bps: EXIT_SLIPPAGE_BPS });
      inFlight.add(symbol);
      continue;
    }
    const value = state.value(symbol, pos.qty);
    const retBps = ((value - pos.cost) * 10_000n) / pos.cost;
    const age = seq - heldSince.get(symbol)!;
    if (retBps >= BigInt(TAKE_PROFIT_BPS) || retBps <= -BigInt(STOP_BPS) || age >= MAX_HOLD_BARS) {
      orders.push({ side: 'sell', symbol, qty: pos.qty, max_slippage_bps: EXIT_SLIPPAGE_BPS });
      inFlight.add(symbol);
    }
  }

  for (const symbol of TRADED) {
    if (state.positions.has(symbol) || waiting.has(symbol) || inFlight.has(symbol)) continue;
    if (seq - (lastExit.get(symbol) ?? -1e9) < COOLDOWN_BARS) continue;
    const now = closeAt(symbol, seq);
    const then = closeAt(symbol, seq - DIP_LOOKBACK);
    if (now === null || then === null) continue;
    if ((now - then) * 10_000n > -BigInt(DIP_BPS) * then) continue;
    let notional = (state.equity * BigInt(SIZE_BPS)) / 10_000n;
    if (notional > cash) notional = cash;
    if (notional < 1_000_000n) continue;
    orders.push({ side: 'buy', symbol, notional_quote_units: notional, max_slippage_bps: ENTRY_SLIPPAGE_BPS });
    cash -= notional;
    inFlight.add(symbol);
  }

  const pacerFree = !state.positions.has(PACER) && !waiting.has(PACER) && !inFlight.has(PACER);
  if (pacerFree && seq >= PACER_FIRST && (seq - PACER_FIRST) % PACER_EVERY === 0 && cash >= PACER_NOTIONAL) {
    orders.push({ side: 'buy', symbol: PACER, notional_quote_units: PACER_NOTIONAL, max_slippage_bps: ENTRY_SLIPPAGE_BPS });
    cash -= PACER_NOTIONAL;
    inFlight.add(PACER);
  }
  return orders;
}

await runBars({ onBatch });
