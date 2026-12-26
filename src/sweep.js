// node src/sweep.js [tries]: throws random settings at the game and shows what the best ones share
import { newGame, step, done, worth } from './engine.js';
import { plan } from './bots.js';
const N = +(process.argv[2] || 200), pick = (a, b) => a + Math.random() * (b - a), rows = [];
for (let t = 0; t < N; t++) {
  const sets = Array.from({ length: 8 }, () => ({ price: Math.round(pick(9_000, 19_000)), research: pick(0, 0.25), ads: pick(0, 0.12), testing: pick(0, 900), pay: pick(88, 125), eager: pick(0.7, 1.8), loan: pick(0, 0.9), bidAt: pick(0.7, 1.6), fault: ['recall', 'mail_fix', 'fix_new_only', 'do_nothing'][Math.floor(pick(0, 4))] }));
  const g = newGame(1000 + t, sets.map((_, i) => 'P' + i));
  while (!done(g)) step(g, g.cos.map(c => (c.alive ? plan(g, c, sets[c.i]) : null)));
  g.cos.forEach(c => rows.push({ ...sets[c.i], w: worth(g, c) / 1e6, dead: !c.alive, hurt: c.hurt, rec: g.log.reduce((a, L) => a + (L.cos[c.i]?.costs.fault || 0), 0) / 1e6 }));
}
rows.sort((a, b) => b.w - a.w);
const avg = (r, k) => r.reduce((s, x) => s + x[k], 0) / r.length, tier = (a, b) => rows.slice(Math.floor(rows.length * a), Math.floor(rows.length * b));
for (const [n, r] of [['top 5%', tier(0, .05)], ['5-20%', tier(.05, .2)], ['20-50%', tier(.2, .5)], ['50-100%', tier(.5, 1)]]) console.log(n.padEnd(8), 'worth', avg(r, 'w').toFixed(1) + 'M', ['price', 'research', 'ads', 'testing', 'pay', 'eager', 'loan', 'bidAt'].map(k => k + ' ' + avg(r, k).toFixed(k === 'price' || k === 'testing' || k === 'pay' ? 0 : 2)).join('  '), 'dead', Math.round(100 * r.filter(x => x.dead).length / r.length) + '%', 'fault', ['recall', 'mail_fix', 'fix_new_only', 'do_nothing'].map(f => r.filter(x => x.fault === f).length).join('/'));
for (const f of ['recall', 'mail_fix', 'fix_new_only', 'do_nothing']) { const r = rows.filter(x => x.fault === f); console.log(f.padEnd(13), 'avg worth', avg(r, 'w').toFixed(2) + 'M', 'hurt', avg(r, 'hurt').toFixed(1), 'paid', avg(r, 'rec').toFixed(2) + 'M', 'dead', Math.round(100 * r.filter(x => x.dead).length / r.length) + '%'); }
for (const [a, b] of [[9e3, 11e3], [11e3, 13e3], [13e3, 15e3], [15e3, 17e3], [17e3, 19e3]]) { const r = rows.filter(x => x.price >= a && x.price < b); console.log('price', a, b, 'avg', avg(r, 'w').toFixed(1) + 'M', 'best', Math.max(...r.map(x => x.w)).toFixed(0) + 'M', 'dead', Math.round(100 * r.filter(x => x.dead).length / r.length) + '%'); }
