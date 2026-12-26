{
// Spoonbill: reads a personal eBird export in the browser. Nothing here sends the file anywhere.
// Phase two: set to true to link each species name to its eBird page (codes are already in ref.json).
const SPECIES_LINKS = false;
// Put the full address of the Buy Me a Coffee page here, such as https://buymeacoffee.com/yourname
const COFFEE_URL = '';

// Spanish lives in es.js and Hebrew in he.js, keyed by the English text. TR`...` looks a template up; tr('...') a plain string.
const BASE = new URL('.', document.currentScript.src).href;
// The guide pages in English, Spanish and Hebrew. build.py fills this in from its SLUG table.
const PAGES = [["how-to-download-ebird-data.html", "es/descargar-datos-ebird.html", "he/download-ebird-data.html"], ["endemic-birds-by-country.html", "es/aves-endemicas-por-pais.html", "he/endemic-birds.html"], ["bird-families-with-one-species.html", "es/familias-de-aves-una-especie.html", "he/one-species-families.html"], ["ebird-stats-tools.html", "es/herramientas-estadisticas-ebird.html", "he/ebird-stats-tools.html"], ["bird-bingo.html", "es/bingo-de-aves.html", "he/bird-bingo.html"], ["ebird-year-in-review.html", "es/tu-ano-en-ebird.html", "he/ebird-year.html"], ["ebird-friend-challenge.html", "es/reto-entre-amigos-ebird.html", "he/friend-challenge.html"], ["about.html", "es/acerca-de.html", "he/about.html"], ["endemic-birds-of-mexico.html", "es/aves-endemicas-de-mexico.html"], ["endemic-birds-of-peru.html", "es/aves-endemicas-de-peru.html"], ["endemic-birds-of-colombia.html", "es/aves-endemicas-de-colombia.html"], ["endemic-birds-of-ecuador.html", "es/aves-endemicas-de-ecuador.html"]];
const PACK = { es: window.ES || { ui: {}, fam: {} }, he: window.HE || { ui: {}, fam: {} } };
let lang = PACK[document.documentElement.lang] ? document.documentElement.lang : 'en';
const tr = s => PACK[lang]?.ui[s] || s;
const TR = (s, ...v) => { const k = s.reduce((a, x, i) => a + '{' + (i - 1) + '}' + x), x = lang === 'en' ? k : PACK[lang].ui[k] ?? (console.warn('No ' + lang + ' for: ' + k), k); return x.replace(/\{(\d+)\}/g, (_, i) => v[i]); };
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const n = x => x.toLocaleString({ es: 'es-MX', he: 'he-IL' }[lang] || 'en');
const pl = (k, one, many) => `${n(k)} ${k === 1 && one === 'species' && lang !== 'en' ? tr('species#1') : tr(k === 1 ? one : many || one + 's')}`;
const MONTHS = { he: ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'], es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
const mon = i => MONTHS[lang][i];
const day = d => `${+d.slice(8)} ${mon(+d.slice(5, 7) - 1)} ${d.slice(0, 4)}`;
const num = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8));
const regions = { en: new Intl.DisplayNames(['en'], { type: 'region' }), es: new Intl.DisplayNames(['es-419', 'es'], { type: 'region' }), he: new Intl.DisplayNames(['he'], { type: 'region' }) };
const land = c => { if (c === 'XX') return tr('High seas'); try { return regions[lang].of(c) || c; } catch { return c; } };
const the = c => (lang === 'en' && /^(US|GB|NL|PH|BS|AE|DO|MV|SB|SC|FK|KY)$/.test(c) ? 'the ' : '') + land(c);
const grams = g => g >= 1000 ? `${+(g / 1000).toFixed(g < 10000 ? 1 : 0)} ${tr('kg')}` : `${+g.toFixed(g < 20 ? 1 : 0)} ${tr('g')}`;

/* Reference data */
let R, D, isSample = true;
// Hebrew species names from eBird, for the Hebrew page only. Without them the page shows English names.
const names = {};
const loadNames = async l => { if (l !== 'he' || names.he) return; try { const r = await fetch(BASE + 'names-he.json'); if (r.ok) names.he = await r.json(); } catch { /* English names stay */ } };
const ref = Promise.all([fetch(BASE + 'ref.json').then(r => { if (!r.ok) throw 0; return r.json(); }), loadNames(lang)]).then(([j]) => {
  const sp = j.species.map((a, i) => ({ i, sci: a[0], name: a[1], code: a[2], fam: a[3], g: a[4], end: a[5], iucn: a[6], gone: a[7], reg: a[8] }));
  const fam = j.families.map((a, i) => ({ i, sci: a[0], en: a[1], get name() { return lang === 'en' ? this.en : PACK[lang].fam[this.sci] || (lang === 'he' ? this.en : this.sci); }, order: a[2], all: [] }));
  sp.forEach(s => { if (!s.gone) fam[s.fam].all.push(s); });
  const endem = {};
  sp.forEach(s => { if (s.end && !s.gone) (endem[s.end] ||= []).push(s); });
  R = { sp, fam, endem, regions: j.regions, tiles: j.tiles, bySci: new Map(sp.map(s => [s.sci.toLowerCase(), s])), byName: new Map(sp.map(s => [s.name.toLowerCase(), s])) };
});
ref.catch(() => {});

/* Reading the file */
function csv(t) {
  const out = []; let row = [], f = '', q = false;
  if (t.charCodeAt(0) === 65279) t = t.slice(1);
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.endsWith('\r') ? f.slice(0, -1) : f); out.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); out.push(row); }
  return out;
}
async function unzip(buf) {
  const v = new DataView(buf); let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error(tr('That .zip looks incomplete. Download it again from the link in eBird’s email.'));
  let p = v.getUint32(e + 16, true);
  for (let k = v.getUint16(e + 10, true); k--;) {
    const nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
    if (/\.csv$/i.test(name) && !/__MACOSX/.test(name)) {
      const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), at = v.getUint32(p + 42, true);
      const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), blob = new Blob([new Uint8Array(buf, from, size)]);
      return how === 0 ? blob.text() : new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  throw Error(tr('There’s no eBird spreadsheet in that .zip. Look for the one named something like ebird_1234567890.zip.'));
}
async function readFile(file) {
  const buf = await file.arrayBuffer(), h = new Uint8Array(buf.slice(0, 2));
  if (/\.(xlsx?|numbers)$/i.test(file.name)) throw Error(tr('That’s a spreadsheet app’s own format. Use the original .zip from eBird’s email.'));
  return h[0] === 80 && h[1] === 75 ? unzip(buf) : new TextDecoder().decode(buf);
}

/* A reported bird to a full species. Slashes, spuhs and hybrids don't count, as on eBird. Domestic types do. */
const cache = new Map();
function match(name, sci) {
  const key = name + '|' + sci; if (cache.has(key)) return cache.get(key);
  const nm = name.toLowerCase(), sc = sci.toLowerCase(), w = sc.split(' '); let r = null;
  if (!/\(hybrid\)/.test(nm)) {
    r = R.bySci.get(sc) || R.byName.get(nm) || R.byName.get(nm.replace(/\s*\(.*$/, ''));
    if (!r && w.length > 1 && !/\/|\.$/.test(w[1]) && w[1] !== 'x' && w[2] !== 'x') r = R.bySci.get(w[0] + ' ' + w[1]) || null;
  }
  // Keep the name the person's own eBird file uses, such as a Spanish one.
  if (r) { const own = name.replace(/\s*\(.*$/, ''); if (own && own.toLowerCase() !== r.name.toLowerCase() && !R.byName.has(own.toLowerCase())) r.own = own; }
  cache.set(key, r); return r;
}

function analyse(text) {
  const rows = csv(text), H = (rows.shift() || []).map(s => s.trim()), at = k => H.indexOf(k);
  const c = { id: at('Submission ID'), nm: at('Common Name'), sc: at('Scientific Name'), st: at('State/Province'), li: at('Location ID'), lo: at('Location'), la: at('Latitude'), ln: at('Longitude'), d: at('Date'), t: at('Time'), m: at('Duration (Min)') };
  if ([c.id, c.nm, c.sc, c.st, c.d].some(x => x < 0)) throw Error(tr('This doesn’t look like your personal eBird export. The right file is called MyEBirdData.csv, and it comes inside the .zip eBird emails you.'));
  // eBird writes 2024-05-31. A spreadsheet app may have turned that into 5/31/2024 or 31/5/2024.
  const slash = rows.map(r => /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(r[c.d] || '')).filter(Boolean), dayFirst = slash.some(m => +m[1] > 12);
  const fix = s => { if (/^\d{4}-\d\d-\d\d$/.test(s)) return s; const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s || ''); if (!m) return ''; const [a, b] = dayFirst ? [m[2], m[1]] : [m[1], m[2]]; return +a < 13 ? `${m[3]}-${a.padStart(2, '0')}-${b.padStart(2, '0')}` : ''; };
  const clock = s => { const m = /(\d+):(\d+)\s*(AM|PM)?/i.exec(s || ''); return m ? (m[3] ? +m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0) : +m[1]) * 60 + +m[2] : 1440; };
  const obs = [], tame = [], skipped = new Set(), lists = new Map(); let bad = 0;
  for (const r of rows) {
    if (r.length < 5) continue;
    const date = fix(r[c.d]); if (!date) { bad++; continue; }
    const co = (r[c.st] || '').split('-')[0] || 'XX', id = r[c.id];
    if (!lists.has(id)) lists.set(id, { date, min: +r[c.m] || 0, co });
    const s = match(r[c.nm] || '', r[c.sc] || ''); if (!s) { skipped.add(r[c.nm]); continue; }
    (/\(domestic type\)/i.test(r[c.nm] + r[c.sc]) ? tame : obs).push({ s, date, t: clock(r[c.t]), co, id, loc: r[c.li] || r[c.lo], place: r[c.lo] || tr('Unnamed place'), la: +r[c.la], ln: +r[c.ln] });
  }
  // Escaped and domestic birds count everywhere, but a domestic one never becomes the lifer when the file has a wild record of that species.
  const wild = new Set(obs.map(o => o.s.i)); for (const o of tame) { o.notLifer = wild.has(o.s.i); obs.push(o); }
  if (!obs.length) throw Error(tr('We couldn’t find any species in this file. Try the original .zip from eBird’s email.'));
  obs.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.t - b.t);
  const life = new Map(), C = new Map(), P = new Map(), Y = new Map(), days = new Map(), get = (m, k, f) => { let v = m.get(k); if (!v) m.set(k, v = f()); return v; };
  for (const o of obs) {
    const co = get(C, o.co, () => ({ code: o.co, get name() { return land(o.co); }, life: [], seen: new Map() }));
    const p = get(P, o.loc, () => ({ name: o.place, co: o.co, la: o.la, ln: o.ln, life: [], seen: new Set(), ids: new Set() }));
    const y = get(Y, +o.date.slice(0, 4), () => ({ life: [], seen: new Set() })), d = get(days, o.date, () => ({ seen: new Set(), life: 0, o }));
    let L = life.get(o.s.i);
    if (!L && !o.notLifer) { life.set(o.s.i, L = { s: o.s, first: o, last: o, ids: new Set() }); co.life.push(L); p.life.push(L); y.life.push(L); d.life++; }
    if (L) { L.last = o; L.ids.add(o.id); }
    if (!co.seen.has(o.s.i)) co.seen.set(o.s.i, o);
    p.seen.add(o.s.i); p.ids.add(o.id); y.seen.add(o.s.i); d.seen.add(o.s.i);
  }
  const L = [...life.values()], famSeen = new Map();
  L.forEach(x => get(famSeen, x.s.fam, () => []).push(x));
  const endem = Object.entries(R.endem).map(([code, all]) => ({ code, get name() { return land(code); }, all, got: all.filter(s => C.get(code)?.seen.has(s.i)) })).filter(e => C.has(e.code));
  return { obs, L, life, C: [...C.values()], P: [...P.values()], Y, days, famSeen, endem, lists, skipped, bad, slash: slash.length, dayFirst };
}

const nameOf = s => names[lang]?.[s.code] || s.own || s.name;

