// Morgonnotisen kl 07:30 (Stockholm). Körs av .github/workflows/morgonnotis.yml.
// Hemligheter (Settings > Secrets and variables > Actions): VAPID_PRIVATE_KEY, PUSH_SUBSCRIPTIONS.
import fs from 'node:fs';
import webpush from 'web-push';
const PUBLIC = 'BHkvMtAXhiV1hTcr0gV40Al5jFcQvBore3DGX9zxY2M4See8y3XIfdxMsyhgS67XJOQ2fe3ToZgSpoMYNZtkZD4';
const sthlm = (d = new Date()) => Object.fromEntries(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(p => [p.type, p.value]));
const manual = process.env.EVENT === 'workflow_dispatch';

if (!manual) {
  // Två cron-tider (03:07 och 04:07 UTC) täcker sommar- och vintertid; bara den som motsvarar 05:07 i Stockholm fortsätter.
  // Starten är tidig eftersom GitHub ofta startar schemalagda körningar 30–120 minuter sent.
  const offset = Number(sthlm().hour) - new Date().getUTCHours();
  const want = ((offset + 24) % 24) === 2 ? '7 3 * * *' : '7 4 * * *';
  if (process.env.SCHEDULE && process.env.SCHEDULE !== want) { console.log('Fel tidszonskörning, hoppar över.'); process.exit(0); }
  // Vänta till 07:30 Stockholm.
  for (;;) { const p = sthlm(); if (p.hour + p.minute >= '0730') break; await new Promise(r => setTimeout(r, 30000)); }
}

const p = sthlm(), today = process.env.TODAY || `${p.year}-${p.month}-${p.day}`;
const u = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const iso = x => new Date(x).toISOString().slice(0, 10);
const idx = JSON.parse(fs.readFileSync(new URL('../veckor/index.json', import.meta.url)));
const G = 3; // repetitionen hoppar över de tre första veckorna, samma regel som weekFor i index.html
const t = u(today), dag = (new Date(t).getUTCDay() + 6) % 7 + 1, mon = t - (dag - 1) * 864e5, first = u(idx[0].start);
let title = '¡Buenos días! ☀️', body = 'Dagens ord väntar i appen.', left = null;
if (mon >= first) {
  left = Math.round((u(idx[idx.length - 1].start) - mon) / (7 * 864e5));
  const vecka = idx.find(w => w.start === iso(mon)) || idx[idx.length > G ? G + (Math.round((mon - first) / (7 * 864e5)) - idx.length) % (idx.length - G) : 0];
  const w = JSON.parse(fs.readFileSync(new URL(`../veckor/${vecka.start}.json`, import.meta.url))).ord[dag - 1];
  body = `Dagens ord: ${w.es} – ${w.sv}` + (dag === 1 ? `\nVeckans tema: ${vecka.tema}` : dag === 7 ? '\nSöndagsförhöret är öppet!' : '');
}
if (dag === 1 && left !== null && left <= 3) body += left < 0 ? '\nDe förberedda veckorna är slut (repetition). Be Claude om nya veckor!' : left === 0 ? '\nSista förberedda veckan. Be Claude om nya veckor!' : `\nFörberedda ord räcker ${left} veckor till. Be Claude om nya veckor!`;
console.log(title, '|', body);
if (process.env.DRY) process.exit(0);

const subs = [JSON.parse(process.env.PUSH_SUBSCRIPTIONS?.trim() || '[]')].flat();
if (!subs.length || !process.env.VAPID_PRIVATE_KEY) { console.log('Hemligheterna saknas.'); process.exit(1); }
webpush.setVapidDetails('https://tompilomp.github.io/glosor/', PUBLIC, process.env.VAPID_PRIVATE_KEY);
let ok = 0;
for (const s of subs) {
  try { const r = await webpush.sendNotification(s, JSON.stringify({ title, body, url: '/glosor/' }), { TTL: 6 * 3600, urgency: 'high' }); console.log('Skickad:', r.statusCode); ok++; }
  catch (e) {
    console.log('Fel:', e.statusCode, e.body || e.message);
    if (e.statusCode === 404 || e.statusCode === 410) console.log('::error::Telefonens notiskod har slutat gälla. Öppna appen, kopiera den nya koden och uppdatera PUSH_SUBSCRIPTIONS.');
  }
}
if (!ok) process.exit(1);
