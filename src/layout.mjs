/*
 * The shell every page shares: head, header, footer.
 *
 * There is one of each, for every language. A page template supplies its own
 * <main>; everything around it comes from here, so a change to the footer or
 * the language menu happens once.
 */

import { TUNERS, tunerForPage, tunerSlug } from './tuners.mjs';

export const SITE = 'https://afinora.app';
export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.afinora.app';
/*
 * No country code and no name slug on purpose.
 *
 * A regional link (/mx/, /us/) shows "not available in your country" to
 * everyone outside it, and a slug taken from the app's name breaks the day the
 * name changes — which it already did, from "Afinora" to "Afinora: Tuner &
 * Training". The bare id lets Apple send each visitor to their own storefront.
 */
export const APPLE_APP_ID = '6771803917';
export const APPLE_URL = `https://apps.apple.com/app/id${APPLE_APP_ID}`;

/*
 * Open Graph wants language_TERRITORY, not the bare code hreflang takes.
 *
 * The territory is the one each translation is actually written in: the
 * Portuguese says "telemóvel", so it is pt_PT, and the Chinese is simplified.
 * A language missing from this list falls back to its bare code, so adding one
 * still builds; add it here too so that a shared link is labelled properly.
 */
const OG_LOCALES = {
  en: 'en_US',
  es: 'es_ES',
  it: 'it_IT',
  fr: 'fr_FR',
  pt: 'pt_PT',
  de: 'de_DE',
  ja: 'ja_JP',
  zh: 'zh_CN',
  ru: 'ru_RU',
};

/** brand/play-feature-graphic.png, the picture a shared link shows. */
const SHARE_IMAGE = { path: '/brand/play-feature-graphic.png', width: 1024, height: 500 };

/**
 * The contact address.
 *
 * An address on the product's own domain rather than a personal one: it is what
 * docs/privacy-policy.md already promises, it survives changing mail providers,
 * and it keeps a private mailbox off a public page.
 *
 * It is a Porkbun forwarder, which means IT ONLY WORKS WHILE THAT FORWARDER
 * EXISTS. Both stores require a working way to make contact, and Apple has been
 * known to try the address during review — a bouncing mailbox is worse than no
 * mailbox. If the forwarder is ever removed, change this constant back to one
 * that receives mail before the change is published.
 *
 * It appears on support.html and privacy.html only, never in the footer: those
 * two pages are where the stores require it, and an address repeated in the
 * footer of all 27 pages is what harvesters feed on. The footer's Support link
 * leads to it.
 */
export const CONTACT = 'support@afinora.app';

/** Escape for HTML text and double-quoted attributes. */
export function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** The mark, inlined so it paints with the first frame and costs no request. */
export const MARK = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <g transform="translate(5 6.567) scale(0.9)">
    <defs>
      <mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
        <rect x="0" y="0" width="100" height="100" fill="#fff"/>
        <circle cx="50" cy="66" r="7.5" fill="#000"/>
      </mask>
    </defs>
    <path d="M27 66 L73 66" fill="none" stroke="#2f7f60" stroke-width="6" stroke-linecap="round" mask="url(#m)"/>
    <g fill="none" stroke="#34d399" stroke-width="11">
      <path d="M20 88 L32.38 56.64"/>
      <path d="M80 88 L67.62 56.64"/>
      <path d="M36.42 46.4 L50 12 L63.58 46.4" stroke-linejoin="round"/>
    </g>
    <circle cx="50" cy="66" r="5" fill="#6ee7b7"/>
  </g>
