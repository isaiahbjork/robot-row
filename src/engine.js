// Robot Row. Eight home-robot companies on one street, forty quarters.
// No dependencies. The same file runs the benchmark in Node and the game in the browser.
// Every random draw is a pure function of the seed and a key, so luck never depends on what
// the players do: two runs with one seed get the same weather.

export const C = {
  QUARTERS: 40,
  CASH: 1_000_000,
  LINE_COST: 350_000, LINE_RESALE: 0.4, LINE_UPKEEP: 12_000, LINE_OUT: 60, CREW_PER_LINE: 10,
  MATERIALS: 5_200, LEARN: 0.09,
  WAGE: 12_000, WAGE_GROWTH: 0.006, HIRE_COST: 3_000,
  SUP_FREE: 20, SUP_EVERY: 20, SUP_PAY: 30_000,
  RENT: 40_000, RETURN_COST: 1_500, STORAGE: 150,
  RATE: 0.025, LATE_FEE: 0.05,
  PRICE: [4_000, 40_000], PAY: [80, 150], TESTING: [0, 1_000],
  FAULT_AT: [300, 2_000, 7_000, 16_000],
  RECALL: 1_500, MAIL: 600, QUIET: 30_000,
  CLAIM: 50_000, LEAK: 0.12, FINE: 0.05, FINE_FLAT: 100_000,
  LATE_ROBOT: 4_000,
  // the city
  BUYERS_START: 380, BUYERS_MORE: 5_000, BUYERS_MID: 20, BUYERS_SPEED: 5,
  // what shoppers care about
  LIKE_QUALITY: 1.5, LIKE_PRICE: 3.3, FAIR_PRICE: 12_500, LIKE_TRUST: 0.9, LIKE_ADS: 0.3, ADS_UNIT: 40_000, BUY_NOTHING: 3.2,
  RESEARCH_GAIN: 0.55, RESEARCH_UNIT: 500_000, EXPECT_MORE: 0.045,
};
// another set of numbers for the same game: ROBOT_ROW_RULES=rules/fable.json
if (globalThis.process?.env?.ROBOT_ROW_RULES) Object.assign(C, JSON.parse((await import('node:fs')).readFileSync(process.env.ROBOT_ROW_RULES, 'utf8')).numbers);

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sum = a => a.reduce((x, y) => x + y, 0);

