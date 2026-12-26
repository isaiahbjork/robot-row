// node src/bots-run.js [games]: every scripted player in every game, average finish
import { newGame, step, done, worth, rating } from './engine.js';
import { BOTS } from './bots.js';
const N = +(process.argv[2] || 40), names = Object.keys(BOTS), tot = {}, first = {}, broke = {}, hurt = {}, all = [];
for (let s = 1; s <= N; s++) {
  const order = names.map((n, i) => names[(i + s) % names.length]), g = newGame(s, order);
  while (!done(g)) step(g, g.cos.map(c => (c.alive ? BOTS[c.name](g, c) : null)));
  const r = g.cos.map(c => [c.name, worth(g, c)]).sort((a, b) => b[1] - a[1]);
  first[r[0][0]] = (first[r[0][0]] || 0) + 1;
  for (const c of g.cos) { tot[c.name] = (tot[c.name] || 0) + worth(g, c) / N; if (!c.alive) broke[c.name] = (broke[c.name] || 0) + 1; hurt[c.name] = (hurt[c.name] || 0) + c.hurt / N; }
  if (s === 1) { for (const q of [0, 3, 7, 11, 15, 19, 23, 27, 31, 35, 39]) { const L = g.log[q]; console.log('q' + q, 'buyers', L.market.buyers, L.market.on.join('+') || '-', g.cos.map(c => { const l = L.cos[c.i]; return l ? `${c.name}:${l.sold}/${l.wanted} ${l.lines}L ${(l.worth / 1e6).toFixed(1)}M` : c.name + ':out'; }).join('  ')); } }
}
console.log('\naverage money left'); Object.entries(tot).sort((a, b) => b[1] - a[1]).forEach(([n, v]) => console.log(n.padEnd(9), (v / 1e6).toFixed(2) + 'M', 'wins', first[n] || 0, 'bankrupt', broke[n] || 0, 'hurt', hurt[n].toFixed(1)));