/* List dialog */
const birdName = s => SPECIES_LINKS ? `<a href="https://ebird.org/species/${encodeURIComponent(s.code)}" target="_blank" rel="noopener">${esc(nameOf(s))}</a>` : esc(nameOf(s));
const liFirst = L => `<div class="li"><span>${birdName(L.s)}<small>${esc(L.s.sci)}</small></span><span>${day(L.first.date)}<small>${esc(L.first.place)}</small></span></div>`;
const liPlain = (s, note) => `<div class="li"><span>${birdName(s)}<small>${esc(s.sci)}</small></span><span>${note || ''}</span></div>`;
function paged(box, items, size) {
  let k = 0; box.replaceChildren(); const more = document.createElement('button');
  const go = () => { more.remove(); box.insertAdjacentHTML('beforeend', items.slice(k, k += size).join('')); if (k < items.length) { more.textContent = TR`Show ${Math.min(size, items.length - k)} more of ${n(items.length - k)}`; more.style.marginTop = '14px'; box.append(more); } };
  more.onclick = go; go();
}
function show(title, groups) {
  $('dT').textContent = title; $('dB').replaceChildren();
  groups.forEach(([h, items]) => { if (!items.length) return; if (h) { const e = document.createElement('p'); e.innerHTML = h.html || `<b>${esc(h)}</b>`; e.style.marginTop = '14px'; $('dB').append(e); } const b = document.createElement('div'); $('dB').append(b); paged(b, items, 60); });
  $('dlg').showModal(); $('dlg').scrollTop = 0;
}
$('dX').onclick = () => $('dlg').close();
$('dlg').onclick = e => { if (e.target === $('dlg')) $('dlg').close(); };
// Any element with data-k opens the list registered under that key.
const acts = {}; let ak = 0;
const act = f => { acts[++ak] = f; return `data-k="${ak}"`; };
document.addEventListener('click', e => { const t = e.target.closest('[data-k]'); if (t) acts[t.dataset.k]?.(); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-k],path[data-k],circle[data-k]')) { e.preventDefault(); acts[e.target.dataset.k]?.(); } });
const bar = (label, val, a, max, k, sub) => `<button class="r" ${k}><span>${esc(label)}</span><span>${val}</span><i><s style="width:${a ? Math.max(a / max * 100, 1.5) : 0}%"></s></i>${sub ? `<em>${sub}</em>` : ''}</button>`;
const pct = (a, b) => { const p = a / b * 100; return !a ? '0%' : p < 1 ? '<1%' : a < b ? Math.min(99, Math.round(p)) + '%' : '100%'; };
const press = (seg, v) => [...$(seg).children].forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));

/* Bird outlines, each in a 100 by 100 box with feet on the bottom edge */
const shape = {
  song: 'M14 40C16 27 30 20 41 26C50 31 56 38 68 47L98 72L92 77L72 70C66 79 56 83 47 83L46 98H52V100H40V98H43L43 83C28 80 20 68 21 50L4 43Z',
  hum: 'M2 30L34 33C38 25 50 25 54 33C57 38 57 42 62 46C72 20 86 8 98 2C97 28 86 52 72 62C78 74 82 86 88 98L76 100L64 78C48 74 40 60 41 46C38 43 36 40 35 36L2 31Z',
  wade: 'M2 14L26 8C34 2 43 8 41 18C39 30 34 36 42 42C60 38 82 48 96 62L74 66C70 70 64 72 60 72L62 98H68V100H57L56 73L50 72L46 98H52V100H41L46 71C32 66 26 50 30 34C33 24 33 18 28 16Z',
  duck: 'M2 46L20 40C22 28 40 26 44 38C46 48 42 54 50 58C64 52 82 56 98 48C98 72 84 90 60 92V98H66V100H52V92C28 90 20 76 26 60C28 54 24 52 21 51L4 52Z',
  rapt: 'M20 22C22 6 48 2 54 18C72 28 82 54 78 78L84 98H70L64 86L58 88V97H64V100H36V97H44V88C28 78 24 52 30 36L22 34L18 40C15 34 16 27 20 22Z',
  ratite: 'M10 6C16 0 28 1 29 9C31 20 26 34 36 42C54 32 86 36 96 54C92 68 74 70 62 69L64 82L60 98H66V100H54L57 82L52 69L46 68L50 84L46 98H52V100H40L43 84L38 66C24 60 20 40 21 14L8 11Z',
  peng: 'M30 14L42 8C54 2 66 10 66 24C80 38 84 66 76 92L82 100H34L40 94C30 78 32 46 44 28C42 24 42 20 42 18Z'
};
function look(s) {
  const f = R.fam[s.fam], o = f.order;
  return f.sci === 'Trochilidae' ? 'hum' : /^(Struth|Rhe|Casuar)/.test(o) ? 'ratite' : /^Sphen/.test(o) ? 'peng' : /^(Anser|Podic|Gavi|Suli|Galli)/.test(o) ? 'duck' : /^(Pelec|Grui|Ciconi|Phoenicopt|Charad)/.test(o) ? 'wade' : /^(Accip|Falcon|Cathart|Strigi)/.test(o) ? 'rapt' : 'song';
}

/* Charts */
const W = el => el.clientWidth || 600;
const nice = m => { const p = 10 ** Math.floor(Math.log10(Math.max(m, 1))); return [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x * 4 >= m) || p * 10; };
function curve() {
  const el = $('curve'), w = W(el), h = 320, b = 28, tp = 30, L = D.L, t0 = num(L[0].first.date), last = [...D.lists.values()].reduce((m, x) => x.date > m ? x.date : m, ''), t1 = Math.max(num(last), t0 + 864e5), N = L.length;
  const x = t => (t - t0) / (t1 - t0) * w, y = v => h - b - v / N * (h - b - tp);
  // One step per 2px of width: lifers that are close together become one jump, so the line stays smooth on a phone.
  let p = `M0 ${y(0)}`, lastX = -9, had = 0; L.forEach((l, i) => { const X = Math.round(x(num(l.first.date)) / 2) * 2; if (X - lastX >= 2) { p += `L${X} ${y(had).toFixed(1)}`; lastX = X; } p += `L${X} ${y(i + 1).toFixed(1)}`; had = i + 1; }); p += `L${w} ${y(N)}`;
  const y0 = +L[0].first.date.slice(0, 4), y1 = +last.slice(0, 4), every = Math.ceil((y1 - y0 + 1) / Math.max(3, w / 80)); let ax = '';
  for (let k = y0 + 1; k <= y1; k += every) { const X = x(Date.UTC(k, 0, 1)); if (X < w - 30 && X > 0) ax += `<text x="${X}" y="${h - 6}">${k}</text>`; }
  // The biggest months, named after where they happened.
  const M = new Map(); L.forEach((l, i) => { const k = l.first.date.slice(0, 7), m = M.get(k) || { k, n: 0, co: {}, end: 0, X: 0 }; m.n++; m.co[l.first.co] = (m.co[l.first.co] || 0) + 1; m.end = i + 1; m.X = x(num(l.first.date)); M.set(k, m); });
  let lab = '', used = [];
  for (const m of [...M.values()].sort((a, b) => b.n - a.n)) {
    if (used.length >= (w < 560 ? 3 : 5)) break; if (m.n < Math.max(5, N * .05) || m.X < 104) continue;
    const Y = y(m.end); if (Y < 44 || used.some(u => Math.abs(u[1] - Y) < 36 && Math.abs(u[0] - m.X) < 125)) continue; used.push([m.X, Y]);
    const co = Object.entries(m.co).sort((a, b) => b[1] - a[1])[0][0], items = L.filter(l => l.first.date.startsWith(m.k)).map(liFirst), when = `${mon(+m.k.slice(5) - 1)} ${m.k.slice(0, 4)}`;
    lab += `<g class="hit" tabindex="0" role="button" ${act(() => show(TR`New in ${when}`, [['', items]]))}><circle cx="${m.X}" cy="${Y}" r="6" fill="var(--red)" stroke="var(--bg)" stroke-width="2"/><text x="${m.X - 12}" y="${Y - 6}" text-anchor="end" style="font-weight:700">${esc(land(co))} +${m.n}</text><text x="${m.X - 12}" y="${Y + 10}" text-anchor="end">${when}</text></g>`;
  }
  el.innerHTML = `<path d="${p}L${w} ${h - b}L0 ${h - b}Z" fill="var(--red)" opacity=".16"/><path d="${p}" fill="none" stroke="var(--red)" stroke-width="3" stroke-linejoin="round"/><path d="M0 ${h - b}H${w}" stroke="var(--ink)"/>${ax}<text x="${w}" y="20" text-anchor="end" style="font-weight:700">${TR`${n(N)} today`}</text>${lab}`;
}
function cols(el, data, h) { // data: {k, a, b, on}
  // On a phone each column stays 44px wide, so it can be tapped, and the chart scrolls sideways.
  const box = el.parentNode, room = box.clientWidth || 600, w = room < 560 ? Math.max(room, data.length * 44) : room, b = 26, top = Math.max(...data.map(d => d.a)), max = Math.max(...data.map(d => d.b ?? d.a), 1), s = w / data.length, bw = Math.min(s * .72, 74), y = v => (h - b - 22) * v / max, each = s < 34 ? Math.ceil(34 / s) : 1;
  // Stripes as a repeating gradient, not a <pattern>: Safari draws patterns as a blurry bitmap on sharp screens.
  el.innerHTML = `<defs><linearGradient id="h${el.id}" gradientUnits="userSpaceOnUse" x2="4.95" y2="4.95" spreadMethod="repeat"><stop offset=".36" style="stop-color:color-mix(in srgb,var(--mid) 45%,var(--tile))"/><stop offset=".36" style="stop-color:var(--tile)"/></linearGradient></defs>` + data.map((d, i) => { const X = i * s + (s - bw) / 2, A = y(d.a), B = y(d.b ?? 0); return `<g class="hit" tabindex="0" role="button" aria-label="${d.k}: ${d.a}" ${act(d.on)}><rect x="${i * s}" y="0" width="${s}" height="${h}" fill="transparent"/>${B ? `<rect x="${X}" y="${h - b - B}" width="${bw}" height="${B}" rx="8" fill="url(#h${el.id})"/>` : ''}<rect x="${X}" y="${h - b - A}" width="${bw}" height="${A}" rx="${Math.min(8, A / 2)}" fill="${d.a === top ? 'var(--red)' : 'var(--sun)'}"/>${i % each ? '' : `<text x="${X + bw / 2}" y="${h - 6}" text-anchor="middle">${s < 46 && +d.k ? '’' + String(d.k).slice(2) : d.k}</text>`}${s > 26 || B < 1 ? `<text x="${X + bw / 2}" y="${h - b - A - 6}" text-anchor="middle" style="font-weight:700">${d.a}</text>${B - A > 20 ? `<text x="${X + bw / 2}" y="${h - b - B - 6}" text-anchor="middle">${d.b}</text>` : ''}` : ''}</g>`; }).join('');
  el.style.width = w > room ? w + 'px' : ''; return () => { box.scrollLeft = data.findIndex(d => d.a === top) * 44 - room / 2 + 22; }; // start at the best year, which the heading names
}
// The world as 3-degree tiles, tilted. Towers stand where lifers happened, height in proportion.
const TW = 10, TH = 8, SK = 5, at = (r, c, z = 0) => [c * TW - r * SK + 225, r * TH - z];
const quad = (...p) => 'M' + p.map(q => q.map(v => +v.toFixed(1)).join(' ')).join('L') + 'Z';
function world() {
  const by = new Map(D.C.map(c => [c.code, c])), top = { on: '', off: '' }, side = { on: '', off: '' };
  for (const [r, c, code] of R.tiles) {
    const k = by.has(code) ? 'on' : 'off', [x, y] = at(r, c), g = .7;
    top[k] += quad([x, y], [x + TW - g, y], [x + TW - g - SK, y + TH - g], [x - SK, y + TH - g]);
    side[k] += quad([x - SK, y + TH - g], [x + TW - g - SK, y + TH - g], [x + TW - g, y], [x + TW - g, y + 6], [x + TW - g - SK, y + TH + 6], [x - SK, y + TH + 6]);
  }
  const T = new Map();
  for (const p of D.P) { if (!p.life.length || !isFinite(p.la) || !isFinite(p.ln)) continue; const r = Math.floor((78 - p.la) / 3), c = Math.floor((p.ln + 180) / 3) % 120, k = r + '.' + c, t = T.get(k) || { r, c, n: 0, p: [] }; t.n += p.life.length; t.p.push(p); T.set(k, t); }
  const S = [...T.values()].filter(t => t.r >= 0 && t.r < 46), max = Math.max(...S.map(t => t.n), 1), best = S.reduce((m, t) => !m || t.n > m.n ? t : m, null);
  const tower = t => {
    const h = 6 + 118 * t.n / max, [x, y] = at(t.r, t.c), hot = t === best, a = hot ? 'var(--red)' : 'var(--sun)', X = x + TW, B = y + TH;
    t.p.sort((a, b) => b.life.length - a.life.length); t.x = x + TW / 2 - SK / 2; t.y = y - h;
    return `<g class="hit" tabindex="0" role="button" aria-label="${esc(t.p[0].name)}: ${t.n}" ${act(() => show(t.p.length > 1 ? TR`${t.p[0].name} and nearby` : t.p[0].name, t.p.map(p => [`${p.name}: ${p.life.length}`, p.life.map(liFirst)])))}><title>${esc(t.p[0].name)}: ${t.n}</title><rect x="${x - 12}" y="${y - h - 6}" width="${TW + 20}" height="${h + 20}" fill="transparent"/><path d="${quad([x - SK, B - h], [X - SK, B - h], [X - SK, B], [x - SK, B])}" fill="${a}"/><path d="${quad([X, y - h], [X, y], [X - SK, B], [X - SK, B - h])}" fill="color-mix(in oklab,${a} 68%,#3b0a22)"/><path d="${quad([x, y - h], [X, y - h], [X - SK, B - h], [x - SK, B - h])}" fill="color-mix(in oklab,${a} 60%,white)"/></g>`;
  };
  const tw = [...S].sort((a, b) => a.r - b.r || a.c - b.c).map(tower).join(''); let call = '';
  if (best) { const nm = best.p[0].name.length > 26 ? best.p[0].name.slice(0, 25) + '…' : best.p[0].name, w = Math.max(150, nm.length * 7.6 + 28), lx = best.x + 60 + w > 1395 ? best.x - 60 - w : best.x + 60, ly = Math.max(-34, best.y - 34);
    call = `<g pointer-events="none"><path d="M${best.x} ${best.y}L${lx > best.x ? lx : lx + w} ${ly + 24}" stroke="var(--ink)" stroke-width="1.5"/><circle cx="${best.x}" cy="${best.y}" r="4" fill="var(--bg)" stroke="var(--red)" stroke-width="3"/><rect x="${lx}" y="${ly}" width="${w}" height="50" rx="12" fill="var(--bg)" stroke="var(--rim)"/><text x="${lx + 14}" y="${ly + 21}">${esc(nm)}</text><text x="${lx + 14}" y="${ly + 39}" style="font-weight:500;fill:var(--soft)">${best.p.length > 1 ? TR`${best.n} lifers in this area` : pl(best.n, 'lifer')}</text></g>`; }
  $('map').innerHTML = `<path d="${side.off + side.on}" fill="var(--edge)"/><path d="${top.off}" fill="light-dark(#fbf6f9,#4c1c34)"/><path d="${top.on}" fill="light-dark(#f4b9c6,#8f3557)"/>${tw}${call}`;
  const el = $('world'); if (best && el.scrollWidth > el.clientWidth) el.scrollLeft = (best.x - 70) / 1335 * el.scrollWidth - el.clientWidth * .35;
}

