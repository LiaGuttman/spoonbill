# Spoonbill

A free website that turns a birder's personal eBird file into statistics. English, Latin American Spanish and Hebrew (right to left). No server, no account, no framework.

Address: https://spoonbill.liaguttman.com (GitHub Pages, served from `docs/` on `main`)

## Layout

- `src/index.html`: the tool's page in English. The Spanish and Hebrew pages are made from it.
- `src/app.js`: all the logic: file reading, charts, bingo, challenges, share images.
- `src/es.js`, `src/he.js`: translations, keyed by the exact English text.
- `data/ref.json`: species, families, weights, endemics, territories, map tiles. `data/sample.csv`: an invented birder.
- `build.py`: makes everything in `docs/`, and holds the text of the guide pages in all three languages.
- `SAMPLE` in `build.py`: the six numbers in the home page's examples, so visitors don't download `sample.csv` to see them. If the sample, `ref.json` or the counting changes, the build or the preview's console says so and gives the new numbers.
- `tools/screenshots.mjs`: retakes the guide pages' screenshots of the sample dashboard (`assets/shots/`) and the printable bingo card (`data/bingo-card.json`). Run it with the preview open, then build, whenever the dashboard or the bingo squares change.
- The About page has a dashed box per language for Lia's own story. Never fill it in for her; the build reminds you while it's empty.
- `tools/indexnow.py`: tells search engines which pages changed. It sends nothing without `--send`; ask Lia before running it with `--send`.
- `docs/`: the finished site. **Never edit it by hand; the build replaces it.**

## Commands

- `pip install pycountry` once, then `python3 build.py`
- `npm install` once, then `npm run check`: finds untranslated text
- Preview: `python3 -m http.server -d docs 8000`

## Rules

1. **Privacy is the promise.** A bird file is read in the browser and never sent, stored or logged. Don't add anything that sends data out. The Content-Security-Policy in `build.py` enforces this; don't loosen it.
2. Never commit a real eBird file. `.gitignore` covers the usual names.
3. Any new or changed English text needs Spanish and Hebrew in the same change. In `app.js`, wrap text in `tr('...')` or TR`...`. Then run the check and the build.
4. Text from the user's file or a challenge link must go through `esc()` before it becomes HTML.
5. Check changes at phone width and in Hebrew.
6. Don't reorder species in `data/ref.json`. Challenge links number species by their position. If the list changes, raise `TAXA` in `app.js`.
7. Don't use eBird or Cornell logos or imply they endorse the site.
8. Hebrew wording, from Lia: always "ציפורים", never "עופות" or "עוף" (and mind the feminine agreement). The plural of lifer is "לייפרז", never "לייפרים". Life list is "רשימת הלייפרז". A checklist is "תצפית", as on eBird's Hebrew site (published lists of endemics stay "רשימות"). "ציפורים" and "מינים" are interchangeable. "טרם נצפה", not "עוד לא נצפה".
9. Hebrew bird names come from eBird first, then Hebrew Wikipedia, and otherwise stay in English. Never invent one. Species are in `data/names-he.json` (refresh with `python3 tools/names_he.py`), families in `he.js` `fam`. Bird names in bingo squares follow the same rule. Lia's exception: a hummingbird is always "יונק דבש" (plural "יונקי דבש"), never "קוליברי".
10. eBird's download page: the menu item is "Download My Data", "Descargar mis datos" or "הורדת הנתונים שלי". The button is "Request My Observations" in English and Hebrew, and "Solicitar mis observaciones" in Spanish.

## First launch

1. Create a **public** GitHub repository named `spoonbill` and push this folder.
2. Settings > Pages: deploy from branch `main`, folder `/docs`. Custom domain: `spoonbill.liaguttman.com` (already in `docs/CNAME`).
3. Lia adds a DNS record where liaguttman.com is managed: type CNAME, name `spoonbill`, value `<github-username>.github.io`.
4. When GitHub offers it, turn on Enforce HTTPS.
5. Check the live site in all three languages: sample list, a real file, share image, challenge link.

## Waiting on Lia

- **Hebrew corrections:** done up to T090 of `Spoonbill Hebrew strings.xlsx`, and bird names now come from eBird. More corrections may come in that file.
- **Buy Me a Coffee:** on hold until BirdLife answers about its range data. `COFFEE_URL` in `app.js` stays empty, which hides the buttons.
- **Phase two:** `SPECIES_LINKS = true` in `app.js` links species to eBird.

## Done

- Contact email lia@hummingbirds.world works.
- Visitor counts: the Cloudflare Web Analytics snippet is the `CF` line of `build.py`. It only counts visits. `app.js` removes a challenge link's `#vs=` from the address before the beacon runs, so keep it that way.

## Credits

eBird/Clements taxonomy 2026; AVONET (CC BY 4.0) with BirdLife range maps; AviList (CC BY 4.0); Natural Earth. Fonts under the SIL Open Font License: Gloock, Figtree, Rubik, Noto Sans Hebrew.
