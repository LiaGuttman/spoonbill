# Refreshes data/names-he.json, the Hebrew species names. Run after eBird's yearly update, then read the diff before publishing.
# eBird's name comes first. If it has none, Hebrew Wikipedia's article title is used. Otherwise the site shows English.
import csv, io, json, re, urllib.parse, urllib.request
def get(url):
    ask = urllib.request.Request(url, headers={'User-Agent': 'SpoonbillNames/1.0 (https://spoonbill.liaguttman.com)'})
    return urllib.request.urlopen(ask, timeout=90).read().decode('utf-8')
hebrew = lambda s: re.search('[א-ת]', s)
rows = list(csv.DictReader(io.StringIO(get('https://api.ebird.org/v2/ref/taxonomy/ebird?fmt=csv&cat=species&locale=iw'))))
# eBird repeats the English name when it has no Hebrew one, so keep only names with Hebrew letters.
names = {r['SPECIES_CODE']: r['COMMON_NAME'].strip() for r in rows if hebrew(r['COMMON_NAME'])}
ebird, codes = len(names), {r['SPECIES_CODE'] for r in rows}
# Wikidata links eBird's species codes to Wikipedia articles.
q = 'SELECT ?code ?name WHERE { ?i wdt:P3444 ?code . ?a schema:about ?i; schema:isPartOf <https://he.wikipedia.org/>; schema:name ?name }'
wiki = {}
for b in json.loads(get('https://query.wikidata.org/sparql?format=json&query=' + urllib.parse.quote(q)))['results']['bindings']:
    code, name = b['code']['value'], re.sub(r'\s*\([^)]*\)$', '', b['name']['value']).replace("'", '׳').strip()
    # Lia's words: a hummingbird is "יונק דבש", and a bird is never "עוף".
    name = re.sub('^קוליברי', 'יונק דבש', name)
    if code in codes and code not in names and hebrew(name) and not re.search('[A-Za-z]|עוף|עופות', name): wiki[code] = name
# Two species must not share a name: the second one stays in English.
taken = set(names.values())
for code in sorted(wiki):
    if wiki[code] in taken: print('same name twice, left in English:', code, wiki[code]); continue
    taken.add(wiki[code]); names[code] = wiki[code]
json.dump(names, open('data/names-he.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(ebird, 'from eBird,', len(names) - ebird, 'from Wikipedia')
