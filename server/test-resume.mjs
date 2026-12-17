/* drop the guest's network mid-duel: it must reconnect, resume and rebuild */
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
const sig = () => {
  const s = window.DuelNet.swapState(window.DuelNetHook.getState());
  const side = (pl) => ({ lp: pl.lp, hand: pl.hand.map(i => i.cardId).sort(), deck: pl.deck.length,
    mon: pl.monsters.map(m => m ? m.cardId : null), grave: pl.grave.length });
  return { turn: s.turn, active: s.active, phase: s.phase, rng: s.rng, uidSeq: s.uidSeq, p1: side(s.players.p1), p2: side(s.players.p2) };
};
const A = await page('A'), B = await page('B');
await A.evaluate(() => document.getElementById('btn-online').click());
await sleep(300);
await A.evaluate(() => { document.querySelector('#net-name').value = 'أحمد'; document.querySelector('#net-room-name').value = 'غرفة الانقطاع'; document.querySelector('#net-pass').value = ''; document.querySelector('#net-create').click(); });
await sleep(700);
const code = (await A.evaluate(() => document.querySelector('#net-status').textContent)).match(/[A-Z0-9]{6}/)[0];
await B.evaluate(() => document.getElementById('btn-online').click());
await sleep(400);
await B.evaluate((c) => { document.querySelector('#net-name').value = 'منى'; document.querySelector('#net-code').value = c; document.querySelector('#net-join-code').click(); }, code);
await sleep(1500);
console.log('both active:', await A.evaluate(() => !!window.DuelNet.active), await B.evaluate(() => !!window.DuelNet.active));

// host plays three steps so there is a log to replay
await A.evaluate(() => {
  const H = window.DuelNetHook, E = window.PharaohEngine;
  let s = H.getState(), n = 0;
  while (n++ < 3) {
    const act = E.legalActions(s).find(a => a.type === 'nextPhase');
    if (!act) break;
    H.commit(act); s = H.getState();
  }
});
await sleep(900);
const before = await B.evaluate(sig);
console.log('guest before the drop:', JSON.stringify({ turn: before.turn, phase: before.phase, uidSeq: before.uidSeq }));

// cut the guest's network, then bring it back
await B.setOfflineMode(true);
await sleep(2500);
await B.setOfflineMode(false);
await sleep(6000);
const a = await A.evaluate(() => {
  const s = window.DuelNetHook.getState();
  const side = (pl) => ({ lp: pl.lp, hand: pl.hand.map(i => i.cardId).sort(), deck: pl.deck.length,
    mon: pl.monsters.map(m => m ? m.cardId : null), grave: pl.grave.length });
  return { turn: s.turn, active: s.active, phase: s.phase, rng: s.rng, uidSeq: s.uidSeq, p1: side(s.players.p1), p2: side(s.players.p2) };
});
const bs = await B.evaluate(sig);
console.log('host :', JSON.stringify({ turn: a.turn, phase: a.phase, uidSeq: a.uidSeq }));
console.log('guest after resume:', JSON.stringify({ turn: bs.turn, phase: bs.phase, uidSeq: bs.uidSeq }));
console.log('RESUMED AND IDENTICAL:', JSON.stringify(a) === JSON.stringify(bs));
console.log('guest status:', await B.evaluate(() => (document.querySelector('#net-status') || {}).textContent || ''));
await b.close();
