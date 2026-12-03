import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

const CORE_SYMBOL = 'TSLAX';
const MICRO_SYMBOL = 'SPYX';
const CORE_NOTIONAL = 500_000_000n;
const MICRO_NOTIONAL = 1_100_000n;
const MICRO_PERIOD = 100;
const MICRO_OFFSET = 10;
const MAX_SLIPPAGE_BPS = 1_000;
let nextMicro = MICRO_OFFSET;

await runBars({
  onBatch(state, batch) {
    const { caps, fees } = state.hello;
    const orders: OrderInput[] = [];
    const core = state.positions.get(CORE_SYMBOL);

    if (!core && batch.seq < 4 && state.close(CORE_SYMBOL) !== null) {
      const notional = CORE_NOTIONAL < state.cash ? CORE_NOTIONAL : state.cash;
      if (notional >= BigInt(fees.min_notional_quote_units)) {
        orders.push({ side: 'buy', symbol: CORE_SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS });
      }
    }

    const micro = state.positions.get(MICRO_SYMBOL);
    if (micro) {
      orders.push({ side: 'sell', symbol: MICRO_SYMBOL, qty: micro.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
      nextMicro = Math.max(nextMicro, batch.seq + 3);
    } else if (batch.seq >= nextMicro && state.close(MICRO_SYMBOL) !== null && orders.length < caps.max_orders_per_bar) {
      const notional = MICRO_NOTIONAL < state.cash ? MICRO_NOTIONAL : state.cash;
      if (notional >= BigInt(fees.min_notional_quote_units)) {
        orders.push({ side: 'buy', symbol: MICRO_SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS });
        nextMicro = batch.seq + MICRO_PERIOD;
      }
    }
    return orders.slice(0, caps.max_orders_per_bar);
  },
});
