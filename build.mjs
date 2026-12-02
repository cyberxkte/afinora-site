/*
 * Builds the site.
 *
 *   node build.mjs
 *
 * Reads one template per page and one JSON per language, and writes a real HTML
 * file for every combination. English lands at the root, because that is where
 * both stores already point their privacy and support URLs; the other eight
 * languages get a directory each.
 *
 * Static output is the point. GitHub Pages serves files and runs nothing, and
 * a page that assembled itself in the browser would leave Google one indexable
 * URL for nine languages.
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SITE, pageUrl } from './src/layout.mjs';
import landing from './src/templates/landing.mjs';
import support from './src/templates/support.mjs';
import privacy from './src/templates/privacy.mjs';
import terms from './src/templates/terms.mjs';
import notFound from './src/templates/notfound.mjs';
import tuner from './src/templates/tuner.mjs';
import { TUNERS, tunerForPage } from './src/tuners.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = ROOT;

/** Order matters: it is the order of the language menu. English first. */
const ALL_LANGS = ['en', 'es', 'it', 'fr', 'pt', 'de', 'ja', 'zh', 'ru'];

/**
 * AFINORA_LANGS=en,es narrows a build while a translation is still being
 * written. The published build always runs the full set.
 */
const LANGS = process.env.AFINORA_LANGS
  ? process.env.AFINORA_LANGS.split(',').map((l) => l.trim()).filter(Boolean)
  : ALL_LANGS;

const LANG_NAMES = {
  en: 'English',
  es: 'Español',
  it: 'Italiano',
  fr: 'Français',
  pt: 'Português',
  de: 'Deutsch',
  ja: '日本語',
  zh: '中文',
  ru: 'Русский',
};

/** Every page of a language: the four fixed ones, then one per instrument. */
const TEMPLATES = {
  index: landing,
  support,
  privacy,
  terms,
  ...Object.fromEntries(TUNERS.map((instrument) => [instrument.page, (ctx) => tuner(ctx, instrument)])),
};

/**
 * Look a key up by dotted path.
 *
 * A missing key is a build failure rather than an empty space on the page: a
 * silent blank in Japanese is exactly the kind of thing nobody notices until a
 * user does.
 */
function lookup(strings, key, lang) {
  const value = key.split('.').reduce((acc, part) => (acc == null ? acc : acc[part]), strings);
  if (value === undefined) {
    throw new Error(`Missing key "${key}" in ${lang}.json`);
  }
  return value;
}

/** The subset of strings the mockups need at runtime, handed to the page. */
function runtimeStrings(strings) {
  /*
    The tuner mockup names the instrument it is tuning. Guitar and violin have
    had their own entries in "ui" since the landing page used them; the ones
    the instrument pages added take theirs from instruments.list, so that an
    instrument has one name on the site and not two that can drift.
  */
  const [, sevenString, bass, ukulele, cuatro, , viola, cello, mandolin, banjo] = strings.instruments.list;
  return {
    ...(strings.ui || {}),
    instSevenString: sevenString,
    instBass: bass,
    instUkulele: ukulele,
    instCuatro: cuatro,
    instViola: viola,
    instCello: cello,
    instMandolin: mandolin,
    instBanjo: banjo,
  };
}

async function loadLocale(lang) {
  const file = join(ROOT, 'src', 'locales', `${lang}.json`);
  return JSON.parse(await readFile(file, 'utf8'));
}

/** Everything under src/locales/en.json is required of every other language. */
function checkComplete(reference, candidate, lang, path = '') {
  for (const [key, value] of Object.entries(reference)) {
    const here = path ? `${path}.${key}` : key;
    if (!(key in candidate)) {
      throw new Error(`${lang}.json is missing "${here}"`);
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      checkComplete(value, candidate[key], lang, here);
    }
    if (Array.isArray(value) && value.length !== candidate[key].length) {
      throw new Error(`${lang}.json: "${here}" has ${candidate[key].length} items, English has ${value.length}`);
    }
  }
}

/**
 * Where each page's last real change is remembered between builds.
 *
 * The sitemap used to stamp every URL with the day of the build, so all 36
 * pages claimed to have changed whenever one comma did. Google stops trusting
 * <lastmod> from a site that does that, and then it is worth nothing on the
 * day a page really is new.
 *
 * So the date moves only when the page does. Each page's HTML is hashed, and
 * the hash sits here next to the date it was first seen. Same hash, same date.
 * The file is committed with the pages, which is what lets the workflow's
 * runner, starting from a fresh checkout, agree with the build before it.
 */