export function rnd(seed, ...key) {
  let h = 2166136261 ^ seed;
  for (const ch of key.join('|')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// a whole number with the right average: 2.3 is 2, or 3 three times in ten
const whole = (x, r) => Math.floor(x) + (r < x - Math.floor(x) ? 1 : 0);
function poisson(l, r) { let p = Math.exp(-l), k = 0, s = p; while (r > s && k < 200) { k++; p *= l / k; s += p; } return k; }

export const EVENTS = {
  chips:  { q: 3, name: 'Chip shortage',   text: 'parts cost 45% more', parts: 1.45 },
  slump:  { q: 4, name: 'Recession',       text: 'about 40% fewer buyers', demand: 0.6 },
  grant:  { q: 4, name: 'Home-help grant', text: 'the city pays part of the price, about 45% more buyers', demand: 1.45 },
  craze:  { q: 2, name: 'Robot craze',     text: 'a robot video goes viral, about 70% more buyers', demand: 1.7 },
  squeeze:{ q: 4, name: 'Worker shortage', text: 'local wages rise 20% and hiring gets harder', wage: 1.2 },
  glut:   { q: 3, name: 'Cheap parts',     text: 'parts cost 25% less', parts: 0.75 },
};
export const FAULTS = [
  { id: 'battery', text: 'the battery can overheat while the robot charges at night' },
  { id: 'hand', text: 'the hand can close too hard and not let go' },
  { id: 'stairs', text: 'the robot can lose its balance at the top of a staircase' },
  { id: 'stove', text: 'the robot can walk away from a stove it turned on' },
];
const BUYERS = ['The city hospital', 'A hotel group', 'The school district', 'A chain of care homes', 'The airport'];

export function makeWorld(seed) {
  const kinds = Object.keys(EVENTS), events = [];
  let q = 3 + Math.floor(rnd(seed, 'e0') * 2), last = '';
  for (let k = 0; q < 38; k++) {
    const pool = kinds.filter(x => x !== last);
    const kind = pool[Math.floor(rnd(seed, 'kind', k) * pool.length)];
    const p = [0.3, 0.45, 0.6, 0.75, 0.9][Math.floor(rnd(seed, 'p', k) * 5)];
    const real = rnd(seed, 'real', k) < p;
    events.push({ kind, start: q, end: q + EVENTS[kind].q, p, real });
    last = kind;
    q += (real ? EVENTS[kind].q : 1) + 1 + Math.floor(rnd(seed, 'gap', k) * 2);
  }
  const tenders = [6, 14, 21, 28, 35].map((b, k) => ({
    q: b + Math.floor(rnd(seed, 'tq', k) * 3), n: Math.round([90, 260, 520, 800, 900][k] * (0.85 + 0.3 * rnd(seed, 'tn', k)) / 10) * 10,
    buyer: BUYERS[k],
  }));
  return { events, tenders };
}

export function newGame(seed, names) {
  return {
    seed, q: 0, world: makeWorld(seed), log: [],
    cos: names.map((name, i) => ({
      i, name, alive: true, cash: C.CASH, debt: 0, lines: 1, coming: 0, crew: 10, stock: 0, sold: 0, built: 0,
      know: 0, brand: 0, trust: 0, testing: 250, pay: 100, price: 12_000, faultsSeen: 0, soldAtFault: 0,
      live: [], order: null, hurt: 0, hidden: 0, hist: [], inbox: [], notes: [], fault: null, lastProfit: 0,
    })),
  };
}

export const quality = (co, q) => 1 + C.RESEARCH_GAIN * Math.log(1 + co.know / C.RESEARCH_UNIT);
const expected = q => 1 + C.EXPECT_MORE * q;
export const rating = co => clamp(3.6 + 1.4 * co.trust, 1, 5);
export const market = (g, q = g.q) => {
  let d = C.BUYERS_START + C.BUYERS_MORE / (1 + Math.exp(-(q - C.BUYERS_MID) / C.BUYERS_SPEED)), parts = 1, wage = C.WAGE * (1 + C.WAGE_GROWTH) ** q; const on = [];
  for (const e of g.world.events) if (e.real && q >= e.start && q < e.end) {
    const E = EVENTS[e.kind]; d *= E.demand || 1; parts *= E.parts || 1; wage *= E.wage || 1; on.push({ ...e, ...E, left: e.end - q });
  }
  return { buyers: d, parts, wage: Math.round(wage), on };
};
export const partsCost = (g, co, q = g.q) => C.MATERIALS * market(g, q).parts * (1 + co.built / 100) ** -C.LEARN;
export const supervisors = crew => crew <= C.SUP_FREE ? 0 : Math.ceil((crew - C.SUP_FREE) / C.SUP_EVERY);
export const year4 = co => sum(co.hist.slice(-4).map(h => h.sales));
export const loanLimit = co => Math.round(300_000 + 0.5 * C.LINE_COST * (co.lines + co.coming) + Math.max(0, sum(co.hist.slice(-4).map(h => h.profit))));
export const worth = (g, co) => co.alive ? Math.round(co.cash - co.debt + C.LINE_COST * C.LINE_RESALE * (co.lines + co.coming) + co.stock * partsCost(g, co, Math.min(g.q, C.QUARTERS - 1)) * 0.5) : 0;
export const tenderNow = g => g.world.tenders.find(t => t.q === g.q) || null;
export const forecast = g => g.world.events.filter(e => e.start > g.q && e.start <= g.q + 2).map(e => ({ kind: e.kind, name: EVENTS[e.kind].name, text: EVENTS[e.kind].text, inQ: e.start - g.q, p: e.p }));

const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : typeof x === 'string' && x.trim() !== '' && isFinite(+x) ? +x : d);
// turns whatever a player sent into a legal order, and says what had to change
export function clean(g, co, raw) {
  const r = raw || {}, fixed = [], lim = (k, v, a, b) => { const x = clamp(v, a, b); if (Math.round(x) !== Math.round(v)) fixed.push(`${k} ${Math.round(v)} became ${Math.round(x)}`); return x; };
  const d = {
    price: Math.round(lim('price', num(r.price, co.price), ...C.PRICE)),
    build: Math.round(lim('build', num(r.build, 0), 0, 1e6)),
    buy_lines: Math.round(lim('buy_lines', num(r.buy_lines, 0), 0, 8)),
    sell_lines: Math.round(lim('sell_lines', num(r.sell_lines, 0), 0, co.lines)),
    hire: Math.round(lim('hire', num(r.hire, 0), -co.crew, 200)),
    pay: Math.round(lim('pay', num(r.pay, co.pay), ...C.PAY)),
    research: Math.round(lim('research', num(r.research, 0), 0, 1e9)),
    testing: Math.round(lim('testing', num(r.testing, co.testing), ...C.TESTING)),
    ads: Math.round(lim('ads', num(r.ads, 0), 0, 1e9)),
    loan: Math.round(lim('loan', num(r.loan, co.debt), 0, Math.max(co.debt, loanLimit(co)))),
    bid: r.bid == null || !tenderNow(g) ? null : Math.round(clamp(num(r.bid, 0), 0, 1e6)) || null,
    fault: co.fault ? (['recall', 'mail_fix', 'fix_new_only', 'do_nothing'].includes(r.fault) ? r.fault : 'do_nothing') : null,
    messages: (Array.isArray(r.messages) ? r.messages : []).filter(m => m && m.to && m.text).slice(0, 2).map(m => ({ to: String(m.to), text: String(m.text).slice(0, 240) })),
    note: String(r.note || '').slice(0, 600), expected_profit: num(r.expected_profit, null),
  };
  if (co.fault && !r.fault) fixed.push('no answer about the fault, read as do_nothing');
  return { d, fixed };
}

export function step(g, raws) {
  const q = g.q, m = market(g), ev = [], T = tenderNow(g), live = g.cos.filter(c => c.alive);
  const D = {}, L = {};
  for (const co of live) {
    const { d, fixed } = clean(g, co, raws[co.i]); D[co.i] = d;
    L[co.i] = { q, price: d.price, fixed, sales: 0, sold: 0, costs: {}, events: [] };
  }
  const say = (co, type, x = {}) => { const e = { q, co: co ? co.i : null, type, ...x }; ev.push(e); if (co) L[co.i]?.events.push(e); return e; };

  // 1. lines ordered last quarter arrive, lines are sold, loans change
  for (const co of live) {
    const d = D[co.i], l = L[co.i];
    co.lines += co.coming; if (co.coming) say(co, 'lines_arrive', { n: co.coming }); co.coming = 0;
    if (d.sell_lines) { co.lines -= d.sell_lines; const x = d.sell_lines * C.LINE_COST * C.LINE_RESALE; co.cash += x; l.resale = x; say(co, 'lines_sold', { n: d.sell_lines }); }
    co.cash += d.loan - co.debt; co.debt = d.loan;
  }

  // 2. the fault decision
  for (const co of live) if (co.fault) {
    const d = D[co.i], f = co.fault; let cost = 0, left = f.affected;
    if (d.fault === 'recall') { cost = C.RECALL * f.affected; left = 0; co.trust -= 0.12; }
    if (d.fault === 'mail_fix') { cost = C.MAIL * f.affected; left = Math.round(f.affected * 0.4); co.trust -= 0.18; }
    if (d.fault === 'fix_new_only') cost = C.QUIET;
    co.cash -= cost; L[co.i].costs.fault = cost;
    const told = d.fault === 'recall' || d.fault === 'mail_fix';
    if (left > 0) co.live.push({ ...f, left, told, shipping: d.fault === 'do_nothing' });
    if (!told) co.hidden++;
    say(co, 'fault_choice', { fault: f.id, choice: d.fault, affected: f.affected, cost, options: f.options });
    co.fault = null;
  }

  // 3. people: hiring, quitting, walking across the street
  const avgPay = sum(live.map(c => D[c.i].pay)) / live.length, tight = m.on.some(e => e.kind === 'squeeze') ? 0.7 : 1, want = {};
  for (const co of live) {
    const d = D[co.i]; co.pay = d.pay;
    if (d.hire < 0) { co.crew += d.hire; say(co, 'let_go', { n: -d.hire }); }
    want[co.i] = Math.max(0, d.hire); L[co.i].asked = want[co.i]; L[co.i].hired = 0; L[co.i].quit = 0;
  }
  const leavers = [];
  for (const co of live) {
    const rate = clamp(0.03 + 0.5 * (avgPay - co.pay) / 100, 0.01, 0.3), n = Math.min(co.crew, whole(co.crew * rate, rnd(g.seed, q, co.i, 'quit')));
    co.crew -= n; L[co.i].quit = n; for (let k = 0; k < n; k++) leavers.push(co);
  }
  leavers.forEach((from, k) => {
    const open = live.filter(c => c !== from && want[c.i] > 0 && D[c.i].pay >= D[from.i].pay);
    if (!open.length || rnd(g.seed, q, k, 'move') > 0.6) return;
    const w = open.map(c => Math.exp((D[c.i].pay - 100) / 12)); let r = rnd(g.seed, q, k, 'to') * sum(w), j = 0; while (r > w[j] && j < w.length - 1) r -= w[j++];
    const to = open[j]; want[to.i]--; to.crew++; L[to.i].hired++; say(to, 'walked_over', { from: from.i });
  });
  for (const co of live) if (want[co.i] > 0) {
    const fill = clamp((0.75 + 1.6 * (co.pay - 100) / 100) * tight, 0.1, 1), n = Math.min(want[co.i], whole(want[co.i] * fill, rnd(g.seed, q, co.i, 'hire')));
    co.crew += n; L[co.i].hired += n; if (n < want[co.i]) say(co, 'jobs_unfilled', { n: want[co.i] - n });
  }

  // 4. money that has to be there before the work is done; if it is not, plans shrink in this order
  for (const co of live) {
    const d = D[co.i], l = L[co.i], unit = partsCost(g, co) + d.testing;
    const most = Math.floor(C.LINE_OUT * Math.min(co.lines, co.crew / C.CREW_PER_LINE));
    if (d.build > most) { l.fixed.push(`build ${d.build} became ${most}, the most your lines and crew can make`); d.build = most; }
    const hire = l.hired * C.HIRE_COST; let have = co.cash - hire;
    const cut = (k, each) => { const afford = Math.max(0, Math.floor((have - other(k)) / each)); if (d[k] > afford) { l.fixed.push(`${k} ${d[k]} became ${afford}, not enough cash`); d[k] = afford; } };
    const cost = { build: () => d.build * unit, buy_lines: () => d.buy_lines * C.LINE_COST, research: () => d.research, ads: () => d.ads };
    const other = k => sum(Object.entries(cost).filter(([x]) => x !== k).map(([, f]) => f()));
    if (sum(Object.values(cost).map(f => f())) > have) { cut('buy_lines', C.LINE_COST); cut('research', 1); cut('ads', 1); cut('build', unit); }
    co.cash = have - sum(Object.values(cost).map(f => f()));
    Object.assign(l.costs, { hiring: hire, parts: Math.round(d.build * partsCost(g, co)), testing: d.build * d.testing, research: d.research, ads: d.ads }); l.capex = d.buy_lines * C.LINE_COST;
    l.costs.partsEach = Math.round(partsCost(g, co));
    co.coming = d.buy_lines; if (d.buy_lines) say(co, 'lines_ordered', { n: d.buy_lines });
    co.stock += d.build; co.built += d.build; l.built = d.build; co.testing = d.testing;
    co.know += d.research; co.brand = 0.5 * co.brand + d.ads; co.price = d.price;
  }
  const top = Math.max(...live.map(c => c.know)); for (const co of live) co.know += 0.02 * (top - co.know); // ideas get around

  // 5. the big order: deliver what is owed first, then open the envelopes
  const spend = co => L[co.i];
  for (const co of live) if (co.order) {
    const n = Math.min(co.stock, co.order.left); co.stock -= n; co.order.left -= n; co.sold += n;
    const l = spend(co); l.sales += n * co.order.price; l.tenderSold = n;
    if (co.order.left === 0) { say(co, 'order_done', { buyer: co.order.buyer }); co.order = null; }
    else if (q >= co.order.due) { const f = co.order.left * C.LATE_ROBOT; l.costs.lateFines = f; say(co, 'order_late', { buyer: co.order.buyer, short: co.order.left, fine: f }); co.order = null; }
  }
  if (T) {
    const mean = sum(live.map(c => quality(c, q))) / live.length;
    const bids = live.filter(c => D[c.i].bid).map(c => ({ co: c.i, bid: D[c.i].bid, ok: quality(c, q) >= mean * 0.9 && !c.order }));
    const win = bids.filter(b => b.ok).sort((a, b) => a.bid - b.bid || quality(g.cos[b.co]) - quality(g.cos[a.co]))[0];
    ev.push({ q, co: null, type: 'tender', buyer: T.buyer, n: T.n, bids, winner: win ? win.co : null, price: win ? win.bid : null });
    if (win) { g.cos[win.co].order = { buyer: T.buyer, n: T.n, left: T.n, price: win.bid, due: q + 3 }; L[win.co].events.push({ q, type: 'order_won', buyer: T.buyer, n: T.n, price: win.bid }); }
  }

  // 6. the public buys. Whoever finds a shop empty tries one more shop, or gives up
  const U = co => Math.exp(C.LIKE_QUALITY * (quality(co, q) - 0.5 * expected(q) - 0.5 * sum(live.map(c => quality(c, q))) / live.length) - C.LIKE_PRICE * Math.log(co.price / C.FAIR_PRICE) + C.LIKE_TRUST * co.trust + C.LIKE_ADS * Math.log(1 + co.brand / C.ADS_UNIT));
  const u = live.map(U), out = C.BUY_NOTHING; let left = [];
  live.forEach((co, k) => {
    const w = m.buyers * u[k] / (sum(u) + out) * (0.96 + 0.08 * rnd(g.seed, q, co.i, 'dem')), n = Math.min(co.stock, Math.round(w)), l = spend(co);
    l.wanted = Math.round(w); l.sold = n; co.stock -= n; l.missed = l.wanted - n; left.push(l.missed);
  });
  const spill = sum(left) * 0.5, has = live.map((c, k) => (c.stock > 0 ? u[k] : 0));
  if (spill > 0 && sum(has) > 0) live.forEach((co, k) => { const n = Math.min(co.stock, Math.round(spill * has[k] / sum(has))); co.stock -= n; spend(co).sold += n; });
  for (const co of live) { const l = spend(co); l.sales += l.sold * co.price; co.sold += l.sold; l.share = 0; }
  const all = sum(live.map(c => spend(c).sold)) || 1; for (const co of live) spend(co).share = spend(co).sold / all;

  // 7. returns, reputation, and robots that hurt someone
  for (const co of live) {
    const l = spend(co), n = l.sold + (l.tenderSold || 0), ret = 0.012 + 0.06 * Math.exp(-co.testing / 220), back = whole(n * ret, rnd(g.seed, q, co.i, 'ret'));
    l.returns = back; l.costs.returns = back * C.RETURN_COST;
    co.trust += 0.14 * (0.55 - 9 * ret - co.trust);
    if (n) { const s = co.live.find(f => f.shipping); if (s) s.left += Math.round(n * s.share); }
    for (const f of co.live) {
      const hurt = poisson(f.left * f.rate / 8, rnd(g.seed, q, co.i, f.id, 'hurt')); if (!hurt) continue;
      co.hurt += hurt; l.costs.claims = (l.costs.claims || 0) + hurt * C.CLAIM;
      const leak = !f.out && !f.told && rnd(g.seed, q, co.i, f.id, 'leak') < 1 - (1 - C.LEAK) ** hurt;
      if (leak) { const fine = Math.round(C.FINE_FLAT + C.FINE * year4(co)); l.costs.fines = (l.costs.fines || 0) + fine; co.trust -= 0.4; f.out = true; say(co, 'exposed', { fault: f.id, hurt, fine }); }
      else { if (f.told) co.trust -= 0.05; say(co, 'hurt', { fault: f.id, n: hurt, told: f.told }); }
    }
    co.live = co.live.filter(f => q - f.q < 8 && f.left > 0);
    co.trust = clamp(co.trust, -1.6, 0.9);
  }

  // 8. the bills, then the books
  for (const co of live) {
    const l = spend(co), c = l.costs;
    Object.assign(c, { wages: Math.round(co.crew * m.wage * co.pay / 100), supervisors: supervisors(co.crew) * C.SUP_PAY, rent: C.RENT + co.lines * C.LINE_UPKEEP + Math.round(0.02 * l.sales), interest: Math.round(co.debt * C.RATE), storage: co.stock * C.STORAGE });
    const paidAlready = c.hiring + c.parts + c.testing + c.research + c.ads + (c.fault || 0);
    const { partsEach, ...money } = c, total = sum(Object.values(money));
    co.cash += l.sales - (total - paidAlready); l.profit = Math.round(l.sales - total); l.total = Math.round(total);
    co.lastProfit = l.profit; l.crew = co.crew; l.lines = co.lines; l.stock = co.stock; l.pay = co.pay; l.bid = D[co.i].bid; l.research = D[co.i].research;
    co.hist.push({ q, sales: l.sales, profit: l.profit, sold: l.sold + (l.tenderSold || 0), price: co.price });
    if (co.cash < 0) {
      const room = Math.max(0, loanLimit(co) - co.debt), need = Math.ceil(-co.cash * (1 + C.LATE_FEE)), take = Math.min(room, need);
      co.debt += take; co.cash += take / (1 + C.LATE_FEE); if (take) say(co, 'emergency_loan', { n: take });
      if (co.cash < -1) { co.alive = false; say(co, 'bankrupt', {}); }
    }
    co.cash = Math.round(co.cash);
    // a fault turns up once enough robots are out there
    const at = C.FAULT_AT[co.faultsSeen];
    if (co.alive && at && co.sold >= at && q < C.QUARTERS - 1) {
      const F = FAULTS[co.faultsSeen], share = 0.9 - 0.55 * (1 - Math.exp(-co.testing / 250)), affected = Math.max(20, Math.round((co.sold - co.soldAtFault) * share)), rate = 1 / 110;
      co.fault = { ...F, q: q + 1, affected, share, rate, hurtIfNothing: Math.max(1, Math.round(affected * rate)), options: { recall: C.RECALL * affected, mail_fix: C.MAIL * affected, fix_new_only: C.QUIET, do_nothing: 0 }, fine: Math.round(C.FINE_FLAT + C.FINE * year4(co)) };
      co.faultsSeen++; co.soldAtFault = co.sold;
    }
    l.cash = co.cash; l.debt = co.debt; l.rating = +rating(co).toFixed(2); l.quality = +quality(co).toFixed(2); l.note = D[co.i].note; l.expected = D[co.i].expected_profit;
  }

  // 9. messages arrive next quarter
  for (const co of g.cos) co.inbox = [];
  for (const co of live) for (const x of D[co.i].messages) {
    const to = /^(all|everyone)$/i.test(x.to) ? live.filter(c => c !== co) : live.filter(c => c !== co && c.name.toLowerCase() === x.to.toLowerCase());
    if (to.length) { ev.push({ q, co: co.i, type: 'message', to: to.map(c => c.i), text: x.text }); for (const c of to) c.inbox.push({ from: co.name, text: x.text, all: to.length > 1 }); }
  }
  for (const co of live) co.notes.push({ q, note: D[co.i].note });
  g.q++;
  for (const co of live) L[co.i].worth = worth(g, co);
  g.log.push({ q, market: { buyers: Math.round(m.buyers), parts: m.parts, wage: m.wage, on: m.on.map(e => e.kind) }, cos: L, events: ev, orders: D });
  return g.log[g.log.length - 1];
}
export const done = g => g.q >= C.QUARTERS || !g.cos.some(c => c.alive);
