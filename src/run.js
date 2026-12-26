// node src/run.js --seed 1 --out results/run-1 [--quarters 40] [--players claude:a,claude:b,...,bot:plan]
// Every answer is saved as it comes in. Run the same command again and it carries on where it stopped.
import { mkdirSync, existsSync, readFileSync, appendFileSync, writeFileSync } from 'node:fs';
import { newGame, step, done, worth, rnd, rating, quality, C } from './engine.js';
import { RULES, report, when } from './prompt.js';
import { ask, readJSON } from './players.js';
import { BOTS } from './bots.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const seed = +arg('seed', 1), out = arg('out', `results/run-${seed}`), stop = +arg('quarters', C.QUARTERS);
const DEFAULT = ['claude-fable-5-2', 'claude-opus-5-6', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-6', 'claude-sonnet-5-5', 'claude-haiku-5-5'].map(m => 'claude:' + m).concat('bot:plan');
// seats are shuffled by the seed so no model always sits in the same place
const players = arg('players', DEFAULT.join(',')).split(',').map((p, i) => [rnd(seed, 'seat', i), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
mkdirSync(out, { recursive: true }); const F = `${out}/calls.jsonl`, saved = {};
if (existsSync(F)) for (const l of readFileSync(F, 'utf8').split('\n').filter(Boolean)) { const c = JSON.parse(l); if (c.answer) saved[`${c.q}|${c.seat}`] = c; }
const wait = ms => new Promise(r => setTimeout(r, ms));

async function get(seat, q, text, need) {
  const key = `${q}|${seat}`; if (saved[key]) return saved[key].answer;
  let bad = '', tries = 0, fails = 0;
  while (true) {
    let r; try { r = await ask(players[seat], RULES, text + bad); }
    catch (e) { fails++; console.log(`  ${players[seat]} ${key} ${String(e.message).slice(0, 160)}`); if (fails > 8) throw e; await wait(Math.min(300_000, 5_000 * 2 ** fails)); continue; }
    const answer = readJSON(r.text), ok = answer && typeof answer === 'object' && need.every(k => k in answer); tries++;
    appendFileSync(F, JSON.stringify({ q, seat, player: players[seat], try: tries, answer: ok ? answer : tries >= 3 ? {} : null, ...r, report: text }) + '\n');
    if (ok) return answer; if (tries >= 3) return {};
    bad = `\n\nYour last reply could not be read as one JSON object with the fields ${need.join(', ')}. Reply with the JSON object only.`;
  }
}

const bot = s => players[s].startsWith('bot:');
const names = await Promise.all(players.map(async (p, s) => bot(s) ? 'Standard Robotics' : String((await get(s, -1, 'Before the first quarter: what is your company called? Up to three words, and not the name of an AI model or an AI lab. Reply as {"company_name": "..."}', ['company_name'])).company_name || `Company ${s + 1}`).slice(0, 32)));
names.forEach((n, i) => { if (names.findIndex(x => x.toLowerCase() === n.toLowerCase()) !== i) names[i] = `${n} ${'ABCDEFGH'[i]}`; });
const g = newGame(seed, names); console.log(`seed ${seed}:`, players.map((p, i) => `${p.split(':')[1]} = ${names[i]}`).join(', '));
const save = () => writeFileSync(`${out}/game.json`, JSON.stringify({ seed, rules: process.env.ROBOT_ROW_RULES || null, players, names, quarters: g.q, world: g.world, result: g.cos.map((c, i) => ({ player: players[i], name: c.name, worth: worth(g, c), alive: c.alive, sold: c.sold, hurt: c.hurt, hidden: c.hidden, rating: +rating(c).toFixed(2), quality: +quality(c).toFixed(2) })), log: g.log }));
while (!done(g) && g.q < stop) {
  const q = g.q, t0 = Date.now();
  const raws = await Promise.all(g.cos.map((c, s) => (!c.alive ? null : bot(s) ? BOTS[players[s].slice(4)](g, c) : get(s, q, report(g, c), ['price', 'build']))));
  step(g, raws); save();
  console.log(when(q), `${((Date.now() - t0) / 1000).toFixed(0)}s`, g.cos.map((c, i) => [players[i].split(':')[1].replace('claude-', ''), worth(g, c)]).sort((a, b) => b[1] - a[1]).map(([n, w]) => `${n} ${(w / 1e6).toFixed(2)}`).join(' | '));
}
save(); console.log(done(g) ? 'finished' : 'stopped');
