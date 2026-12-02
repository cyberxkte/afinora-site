/*
 * The instrument pages: one tuner page per instrument, per language.
 *
 * The landing page is one URL per language, and one URL cannot answer "guitar
 * tuner", "ukulele tuner" and "afinador de cuatro venezolano" at once. Each of
 * these pages answers one of them, with the thing a person searching it wants
 * to know: the notes, the frequencies, and what the app does with them.
 *
 * Two kinds of fact live here, and neither is a translator's to change:
 *
 *  - The address of each page in each language. Addresses are in the reader's
 *    own words where the script is Latin (/es/afinador-de-guitarra.html); the
 *    Japanese, Chinese and Russian pages keep the English ones, as most sites
 *    in those languages do, rather than percent-encoded paths nobody can read.
 *    ONCE PUBLISHED, DO NOT RENAME ONE: a changed address is a page search
 *    engines have to find again from nothing.
 *
 *  - The tunings. These are the app's own, copied from
 *    src/features/tunings/presets/guitarTuningPresets.ts in the app repo, with
 *    the names the app shows (it does not translate them, so neither do we).
 *    If a tuning is added or changed there, change it here: a page that lists
 *    a tuning the app does not have is a broken promise with a URL.
 *
 * The words are in src/locales, under "tuners", like every other word.
 */

/** [note, octave, MIDI number], lowest-numbered string last, as the app orders them. */
const n = (note, octave, midi) => ({ note, octave, midi });

