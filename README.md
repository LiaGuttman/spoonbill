# Spoonbill

**https://spoonbill.liaguttman.com**

Spoonbill is a free website that turns your personal eBird data into statistics: lifers by year, country and place, country endemics, bird families in percent, families with a single species, your biggest and smallest birds, and a bird bingo card. You can also challenge a friend by link. It works in English, Spanish and Hebrew, and there's no account.

Spoonbill is independent and not affiliated with eBird or the Cornell Lab of Ornithology.

## Privacy

Your bird file is read inside your browser. It is never sent, stored or logged. Close the page and it's gone.

The site's Content-Security-Policy backs this up: the page's scripts can only connect to the site itself and to Cloudflare Web Analytics, which counts visits, and forms can't be submitted anywhere. A challenge link carries what you chose to share (a name, totals and a species list) in the part of the address after `#`, which browsers don't send to servers. The page removes it from the address before the visit counter runs.

## How it's built

There's no server and no framework: one HTML page, one JavaScript file and a Python build script that writes the static site into `docs/`, which GitHub Pages serves.

```bash
pip install pycountry   # once
python3 build.py        # writes docs/
npm install             # once
npm run check           # finds text without a translation
python3 -m http.server -d docs 8000
```

Then open http://localhost:8000.

- `src/index.html`: the tool's page in English. The Spanish and Hebrew pages are made from it.
- `src/app.js`: all the logic: reading the file, charts, bingo, challenges and share images.
- `src/es.js`, `src/he.js`: translations, keyed by the English text.
- `data/ref.json`: species, families, weights, endemics and map data. `data/sample.csv` is an invented birder.
- `build.py`: builds everything in `docs/`, including the guide pages in all three languages. Don't edit `docs/` by hand.
- `tools/names_he.py` refreshes the Hebrew bird names. `tools/indexnow.py` tells search engines which pages changed.

## Credits

- Taxonomy: eBird/Clements 2026
- Weights: AVONET (CC BY 4.0), with BirdLife range maps
- Conservation status: AviList (CC BY 4.0)
- Hebrew bird names: eBird, then Hebrew Wikipedia
- Map: Natural Earth
- Fonts, under the SIL Open Font License: Gloock, Figtree, Rubik, Noto Sans Hebrew

Made by Lia. Contact: lia@hummingbirds.world