const LASTMOD_FILE = 'lastmod.json';

async function loadLastmod() {
  try {
    return JSON.parse(await readFile(join(ROOT, LASTMOD_FILE), 'utf8'));
  } catch {
    return {};
  }
}

/**
 * A hash of what the page says, not of what it links to.
 *
 * The ?v= on the stylesheet and the script changes on every page at once when
 * either file is touched. That is a new coat of paint, not new content, and it
 * must not make 36 pages look freshly written.
 */
function contentHash(html) {
  const content = html.replace(/\r\n/g, '\n').replace(/\?v=[0-9a-f]{10}/g, '');
  return createHash('sha256').update(content, 'utf8').digest('hex').slice(0, 16);
}

function sitemap(lastmod) {
  const urls = [];
  for (const lang of LANGS) {
    for (const pageName of Object.keys(TEMPLATES)) {
      const loc = SITE + pageUrl(lang, pageName);
      const alternates = LANGS
        .map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${pageUrl(l, pageName)}"/>`)
        .join('\n');
      urls.push(`  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod[pageUrl(lang, pageName)].date}</lastmod>
${alternates}
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${pageUrl('en', pageName)}"/>
    <priority>${pageName === 'index' ? (lang === 'en' ? '1.0' : '0.8') : tunerForPage(pageName) ? '0.7' : '0.5'}</priority>
  </url>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`;
}

/**
 * A short content hash for the stylesheet and the script.
 *
 * It rides on the URL as ?v= so that a change reaches a visitor who already has
 * the old file cached. Without it, a browser holding a stale afinora.js shows
 * every mockup drawn but frozen, and no amount of republishing fixes it.
 */
async function assetVersion(path) {
  const bytes = await readFile(join(ROOT, path));
  /*
    Hash the content, not the line endings.

    Git hands this file CRLF on a Windows checkout and LF on the Linux runner,
    so hashing the raw bytes gave two different versions for one unchanged
    stylesheet. Every build then disagreed with the last one, the workflow
    committed the difference, and the next push hit a conflict over nothing.
  */
  const normalised = bytes.toString('utf8').replace(/\r\n/g, '\n');
  return createHash('sha256').update(normalised, 'utf8').digest('hex').slice(0, 10);
}

async function main() {
  const reference = await loadLocale('en');
  const assets = {
    css: await assetVersion('assets/css/site.css'),
    js: await assetVersion('assets/js/afinora.js'),
    fonts: await assetVersion('assets/css/fonts.css'),
  };
  let written = 0;
  const today = new Date().toISOString().slice(0, 10);
  const lastmod = await loadLastmod();
  const notFoundWords = {};

  for (const lang of LANGS) {
    const strings = lang === 'en' ? reference : await loadLocale(lang);
    if (lang !== 'en') checkComplete(reference, strings, lang);
    notFoundWords[lang] = strings.notFound;

    const t = (key) => lookup(strings, key, lang);

    for (const [pageName, template] of Object.entries(TEMPLATES)) {
      const ctx = {
        lang,
        page: pageName,
        t,
        langs: LANGS,
        langNames: LANG_NAMES,
        strings: runtimeStrings(strings),
        assets,
      };
      const html = template(ctx);

      // The file sits where its URL says: a page can be named per language.
      const url = pageUrl(lang, pageName);
      const file = join(OUT, url.endsWith('/') ? `${url}index.html` : url);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, html, 'utf8');
      written++;

      const hash = contentHash(html);
      if (lastmod[url]?.hash !== hash) lastmod[url] = { hash, date: today };
    }
  }

  /*
    One 404 for the whole site, at the root, which is the only place GitHub
    Pages looks for it. English is the fallback its script swaps away from, so
    a build narrowed to languages without English leaves the old one alone.
  */
  if (notFoundWords.en) {
    const html = notFound({ words: notFoundWords, langs: LANGS, langNames: LANG_NAMES, assets });
    await writeFile(join(OUT, '404.html'), html, 'utf8');
  }

  // Sorted, so that the file reads the same whatever order the pages were built in.
  const sortedLastmod = Object.fromEntries(Object.entries(lastmod).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  await writeFile(join(OUT, LASTMOD_FILE), `${JSON.stringify(sortedLastmod, null, 2)}\n`, 'utf8');

  await writeFile(join(OUT, 'sitemap.xml'), sitemap(lastmod), 'utf8');
  await writeFile(join(OUT, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`, 'utf8');

  console.log(`Built ${written} pages in ${LANGS.length} languages, plus 404.html, sitemap.xml and robots.txt.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
