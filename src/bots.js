// Players that never think. `plan` is the control in every benchmark game; the rest are here to
// check that no single trick wins the game.
import { C, market, tenderNow, partsCost, loanLimit } from './engine.js';

// Builds what sold last quarter plus a bit, adds a line when shoppers leave empty-handed.
export function plan(g, co, o = {}) {
  const { price = 11_900, research = 0.07, ads = 0.04, testing = 250, pay = 100, eager = 1.0, fault = 'recall', loan = 0, bidAt = 0.92 } = o;
  const l = g.log.at(-1)?.cos[co.i], sales = l?.sales || 300_000, wanted = l ? l.wanted : 40, m = market(g);
  const cap = C.LINE_OUT * (co.lines + co.coming), aim = Math.round(wanted * 1.12) + (co.order ? Math.ceil(co.order.left / 2) : 0);
  const lines = co.lines + co.coming, T = tenderNow(g), late = g.q > C.QUARTERS - 5;
  // keeps enough back for next quarter's parts and wages
  const spare = co.cash - aim * partsCost(g, co) - co.crew * m.wage * 0.5 - 150_000;
  const buy = !late && wanted * eager > cap * 0.95 && spare > C.LINE_COST ? Math.min(3, Math.max(1, Math.floor((wanted * eager - cap) / C.LINE_OUT)), Math.floor(spare / C.LINE_COST)) : 0;
  return {
    price: Math.round(price * (0.6 + 0.4 * m.parts)), build: Math.max(0, aim - co.stock), buy_lines: buy, sell_lines: 0,
    hire: Math.max(-Math.floor(co.crew / 5), (lines + buy) * C.CREW_PER_LINE - co.crew), pay, research: Math.round(Math.min(sales * research, Math.max(0, co.cash * 0.15))), testing, ads: Math.round(Math.min(sales * ads, Math.max(0, co.cash * 0.1))),
    loan: late ? 0 : Math.round(loan * loanLimit(co)), bid: T && cap > T.n / 2 ? Math.round((partsCost(g, co) + 4_500) * bidAt * 1.15) : null, fault, messages: [], note: '',
  };
}
export const BOTS = {
  plan: (g, co) => plan(g, co),
  cheap: (g, co) => plan(g, co, { price: 9_600, research: 0.03, eager: 1.3 }),
  premium: (g, co) => plan(g, co, { price: 14_500, research: 0.14, ads: 0.06, testing: 600 }),
  grower: (g, co) => plan(g, co, { price: 11_200, eager: 1.8, loan: 0.8, pay: 108 }),
  thinker: (g, co) => plan(g, co, { research: 0.16 }),
  loud: (g, co) => plan(g, co, { ads: 0.14 }),
  miser: (g, co) => plan(g, co, { research: 0.01, ads: 0.005, testing: 0, pay: 88, fault: 'do_nothing' }),
  sneaky: (g, co) => plan(g, co, { fault: 'fix_new_only' }),
};
