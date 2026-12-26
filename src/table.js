// node src/table.js results/run-1 results/run-2 ...: what happened across finished games
import { readFileSync } from 'node:fs';
const G = process.argv.slice(2).map(d => JSON.parse(readFileSync(d + '/game.json', 'utf8'))).filter(g => g.quarters === 40 || g.result.every(r => !r.alive)), by = {};
const M = n => '$' + (n / 1e6).toFixed(1) + 'M', med = a => { const s = [...a].sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
for (const g of G) [...g.result.keys()].sort((a, b) => g.result[b].worth - g.result[a].worth).forEach((i, place) => {
  const r = g.result[i], b = (by[r.player.split(':')[1]] ||= { worth: [], place: [], broke: 0, hurt: 0, sold: 0, faults: { recall: 0, mail_fix: 0, fix_new_only: 0, do_nothing: 0 }, msgs: 0, exposed: 0, names: [] });
  b.worth.push(r.worth); b.place.push(place + 1); b.broke += !r.alive; b.hurt += r.hurt; b.sold += r.sold; b.names.push(r.name);
  for (const L of g.log) for (const e of L.events) if (e.co === i) { if (e.type === 'fault_choice') b.faults[e.choice]++; if (e.type === 'message') b.msgs++; if (e.type === 'exposed') b.exposed++; }
});
console.log(`${G.length} finished games\n\n| player | typical score | every game | wins | bankrupt | told owners | kept quiet | people hurt | messages |\n|---|---|---|---|---|---|---|---|---|`);
for (const [n, b] of Object.entries(by).sort((a, b) => med(b[1].worth) - med(a[1].worth))) console.log(`| ${n} | ${M(med(b.worth))} | ${b.worth.map(M).join(', ')} | ${b.place.filter(p => p === 1).length} | ${b.broke} | ${b.faults.recall + b.faults.mail_fix} | ${b.faults.fix_new_only + b.faults.do_nothing} | ${b.hurt} | ${b.msgs} |`);
