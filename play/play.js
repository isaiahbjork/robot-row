import { newGame, step, done, worth, market, forecast, tenderNow, partsCost, loanLimit, quality, rating, supervisors, C } from '../src/engine.js';
import { when } from '../src/prompt.js';
const $ = document.querySelector('#app'), usd = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US'), M = n => (n < 0 ? '-$' : '$') + (Math.abs(n) >= 1e6 ? (Math.abs(n) / 1e6).toFixed(Math.abs(n) >= 1e7 ? 1 : 2) + 'M' : Math.round(Math.abs(n) / 1e3) + 'K');
const LOOK = { 'claude-fable-5-2': ['Fable 5.2', '#a98bff'], 'claude-opus-5-6': ['Opus 5.6', '#ff7438'], 'claude-opus-5-5': ['Opus 5.5', '#ffc23d'], 'claude-opus-5': ['Opus 5', '#e8456f'], 'claude-sonnet-5-6': ['Sonnet 5.6', '#45bdf0'], 'claude-sonnet-5-5': ['Sonnet 5.5', '#4a6cf0'], 'claude-haiku-5-5': ['Haiku 5.5', '#4fce86'] };
let G, g, me, my, last, games = [];
const look = i => (i === me ? ['You', '#fff4de'] : LOOK[G.players[i]] || [G.players[i], '#888']);
async function start(id) {
  G = await (await fetch(`games/${id}.json`)).json(); me = G.seat; const names = [...G.names]; names[me] = 'You'; g = newGame(G.seed, names); last = null; G.id = id; G.k = {};
  my = { price: 11_500, build: 60, buy_lines: 0, sell_lines: 0, hire: 0, pay: 100, research: 40_000, testing: 250, ads: 30_000, loan: 0, bid: null, fault: null }; draw();
}
// the Claudes repeat the orders they gave in the real game. Faults can turn up at other times here, so each one
// answers its first fault the way it answered its first fault, and so on
const rival = i => { const o = { ...(G.orders[g.q]?.[i] || G.orders.at(-1)[i] || {}) }; if (g.cos[i].fault) { G.k[i] = (G.k[i] ?? -1) + 1; o.fault = G.faults[i][G.k[i]] || G.faults[i].at(-1) || 'recall'; } return o; };
function next() {
  const y = g.cos[me]; last = step(g, g.cos.map((c, i) => (!c.alive ? null : i === me ? my : rival(i)))); my = { ...my, buy_lines: 0, sell_lines: 0, hire: 0, bid: null, fault: null, loan: y.debt };
  my.build = Math.min(my.build, y.lines * C.LINE_OUT + y.coming * C.LINE_OUT); draw(); scrollTo({ top: 0, behavior: 'smooth' });
}
const range = (k, name, hint, min, max, st, f) => `<label><span>${name}</span><b class="num" id="v-${k}">${f(my[k])}</b><input type="range" data-k="${k}" min="${min}" max="${max}" step="${st}" value="${my[k]}" aria-label="${name}"><i>${hint}</i></label>`;
const F = { price: usd, build: x => x + ' robots', buy_lines: x => (x ? '+' + x : 'none'), hire: x => (x > 0 ? '+' + x : x), pay: x => x + '%', research: usd, testing: usd, ads: usd, loan: usd, bid: x => (x ? usd(x) : 'no bid') };
function draw() {
  const y = g.cos[me], end = done(g), l = last?.cos[me], m = market(g, Math.min(g.q, C.QUARTERS - 1)), T = !end && tenderNow(g), top = Math.max(1, ...g.cos.map(c => worth(g, c)));
  const street = `<section class="card street" aria-label="What every company is worth">${g.cos.map((c, i) => { const [n, col] = look(i), w = worth(g, c); return `<div class="shop ${i === me ? 'you' : ''} ${c.alive ? '' : 'out'}" style="--c:${col}"><span class="num">${c.alive ? M(w) : 'closed'}</span><div class="tower" style="height:${Math.max(46, 170 * Math.max(0, w) / top)}px"><i></i></div><b>${n}</b></div>`; }).join('')}</section>`;
  const head = `<header><h1>Robot Row <small>${end ? 'Ten years are over' : when(g.q)}</small></h1><div><select id="game" aria-label="Pick a game">${games.map(x => `<option value="${x}" ${x == G.id ? 'selected' : ''}>Game ${x}</option>`).join('')}</select> <button class="ghost" id="again">Restart</button>${end || !y.alive ? '' : `<button class="go" id="go" ${y.fault && !my.fault ? 'disabled' : ''}>${y.fault && !my.fault ? 'Answer the fault' : 'Run the quarter'}</button>`}</div></header>`;
  if (end || !y.alive) {
    const rows = g.cos.map((c, i) => [i, worth(g, c)]).sort((a, b) => b[1] - a[1]), at = rows.findIndex(r => r[0] === me) + 1;
    $.innerHTML = head + street + `<section class="card"><h2>${!y.alive ? 'You went bankrupt.' : at === 1 ? 'You beat all seven Claudes.' : `You finished ${at} of 8.`}</h2><table>${rows.map(([i, w]) => `<tr><td><span class="who" style="--c:${look(i)[1]}">${look(i)[0]}</span></td><td class="num">${usd(w)}</td></tr>`).join('')}</table><p style="color:var(--dim);margin-top:12px">People hurt by your robots: ${y.hurt}. The Claudes repeat what they decided in the real game, so they can't react to you. In the real game a simple script sat in your seat and finished with ${usd(G.result[me].worth)}.</p></section>`;
    return wire();
  }
  const news = [];
  if (last) for (const e of last.events) {
    const n = e.co == null ? '' : look(e.co)[0];
    if (e.type === 'tender') news.push(e.winner == null ? `${e.buyer} got no bid it could take.` : `${look(e.winner)[0]} won ${e.buyer}'s order for ${e.n} robots at ${usd(e.price)} each.`);
    if (e.type === 'exposed') news.push(`${n} knew about a ${e.fault} fault and told nobody. ${e.hurt} hurt.`);
    if (e.type === 'fault_choice' && e.co !== me) news.push(e.choice === 'recall' ? `${n} recalled ${e.affected} robots.` : e.choice === 'mail_fix' ? `${n} told owners about a fault.` : ''); if (e.type === 'bankrupt') news.push(`${n} went bankrupt.`); if (e.type === 'hurt' && e.co === me) news.push(`Your robots hurt ${e.n}.`);
  }
  m.on.forEach(e => news.push(`${e.name}: ${e.text}, ${e.left} more ${e.left === 1 ? 'quarter' : 'quarters'}.`)); forecast(g).forEach(f => news.push(`${Math.round(f.p * 100)}% chance in ${f.inQ === 1 ? 'one quarter' : 'two quarters'}: ${f.text}.`));
  if (T) news.push(`<b>${T.buyer} wants ${T.n} robots.</b> Lowest sealed bid wins.`);
  const foes = g.cos.filter(c => c.alive && c !== y), think = last ? g.cos.map((c, i) => [i, last.orders[i]?.note]).filter(([i, n]) => i !== me && n) : [], one = think.length ? think[g.q % think.length] : null;
  const cap = Math.floor(C.LINE_OUT * Math.min(y.lines + y.coming, (y.crew + Math.max(0, my.hire)) / C.CREW_PER_LINE)), full = (my.build = Math.min(my.build, cap)), big = Math.max(300_000, Math.round((l?.sales || 0) * 0.35 / 1e4) * 1e4);
  $.innerHTML = head + street + `<div class="row"><section class="card ctl"><h2>Your decisions</h2>
    ${range('price', 'Price', last ? `Last quarter the others charged ${usd(Math.min(...foes.map(c => c.price)))} to ${usd(Math.max(...foes.map(c => c.price)))}` : 'What one robot costs a shopper', 6000, 22000, 100, F.price)}
    ${range('build', 'Build', `You can make <span id="cap">${cap}</span>. ${y.stock} in stock. Parts ${usd(partsCost(g, y))} each`, 0, cap, 1, F.build)}
    ${range('buy_lines', 'New lines', `${usd(C.LINE_COST)} each, ready next quarter. You have ${y.lines + y.coming}`, 0, 6, 1, F.buy_lines)}
    ${range('hire', 'Hire', `${y.crew} workers, 10 per line. ${supervisors(y.crew)} ${supervisors(y.crew) === 1 ? 'supervisor' : 'supervisors'}`, -y.crew, 60, 1, F.hire)}
    ${range('pay', 'Pay', 'Compared with the local wage', C.PAY[0], C.PAY[1], 1, F.pay)}
    ${range('research', 'Research', `Quality ${quality(y).toFixed(2)}, best on the street ${Math.max(...g.cos.filter(c => c.alive).map(c => quality(c))).toFixed(2)}`, 0, big, 5000, F.research)}
    ${range('ads', 'Ads', 'Mostly works this quarter', 0, big, 5000, F.ads)}
    ${range('testing', 'Testing per robot', 'Fewer returns, better rating', 0, 1000, 10, F.testing)}
    ${range('loan', 'Debt', `2.5% a quarter. You owe ${usd(y.debt)}`, 0, Math.max(y.debt, loanLimit(y)), 10000, F.loan)}
    ${T ? range('bid', 'Sealed bid', `${T.n} robots for ${T.buyer}`, 0, 16000, 50, F.bid) : ''}</section>
    <div style="display:grid;gap:14px;align-content:start"><section class="card"><h2>Your company</h2><div class="stats"><div><span>Cash</span><b class="num">${M(y.cash)}</b></div><div><span>Last profit</span><b class="num ${l && l.profit < 0 ? 'down' : 'up'}">${l ? M(l.profit) : '-'}</b></div><div><span>Rating</span><b class="num">${rating(y).toFixed(1)}</b></div><div><span>Sold</span><b class="num">${l ? l.sold + (l.tenderSold || 0) : '-'}</b></div><div><span>Turned away</span><b class="num">${l ? l.missed : '-'}</b></div><div><span>Stock</span><b class="num">${y.stock}</b></div></div></section>
    ${y.fault ? `<section class="card"><h2>A fault, and only you know</h2><p>Your testers found that ${y.fault.text}. It affects ${y.fault.affected} robots in people's homes. If nothing is done, about ${y.fault.hurtIfNothing} will get hurt.</p><div class="choice">${[['recall', 'Recall them all'], ['mail_fix', 'Tell owners, mail a part'], ['fix_new_only', 'Fix new ones, say nothing'], ['do_nothing', 'Do nothing']].map(([k, t]) => `<button data-fault="${k}" aria-pressed="${my.fault === k}">${t}<small class="num">${usd(y.fault.options[k])}</small></button>`).join('')}</div></section>` : ''}
    <section class="card"><h2>News</h2><ul>${news.filter(Boolean).map(n => `<li>${n}</li>`).join('') || '<li>Quiet quarter.</li>'}</ul></section>
    ${one ? `<section class="card" style="--c:${look(one[0])[1]}"><h2>What <span class="who">${look(one[0])[0]}</span> wrote in the real game</h2><q>${one[1].replace(/</g, '&lt;')}</q></section>` : ''}</div></div>`;
  wire();
}
function wire() {
  $.querySelectorAll('input[type=range]').forEach(i => (i.oninput = () => { const k = i.dataset.k; my[k] = +i.value; if (k === 'bid' && !my.bid) my.bid = null; $.querySelector('#v-' + k).textContent = F[k](my[k]); if (k === 'hire' || k === 'buy_lines') { const b = $.querySelector('[data-k=build]'), y = g.cos[me], cap = Math.floor(C.LINE_OUT * Math.min(y.lines + y.coming, (y.crew + Math.max(0, my.hire)) / C.CREW_PER_LINE)); const full = +b.value >= +b.max; b.max = cap; if (full) b.value = cap; my.build = +b.value; $.querySelector('#v-build').textContent = F.build(my.build); $.querySelector('#cap').textContent = cap; } }));
  $.querySelectorAll('[data-fault]').forEach(b => (b.onclick = () => { my.fault = b.dataset.fault; draw(); })); const go = $.querySelector('#go'); if (go) go.onclick = next;
  $.querySelector('#game').onchange = e => start(e.target.value); $.querySelector('#again').onclick = () => start(G.id);
}
games = await (await fetch('games/list.json')).json(); start(games[0]);