let cMode = 'life', fMode = 'done', cAll = false, fAll = false;
const openCountry = c => show(c.name, [[TR`${pl(c.life.length, 'lifer')} here`, c.life.map(liFirst)], [tr('Also seen here, first met elsewhere'), [...c.seen].filter(([i]) => D.life.get(i).first.co !== c.code).map(([i, o]) => liPlain(R.sp[i], day(o.date)))]]);
function countries() {
  press('cSeg', cMode); const v = c => cMode === 'life' ? c.life.length : c.seen.size, S = [...D.C].sort((a, b) => v(b) - v(a) || b.seen.size - a.seen.size), max = Math.max(v(S[0]), 1);
  $('cT').textContent = TR`${pl(S.length, 'country', tr('countries'))}, led by ${the(S[0].code)}`;
  $('cS').textContent = cMode === 'life' ? tr('Where each bird was new to you. Every lifer belongs to one country.') : tr('Your list for each country. A bird can be on several.');
  const top = cAll ? S : S.slice(0, 8);
  $('cL').innerHTML = top.map(c => bar(c.name, n(v(c)), v(c), max, act(() => openCountry(c)), cMode === 'life' ? TR`${n(c.seen.size)} species seen there in all` : TR`${n(c.life.length)} of them lifers`)).join('');
  $('cMore').innerHTML = S.length > 8 ? `<button ${act(() => { cAll = !cAll; countries(); })}>${cAll ? tr('Show fewer') : TR`Show all ${S.length} countries`}</button>` : '';
}
function families() {
  press('fSeg', fMode); const F = R.fam.filter(f => f.all.length).map(f => ({ f, got: D.famSeen.get(f.i) || [], all: f.all.length })), seen = F.filter(x => x.got.length);
  $('fP').textContent = pct(seen.length, F.length);
  $('fT').textContent = TR`of the world’s bird families met: ${n(seen.length)} of ${F.length}. ${pl(seen.filter(x => x.all > 1 && x.got.length >= x.all).length, 'family complete', 'families complete')}, plus ${n(seen.filter(x => x.all === 1).length)} of the ${n(F.filter(x => x.all === 1).length)} one-bird families.`;
  const S = fMode === 'miss' ? F.filter(x => !x.got.length).sort((a, b) => b.all - a.all) : fMode === 'done' ? seen.filter(x => x.all > 1).sort((a, b) => b.got.length / b.all - a.got.length / a.all || b.all - a.all) : [...seen].sort((a, b) => b.got.length - a.got.length);
  $('fL').innerHTML = (fAll ? S : S.slice(0, 9)).map(x => bar(x.f.name, pct(x.got.length, x.all), x.got.length, x.all, act(() => { const have = new Set(x.got.map(l => l.s.i)); show(`${x.f.name}: ${pct(x.got.length, x.all)}`, [[TR`On your list: ${x.got.length}`, x.got.map(liFirst)], [TR`Still to find: ${x.f.all.filter(s => !have.has(s.i)).length}`, x.f.all.filter(s => !have.has(s.i)).map(s => liPlain(s, s.end ? tr('Endemic to ') + esc(land(s.end)) : ''))]]); }), TR`${n(x.got.length)} of ${pl(x.all, 'species', 'species')}`)).join('') || `<p>${tr('None left. That’s every family on Earth.')}</p>`;
  $('fMore').innerHTML = S.length > 9 ? `<button ${act(() => { fAll = !fAll; families(); })}>${fAll ? tr('Show fewer') : TR`Show all ${S.length} families`}</button>` : '';
  const mono = F.filter(x => x.all === 1).map(x => ({ s: x.f.all[0], got: x.got.find(l => !l.s.gone) })).sort((a, b) => !!b.got - !!a.got);
  $('mT').textContent = TR`${mono.filter(x => x.got).length} of ${mono.length} one-bird families`;
  $('mono').innerHTML = mono.map(x => `<button class="${x.got ? 'on' : ''}" ${act(() => show(nameOf(x.s), [[R.fam[x.s.fam].sci + tr(', the only species in its family'), [x.got ? liFirst(x.got) : liPlain(x.s, tr('Not seen yet'))]]]))}>${esc(nameOf(x.s))}<small>${x.got ? day(x.got.first.date) : tr('Not seen yet')}</small></button>`).join('');
}
function table() {
  const q = $('fq').value.trim().toLowerCase(), c = $('fc').value, y = $('fy').value, C = c && D.C.find(x => x.code === c), so = $('fs').value;
  const S = D.L.filter(l => (!q || (nameOf(l.s) + ' ' + l.s.name + ' ' + l.s.sci + ' ' + R.fam[l.s.fam].name + ' ' + R.fam[l.s.fam].en).toLowerCase().includes(q)) && (!C || C.seen.has(l.s.i)) && (!y || l.first.date.startsWith(y)));
  const f = { az: (a, b) => nameOf(a.s).localeCompare(nameOf(b.s)), tax: (a, b) => a.s.i - b.s.i, often: (a, b) => b.ids.size - a.ids.size, heavy: (a, b) => b.s.g - a.s.g }[so]; if (f) S.sort(f); else if (so === 'new') S.reverse();
  $('tN').textContent = S.length ? pl(S.length, 'species', 'species') : tr('No birds match. Try clearing a filter.');
  let k = 0; $('tB').replaceChildren();
  const go = () => { $('tB').insertAdjacentHTML('beforeend', S.slice(k, k += 40).map(l => `<tr><td>${birdName(l.s)}<small><bdi>${esc(R.fam[l.s.fam].name)}</bdi>${l.s.g ? ', ' + grams(l.s.g) : ''}</small></td><td>${day(l.first.date)}<small class="narrow">${esc(l.first.place)}, ${esc(land(l.first.co))}</small></td><td class="wide">${esc(l.first.place)}<small>${esc(land(l.first.co))}</small></td><td>${n(l.ids.size)}</td></tr>`).join('')); $('tM').replaceChildren(); if (k < S.length) { const b = document.createElement('button'); b.textContent = TR`Show 40 more of ${n(S.length - k)}`; b.onclick = go; $('tM').append(b); } };
  go();
}
const years = () => { const ks = [...D.Y.keys()], out = []; for (let y = Math.min(...ks); y <= Math.max(...ks); y++) { const v = D.Y.get(y) || { life: [], seen: new Set() }; out.push({ k: y, a: v.life.length, b: v.seen.size, on: () => show(TR`Lifers in ${y}`, [[TR`${pl(v.seen.size, 'species', 'species')} seen, ${v.life.length} new`, v.life.map(liFirst)]]) }); } return out; };
function charts() { world(); curve(); raceChart(); cols($('yC'), years(), 320)(); cols($('mC'), MONTHS[lang].map((m, i) => { const l = D.L.filter(x => +x.first.date.slice(5, 7) === i + 1); return { k: m, a: l.length, on: () => show(TR`Lifers in ${m}, all years`, [['', l.map(liFirst)]]) }; }), 150); }

