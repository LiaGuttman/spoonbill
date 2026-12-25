// Lists text that has no Spanish or Hebrew, and translations that lost a {0}. Run: npm install, then npm run check
global.window = {}; require('../src/es.js'); require('../src/he.js');
const fs = require('fs'), K = new Set(require('./keys.js')), names = ['Spoonbill', '.', '.zip', 'English', 'Español', 'עברית', 'lia@hummingbirds.world'];
const html = fs.readFileSync(__dirname + '/../src/index.html', 'utf8'), body = html.slice(html.indexOf('<body')).replace(/<(style|script)[\s\S]*?<\/\1>/g, '');
const flat = s => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
body.split(/<[^>]+>/).map(flat).filter(Boolean).forEach(s => K.add(s));
for (const m of body.matchAll(/(?:aria-label|placeholder)="([^"]+)"/g)) K.add(m[1]);
let bad = 0; const slots = s => (s.match(/\{\d\}/g) || []).sort().join();
for (const [l, p] of [['es', window.ES], ['he', window.HE]]) {
  for (const k of K) if (k && !names.includes(k) && !(k in p.ui)) { console.log(l, 'missing:', k); bad++; }
  for (const [k, v] of Object.entries(p.ui)) if (slots(k) !== slots(v)) { console.log(l, 'lost a slot:', k); bad++; }
}
console.log(bad ? bad + ' to fix' : 'All text is translated.'); process.exit(bad ? 1 : 0);
