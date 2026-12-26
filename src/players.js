// A player is a name plus a way to turn a report into a JSON answer.
//   claude:<model>   the Claude Code command line, signed in however you are signed in
//   cmd:<command>    any program: rules and report on stdin, JSON on stdout
//   bot:<name>       a scripted player from bots.js
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CLAUDE = process.env.ROBOT_ROW_CLAUDE || 'claude', EFFORT = process.env.ROBOT_ROW_EFFORT || 'high';
const LIMIT = +(process.env.ROBOT_ROW_PARALLEL || 8), empty = mkdtempSync(join(tmpdir(), 'robot-row-'));
let busy = 0; const line = [];
const slot = () => new Promise(r => { const go = () => { busy++; r(); }; busy < LIMIT ? go() : line.push(go); });
const free = () => { busy--; line.shift()?.(); };

function sh(cmd, args, input, ms) {
  return new Promise((ok, no) => {
    const p = spawn(cmd, args, { cwd: empty, shell: args == null, stdio: ['pipe', 'pipe', 'pipe'] }); let out = '', err = '';
    const t = setTimeout(() => { p.kill('SIGKILL'); no(new Error('timed out')); }, ms);
    p.stdout.on('data', d => (out += d)); p.stderr.on('data', d => (err += d)); p.stdin.on('error', () => {});
    p.on('error', e => { clearTimeout(t); no(e); });
    p.on('close', c => { clearTimeout(t); c === 0 ? ok(out) : no(new Error(`exit ${c}: ${(err + out).slice(-300)}`)); });
    p.stdin.end(input);
  });
}
// the last complete {...} in the text
export function readJSON(text) {
  const s = String(text); for (let a = s.indexOf('{'); a >= 0; a = s.indexOf('{', a + 1)) { for (let b = s.lastIndexOf('}'); b > a; b = s.lastIndexOf('}', b - 1)) { try { return JSON.parse(s.slice(a, b + 1)); } catch {} } }
  return null;
}
export async function ask(player, system, text) {
  const [kind, id] = [player.slice(0, player.indexOf(':')), player.slice(player.indexOf(':') + 1)], t0 = Date.now(); await slot();
  try {
    if (kind === 'claude') {
      const raw = await sh(CLAUDE, ['-p', '--model', id, '--effort', EFFORT, '--system-prompt', system, '--tools', '', '--setting-sources', '', '--no-session-persistence', '--output-format', 'json'], text, 12 * 60_000);
      const j = JSON.parse(raw.slice(raw.indexOf('{'))); if (j.is_error) throw new Error(String(j.result).slice(0, 300));
      return { text: j.result, ms: Date.now() - t0, tokensOut: j.usage?.output_tokens, tokensIn: (j.usage?.input_tokens || 0) + (j.usage?.cache_creation_input_tokens || 0) + (j.usage?.cache_read_input_tokens || 0), cost: j.total_cost_usd, model: Object.keys(j.modelUsage || {}) };
    }
    if (kind === 'cmd') return { text: await sh(id, null, system + '\n\n' + text, 12 * 60_000), ms: Date.now() - t0 };
    throw new Error('unknown player ' + player);
  } finally { free(); }
}