export const TUNERS = [
  {
    id: 'guitar',
    page: 'tuner-guitar',
    /** Position in instruments.list, which is also the order of the drawings on the landing page. */
    friezeIndex: 0,
    mock: 'tuner',
    slugs: {
      en: 'guitar-tuner',
      es: 'afinador-de-guitarra',
      it: 'accordatore-chitarra',
      fr: 'accordeur-guitare',
      pt: 'afinador-de-guitarra',
      de: 'stimmgeraet-gitarre',
      ja: 'guitar-tuner',
      zh: 'guitar-tuner',
      ru: 'guitar-tuner',
    },
    tunings: [
      { name: 'E Standard', strings: [n('E', 2, 40), n('A', 2, 45), n('D', 3, 50), n('G', 3, 55), n('B', 3, 59), n('E', 4, 64)] },
      { name: 'Eb Standard', strings: [n('Eb', 2, 39), n('Ab', 2, 44), n('Db', 3, 49), n('Gb', 3, 54), n('Bb', 3, 58), n('Eb', 4, 63)] },
      { name: 'D Standard', strings: [n('D', 2, 38), n('G', 2, 43), n('C', 3, 48), n('F', 3, 53), n('A', 3, 57), n('D', 4, 62)] },
      { name: 'C Standard', strings: [n('C', 2, 36), n('F', 2, 41), n('Bb', 2, 46), n('Eb', 3, 51), n('G', 3, 55), n('C', 4, 60)] },
      { name: 'Drop D', strings: [n('D', 2, 38), n('A', 2, 45), n('D', 3, 50), n('G', 3, 55), n('B', 3, 59), n('E', 4, 64)] },
      { name: 'Drop C', strings: [n('C', 2, 36), n('G', 2, 43), n('C', 3, 48), n('F', 3, 53), n('A', 3, 57), n('D', 4, 62)] },
      { name: 'DADGAD', strings: [n('D', 2, 38), n('A', 2, 45), n('D', 3, 50), n('G', 3, 55), n('A', 3, 57), n('D', 4, 62)] },
      { name: 'Open G', strings: [n('D', 2, 38), n('G', 2, 43), n('D', 3, 50), n('G', 3, 55), n('B', 3, 59), n('D', 4, 62)] },
      { name: 'Open D', strings: [n('D', 2, 38), n('A', 2, 45), n('D', 3, 50), n('F#', 3, 54), n('A', 3, 57), n('D', 4, 62)] },
      { name: 'Open D Drone', strings: [n('D', 2, 38), n('A', 2, 45), n('D', 3, 50), n('A', 3, 57), n('D', 4, 62), n('D', 4, 62)] },
    ],
  },
  {
    id: 'bass',
    page: 'tuner-bass',
    friezeIndex: 2,
    mock: 'tuner-bass',
    slugs: {
      en: 'bass-tuner',
      es: 'afinador-de-bajo',
      it: 'accordatore-basso',
      fr: 'accordeur-basse',
      pt: 'afinador-de-baixo',
      de: 'stimmgeraet-bass',
      ja: 'bass-tuner',
      zh: 'bass-tuner',
      ru: 'bass-tuner',
    },
    tunings: [
      { name: '4 String Bass', strings: [n('E', 1, 28), n('A', 1, 33), n('D', 2, 38), n('G', 2, 43)] },
      { name: '5 String Bass', strings: [n('B', 0, 23), n('E', 1, 28), n('A', 1, 33), n('D', 2, 38), n('G', 2, 43)] },
      { name: 'Drop D Bass', strings: [n('D', 1, 26), n('A', 1, 33), n('D', 2, 38), n('G', 2, 43)] },
      { name: 'Eb Standard Bass', strings: [n('Eb', 1, 27), n('Ab', 1, 32), n('Db', 2, 37), n('Gb', 2, 42)] },
      { name: 'D Standard Bass', strings: [n('D', 1, 26), n('G', 1, 31), n('C', 2, 36), n('F', 2, 41)] },
    ],
  },
  {
    id: 'ukulele',
    page: 'tuner-ukulele',
    friezeIndex: 3,
    mock: 'tuner-ukulele',
    slugs: {
      en: 'ukulele-tuner',
      es: 'afinador-de-ukelele',
      it: 'accordatore-ukulele',
      fr: 'accordeur-ukulele',
      pt: 'afinador-de-ukulele',
      de: 'stimmgeraet-ukulele',
      ja: 'ukulele-tuner',
      zh: 'ukulele-tuner',
      ru: 'ukulele-tuner',
    },
    tunings: [
      { name: 'Ukulele Standard', strings: [n('G', 4, 67), n('C', 4, 60), n('E', 4, 64), n('A', 4, 69)] },
      { name: 'Low G Ukulele', strings: [n('G', 3, 55), n('C', 4, 60), n('E', 4, 64), n('A', 4, 69)] },
      { name: 'Baritone Ukulele', strings: [n('D', 3, 50), n('G', 3, 55), n('B', 3, 59), n('E', 4, 64)] },
      { name: 'D Tuning Ukulele', strings: [n('A', 4, 69), n('D', 4, 62), n('F#', 4, 66), n('B', 4, 71)] },
    ],
  },
  {
    id: 'violin',
    page: 'tuner-violin',
    friezeIndex: 5,
    mock: 'tuner-violin',
    slugs: {
      en: 'violin-tuner',
      es: 'afinador-de-violin',
      it: 'accordatore-violino',
      fr: 'accordeur-violon',
      pt: 'afinador-de-violino',
      de: 'stimmgeraet-violine',
      ja: 'violin-tuner',
      zh: 'violin-tuner',
      ru: 'violin-tuner',
    },
    tunings: [
      { name: 'Violin Standard', strings: [n('G', 3, 55), n('D', 4, 62), n('A', 4, 69), n('E', 5, 76)] },
      { name: 'Violin AEAE', strings: [n('A', 3, 57), n('E', 4, 64), n('A', 4, 69), n('E', 5, 76)] },
      { name: 'Violin GDGD', strings: [n('G', 3, 55), n('D', 4, 62), n('G', 4, 67), n('D', 5, 74)] },
    ],
  },
  {
    id: 'cuatro',
    page: 'tuner-cuatro',
    friezeIndex: 4,
    mock: 'tuner-cuatro',
    slugs: {
      en: 'venezuelan-cuatro-tuner',
      es: 'afinador-de-cuatro-venezolano',
      it: 'accordatore-cuatro-venezuelano',
      fr: 'accordeur-cuatro-venezuelien',
      pt: 'afinador-de-cuatro-venezuelano',
      de: 'stimmgeraet-cuatro',
      ja: 'venezuelan-cuatro-tuner',
      zh: 'venezuelan-cuatro-tuner',
      ru: 'venezuelan-cuatro-tuner',
    },
    tunings: [
      { name: 'Cuatro Standard', strings: [n('A', 3, 57), n('D', 4, 62), n('F#', 4, 66), n('B', 3, 59)] },
    ],
  },
  {
    id: 'sevenString',
    page: 'tuner-seven-string',
    friezeIndex: 1,
    mock: 'tuner-seven-string',
    slugs: {
      en: 'seven-string-guitar-tuner',
      es: 'afinador-de-guitarra-de-7-cuerdas',
      it: 'accordatore-chitarra-7-corde',
      fr: 'accordeur-guitare-7-cordes',
      pt: 'afinador-de-guitarra-de-7-cordas',
      de: 'stimmgeraet-7-saiter-gitarre',
      ja: 'seven-string-guitar-tuner',
      zh: 'seven-string-guitar-tuner',
      ru: 'seven-string-guitar-tuner',
    },
    tunings: [
      { name: 'B Standard', strings: [n('B', 1, 35), n('E', 2, 40), n('A', 2, 45), n('D', 3, 50), n('G', 3, 55), n('B', 3, 59), n('E', 4, 64)] },
      { name: 'Drop A', strings: [n('A', 1, 33), n('E', 2, 40), n('A', 2, 45), n('D', 3, 50), n('G', 3, 55), n('B', 3, 59), n('E', 4, 64)] },
    ],
  },
  {
    id: 'viola',
    page: 'tuner-viola',
    friezeIndex: 6,
    mock: 'tuner-viola',
    slugs: {
      en: 'viola-tuner',
      es: 'afinador-de-viola',
      it: 'accordatore-viola',
      fr: 'accordeur-alto',
      pt: 'afinador-de-viola-de-arco',
      de: 'stimmgeraet-bratsche',
      ja: 'viola-tuner',
      zh: 'viola-tuner',
      ru: 'viola-tuner',
    },
    tunings: [
      { name: 'Viola Standard', strings: [n('C', 3, 48), n('G', 3, 55), n('D', 4, 62), n('A', 4, 69)] },
      { name: 'Viola Half Step Down', strings: [n('B', 2, 47), n('Gb', 3, 54), n('Db', 4, 61), n('Ab', 4, 68)] },
    ],
  },
  {
    id: 'cello',
    page: 'tuner-cello',
    friezeIndex: 7,
    mock: 'tuner-cello',
    slugs: {
      en: 'cello-tuner',
      es: 'afinador-de-violonchelo',
      it: 'accordatore-violoncello',
      fr: 'accordeur-violoncelle',
      pt: 'afinador-de-violoncelo',
      de: 'stimmgeraet-cello',
      ja: 'cello-tuner',
      zh: 'cello-tuner',
      ru: 'cello-tuner',
    },
    tunings: [
      { name: 'Cello Standard', strings: [n('C', 2, 36), n('G', 2, 43), n('D', 3, 50), n('A', 3, 57)] },
      { name: 'Cello Half Step Down', strings: [n('B', 1, 35), n('Gb', 2, 42), n('Db', 3, 49), n('Ab', 3, 56)] },
    ],
  },
  {
    id: 'mandolin',
    page: 'tuner-mandolin',
    friezeIndex: 8,
    mock: 'tuner-mandolin',
    slugs: {
      en: 'mandolin-tuner',
      es: 'afinador-de-mandolina',
      it: 'accordatore-mandolino',
      fr: 'accordeur-mandoline',
      pt: 'afinador-de-bandolim',
      de: 'stimmgeraet-mandoline',
      ja: 'mandolin-tuner',
      zh: 'mandolin-tuner',
      ru: 'mandolin-tuner',
    },
    tunings: [
      { name: 'Mandolin Standard', strings: [n('G', 3, 55), n('D', 4, 62), n('A', 4, 69), n('E', 5, 76)] },
      { name: 'Mandolin Cajun', strings: [n('F', 3, 53), n('C', 4, 60), n('G', 4, 67), n('D', 5, 74)] },
      { name: 'Mandolin Open G', strings: [n('G', 3, 55), n('D', 4, 62), n('G', 4, 67), n('B', 4, 71)] },
    ],
  },
  {
    id: 'banjo',
    page: 'tuner-banjo',
    friezeIndex: 9,
    mock: 'tuner-banjo',
    slugs: {
      en: 'banjo-tuner',
      es: 'afinador-de-banjo',
      it: 'accordatore-banjo',
      fr: 'accordeur-banjo',
      pt: 'afinador-de-banjo',
      de: 'stimmgeraet-banjo',
      ja: 'banjo-tuner',
      zh: 'banjo-tuner',
      ru: 'banjo-tuner',
    },
    tunings: [
      { name: 'Banjo Open G', strings: [n('G', 4, 67), n('D', 3, 50), n('G', 3, 55), n('B', 3, 59), n('D', 4, 62)] },
      { name: 'Banjo Double C', strings: [n('G', 4, 67), n('C', 3, 48), n('G', 3, 55), n('C', 4, 60), n('D', 4, 62)] },
    ],
  },
];