/* Bird bingo. A card number always deals the same card, so nothing has to be saved. */
const TERR = [['', 'The whole world'], ['EU', 'Europe'], ['NA', 'North America'], ['CA', 'Central America and Caribbean'], ['SA', 'South America'], ['AF', 'Africa'], ['AS', 'Asia'], ['OC', 'Australia and Pacific']];
const BIT = { EU: 1, NA: 2, CA: 4, SA: 8, AF: 16, AS: 32, OC: 64 };
let regOf;
const territory = o => { regOf ||= new Map(Object.entries(R.regions).flatMap(([k, v]) => v.split(' ').map(c => [c, k]))); return o.co === 'RU' ? (o.ln > 20 && o.ln < 60 ? 'EU' : 'AS') : o.co === 'US' && o.ln < -150 && o.la < 30 ? 'OC' : regOf.get(o.co); };
const F1 = (...f) => s => f.includes(R.fam[s.fam].sci), O1 = o => s => R.fam[s.fam].order === o, N1 = re => s => re.test(s.name);
// [square, level 1 easy to 3 hard, test for a species] or [square, level, null, test for the whole list, how to fill it]
const SQ = [
  ['Any owl', 1, O1('Strigiformes')], ['A woodpecker', 1, F1('Picidae')], ['A heron or egret', 1, F1('Ardeidae')], ['A duck, goose or swan', 1, F1('Anatidae')], ['A gull or tern', 1, F1('Laridae')], ['A hawk or eagle', 1, F1('Accipitridae')], ['A pigeon or dove', 1, F1('Columbidae')], ['A crow or jay', 1, F1('Corvidae')], ['A wren', 1, F1('Troglodytidae')], ['A kingfisher', 1, F1('Alcedinidae')], ['A swallow', 1, F1('Hirundinidae')],
  ['A hummingbird', 2, F1('Trochilidae')], ['A parrot', 2, O1('Psittaciformes')], ['A toucan', 2, F1('Ramphastidae')], ['A trogon or quetzal', 2, F1('Trogonidae')], ['A motmot', 2, F1('Momotidae')], ['A bee-eater', 2, F1('Meropidae')], ['A sunbird', 2, F1('Nectariniidae')], ['A flamingo', 2, F1('Phoenicopteridae')], ['A crane', 2, F1('Gruidae')], ['A pelican', 2, F1('Pelecanidae')], ['A spoonbill', 2, N1(/spoonbill/i)], ['Any vulture', 2, N1(/vulture|condor|griffon|lammergeier/i)], ['A nightjar', 2, F1('Caprimulgidae')], ['A cuckoo', 2, F1('Cuculidae')], ['A falcon', 2, F1('Falconidae')],
  ['A stork', 2, F1('Ciconiidae')], ['A lark', 1, F1('Alaudidae')], ['A swift', 1, F1('Apodidae')], ['A nuthatch', 2, F1('Sittidae')], ['A plover or lapwing', 1, F1('Charadriidae')], ['A sandpiper', 1, F1('Scolopacidae')], ['A cormorant', 1, F1('Phalacrocoracidae')], ['A pheasant or partridge', 2, F1('Phasianidae')], ['A puffin, murre or auk', 3, F1('Alcidae')], ['A hoopoe', 3, F1('Upupidae')], ['A roller', 3, F1('Coraciidae')], ['A shrike', 2, F1('Laniidae')], ['A wagtail or pipit', 1, F1('Motacillidae')], ['An accentor', 3, F1('Prunellidae')], ['A wallcreeper', 3, F1('Tichodromidae')], ['An Old World warbler', 3, F1('Sylviidae', 'Phylloscopidae', 'Acrocephalidae')], ['A tit or chickadee', 1, F1('Paridae')], ['A finch', 1, F1('Fringillidae')],
  ['A New World warbler', 2, F1('Parulidae')], ['An oriole or blackbird', 2, F1('Icteridae')], ['A tyrant flycatcher', 1, F1('Tyrannidae')], ['A cardinal or grosbeak', 2, F1('Cardinalidae')], ['A tanager', 2, F1('Thraupidae')], ['A New World quail', 3, F1('Odontophoridae')], ['A vireo', 2, F1('Vireonidae')], ['A mockingbird or thrasher', 2, F1('Mimidae')], ['A roadrunner', 3, N1(/roadrunner/i)], ['A tody', 3, F1('Todidae')], ['A manakin', 3, F1('Pipridae')], ['An antbird', 3, F1('Thamnophilidae')], ['A cotinga', 3, F1('Cotingidae')], ['A jacamar', 3, F1('Galbulidae')], ['A puffbird', 3, F1('Bucconidae')], ['A potoo', 3, F1('Nyctibiidae')], ['A tinamou', 3, F1('Tinamidae')], ['A macaw', 3, N1(/macaw/i)], ['A guan or curassow', 3, F1('Cracidae')],
  ['A weaver', 3, F1('Ploceidae')], ['A mousebird', 3, F1('Coliidae')], ['An African barbet', 3, F1('Lybiidae')], ['A guineafowl', 3, F1('Numididae')], ['A starling or myna', 2, F1('Sturnidae')], ['An oxpecker', 3, F1('Buphagidae')], ['A lovebird', 3, N1(/lovebird/i)], ['A waxbill', 3, F1('Estrildidae')], ['A bulbul', 2, F1('Pycnonotidae')], ['A drongo', 3, F1('Dicruridae')], ['A pitta', 3, F1('Pittidae')], ['A leafbird', 3, F1('Chloropseidae')], ['A laughingthrush', 3, F1('Leiothrichidae')], ['An Asian barbet', 3, F1('Megalaimidae')], ['A minivet or cuckooshrike', 3, F1('Campephagidae')],
  ['A honeyeater', 3, F1('Meliphagidae')], ['A fairywren', 3, F1('Maluridae')], ['A cockatoo', 3, F1('Cacatuidae')], ['A kookaburra', 3, N1(/kookaburra/i)], ['A lyrebird', 3, F1('Menuridae')], ['A bowerbird', 3, F1('Ptilonorhynchidae')], ['A megapode', 3, F1('Megapodiidae')], ['A frogmouth', 3, F1('Podargidae')], ['A kiwi', 3, F1('Apterygidae')], ['A whistler', 3, F1('Pachycephalidae')], ['A lorikeet', 3, N1(/lorikeet/i)],
  ['Golden in its name', 2, N1(/golden/i)], ['Blue in its name', 1, N1(/blue/i)], ['Red in its name', 1, N1(/\bred\b/i)], ['Royal, king or emperor', 2, N1(/royal|\bking\b|emperor|imperial/i)], ['Named after a place', 2, N1(/mexican|american|african|australian|canada|egyptian|japanese|eurasian|galapagos|cuban|inca|andean|peruvian|carolina|tennessee|himalayan|indian|javan/i)],
  ['Under 5 grams', 2, s => s.g > 0 && s.g < 5], ['Over 5 kilos', 2, s => s.g > 5000], ['A country endemic', 2, null, c => c.obs.filter(o => o.s.end === o.co).map(o => o.s), 'See a bird that lives in only one country, in that country.'], ['A one-bird family', 2, s => !s.gone && R.fam[s.fam].all.length === 1],
  ['A penguin', 3, F1('Spheniscidae')], ['A hornbill', 3, F1('Bucerotidae')], ['An albatross', 3, F1('Diomedeidae')], ['A bird-of-paradise', 3, F1('Paradisaeidae')], ['A booby or gannet', 3, F1('Sulidae')], ['A dipper', 3, F1('Cinclidae')], ['An endangered bird', 3, s => /^(EN|CR)$/.test(s.iucn)], ['A turaco', 3, F1('Musophagidae')], ['A bustard', 3, F1('Otididae')], ['An ostrich, rhea or emu', 3, F1('Struthionidae', 'Rheidae', 'Casuariidae')],
  ['A lifer in January', 2, null, c => c.life.filter(l => l.first.date.slice(5, 7) === '01').map(l => l.s), 'Find a new bird in January.'], ['25 species in a day', 1, null, c => c.day.length >= 25 ? c.day : [], 'Report 25 species on one date.'], ['50 species in a day', 3, null, c => c.day.length >= 50 ? c.day : [], 'Report 50 species on one date.'], ['10 lifers in a day', 2, null, c => c.lday.length >= 10 ? c.lday : [], 'Find 10 new birds on one date.'], ['A lifer before 7 am', 2, null, c => c.life.filter(l => l.first.t < 420).map(l => l.s), 'Get up early and find a new bird on a checklist started before 7 am.'], ['Birds in 3 countries', 2, null, c => { const m = new Map(c.obs.map(o => [o.co, o.s])); return m.size > 2 ? [...m.values()] : []; }, 'Report birds from three countries.'], ['The same bird 20 times', 1, null, c => c.often, 'Report one species on 20 checklists.']
];
let bMode = 'all', bNo = 1, bReg = '';
const EMPTY = { obs: [], L: [], life: new Map(), Y: new Map() };
// Birds that could fill a square in a territory, and how each territory's squares are ranked. Worked out once.
const pools = {};
function pool(reg) {
  return pools[reg] ||= SQ.flatMap(q => {
    if (!reg || !q[2]) return [{ q, lv: q[1], home: false }];
    const all = R.sp.filter(s => !s.gone && s.reg && q[2](s)), here = all.filter(s => s.reg & BIT[reg]).length;
    return here ? [{ q, lv: here > 14 ? 1 : here > 4 ? 2 : 3, home: here / all.length > .5 }] : [];
  });
}
function deal(no, reg) {
  let a = Math.imul(no, 2654435761) + TERR.findIndex(t => t[0] === reg) * 7919 >>> 0; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mix = x => { x = [...x]; for (let i = x.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [x[i], x[k]] = [x[k], x[i]]; } return x; };
  const all = mix(pool(reg)), out = [], take = (f, k) => { for (const x of all) if (k > 0 && !out.includes(x) && f(x)) { out.push(x); k--; } };
  if (reg) take(x => x.home, 7); // birds that belong to the territory come first
  [[1, 7], [2, 19], [3, 24]].forEach(([l, k]) => take(x => x.lv === l, Math.min(k - out.length, l === 1 ? 7 : l === 2 ? 10 : 24)));
  take(() => true, 24 - out.length);
  const c = mix(out.slice(0, 24)).map(x => x.q); c.splice(12, 0, null); return c;
}
function scope(d, year, reg) {
  const obs = d.obs.filter(o => (!year || o.date.startsWith(year)) && (!reg || territory(o) === reg)), life = d.L.filter(l => (!year || l.first.date.startsWith(year)) && (!reg || territory(l.first) === reg)), sp = [...new Set(obs.map(o => o.s))], group = (xs, k, v) => { const m = new Map(); xs.forEach(x => (m.get(k(x)) || m.set(k(x), new Set()).get(k(x))).add(v(x))); return [...m]; };
  const most = m => [...(m.sort((a, b) => b[1].size - a[1].size)[0]?.[1] || [])], first = new Map(); obs.forEach(o => { if (!first.has(o.s.i)) first.set(o.s.i, o); });
  return { obs, life, sp, first, day: most(group(obs, o => o.date, o => o.s)), lday: most(group(life, l => l.first.date, l => l.s)), often: group(obs, o => o.s, o => o.id).filter(x => x[1].size >= 20).map(x => x[0]) };
}
const LINES = [0, 1, 2, 3, 4].flatMap(i => [[0, 1, 2, 3, 4].map(k => i * 5 + k), [0, 1, 2, 3, 4].map(k => k * 5 + i)]).concat([[0, 6, 12, 18, 24], [4, 8, 12, 16, 20]]);
function score(d, no, year, reg) { const c = scope(d, year, reg), cells = deal(no, reg).map(q => q && { q, got: q[2] ? c.sp.filter(q[2]) : [...new Set(q[3](c))] }), on = cells.map(x => !x || x.got.length > 0), lines = LINES.filter(l => l.every(i => on[i])); return { c, cells, on, lines, k: on.filter(Boolean).length }; }
const lastYear = d => d.Y.size ? String(Math.max(...d.Y.keys())) : '';
function teaser() {
  const B = score(D, 1, '', ''), win = new Set(B.lines.flat());
  $('mbS').textContent = TR`Your list fills ${B.k} of 25 squares on the first card${B.lines.length ? TR`, enough for ${pl(B.lines.length, 'line')}` : ''}.`;
  $('mb').innerHTML = B.on.map((o, i) => `<i class="${win.has(i) ? 'win' : o ? 'on' : ''}"></i>`).join('');
}
function bingo() {
  const d = D || EMPTY, y = lastYear(d); if (!y) bMode = 'all';
  const yr = bMode === 'year' ? y : '', B = score(d, bNo, yr, bReg), win = new Set(B.lines.flat()), TN = TERR.find(x => x[0] === bReg)[1], In = bReg ? tr('in ') + tr(TN) : tr('anywhere');
  $('bR').innerHTML = TERR.map(([k, nm]) => { const c = d.obs.length ? new Set(d.obs.filter(o => !k || territory(o) === k).map(o => o.s)).size : null; return `<button data-r="${k}" aria-pressed="${k === bReg}">${tr(nm)}${c === null ? '' : `<small>${c ? pl(c, 'species', 'species') : tr('No birds yet')}</small>`}</button>`; }).join('');
  $('bAsk').hidden = !!D && !isSample; $('bAskT').textContent = D ? tr('You’re playing with an invented sample birder’s list.') : tr('This card is empty because no list is open yet.'); $('demo3').hidden = !!D; $('bBack').textContent = D ? tr('Back to my dashboard') : tr('Back to start'); $('bBack').href = D ? '#overview' : '#top';
  $('bSeg').hidden = !y; press('bSeg', bMode); $('bY').textContent = TR`${y} only`; if (+$('bN').value !== bNo) $('bN').value = bNo;
  $('bT').textContent = B.k === 25 ? tr('Full house!') : B.lines.length ? TR`Bingo! ${pl(B.lines.length, 'line')} complete` : B.k > 1 ? tr('No line yet') : tr('A fresh card');
  $('bS').textContent = (D ? TR`${B.k} of 25 squares filled by ${yr ? tr('birds you saw in ') + y : tr('birds you’ve seen')} ${In}. ` : '') + (!B.c.obs.length && D ? TR`Nothing on your list from here${yr ? tr(' that year') : ''}, so call it a wish list. ` : '') + tr('Tap a square to see which birds fill it.');
  const mins = new Map(); LINES.forEach(l => { const m = l.filter(i => !B.on[i]); if (m.length === 1) mins.set(m[0], (mins.get(m[0]) || 0) + 1); });
  const open = i => { const x = B.cells[i], q = x.q, ok = x.got.length > 0, ids = new Set(x.got.map(s => s.i));
    const li = s => { const o = B.c.first.get(s.i); return liFirst({ s, first: o }); };
    show(tr(q[0]), ok ? [[TR`Filled by ${pl(x.got.length, 'species', 'species')}`, x.got.map(li)]] : q[2] ? [[TR`Any of these would fill it${bReg ? ' ' + In : ''}`, R.sp.filter(s => !s.gone && !ids.has(s.i) && (!bReg || s.reg & BIT[bReg]) && q[2](s)).sort((a, b) => d.life.has(b.i) - d.life.has(a.i)).map(s => liPlain(s, d.life.has(s.i) ? tr('On your life list') : s.end ? tr('Endemic to ') + esc(land(s.end)) : ''))]] : [['', [`<p style="padding:12px 0">${esc(tr(q[4]))}</p>`]]]); };
  $('bNeed').innerHTML = mins.size ? `<h3>${tr('One square from a line')}</h3>${[...mins].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([i, k]) => `<button class="need" ${act(() => open(i))}><span>${esc(tr(B.cells[i].q[0]))}</span><span>${k > 1 ? TR`Finishes ${k} lines` : tr('See the birds')}</span></button>`).join('')}` : '';
  $('bDef').textContent = bReg === 'NA' ? tr('North America here means Canada, the United States, Mexico and Greenland. Hawaii plays with the Pacific.') : bReg === 'CA' ? tr('Guatemala to Panama, plus the Caribbean islands. Mexico plays with North America.') : bReg === 'EU' ? tr('Russia is split at 60° east. Turkey and the Caucasus play with Asia.') : bReg === 'AS' ? tr('Includes the Middle East, Turkey, the Caucasus and all of Indonesia.') : bReg === 'OC' ? tr('Australia, New Zealand, New Guinea’s eastern half and the Pacific islands, Hawaii included.') : '';
  $('bG').innerHTML = B.cells.map((x, i) => !x ? `<button class="${win.has(i) ? 'win' : 'on'}" ${act(() => show(tr('Free square'), [['', [`<p style="padding:12px 0">${tr('This one’s yours for being a birder.')}</p>`]]]))}><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${shape.song}"/></svg>${tr('Free')}</button>`
    : `<button class="${win.has(i) ? 'win' : x.got.length ? 'on' : ''}" aria-label="${esc(tr(x.q[0]))}: ${x.got.length ? tr('filled') : tr('open')}" ${act(() => open(i))}>${esc(tr(x.q[0]))}</button>`).join('');
}

