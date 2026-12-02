/*
 * An instrument's tuner page.
 *
 * One template for the ten instruments and the nine languages. What differs
 * between two of these pages is data (src/tuners.mjs) and words (the "tuners"
 * section of each locale), never markup.
 *
 * The order is the order of the questions a person arrives with: what are the
 * notes, what else can it tune to, how do I use it, what should I know about
 * this instrument in particular, will it hear mine, and then the questions
 * people type into a search box about it, answered on the page and again as
 * FAQPage data for search engines.
 *
 * The guitar page also carries the tuner itself: "Tune now" opens the app's
 * web build (/app/, built from the app's repository) in a phone frame beside
 * the copy, or full screen on a phone. The other nine pages link to it. So
 * its headline says "online" (tuners.guitar.heading), while the shorter
 * label still names it in breadcrumbs and in the other pages' lists.
 */

import { esc, page, rel, anchor, pageUrl, SITE, MARK } from '../layout.mjs';
import { TUNERS, frequency, prettyNote, localNoteName } from '../tuners.mjs';
import { storeButtons, liveCard } from './landing.mjs';

/** The unit, where a language does not write it "Hz". */
const HERTZ_UNITS = { ru: 'Гц' };

/** "82.41 Hz" or "82,41 Гц", as the reader's language writes it. */
function hertz(lang, midi) {
  const value = new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(frequency(midi));
  return `${value} ${HERTZ_UNITS[lang] ?? 'Hz'}`;
}