</svg>`;

/*
 * Typefaces, served from this domain and never from fonts.googleapis.com: that
 * request hands every visitor's IP address to Google before they have agreed to
 * anything. See assets/css/fonts.css for the rest of the reasoning.
 *
 * The two faces that set the first screen are preloaded so the headline does
 * not flash. Both are variable files — one covers every weight of its family,
 * which is why the preloaded name says 500 and the headline at 700 still uses
 * it.
 */
const FONT_PRELOADS = [
  'space-grotesk-500-latin.woff2',
  'ibm-plex-sans-400-latin.woff2',
];

/**
 * A page's file name within its language's directory.
 *
 * privacy.html and support.html are called that in every language, because
 * those are the names the stores have on file. An instrument page is named in
 * the reader's language instead (src/tuners.mjs says why, and holds the names).
 */
function fileName(lang, page) {
  return `${tunerForPage(page) ? tunerSlug(lang, page) : page}.html`;
}

/** Where a page lives for a given language. English sits at the root. */
export function pageUrl(lang, page) {
  const dir = lang === 'en' ? '' : `${lang}/`;
  return page === 'index' ? `/${dir}` : `/${dir}${fileName(lang, page)}`;
}

/** The stylesheet for the typefaces, and the two files worth fetching early. */
export function fontLinks(assets) {
  return FONT_PRELOADS
    .map((f) => `<link rel="preload" href="/assets/fonts/${f}" as="font" type="font/woff2" crossorigin>`)
    .concat(`<link rel="stylesheet" href="/assets/css/fonts.css?v=${assets.fonts}">`)
    .join('\n  ');
}

/**
 * Sends a first-time visitor to their own language, once, from the root only.
 *
 * Runs inline and synchronously in <head> so the English page never paints
 * before the redirect. It goes on every page, because remembering a choice has
 * to happen wherever the reader makes it — but it only ever *redirects* from
 * the root. Deliberately narrow:
 *
 *  - privacy.html and support.html are the URLs both stores have on file, and
 *    a reviewer opening one must land on exactly it, in the language they
 *    asked for. Those pages record a choice and redirect no one.
 *  - A reader who picks a language is obeyed from then on, via a remembered
 *    flag. Without that, the English link would bounce a Spanish browser
 *    straight back to /es/.
 *  - Crawlers are left alone. Google asks for hreflang rather than redirects,
 *    and hreflang is what tells it the other eight versions exist.
 *  - replace(), not assign(), so Back leaves the site instead of ping-ponging.
 *
 * How a choice is noticed. The language links used to carry `?hl=xx`, which
 * put 36 parameterised duplicates of the site in front of every crawler and
 * left the canonical tag to clean up after them. The links are now the plain
 * canonical URLs, and the choice is caught three ways:
 *
 *  - a click (or a middle click) on any link that carries hreflang, which is
 *    only ever a language link;
 *  - arriving at the root from another language's page of this site. That
 *    covers "open in new tab" from the context menu, which fires no click. The
 *    only links from /es/… to / are the English entries of the language menu,
 *    so the referrer alone says the reader asked for English;
 *  - `?hl=xx`, still honoured, because links of that shape are already out in
 *    the world.
 *
 * None of it matters with JavaScript off: nothing redirects then either.
 */
export function redirectScript(langs) {
  const others = langs.filter((l) => l !== 'en');
  return `<script>(function(){try{
var K='afinora.lang',S=${JSON.stringify(others)},u=new URL(location.href),q=u.searchParams.get('hl');
function keep(l){try{localStorage.setItem(K,l);}catch(e){}}
function pick(e){var a=e.target&&e.target.closest&&e.target.closest('a[hreflang]');
if(a)keep(a.getAttribute('hreflang'));}
document.addEventListener('click',pick,true);document.addEventListener('auxclick',pick,true);
if(q){keep(q);
u.searchParams.delete('hl');history.replaceState(null,'',u.pathname+u.search+u.hash);return;}
if(u.pathname!=='/'&&u.pathname!=='/index.html')return;
try{if(localStorage.getItem(K))return;}catch(e){}
try{var r=new URL(document.referrer);
if(r.origin===location.origin&&S.indexOf(r.pathname.split('/')[1])>-1){keep('en');return;}}catch(e){}
if(/bot|crawl|spider|slurp|bingpreview|duckduckgo|baidu|yandex|lighthouse/i.test(navigator.userAgent))return;
var L=navigator.languages||[navigator.language||'en'];
for(var i=0;i<L.length;i++){var c=String(L[i]).toLowerCase().split('-')[0];
if(c==='en')return;
if(S.indexOf(c)>-1){location.replace('/'+c+'/');return;}}
}catch(e){}})();</script>`;
}

/**
 * Show the euro price to the euro area.
 *
 * Runs from the time zone the browser already knows, so nothing is sent
 * anywhere and there is nothing to ask permission for. The euro AREA, not
 * Europe: London bills in pounds, Zurich in francs, Warsaw in zloty, and a
 * euro figure would be a worse guess for them than the dollar one.
 *
 * Inline and before the card renders, so the figure does not visibly change
 * under the reader. The shipped HTML keeps the dollar, which is what gets
 * indexed and what shows with JavaScript off.
 */
const PRICE_SWAP = `<script>(function(){try{
var Z={'Europe/Madrid':1,'Europe/Paris':1,'Europe/Berlin':1,'Europe/Rome':1,'Europe/Amsterdam':1,
'Europe/Brussels':1,'Europe/Vienna':1,'Europe/Lisbon':1,'Europe/Dublin':1,'Europe/Helsinki':1,
'Europe/Athens':1,'Europe/Bratislava':1,'Europe/Ljubljana':1,'Europe/Luxembourg':1,'Europe/Malta':1,
'Europe/Nicosia':1,'Europe/Riga':1,'Europe/Tallinn':1,'Europe/Vilnius':1,'Europe/Zagreb':1,
'Europe/Monaco':1,'Europe/Andorra':1,'Europe/San_Marino':1,'Europe/Vatican':1,'Europe/Podgorica':1,
'Europe/Mariehamn':1,'Europe/Busingen':1,'Atlantic/Canary':1,'Atlantic/Azores':1,'Atlantic/Madeira':1};
if(!Z[Intl.DateTimeFormat().resolvedOptions().timeZone])return;
document.addEventListener('DOMContentLoaded',function(){
var n=document.querySelector('.amount[data-eur]');
if(n&&n.dataset.eur)n.textContent=n.dataset.eur;});
}catch(e){}})();</script>`;

/** A link from one page to another within the same language. */
export function rel(lang, from, to) {
  // Every page of a language lives in the same directory, so a bare filename
  // is enough and keeps the built pages portable.
  return to === 'index' ? (from === 'index' ? '#top' : './') : fileName(lang, to);
}

/**
 * A link to a section of the landing page.
 *
 * On the landing page itself that is a bare `#id`. Concatenating rel()'s
 * output instead produced `#top#features`, which is not an anchor, does not
 * match anything, and quietly does nothing when clicked.
 */