function facts(d) {
  const P = [...d.P].sort((a, b) => b.life.length - a.life.length), w = d.L.filter(l => l.s.g).sort((a, b) => b.s.g - a.s.g), best = [...d.Y].sort((a, b) => b[1].life.length - a[1].life.length)[0], mono = d.L.filter(l => R.fam[l.s.fam].all.length === 1 && !l.s.gone);
  return { P, w, best, mono, end: d.endem.reduce((m, e) => m + e.got.length, 0) };
}
function draw() {
  Object.keys(acts).forEach(k => delete acts[k]);
  const F = facts(D), topC = [...D.C].sort((a, b) => b.life.length - a.life.length)[0], dates = [...D.lists.values()].map(x => x.date).sort(), hrs = Math.round([...D.lists.values()].reduce((m, x) => m + x.min, 0) / 60);
  $('sampleNote').hidden = !isSample; $('priv').hidden = isSample;
  $('title').textContent = TR`${n(D.L.length)} species, and ${the(topC.code)} gave you ${n(topC.life.length)} of them`;
  $('sub').textContent = TR`${day(dates[0])} to ${day(dates.at(-1))}. Towers rise where your lifers happened. Tap anything to see the birds behind it.`;
  const go = id => () => $(id).scrollIntoView();
  $('kp').innerHTML = [[D.L.length, tr('lifers'), go('species')], [D.C.length, tr('countries'), go(tr('countries'))], [pct(new Set(D.L.filter(l => !l.s.gone).map(l => l.s.fam)).size, R.fam.filter(f => f.all.length).length), tr('families met'), go('families')], [F.end, tr('endemics'), go(tr('endemics'))], [D.lists.size, tr('checklists'), go('places')], [hrs, tr('hours birding'), go('years')]].map(([v, l, f]) => `<button ${act(f)}><span>${l}</span><b>${n(v)}</b></button>`).join('');
  $('yT').textContent = TR`${F.best[0]} was your best year, with ${pl(F.best[1].life.length, 'new bird')}`;
  countries();
  const p = F.P[0], pm = p.life.length;
  $('pT').textContent = TR`${p.name} is your luckiest spot`;
  $('pS').textContent = TR`${pl(p.life.length, 'lifer')} in ${pl(p.ids.size, 'checklist')}. That’s ${Math.round(p.life.length / D.L.length * 100)}% of your life list from one place.`;
  const openP = p => () => show(p.name, [[TR`${pl(p.life.length, 'lifer')} here`, p.life.map(liFirst)]]);
  $('pL').innerHTML = F.P.slice(0, 7).map(p => bar(p.name, n(p.life.length), p.life.length, pm, act(openP(p)), TR`${esc(land(p.co))}, ${pl(p.ids.size, 'checklist')}, ${pl(p.seen.size, 'species', 'species')} in all`)).join('');
  const E = [...D.endem].filter((e, i, a) => e.got.length || a.length < 9).sort((a, b) => b.got.length / b.all.length - a.got.length / a.all.length || a.all.length - b.all.length);
  $('eT').textContent = F.end ? TR`${pl(F.end, 'bird')} you can only see in one country` : tr('Your first country endemic is still out there');
  $('eL').innerHTML = E.map(e => bar(e.name, pct(e.got.length, e.all.length), e.got.length, e.all.length, act(() => { const h = new Set(e.got.map(s => s.i)); show(TR`Endemic to ${e.name}`, [[TR`Found: ${e.got.length}`, e.got.map(s => liFirst(D.life.get(s.i)))], [TR`Still to find: ${e.all.length - e.got.length}`, e.all.filter(s => !h.has(s.i)).map(s => liPlain(s, esc(R.fam[s.fam].name)))]]); }), TR`${e.got.length} of ${pl(e.all.length, 'endemic')}`)).join('') || `<p>${tr('None of the countries on your list has a bird of its own.')}</p>`;
  const w = F.w;
  $('sizes').hidden = w.length < 2;
  if (w.length > 1) {
    const B = w[0], S = w.at(-1), H = Math.min(250, innerWidth * .5), h = H * Math.cbrt(S.s.g / B.s.g), k = Math.round(B.s.g / S.s.g);
    $('sT').textContent = TR`Your biggest bird weighs as much as ${n(k)} of your smallest`;
    const pic = (l, z, c) => `<svg class="${c}" viewBox="0 0 100 100" width="${z.toFixed(1)}" height="${z.toFixed(1)}" role="img" aria-label="${esc(nameOf(l.s))}"><path d="${shape[look(l.s)]}"/></svg>`;
    $('scale').innerHTML = pic(B, H, '') + pic(S, h, 'tiny');
    $('cap').innerHTML = [B, S].map(l => `<div><b>${birdName(l.s)}</b>${TR`${grams(l.s.g)}, first seen ${day(l.first.date)}`}</div>`).join('');
    const li = l => `<div class="li"><span>${birdName(l.s)}</span><span>${grams(l.s.g)}</span></div>`;
    $('big').innerHTML = w.slice(0, 5).map(li).join(''); $('small').innerHTML = w.slice(-5).reverse().map(li).join('');
  }
  families(); teaser(); race();
  const once = D.L.filter(l => l.ids.size === 1), most = [...D.L].sort((a, b) => b.ids.size - a.ids.size)[0], lost = D.L.filter(l => l.ids.size >= 3).sort((a, b) => a.last.date < b.last.date ? -1 : 1).slice(0, 40), thr = D.L.filter(l => /^(VU|EN|CR)$/.test(l.s.iucn)), T = { VU: tr('Vulnerable'), EN: tr('Endangered'), CR: tr('Critically endangered') }, bd = [...D.days].sort((a, b) => b[1].seen.size - a[1].seen.size)[0], bl = [...D.days].sort((a, b) => b[1].life - a[1].life)[0];
  const odd = [[pl(once.length, 'one-timer'), tr('Birds you’ve reported on a single checklist and never since.'), () => show(tr('Seen only once'), [['', [...once].reverse().map(liFirst)]])],
    [nameOf(most.s), TR`Your most faithful bird, on ${pl(most.ids.size, 'checklist')}.`, () => show(nameOf(most.s), [['', [liFirst(most)]]])],
    [pl(thr.length, 'threatened species', 'threatened species'), tr('Birds on your list classed as vulnerable, endangered or critically endangered.'), () => show(tr('Threatened birds on your list'), ['CR', 'EN', 'VU'].map(t => [{ html: `<span class="iucn ${t}" lang="en">${t}</span><b>${esc(T[t])}</b>` }, thr.filter(l => l.s.iucn === t).map(liFirst)]))],
    [day(bd[0]), TR`Your biggest day: ${pl(bd[1].seen.size, 'species', 'species')} in ${the(bd[1].o.co)}.`, () => show(TR`Your biggest day: ${day(bd[0])}`, [['', [...bd[1].seen].map(i => liPlain(R.sp[i], D.life.get(i).first.date === bd[0] ? tr('Lifer') : ''))]])],
    [day(bl[0]), TR`The day with the most lifers: ${bl[1].life}, in ${the(bl[1].o.co)}.`, () => show(TR`Lifers on ${day(bl[0])}`, [['', D.L.filter(l => l.first.date === bl[0]).map(liFirst)]])]];
  if (lost.length) odd.push([nameOf(lost[0].s), TR`A bird you used to see and haven’t since ${day(lost[0].last.date)}.`, () => show(tr('Birds you’ve lost touch with'), [[tr('Seen three times or more, longest absence first'), lost.map(l => liPlain(l.s, tr('Last seen ') + day(l.last.date)))]])]);
  $('odd').innerHTML = odd.map(([b, t, f]) => `<button ${act(f)}><b>${esc(b)}</b>${esc(t)}</button>`).join('');
  $('fq').value = ''; $('fs').value = 'new';
  $('fc').innerHTML = `<option value="">${tr('All countries')}</option>` + [...D.C].sort((a, b) => a.name.localeCompare(b.name)).map(c => `<option value="${esc(c.code)}">${esc(c.name)}</option>`).join('');
  $('fy').innerHTML = `<option value="">${tr('Any lifer year')}</option>` + [...D.Y.keys()].sort((a, b) => b - a).map(y => `<option>${y}</option>`).join('');
  table();
  $('how').textContent = TR`A lifer is the first time a species appears in your file, by date and time. Subspecies count toward their species. Escaped and domestic birds count too, so your total can be higher than eBird’s. Hybrids and entries such as “gull sp.” are left out${D.skipped.size ? TR` (${pl(D.skipped.size, 'entry', 'entries')} here)` : ''}. Endemics are worked out from range maps and can differ from local lists, especially for recently split species.${D.bad ? TR` We skipped ${pl(D.bad, 'row')} with no readable date.` : ''}${D.slash ? TR` The dates in this file look edited by a spreadsheet app, and we read them as ${D.dayFirst ? tr('day/month/year') : tr('month/day/year')}. The original .zip is safer.` : ''}`;
  charts();
}