export default function tuner(ctx, instrument) {
  const { t, lang } = ctx;
  const own = (key) => t(`tuners.${instrument.id}.${key}`);
  const shared = (key) => t(`tuners.shared.${key}`);

  const standard = instrument.tunings[0];
  // Strings are counted from the highest-numbered: a guitar's low E is its sixth.
  const rows = standard.strings.map((string, index) => {
    const local = localNoteName(lang, string.note);
    return `<tr>
          <td class="num">${standard.strings.length - index}</td>
          <td><span class="note">${esc(prettyNote(string.note))}<sub>${string.octave}</sub></span>${local ? ` <span class="local">${esc(local)}</span>` : ''}</td>
          <td class="hz">${esc(hertz(lang, string.midi))}</td>
        </tr>`;
  }).join('\n        ');

  const presets = instrument.tunings.map((tuning) => `<li>
          <span class="preset-name">${esc(tuning.name)}</span>
          <span class="preset-notes">${tuning.strings.map((string) => esc(prettyNote(string.note))).join(' ')}</span>
        </li>`).join('\n        ');

  const steps = shared('steps').map((step) => `<li>${esc(step)}</li>`).join('\n        ');

  const notes = own('notes').map((note) => `<div class="qa">
      <h2>${esc(note.heading)}</h2>
      <p>${esc(note.body)}</p>
    </div>`).join('\n    ');

  // The instrument's own questions first, then the one every page shares.
  const faq = [...own('faq'), shared('faqFree')];
  const faqItems = faq.map((entry) => `<div class="qa">
      <h3>${esc(entry.q)}</h3>
      <p>${esc(entry.a)}</p>
    </div>`).join('\n    ');

  // The guitar page carries the tuner itself; every other page points to it.
  const guitar = TUNERS.find((other) => other.id === 'guitar');
  const isGuitar = instrument.id === guitar.id;
  const live = isGuitar
    ? liveCard(t, lang, false)
    :`<p class="live-link"><a href="${rel(lang, instrument.page, guitar.page)}#online">${esc(t('live.crossLink'))} →</a></p>`;

  const others = TUNERS
    .filter((other) => other.id !== instrument.id)
    .map((other) => `<a href="${rel(lang, instrument.page, other.page)}">${esc(t(`tuners.${other.id}.label`))}</a>`)
    .join('\n      ');

  const url = SITE + pageUrl(lang, instrument.page);
  // Where the page sits, said to a search engine: under the language's home.
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Afinora', item: SITE + pageUrl(lang, 'index') },
      { '@type': 'ListItem', position: 2, name: own('label'), item: url },
    ],
  };
  // The same questions and answers the page shows, word for word.
  const faqPage = {
    '@type': 'FAQPage',
    mainEntity: faq.map((entry) => ({
      '@type': 'Question',
      name: entry.q,
      acceptedAnswer: { '@type': 'Answer', text: entry.a },
    })),
  };

  const main = `
<section class="tuner-hero"${isGuitar ? ' id="online"' : ''}>
  <div class="wrap">
    <div class="block">
      <div class="block-copy">
        <p class="eyebrow">Afinora · ${esc(t('nav.tuner'))}</p>
        <h1>${esc(isGuitar ? own('heading') : own('label'))}</h1>
        <p class="lead">${esc(own('lead'))}</p>
        ${isGuitar ? live : ''}
        ${storeButtons(t)}
        <p class="fine">${esc(t('hero.fine'))}</p>
        ${isGuitar ? '' : live}
      </div>
      <div${isGuitar ? ' data-live-slot' : ''}>
        <div class="phone phone-sm phone-violin">
          <div class="screen" data-mock="${instrument.mock}"></div>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="tuner-facts">
  <div class="wrap doc">
    <h2 class="sub-h2">${esc(own('standardHeading'))}</h2>
    <table class="tuning-table">
      <thead>
        <tr><th scope="col">${esc(shared('tableString'))}</th><th scope="col">${esc(shared('tableNote'))}</th><th scope="col">${esc(shared('tableFrequency'))}</th></tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
    <p class="fine">${esc(shared('tableCaption'))}</p>
  </div>
</section>

<section class="tuner-facts">
  <div class="wrap doc">
    <h2 class="sub-h2">${esc(shared('tuningsHeading'))}</h2>
    <p class="lead" style="margin-top:16px">${esc(shared('tuningsBody'))}</p>
    <ul class="preset-list">
        ${presets}
    </ul>
  </div>
</section>

<section class="tuner-facts">
  <div class="wrap doc">
    <h2 class="sub-h2">${esc(shared('howHeading'))}</h2>
    <ol class="steps">
        ${steps}
    </ol>
  </div>
</section>

<section class="tuner-facts">
  <div class="wrap doc">
    ${notes}
    <div class="qa">
      <h2>${esc(shared('listenHeading'))}</h2>
      <p>${esc(own('listen'))}</p>
    </div>
  </div>
</section>

<section class="tuner-facts" id="faq">
  <div class="wrap doc">
    <h2 class="sub-h2">${esc(shared('faqHeading'))}</h2>
    <div class="faq">
    ${faqItems}
    </div>
  </div>
</section>

<section class="tuner-facts">
  <div class="wrap doc">
    <h2 class="sub-h2">${esc(shared('moreHeading'))}</h2>
    <p class="lead" style="margin-top:16px">${esc(shared('moreBody'))}</p>
    <div class="page-nav" style="margin-top:20px">
      <a href="${anchor(lang, instrument.page, 'features')}">${esc(t('nav.technique'))}</a>
      <a href="${anchor(lang, instrument.page, 'metronome')}">${esc(t('nav.metronome'))}</a>
      <a href="${anchor(lang, instrument.page, 'scales')}">${esc(t('nav.scales'))}</a>
      <a href="${anchor(lang, instrument.page, 'how-it-listens')}">${esc(t('nav.howItListens'))}</a>
    </div>
    <h2 class="sub-h2" style="margin-top:56px">${esc(shared('othersHeading'))}</h2>
    <div class="page-nav" style="margin-top:20px">
      ${others}
    </div>
  </div>
</section>

<section class="download" id="download">
  <div class="wrap">
    <div class="mark">${MARK}</div>
    <h2>${esc(t('download.heading'))}</h2>
    <p class="lead">${esc(t('download.body'))}</p>
    ${storeButtons(t)}
  </div>
</section>
`;

  return page({
    ...ctx,
    title: own('title'),
    description: own('description'),
    jsonLd: { '@context': 'https://schema.org', '@graph': [breadcrumb, faqPage] },
  }, main);
}
