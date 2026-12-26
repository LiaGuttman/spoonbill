// Takes the guide pages' screenshots of the sample dashboard, in English, Spanish and Hebrew.
// Start the preview first (python3 -m http.server -d docs 8765), then:
//   node --experimental-websocket tools/screenshots.mjs [http://localhost:8765]
// Writes assets/shots/<name>-<lang>.webp and data/bingo-card.json (the printable card). Run python3 build.py afterwards to copy them into docs/.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.argv[2] || 'http://localhost:8765';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333, OUT = 'assets/shots';
mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'spoonbill-shots-'))}`, '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === 'page'); } catch {} }
if (!target) { chrome.kill(); throw Error('Chrome did not start'); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const waiting = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (waiting.has(m.id)) { const [ok, no] = waiting.get(m.id); waiting.delete(m.id); m.error ? no(Error(m.error.message)) : ok(m.result); } });
const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
const run = async expr => { const r = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || 'page error'); return r.result.value; };

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

// Each shot: what to open, then which element to photograph.
const SHOTS = {
  dashboard: { open: `$('demo').click();`, el: '#overview', height: 820 },
  families: { open: `$('demo').click();`, el: '#families', height: 760 },
  bingo: { open: `$('demo').click(); await wait(2500); location.hash = 'bingo';`, el: '#bpage .pl', height: 900 },
  challenge: { open: `$('demo').click(); await wait(2500); location.hash = 'challenge'; await wait(1500); $('xSam').click();`, el: '#xD', height: 900 },
};
for (const [lang, path] of [['en', '/'], ['es', '/es/'], ['he', '/he/']]) {
  for (const [name, s] of Object.entries(SHOTS)) {
    await send('Page.navigate', { url: `${BASE}${path}?shot=${Date.now()}` }); await sleep(2500);
    await run(`const $ = i => document.getElementById(i), wait = ms => new Promise(r => setTimeout(r, ms)); await document.fonts.ready; ${s.open} await wait(3500); await document.fonts.ready;`);
    const box = await run(`const e = document.querySelector('${s.el}'); e.scrollIntoView({ block: 'start', behavior: 'instant' }); await new Promise(r => setTimeout(r, 600)); const b = e.getBoundingClientRect(); const pad = 16; return { x: Math.max(0, b.x + scrollX - pad), y: Math.max(0, b.y + scrollY - pad), w: Math.min(b.width + 2 * pad, innerWidth), h: Math.min(b.height, ${s.height}) + 2 * pad };`);
    const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 82, captureBeyondViewport: true, clip: { x: box.x, y: box.y, width: box.w, height: box.h, scale: 1 } });
    writeFileSync(`${OUT}/${name}-${lang}.webp`, Buffer.from(data, 'base64'));
    console.log(`${name}-${lang}.webp`, Math.round(box.w), '×', Math.round(box.h));
  }
}
// The printable card on the bingo guide: card 1 for the whole world, with no list open, as the tool deals it.
const card = {};
for (const [lang, path] of [['en', '/'], ['es', '/es/'], ['he', '/he/']]) {
  await send('Page.navigate', { url: `${BASE}${path}?card=${Date.now()}#bingo` }); await sleep(3500);
  card[lang] = await run(`await document.fonts.ready; return [...document.querySelectorAll('#bG > *')].map(b => b.innerText.trim().replace(/\\s+/g, ' '));`);
}
if (Object.values(card).some(c => c.length !== 25)) throw Error('The bingo card did not have 25 squares');
writeFileSync('data/bingo-card.json', JSON.stringify(card, null, 1) + '\n');
console.log('data/bingo-card.json');
ws.close(); chrome.kill();