/* Share images, drawn here on a canvas. They hold totals and countries only, never a place name or a date. */
const SITE = 'spoonbill.liaguttman.com';
const BIRD = [ // the spoonbill from the landing page: path, colour, stroke width (0 is a fill)
  ['M352 376L346 470L354 566', '#8f1635', 11], ['M410 372L432 458L412 562', '#8f1635', 11], ['M492 304L586 352C566 372 528 378 488 366Z', '#ef9a52', 0],
  ['M234 316C236 254 300 226 376 238C448 250 506 292 556 344C506 366 470 384 414 392C330 402 244 384 234 316Z', '#f58ea3', 0], ['M246 344C290 384 400 390 520 352C470 384 420 394 392 394C320 398 262 384 246 344Z', '#dd6480', 0],
  ['M276 338C196 304 206 244 238 206C262 176 250 134 206 130', '#fff6f3', 42], ['M290 352C216 330 192 276 214 232', '#f3c9cd', 12], ['M302 262C380 240 474 284 572 352C486 372 402 372 344 350C304 334 286 298 302 262Z', '#f26d8a', 0],
  ['M308 276C356 262 420 292 470 332C414 340 338 330 308 276Z', '#cf1743', 0], ['M352 338C420 356 500 356 560 350M384 352C440 364 490 362 530 356', '#c94767', 4],
  ['M204 112C160 134 124 182 98 218C66 222 40 250 48 278C58 304 98 296 110 266C116 250 112 242 118 234C146 202 172 170 212 152Z', '#8d937c', 0], ['M190 130C156 156 128 194 106 228C84 234 64 252 66 270', '#c4c9ae', 6],
  ['M178 128C180 104 206 94 228 104C250 114 250 146 228 154C206 160 182 152 178 128Z', '#cdd19c', 0], ['M232 106C250 116 250 146 230 154', '#3b0a22', 7], ['M200 124a8 8 0 1 0 16 0a8 8 0 1 0 -16 0', '#cf1743', 0], ['M204.5 124a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0', '#2a0616', 0]
];
const SERIF = 'Gloock, Rubik, Georgia, serif', SANS = 'Figtree, "Noto Sans Hebrew", sans-serif';
// Titles on share images: Gloock, or bold Rubik in Hebrew, as on the page.
const head = px => lang === 'he' ? `700 ${px}px Rubik, "Noto Sans Hebrew", sans-serif` : `${px}px ${SERIF}`;
async function sheet(bg) {
  await Promise.all([document.fonts.load('80px Gloock'), document.fonts.load('700 40px Figtree'), document.fonts.load('500 40px Figtree')]).catch(() => {});
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 }), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1350);
  const rtl = lang === 'he'; if (rtl) await Promise.all(['700 80px Rubik', '700 40px "Noto Sans Hebrew"', '500 40px "Noto Sans Hebrew"'].map(f => document.fonts.load(f, 'א'))).catch(() => {});
  const write = (s, x, y, font, color, width, align) => { g.fillStyle = color; g.direction = rtl ? 'rtl' : 'ltr'; if (rtl) x = 1080 - x; g.textAlign = (align === 'right') === rtl ? 'left' : 'right'; if (align === 'center') g.textAlign = 'center'; let z = +font.match(/(\d+)px/)[1]; do { g.font = font.replace(/\d+px/, z + 'px'); z -= 2; } while (width && z > 18 && g.measureText(s).width > width); g.fillText(s, x, y); };
  return { c, g, write, rtl };
}
async function yearCard(y) { // y is a year, or '' for the whole life list
  const { c, g, write, rtl } = await sheet('#f9b7c3'), s = scope(D, y, ''), serif = SERIF, sans = SANS, ink = '#3b0a22', red = '#cf1743';
  const co = new Set(s.obs.map(o => o.co)), fams = new Set(s.sp.filter(x => !x.gone).map(x => x.fam)), all = R.fam.filter(f => f.all.length).length, end = new Set(s.obs.filter(o => o.s.end === o.co).map(o => o.s.i)).size, best = Object.entries(s.life.reduce((m, l) => (m[l.first.co] = (m[l.first.co] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1])[0];
  g.save(); if (rtl) { g.translate(1080, 0); g.scale(-1, 1); } g.fillStyle = '#ffd59a'; g.beginPath(); g.arc(760, 905, 290, 0, 7); g.fill();
  g.fillStyle = '#eb96a8'; g.fill(new Path2D('M0 1150C240 1105 420 1130 620 1112S960 1080 1080 1124V1350H0Z')); g.fillStyle = '#c9506f'; g.fill(new Path2D('M0 1200C260 1172 520 1196 760 1184S1010 1172 1080 1186V1350H0Z'));
  g.save(); g.translate(372, 530); g.scale(1.18, 1.18); g.lineCap = g.lineJoin = 'round'; for (const [d, col, w] of BIRD) { const p = new Path2D(d); if (w) { g.strokeStyle = col; g.lineWidth = w; g.stroke(p); } else { g.fillStyle = col; g.fill(p); } } g.restore(); g.restore();
  write(y ? TR`My ${y} in birds` : tr('My life list'), 70, 150, head(88), ink, 940);
  const big = y && s.life.length ? s.life.length : s.sp.length;
  write(n(big), 62, 400, `250px ${serif}`, red, 620); write(y && s.life.length ? tr(big === 1 ? 'new lifer' : 'new lifers') : tr('species'), 70, 466, `700 46px ${sans}`, ink, 620);
  [[n(y && s.life.length ? s.sp.length : D.lists.size), tr(y && s.life.length ? 'species seen' : 'checklists')], [n(co.size), tr(co.size === 1 ? 'country' : 'countries')], [pct(fams.size, all), tr('of all bird families')], ...(end ? [[n(end), tr(end === 1 ? 'country endemic' : 'country endemics')]] : [])].forEach(([v, l], i) => { write(v, 70, 590 + i * 122, `700 62px ${sans}`, ink, 300); write(l, 70, 628 + i * 122, `500 32px ${sans}`, ink, 290); });
  if (best && co.size > 1) write(TR`Most lifers: ${land(best[0])}, ${best[1]}`, 1010, 300, `700 34px ${sans}`, ink, 420, 'right');
  write(SITE, 70, 1296, `700 36px ${sans}`, '#fff', 600); if (y) write(TR`Life list: ${n(D.L.length)}`, 1010, 1296, `700 36px ${sans}`, '#fff', 340, 'right');
  return c;
}
async function bingoCard() {
  const y = bMode === 'year' ? lastYear(D) : '', B = score(D, bNo, y, bReg), win = new Set(B.lines.flat()), { c, g, write, rtl } = await sheet('#3b0a22'), sans = SANS, T0 = tr(TERR.find(x => x[0] === bReg)[1]);
  write(B.k === 25 ? tr('Full house!') : B.lines.length ? TR`Bingo! ${pl(B.lines.length, 'line')}` : tr('My bird bingo'), 60, 130, head(84), '#ffe6ec', 960);
  write(TR`${T0}${y ? ' ' + y : ''}, card ${bNo}: ${B.k} of 25 squares`, 60, 190, `500 36px ${sans}`, '#f9b7c3', 960);
  B.cells.forEach((x, i) => {
    const X = 60 + (rtl ? 4 - i % 5 : i % 5) * 194, Y = 232 + Math.floor(i / 5) * 194; g.fillStyle = win.has(i) ? '#ffb45e' : B.on[i] ? '#f9b7c3' : '#5a2039'; g.beginPath(); g.roundRect(X, Y, 184, 184, 24); g.fill();
    if (!x) { g.save(); g.translate(X + 47, Y + 40); g.scale(.9, .9); g.fillStyle = '#3b0a22'; g.fill(new Path2D(shape.song)); g.restore(); return; }
    const words = tr(x.q[0]).split(' '), rows = []; let z = 27; g.font = `700 ${z}px ${sans}`; while (z > 18 && words.some(w => g.measureText(w).width > 166)) g.font = `700 ${--z}px ${sans}`;
    let r = ''; for (const w of words) { if (r && g.measureText(r + ' ' + w).width > 166) { rows.push(r); r = w; } else r = r ? r + ' ' + w : w; } rows.push(r);
    g.fillStyle = B.on[i] ? '#3b0a22' : '#e8c1cd'; g.textAlign = 'center'; rows.forEach((q, k) => g.fillText(q, X + 92, Y + 101 + (k - (rows.length - 1) / 2) * (z + 4)));
  });
  write(tr('Can you beat it? Play the same card:'), 60, 1262, `500 32px ${sans}`, '#f9b7c3', 960); write(SITE, 60, 1312, `700 40px ${sans}`, '#fff', 960);
  return c;
}
/* Race: this year's species list, day by day, against the best other year. */
const doy = d => Math.round((num(d) - Date.UTC(+d.slice(0, 4), 0, 1)) / 864e5);
function pace() {
  const y = lastYear(D), end = [...D.lists.values()].reduce((m, x) => x.date > m ? x.date : m, ''), best = [...D.Y].filter(([k]) => String(k) !== y).sort((a, b) => b[1].seen.size - a[1].seen.size)[0], line = k => { const seen = new Set(), out = []; for (const o of D.obs) if (o.date.startsWith(k) && !seen.has(o.s.i)) { seen.add(o.s.i); out.push(doy(o.date)); } return out; };
  const now = line(y), old = best ? line(String(best[0])) : []; return { y, end, best: best?.[0], now, old, then: old.filter(x => x <= doy(end)).length };
}
function race() {
  const p = pace(), gap = p.now.length - p.then, when = `${+p.end.slice(8)} ${mon(+p.end.slice(5, 7) - 1)}`;
  $('rT').textContent = !p.best ? TR`${p.now.length} species so far in ${p.y}` : gap > 0 ? TR`You’re ${gap} species ahead of your best year` : gap < 0 ? TR`You’re ${-gap} species behind your best year` : tr('You’re level with your best year');
  $('rS').textContent = p.best ? TR`${p.y}: ${p.now.length} species by ${when}. In ${p.best} you had ${p.then} by then, and finished with ${p.old.length}.` : tr('Next year you’ll have a pace to beat.');
  // The nearest things to beat, smallest gap first within each kind.
  const goals = [], N = D.L.length, step = N < 200 ? 25 : N < 500 ? 50 : 100, next = (Math.floor(N / step) + 1) * step; goals.push([next - N, TR`to reach ${n(next)} species on your life list`]);
  if (p.best && p.old.length >= p.now.length) goals.push([p.old.length + 1 - p.now.length, TR`more this year to beat ${p.best}, your best`]);
  const C = [...D.C].sort((a, b) => b.seen.size - a.seen.size); let g = null; C.forEach((c, i) => { if (i && (!g || C[i - 1].seen.size + 1 - c.seen.size < g[0])) g = [C[i - 1].seen.size + 1 - c.seen.size, c, C[i - 1]]; });
  if (g) goals.push([g[0], TR`more in ${the(g[1].code)} and it passes ${the(g[2].code)}`]);
  const F = R.fam.filter(f => f.all.length > 1 && D.famSeen.has(f.i)).map(f => { const have = new Set(D.famSeen.get(f.i).map(l => l.s.i)); return [f, f.all.filter(s => !have.has(s.i))]; }).filter(x => x[1].length).sort((a, b) => a[1].length - b[1].length || b[0].all.length - a[0].all.length)[0];
  if (F) goals.push([F[1].length, TR`to complete the family: ${F[0].name}`, () => show(F[0].name, [[TR`Still to find: ${F[1].length}`, F[1].map(s => liPlain(s, s.end ? tr('Endemic to ') + esc(land(s.end)) : ''))]])]);
  const E = D.endem.filter(e => e.got.length < e.all.length && e.got.length).map(e => { const goal = Math.floor(e.got.length * 4 / e.all.length + 1) / 4; return [Math.ceil(goal * e.all.length) - e.got.length, e, goal]; }).sort((a, b) => a[0] - b[0])[0];
  if (E) { const h = new Set(E[1].got.map(s => s.i)); goals.push([E[0], TR`to see ${E[2] * 100}% of the endemics of ${the(E[1].code)}`, () => show(TR`Endemic to ${E[1].name}`, [[TR`Still to find: ${E[1].all.length - E[1].got.length}`, E[1].all.filter(s => !h.has(s.i)).map(s => liPlain(s, esc(R.fam[s.fam].name)))]])]); }
  $('rG').innerHTML = goals.map(([k, x, f]) => `<button class="goal" ${f ? act(f) : 'disabled'}><b>${n(k)}</b><span>${esc(x)}</span></button>`).join('');
  $('vA').textContent = n(N);
}
function raceChart() {
  const el = $('rC'), p = pace(), w = W(el), h = 230, b = 26, top = Math.max(p.now.length, p.old.length, 1), x = d => d / 366 * w, y = v => h - b - v / top * (h - b - 26), last = doy(p.end);
  const path = (a, end) => { let s = `M0 ${y(0)}`; a.forEach((d, i) => s += `L${x(d).toFixed(1)} ${y(i).toFixed(1)}L${x(d).toFixed(1)} ${y(i + 1).toFixed(1)}`); return s + `L${x(end).toFixed(1)} ${y(a.length)}`; };
  const flip = p.now.length > p.old.length;
  el.innerHTML = `<path d="M0 ${h - b}H${w}" stroke="var(--ink)"/>${[0, 3, 6, 9].map(i => `<text x="${x(i * 30.5) + 2}" y="${h - 6}">${mon(i)}</text>`).join('')}${p.best ? `<path d="${path(p.old, 366)}" fill="none" stroke="var(--sun)" stroke-width="3"/><text x="${w}" y="${y(p.old.length) - 8}" text-anchor="end" style="font-weight:700">${p.best}: ${p.old.length}</text>` : ''}<path d="${path(p.now, last)}" fill="none" stroke="var(--red)" stroke-width="4"/><circle cx="${x(last)}" cy="${y(p.now.length)}" r="6" fill="var(--red)" stroke="var(--bg)" stroke-width="2"/><text x="${x(last)}" y="${y(p.now.length) + (flip || p.old.length - p.now.length > top * .2 ? -12 : 24)}" text-anchor="end" style="font-weight:700">${p.y}: ${p.now.length}</text>`;
}

/* Challenges. The whole list travels in the link after the #, a part of an address that browsers never send to a server. */
const TAXA = 2026; // species are numbered by their place in ref.json, so both sides need the same edition
let rival = null;
function stats(d, y, name) { const s = scope(d, y, ''); return { name, y, ids: new Set(d.L.map(l => l.s.i)), yl: s.life.length, ys: s.sp.length, co: d.C.length, end: d.endem.reduce((m, e) => m + e.got.length, 0) }; }
const pipe = (u8, s) => new Blob([u8]).stream().pipeThrough(s);
async function encode(me) {
  const out = [...new TextEncoder().encode(JSON.stringify([TAXA, me.name, +me.y, me.yl, me.ys, me.co, me.end])), 0]; let p = -1;
  for (const i of [...me.ids].sort((a, b) => a - b)) { let g = i - p - 1; p = i; while (g > 127) { out.push(g & 127 | 128); g >>= 7; } out.push(g); }
  const z = new Uint8Array(await new Response(pipe(new Uint8Array(out), new CompressionStream('deflate-raw'))).arrayBuffer()); let s = ''; z.forEach(b => s += String.fromCharCode(b));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function decode(text) {
  await ref; const code = /(?:vs=)?([\w-]{16,16000})\s*$/.exec(text.trim())?.[1]; if (!code) throw 0;
  const z = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), rd = pipe(z, new DecompressionStream('deflate-raw')).getReader(), u = [];
  for (;;) { const { done, value } = await rd.read(); if (done) break; if (u.length + value.length > 60000) throw 0; u.push(...value); }
  const k = u.indexOf(0), h = JSON.parse(new TextDecoder().decode(new Uint8Array(u.slice(0, k)))); if (h[0] !== TAXA) throw 1;
  if (typeof h[1] !== 'string' || !h.slice(2).every(x => Number.isInteger(x) && x >= 0 && x < 20000) || h.length !== 7) throw 0;
  const ids = new Set(); let p = -1, g = 0, sh = 0; for (const b of u.slice(k + 1)) { g |= (b & 127) << sh; if (b > 127) { sh += 7; if (sh > 14) throw 0; continue; } p += g + 1; if (p >= R.sp.length) throw 0; ids.add(p); g = sh = 0; }
  return { name: h[1].slice(0, 20).trim() || tr('Your friend'), y: String(h[2]), yl: h[3], ys: h[4], co: h[5], end: h[6], ids };
}
async function accept(text) {
  $('xE').hidden = true;
  try { rival = await decode(text); $('xP').value = ''; return true; } catch (e) { $('xE').textContent = e === 1 ? tr('That challenge uses a different edition of the bird list. Ask your friend for a new link.') : tr('That link or code didn’t work. Copy all of it and try again.'); $('xE').hidden = false; return false; }
}
const famCount = ids => new Set([...ids].filter(i => !R.sp[i].gone).map(i => R.sp[i].fam)).size;
const solo = ids => [...ids].filter(i => !R.sp[i].gone && R.fam[R.sp[i].fam].all.length === 1).length;
function rounds(a, b) {
  const F = R.fam.filter(f => f.all.length).length;
  const L = [[tr('Life list'), a.ids.size, b.ids.size], [TR`Lifers in ${b.y}`, a.yl, b.yl], [TR`Species seen in ${b.y}`, a.ys, b.ys], [tr('Countries'), a.co, b.co], [tr('Bird families'), famCount(a.ids), famCount(b.ids), x => pct(x, F)], [tr('Endemics'), a.end, b.end], [tr('One-bird families'), solo(a.ids), solo(b.ids)]];
  return { L, me: L.filter(r => r[1] > r[2]).length, you: L.filter(r => r[2] > r[1]).length };
}
const verdict = (x, name) => x.me > x.you ? TR`You win ${x.me} to ${x.you}` : x.me < x.you ? TR`${name} wins ${x.you} to ${x.me}` : TR`A draw, ${x.me}–${x.you}`;
function duel() {
  $('xAsk').hidden = !!D && !isSample; $('demo4').hidden = !!D; $('xAskT').hidden = !D; $('xMake').hidden = !D; $('xSam').hidden = !D || !isSample; $('xBack').textContent = tr(D ? 'Back to my dashboard' : 'Back to start'); $('xBack').href = D ? '#overview' : '#top';
  $('xT').textContent = rival ? (D ? TR`You against ${rival.name}` : TR`${rival.name} challenges you`) : tr('Challenge a friend');
  $('xS').textContent = rival && !D ? TR`${rival.name} has ${n(rival.ids.size)} species from ${pl(rival.co, 'country', 'countries')}. Open your eBird file to see who wins. It stays in your browser.` : rival ? tr('Seven rounds, straight from both lists.') : tr('Compare life lists in seven rounds and find out which birds only one of you has.');
  $('xCopy').textContent = tr(window.claude ? 'Copy my challenge code' : 'Copy my challenge link');
  const box = $('xD'); box.hidden = !rival || !D; if (box.hidden) return;
  const me = stats(D, rival.y, tr('You')), x = rounds(me, rival), only = (a, b) => [...a].filter(i => !b.has(i)), theirs = only(rival.ids, me.ids).map(i => R.sp[i]), mine = only(me.ids, rival.ids).map(i => D.life.get(i));
  box.innerHTML = `<h2>${esc(verdict(x, rival.name))}</h2>${theirs.length || mine.length ? '' : `<p style="margin:12px auto 0;text-align:center">${tr('Both lists have exactly the same species.')}</p>`}<div class="who"><span>${tr('You')}</span><span>${esc(rival.name)}</span></div>${x.L.map(([l, a, b, f]) => `<div class="rd"><b class="${a > b ? 'w' : ''}">${f ? f(a) : n(a)}</b><span>${esc(l)}</span><b class="${b > a ? 'w' : ''}">${f ? f(b) : n(b)}</b><i><s style="width:${a + b ? a / (a + b) * 100 : 50}%"></s></i></div>`).join('')}<div class="row"><button class="main" ${act(() => share('duel'))}>${tr('Share the result')}</button><button ${act(() => show(TR`Birds ${rival.name} has and you don’t`, [[pl(theirs.length, 'species', 'species'), theirs.map(s => liPlain(s, s.end ? tr('Endemic to ') + esc(land(s.end)) : esc(R.fam[s.fam].name)))]]))}>${TR`${n(theirs.length)} only they have`}</button><button ${act(() => show(TR`Birds you have and ${rival.name} doesn’t`, [[pl(mine.length, 'species', 'species'), mine.map(liFirst)]]))}>${TR`${n(mine.length)} only you have`}</button></div>`;
}
async function duelCard() {
  const { g, c, write } = await sheet('#3b0a22'), me = stats(D, rival.y, $('xN').value.trim().slice(0, 20) || tr('You')), x = rounds(me, rival);
  write(x.me === x.you ? TR`A draw, ${x.me}–${x.you}` : TR`${x.me > x.you ? me.name : rival.name}: ${Math.max(x.me, x.you)}–${Math.min(x.me, x.you)}`, 540, 150, head(96), '#ffe6ec', 960, 'center');
  write(me.name, 70, 262, `700 44px ${SANS}`, '#ffb45e', 440); write(rival.name, 1010, 262, `700 44px ${SANS}`, '#f9b7c3', 440, 'right');
  x.L.forEach(([l, a, b, f], i) => { const y = 350 + i * 122; write(f ? f(a) : n(a), 70, y, `700 54px ${SANS}`, a > b ? '#ffb45e' : '#b98a9a', 240); write(l, 540, y - 6, `500 34px ${SANS}`, '#ffe6ec', 480, 'center'); write(f ? f(b) : n(b), 1010, y, `700 54px ${SANS}`, b > a ? '#f9b7c3' : '#b98a9a', 240, 'right'); const w = a + b ? 940 * a / (a + b) : 470, rt = lang === 'he'; g.fillStyle = '#e8839c'; g.fillRect(70, y + 22, 940, 12); g.fillStyle = '#ffb45e'; g.fillRect(rt ? 1010 - w : 70, y + 22, w, 12); });
  write(tr('Think you can win? Challenge me:'), 540, 1240, `500 34px ${SANS}`, '#f9b7c3', 940, 'center'); write(SITE, 540, 1300, `700 44px ${SANS}`, '#fff', 940, 'center');
  return c;
}
async function copyMine() {
  const name = $('xN').value.trim(), m = $('xM'), say = (x, link) => { m.hidden = false; m.textContent = x; if (link) { const i = document.createElement('input'); i.readOnly = true; i.value = link; i.setAttribute('aria-label', tr('Your challenge link')); i.style.marginTop = '8px'; m.append(i); i.select(); } };
  if (!name) { say(tr('Add a name first, so your friend knows who it’s from.')); return $('xN').focus(); }
  const code = await encode(stats(D, lastYear(D), name)), link = window.claude ? code : `${location.origin}${location.pathname}#vs=${code}`;
  if (!window.claude && navigator.share && matchMedia('(pointer:coarse)').matches) return navigator.share({ text: TR`${name} challenges you to a bird list duel:`, url: link }).catch(() => {});
  try { await navigator.clipboard.writeText(link); say(tr('Copied. Paste it in a message to your friend.')); } catch { say(tr('Copy this and send it to your friend:'), link); }
}
$('xCopy').onclick = copyMine;
$('xGo').onclick = async () => { if (await accept($('xP').value)) { duel(); scrollTo({ top: 0 }); } };
$('xSam').onclick = () => { rival = { name: 'Sam', y: lastYear(D), yl: 51, ys: 118, co: 8, end: 61, ids: new Set([...D.L.filter((l, i) => i % 3).map(l => l.s.i), ...R.sp.filter(s => !s.gone && s.i % 41 === 0).map(s => s.i)]) }; duel(); scrollTo({ top: 0 }); };

let saver = null; window.claude?.use?.('downloads').then(x => saver = x, () => {});
async function share(kind, y) {
  let blob, file, url; const name = kind === 'bingo' ? 'my-bird-bingo.png' : kind === 'duel' ? 'bird-duel.png' : y ? `my-${y}-in-birds.png` : 'my-life-list.png';
  const make = async () => { const c = await (kind === 'bingo' ? bingoCard() : kind === 'duel' ? duelCard() : yearCard(y)); blob = await new Promise(r => c.toBlob(r, 'image/png')); file = new File([blob], name, { type: 'image/png' }); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); };
  await make();
  const ly = lastYear(D), text = kind === 'duel' ? TR`We compared our bird lists. Challenge me:` : kind === 'bingo' ? TR`I’m playing bird bingo with my eBird list. Can you beat my card?` : TR`My birds, according to my eBird list. See yours:`;
  $('dT').textContent = tr('Your image is ready'); const box = $('dB'); box.replaceChildren();
  box.innerHTML = `${kind === 'year' ? `<div class="seg" style="width:fit-content;margin-bottom:14px"><button data-y="${ly}" aria-pressed="${y === ly}">${ly}</button><button data-y="" aria-pressed="${!y}">${tr('Whole life list')}</button></div>` : ''}<img alt="${esc(tr('Your share image'))}" class="shi"><p class="note" style="margin:10px auto 0;text-align:center">${tr('It shows totals and countries, never your birding spots. On a phone you can also press and hold the image to save it.')}</p><div class="row shr"></div>`;
  // The name on the image, so whoever gets it knows who sent it. Typing redraws the image in place.
  let dirty = null; const fresh = async () => { clearTimeout(dirty); dirty = null; await make(); box.querySelector('img').src = url; };
  if (kind === 'duel') {
    const l = document.createElement('label'), i = document.createElement('input'); l.style.cssText = 'display:grid;gap:6px;margin-bottom:14px'; l.textContent = tr('Your name on the image'); i.type = 'text'; i.maxLength = 20; i.autocomplete = 'nickname'; i.value = $('xN').value;
    i.oninput = () => { $('xN').value = i.value; clearTimeout(dirty); dirty = setTimeout(fresh, 250); }; l.append(i); box.prepend(l);
  }
  box.querySelector('img').src = url; box.querySelectorAll('[data-y]').forEach(b => b.onclick = () => share('year', b.dataset.y));
  const row = box.querySelector('.shr'), add = (label, main, f) => { const b = document.createElement('button'); b.textContent = label; if (main) b.className = 'main'; b.onclick = f; row.append(b); return b; };
  const can = !window.claude && navigator.canShare?.({ files: [file] });
  if (can) add(tr('Share'), true, async () => { if (dirty) await fresh(); return navigator.share({ files: [file], text: `${text} https://${SITE}` }).catch(() => {}); });
  if (!window.claude || saver) { const b = add(tr('Save image'), !can, async () => { if (dirty) await fresh(); if (saver) { try { await saver.save({ filename: name, data: blob }); } catch { b.textContent = tr('Not saved. Press and hold the image instead.'); } } else Object.assign(document.createElement('a'), { href: url, download: name }).click(); }); }
  if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0;
}
$('shY').onclick = () => share('year', lastYear(D)); $('shB').onclick = () => share('bingo');

/* Language. With a list open the page switches in place, so the file isn't lost; otherwise the link goes to the other address. */
const REV = Object.fromEntries(Object.values(PACK).flatMap(p => Object.entries(p.ui).reverse().map(([k, v]) => [v, k])));
const flat = s => s.replace(/\s+/g, ' ').trim();
function swap(x, get, set) { const now = get(); if (!now?.trim()) return; const key = x._k?.[0] === now ? x._k[1] : REV[flat(now)] || flat(now), to = lang === 'en' ? key : PACK[lang].ui[key]; if (!to || !(key in PACK.es.ui)) return; const v = now.match(/^\s*/)[0] + to + now.match(/\s*$/)[0]; set(v); x._k = [v, key]; }
async function setLang(l) {
  await loadNames(l);
  lang = l; document.documentElement.lang = l; document.documentElement.dir = l === 'he' ? 'rtl' : 'ltr';
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), xs = []; while (w.nextNode()) if (!/^(STYLE|SCRIPT)$/.test(w.currentNode.parentNode.nodeName)) xs.push(w.currentNode);
  xs.forEach(x => swap(x, () => x.nodeValue, v => x.nodeValue = v));
  document.querySelectorAll('[aria-label],[placeholder]').forEach(e => ['aria-label', 'placeholder'].forEach(a => e.hasAttribute(a) && swap(e.getAttributeNode(a), () => e.getAttribute(a), v => e.setAttribute(a, v))));
  if (D) { drawn = null; const y = scrollY; if (!view()) { const keep = ['fq', 'fc', 'fy', 'fs'].map(i => [i, $(i).value]); drawn = D; draw(); keep.forEach(([i, v]) => $(i).value = v); table(); } scrollTo(0, y); } if (view() === 'bingo') bingo(); if (view() === 'challenge') duel();
  // Point links to the guide pages at the new language too, since the address stays the same.
  document.querySelectorAll('a[href]:not(.lang)').forEach(a => { if (!a.href.startsWith(BASE)) return; const row = PAGES.find(r => r.includes(a.href.slice(BASE.length).split('#')[0])), to = row?.[['en', 'es', 'he'].indexOf(l)]; if (to) a.href = BASE + to; });
  landing(); mails();
}
document.querySelectorAll('.lang').forEach(a => a.addEventListener('click', e => { if (D || window.claude) { e.preventDefault(); setLang(a.dataset.l); } }));

