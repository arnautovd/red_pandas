# Red Panda Lovers

A responsive single-page fan site for red panda lovers, built with Bootstrap 5, vanilla JavaScript and real photos from Wikimedia Commons. No build step, no backend, no CDN at runtime.

## Run it
Open `index.html` directly in a browser, or serve the folder:

```sh
python3 -m http.server 8000   # then visit http://localhost:8000
```

## Features
- Hero carousel, animated stat counters, tooltips and popovers
- Photo gallery with tag filters, favourite hearts (saved in `localStorage`) and a lightbox with prev/next and arrow-key navigation
- Random-fact toast, facts accordion, 6-question quiz with score and verdict
- Bamboo calculator (20–30 % of body weight per day: a fun estimate)
- Fan-club form with validation (nothing is sent anywhere)
- Dark mode (remembered; follows the system by default), back-to-top button
- Strict Content-Security-Policy: no inline scripts, styles or event attributes

## Layout
- `index.html`, `assets/css/styles.css`, `assets/js/panda-core.js` (pure logic, UMD), `assets/js/app.js` (DOM wiring, split into small null-safe feature initialisers)
- `assets/vendor/`: Bootstrap 5.3.9 and Bootstrap Icons 1.13.2; `assets/img/`: photos
- `scripts/fetch_assets.sh`: re-downloads the vendored libraries and photos (needs network; skips existing files)

## Tests
```sh
python3 -m unittest discover -s tests -p 'test_*.py' && node --test tests/core.test.js tests/app.test.js
```

## Photo credits
All photos are from Wikimedia Commons (resized). Page URL pattern: `https://commons.wikimedia.org/wiki/File:<file name>`.

| # | File | Author | Licence |
|---|------|--------|---------|
| 01 | Red_Panda,_Gentle_Tree-Dweller_of_the_Himalayas.jpg | Sunuwargr | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 02 | Two_Red_Panda_Cubs_in_the_Tree_01.jpg | Ganga Raj Sunuwar (derivative: UnpetitproleX) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 03 | Ailurus_fulgens_-_Karlsruhe_Zoo_01.jpg | H. Zell | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| 04 | Ailurus_fulgens_-_Karlsruhe_Zoo_02.jpg | H. Zell | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| 05 | Ailurus_fulgens_Cerza.JPG | Gzzz | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| 06 | Ailurus_fulgens_In_the_Beauval_Zoo.jpg | Rorolinus | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 07 | Ailurus_fulgens,_Krefeld_(DE)_--_2023_--_0306.jpg | Anil Öztas | [Free Art License 1.3](https://artlibre.org/licence/lal/en/) |
| 08 | MC_KleinerPanda.jpg | Christian Mehlführer | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/) |
| 09 | Panda_roux_DSCF1202.jpg | Musicaline | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 10 | Panda_roux_DSCF1293.jpg | Musicaline | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