export function anchor(lang, from, id) {
  return from === 'index' ? `#${id}` : `./#${id}`;
}

function head({ lang, page, t, langs, strings, assets, title: givenTitle, description: givenDescription, jsonLd: givenJsonLd }) {
  const FONTS = fontLinks(assets);
  const url = SITE + pageUrl(lang, page);
  const ogLocale = (l) => OG_LOCALES[l] || l;
  const ogAlternates = langs
    .filter((l) => l !== lang)
    .map((l) => `<meta property="og:locale:alternate" content="${ogLocale(l)}">`)
    .join('\n  ');
  /*
    Safari on iPhone turns this into its own install banner (or "Open", for
    someone who already has the app). The landing page and the instrument
    pages, which are where someone looking for the app arrives. Not privacy or
    support: those are what a store reviewer opens, and they should see just
    the page.
  */
  const smartBanner = page === 'index' || tunerForPage(page)
    ? `\n  <meta name="apple-itunes-app" content="app-id=${APPLE_APP_ID}">`
    : '';
  // A template whose words do not live under its page name hands them over.
  const title = givenTitle ?? t(`${page}.title`);
  const description = givenDescription ?? t(`${page}.description`);

  const alternates = langs
    .map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE}${pageUrl(l, page)}">`)
    .concat(`<link rel="alternate" hreflang="x-default" href="${SITE}${pageUrl('en', page)}">`)
    .join('\n  ');

  // Told to Google as an application rather than an article: it is what makes
  // the store rating and the platform show up in a result.
  const jsonLd = page === 'index' ? `
  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Afinora',
    applicationCategory: 'MusicApplication',
    operatingSystem: 'Android, iOS',
    description,
    url: SITE + '/',
    inLanguage: langs,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      /* Built from the same list the page prints, so the structured data and
         the visible card cannot drift apart. */
      description: t('pricing.freeItems').map((i) => `${i.n} ${i.label}`).join(', '),
    },
    author: { '@type': 'Organization', name: 'Afinora', url: SITE + '/' },
  })}</script>` : givenJsonLd ? `
  <script type="application/ld+json">${JSON.stringify(givenJsonLd).replace(/</g, '\\u003c')}</script>` : '';

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">
  ${alternates}
  <link rel="icon" href="/brand/play-icon-512.png" type="image/png">
  <link rel="apple-touch-icon" href="/brand/play-icon-512.png">
  <meta name="theme-color" content="#050505">${smartBanner}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Afinora">
  <meta property="og:locale" content="${ogLocale(lang)}">
  ${ogAlternates}
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}${SHARE_IMAGE.path}">
  <meta property="og:image:width" content="${SHARE_IMAGE.width}">
  <meta property="og:image:height" content="${SHARE_IMAGE.height}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${SITE}${SHARE_IMAGE.path}">
  ${FONTS}
  <link rel="stylesheet" href="/assets/css/site.css?v=${assets.css}">${jsonLd}
  <script>window.AFINORA_I18N=${JSON.stringify(strings)};</script>
  ${redirectScript(langs)}
  ${page === 'index' ? PRICE_SWAP : ''}