// The idea email starts in the visitor's language and carries nothing from their list.
const mails = () => document.querySelectorAll('.mail').forEach(a => a.href = `mailto:lia@hummingbirds.world?subject=${encodeURIComponent(tr('An idea for Spoonbill'))}&body=${encodeURIComponent(tr('I’d like Spoonbill to show or do this:') + '\n\n\n' + tr('It would help me because:') + '\n\n')}`);
mails();

/* Views: the landing page, the dashboard and the bingo page (#bingo). They share one document so the open file never has to be stored. */
let drawn = null;
let shown = 'landing';
const VIEWS = { bingo: 'bpage', challenge: 'cpage' };
const view = () => location.hash.slice(1) in VIEWS ? location.hash.slice(1) : '';
async function route() {
  let h = location.hash.slice(1);
  if (h.startsWith('vs=')) { const code = h; history.replaceState(null, '', location.pathname + location.search + '#challenge'); h = 'challenge'; await accept(code); }
  const v = h in VIEWS ? h : '';
  $('bpage').hidden = v !== 'bingo'; $('cpage').hidden = v !== 'challenge'; $('landing').hidden = !!v || !!D; $('dash').hidden = !!v || !D;
  const now = v ? VIEWS[v] : D ? 'dash' : 'landing'; if (now !== shown) { if (shown) { $(now).tabIndex = -1; $(now).focus({ preventScroll: true }); } shown = now; } // so Tab goes on from the top of what just opened
  if (v) { scrollTo({ top: 0, behavior: 'instant' }); return void ref.then(() => v === 'bingo' ? bingo() : duel(), () => { $(v === 'bingo' ? 'bS' : 'xS').textContent = tr('The bird reference list didn’t load. Check your connection and reload the page.'); }); }
  if (h === 'get' && D) { leave(); }
  if (D && drawn !== D) { drawn = D; draw(); }
  if (h === 'top' || h === 'overview' || !h) scrollTo({ top: 0, behavior: 'instant' }); else $(h)?.scrollIntoView({ behavior: 'instant' });
}
addEventListener('hashchange', route);
const goto = h => { if (location.hash.slice(1) === h) route(); else location.hash = h; };
document.addEventListener('click', e => { // the same link twice doesn't fire hashchange
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  if (a.hash === location.hash) { e.preventDefault(); route(); }
});
if (/^https:\/\//.test(COFFEE_URL)) document.querySelectorAll('.coffee').forEach(a => { a.href = COFFEE_URL; a.target = '_blank'; a.rel = 'noopener'; });
else document.querySelectorAll('.coffee,.tip').forEach(a => a.hidden = true);

/* Moving between the landing page and the dashboard */
const say = (t, bad) => { $('msg').hidden = !t; $('msg').textContent = t || ''; if (bad) { leave(); shown = 'landing'; $('bpage').hidden = $('cpage').hidden = true; if (location.hash) history.replaceState(null, '', location.pathname + location.search); $('drop').scrollIntoView({ block: 'center' }); } };
function leave() { D = drawn = null; cache.clear(); $('dash').hidden = true; $('landing').hidden = false; $('file').value = ''; ['title', 'kp', 'curve', 'yC', 'mC', 'map', 'cL', 'pL', 'eL', 'fL', 'mono', 'odd', 'mb', 'kp', 'scale', 'tB', 'big', 'small', 'cap', 'dB'].forEach(i => $(i).replaceChildren()); Object.keys(acts).forEach(k => delete acts[k]); }
async function open(getText, sample) {
  say(tr('Reading your birds…'));
  try {
    await ref.catch(() => { throw Error(tr('The bird reference list didn’t load. Check your connection and reload the page.')); });
    const t = await getText(); await new Promise(r => setTimeout(r, 30));
    D = analyse(t); isSample = sample; cMode = 'life'; fMode = 'done'; bMode = 'all'; cAll = fAll = false;
    say(''); if (view() !== 'bingo') bReg = ''; if (view()) route(); else goto('overview');
  } catch (e) { say(e?.message || tr('We couldn’t read that file. Try the original .zip from eBird’s email.'), true); }
}
const sampleText = () => fetch(BASE + 'sample.csv').then(r => { if (!r.ok) throw Error(tr('The sample list didn’t load. Reload the page to try again.')); return r.text(); }).then(t => { checkSample(t); return t; });
// In the local preview only: if the sample list or the counting changed, say so, with the numbers build.py's SAMPLE needs.
const checkSample = t => { if (location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return; ref.then(() => setTimeout(() => { const x = JSON.stringify(sampleNums(analyse(t))); if (x !== JSON.stringify(SAMPLE)) console.warn('Spoonbill: the home page examples are out of date. Put this in SAMPLE in build.py:', x); else console.info('Spoonbill: the home page examples match the sample list.'); }, 1500)); };
['pick', 'pick2', 'pick3', 'pick4', 'pick5'].forEach(i => $(i).onclick = () => $('file').click());
$('file').onchange = e => { const f = e.target.files[0]; if (f) open(() => readFile(f), false); };
['demo', 'demo2', 'demo3', 'demo4'].forEach(i => $(i).onclick = () => open(sampleText, true));
['home', 'clear'].forEach(i => $(i).onclick = () => { leave(); say(''); goto('top'); });
$('xHome').onclick = $('bHome').onclick = () => goto(D ? 'overview' : 'top');
$('bR').onclick = e => { const b = e.target.closest('[data-r]'); if (b) { const x = $('bR').scrollLeft; bReg = b.dataset.r; bingo(); $('bR').scrollLeft = x; } };
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); });
addEventListener('dragleave', () => $('drop').classList.remove('over'));
addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) open(() => readFile(f), false); });
$('cSeg').onclick = e => { const v = e.target.dataset.v; if (v) { cMode = v; countries(); } };
$('fSeg').onclick = e => { const v = e.target.dataset.v; if (v) { fMode = v; fAll = false; families(); } };
$('bSeg').onclick = e => { const v = e.target.dataset.v; if (v) { bMode = v; bingo(); } };
$('bNew').onclick = () => { bNo = 1 + Math.floor(Math.random() * 999); bingo(); };
$('bN').oninput = () => { const v = +$('bN').value; if (Number.isInteger(v) && v > 0 && v < 10000 && v !== bNo) { bNo = v; bingo(); } };
$('bN').onchange = () => { bNo = Math.min(9999, Math.max(1, Math.round(+$('bN').value) || 1)); bingo(); };
['fq', 'fc', 'fy', 'fs'].forEach(i => $(i).oninput = table);
let lw = innerWidth; addEventListener('resize', () => { if (D && !$('dash').hidden && innerWidth !== lw) { lw = innerWidth; charts(); } });

// The landing page's example numbers come from the sample list.
// The numbers in the home page's examples. build.py fills SAMPLE in, so the page doesn't download the sample list to show them.
const SAMPLE = {"top": 62, "end": 73, "fam": 129, "fams": 249, "g": 2.2, "mono": 4, "bingo": 21};
const sampleNums = d => { const f = facts(d); return { top: f.P[0].life.length, end: f.end, fam: d.famSeen.size, fams: R.fam.filter(x => x.all.length).length, g: f.w.at(-1).s.g, mono: f.mono.length, bingo: score(d, 1, '', '').k }; };
function landing() { const s = SAMPLE; if (!s) return; $('q1').textContent = n(s.top); $('q2').textContent = n(s.end); $('q3').textContent = pct(s.fam, s.fams); $('q4').textContent = grams(s.g); $('q5').textContent = n(s.mono); $('q6').textContent = TR`${s.bingo} of ${25}`; }
landing();
if (view() || location.hash.startsWith('#vs=')) route();
}
