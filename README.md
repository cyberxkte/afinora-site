# afinora.app

The public site for [Afinora](https://afinora.app), a practice app for string
players. Served by GitHub Pages from this branch.

Two of these pages are not marketing. `privacy.html` and `support.html` are the
URLs registered with Google Play and the App Store, so **their filenames must not
change** and they must never 404 — a dead privacy policy is grounds for removal
from both stores.

## How it is built

One template per page, one JSON per language, and a Node script that writes a
real HTML file for every combination. You edit two kinds of file and never touch
the generated HTML.

```
src/locales/*.json     the words — nine files, en.json is the reference
src/templates/*.mjs    the page layouts
src/tuners.mjs         the instrument pages: their addresses and their tunings
src/layout.mjs         head, header and footer, shared by every page
assets/css/site.css    all styling
assets/js/afinora.js   the animated app mockups, one shared clock
build.mjs              writes the pages
```

```sh
node build.mjs                      # all nine languages
AFINORA_LANGS=en,es node build.mjs  # just these two, while drafting
```

No dependencies, no bundler, no framework. `node build.mjs` is the whole
toolchain.

Pushing a change to `src/` or `build.mjs` triggers `.github/workflows/build.yml`,
which rebuilds and commits the pages for you.

### Output

| Language | URLs |
|---|---|
| English | `/`, `/privacy.html`, `/support.html`, `/terms.html`, `/guitar-tuner.html`, … |
| The other eight | `/es/`, `/es/privacy.html`, `/es/afinador-de-guitarra.html`, … and so on for it, fr, pt, de, ja, zh, ru |

English lives at the root because that is where the stores already point.

### Instrument pages

Each of the app's ten instruments has a tuner page in every language: the notes
and frequencies of the standard tuning, the tunings the app ships for that
instrument, how to tune with it, and what is particular to that instrument. One
template (`src/templates/tuner.mjs`) draws all ninety, and the ten drawings on
the landing page link to them.

- **Addresses** are in `src/tuners.mjs`, in the reader's own words where the
  script is Latin (`/es/afinador-de-cuatro-venezolano.html`,
  `/de/stimmgeraet-gitarre.html`) and in English for Japanese, Chinese and
  Russian. **Once published, do not rename one**: search engines would have to
  find the page again from nothing.
- **Tunings** are in `src/tuners.mjs` too, copied from
  `src/features/tunings/presets/guitarTuningPresets.ts` in the app repo, with
  the names the app shows. If a tuning changes there, change it here.
- **Words** are under `"tuners"` in each locale: `shared` for what every
  instrument page says, then one block per instrument. `tuners.<id>.label` is
  also the link text in the footer and the page's `<h1>`.

To add an instrument, add it to `TUNERS` with an address for all nine languages,
write its block in all nine locales, and give the tuner mockup its strings in
`assets/js/afinora.js`. The build fails if an address or a word is missing.

`build.mjs` also writes `sitemap.xml` and `robots.txt`, and refuses to build if a
translation is missing a key that English has — a blank space in Japanese is not
something anyone would notice until a user did.

It writes two more files:

- `404.html`, one for the whole site, because the root is the only place GitHub
  Pages looks for it. It ships in English with the other eight translations
  inside, and swaps to the language of the address that was not found.
- `lastmod.json`, the date each page last really changed. The sitemap takes its
  `<lastmod>` from here, so a date moves only when that page's content does.
  It is generated, but it has to be committed: it is how one build knows what
  the build before it saw.

## Adding a language

Copy `src/locales/en.json`, translate the values, add the code to `ALL_LANGS` and
`LANG_NAMES` in `build.mjs`. Nothing else.

## Where the design comes from

Every colour, font and measurement is the app's own — surfaces from
`tunerSettings.ts`, state colours from `semanticColors.ts`, fonts from
`typography.ts`. The phone mockups are drawn live in the DOM from the real
thresholds: the tuner's zones are `tunerDisplaySmoothing.ts`'s 4.5 and 19 cents,
the metronome's dial geometry is `TempoDial.tsx`'s, the note colours are
`laneInkColors`. If any of those change in the app, change them here too.

`privacy.html` is a legal document. Its English text is `docs/privacy-policy.md`
from the app repo, section for section; the translations carry a notice saying
the English version governs. Re-sync it whenever the app's data handling changes.
