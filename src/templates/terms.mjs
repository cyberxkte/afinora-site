/*
 * Terms of use.
 *
 * Google Play asks traders in the EEA and the UK to link their terms of
 * service, and this is that page. It promises nothing the app does not already
 * do: the trial, the free tier and the one-time Pro purchase are the ones the
 * pricing section and the privacy policy describe. Translations carry the same
 * notice as the privacy policy, so the English version governs.
 */

import { esc, page, rel, CONTACT } from '../layout.mjs';

export default function terms(ctx) {
  const { t, lang } = ctx;

  const sections = t('terms.sections').map((s) => {
    const paragraphs = (s.paragraphs || []).map((p) => `<p>${p}</p>`).join('\n      ');
    const list = s.list
      ? `<ul>${s.list.map((i) => `<li>${i}</li>`).join('')}</ul>`
      : '';
    return `<h2>${esc(s.heading)}</h2>
      ${paragraphs}
      ${list}`;
  }).join('\n      ');

  const translationNote = lang === 'en' ? '' : `
    <p class="fine" style="margin-top:28px">${esc(t('terms.translationNote'))}</p>`;

  const main = `
<section>
  <div class="wrap doc-narrow">
    <p class="eyebrow">${esc(t('nav.terms'))}</p>
    <h1 style="margin-top:14px">${esc(t('terms.heading'))}</h1>
    <p class="fine" style="margin-top:16px">${esc(t('terms.effective'))}</p>

    <div class="summary-card" style="margin-top:34px">
      <p>${esc(t('terms.summary'))}</p>
    </div>

    <div class="legal">
      <p>${esc(t('terms.intro'))}</p>
      ${sections}
      <h2>${esc(t('terms.contactHeading'))}</h2>
      <p>${esc(t('terms.contactBody'))} <a href="mailto:${CONTACT}">${CONTACT}</a></p>
    </div>
    ${translationNote}

    <div class="page-nav" style="margin-top:44px">
      <a href="${rel(lang, 'terms', 'index')}">${esc(t('nav.home'))}</a>
      <a href="${rel(lang, 'terms', 'support')}">${esc(t('nav.support'))}</a>
      <a href="${rel(lang, 'terms', 'privacy')}">${esc(t('nav.privacy'))}</a>
    </div>
  </div>
</section>
`;

  return page(ctx, main);
}