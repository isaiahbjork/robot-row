// node test/engine.test.js
import assert from 'node:assert/strict';
import { newGame, step, done, worth, C, makeWorld } from '../src/engine.js';
import { BOTS } from '../src/bots.js';
import { report, RULES } from '../src/prompt.js';
import { readJSON } from '../src/players.js';
const names = Object.keys(BOTS); let quarters = 0;
for (let s = 1; s <= 25; s++) {
  const g = newGame(s, names);
  while (!done(g)) {
    const b = g.cos.map(c => ({ cash: c.cash, debt: c.debt, stock: c.stock, sold: c.sold, alive: c.alive }));
    const L = step(g, g.cos.map(c => { if (!c.alive) return null; report(g, c); return s % 5 === 0 ? { price: Math.random() * 6e4, build: Math.random() * 500, hire: Math.random() * 80 - 40, pay: Math.random() * 200, research: Math.random() * 5e5, ads: Math.random() * 3e5, loan: Math.random() * 2e6, buy_lines: Math.random() * 4, sell_lines: Math.random() * 2, testing: Math.random() * 1200, bid: Math.random() * 15000, fault: 'recall' } : BOTS[c.name](g, c); }));
    for (const c of g.cos) if (b[c.i].alive) {
      const l = L.cos[c.i], fee = l.events.filter(e => e.type === 'emergency_loan').reduce((x, e) => x + e.n - e.n / (1 + C.LATE_FEE), 0);
      // every dollar is accounted for
      assert.ok(Math.abs(b[c.i].cash + l.profit - (l.capex || 0) + (l.resale || 0) + (c.debt - b[c.i].debt) - fee - c.cash) < 3, `money leak, seed ${s} q${L.q} ${c.name}`);
      // so is every robot
      assert.equal(b[c.i].stock + l.built - (l.sold + (l.tenderSold || 0)), c.stock);
      assert.ok(c.stock >= 0 && c.crew >= 0 && c.lines >= 0 && l.built <= C.LINE_OUT * l.lines && l.wanted >= 0);
      quarters++;
    }
  }
}
// same seed, same answers, same game
const play = () => { const g = newGame(7, names); while (!done(g)) step(g, g.cos.map(c => (c.alive ? BOTS[c.name](g, c) : null))); return JSON.stringify(g.cos.map(c => worth(g, c))); };
assert.equal(play(), play());
assert.deepEqual(makeWorld(3), makeWorld(3)); assert.notDeepEqual(makeWorld(3), makeWorld(4));
// forecasts mean what they say
const bins = {}; for (let s = 0; s < 4000; s++) for (const e of makeWorld(s).events) { (bins[e.p] ||= [0, 0])[1]++; if (e.real) bins[e.p][0]++; }
for (const [p, [a, n]] of Object.entries(bins)) assert.ok(Math.abs(a / n - p) < 0.03, `forecast ${p} came true ${(a / n).toFixed(2)}`);
assert.deepEqual(readJSON('sure:\n```json\n{"a":{"b":1}}\n```'), { a: { b: 1 } }); assert.equal(readJSON('no'), null);
assert.ok(!/undefined|NaN/.test(RULES));
console.log(`ok, ${quarters} company quarters checked`);
