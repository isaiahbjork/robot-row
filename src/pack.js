// node src/pack.js results/run-1 play/games/1.json: the parts of a finished game the play page needs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const [dir, to] = process.argv.slice(2), g = JSON.parse(readFileSync(dir + '/game.json', 'utf8'));
const seat = g.players.findIndex(p => p.startsWith('bot:'));
const orders = g.log.map(L => Object.fromEntries(Object.entries(L.orders).filter(([i]) => +i !== seat).map(([i, o]) => { const { messages, expected_profit, ...r } = o; return [i, r]; })));
const faults = g.players.map((_, i) => g.log.map(L => L.orders[i]?.fault).filter(Boolean));
mkdirSync(dirname(to), { recursive: true });
writeFileSync(to, JSON.stringify({ seed: g.seed, seat, players: g.players.map(p => p.split(':')[1]), names: g.names, result: g.result.map(r => ({ player: r.player.split(':')[1], worth: r.worth, alive: r.alive })), orders, faults }));