</head>`;
}

/** The page that carries the online tuner, linked from the header and the footer of every page. */
function guitarPage() {
  return TUNERS.find((tuner) => tuner.id === 'guitar').page;
}

function header({ lang, page, t, langs, langNames }) {
  const others = langs
    .map((l) => (l === lang
      ? `<span class="current">${esc(langNames[l])}</span>`
      : `<a href="${pageUrl(l, page)}" hreflang="${l}" lang="${l}">${esc(langNames[l])}</a>`))
    .join('\n        ');

  return `<header class="site-header">
  <div class="inner">
    <a class="brand" href="${rel(lang, page, 'index')}">
      ${MARK}
      <span class="name">Afinora</span>
    </a>
    <div class="header-right">
      <a class="nav-live" href="${rel(lang, page, guitarPage())}#online">${esc(t('nav.online'))}</a>
      <details class="lang">
        <summary aria-label="${esc(t('nav.language'))}">${lang.toUpperCase()} <span aria-hidden="true">▾</span></summary>
        <div class="lang-panel">
        ${others}
        </div>
      </details>
      <a class="btn" href="${anchor(lang, page, 'download')}">${esc(t('nav.download'))}</a>
    </div>
  </div>
</header>`;
}

function footer({ lang, page, t, langs, langNames }) {
  const instruments = TUNERS
    .map((tuner) => `<li><a href="${rel(lang, page, tuner.page)}">${esc(t(`tuners.${tuner.id}.label`))}</a></li>`)
    .join('\n          ');
  const otherLangs = langs
    .filter((l) => l !== lang)
    .map((l) => `<li><a href="${pageUrl(l, page)}" hreflang="${l}" lang="${l}">${esc(langNames[l])}</a></li>`)
    .join('\n          ');

  return `<footer class="site-footer">
  <div class="wrap">
    <nav class="footer-grid">
      <div class="footer-brand">
        <div class="name">Afinora</div>
        <p>${esc(t('footer.tagline'))}</p>
      </div>
      <div>
        <h4>${esc(t('footer.appHeading'))}</h4>
        <ul>
          <li><a href="${anchor(lang, page, 'features')}">${esc(t('nav.technique'))}</a></li>
          <li><a href="${anchor(lang, page, 'tuner')}">${esc(t('nav.tuner'))}</a></li>
          <li><a href="${rel(lang, page, guitarPage())}#online">${esc(t('nav.online'))}</a></li>
          <li><a href="${anchor(lang, page, 'metronome')}">${esc(t('nav.metronome'))}</a></li>
          <li><a href="${anchor(lang, page, 'scales')}">${esc(t('nav.scales'))}</a></li>
          <li><a href="${anchor(lang, page, 'studio')}">${esc(t('nav.studio'))}</a></li>
          <li><a href="${anchor(lang, page, 'how-it-listens')}">${esc(t('nav.howItListens'))}</a></li>
        </ul>
      </div>
      <div>
        <h4>${esc(t('footer.instrumentsHeading'))}</h4>
        <ul>
          ${instruments}
        </ul>
      </div>
      <div>
        <h4>${esc(t('footer.helpHeading'))}</h4>
        <ul>
          <li><a href="${rel(lang, page, 'support')}">${esc(t('nav.support'))}</a></li>
          <li><a href="${rel(lang, page, 'privacy')}">${esc(t('nav.privacy'))}</a></li>
          <li><a href="${rel(lang, page, 'terms')}">${esc(t('nav.terms'))}</a></li>
          ${otherLangs}
        </ul>
      </div>
    </nav>
    <div class="footer-bottom">
      <span>© 2026 Afinora · afinora.app</span>
      <span>${esc(t('footer.made'))}</span>
    </div>
  </div>
</footer>`;
}

/** Wrap a page body in the shell. */
export function page(ctx, main) {
  return `${head(ctx)}
<body id="top">
<a class="skip" href="#main">${esc(ctx.t('nav.skip'))}</a>
${header(ctx)}
<main id="main">
${main}
</main>
${footer(ctx)}
<script src="/assets/js/afinora.js?v=${ctx.assets.js}" defer></script>
</body>
</html>
`;
}