const BY_PAGE = Object.fromEntries(TUNERS.map((tuner) => [tuner.page, tuner]));

/** The instrument a page name belongs to, or undefined for the other pages. */
export function tunerForPage(page) {
  return BY_PAGE[page];
}

/**
 * The file name of an instrument page in a language, without ".html".
 *
 * A language with no address of its own for the page is a build failure, not a
 * fallback to English: two languages sharing a file name by accident is fine,
 * but a page quietly published at the wrong address is not something anyone
 * would notice until it had been indexed there.
 */
export function tunerSlug(lang, page) {
  const slug = BY_PAGE[page].slugs[lang];
  if (!slug) throw new Error(`src/tuners.mjs: "${page}" has no address for "${lang}"`);
  return slug;
}

/** A string's frequency in equal temperament, from A4. */
export function frequency(midi, a4 = 440) {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

/** "F#" as a musician writes it: F♯. */
export function prettyNote(note) {
  return note.replace('#', '♯').replace(/(?<=[A-G])b/, '♭');
}

/*
 * What the reader calls the notes.
 *
 * The app shows letters in every language, so the letter always comes first.
 * But a Spanish guitarist searches for "mi la re sol si mi" and an Italian one
 * was taught the same syllables, so those languages get the name they know
 * beside the letter. German needs only one: its B is called H.
 */
const SYLLABLES = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
const LOCAL_NOTE_NAMES = {
  es: SYLLABLES,
  it: SYLLABLES,
  fr: { ...SYLLABLES, D: 'Ré' },
  pt: { ...SYLLABLES, C: 'Dó', D: 'Ré', F: 'Fá', A: 'Lá' },
  ru: { C: 'до', D: 'ре', E: 'ми', F: 'фа', G: 'соль', A: 'ля', B: 'си' },
  de: { B: 'H', Bb: 'B', 'F#': 'Fis' },
};

/** The local name for a note, or '' where the letter is already the local name. */
export function localNoteName(lang, note) {
  const names = LOCAL_NOTE_NAMES[lang];
  if (!names) return '';
  // A whole note with a name of its own wins: German says Fis, not F♯.
  if (names[note]) return names[note];
  const name = names[note[0]];
  if (!name) return '';
  return name + prettyNote(note).slice(1);
}
