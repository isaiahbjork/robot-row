// node src/replay.js results/run-1 ...: plays the saved decisions again and checks every score to the dollar
import { readFileSync } from 'node:fs';
import { newGame, step, worth, C } from './engine.js';
const ours = { ...C }; let bad = 0;
for (const d of process.argv.slice(2)) {
  const r = JSON.parse(readFileSync(d + '/game.json', 'utf8'));
  Object.assign(C, ours, r.rules ? JSON.parse(readFileSync(r.rules, 'utf8')).numbers : {});
  const g = newGame(r.seed, r.names);
  for (const L of r.log) step(g, g.cos.map(c => L.orders[c.i] || null));
  const off = g.cos.filter((c, i) => worth(g, c) !== r.result[i].worth); bad += off.length;
  console.log(d, `${r.quarters} quarters`, off.length ? 'DIFFERENT: ' + off.map(c => c.name).join(', ') : 'every score matches');
}
process.exit(bad ? 1 : 0);
