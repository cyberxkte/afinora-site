/*
 * Afinora — the drawn app mockups.
 *
 * Every animated piece on the page runs off ONE requestAnimationFrame loop
 * writing a single elapsed-beats value. Six timers would drift apart from each
 * other and cost six times as much on a phone; one clock keeps the metronome,
 * the note highway and the tuner reading as the same instrument.
 *
 * Each mockup builds its DOM once and then only writes the handful of values
 * that actually change per frame. Rebuilding the tree every frame is what makes
 * pages like this stutter.
 *
 * Strings come from window.AFINORA_I18N, injected per language by build.mjs.
 * Colours come from the app's own palette — see site.css for the sources.
 */
(function () {
  'use strict';

  var T = (window.AFINORA_I18N || {});
  var t = function (key, fallback) {
    return Object.prototype.hasOwnProperty.call(T, key) ? T[key] : fallback;
  };

  var BPM = 96;                 // the clock's own tempo
  var LANES = 6;
  var CURSOR = 26;              // % from the left where the highway cursor sits
  var PCT_PER_BEAT = 8.5;
  var TOTAL = 40;               // notes in the highway loop

  var NECK = ['#2e2013', '#27190e', '#20140b', '#1a1009', '#140c06'];
  var FINGER = ['#efe3cb', '#ffc247', '#8fbf5a', '#4db6c4', '#a682d8'];
  var LANE_INK = ['#e0554a', '#f08a3c', '#ffc247', '#8fbf5a', '#4db6c4', '#a682d8'];
  var VERDICT = ['#5ee7f0', '#8fbf5a', '#e0554a'];
  var PATTERN = [0, 1, 2, 3, 3, 2, 1, 0];
  var VERDICTS = [0, 0, 1, 0, 0, 2, 0, 1, 0, 0, 1, 0];

  /** metronomePattern.ts TEMPO_MARKINGS — the vocabulary printed scores use. */
  var TEMPO_MARKINGS = [
    [39, 'Grave'], [47, 'Largo'], [55, 'Lento'], [65, 'Adagio'], [75, 'Andante'],
    [97, 'Moderato'], [119, 'Allegretto'], [155, 'Allegro'], [175, 'Vivace'],
    [199, 'Presto'], [300, 'Prestissimo']
  ];
  function tempoMarking(bpm) {
    for (var i = 0; i < TEMPO_MARKINGS.length; i++) {
      if (bpm <= TEMPO_MARKINGS[i][0]) return TEMPO_MARKINGS[i][1];
    }
    return 'Prestissimo';
  }

  var SIGNATURES = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '12/8'];
  var SUBDIVISIONS = ['♩', '♪', '♪³', '♫'];
  var CLICK_SOUNDS = ['Wood', 'Click', 'Beep', 'Rimshot'];

  var MONO = "'IBM Plex Mono', ui-monospace, monospace";
  var DISPLAY = "'Space Grotesk', system-ui, sans-serif";
  var SANS = "'IBM Plex Sans', system-ui, sans-serif";

  // ------------------------------------------------------------- helpers

  function el(tag, style, text) {
    var node = document.createElement(tag);
    if (style) node.setAttribute('style', style);
    if (text != null) node.textContent = text;
    return node;
  }
  function add(parent, child) { parent.appendChild(child); return child; }

  /**
   * Modulo that cannot return a negative index.
   *
   * JavaScript's % keeps the sign of the dividend, so -1 % 6 is -1 and the
   * array lookup that follows is undefined. Every cycling index here goes
   * through this, so a clock that ever reads oddly slows an animation down
   * rather than killing it.
   */
  function wrap(index, length) {
    if (!isFinite(index)) return 0;
    return ((Math.floor(index) % length) + length) % length;
  }

  var reduced = !!(window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ------------------------------------------------------ the app palette
  //
  // The 2.1.0 look, "Cuerda viva": the default dark theme (tunerSettings.ts),
  // the state colours (semanticColors.ts) and the surface recipes
  // (livingSurfaces.ts). The recipes themselves live in site.css as the
  // .lv-* classes, because a recipe is a border, a fill and a light together
  // and three inline properties per node would drift apart.

  var ACCENT = '#2dd4bf';
  var ON_ACCENT = '#04211d';
  var INK = '#fafaf9';
  var INK_DIM = '#a8a29e';
  var NEUTRAL_LABEL = '#6b6560';
  var FAINT_INK = 'rgba(255,255,255,.17)';
  var STRONG_INK = 'rgba(255,255,255,.75)';
  var IN_TUNE = '#34d399';
  var CLOSE = '#fbbf24';
  var FAR = '#fb7185';
  var PRO = '#fbbf24';
  var STEEL_WIRE = 'linear-gradient(90deg,#6f7480 0%,#e9ecf2 45%,#8c919c 100%)';
  var WOUND_WIRE = 'linear-gradient(90deg,#8a5f26 0%,#f1c98a 45%,#9a6a2b 100%)';
  var SERIF = "'Instrument Serif', Georgia, serif";

  /**
   * The app's speaking voice: Instrument Serif in italic, for the one line on
   * a screen that talks to the player. It has no letters for Japanese,
   * Russian or Chinese, and the app sets those in the body face instead
   * (typography.ts getVoiceFontFamily) — so does this.
   */
  var pageLanguage = (document.documentElement.getAttribute('lang') || 'en').slice(0, 2).toLowerCase();
  var voiceHasSerif = ['ja', 'ru', 'zh'].indexOf(pageLanguage) === -1;
  function voiceFont(sizePx) {
    return voiceHasSerif
      ? 'italic 400 ' + sizePx + 'px/1.05 ' + SERIF
      : '600 ' + Math.round(sizePx * 0.72) + 'px/1.2 ' + SANS;
  }

  /** livingSurfaces.ts withAlpha: a six-digit hex colour at a given strength. */
  function withAlpha(hexColor, opacity) {
    var red = parseInt(hexColor.slice(1, 3), 16);
    var green = parseInt(hexColor.slice(3, 5), 16);
    var blue = parseInt(hexColor.slice(5, 7), 16);
    return 'rgba(' + red + ',' + green + ',' + blue + ',' + opacity + ')';
  }

  /** Dresses a node in one of the app's surface recipes (site.css .lv-*). */
  function surface(node, recipe) {
    node.className = 'lv-' + recipe;
    return node;
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attributes) {
    var node = document.createElementNS(SVG_NS, tag);
    Object.keys(attributes || {}).forEach(function (attributeName) {
      node.setAttribute(attributeName, attributes[attributeName]);
    });
    return node;
  }
  var svgIdCount = 0;
  /** Gradient ids are document-wide, and a page can carry several phones. */
  function uniqueSvgId(prefix) {
    svgIdCount += 1;
    return 'afinora-' + prefix + '-' + svgIdCount;
  }

  /**
   * The app's icons, on its 22-unit grid (TabIcon.tsx): one line weight and
   * one colour, drawn rather than picked from whatever the system font has.
   * Static markup only — nothing here comes from the page or the locale.
   */
  var ICON_MARKUP = {
    tuner: '<path d="M7 2.5v6a4 4 0 0 0 8 0v-6"/><path d="M11 12.5v8"/>',
    metronome: '<path d="M8.7 3 5.5 19M13.3 3l3.2 16M3.8 19.5h14.4M9.6 17.2l5.6-11.4"/>'
      + '<circle cx="15" cy="7.6" r="2" fill="currentColor" stroke="none"/>',
    scales: '<path d="M2 6.2h18M2 11.2h18M2 16.2h18"/>'
      + '<circle cx="15" cy="6.2" r="2.4" fill="currentColor" stroke="none"/>'
      + '<circle cx="7" cy="11.2" r="2.4" fill="currentColor" stroke="none"/>'
      + '<circle cx="12" cy="16.2" r="2.4" fill="currentColor" stroke="none"/>',
    training: '<path d="M8.4 16.4V4.6l9-1.8v11.8" /><path d="M8.4 4.6l9-1.8" stroke-width="3"/>'
      + '<ellipse cx="6" cy="16.6" rx="2.7" ry="2.2" fill="currentColor" stroke="none"/>'
      + '<ellipse cx="15" cy="14.8" rx="2.7" ry="2.2" fill="currentColor" stroke="none"/>',
    studio: '<circle cx="11" cy="11" r="8.2"/><circle cx="11" cy="11" r="3.9" fill="currentColor" stroke="none"/>',
    settings: '<path d="M3 5.5h16M3 11h16M3 16.5h16"/>'
      + '<circle cx="14.5" cy="5.5" r="2.6" fill="currentColor" stroke="none"/>'
      + '<circle cx="7.5" cy="11" r="2.6" fill="currentColor" stroke="none"/>'
      + '<circle cx="12.5" cy="16.5" r="2.6" fill="currentColor" stroke="none"/>',
    chevron: '<path d="M8.5 4.5l6.5 6.5-6.5 6.5"/>',
    check: '<path d="M5.5 11.4l3.6 3.6 7.4-8"/>',
    play: '<path d="M7 4.2v13.6L18.4 11z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M7.5 5v12M14.5 5v12" stroke-width="3.4"/>',
    stop: '<rect x="5.5" y="5.5" width="11" height="11" rx="1.6" fill="currentColor" stroke="none"/>',
    rewind: '<path d="M4.5 5.5v11"/><path d="M5.6 11l6.4-5.2v10.4zM11.6 11l6.4-5.2v10.4z" fill="currentColor" stroke="none"/>',
    expand: '<path d="M3.5 8V3.5H8M14 3.5h4.5V8M18.5 14v4.5H14M8 18.5H3.5V14"/>'
  };
  function icon(name, sizePx, color, strokeWidth) {
    var holder = el('span', 'display:inline-flex;flex:0 0 auto;width:' + sizePx + 'px;height:'
      + sizePx + 'px;color:' + color);
    holder.innerHTML = '<svg viewBox="0 0 22 22" width="100%" height="100%" fill="none" '
      + 'stroke="currentColor" stroke-width="' + (strokeWidth || 2) + '" stroke-linecap="round" '
      + 'stroke-linejoin="round" aria-hidden="true">' + ICON_MARKUP[name] + '</svg>';
    return holder;
  }

  // -------------------------------------------------- shared app chrome

  /**
   * A screen's column. Every app screen holds the same rule: one row takes
   * the slack and the rest keep their height, and the column is clipped
   * rather than allowed to grow past the glass.
   */
  function screenRoot(rowGap, glow) {
    return el('div', 'position:relative;padding:14px 14px 0;display:flex;flex-direction:column;'
      + 'gap:' + rowGap + 'px;height:100%;box-sizing:border-box;overflow:hidden'
      + (glow ? ';background:' + glow : ''));
  }

  /** The glass button in every header: three sliders, set somewhere different. */
  function settingsButton() {
    var button = surface(el('div', 'flex:0 0 auto;width:28px;height:28px;border-radius:50%;'
      + 'display:flex;align-items:center;justify-content:center'), 'glass');
    add(button, icon('settings', 15, INK, 1.9));
    return button;
  }

  function screenHead(title) {
    var head = el('div', 'flex:0 0 auto;display:flex;align-items:center;'
      + 'justify-content:space-between;gap:10px');
    add(head, el('div', 'min-width:0;font:700 19px/1.1 ' + DISPLAY + ';letter-spacing:-.015em;'
      + 'color:' + INK + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis', title));
    add(head, settingsButton());
    return head;
  }

  /**
   * The bottom bar — RootNavigator.tsx MainTabBar: no box round the tabs, a
   * string across the foot of the screen that fades out before both edges,
   * and a small lit marker riding on it over the tab the player is on.
   * Glyphs, order and labels are the app's; sizes are its dp at the 0.72 the
   * phone is drawn at (2dp string 7dp down, 28 x 12 marker, labels in body
   * semibold 10.5).
   */
  function tabBar(activeRoute) {
    var TABS = [
      ['Tuner', 'tuner', t('tabTune', 'Tune')],
      ['Metronome', 'metronome', t('tabMetronome', 'Metronome')],
      ['ChordsAndScales', 'scales', t('tabScales', 'Scales')],
      ['Training', 'training', t('tabTraining', 'Training')],
      ['Studio', 'studio', t('tabStudio', 'Studio')]
    ];
    var activeTabIndex = 0;
    TABS.forEach(function (tab, tabIndex) { if (tab[0] === activeRoute) activeTabIndex = tabIndex; });

    var bar = el('div', 'position:relative;flex:0 0 auto;margin:auto -14px 0;padding:12px 4px 9px');
    add(bar, el('div', 'position:absolute;left:0;right:0;top:5px;height:1.5px;border-radius:1px;'
      + 'background:linear-gradient(90deg,rgba(217,221,228,0) 0%,rgba(217,221,228,.55) 10%,'
      + 'rgba(217,221,228,.55) 90%,rgba(217,221,228,0) 100%)'));
    // Centred on the string, so the string runs through the middle of it.
    add(bar, el('div', 'position:absolute;top:1.25px;width:20px;height:9px;border-radius:4.5px;'
      + 'left:calc(4px + (100% - 8px) * ' + ((activeTabIndex + 0.5) / TABS.length) + ' - 10px);'
      + 'background:linear-gradient(180deg,rgba(255,255,255,.42) 0%,rgba(255,255,255,0) 100%),' + ACCENT + ';'
      + 'box-shadow:0 0 10px 1px ' + withAlpha(ACCENT, 0.7) + ',inset 0 1px 0 rgba(255,255,255,.55)'));

    var tabRow = add(bar, el('div', 'display:flex'));
    TABS.forEach(function (tab, tabIndex) {
      var tabColor = tabIndex === activeTabIndex ? ACCENT : NEUTRAL_LABEL;
      var cell = add(tabRow, el('div', 'flex:1 1 0;min-width:0;display:flex;flex-direction:column;'
        + 'align-items:center;gap:4px;padding:0 1px'));
      add(cell, icon(tab[1], 16, tabColor, 2));
      add(cell, el('span', 'font:600 ' + fittedFontSize(tab[2], 8.5, 46) + 'px/1 ' + SANS + ';color:' + tabColor + ';white-space:nowrap;'
        + 'max-width:100%;overflow:hidden;text-overflow:ellipsis', tab[2]));
    });
    return bar;
  }

  /**
   * A font size that lets a label fit its width, never below 0.85 of the
   * size asked for — the app's adjustsFontSizeToFit with minimumFontScale
   * 0.85, estimated from the characters instead of measured, so building a
   * screen never has to wait for a layout. A CJK character is about one em
   * wide, anything else about 0.56 of one.
   */
  function fittedFontSize(label, sizePx, widthPx) {
    var widthInEms = 0;
    for (var charIndex = 0; charIndex < label.length; charIndex++) {
      widthInEms += /[\u3000-\u9fff\uff00-\uffef]/.test(label.charAt(charIndex)) ? 1 : 0.56;
    }
    var fittingSize = widthPx / Math.max(widthInEms, 1);
    return Math.max(sizePx * 0.85, Math.min(sizePx, Math.floor(fittingSize * 10) / 10));
  }

  /** A segmented control: a recess, and the selected segment raised out of it. */
  function segmented(parent, labels, selectedIndex, font, extraStyle) {
    var track = add(parent, surface(el('div', 'display:flex;border-radius:10px;padding:2px;'
      + 'min-width:0' + (extraStyle ? ';' + extraStyle : '')), 'well'));
    labels.forEach(function (label, labelIndex) {
      var segment = add(track, el('div', 'flex:1 1 auto;min-width:0;text-align:center;border-radius:8px;'
        + 'padding:5px 6px;font:' + font + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;'
        + 'color:' + (labelIndex === selectedIndex ? ACCENT : INK_DIM)
        + (labelIndex === selectedIndex ? '' : ';border:1px solid transparent'), label));
      if (labelIndex === selectedIndex) surface(segment, 'key');
    });
    return track;
  }

  /** A small mono caption: the tracked uppercase labels the app sets in IBM Plex Mono. */
  function caption(text, extraStyle) {
    return el('div', 'font:400 7.5px/1 ' + MONO + ';letter-spacing:.2em;text-transform:uppercase;'
      + 'color:' + INK_DIM + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis'
      + (extraStyle ? ';' + extraStyle : ''), text);
  }

  // ------------------------------------------------------------- mockups
  //
  // Each builder returns { node, frame(t, beat) }. The builder runs once; frame
  // runs per tick and touches only what moves.

  /**
   * The tuner: one string being wound into tune, then the next one picked.
   *
   * Thresholds and zone colours are the app's own (tunerDisplaySmoothing.ts:
   * 4.5 cents reads as in tune, 19 as close). The residual wobble is what makes
   * it read as a live measurement rather than a slider — wide when the string is
   * far out, calm once it settles.
   *
   * Drawn as the 2.1.0 screen: the note on a disc inside a strobe that turns
   * towards the error and stands still on the note (TunerDial.tsx), the
   * reading as a marker riding a string that swings while it is out and goes
   * still in tune (TunerLivingString.tsx), and the strings as pegs, each under
   * its own wire, wound below 170 Hz (TuningStringRail.tsx, stringGauge.ts).
   */
  function buildTuner(kind) {
    var INSTRUMENTS = {
      guitar: {
        label: t('instGuitar', 'Guitar'), tuning: 'EADGBE',
        strings: [
          { name: 'E', hz: 82.41, oct: 2 }, { name: 'A', hz: 110.0, oct: 2 },
          { name: 'D', hz: 146.83, oct: 3 }, { name: 'G', hz: 196.0, oct: 3 },
          { name: 'B', hz: 246.94, oct: 3 }, { name: 'E', hz: 329.63, oct: 4 }
        ]
      },
      violin: {
        label: t('instViolin', 'Violin'), tuning: 'GDAE',
        strings: [
          { name: 'G', hz: 196.0, oct: 3 }, { name: 'D', hz: 293.66, oct: 4 },
          { name: 'A', hz: 440.0, oct: 4 }, { name: 'E', hz: 659.25, oct: 5 }
        ]
      },
      // The rest are for the instrument pages. Same numbers as the tables on
      // those pages (src/tuners.mjs), in the order the app lists the strings.
      'seven-string': {
        label: t('instSevenString', '7-string guitar'), tuning: 'BEADGBE',
        strings: [
          { name: 'B', hz: 61.74, oct: 1 }, { name: 'E', hz: 82.41, oct: 2 },
          { name: 'A', hz: 110.0, oct: 2 }, { name: 'D', hz: 146.83, oct: 3 },
          { name: 'G', hz: 196.0, oct: 3 }, { name: 'B', hz: 246.94, oct: 3 },
          { name: 'E', hz: 329.63, oct: 4 }
        ]
      },
      viola: {
        label: t('instViola', 'Viola'), tuning: 'CGDA',
        strings: [
          { name: 'C', hz: 130.81, oct: 3 }, { name: 'G', hz: 196.0, oct: 3 },
          { name: 'D', hz: 293.66, oct: 4 }, { name: 'A', hz: 440.0, oct: 4 }
        ]
      },
      cello: {
        label: t('instCello', 'Cello'), tuning: 'CGDA',
        strings: [
          { name: 'C', hz: 65.41, oct: 2 }, { name: 'G', hz: 98.0, oct: 2 },
          { name: 'D', hz: 146.83, oct: 3 }, { name: 'A', hz: 220.0, oct: 3 }
        ]
      },
      mandolin: {
        label: t('instMandolin', 'Mandolin'), tuning: 'GDAE',
        strings: [
          { name: 'G', hz: 196.0, oct: 3 }, { name: 'D', hz: 293.66, oct: 4 },
          { name: 'A', hz: 440.0, oct: 4 }, { name: 'E', hz: 659.25, oct: 5 }
        ]
      },
      banjo: {
        label: t('instBanjo', 'Banjo'), tuning: 'GDGBD',
        strings: [
          { name: 'G', hz: 392.0, oct: 4 }, { name: 'D', hz: 146.83, oct: 3 },
          { name: 'G', hz: 196.0, oct: 3 }, { name: 'B', hz: 246.94, oct: 3 },
          { name: 'D', hz: 293.66, oct: 4 }
        ]
      },
      bass: {
        label: t('instBass', 'Bass'), tuning: 'EADG',
        strings: [
          { name: 'E', hz: 41.2, oct: 1 }, { name: 'A', hz: 55.0, oct: 1 },
          { name: 'D', hz: 73.42, oct: 2 }, { name: 'G', hz: 98.0, oct: 2 }
        ]
      },
      ukulele: {
        label: t('instUkulele', 'Ukulele'), tuning: 'GCEA',
        strings: [
          { name: 'G', hz: 392.0, oct: 4 }, { name: 'C', hz: 261.63, oct: 4 },
          { name: 'E', hz: 329.63, oct: 4 }, { name: 'A', hz: 440.0, oct: 4 }
        ]
      },
      cuatro: {
        label: t('instCuatro', 'Venezuelan cuatro'), tuning: 'ADF♯B',
        strings: [
          { name: 'A', hz: 220.0, oct: 3 }, { name: 'D', hz: 293.66, oct: 4 },
          { name: 'F♯', hz: 369.99, oct: 4 }, { name: 'B', hz: 246.94, oct: 3 }
        ]
      }
    };
    var inst = INSTRUMENTS[kind] || INSTRUMENTS.guitar;
    var STRINGS = inst.strings;
    /*
     * Seconds per string.
     *
     * Was 5.2, which left the needle sitting inside 48-52% for well over two
     * seconds of every cycle — true to a real tuner holding a string in tune,
     * but on a web page it reads as a frozen animation rather than a settled
     * one. Shorter cycle, earlier release and a slightly livelier residual
     * wobble: the gesture is the same, it just does not dwell.
     */
    var CYCLE = 3.6;
    var RELEASE = 0.8;      // where the string is let go and the next is picked
    // Whole cycles, so the string changes exactly when the release ends. The
    // violin starts two strings in, on its A, so it does not open on the same
    // string as a guitar beside it.
    var START_CYCLES = kind === 'violin' ? 2 : 0;
    // A string is confirmed once it has held in tune for a moment; its peg
    // keeps the mark for the rest of the round, as the app's rail does.
    var CONFIRMED_AT = 0.5;

    // TunerDial.tsx geometry, in its own 340-unit design square.
    var DISC_RADIUS = 116;
    var OUTER_STROBE_RADIUS = 160;
    var OUTER_STROBE_TICKS = 72;
    var INNER_STROBE_RADIUS = 136;
    var INNER_STROBE_TICKS = 60;
    var INNER_STROBE_TURN_RATIO = -0.6;
    var STROBE_DEGREES_PER_SECOND_PER_CENT = 1.5;

    // TunerLivingString.tsx: the scale spans 0.42 of the width each side.
    var GAUGE_WIDTH = 240;
    var GAUGE_STRING_Y = 15;
    var GAUGE_MARGIN = 6;
    var SCALE_HALF_SPAN = 0.42 * GAUGE_WIDTH;

    var ZONE_TONES = [IN_TUNE, CLOSE, FAR];

    var root = screenRoot(9);

    // Header: the wordmark with its lit dot, the instrument, Pro and settings.
    var head = add(root, el('div', 'flex:0 0 auto;display:flex;align-items:flex-start;'
      + 'justify-content:space-between;gap:10px'));
    var brand = add(head, el('div', 'display:flex;flex-direction:column;gap:4px;min-width:0'));
    var wordmark = add(brand, el('div', 'display:flex;align-items:flex-end;gap:2px;'
      + 'font:700 21px/1 ' + DISPLAY + ';letter-spacing:-.025em;color:' + INK, 'Afinora'));
    add(wordmark, el('span', 'width:5px;height:5px;border-radius:50%;margin:0 0 3px 1px;'
      + 'background:' + ACCENT + ';box-shadow:0 0 6px ' + ACCENT));
    add(brand, el('div', 'font:600 11px/1 ' + SANS + ';color:' + INK_DIM, inst.label));
    var headRight = add(head, el('div', 'display:flex;align-items:center;gap:9px'));
    add(headRight, el('span', 'font:600 11px/1 ' + MONO + ';color:' + PRO, 'Pro'));
    add(headRight, settingsButton());

    // The tuning, on a pill of glass.
    var tuningPill = add(root, surface(el('div', 'flex:0 0 auto;border-radius:99px;'
      + 'padding:4px 4px 4px 13px;display:flex;align-items:center;gap:9px'), 'glass'));
    add(tuningPill, caption(t('tunerStandard', 'Standard'), 'flex:0 1 auto;min-width:0'));
    add(tuningPill, el('span', 'flex:1 1 auto;min-width:0;font:600 12px/1 ' + MONO
      + ';letter-spacing:.32em;color:' + INK + ';white-space:nowrap;overflow:hidden', inst.tuning));
    var tuningButton = add(tuningPill, el('span', 'flex:0 0 auto;width:22px;height:22px;'
      + 'border-radius:50%;background:' + withAlpha(ACCENT, 0.16) + ';display:flex;'
      + 'align-items:center;justify-content:center'));
    add(tuningButton, icon('chevron', 12, ACCENT, 2.6));

    // The dial: aurora, two strobe rings, the disc, and the face on top.
    var dialArea = add(root, el('div', 'position:relative;flex:1 1 0;min-height:120px'));
    var aurora = add(dialArea, el('div', 'position:absolute;top:-12%;bottom:-12%;left:-14px;right:-14px'));
    var discLightId = uniqueSvgId('disc-light');
    var dialSvg = add(dialArea, svgEl('svg', {
      viewBox: '-170 -170 340 340', 'aria-hidden': 'true',
      style: 'position:absolute;inset:0;width:100%;height:100%;overflow:visible'
    }));
    var dialDefs = add(dialSvg, svgEl('defs'));
    var discLight = add(dialDefs, svgEl('radialGradient', { id: discLightId, cx: '50%', cy: '30%', r: '70%' }));
    add(discLight, svgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.11' }));
    add(discLight, svgEl('stop', { offset: '55%', 'stop-color': '#ffffff', 'stop-opacity': '0.035' }));
    add(discLight, svgEl('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0.01' }));
    function strobeRing(radius, tickCount, tickArc, tickLength, opacity) {
      var circumference = 2 * Math.PI * radius;
      var spacing = circumference / tickCount;
      return add(dialSvg, svgEl('circle', {
        r: String(radius), fill: 'none', 'stroke-width': String(tickLength), opacity: String(opacity),
        'stroke-dasharray': tickArc + ' ' + (spacing - tickArc)
      }));
    }
    var outerStrobe = strobeRing(OUTER_STROBE_RADIUS, OUTER_STROBE_TICKS, 3.4, 10, 0.85);
    var innerStrobe = strobeRing(INNER_STROBE_RADIUS, INNER_STROBE_TICKS, 1.8, 6, 0.45);
    var discTint = add(dialSvg, svgEl('circle', { r: String(DISC_RADIUS), 'fill-opacity': '0.12' }));
    var discFace = add(dialSvg, svgEl('circle', {
      r: String(DISC_RADIUS), fill: 'url(#' + discLightId + ')', 'stroke-width': '3'
    }));

    var face = add(dialArea, el('div', 'position:absolute;inset:0;display:flex;flex-direction:column;'
      + 'align-items:center;justify-content:center;pointer-events:none'));
    var noteRow = add(face, el('div', 'display:flex;align-items:flex-end;margin-top:8px'));
    var noteName = add(noteRow, el('span', 'font:700 64px/.92 ' + DISPLAY + ';letter-spacing:-.03em'));
    var noteOctave = add(noteRow, el('span', 'font:700 20px/1 ' + DISPLAY + ';margin:0 0 3px 2px'));
    var centsText = add(face, el('div', 'font:600 12px/1 ' + MONO + ';margin-top:5px;white-space:nowrap'));
    var verdictRow = add(face, el('div', 'display:flex;align-items:center;gap:5px;margin-top:5px;'
      + 'max-width:116px'));
    var verdictText = add(verdictRow, el('span', 'min-width:0;white-space:nowrap;overflow:hidden;'
      + 'text-overflow:ellipsis'));
    var verdictCheck = add(verdictRow, el('span', 'flex:0 0 auto;width:15px;height:15px;'
      + 'border-radius:50%;display:flex;align-items:center;justify-content:center;background:' + IN_TUNE));
    add(verdictCheck, icon('check', 12, ON_ACCENT, 3));

    // The string the reading rides on, under its two ends' names.
    var gaugeEnds = add(root, el('div', 'flex:0 0 auto;display:flex;justify-content:space-between;gap:8px'));
    add(gaugeEnds, caption('♭ ' + t('tunerFlat', 'Flat')));
    add(gaugeEnds, caption(t('tunerSharp', 'Sharp') + ' ♯'));
    var gauge = add(root, el('div', 'position:relative;flex:0 0 auto;height:34px;margin:-4px -6px 0'));
    var stringTintId = uniqueSvgId('string-tint');
    var gaugeSvg = add(gauge, svgEl('svg', {
      viewBox: '0 0 ' + GAUGE_WIDTH + ' 34', preserveAspectRatio: 'none', 'aria-hidden': 'true',
      style: 'position:absolute;inset:0;width:100%;height:100%;overflow:visible'
    }));
    var stringTint = add(add(gaugeSvg, svgEl('defs')), svgEl('linearGradient', {
      id: stringTintId, x1: '0', x2: '1', y1: '0', y2: '0'
    }));
    // Closest to the note in the middle, amber towards the ends, fading out
    // before the edges like every string in the app.
    [['0%', '#5c4a20', 0], ['7%', '#5c4a20', 0.7], ['24%', '#c9a24a', 0.85], ['42%', IN_TUNE, 0.75],
      ['50%', IN_TUNE, 0.9], ['58%', IN_TUNE, 0.75], ['76%', '#c9a24a', 0.85], ['93%', '#5c4a20', 0.7],
      ['100%', '#5c4a20', 0]].forEach(function (stop) {
      add(stringTint, svgEl('stop', { offset: stop[0], 'stop-color': stop[1], 'stop-opacity': String(stop[2]) }));
    });
    var stringPath = add(gaugeSvg, svgEl('path', {
      fill: 'none', stroke: 'url(#' + stringTintId + ')', 'stroke-width': '2',
      'vector-effect': 'non-scaling-stroke', 'stroke-linecap': 'round'
    }));
    var centreTick = null;
    for (var tickCents = -50; tickCents <= 50; tickCents += 10) {
      var isCentre = tickCents === 0;
      var isEnd = Math.abs(tickCents) === 50;
      var tickX = GAUGE_WIDTH / 2 + (tickCents / 50) * SCALE_HALF_SPAN;
      var tickTop = GAUGE_STRING_Y + 9;
      var tickLine = add(gaugeSvg, svgEl('line', {
        x1: String(tickX), x2: String(tickX), y1: String(tickTop),
        y2: String(tickTop + (isCentre ? 8 : isEnd ? 6 : 4)),
        stroke: isCentre ? STRONG_INK : FAINT_INK, 'stroke-width': isCentre ? '2' : '1.3',
        'vector-effect': 'non-scaling-stroke', 'stroke-linecap': 'round'
      }));
      if (isCentre) centreTick = tickLine;
    }
    var marker = add(gauge, el('div', 'position:absolute;left:50%;top:' + GAUGE_STRING_Y + 'px;'
      + 'width:13px;height:13px;margin:-6.5px 0 0 -6.5px;border-radius:50%;'
      + 'border:1px solid rgba(255,255,255,.45)'));

    // Detected and target, read on one line.
    var readout = add(root, el('div', 'flex:0 0 auto;display:flex;align-items:baseline;'
      + 'justify-content:center;gap:5px;white-space:nowrap;overflow:hidden;margin-top:-2px'));
    function readoutPair(label) {
      add(readout, caption(label, 'font-size:7px;letter-spacing:.16em;flex:0 1 auto;min-width:0'));
      return add(readout, el('span', 'flex:0 0 auto;font:600 10.5px/1 ' + MONO + ';color:' + INK));
    }
    var detectedValue = readoutPair(t('tunerDetected', 'Detected'));
    add(readout, el('span', 'flex:0 0 auto;font:400 8px/1 ' + MONO + ';color:#3b3b3b;margin:0 2px', '•'));
    var targetValue = readoutPair(t('tunerTarget', 'Target'));

    // The pegs, each under its own wire.
    var rail = add(root, el('div', 'flex:0 0 auto;display:flex;gap:4px'));
    var pegs = STRINGS.map(function (tuningString) {
      var column = add(rail, el('div', 'flex:1 1 0;min-width:0;display:flex;flex-direction:column;'
        + 'align-items:center'));
      // stringGauge.ts: thickness falls with the log of the pitch, 4.4dp at
      // 41.2 Hz to 1.1dp at 329.6 Hz.
      var pitchPosition = Math.max(0, Math.min(1, Math.log(tuningString.hz / 41.2) / Math.log(329.6 / 41.2)));
      var wireWidth = Math.max(1, (4.4 - pitchPosition * 3.3) * 0.72);
      add(column, el('div', 'width:' + wireWidth.toFixed(2) + 'px;height:12px;'
        + 'background:' + (tuningString.hz < 170 ? WOUND_WIRE : STEEL_WIRE) + ';opacity:.8'));
      var knob = add(column, surface(el('div', 'position:relative;width:min(30px,100%);aspect-ratio:1;'
        + 'border-radius:50%;display:flex;align-items:center;justify-content:center;'
        + 'font:700 13px/1 ' + DISPLAY + ';color:' + INK), 'knob'));
      knob.textContent = tuningString.name;
      var badge = add(knob, el('span', 'position:absolute;top:-4px;right:-5px;width:12px;height:12px;'
        + 'border-radius:50%;display:flex;align-items:center;justify-content:center;opacity:0;'
        + 'background:' + IN_TUNE + ';box-shadow:0 0 0 2px #050505'));
      add(badge, icon('check', 10, ON_ACCENT, 3.2));
      var hzLabel = add(column, el('div', 'margin-top:5px;font:400 8.5px/1 ' + MONO + ';color:' + INK_DIM,
        String(Math.round(tuningString.hz))));
      return { knob: knob, badge: badge, hzLabel: hzLabel };
    });

    add(root, tabBar('Tuner'));

    function formatCents(cents) {
      var rounded = Math.round(cents);
      if (rounded > 0) return '+' + rounded;
      if (rounded < 0) return '−' + Math.abs(rounded);
      return '0';
    }

    var strobeAngle = 0;
    var previousSecs = null;
    var paintedZone = -1;
    var paintedVerdict = '';
    var paintedStringIndex = -1;
    var paintedRail = '';

    function paintZone(tone) {
      aurora.style.background = 'radial-gradient(closest-side at 50% 50%,' + withAlpha(tone, 0.2)
        + ' 0%,' + withAlpha(tone, 0.07) + ' 55%,' + withAlpha(tone, 0) + ' 100%)';
      outerStrobe.setAttribute('stroke', tone);
      innerStrobe.setAttribute('stroke', tone);
      discTint.setAttribute('fill', tone);
      discFace.setAttribute('stroke', tone);
      discFace.style.filter = 'drop-shadow(0 0 9px ' + withAlpha(tone, 0.75) + ')';
      noteName.style.color = tone;
      noteName.style.textShadow = '0 0 18px ' + withAlpha(tone, 0.55);
      noteOctave.style.color = tone;
      centsText.style.color = tone;
      verdictText.style.color = tone;
      marker.style.background = 'radial-gradient(circle at 38% 30%,rgba(255,255,255,.55) 0%,'
        + 'rgba(255,255,255,0) 60%),' + tone;
      marker.style.boxShadow = '0 0 10px ' + withAlpha(tone, 0.8)
        + ',inset 0 -2px 3px rgba(0,0,0,.28)';
    }

    function frame(secs) {
      var cyclesElapsed = Math.floor(secs / CYCLE) + START_CYCLES;
      var stringIndex = wrap(cyclesElapsed, STRINGS.length);
      var p = (secs % CYCLE) / CYCLE;
      var s = STRINGS[stringIndex];

      var ease = p < 0.62 ? 1 - Math.pow(1 - p / 0.62, 2.4) : 1;
      var cents = -38 * (1 - ease) + Math.sin(secs * 7.5) * (2.4 + 5 * (1 - ease));
      if (p > RELEASE) {
        var out = (p - RELEASE) / (1 - RELEASE);
        cents = cents * (1 - out) - 41 * out;
      }
      var abs = Math.abs(cents);

      var zone = abs <= 4.5 ? 0 : abs <= 19 ? 1 : 2;
      var TONE = ZONE_TONES[zone];
      var detected = s.hz * Math.pow(2, cents / 1200);

      if (zone !== paintedZone) {
        paintedZone = zone;
        paintZone(TONE);
        verdictCheck.style.display = zone === 0 ? 'flex' : 'none';
        centreTick.setAttribute('stroke', zone === 0 ? TONE : STRONG_INK);
      }
      var verdict = zone === 0 ? t('tunerInTune', 'In tune')
        : cents < 0 ? t('tunerTuneUp', 'Tune up') + ' ↑' : t('tunerTuneDown', 'Tune down') + ' ↓';
      if (verdict !== paintedVerdict) {
        paintedVerdict = verdict;
        verdictText.textContent = verdict;
        // adjustsFontSizeToFit, by length: the long ones are the sentences.
        verdictText.style.font = voiceFont(verdict.length > 14 ? 13 : verdict.length > 10 ? 16 : 19);
      }
      if (stringIndex !== paintedStringIndex) {
        paintedStringIndex = stringIndex;
        noteName.textContent = s.name;
        noteOctave.textContent = String(s.oct);
        targetValue.textContent = s.hz.toFixed(1) + ' Hz';
      }
      centsText.textContent = formatCents(cents) + ' ¢';
      detectedValue.textContent = detected.toFixed(1) + ' Hz';

      // The strobe turns towards the error, faster the further off, and
      // stands still on the note.
      var stepSecs = previousSecs === null ? 0 : Math.max(0, Math.min(0.1, secs - previousSecs));
      previousSecs = secs;
      if (zone !== 0) strobeAngle = (strobeAngle + cents * STROBE_DEGREES_PER_SECOND_PER_CENT * stepSecs) % 360;
      outerStrobe.setAttribute('transform', 'rotate(' + strobeAngle.toFixed(2) + ')');
      innerStrobe.setAttribute('transform', 'rotate(' + (strobeAngle * INNER_STROBE_TURN_RATIO).toFixed(2) + ')');

      // The string swings wide while it is out and goes still in tune; the
      // marker rides it, left of the middle while flat.
      var swing = (0.3 + 4.2 * Math.min(1, abs / 30)) * Math.sin(secs * Math.PI * 2 * 6.5);
      stringPath.setAttribute('d', 'M' + GAUGE_MARGIN + ' ' + GAUGE_STRING_Y + ' Q' + (GAUGE_WIDTH / 2) + ' '
        + (GAUGE_STRING_Y + 2 * swing).toFixed(2) + ' ' + (GAUGE_WIDTH - GAUGE_MARGIN) + ' ' + GAUGE_STRING_Y);
      var markerX = GAUGE_WIDTH / 2 + (Math.max(-50, Math.min(50, cents)) / 50) * SCALE_HALF_SPAN;
      var alongString = (markerX - GAUGE_MARGIN) / (GAUGE_WIDTH - 2 * GAUGE_MARGIN);
      marker.style.left = (markerX / GAUGE_WIDTH) * 100 + '%';
      marker.style.top = (GAUGE_STRING_Y + 4 * swing * alongString * (1 - alongString)).toFixed(2) + 'px';

      // The pegs: the live one ringed in the reading's colour, the ones
      // already tuned this round marked.
      var liveConfirmed = p >= CONFIRMED_AT;
      var railKey = stringIndex + ':' + zone + ':' + liveConfirmed;
      if (railKey !== paintedRail) {
        paintedRail = railKey;
        pegs.forEach(function (peg, pegIndex) {
          var isLive = pegIndex === stringIndex;
          var isConfirmed = pegIndex < stringIndex || (isLive && liveConfirmed);
          peg.knob.style.border = isLive ? '2px solid ' + TONE : '';
          peg.knob.style.boxShadow = isLive ? '0 0 12px ' + withAlpha(TONE, 0.35) : '';
          peg.badge.style.opacity = isConfirmed ? '1' : '0';
          peg.hzLabel.style.color = isLive ? INK : INK_DIM;
        });
      }
    }

    return { node: root, frame: frame };
  }

  /**
   * The metronome: four beats of 4/4 at 100 BPM.
   *
   * The 2.1.0 dial (TempoDial.tsx): a disc inside a lit ring, the beats as
   * knobs on the diagonals just outside it, the tempo marking in the accent
   * over the number. Ratios measured off the app's capture: the beats at
   * 44.2% of the wrapper from the centre, the ring at 72.5% of it.
   */
  function buildMetronome() {
    var beats = 4;
    var TEMPO = 100;
    var DIAL_R = 44.2;
    var DOT = 11;

    var root = screenRoot(10, 'radial-gradient(90% 38% at 50% 96%,' + withAlpha(ACCENT, 0.08)
      + ' 0%,' + withAlpha(ACCENT, 0) + ' 100%)');
    add(root, screenHead(t('screenMetronome', 'Metronome')));

    // The dial must be the flexible child: sized by width instead, every child
    // is intrinsic and the column overflows the frame.
    var dialArea = add(root, el('div', 'flex:1 1 0;min-height:96px;display:flex;'
      + 'align-items:center;justify-content:center'));
    var dial = add(dialArea, el('div', 'position:relative;height:100%;max-height:200px;max-width:100%;aspect-ratio:1'));
    var ring = add(dial, surface(el('div', 'position:absolute;inset:13.75%;border-radius:50%;'
      + 'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;'
      + 'overflow:hidden'), 'card'));
    ring.style.border = '2.5px solid ' + ACCENT;
    ring.style.background = 'radial-gradient(circle at 50% 30%,rgba(255,255,255,.08) 0%,'
      + 'rgba(255,255,255,.025) 60%,rgba(255,255,255,.01) 100%),#0d0d0d';
    add(ring, el('div', 'font:500 7.5px/1 ' + MONO + ';letter-spacing:.3em;color:' + ACCENT + ';'
      + 'white-space:nowrap;margin-left:.3em', tempoMarking(TEMPO).toUpperCase()));
    add(ring, el('div', 'font:700 40px/.95 ' + DISPLAY + ';letter-spacing:-.03em;color:' + INK, String(TEMPO)));
    add(ring, el('div', 'font:400 7.5px/1 ' + MONO + ';letter-spacing:.14em;color:' + INK_DIM + ';'
      + 'white-space:nowrap', 'BPM · ♪ = ' + TEMPO));

    var dots = [];
    for (var beatIndex = 0; beatIndex < beats; beatIndex++) {
      var angle = ((beatIndex * 360) / beats - 180 / beats) * (Math.PI / 180);
      dots.push(add(dial, el('div', 'position:absolute;width:' + DOT + '%;height:' + DOT + '%;'
        + 'left:' + (50 + DIAL_R * Math.sin(angle)) + '%;top:' + (50 - DIAL_R * Math.cos(angle)) + '%;'
        + 'border-radius:50%;display:flex;align-items:center;justify-content:center;'
        + 'font:700 11px/1 ' + DISPLAY + ';transform:translate(-50%,-50%)', String(beatIndex + 1))));
    }

    add(root, caption(t('metroHint', 'Tap a beat to accent or silence it'),
      'flex:0 0 auto;text-align:center;font-size:7px;line-height:1.45;white-space:normal'));

    var steps = add(root, el('div', 'flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:6px'));
    function stepKnob(label) {
      add(steps, surface(el('div', 'flex:0 0 auto;width:29px;height:29px;border-radius:50%;'
        + 'display:flex;align-items:center;justify-content:center;font:600 10.5px/1 ' + DISPLAY
        + ';color:' + INK, label), 'knob'));
    }
    stepKnob('−5');
    stepKnob('−1');
    var tapKey = add(steps, surface(el('div', 'flex:0 1 auto;min-width:54px;max-width:76px;height:31px;'
      + 'border-radius:11px;padding:0 6px;display:flex;flex-direction:column;align-items:center;'
      + 'justify-content:center;gap:3px;overflow:hidden'), 'tint'));
    tapKey.style.background = 'linear-gradient(180deg,' + withAlpha(ACCENT, 0.14) + ',' + withAlpha(ACCENT, 0.06) + '),#08110f';
    add(tapKey, el('div', 'font:700 11px/1 ' + DISPLAY + ';color:' + ACCENT + ';text-transform:uppercase;'
      + 'white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis', t('metroTap', 'Tap')));
    add(tapKey, el('div', 'font:400 6px/1 ' + MONO + ';letter-spacing:.18em;text-transform:uppercase;'
      + 'color:' + withAlpha(ACCENT, 0.75) + ';white-space:nowrap', t('metroTapHint', 'Rhythm')));
    stepKnob('+1');
    stepKnob('+5');

    // It is running, so it shows stop.
    var transportRow = add(root, el('div', 'flex:0 0 auto;display:flex;justify-content:center'));
    var transport = add(transportRow, surface(el('div', 'width:44px;height:44px;border-radius:50%;'
      + 'display:flex;align-items:center;justify-content:center'), 'tint-rose'));
    transport.style.background = 'radial-gradient(circle at 50% 35%,#3a1a20 0%,#26130f 100%)';
    add(transport, icon('stop', 18, FAR));

    var panel = add(root, surface(el('div', 'flex:0 0 auto;border-radius:14px;padding:7px;display:flex;'
      + 'flex-direction:column;gap:7px'), 'card'));
    var signatureTrack = add(panel, surface(el('div', 'display:flex;border-radius:10px;padding:2px'), 'well'));
    SIGNATURES.forEach(function (signature) {
      var isSelected = signature === '4/4';
      var cell = add(signatureTrack, el('div', 'flex:1 1 0;min-width:0;text-align:center;border-radius:8px;'
        + 'padding:6px 0;font:600 10px/1 ' + SANS + ';color:' + (isSelected ? ACCENT : INK_DIM)
        + (isSelected ? '' : ';border:1px solid transparent'), signature));
      if (isSelected) surface(cell, 'key');
    });
    // Row labels sit above their chips: a side label steals enough width that
    // the last chip gets clipped.
    function labelledRow(label, chips, font) {
      var group = add(panel, el('div', 'display:flex;flex-direction:column;gap:4px'));
      add(group, caption(label, 'font-size:7px'));
      var chipRow = add(group, el('div', 'display:flex;gap:4px'));
      chips.forEach(function (chipLabel, chipIndex) {
        var chip = add(chipRow, el('div', 'flex:1 1 0;min-width:0;text-align:center;border-radius:99px;'
          + 'padding:5px 0;font:' + font + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;'
          + 'color:' + (chipIndex === 0 ? ACCENT : INK_DIM), chipLabel));
        surface(chip, chipIndex === 0 ? 'tint' : 'glass');
      });
    }
    labelledRow(t('metroSubdivision', 'Subdivision'), SUBDIVISIONS, '12px/1 serif');
    labelledRow(t('metroSound', 'Sound'), CLICK_SOUNDS, '600 9.5px/1 ' + SANS);

    add(root, tabBar('Metronome'));

    var paintedBeat = -1;
    function frame(secs) {
      var bTime = secs * (TEMPO / 60);         // the screen runs at 100 BPM
      var active = Math.floor(bTime) % beats;
      var pulse = 1 - (bTime % 1);            // 1 on the click, 0 just before the next

      ring.style.boxShadow = '0 0 ' + (8 + pulse * 22) + 'px ' + withAlpha(ACCENT, 0.12 + pulse * 0.3)
        + ',inset 0 0 0 1px rgba(255,255,255,.06)';

      if (active !== paintedBeat) {
        paintedBeat = active;
        dots.forEach(function (dot, dotIndex) {
          var on = dotIndex === active;
          var accent = dotIndex === 0;          // beat one is the accented one
          surface(dot, on && accent ? 'solid' : 'knob');
          dot.style.color = on && accent ? ON_ACCENT : on ? ACCENT : INK;
          dot.style.borderColor = on && !accent ? ACCENT : '';
        });
      }
      var activeDot = dots[active];
      activeDot.style.transform = 'translate(-50%,-50%) scale(' + (1 + pulse * 0.12) + ')';
      activeDot.style.boxShadow = '0 0 ' + (8 + pulse * 12) + 'px ' + withAlpha(ACCENT, 0.35 + pulse * 0.35);
      dots.forEach(function (dot, dotIndex) {
        if (dotIndex === active) return;
        dot.style.transform = 'translate(-50%,-50%)';
        dot.style.boxShadow = '';
      });
    }

    return { node: root, frame: frame };
  }

  /**
   * Chords and scales: C Phrygian walked up the neck.
   *
   * Every note takes the colour of its string from the app's laneInkColors
   * ramp. A player learns that ramp once, so it has to mean the same thing here
   * as it does in the app.
   */
  function buildFretboard() {
    var ROWS = [
      { lane: 5, pitch: 'E4', notes: [[1, 'F'], [3, 'G'], [4, 'A♭'], [6, 'B♭']] },
      { lane: 4, pitch: 'B3', notes: [[1, 'C'], [2, 'D♭'], [4, 'E♭'], [6, 'F']] },
      { lane: 3, pitch: 'G3', notes: [[0, 'G'], [1, 'A♭'], [3, 'B♭'], [5, 'C'], [6, 'D♭']] },
      { lane: 2, pitch: 'D3', notes: [[1, 'E♭'], [3, 'F'], [5, 'G'], [6, 'A♭']] },
      { lane: 1, pitch: 'A2', notes: [[1, 'B♭'], [3, 'C'], [4, 'D♭'], [6, 'E♭']] },
      { lane: 0, pitch: 'E2', notes: [[1, 'F'], [3, 'G'], [4, 'A♭'], [6, 'B♭']] }
    ];
    var FRETS = 7;
    var NOTE_SURFACE = '#1b1e25';           // fretboardNoteSurface
    var SEQ = [];
    for (var r = ROWS.length - 1; r >= 0; r--) {
      for (var n = 0; n < ROWS[r].notes.length; n++) SEQ.push([r, n]);
    }

    var root = screenRoot(9);
    add(root, screenHead(t('screenScales', 'Chords & Scales')));

    // Scales or chords, and the instrument and tuning they are drawn for.
    var modeRow = add(root, el('div', 'flex:0 0 auto;display:flex;align-items:center;gap:5px'));
    segmented(modeRow, [t('scalesTab', 'Scales'), t('chordsTab', 'Chords')], 0,
      '600 10px/1 ' + SANS, 'flex:1 1 auto');
    function dropdown(label) {
      var pill = add(modeRow, surface(el('div', 'flex:0 1 auto;min-width:0;border-radius:99px;'
        + 'padding:6px 6px;display:flex;align-items:center;justify-content:center;gap:3px'), 'glass'));
      add(pill, el('span', 'min-width:0;font:600 9px/1 ' + SANS + ';color:' + INK + ';white-space:nowrap;'
        + 'overflow:hidden;text-overflow:ellipsis', label));
      add(pill, el('span', 'flex:0 0 auto;font:5px/1 ' + SANS + ';color:' + INK_DIM, '▼'));
    }
    // The app has a tuning dropdown beside this one; at the size the phone is
    // drawn, three controls on the row leave none of them readable.
    dropdown(t('instGuitar', 'Guitar'));

    // The selection, on a card lit in the accent.
    var card = add(root, el('div', 'flex:0 0 auto;display:flex;align-items:center;gap:10px;'
      + 'border-radius:12px;padding:8px 8px 8px 12px;border:1px solid ' + withAlpha(ACCENT, 0.42) + ';'
      + 'background:linear-gradient(120deg,' + withAlpha(ACCENT, 0.2) + ' 0%,' + withAlpha(ACCENT, 0.07) + ' 100%);'
      + 'box-shadow:inset 0 1px 0 rgba(255,255,255,.1)'));
    add(card, el('div', 'font:700 21px/1 ' + DISPLAY + ';color:' + INK, 'C'));
    add(card, el('div', 'align-self:stretch;width:1px;background:rgba(255,255,255,.12)'));
    var cardMid = add(card, el('div', 'flex:1;min-width:0;display:flex;flex-direction:column;gap:5px'));
    add(cardMid, el('div', 'font:700 12.5px/1 ' + DISPLAY + ';color:' + INK, 'Phrygian'));
    add(cardMid, el('div', 'font:400 8px/1 ' + MONO + ';color:' + INK_DIM + ';white-space:nowrap;'
      + 'overflow:hidden;text-overflow:ellipsis',
      t('scaleDegrees', '7 notes') + ' · R ♭2 ♭3 4 5 ♭6 ♭7'));
    var playButton = add(card, surface(el('div', 'flex:0 0 auto;width:28px;height:28px;border-radius:50%;'
      + 'display:flex;align-items:center;justify-content:center'), 'solid'));
    add(playButton, icon('play', 13, ON_ACCENT));

    // The root, as a row of knobs running off both edges.
    add(root, caption(t('scalesRoot', 'Root'), 'flex:0 0 auto;margin-bottom:-4px'));
    var rootRow = add(root, el('div', 'flex:0 0 auto;display:flex;gap:5px;margin:0 -14px;padding:0 0 0 6px;'
      + 'overflow:hidden'));
    ['G', 'A♭', 'A', 'B♭', 'B', 'C', 'D♭', 'D', 'E♭'].forEach(function (rootName) {
      var isSelected = rootName === 'C';
      var knob = add(rootRow, el('div', 'flex:0 0 auto;width:26px;height:26px;border-radius:50%;'
        + 'display:flex;align-items:center;justify-content:center;font:600 10px/1 ' + DISPLAY
        + ';color:' + (isSelected ? ACCENT : INK), rootName));
      surface(knob, isSelected ? 'tint' : 'knob');
    });

    var fbRow = add(root, el('div', 'flex:0 0 auto;display:flex;align-items:center;'
      + 'justify-content:space-between;gap:8px'));
    add(fbRow, caption(t('fretboard', 'Fretboard'), 'min-width:0'));
    var fbRight = add(fbRow, el('div', 'flex:0 0 auto;display:flex;align-items:center;gap:5px'));
    segmented(fbRight, [t('notesTab', 'Notes'), t('degreesTab', 'Degrees')], 0, '600 9.5px/1 ' + SANS, 'flex:0 0 auto');
    var expandKnob = add(fbRight, surface(el('div', 'flex:0 0 auto;width:24px;height:24px;border-radius:50%;'
      + 'display:flex;align-items:center;justify-content:center'), 'knob'));
    add(expandKnob, icon('expand', 12, INK, 2.2));

    // The board: the one elastic row on the screen.
    var board = add(root, surface(el('div', 'flex:1 1 0;min-height:0;border-radius:12px;padding:8px;'
      + 'display:flex;flex-direction:column;gap:6px'), 'card'));
    var boardHead = add(board, el('div', 'display:flex;align-items:baseline;justify-content:space-between;gap:8px'));
    add(boardHead, el('div', 'flex:0 0 auto;font:700 10px/1 ' + DISPLAY + ';color:' + INK,
      t('scaleNotesTitle', 'Notes of the scale')));
    add(boardHead, caption('C Phrygian · 24 ' + t('frets', 'frets'), 'font-size:6px;letter-spacing:.14em;min-width:0'));
    var neck = add(board, surface(el('div', 'position:relative;flex:1;min-height:0;border-radius:9px;'
      + 'padding:6px 8px 4px 4px;display:flex;gap:4px'), 'well'));
    neck.style.background = '#151110';      // fretboardSurface
    var pitchColumn = add(neck, el('div', 'position:relative;flex:0 0 13px;margin-bottom:12px'));
    var grid = add(neck, el('div', 'position:relative;flex:1;min-width:0'));

    for (var fr = 0; fr < FRETS; fr++) {
      add(grid, el('div', 'position:absolute;top:0;bottom:12px;left:'
        + ((fr + 1) / FRETS) * 100 + '%;width:' + (fr === 0 ? '2.5px' : '1px')
        + ';background:' + (fr === 0 ? '#e8e2d4' : '#4a4238')));
    }
    ROWS.forEach(function (row, rowIndex) {
      var rowTop = ((rowIndex + 0.5) / ROWS.length) * 86 + '%';
      add(grid, el('div', 'position:absolute;left:0;right:0;top:' + rowTop + ';height:1.5px;'
        + 'background:#b8a678;opacity:.75'));
      add(pitchColumn, el('div', 'position:absolute;left:0;top:' + rowTop + ';transform:translateY(-50%);'
        + 'font:400 7px/1 ' + MONO + ';color:' + LANE_INK[row.lane], row.pitch));
    });

    var noteNodes = [];
    ROWS.forEach(function (row, ri) {
      row.notes.forEach(function (note, ni) {
        var col = LANE_INK[row.lane];
        var tonic = note[1] === 'C';
        var node = add(grid, el('div', 'position:absolute;left:'
          + ((note[0] + 0.5) / FRETS) * 100 + '%;top:' + ((ri + 0.5) / ROWS.length) * 86 + '%;'
          + 'transform:translate(-50%,-50%);width:17px;height:17px;border-radius:50%;'
          + 'border:1.5px solid ' + col + ';background:' + (tonic ? col : NOTE_SURFACE)
          + ';color:' + (tonic ? '#141110' : col) + ';display:flex;align-items:center;'
          + 'justify-content:center;font:600 7.5px/1 ' + MONO + ';transition:transform .12s ease',
          note[1]));
        noteNodes.push({ node: node, ri: ri, ni: ni, col: col, tonic: tonic });
      });
    });

    var numbers = add(grid, el('div', 'position:absolute;left:0;right:0;bottom:0;display:flex'));
    for (var f2 = 0; f2 < FRETS; f2++) {
      add(numbers, el('div', 'flex:1 1 0;text-align:center;font:400 7.5px/1 ' + MONO
        + ';color:#6b6d75', String(f2)));
    }

    var legend = add(board, el('div', 'display:flex;gap:12px;flex-wrap:nowrap;overflow:hidden'));
    function legendItem(swatch, text) {
      var item = add(legend, el('div', 'display:flex;align-items:center;gap:5px;min-width:0'));
      add(item, el('span', 'flex:0 0 auto;' + swatch));
      add(item, caption(text, 'font-size:6.5px;letter-spacing:.14em'));
    }
    legendItem('width:8px;height:8px;border-radius:50%;background:#8fbf5a', t('tonic', 'Tonic'));
    legendItem('width:8px;height:8px;border-radius:50%;border:1.5px solid #a682d8',
      t('colourIsString', 'Colour = string'));

    add(root, tabBar('ChordsAndScales'));

    var lastStep = -1;
    function frame(secs, beat) {
      var step = wrap(beat * 2, SEQ.length);
      if (step === lastStep) return;
      lastStep = step;
      var playing = SEQ[step];
      noteNodes.forEach(function (n) {
        var on = n.ri === playing[0] && n.ni === playing[1];
        n.node.style.transform = 'translate(-50%,-50%) scale(' + (on ? 1.28 : 1) + ')';
        n.node.style.background = on ? '#fafaf9' : n.tonic ? n.col : NOTE_SURFACE;
        n.node.style.color = on || n.tonic ? '#141110' : n.col;
        n.node.style.boxShadow = on ? '0 0 14px ' + n.col : 'none';
      });
    }

    return { node: root, frame: frame };
  }

  /**
   * Studio: a marked section looping under a playhead.
   *
   * A is in-tune green and B is far rose — the same pair the app uses for
   * section markers — and the record button is the rose one, breathing because
   * a take is armed.
   */
  function buildStudio() {
    var A = 0.27, B = 0.74;
    var BARS = 54;
    var TRACK_SECONDS = 470;
    function clock(m) {
      var total = Math.round(TRACK_SECONDS * m);
      return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
    }

    // StudioScreen.tsx's rule, and the reason this screen holds together: every
    // row has a fixed height except one, which takes the slack. Two elastic
    // rows, or a row of chips allowed to wrap, and the column grows past the
    // frame — which on a page reads as the whole screen printed on top of
    // itself.
    var root = screenRoot(9, 'radial-gradient(90% 34% at 50% 86%,' + withAlpha(ACCENT, 0.07)
      + ' 0%,' + withAlpha(ACCENT, 0) + ' 100%)');
    add(root, screenHead(t('screenStudio', 'Studio')));

    // The capture card, and the one elastic row on the screen.
    var captureCard = add(root, surface(el('div', 'flex:1 1 0;min-height:66px;border-radius:14px;'
      + 'padding:7px;display:flex;flex-direction:column'), 'card'));
    segmented(captureCard, [t('audioChip', 'Audio'), t('videoChip', 'Video')], 0,
      '600 10px/1 ' + SANS, 'align-self:flex-start;width:52%');
    var meterArea = add(captureCard, el('div', 'flex:1;display:flex;flex-direction:column;'
      + 'align-items:center;justify-content:center;gap:9px'));
    var meterRow = add(meterArea, el('div', 'display:flex;align-items:center;gap:4px;height:8px'));
    var levelBars = [];
    for (var levelIndex = 0; levelIndex < 9; levelIndex++) {
      levelBars.push(add(meterRow, el('span', 'width:14px;height:3px;border-radius:2px;background:' + ACCENT)));
    }
    add(meterArea, caption(t('inputLevel', 'Input level'), 'font-size:7px;letter-spacing:.24em'));

    // The backing track, its section marked.
    var trackCard = add(root, surface(el('div', 'flex:0 0 auto;border-radius:14px;padding:8px 8px 7px;'
      + 'display:flex;flex-direction:column;gap:7px'), 'card'));
    var trackHead = add(trackCard, el('div', 'display:flex;align-items:center;gap:6px'));
    var pauseKnob = add(trackHead, surface(el('div', 'flex:0 0 auto;width:23px;height:23px;border-radius:50%;'
      + 'display:flex;align-items:center;justify-content:center'), 'tint'));
    add(pauseKnob, icon('pause', 11, ACCENT));
    var stopKnob = add(trackHead, surface(el('div', 'flex:0 0 auto;width:23px;height:23px;border-radius:50%;'
      + 'display:flex;align-items:center;justify-content:center'), 'knob'));
    add(stopKnob, icon('stop', 10, INK));
    var trackTitle = add(trackHead, el('div', 'flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;'
      + 'margin-left:2px'));
    add(trackTitle, el('div', 'font:700 11px/1 ' + DISPLAY + ';color:' + INK + ';white-space:nowrap;'
      + 'overflow:hidden;text-overflow:ellipsis', 'Slow Blues in A'));
    add(trackTitle, caption(t('backingTrack', 'Backing track'), 'font-size:6px;letter-spacing:.14em'));
    add(trackHead, el('div', 'flex:0 0 auto;font:600 9.5px/1 ' + SANS + ';color:' + ACCENT,
      t('studioChange', 'Change')));

    // Low floor on purpose, the same reasoning as the app's viewer: the limit
    // is not how small a waveform is still useful, but how small it has to get
    // before it pushes a control off the screen.
    var wave = add(trackCard, el('div', 'position:relative;height:46px;margin:4px 0 2px'));
    add(wave, el('div', 'position:absolute;top:2px;bottom:0;left:' + A * 100 + '%;width:' + (B - A) * 100 + '%;'
      + 'border-top:1px solid ' + withAlpha(ACCENT, 0.4) + ';border-bottom:1px solid ' + withAlpha(ACCENT, 0.4)));
    var barRow = add(wave, el('div', 'position:absolute;top:5px;bottom:1px;left:0;right:0;display:flex;'
      + 'align-items:flex-end;gap:1.5px'));
    var bars = [];
    for (var barIndex = 0; barIndex < BARS; barIndex++) {
      var along = barIndex / BARS;
      var amp = 0.3 + Math.abs(Math.sin(barIndex * 1.7)) * 0.5 + Math.abs(Math.sin(barIndex * 0.41)) * 0.2;
      var barNode = add(barRow, el('span', 'flex:1 1 0;height:' + Math.round(amp * 100)
        + '%;border-radius:1px;background:#14171b'));
      bars.push({ node: barNode, f: along, inSection: along >= A && along <= B });
    }
    add(wave, el('div', 'position:absolute;top:-2px;bottom:-6px;left:' + A * 100 + '%;width:1.5px;background:' + IN_TUNE));
    add(wave, el('div', 'position:absolute;top:-7px;left:' + A * 100 + '%;transform:translateX(-50%);'
      + 'background:' + IN_TUNE + ';color:#141110;border-radius:4px;padding:2px 4px;font:700 7.5px/1 ' + MONO, 'A'));
    add(wave, el('div', 'position:absolute;top:-7px;bottom:0;left:' + B * 100 + '%;width:1.5px;background:' + FAR));
    add(wave, el('div', 'position:absolute;bottom:-6px;left:' + B * 100 + '%;transform:translateX(-50%);'
      + 'background:' + FAR + ';color:#141110;border-radius:4px;padding:2px 4px;font:700 7.5px/1 ' + MONO, 'B'));
    var playhead = add(wave, el('div', 'position:absolute;top:3px;bottom:-1px;left:0;width:1.5px;'
      + 'margin-left:-.75px;background:' + INK));
    add(playhead, el('div', 'position:absolute;top:50%;left:50%;width:8px;height:15px;'
      + 'transform:translate(-50%,-50%);border-radius:5px;background:' + INK + ';'
      + 'box-shadow:0 0 0 1.5px #0d0d0d,0 0 8px rgba(250,250,249,.45)'));

    var times = add(trackCard, el('div', 'display:flex;align-items:flex-end;justify-content:space-between;gap:6px'));
    function sectionEnd(letter, position, color) {
      var end = add(times, el('div', 'flex:0 0 auto;display:flex;align-items:center;gap:4px;'
        + 'font:400 8.5px/1 ' + MONO + ';color:' + color));
      add(end, el('span', 'width:6px;height:6px;border-radius:2px;background:' + color));
      end.appendChild(document.createTextNode(letter + ' ' + clock(position)));
    }
    sectionEnd('A', A, IN_TUNE);
    var timesMid = add(times, el('div', 'flex:0 1 auto;min-width:0;display:flex;flex-direction:column;'
      + 'align-items:center;gap:4px'));
    var now = add(timesMid, el('span', 'font:600 11.5px/1 ' + MONO + ';color:' + INK + ';white-space:nowrap'));
    add(timesMid, el('span', 'font:600 7.5px/1 ' + MONO + ';letter-spacing:.06em;text-transform:uppercase;'
      + 'color:' + ACCENT + ';white-space:nowrap', t('studioSection', 'Section') + ' ' + clock(B - A)));
    sectionEnd('B', B, FAR);

    // The practice controls: speed, loop and auto-save on one row that never
    // wraps, and the speed-up per lap under them.
    function stepper(parent, valueText) {
      var pill = add(parent, surface(el('div', 'flex:0 0 auto;border-radius:99px;padding:5px 7px;'
        + 'display:flex;align-items:center;gap:6px;font:600 9.5px/1 ' + SANS), 'tint'));
      add(pill, el('span', 'color:' + ACCENT, '−'));
      add(pill, el('span', 'color:' + ACCENT + ';min-width:24px;text-align:center', valueText));
      add(pill, el('span', 'color:' + ACCENT, '+'));
      return pill;
    }
    var practiceRow = add(root, el('div', 'flex:0 0 auto;display:flex;gap:5px;overflow:hidden'));
    stepper(practiceRow, '100%');
    add(practiceRow, surface(el('div', 'flex:0 0 auto;border-radius:99px;padding:5px 8px;'
      + 'font:600 9.5px/1 ' + SANS + ';color:' + ACCENT + ';white-space:nowrap', t('loopChip', 'Loop')), 'tint'));
    add(practiceRow, surface(el('div', 'flex:1 1 auto;min-width:0;border-radius:99px;padding:5px 6px;'
      + 'text-align:center;font:600 9.5px/1 ' + SANS + ';color:' + INK_DIM + ';white-space:nowrap;'
      + 'overflow:hidden;text-overflow:ellipsis', t('autosaveChip', 'Auto-save')), 'glass'));
    var rampRow = add(root, el('div', 'flex:0 0 auto;display:flex;align-items:center;gap:8px;overflow:hidden'));
    stepper(rampRow, '+5%');
    add(rampRow, el('span', 'min-width:0;font:400 8.5px/1 ' + MONO + ';color:' + INK_DIM + ';white-space:nowrap;'
      + 'overflow:hidden;text-overflow:ellipsis', t('studioSpeedRamp', 'Speed-up per loop')));

    // Back to A, record, full screen.
    var transport = add(root, el('div', 'flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:20px'));
    var rewindKnob = add(transport, surface(el('div', 'width:30px;height:30px;border-radius:50%;display:flex;'
      + 'align-items:center;justify-content:center'), 'knob'));
    add(rewindKnob, icon('rewind', 13, INK));
    var recOuter = add(transport, surface(el('div', 'width:46px;height:46px;border-radius:50%;display:flex;'
      + 'align-items:center;justify-content:center'), 'knob'));
    var rec = add(recOuter, el('div', 'width:24px;height:24px;border-radius:50%;background:' + FAR));
    var fullKnob = add(transport, surface(el('div', 'width:30px;height:30px;border-radius:50%;display:flex;'
      + 'align-items:center;justify-content:center'), 'knob'));
    fullKnob.style.borderColor = withAlpha(ACCENT, 0.25);
    add(fullKnob, icon('expand', 12, withAlpha(ACCENT, 0.8), 2.2));

    add(root, tabBar('Studio'));

    function frame(secs) {
      var pos = A + ((secs / 9) % 1) * (B - A);
      bars.forEach(function (bar) {
        var played = bar.inSection && bar.f <= pos;
        bar.node.style.background = played ? ACCENT : bar.inSection ? '#103a31' : '#14171b';
      });
      playhead.style.left = pos * 100 + '%';
      now.textContent = clock(pos) + ' / ' + clock(1);
      levelBars.forEach(function (bar, barPosition) {
        var level = Math.abs(Math.sin(secs * 3.1 + barPosition * 0.55)) * 0.75 + 0.25;
        var centreWeight = 1 - Math.abs(barPosition - 4) / 6;
        bar.style.height = (2 + level * centreWeight * 4).toFixed(1) + 'px';
        bar.style.opacity = String(0.4 + level * 0.6);
      });
      var breath = Math.abs(Math.sin(secs * 1.6));
      rec.style.transform = 'scale(' + (1 + breath * 0.08) + ')';
      rec.style.boxShadow = '0 0 ' + (8 + breath * 14) + 'px ' + withAlpha(FAR, 0.55);
    }

    return { node: root, frame: frame };
  }

  /** The note highway: notes travel right to left through one fixed cursor. */
  function buildHighway(opts) {
    /*
      Compact mode is the same drawing at card size: four lanes instead of six
      so the strings do not merge, smaller type, notes closer together so
      several are on screen at once, and no shouted verdict — there is no room
      for a word that size, and the border colour already carries it.
    */
    var compact = !!(opts && opts.compact);
    var lanes = compact ? 4 : LANES;
    var perBeat = compact ? 15 : PCT_PER_BEAT;
    var top = compact ? 14 : 22;
    var band = compact ? 72 : 56;

    var root = el('div', 'position:relative;width:100%;overflow:hidden;background:#0b1613;'
      + 'height:' + (compact ? '118px;border-radius:11px;border:1px solid #1c1d22'
                             : 'clamp(180px,22vw,260px)'));
    root.setAttribute('role', 'img');
    root.setAttribute('aria-label', t('highwayAlt',
      "Afinora's note highway: notes travel along the neck and each one is graded as it crosses the cursor"));

    add(root, el('div', 'position:absolute;inset:0;background:linear-gradient(#0b1613,#123128)'));
    add(root, el('div', 'position:absolute;left:0;right:0;top:' + top + '%;height:' + band + '%;'
      + 'background:linear-gradient(' + NECK.join(',') + ');'
      + 'border-top:1px solid #54412a;border-bottom:1px solid #54412a'));

    var barLines = [];
    for (var b = 0; b <= TOTAL; b += 4) {
      barLines.push({
        beat: b,
        node: add(root, el('div', 'position:absolute;top:' + top + '%;height:' + band + '%;'
          + 'width:1px;background:rgba(255,180,84,.32)'))
      });
    }

    for (var l = 0; l < lanes; l++) {
      add(root, el('div', 'position:absolute;left:0;right:0;top:calc(' + top + '% + '
        + ((l + 0.5) * band) / lanes + '%);height:' + (l < lanes / 2 ? '2px' : '1px')
        + ';background:' + (l < lanes / 2 ? '#b08d52' : '#cfc9bb')
        + ';box-shadow:0 1px 2px rgba(0,0,0,.4)'));
    }

    var notes = [];
    for (var i = 0; i < TOTAL; i++) {
      var lane = (i * 5) % lanes;
      var finger = PATTERN[i % PATTERN.length];
      var node = add(root, el('div', 'position:absolute;top:calc(' + top + '% + '
        + ((lane + 0.5) * band) / lanes + '%);transform:translate(-50%,-50%);'
        + 'min-width:' + (compact ? '19px' : '26px') + ';'
        + 'padding:' + (compact ? '2px 5px' : '3px 7px') + ';'
        + 'border-radius:' + (compact ? '5px' : '7px') + ';text-align:center;'
        + 'font:600 ' + (compact ? '10px' : '13px') + '/1 ' + MONO, String(5 + finger)));
      notes.push({ node: node, index: i, finger: finger, verdict: VERDICTS[i % VERDICTS.length] });
    }

    add(root, el('div', 'position:absolute;top:' + (compact ? 6 : 12) + '%;'
      + 'bottom:' + (compact ? 6 : 12) + '%;left:' + CURSOR + '%;width:2px;'
      + 'background:#fff8ea;box-shadow:0 0 12px rgba(255,248,234,.7)'));

    // No room for a shouted verdict at card size, and the note's own border
    // already says the same thing.
    var shout = add(root, el('div', 'position:absolute;left:' + CURSOR + '%;top:4%;'
      + 'font:700 clamp(18px,2.4vw,30px)/1 ' + DISPLAY + ';letter-spacing:-.02em;'
      + 'text-shadow:0 2px 18px rgba(0,0,0,.85);white-space:nowrap;opacity:0;'
      + 'display:' + (compact ? 'none' : 'block')));

    var ticks = [];
    for (var k = 0; k <= TOTAL; k++) {
      ticks.push({
        beat: k,
        node: add(root, el('div', 'position:absolute;bottom:' + (compact ? '5px' : '10px')
          + ';width:' + (compact ? '2px' : '3px') + ';border-radius:2px;'
          + 'height:' + (k % 4 === 0 ? (compact ? '8px' : '14px') : (compact ? '5px' : '8px'))
          + ';background:' + (k % 4 === 0 ? '#ffb454' : FINGER[k % FINGER.length])
          + ';opacity:' + (k % 4 === 0 ? '.95' : '.65')))
      });
    }

    var SHOUT = [t('shoutPerfect', 'PERFECT!'), t('shoutGood', 'GOOD!'), t('shoutMiss', 'MISS!')];

    function place(node, x) {
      if (x < -8 || x > 108) {
        node.style.display = 'none';
        return false;
      }
      node.style.display = '';
      node.style.left = x + '%';
      return true;
    }

    function frame(secs, beat) {
      var phase = beat % TOTAL;

      barLines.forEach(function (bar) {
        place(bar.node, CURSOR + (bar.beat - phase) * perBeat);
      });
      ticks.forEach(function (tick) {
        place(tick.node, CURSOR + (tick.beat - phase) * perBeat);
      });

      notes.forEach(function (note) {
        var x = CURSOR + (note.index - phase) * perBeat;
        if (!place(note.node, x)) return;
        var passed = x < CURSOR - 0.6;
        var tone = VERDICT[note.verdict];
        var missed = passed && note.verdict === 2;
        var s = note.node.style;
        s.background = missed ? '#25100d' : FINGER[note.finger];
        s.color = missed ? tone : '#141110';
        s.border = passed ? '2px solid ' + tone : '1px solid rgba(255,255,255,.35)';
        s.boxShadow = passed ? '0 0 14px ' + tone + '66' : '0 2px 6px rgba(0,0,0,.35)';
      });

      var justPassed = Math.floor(phase);
      var p = phase - justPassed;
      if (p < 0.7) {
        var vi = VERDICTS[justPassed % VERDICTS.length];
        shout.textContent = SHOUT[vi];
        shout.style.color = VERDICT[vi];
        shout.style.opacity = String(Math.max(0, 1 - p / 0.7));
        shout.style.transform = 'translate(-50%,0) scale(' + (1 + p * 0.3) + ')';
      } else {
        shout.style.opacity = '0';
      }
    }

    return { node: root, frame: frame };
  }

  /**
   * The hero field: six strings, vibrating.
   *
   * The app's own string ramp, each lane bowed by its own slow sine so the set
   * never lines up. Not a photograph and not pretending to be one — it is the
   * thing the whole app listens to, drawn as itself.
   */
  function buildStringField() {
    var root = el('div', 'position:absolute;inset:0;overflow:hidden');
    root.setAttribute('aria-hidden', 'true');
    add(root, el('div', 'position:absolute;inset:0;background:'
      + 'radial-gradient(120% 90% at 18% 40%,#10231d 0%,#06130f 45%,#050505 100%)'));

    // The strings get their own layer so a stylesheet can move them without
    // taking the ground with them. On a phone the copy runs the full width of
    // the section and these horizontal lines cross straight through it, which
    // reads as struck-out text rather than as a background; site.css drops this
    // layer to the lower part of the hero, behind the phone, where it is
    // scenery again. The gradient above stays where it is.
    // No inline inset here on purpose: an inline style beats the stylesheet,
    // and site.css needs to be able to move this layer on a phone.
    var strings = add(root, el('div'));
    strings.className = 'string-field';

    var lanes = [];
    for (var l = 0; l < 6; l++) {
      var top = 14 + l * 13.5;
      var thick = l < 3 ? 2.5 - l * 0.4 : 1.4 - (l - 3) * 0.15;
      var line = add(strings, el('div', 'position:absolute;left:-4%;right:-4%;top:' + top + '%;'
        + 'height:' + thick + 'px;background:' + LANE_INK[l] + ';opacity:.28;filter:blur(.3px)'));
      var glow = add(strings, el('div', 'position:absolute;top:' + top + '%;width:13%;'
        + 'height:' + (thick + 2) + 'px;border-radius:99px;background:' + LANE_INK[l]
        + ';opacity:.5;filter:blur(4px)'));
      lanes.push({
        line: line, glow: glow,
        amp: 5 + l * 1.1, speed: 0.9 + l * 0.17, phase: l * 1.7, drift: 7 + l * 2.3
      });
    }

    var w1 = add(root, el('div', 'position:absolute;top:10%;width:46%;height:70%;'
      + 'border-radius:50%;background:radial-gradient(closest-side,rgba(52,211,153,.13),rgba(52,211,153,0))'));
    var w2 = add(root, el('div', 'position:absolute;bottom:-10%;width:38%;height:60%;'
      + 'border-radius:50%;background:radial-gradient(closest-side,rgba(45,212,191,.1),rgba(45,212,191,0))'));

    function frame(secs) {
      lanes.forEach(function (lane) {
        var y = Math.sin(secs * lane.speed + lane.phase) * lane.amp;
        lane.line.style.transform = 'translateY(' + y.toFixed(2) + 'px)';
        lane.glow.style.left = (((secs * lane.drift) % 132) - 16) + '%';
        lane.glow.style.transform = 'translateY(' + (y - 1).toFixed(2) + 'px)';
      });
      w1.style.left = (20 + Math.sin(secs * 0.18) * 14) + '%';
      w2.style.right = (8 + Math.cos(secs * 0.13) * 10) + '%';
    }

    return { node: root, frame: frame };
  }

  /**
   * The three signal paths of "how it listens".
   *
   * A stock photo of a guitar would decorate this section; a diagram explains
   * it. Each one shows what actually reaches the detector: air, a wire, or
   * nothing leaving the device at all.
   */
  function buildListen(kind) {
    var root = el('div', 'position:absolute;inset:0;overflow:hidden');
    root.setAttribute('aria-hidden', 'true');
    var moving = [];

    function phone(style) {
      return add(root, el('div', 'position:absolute;border-radius:8px;'
        + 'border:2px solid #a8a29e;background:#050505;' + style));
    }

    if (kind === 'mic') {
      add(root, el('div', 'position:absolute;left:16%;top:50%;width:46px;height:46px;'
        + 'margin:-23px 0 0 -23px;border-radius:50%;border:2px solid #b8a678;background:#151110'));
      for (var i = 0; i < 5; i++) {
        moving.push({ kind: 'wave', offset: i * 0.2, node: add(root, el('div',
          'position:absolute;left:16%;top:50%;border-radius:50%;border:2px solid #34d399;'
          + 'clip-path:polygon(50% 0,100% 0,100% 100%,50% 100%)')) });
      }
      phone('right:14%;top:50%;width:34px;height:58px;margin-top:-29px');
    } else if (kind === 'usb') {
      add(root, el('div', 'position:absolute;left:13%;top:50%;width:13px;height:20px;'
        + 'margin-top:-10px;border-radius:3px 1px 1px 3px;background:#c9a860'));
      add(root, el('div', 'position:absolute;left:calc(13% + 13px);top:50%;width:10px;'
        + 'height:7px;margin-top:-3.5px;background:#a8a29e'));
      add(root, el('div', 'position:absolute;left:calc(13% + 21px);right:24%;top:50%;'
        + 'height:4px;margin-top:-2px;border-radius:2px;background:#5c4a20'));
      moving.push({ kind: 'pulse', node: add(root, el('div',
        'position:absolute;top:50%;width:18px;height:10px;margin-top:-5px;border-radius:5px;'
        + 'background:#fbbf24;box-shadow:0 0 16px rgba(251,191,36,.9)')) });
      add(root, el('div', 'position:absolute;left:50%;top:50%;margin-top:14px;'
        + 'transform:translateX(-50%);font:500 9px/1 ' + MONO
        + ';letter-spacing:.18em;color:#c9a860', 'USB'));
      phone('right:14%;top:50%;width:34px;height:58px;margin-top:-29px;border-color:#fbbf24');
    } else {
      add(root, el('div', 'position:absolute;inset:16% 20%;border-radius:14px;'
        + 'border:1.5px dashed #245447'));
      var body = add(root, el('div', 'position:absolute;left:50%;top:50%;width:92px;height:74px;'
        + 'transform:translate(-50%,-50%);border-radius:10px;border:2px solid #a8a29e;'
        + 'background:#050505;overflow:hidden;display:flex;align-items:center;'
        + 'justify-content:center;gap:3px'));
      for (var j = 0; j < 13; j++) {
        moving.push({ kind: 'bar', index: j, node: add(body, el('span',
          'width:3px;border-radius:2px;background:#34d399')) });
      }
      // A pulse that reaches the boundary and dies there.
      moving.push({ kind: 'stop', node: add(root, el('div',
        'position:absolute;top:50%;width:7px;height:7px;margin-top:-3.5px;'
        + 'border-radius:50%;background:#34d399')) });
    }

    function frame(secs) {
      moving.forEach(function (m) {
        if (m.kind === 'wave') {
          var ph = (secs * 0.5 + m.offset) % 1;
          var d = 46 + ph * 190;
          m.node.style.width = d + 'px';
          m.node.style.height = d + 'px';
          m.node.style.margin = (-d / 2) + 'px 0 0 ' + (-d / 2) + 'px';
          m.node.style.opacity = String(0.55 * (1 - ph));
        } else if (m.kind === 'pulse') {
          m.node.style.left = 'calc(17% + ' + ((secs * 0.42) % 1) * 57 + '%)';
        } else if (m.kind === 'bar') {
          var amp = Math.abs(Math.sin(secs * 3.2 + m.index * 0.62));
          m.node.style.height = Math.round(6 + amp * 40) + 'px';
          m.node.style.opacity = String(0.4 + amp * 0.6);
        } else {
          var p = (secs * 0.45) % 1;
          m.node.style.left = 'calc(50% + ' + (46 + p * 34) + 'px)';
          m.node.style.opacity = String(0.75 * (1 - p));
        }
      });
    }

    return { node: root, frame: frame };
  }

  // ------------------------------------------------------------ mounting

  // ------------------------------------------------ the three small cards

  /** A shared frame for the three little demonstrations under the claims. */
  function miniFrame() {
    return el('div', 'position:relative;width:100%;height:118px;border-radius:11px;'
      + 'border:1px solid #1c1d22;background:#0b1613;overflow:hidden');
  }

  /**
   * The tempo you set, and what the app suggests for the next run.
   *
   * Technique training does not move the tempo while you play — you choose it
   * before you start and the exercise holds it. What arrives at the end is a
   * recommendation: faster, the same, or slower. Drawing a self-raising number
   * here would promise a control that is not in the app.
   */
  function buildMiniTempo() {
    var root = miniFrame();
    var pad = add(root, el('div', 'position:absolute;inset:0;padding:13px 14px;'
      + 'display:flex;flex-direction:column;justify-content:space-between'));

    var head = add(pad, el('div', ''));
    add(head, el('div', 'font:400 8.5px/1.2 ' + MONO + ';letter-spacing:.12em;'
      + 'text-transform:uppercase;color:#a8a29e', t('miniTempoLabel', 'Session tempo')));

    // The chosen tempo, between the controls that set it.
    var row = add(head, el('div', 'display:flex;align-items:center;gap:9px;margin-top:6px'));
    function step(sign) {
      return add(row, el('div', 'width:19px;height:19px;border-radius:6px;flex:0 0 auto;'
        + 'border:1px solid #1c3a32;color:#a8a29e;display:flex;align-items:center;'
        + 'justify-content:center;font:600 11px/1 ' + MONO, sign));
    }
    var minus = step('−');
    var bpm = add(row, el('span', 'font:700 25px/1 ' + DISPLAY + ';color:#fafaf9;'
      + 'min-width:44px;text-align:center', '92'));
    var plus = step('+');
    add(row, el('span', 'font:400 9px/1 ' + MONO + ';color:#a8a29e', 'BPM'));

    // The verdict, which only appears once the run is over.
    var verdict = add(pad, el('div', 'display:flex;align-items:center;gap:7px;'
      + 'padding:7px 9px;border-radius:8px;border:1px solid #1c3a32;background:#0d211c;'
      + 'opacity:0;transition:opacity .3s'));
    var arrow = add(verdict, el('span', 'font:600 11px/1 ' + MONO + ';color:#2dd4bf', '↑'));
    var advice = add(verdict, el('span', 'font:400 10px/1.3 ' + MONO + ';color:#a8a29e;'
      + 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis',
      t('miniTempoNext', 'Try 100 next')));

    function frame(secs) {
      var p = (secs % 10) / 10;
      // The tempo is picked, then held: the run happens, then the verdict.
      if (p < 0.18) {
        bpm.textContent = String(84 + Math.round((p / 0.18) * 8));
        minus.style.borderColor = '#2dd4bf';
        plus.style.borderColor = '#2dd4bf';
        verdict.style.opacity = '0';
      } else {
        bpm.textContent = '92';
        minus.style.borderColor = '#1c3a32';
        plus.style.borderColor = '#1c3a32';
        verdict.style.opacity = p > 0.62 ? '1' : '0';
      }
    }
    return { node: root, frame: frame };
  }

  /**
   * A history per scale: past sessions, and the newest one taller than the rest.
   *
   * Two tabs because the two numbers are kept apart everywhere else on this
   * page, and a history that merged them would undo the point.
   */
  function buildMiniHistory() {
    var root = miniFrame();
    var pad = add(root, el('div', 'position:absolute;inset:0;padding:12px 13px;'
      + 'display:flex;flex-direction:column;justify-content:space-between'));

    var top = add(pad, el('div', 'display:flex;align-items:center;justify-content:space-between;gap:8px'));
    var tabs = add(top, el('div', 'display:flex;gap:5px'));
    function tab(label) {
      return add(tabs, el('span', 'padding:3px 8px;border-radius:99px;font:400 8.5px/1.3 ' + MONO
        + ';border:1px solid #1c3a32;color:#a8a29e;white-space:nowrap', label));
    }
    var tabNotes = tab(t('miniHistoryNotes', 'Notes'));
    var tabTiming = tab(t('miniHistoryTiming', 'Timing'));
    add(top, el('span', 'padding:3px 7px;border-radius:99px;font:400 8px/1.3 ' + MONO
      + ';background:#0c2018;color:#2dd4bf;white-space:nowrap', t('miniHistoryBest', 'New best')));

    var mid = add(pad, el('div', ''));
    add(mid, el('div', 'font:400 8px/1.2 ' + MONO + ';letter-spacing:.1em;'
      + 'text-transform:uppercase;color:#6b6560', t('miniHistoryCaption', 'Latest session')));
    var figure = add(mid, el('div', 'display:flex;align-items:baseline;gap:6px;margin-top:3px'));
    var pct = add(figure, el('span', 'font:700 20px/1 ' + DISPLAY + ';color:#fafaf9', '91%'));
    add(figure, el('span', 'font:400 9px/1 ' + MONO + ';color:#2dd4bf', '+19'));

    var bars = add(pad, el('div', 'display:flex;gap:3px;align-items:flex-end;height:20px'));
    var NOTES_H = [34, 40, 38, 48, 52, 60, 58, 68, 74, 82, 100];
    var TIMING_H = [22, 30, 46, 36, 44, 50, 62, 56, 64, 70, 88];
    var cells = NOTES_H.map(function (h, i) {
      return add(bars, el('div', 'flex:1 1 0;border-radius:2px;height:0%;transition:height .3s;'
        + 'background:' + (i === NOTES_H.length - 1 ? '#2dd4bf' : '#12332c')));
    });

    function frame(secs) {
      // The two tabs take turns, which is how a player actually reads it, and
      // the bars redraw for each — the point is that the two histories differ.
      var cycle = secs % 9;
      var timing = cycle > 4.5;
      var into = timing ? cycle - 4.5 : cycle;

      tabNotes.style.borderColor = timing ? '#1c3a32' : '#2dd4bf';
      tabNotes.style.color = timing ? '#a8a29e' : '#2dd4bf';
      tabTiming.style.borderColor = timing ? '#2dd4bf' : '#1c3a32';
      tabTiming.style.color = timing ? '#2dd4bf' : '#a8a29e';
      pct.textContent = timing ? '78%' : '91%';

      // Grown in from the left, so the last bar being the tallest is something
      // the reader watches happen.
      var heights = timing ? TIMING_H : NOTES_H;
      for (var i = 0; i < cells.length; i++) {
        var due = (i / cells.length) * 1.5;
        cells[i].style.height = (into > due ? heights[i] : 0) + '%';
      }
    }
    return { node: root, frame: frame };
  }

  var BUILDERS = {
    tuner: function () { return buildTuner('guitar'); },
    'tuner-violin': function () { return buildTuner('violin'); },
    'tuner-bass': function () { return buildTuner('bass'); },
    'tuner-ukulele': function () { return buildTuner('ukulele'); },
    'tuner-cuatro': function () { return buildTuner('cuatro'); },
    'tuner-seven-string': function () { return buildTuner('seven-string'); },
    'tuner-viola': function () { return buildTuner('viola'); },
    'tuner-cello': function () { return buildTuner('cello'); },
    'tuner-mandolin': function () { return buildTuner('mandolin'); },
    'tuner-banjo': function () { return buildTuner('banjo'); },
    metronome: buildMetronome,
    fretboard: buildFretboard,
    studio: buildStudio,
    highway: buildHighway,
    'mini-exercise': function () { return buildHighway({ compact: true }); },
    'mini-tempo': buildMiniTempo,
    'mini-history': buildMiniHistory,
    field: buildStringField,
    'listen-mic': function () { return buildListen('mic'); },
    'listen-usb': function () { return buildListen('usb'); },
    'listen-device': function () { return buildListen('device'); }
  };

  var pieces = [];

  function mount() {
    var slots = document.querySelectorAll('[data-mock]');
    Array.prototype.forEach.call(slots, function (slot) {
      var make = BUILDERS[slot.getAttribute('data-mock')];
      if (!make) return;
      var piece = make();
      slot.textContent = '';
      slot.appendChild(piece.node);
      pieces.push(piece);
    });

    // One static frame either way, so a reduced-motion visitor sees a composed
    // screen rather than an empty one.
    draw(1.6);

    if (reduced || !pieces.length) return;
    run();
  }

  /**
   * Paint one frame.
   *
   * Each piece is wrapped on its own: without this, a single throw anywhere in
   * the ten would skip the requestAnimationFrame at the end of the tick and
   * kill the whole loop silently, leaving every mockup drawn but frozen. A
   * piece that fails is dropped and the rest keep running.
   */
  function draw(secs) {
    var beat = (secs / 60) * BPM;
    for (var i = pieces.length - 1; i >= 0; i--) {
      try {
        pieces[i].frame(secs, beat);
      } catch (err) {
        // A piece that throws is dropped, told apart from the rest, and
        // recorded where it can be read back later. "It only animates
        // sometimes" is impossible to diagnose from a description, and a
        // console message is gone the moment the tab is closed.
        pieces.splice(i, 1);
        window.__afinoraFailed = (window.__afinoraFailed || []).concat(
          [(pieces[i] && pieces[i].name) || 'unknown', String(err && err.message)]);
        if (window.console && console.warn) console.warn('Afinora: mockup stopped', err);
      }
    }
    window.__afinoraFrames = (window.__afinoraFrames || 0) + 1;
  }

  var runToken = 0;

  /**
   * Start the clock.
   *
   * The zero comes from the first frame the browser actually delivers, not from
   * a performance.now() taken beforehand. requestAnimationFrame hands the
   * callback the timestamp of the frame it belongs to, and that can be EARLIER
   * than a now() read moments earlier in the same frame — which made the first
   * elapsed time negative, sent Math.floor(secs / CYCLE) to -1, and had the
   * tuner read STRINGS[-1].hz. The piece threw, was dropped, and sat frozen for
   * the rest of the visit.
   *
   * It only ever hit the hero tuner: the violin's cycle carries a +2.4 offset
   * that keeps its index positive through a small negative, and the fretboard
   * has no offset either, so it went down with it. Whether it happened at all
   * depended on where in a frame the script was parsed, which is why it looked
   * like it broke at random.
   *
   * The token retires any earlier loop instead of leaving it running. Without
   * it, every return to the tab started another one and they painted over each
   * other from different zeros.
   */
  function run() {
    if (reduced || !pieces.length) return;
    var token = ++runToken;
    var t0 = null;
    requestAnimationFrame(function tick(now) {
      if (token !== runToken) return;
      if (t0 === null) t0 = now;
      draw((now - t0) / 1000);
      requestAnimationFrame(tick);
    });
  }

  /**
   * Browsers stop requestAnimationFrame in a hidden tab and resume it on
   * return, but a tab discarded and restored by a memory saver comes back with
   * no loop at all. Restarting on the way back in costs nothing and covers it.
   */
  function watchVisibility() {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') run();
    });

    // Someone who turns system animations back on while the page is open
    // should get them, rather than having to reload.
    if (window.matchMedia) {
      var query = window.matchMedia('(prefers-reduced-motion: reduce)');
      var onChange = function (e) {
        reduced = e.matches;
        if (!reduced) run();
      };
      if (query.addEventListener) query.addEventListener('change', onChange);
      else if (query.addListener) query.addListener(onChange);
    }
  }

  /**
   * Scroll reveal.
   *
   * The hiding class is added by script, never by the stylesheet, so a browser
   * without IntersectionObserver shows every section instead of a blank page.
   */
  function reveal() {
    if (reduced || !window.IntersectionObserver) return;
    var sections = Array.prototype.slice.call(document.querySelectorAll('main > section'), 1);
    if (!sections.length) return;
    document.documentElement.classList.add('js-reveal');
    sections.forEach(function (s) { s.classList.add('pending'); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('shown');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
    sections.forEach(function (s) { io.observe(s); });

    /**
     * Show everything at once before jumping to an anchor.
     *
     * A hidden section still occupies its space but sits 22px low, and it
     * snaps into place the moment the smooth scroll passes it. Every one of
     * those shifts moves the target further up while the browser is still
     * travelling towards where it used to be, so a jump to #download lands
     * short — which reads as a link that does nothing. Revealing first means
     * the page has stopped moving before the scroll starts.
     */
    document.addEventListener('click', function (event) {
      var link = event.target.closest && event.target.closest('a[href*="#"]');
      if (!link) return;
      var href = link.getAttribute('href') || '';
      var hash = href.slice(href.indexOf('#'));
      if (hash.length < 2 || !document.querySelector(hash)) return;
      // Only for links that stay on this page.
      var path = href.split('#')[0];
      if (path && path !== location.pathname && path !== './' && path !== '') return;
      io.disconnect();
      sections.forEach(function (s) { s.classList.add('shown'); });
    }, true);
  }

  /** Close the language menu on an outside click, the way a menu should. */
  function languageMenu() {
    var menu = document.querySelector('details.lang');
    if (!menu) return;
    document.addEventListener('click', function (e) {
      if (menu.open && !menu.contains(e.target)) menu.open = false;
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.open) menu.open = false;
    });
  }

  /**
   * The online tuner, on the home page and the guitar page.
   *
   * "Tune now" is a plain link to the app's web build (/app/), which is what a
   * phone follows: the app full screen, as installed. On a wide screen the
   * link is caught and the app opens in a phone frame: on the guitar page
   * where the animated mockup was, beside the copy ([data-live-slot]); on the
   * home page, which has no phone in its hero, over the page. The app is only
   * fetched then, so a page weighs the same for everyone who never presses it.
   * Arriving at the guitar page's #online (the header, the footer and the
   * other tuner pages link there) opens it directly. Closing removes the
   * frame, which releases the microphone.
   */
  function liveTuner() {
    var startLink = document.querySelector('[data-live-start]');
    if (!startLink) return;
    var slot = document.querySelector('[data-live-slot]');
    var wide = window.matchMedia('(min-width: 761px)');
    var mockup = slot ? slot.firstElementChild : null;
    var opened = null;

    function fit(frameSlot) {
      // The whole phone in view: the window's height less what sits around it
      // (the header beside the copy, only the close button over the page).
      var around = slot ? 210 : 110;
      var scale = Math.min(1, Math.max(0.55, (window.innerHeight - around) / 868));
      frameSlot.style.setProperty('--live-scale', String(scale));
    }

    function onKey(event) {
      if (event.key === 'Escape') shut();
    }

    function open() {
      if (opened) return;
      var frameSlot = document.createElement('div');
      frameSlot.className = 'live-device-slot';
      var device = document.createElement('div');
      device.className = 'live-device';
      var screen = document.createElement('div');
      screen.className = 'live-screen';
      var frame = document.createElement('iframe');
      frame.src = startLink.getAttribute('href');
      frame.allow = 'microphone; screen-wake-lock';
      frame.title = 'Afinora';
      screen.appendChild(frame);
      device.appendChild(screen);
      frameSlot.appendChild(device);
      var close = document.createElement('button');
      close.type = 'button';
      close.className = 'live-close';
      close.textContent = startLink.getAttribute('data-live-close');
      close.addEventListener('click', shut);
      fit(frameSlot);
      if (slot) {
        mockup.hidden = true;
        slot.appendChild(frameSlot);
        slot.appendChild(close);
        opened = { parts: [frameSlot, close], frameSlot: frameSlot };
        document.getElementById('online').scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      }
      // Over the page: a click on the dimmed backdrop or Escape closes it too.
      var overlay = document.createElement('div');
      overlay.className = 'live-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', (startLink.querySelector('.lc-title') || startLink).textContent);
      overlay.appendChild(frameSlot);
      overlay.appendChild(close);
      overlay.addEventListener('click', function (event) { if (event.target === overlay) shut(); });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(overlay);
      document.documentElement.classList.add('live-open');
      opened = { parts: [overlay], frameSlot: frameSlot };
      close.focus();
    }

    function shut() {
      if (!opened) return;
      opened.parts.forEach(function (part) { part.remove(); });
      opened = null;
      if (slot) {
        mockup.hidden = false;
      } else {
        document.removeEventListener('keydown', onKey);
        document.documentElement.classList.remove('live-open');
        startLink.focus();
      }
      if (location.hash === '#online') history.replaceState(null, '', location.pathname + location.search);
    }

    startLink.addEventListener('click', function (event) {
      if (!wide.matches) return;
      event.preventDefault();
      open();
    });
    window.addEventListener('resize', function () { if (opened) fit(opened.frameSlot); });
    if (!slot) return;
    window.addEventListener('hashchange', function () { if (location.hash === '#online' && wide.matches) open(); });
    if (location.hash === '#online' && wide.matches) open();
  }

  /**
   * The home page's "Tune now" card tunes a guitar by itself: each string
   * arrives out of tune, flat or sharp, the needle settles into the centre,
   * the string turns green, and the next one starts; after the sixth, the
   * guitar starts over. It only runs while the card is on screen and the tab
   * is visible. A reduced-motion visitor gets the still card the page was
   * built with: in tune.
   */
  function liveCard() {
    var card = document.querySelector('[data-live-card]');
    if (!card || reduced) return;
    var note = card.querySelector('.lc-note');
    var state = card.querySelector('.lc-state');
    var centsOut = card.querySelector('.lc-cents');
    var chips = Array.prototype.slice.call(card.querySelectorAll('.lc-string'));
    var inTune = state.textContent;
    // Where each string starts: how far out a string is after a day in its case.
    var START = [-34, 27, -22, 31, -29, 19];
    var SETTLE = 1.7;
    var HOLD = 0.9;
    var PER = SETTLE + HOLD;
    var REST = 1.4;
    var LOOP = PER * chips.length + REST;
    var onScreen = false;
    var frameId = 0;
    var origin = null;

    function paint(secs) {
      var loop = secs % LOOP;
      var index = Math.min(chips.length - 1, Math.floor(loop / PER));
      var resting = loop >= PER * chips.length;
      var p = resting ? PER : loop - index * PER;
      var cents;
      if (p < SETTLE) {
        var ease = 1 - Math.pow(1 - p / SETTLE, 2.6);
        cents = START[index] * (1 - ease) + Math.sin(secs * 8) * 4 * (1 - ease);
      } else {
        cents = Math.sin(secs * 5) * 1.2;
      }
      var abs = Math.abs(cents);
      var tone = abs <= 4.5 ? 'var(--in-tune)' : abs <= 19 ? 'var(--close)' : 'var(--far)';
      card.style.setProperty('--lc-tone', tone);
      card.style.setProperty('--lc-pos', (50 + Math.max(-50, Math.min(50, cents))) + '%');
      note.textContent = chips[index].textContent;
      state.textContent = abs <= 4.5 ? inTune : cents < 0 ? t('tunerFlat', 'Flat') : t('tunerSharp', 'Sharp');
      var rounded = Math.round(cents);
      centsOut.textContent = (rounded > 0 ? '+' : '') + rounded;
      chips.forEach(function (chip, at) {
        chip.classList.toggle('done', resting || at < index || (at === index && p >= SETTLE));
        chip.classList.toggle('live', !resting && at === index && p < SETTLE);
      });
    }

    function step(now) {
      if (origin === null) origin = now;
      paint((now - origin) / 1000);
      frameId = window.requestAnimationFrame(step);
    }

    function sync() {
      var running = frameId !== 0;
      var wanted = onScreen && document.visibilityState === 'visible';
      if (wanted && !running) frameId = window.requestAnimationFrame(step);
      if (!wanted && running) { window.cancelAnimationFrame(frameId); frameId = 0; }
    }

    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting;
        sync();
      }).observe(card);
    } else {
      onScreen = true;
    }
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  function start() { mount(); watchVisibility(); reveal(); languageMenu(); liveTuner(); liveCard(); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
