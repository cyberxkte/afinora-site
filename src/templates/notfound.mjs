/*
 * The page for an address that is not there.
 *
 * GitHub Pages serves /404.html for every missing path, in every directory, so
 * there is exactly one of these for all nine languages. It is written in
 * English and carries the other eight translations with it: a small script
 * reads the first segment of the address (/es/whatever) and swaps the words,
 * so a Spanish reader who mistypes a Spanish URL is not answered in English.
 *
 * Everything links from the root, never relatively. This page is served at
 * whatever depth the bad address had, and a relative "support.html" from
 * /es/a/b/c would be a second 404.
 *
 * No canonical, no hreflang, no Open Graph, and a noindex: it is not a page of
 * the site, it is what stands in for one.
 */

import { esc, fontLinks, pageUrl, redirectScript, MARK } from '../layout.mjs';

const SWAPPED = ['heading', 'body', 'home'];

export default function notFound({ words, langs, langNames, assets }) {
  const en = words.en;
  const languageLinks = langs
    .map((l) => `<a href="${pageUrl(l, 'index')}" hreflang="${l}" lang="${l}">${esc(langNames[l])}</a>`)
    .join('\n      ');

  // "<" escaped so that no translation can ever close the script element.
  const table = JSON.stringify(words).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(en.title)}</title>
  <meta name="robots" content="noindex">
  <link rel="icon" href="/brand/play-icon-512.png" type="image/png">
  <link rel="apple-touch-icon" href="/brand/play-icon-512.png">
  <meta name="theme-color" content="#050505">
  ${fontLinks(assets)}
  <link rel="stylesheet" href="/assets/css/site.css?v=${assets.css}">
  ${redirectScript(langs)}
</head>
<body id="top">
<header class="site-header">
  <div class="inner">
    <a class="brand" href="/" data-nf-home>
      ${MARK}
      <span class="name">Afinora</span>
    </a>
  </div>
</header>
<main id="main">
<section>
  <div class="wrap doc">
    <p class="eyebrow">404</p>
    <h1 style="margin-top:14px" data-nf="heading">${esc(en.heading)}</h1>
    <p class="lead" style="margin-top:20px" data-nf="body">${esc(en.body)}</p>
    <p style="margin-top:28px"><a class="btn" href="/" data-nf="home" data-nf-home>${esc(en.home)}</a></p>
    <div class="page-nav">
      ${languageLinks}
    </div>
  </div>
</section>
</main>
<script>(function(){try{
var T=${table},s=location.pathname.split('/')[1],l=T[s]?s:'en',t=T[l],h=l==='en'?'/':'/'+l+'/';
document.documentElement.lang=l;document.title=t.title;
${JSON.stringify(SWAPPED)}.forEach(function(k){var n=document.querySelector('[data-nf="'+k+'"]');if(n)n.textContent=t[k];});
[].forEach.call(document.querySelectorAll('[data-nf-home]'),function(a){a.setAttribute('href',h);});
}catch(e){}})();</script>
</body>
</html>
`;
}
