/* two browsers: host ends the turn, the guest plays from its own hand, both
   boards must end up identical */
import puppeteer from '/downloads/cardduel/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage'] });
async function page(tag) {
  const p = await b.newPage();
  p.on('dialog', async d => { try { await d.dismiss(); } catch (e) {} });
  p.on('pageerror', e => console.log(tag, 'PAGEERROR', String(e).slice(0, 200)));
  await p.goto('http://localhost:8099/', { waitUntil: 'domcontentloaded' });
  await sleep(1200);
  return p;
}
const ev = (p, f, ...a) => p.evaluate(f, ...a);
const sig = () => {
  const s = window.DuelNetHook.getState();
  const side = (pl) => ({ lp: pl.lp, hand: pl.hand.map(i => i.cardId).sort(), deck: pl.deck.length,
    mon: pl.monsters.map(m => m ? { c: m.cardId, pos: m.pos, fd: !!m.faceDown } : null),
    spells: pl.spells.map(m => m ? m.cardId : null), grave: pl.grave.length });
  return { turn: s.turn, active: s.active, phase: s.phase, rng: s.rng, uidSeq: s.uidSeq,
           winner: s.winner, p1: side(s.players.p1), p2: side(s.players.p2) };
};

const A = await page('A'), B = await page('B');
await ev(A, () => document.getElementById('btn-online').click());
await sleep(300);
await ev(A, () => { document.querySelector('#net-name').value = 'أحمد'; document.querySelector('#net-room-name').value = 'غرفة المزامنة'; document.querySelector('#net-pass').value = ''; document.querySelector('#net-create').click(); });
await sleep(700);
const code = (await ev(A, () => document.querySelector('#net-status').textContent)).match(/[A-Z0-9]{6}/)[0];
console.log('room', code);
await ev(B, () => document.getElementById('btn-online').click());
await sleep(400);
await ev(B, (c) => { document.querySelector('#net-name').value = 'منى'; document.querySelector('#net-code').value = c; document.querySelector('#net-join-code').click(); }, code);
await sleep(1500);
console.log('both active:', await ev(A, () => !!window.DuelNet.active), await ev(B, () => !!window.DuelNet.active));

// host plays out its turn
const hostTurn = await ev(A, async () => {
  const H = window.DuelNetHook, E = window.PharaohEngine;
  let s = H.getState(), n = 0;
  const out = [];
  while (s.active === 'p1' && n++ < 6) {
    const legal = E.legalActions(s);
    const act = legal.find(a => a.type === 'nextPhase');
    if (!act) break;
    H.commit(act); s = H.getState(); out.push(s.phase + '/' + s.active);
  }
  return out.join(' ');
});
await sleep(1200);
console.log('host turn path:', hostTurn);
const bAfterHost = await ev(B, () => window.DuelNet.swapState(window.DuelNetHook.getState()));
console.log('guest now sees its own turn:', bAfterHost.active === 'p1', '| phase', bAfterHost.phase, '| turn', bAfterHost.turn);

// guest summons its first playable monster from its own hand
const guestAct = await ev(B, () => {
  const H = window.DuelNetHook, E = window.PharaohEngine;
  const s = H.getState();
  const legal = E.legalActions(s);
  const act = legal.find(a => a.type === 'summon') || legal.find(a => a.type === 'set') || legal.find(a => a.type === 'nextPhase');
  if (!act) return 'none';
  H.commit(act);
  return act.type;
});
await sleep(1200);
console.log('guest action:', guestAct);

const a = await ev(A, sig);
const bs = await ev(B, () => window.DuelNet.swapState(window.DuelNetHook.getState()));
const bsig = await ev(B, (f) => {
  const s = window.DuelNet.swapState(window.DuelNetHook.getState());
  const side = (pl) => ({ lp: pl.lp, hand: pl.hand.map(i => i.cardId).sort(), deck: pl.deck.length,
    mon: pl.monsters.map(m => m ? { c: m.cardId, pos: m.pos, fd: !!m.faceDown } : null),
    spells: pl.spells.map(m => m ? m.cardId : null), grave: pl.grave.length });
  return { turn: s.turn, active: s.active, phase: s.phase, rng: s.rng, uidSeq: s.uidSeq,
           winner: s.winner, p1: side(s.players.p1), p2: side(s.players.p2) };
});
console.log('HOST :', JSON.stringify(a));
console.log('GUEST:', JSON.stringify(bsig));
console.log('STATES IDENTICAL:', JSON.stringify(a) === JSON.stringify(bsig));
console.log('guest monster on host board:', a.p2.mon.filter(Boolean).length, '| host monster on guest board:', bsig.p1.mon.filter(Boolean).length);
await b.close();
