/* two-browser test: lobby, password gate, join, and turn sync */
import puppeteer from '/downloads/cardduel/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';

const BASE = 'http://localhost:8099/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'] });

async function page(tag) {
  const p = await b.newPage();
  p.on('pageerror', e => log(tag, 'PAGEERROR', String(e).slice(0, 200)));
  p.on('console', m => { if (m.type() === 'error') log(tag, 'console.error', m.text().slice(0, 160)); });
  p.on('dialog', async (d) => { try { await d.dismiss(); } catch (e) {} });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await sleep(1200);
  return p;
}
const setVal = async (p, sel, v) => p.evaluate((s, val) => { const e = document.querySelector(s); e.value = val; }, sel, v);
const click = async (p, sel) => p.evaluate(s => document.querySelector(s).click(), sel);
const status = (p) => p.evaluate(() => (document.querySelector('#net-status') || {}).textContent || '');
const active = (p) => p.evaluate(() => !!(window.DuelNet && window.DuelNet.active));

const A = await page('A');
const B = await page('B');

// A opens the lobby and creates a PUBLIC room
await click(A, '#btn-online');
await sleep(300);
await setVal(A, '#net-name', 'أحمد');
await setVal(A, '#net-room-name', 'ساحة التجربة');
await setVal(A, '#net-pass', '');
await click(A, '#net-create');
await sleep(800);
log('A status:', await status(A));

// B opens the lobby: the public room must be listed
await click(B, '#btn-online');
await sleep(600);
const rooms = await B.evaluate(() => [...document.querySelectorAll('.net-room')].map(e => e.textContent.trim()));
log('B sees rooms:', JSON.stringify(rooms));
const listed = rooms.some(r => r.includes('ساحة التجربة'));
log('PUBLIC LISTED:', listed);

// B joins it
await setVal(B, '#net-name', 'منى');
await B.evaluate(() => { const d = [...document.querySelectorAll('.net-room')].find(e => e.textContent.includes('ساحة التجربة')); d.querySelector('button').click(); });
await sleep(1500);
log('A active:', await active(A), '| B active:', await active(B));

// both sides must agree on the opening position
const snap = (p) => p.evaluate(() => {
  const s = window.DuelNetHook.getState();
  return { turn: s.turn, phase: s.phase, active: s.active, uidSeq: s.uidSeq, rng: s.rng,
           p1: { lp: s.players.p1.lp, hand: s.players.p1.hand.length, deck: s.players.p1.deck.length },
           p2: { lp: s.players.p2.lp, hand: s.players.p2.hand.length, deck: s.players.p2.deck.length } };
});
const a0 = await snap(A), b0 = await snap(B);
const swapped = await B.evaluate(() => window.DuelNet.swapState(window.DuelNetHook.getState()));
const b0s = { turn: swapped.turn, phase: swapped.phase, active: swapped.active, uidSeq: swapped.uidSeq, rng: swapped.rng,
  p1: { lp: swapped.players.p1.lp, hand: swapped.players.p1.hand.length, deck: swapped.players.p1.deck.length },
  p2: { lp: swapped.players.p2.lp, hand: swapped.players.p2.hand.length, deck: swapped.players.p2.deck.length } };
log('A state:', JSON.stringify(a0));
log('B state (unmirrored):', JSON.stringify(b0s));
log('OPENING MATCH:', JSON.stringify(a0) === JSON.stringify(b0s));
log('B sees own hand at bottom (mirror):', b0.p1.hand === a0.p2.hand && b0.p2.hand === a0.p1.hand);

// A takes a turn step: the guest must follow
await A.evaluate(() => window.DuelNetHook.commit({ type: 'nextPhase' }));
await sleep(900);
const a1 = await snap(A);
const sw1 = await B.evaluate(() => window.DuelNet.swapState(window.DuelNetHook.getState()));
log('after A nextPhase -> A phase:', a1.phase, '| B phase:', sw1.phase, '| SYNC:', a1.phase === sw1.phase && a1.turn === sw1.turn);

// the guest plays a step of its own: the host must follow
const bAct = await B.evaluate(() => {
  const s = window.DuelNetHook.getState();
  const legal = window.PharaohEngine.legalActions(s);
  const act = legal.find(a => a.type === 'nextPhase') || legal[0];
  if (!act) return null;
  window.DuelNetHook.commit(act);
  return act.type;
});
await sleep(900);
const a2 = await snap(A);
const sw2 = await B.evaluate(() => window.DuelNet.swapState(window.DuelNetHook.getState()));
log('guest acted:', bAct, '| host phase:', a2.phase, '| guest phase:', sw2.phase, '| SYNC:', JSON.stringify(a2) === JSON.stringify(sw2));

// password room: wrong password is refused, right one lets them in
const C = await page('C');
await click(C, '#btn-online');
await sleep(400);
await setVal(C, '#net-name', 'سامي');
await setVal(C, '#net-room-name', 'غرفة سرية');
await setVal(C, '#net-pass', '1234');
await click(C, '#net-create');
await sleep(700);
const code = (await status(C)).match(/[A-Z0-9]{6}/);
log('private room status:', await status(C), '| code:', code && code[0]);

const D = await page('D');
await click(D, '#btn-online');
await sleep(400);
const privateListed = await D.evaluate(() => [...document.querySelectorAll('.net-room')].map(e => e.textContent).join('|'));
log('private room hidden from the public list:', !privateListed.includes('غرفة سرية'));

await setVal(D, '#net-name', 'ليلى');
await D.evaluate((c) => { window.prompt = () => 'wrong'; document.querySelector('#net-code').value = c; document.querySelector('#net-join-code').click(); }, code ? code[0] : '');
await sleep(900);
log('wrong password ->', await status(D), '| D active:', await active(D));

await D.evaluate((c) => { window.prompt = () => '1234'; document.querySelector('#net-code').value = c; document.querySelector('#net-join-code').click(); }, code ? code[0] : '');
await sleep(1400);
log('right password -> C active:', await active(C), '| D active:', await active(D));

await b.close();
