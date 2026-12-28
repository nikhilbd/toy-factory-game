/**
 * @fileoverview ToyCraft Factory — Hand-Crafted Storybook SVG Renderer.
 *
 * Generates lively, kid-friendly SVG illustrations for:
 * - All 5 toys across every step of assembly (Step 1 body, Step 2 parts,
 *   Step 3 custom paint & sticker, Step 4 test & gift box)
 * - All 5 raw materials
 * - All 8 animal customers with 4 expressive moods
 * - All 4 factory upgrades
 */

/** @param {!Object} root */
(function(root) {
'use strict';

const STICKER_MAP = Object.assign(Object.create(null), {
  star: '⭐',
  heart: '❤️',
  bolt: '⚡',
  crown: '👑',
  rainbow: '🌈',
  sparkle: '✨',
});

const CUSTOMER_PALETTE = Object.assign(Object.create(null), {
  bear: {fur: '#b47443', inner: '#fde68a', ears: 'round'},
  bunny: {fur: '#f8fafc', inner: '#fbcfe8', ears: 'tall'},
  lion: {fur: '#f59e0b', inner: '#fef3c7', ears: 'mane'},
  fox: {fur: '#ea580c', inner: '#fff7ed', ears: 'pointy'},
  owl: {fur: '#8b5cf6', inner: '#ede9fe', ears: 'tufts'},
  panda: {fur: '#ffffff', inner: '#1e293b', ears: 'panda'},
  frog: {fur: '#4ade80', inner: '#dcfce7', ears: 'frog'},
  cat: {fur: '#fbbf24', inner: '#fef3c7', ears: 'pointy'},
});

/**
 * Resolves a sticker emoji safely without prototype-property lookups.
 * @param {string=} stickerId
 * @return {string}
 */
function resolveSticker(stickerId) {
  if (typeof stickerId !== 'string' || !stickerId) return '';
  if (root.ToyFactoryEcon && Array.isArray(root.ToyFactoryEcon.STICKERS)) {
    const found = root.ToyFactoryEcon.STICKERS.find((s) => s.id === stickerId);
    if (found) return found.emoji;
  }
  return Object.prototype.hasOwnProperty.call(STICKER_MAP, stickerId) ?
      STICKER_MAP[stickerId] :
      '';
}

/**
 * Escapes unsafe characters before embedding inside SVG text/attributes.
 * @param {string} str
 * @return {string}
 */
function esc(str) {
  return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
}

/**
 * Validates 3- or 6-digit hex color strings to keep SVG markup clean.
 * @param {string} hex
 * @param {string} fallback
 * @return {string}
 */
function safeColor(hex, fallback) {
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(String(hex || '')) ?
      hex :
      fallback;
}

/**
 * Computes consistent, reachable progressive-reveal flags for Steps 1 and 2.
 * @param {number} step Current assembly step (1..4).
 * @param {number} progress Fractional taps within current step in [0, 1).
 * @return {!Object<string, boolean>}
 */
function getAssemblyStages(step, progress) {
  return {
    s1a: step > 1 || progress > 0,
    s1b: step > 1 || progress >= 0.5,
    s1c: step > 1,
    s2a: step > 2 || (step === 2 && progress > 0),
    s2b: step > 2 || (step === 2 && progress >= 0.5),
    s2c: step > 2,
  };
}

/**
 * Renders the Wooden Choo-Choo Train across assembly steps 1-4.
 * @param {!Object} o Normalized render options.
 * @return {string}
 */
function drawTrain(o) {
  const {step, stages, bodyFill, accentFill, sticker} = o;
  const rawBody = step >= 3 ? bodyFill : '#e6be8a';
  const rawAccent = step >= 3 ? accentFill : '#cbd5e1';
  const {
    s1a: showBody,
    s1b: showCab,
    s1c: showStack,
    s2a: showBackWheel,
    s2b: showFrontWheels,
    s2c: showBell,
  } = stages;

  return `
    <!-- Blueprint outline -->
    <g opacity="${
      step === 1 ?
          '0.45' :
          '0.12'}" stroke="#94a3b8" stroke-width="2.5" stroke-dasharray="6 5" fill="none">
      <rect x="44" y="88" width="124" height="50" rx="12"/>
      <rect x="46" y="48" width="54" height="44" rx="10"/>
      <rect x="132" y="54" width="24" height="36" rx="6"/>
      <circle cx="72" cy="144" r="20"/>
      <circle cx="118" cy="146" r="16"/>
      <circle cx="154" cy="146" r="16"/>
    </g>

    ${
      showBody ?
          `
      <!-- Boiler & Main Base -->
      <rect x="44" y="88" width="124" height="50" rx="12" fill="${
              rawBody}" stroke="#1e293b" stroke-width="4"/>
      <rect x="40" y="130" width="136" height="12" rx="6" fill="${
              rawAccent}" stroke="#1e293b" stroke-width="3.5"/>
      <!-- Cowcatcher -->
      <polygon points="168,116 190,140 168,140" fill="${
              rawAccent}" stroke="#1e293b" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- Shine highlight -->
      <rect x="106" y="96" width="50" height="8" rx="4" fill="#ffffff" opacity="0.35"/>
    ` :
          ''}

    ${
      showCab ? `
      <!-- Train Cab -->
      <rect x="46" y="48" width="56" height="46" rx="10" fill="${
                    rawBody}" stroke="#1e293b" stroke-width="4"/>
      <rect x="38" y="40" width="72" height="14" rx="7" fill="${
                    rawAccent}" stroke="#1e293b" stroke-width="3.5"/>
      <rect x="57" y="58" width="34" height="24" rx="6" fill="#e0f2fe" stroke="#1e293b" stroke-width="3"/>
      <!-- Cute conductor smile -->
      <circle cx="68" cy="68" r="2.5" fill="#1e293b"/>
      <circle cx="80" cy="68" r="2.5" fill="#1e293b"/>
      <path d="M70,74 Q74,78 78,74" fill="none" stroke="#1e293b" stroke-width="2.5" stroke-linecap="round"/>
    ` :
                ''}

    ${
      showStack ?
          `
      <!-- Smokestack -->
      <path d="M134,88 L138,56 L154,56 L158,88 Z" fill="${
              rawAccent}" stroke="#1e293b" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="130" y="48" width="32" height="12" rx="6" fill="${
              rawBody}" stroke="#1e293b" stroke-width="3.5"/>
      ${
              step >= 4 ? `
        <circle cx="148" cy="34" r="9" fill="#ffffff" stroke="#cbd5e1" stroke-width="2.5"/>
        <circle cx="163" cy="24" r="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="2.5"/>
      ` :
                          ''}
    ` :
          ''}

    ${
      showBackWheel ? `
      <!-- Big Back Wheel -->
      <circle cx="72" cy="144" r="21" fill="#334155" stroke="#1e293b" stroke-width="4"/>
      <circle cx="72" cy="144" r="11" fill="${
                          rawAccent}" stroke="#1e293b" stroke-width="3"/>
      <circle cx="72" cy="144" r="4" fill="#1e293b"/>
    ` :
                      ''}

    ${
      showFrontWheels ? `
      <!-- Front Wheels + Rod -->
      <circle cx="118" cy="148" r="16" fill="#334155" stroke="#1e293b" stroke-width="4"/>
      <circle cx="118" cy="148" r="7" fill="${
                            rawAccent}" stroke="#1e293b" stroke-width="2.5"/>
      <circle cx="154" cy="148" r="16" fill="#334155" stroke="#1e293b" stroke-width="4"/>
      <circle cx="154" cy="148" r="7" fill="${
                            rawAccent}" stroke="#1e293b" stroke-width="2.5"/>
      <rect x="72" y="144" width="82" height="6" rx="3" fill="#f8fafc" stroke="#1e293b" stroke-width="2.5"/>
    ` :
                        ''}

    ${
      showBell ? `
      <!-- Brass Bell & Headlight -->
      <circle cx="118" cy="82" r="8" fill="#fbbf24" stroke="#1e293b" stroke-width="3"/>
      <circle cx="168" cy="100" r="8" fill="#fef08a" stroke="#1e293b" stroke-width="3"/>
    ` :
                 ''}

    ${
      step >= 3 && sticker ? `
      <text x="132" y="122" font-size="22" text-anchor="middle">${
                                 sticker}</text>
    ` :
                             ''}
  `;
}

/**
 * Renders the Cuddly Teddy Bear across assembly steps 1-4.
 * @param {!Object} o
 * @return {string}
 */
function drawBear(o) {
  const {step, stages, bodyFill, accentFill, sticker} = o;
  const fur = step >= 3 ? bodyFill : '#e5d5c5';
  const trim = step >= 3 ? accentFill : '#f1f5f9';
  const {
    s1a: showBody,
    s1b: showHead,
    s1c: showLimbs,
    s2a: showFace,
    s2b: showBow,
    s2c: showHeartPatch,
  } = stages;

  return `
    <!-- Blueprint outline -->
    <g opacity="${
      step === 1 ?
          '0.45' :
          '0.12'}" stroke="#94a3b8" stroke-width="2.5" stroke-dasharray="6 5" fill="none">
      <circle cx="110" cy="70" r="34"/>
      <ellipse cx="110" cy="132" rx="36" ry="38"/>
    </g>

    ${
      showLimbs ? `
      <!-- Arms & Legs -->
      <ellipse cx="66" cy="122" rx="18" ry="13" transform="rotate(-24 66 122)" fill="${
                      fur}" stroke="#1e293b" stroke-width="4"/>
      <ellipse cx="154" cy="122" rx="18" ry="13" transform="rotate(24 154 122)" fill="${
                      fur}" stroke="#1e293b" stroke-width="4"/>
      <ellipse cx="82" cy="162" rx="19" ry="15" fill="${
                      fur}" stroke="#1e293b" stroke-width="4"/>
      <ellipse cx="138" cy="162" rx="19" ry="15" fill="${
                      fur}" stroke="#1e293b" stroke-width="4"/>
      <ellipse cx="82" cy="164" rx="10" ry="8" fill="#fef3c7" stroke="#1e293b" stroke-width="2"/>
      <ellipse cx="138" cy="164" rx="10" ry="8" fill="#fef3c7" stroke="#1e293b" stroke-width="2"/>
    ` :
                  ''}

    ${
      showBody ? `
      <!-- Plush Tummy -->
      <ellipse cx="110" cy="132" rx="37" ry="38" fill="${
                     fur}" stroke="#1e293b" stroke-width="4"/>
      <ellipse cx="110" cy="136" rx="22" ry="23" fill="#fef3c7" opacity="0.9"/>
    ` :
                 ''}

    ${
      showHead ? `
      <!-- Ears -->
      <circle cx="80" cy="44" r="14" fill="${
                     fur}" stroke="#1e293b" stroke-width="4"/>
      <circle cx="80" cy="44" r="7" fill="${trim}" opacity="0.8"/>
      <circle cx="140" cy="44" r="14" fill="${
                     fur}" stroke="#1e293b" stroke-width="4"/>
      <circle cx="140" cy="44" r="7" fill="${trim}" opacity="0.8"/>
      <!-- Head -->
      <circle cx="110" cy="72" r="35" fill="${
                     fur}" stroke="#1e293b" stroke-width="4"/>
      <ellipse cx="110" cy="80" rx="17" ry="13" fill="#fef3c7"/>
    ` :
                 ''}

    ${
      showFace ? `
      <!-- Cute Button Eyes & Nose -->
      <circle cx="96" cy="66" r="5" fill="#1e293b"/>
      <circle cx="124" cy="66" r="5" fill="#1e293b"/>
      <circle cx="94.5" cy="64.5" r="1.8" fill="#ffffff"/>
      <circle cx="122.5" cy="64.5" r="1.8" fill="#ffffff"/>
      <ellipse cx="110" cy="76" rx="6" ry="4.5" fill="#1e293b"/>
      <path d="M103,84 Q110,90 117,84" fill="none" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
      <circle cx="88" cy="77" r="5" fill="#fda4af" opacity="0.7"/>
      <circle cx="132" cy="77" r="5" fill="#fda4af" opacity="0.7"/>
    ` :
                 ''}

    ${
      showBow ?
          `
      <!-- Bowtie -->
      <polygon points="110,104 92,96 92,112" fill="${
              trim}" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="110,104 128,96 128,112" fill="${
              trim}" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="110" cy="104" r="5.5" fill="${
              trim}" stroke="#1e293b" stroke-width="3"/>
    ` :
          ''}

    ${
      showHeartPatch && step < 3 ? `
      <path d="M110,129 C106,123 98,125 98,132 C98,139 110,147 110,147 C110,147 122,139 122,132 C122,125 114,123 110,129 Z" fill="#fda4af" stroke="#1e293b" stroke-width="2.5"/>
    ` :
                                   ''}

    ${
      step >= 3 && sticker ? `
      <text x="110" y="145" font-size="24" text-anchor="middle">${
                                 sticker}</text>
    ` :
                             ''}
  `;
}

/**
 * Renders the Zoom Race Car across assembly steps 1-4.
 * @param {!Object} o
 * @return {string}
 */
function drawCar(o) {
  const {step, stages, bodyFill, accentFill, sticker} = o;
  const body = step >= 3 ? bodyFill : '#e2e8f0';
  const trim = step >= 3 ? accentFill : '#cbd5e1';
  const {
    s1a: showChassis,
    s1b: showCockpit,
    s1c: showNose,
    s2a: showWheels,
    s2b: showSpoiler,
    s2c: showLights,
  } = stages;

  return `
    <!-- Blueprint outline -->
    <g opacity="${
      step === 1 ?
          '0.45' :
          '0.12'}" stroke="#94a3b8" stroke-width="2.5" stroke-dasharray="6 5" fill="none">
      <path d="M36,128 L52,92 L134,88 L184,112 L184,136 L36,136 Z"/>
      <circle cx="68" cy="142" r="20"/>
      <circle cx="152" cy="142" r="20"/>
    </g>

    ${
      showSpoiler ?
          `
      <!-- Turbo Spoiler -->
      <path d="M38,104 L28,74 L48,74 L52,102 Z" fill="${
              trim}" stroke="#1e293b" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="20" y="68" width="38" height="10" rx="5" fill="${
              body}" stroke="#1e293b" stroke-width="3.5"/>
    ` :
          ''}

    ${
      showCockpit ? `
      <!-- Sleek Cabin & Windshield -->
      <path d="M68,96 Q98,58 136,96 Z" fill="#bae6fd" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
      <path d="M96,69 L104,96" stroke="#1e293b" stroke-width="3"/>
    ` :
                    ''}

    ${
      showChassis ?
          `
      <!-- Aero Car Body -->
      <path d="M32,124 Q34,94 64,94 L144,94 Q182,98 188,122 L188,138 Q188,144 178,144 L40,144 Q32,144 32,134 Z"
            fill="${
              body}" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
    ` :
          ''}

    ${
      showNose ? `
      <!-- Racing Stripe -->
      <path d="M38,118 L184,118 L184,129 L38,129 Z" fill="${
                     trim}" stroke="#1e293b" stroke-width="2.5"/>
    ` :
                 ''}

    ${
      showLights ? `
      <!-- Headlight & Exhaust Flame -->
      <ellipse cx="176" cy="110" rx="9" ry="6" fill="#fef08a" stroke="#1e293b" stroke-width="3"/>
      ${
                       step >= 4 ? `
        <path d="M28,132 L10,126 L18,135 L8,142 L28,140 Z" fill="#fb923c" stroke="#ea580c" stroke-width="2"/>
      ` :
                                   ''}
    ` :
                   ''}

    ${
      showWheels ? `
      <!-- Turbo Wheels -->
      <circle cx="68" cy="144" r="21" fill="#1e293b" stroke="#0f172a" stroke-width="3"/>
      <circle cx="68" cy="144" r="11" fill="${
                       trim}" stroke="#ffffff" stroke-width="2.5"/>
      <circle cx="68" cy="144" r="4" fill="#1e293b"/>

      <circle cx="152" cy="144" r="21" fill="#1e293b" stroke="#0f172a" stroke-width="3"/>
      <circle cx="152" cy="144" r="11" fill="${
                       trim}" stroke="#ffffff" stroke-width="2.5"/>
      <circle cx="152" cy="144" r="4" fill="#1e293b"/>
    ` :
                   ''}

    ${
      step >= 3 && sticker ? `
      <text x="112" y="129" font-size="22" text-anchor="middle">${
                                 sticker}</text>
    ` :
                             ''}
  `;
}

/**
 * Renders the Star Rocket across assembly steps 1-4.
 * @param {!Object} o
 * @return {string}
 */
function drawRocket(o) {
  const {step, stages, bodyFill, accentFill, sticker} = o;
  const hull = step >= 3 ? bodyFill : '#f1f5f9';
  const trim = step >= 3 ? accentFill : '#cbd5e1';
  const {
    s1a: showHull,
    s1b: showNose,
    s1c: showWindow,
    s2a: showFins,
    s2b: showThruster,
    s2c: showFlame,
  } = stages;

  return `
    <!-- Blueprint outline -->
    <g opacity="${
      step === 1 ?
          '0.45' :
          '0.12'}" stroke="#94a3b8" stroke-width="2.5" stroke-dasharray="6 5" fill="none">
      <path d="M110,22 C142,48 144,104 136,144 L84,144 C76,104 78,48 110,22 Z"/>
    </g>

    ${
      showFins ?
          `
      <!-- Side Stabilizer Fins -->
      <path d="M84,112 L52,148 L82,142 Z" fill="${
              trim}" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
      <path d="M136,112 L168,148 L138,142 Z" fill="${
              trim}" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
    ` :
          ''}

    ${
      showThruster ? `
      <!-- Engine Nozzle -->
      <path d="M92,144 L86,158 L134,158 L128,144 Z" fill="#475569" stroke="#1e293b" stroke-width="3.5" stroke-linejoin="round"/>
    ` :
                     ''}

    ${
      showFlame ?
          `
      <!-- Booster Flame -->
      <path d="M96,158 Q110,${
              step >= 4 ?
                  '194' :
                  '182'} 124,158 Z" fill="#f97316" stroke="#ea580c" stroke-width="2.5"/>
      <path d="M103,158 Q110,${
              step >= 4 ? '180' : '172'} 117,158 Z" fill="#fef08a"/>
    ` :
          ''}

    ${
      showHull ?
          `
      <!-- Main Rocket Body -->
      <path d="M110,24 C142,50 144,104 136,144 L84,144 C76,104 78,50 110,24 Z"
            fill="${
              hull}" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
      <path d="M83,128 L137,128 L135,142 L85,142 Z" fill="${
              trim}" stroke="#1e293b" stroke-width="3"/>
    ` :
          ''}

    ${
      showNose ?
          `
      <!-- Nose Cone -->
      <path d="M110,24 C124,36 131,48 134,58 L86,58 C89,48 96,36 110,24 Z"
            fill="${
              trim}" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
    ` :
          ''}

    ${
      showWindow ? `
      <!-- Porthole Window -->
      <circle cx="110" cy="86" r="18" fill="#e0f2fe" stroke="#1e293b" stroke-width="4"/>
      <circle cx="104" cy="80" r="5" fill="#ffffff" opacity="0.8"/>
    ` :
                   ''}

    ${
      step >= 3 && sticker ? `
      <text x="110" y="121" font-size="22" text-anchor="middle">${
                                 sticker}</text>
    ` :
                             ''}
  `;
}

/**
 * Renders the Robo Buddy across assembly steps 1-4.
 * @param {!Object} o
 * @return {string}
 */
function drawRobot(o) {
  const {step, stages, bodyFill, accentFill, sticker} = o;
  const armor = step >= 3 ? bodyFill : '#cbd5e1';
  const trim = step >= 3 ? accentFill : '#94a3b8';
  const {
    s1a: showTorso,
    s1b: showHead,
    s1c: showLegs,
    s2a: showArms,
    s2b: showAntenna,
    s2c: showCore,
  } = stages;

  return `
    <!-- Blueprint outline -->
    <g opacity="${
      step === 1 ?
          '0.45' :
          '0.12'}" stroke="#94a3b8" stroke-width="2.5" stroke-dasharray="6 5" fill="none">
      <rect x="76" y="42" width="68" height="44" rx="12"/>
      <rect x="70" y="92" width="80" height="58" rx="12"/>
    </g>

    ${
      showLegs ? `
      <!-- Robot Legs -->
      <rect x="82" y="148" width="18" height="24" rx="6" fill="#64748b" stroke="#1e293b" stroke-width="3.5"/>
      <rect x="120" y="148" width="18" height="24" rx="6" fill="#64748b" stroke="#1e293b" stroke-width="3.5"/>
      <rect x="76" y="166" width="28" height="12" rx="6" fill="${
                     trim}" stroke="#1e293b" stroke-width="3.5"/>
      <rect x="116" y="166" width="28" height="12" rx="6" fill="${
                     trim}" stroke="#1e293b" stroke-width="3.5"/>
    ` :
                 ''}

    ${
      showArms ? `
      <!-- Mechanical Arms -->
      <rect x="44" y="100" width="28" height="14" rx="7" fill="#64748b" stroke="#1e293b" stroke-width="3.5"/>
      <circle cx="44" cy="107" r="9" fill="${
                     trim}" stroke="#1e293b" stroke-width="3.5"/>
      <rect x="148" y="100" width="28" height="14" rx="7" fill="#64748b" stroke="#1e293b" stroke-width="3.5"/>
      <circle cx="176" cy="107" r="9" fill="${
                     trim}" stroke="#1e293b" stroke-width="3.5"/>
    ` :
                 ''}

    ${
      showTorso ? `
      <!-- Torso Armor -->
      <rect x="70" y="92" width="80" height="58" rx="14" fill="${
                      armor}" stroke="#1e293b" stroke-width="4"/>
      <rect x="82" y="104" width="56" height="34" rx="8" fill="#0f172a" stroke="#1e293b" stroke-width="3"/>
    ` :
                  ''}

    ${
      showAntenna ? `
      <!-- Antenna & Ear Bolts -->
      <line x1="110" y1="42" x2="110" y2="24" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>
      <circle cx="110" cy="20" r="8" fill="#fef08a" stroke="#1e293b" stroke-width="3.5"/>
      <rect x="66" y="56" width="12" height="16" rx="4" fill="${
                        trim}" stroke="#1e293b" stroke-width="3"/>
      <rect x="142" y="56" width="12" height="16" rx="4" fill="${
                        trim}" stroke="#1e293b" stroke-width="3"/>
    ` :
                    ''}

    ${
      showHead ? `
      <!-- Robot Head & Visor -->
      <rect x="76" y="42" width="68" height="44" rx="14" fill="${
                     armor}" stroke="#1e293b" stroke-width="4"/>
      <rect x="86" y="52" width="48" height="22" rx="8" fill="#0f172a"/>
      <circle cx="99" cy="63" r="5.5" fill="${
                     step >= 2 ? '#38bdf8' : '#64748b'}"/>
      <circle cx="121" cy="63" r="5.5" fill="${
                     step >= 2 ? '#38bdf8' : '#64748b'}"/>
      <path d="M100,79 L120,79" stroke="#1e293b" stroke-width="3.5" stroke-linecap="round"/>
    ` :
                 ''}

    ${
      showCore ?
          `
      <!-- Glowing Chest Core -->
      <circle cx="110" cy="121" r="11" fill="${trim}" opacity="0.92"/>
      ${
              step < 3 ?
                  `<text x="110" y="127" font-size="15" text-anchor="middle">⚡</text>` :
                  ''}
    ` :
          ''}

    ${
      step >= 3 && sticker ? `
      <text x="110" y="129" font-size="22" text-anchor="middle">${
                                 sticker}</text>
    ` :
                             ''}
  `;
}

/**
 * Renders any of the 5 toys at a given assembly step or boxed preview.
 * @param {string} toyId
 * @param {!Object=} options
 * @return {string}
 */
function renderToySVG(toyId, options = {}) {
  const step = typeof options.step === 'number' ? options.step : 4;
  const tapsInStep = options.tapsInStep || 0;
  const tapsRequired = options.tapsRequired || 3;
  const progress =
      tapsRequired > 0 ? Math.min(1, tapsInStep / tapsRequired) : 1;
  const bodyFill = safeColor(options.primaryColor, '#ef4444');
  const accentFill = safeColor(options.accentColor, '#facc15');
  const sticker = resolveSticker(options.stickerId);
  const size = options.size || 200;
  const boxed = Boolean(options.boxed);

  const stages = getAssemblyStages(step, progress);
  const drawOpts = {step, stages, bodyFill, accentFill, sticker};
  let body = '';
  if (toyId === 'train') {
    body = drawTrain(drawOpts);
  } else if (toyId === 'bear') {
    body = drawBear(drawOpts);
  } else if (toyId === 'car') {
    body = drawCar(drawOpts);
  } else if (toyId === 'rocket') {
    body = drawRocket(drawOpts);
  } else {
    body = drawRobot(drawOpts);
  }

  const sparkles = step >= 4 ? `
    <g opacity="0.9">
      <text x="26" y="42" font-size="18">✨</text>
      <text x="178" y="48" font-size="16">⭐</text>
      <text x="182" y="168" font-size="16">✨</text>
    </g>
  ` :
                               '';

  const giftBoxBase = boxed ? `
    <rect x="24" y="168" width="172" height="20" rx="8" fill="#fef3c7" stroke="#d97706" stroke-width="3"/>
    <rect x="98" y="168" width="24" height="20" fill="#f43f5e"/>
    <circle cx="110" cy="178" r="6" fill="#fef08a" stroke="#be123c" stroke-width="2"/>
  ` :
                              '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 198" width="${
      size}" height="${
      Math.round(size * 0.9)}" class="toy-svg" role="img" aria-label="${
      esc(toyId)} toy illustration">
    ${giftBoxBase}
    ${body}
    ${sparkles}
  </svg>`;
}

/**
 * Renders a crisp custom SVG icon for any of the 5 raw materials.
 * @param {string} materialId
 * @param {number=} size
 * @return {string}
 */
function renderMaterialSVG(materialId, size = 56) {
  let inner = '';
  if (materialId === 'wood') {
    inner = `
      <rect x="10" y="34" width="44" height="16" rx="4" fill="#d97706" stroke="#1e293b" stroke-width="3"/>
      <rect x="16" y="18" width="44" height="16" rx="4" fill="#f59e0b" stroke="#1e293b" stroke-width="3"/>
      <line x1="22" y1="26" x2="48" y2="26" stroke="#92400e" stroke-width="2" stroke-linecap="round"/>
      <line x1="16" y1="42" x2="44" y2="42" stroke="#78350f" stroke-width="2" stroke-linecap="round"/>
    `;
  } else if (materialId === 'paint') {
    inner = `
      <path d="M16,24 L48,24 L44,54 L20,54 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="3"/>
      <path d="M16,24 Q32,38 48,24 L46,35 Q39,45 34,34 Q27,46 18,34 Z" fill="#ec4899" stroke="#1e293b" stroke-width="2.5"/>
      <path d="M18,22 Q32,6 46,22" fill="none" stroke="#64748b" stroke-width="3" stroke-linecap="round"/>
      <circle cx="48" cy="14" r="4" fill="#facc15"/>
    `;
  } else if (materialId === 'plush') {
    inner = `
      <circle cx="24" cy="34" r="14" fill="#fde68a" stroke="#1e293b" stroke-width="3"/>
      <circle cx="40" cy="34" r="14" fill="#fef3c7" stroke="#1e293b" stroke-width="3"/>
      <circle cx="32" cy="24" r="14" fill="#fffbeb" stroke="#1e293b" stroke-width="3"/>
      <path d="M22,30 Q32,38 42,30" fill="none" stroke="#d97706" stroke-width="2.5" stroke-linecap="round"/>
    `;
  } else if (materialId === 'gears') {
    inner = `
      <circle cx="26" cy="36" r="14" fill="#fbbf24" stroke="#1e293b" stroke-width="3.5" stroke-dasharray="6 3"/>
      <circle cx="26" cy="36" r="6" fill="#ffffff" stroke="#1e293b" stroke-width="2.5"/>
      <circle cx="44" cy="22" r="10" fill="#94a3b8" stroke="#1e293b" stroke-width="3" stroke-dasharray="5 3"/>
      <circle cx="44" cy="22" r="4" fill="#ffffff" stroke="#1e293b" stroke-width="2"/>
    `;
  } else {
    inner = `
      <rect x="24" y="10" width="16" height="6" rx="2" fill="#94a3b8" stroke="#1e293b" stroke-width="2.5"/>
      <rect x="18" y="16" width="28" height="38" rx="6" fill="#10b981" stroke="#1e293b" stroke-width="3"/>
      <polygon points="34,22 25,36 32,36 29,48 39,33 32,33" fill="#fef08a" stroke="#1e293b" stroke-width="1.5" stroke-linejoin="round"/>
    `;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${
      size}" height="${size}" class="material-svg" aria-hidden="true">${
      inner}</svg>`;
}

/**
 * Renders an expressive SVG animal customer avatar.
 * @param {string} customerId
 * @param {string=} mood 'happy' | 'excited' | 'thinking'
 * @param {number=} size
 * @return {string}
 */
function renderCustomerSVG(customerId, mood = 'happy', size = 76) {
  const p = Object.prototype.hasOwnProperty.call(CUSTOMER_PALETTE, customerId) ?
      CUSTOMER_PALETTE[customerId] :
      CUSTOMER_PALETTE.bear;

  let earsSvg = '';
  if (p.ears === 'tall') {
    earsSvg = `
      <ellipse cx="26" cy="18" rx="8" ry="18" fill="${
        p.fur}" stroke="#1e293b" stroke-width="3"/>
      <ellipse cx="26" cy="18" rx="4" ry="12" fill="${p.inner}"/>
      <ellipse cx="54" cy="18" rx="8" ry="18" fill="${
        p.fur}" stroke="#1e293b" stroke-width="3"/>
      <ellipse cx="54" cy="18" rx="4" ry="12" fill="${p.inner}"/>
    `;
  } else if (p.ears === 'mane') {
    earsSvg = `
      <circle cx="40" cy="44" r="32" fill="#b45309" stroke="#1e293b" stroke-width="3" stroke-dasharray="10 4"/>
    `;
  } else if (p.ears === 'pointy') {
    earsSvg = `
      <polygon points="18,32 14,10 34,22" fill="${
        p.fur}" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="62,32 66,10 46,22" fill="${
        p.fur}" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
    `;
  } else if (p.ears === 'tufts') {
    earsSvg = `
      <path d="M18,28 L12,12 L28,20 L26,12 L34,22 Z" fill="${
        p.fur}" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M62,28 L68,12 L52,20 L54,12 L46,22 Z" fill="${
        p.fur}" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
    `;
  } else if (p.ears === 'frog') {
    earsSvg = `
      <circle cx="24" cy="24" r="10" fill="${
        p.fur}" stroke="#1e293b" stroke-width="3"/>
      <circle cx="56" cy="24" r="10" fill="${
        p.fur}" stroke="#1e293b" stroke-width="3"/>
    `;
  } else if (p.ears === 'panda') {
    earsSvg = `
      <circle cx="20" cy="22" r="10" fill="#1e293b"/>
      <circle cx="60" cy="22" r="10" fill="#1e293b"/>
    `;
  } else {
    earsSvg = `
      <circle cx="20" cy="24" r="10" fill="${
        p.fur}" stroke="#1e293b" stroke-width="3"/>
      <circle cx="20" cy="24" r="5" fill="${p.inner}"/>
      <circle cx="60" cy="24" r="10" fill="${
        p.fur}" stroke="#1e293b" stroke-width="3"/>
      <circle cx="60" cy="24" r="5" fill="${p.inner}"/>
    `;
  }

  const eyesSvg = mood === 'excited' ? `
    <text x="29" y="45" font-size="13" text-anchor="middle">⭐</text>
    <text x="51" y="45" font-size="13" text-anchor="middle">⭐</text>
  ` :
                                       `
    <circle cx="30" cy="41" r="4" fill="#1e293b"/>
    <circle cx="50" cy="41" r="4" fill="#1e293b"/>
    <circle cx="28.8" cy="39.8" r="1.4" fill="#ffffff"/>
    <circle cx="48.8" cy="39.8" r="1.4" fill="#ffffff"/>
  `;

  const mouthSvg = mood === 'thinking' ? `
    <path d="M34,56 Q40,53 46,56" fill="none" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
    <text x="64" y="20" font-size="14">🤔</text>
  ` :
                                         `
    <path d="M33,53 Q40,60 47,53" fill="none" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
  `;

  const pandaPatches = p.ears === 'panda' ? `
    <ellipse cx="30" cy="41" rx="7" ry="6" fill="#1e293b" opacity="0.22"/>
    <ellipse cx="50" cy="41" rx="7" ry="6" fill="#1e293b" opacity="0.22"/>
  ` :
                                            '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="${
      size}" height="${size}" class="customer-svg" aria-hidden="true">
    <circle cx="40" cy="44" r="36" fill="#e0f2fe"/>
    ${earsSvg}
    <circle cx="40" cy="44" r="24" fill="${
      p.fur}" stroke="#1e293b" stroke-width="3"/>
    <ellipse cx="40" cy="51" rx="12" ry="9" fill="${p.inner}" opacity="0.85"/>
    ${pandaPatches}
    ${eyesSvg}
    <ellipse cx="40" cy="48" rx="4" ry="3" fill="#1e293b"/>
    ${mouthSvg}
    <circle cx="24" cy="49" r="3.5" fill="#fda4af" opacity="0.65"/>
    <circle cx="56" cy="49" r="3.5" fill="#fda4af" opacity="0.65"/>
  </svg>`;
}

/**
 * Renders an illustrated icon for a Factory Upgrade card.
 * @param {string} upgradeId
 * @param {number=} size
 * @return {string}
 */
function renderUpgradeSVG(upgradeId, size = 58) {
  let inner = '';
  if (upgradeId === 'paint_studio') {
    inner = `
      <circle cx="32" cy="34" r="22" fill="#fef3c7" stroke="#1e293b" stroke-width="3"/>
      <circle cx="22" cy="26" r="5" fill="#ef4444"/>
      <circle cx="34" cy="20" r="5" fill="#3b82f6"/>
      <circle cx="44" cy="28" r="5" fill="#22c55e"/>
      <circle cx="40" cy="42" r="5" fill="#ec4899"/>
      <circle cx="24" cy="42" r="4" fill="#ffffff" stroke="#1e293b" stroke-width="2"/>
    `;
  } else if (upgradeId === 'shop_window') {
    inner = `
      <rect x="10" y="20" width="44" height="34" rx="6" fill="#bae6fd" stroke="#1e293b" stroke-width="3"/>
      <path d="M8,22 L56,22 L52,12 L12,12 Z" fill="#f43f5e" stroke="#1e293b" stroke-width="3"/>
      <line x1="24" y1="22" x2="24" y2="54" stroke="#1e293b" stroke-width="2.5"/>
      <line x1="40" y1="22" x2="40" y2="54" stroke="#1e293b" stroke-width="2.5"/>
      <text x="32" y="44" font-size="16" text-anchor="middle">⭐</text>
    `;
  } else if (upgradeId === 'wholesale_card') {
    inner = `
      <rect x="8" y="16" width="48" height="32" rx="7" fill="#facc15" stroke="#1e293b" stroke-width="3"/>
      <rect x="8" y="24" width="48" height="7" fill="#1e293b"/>
      <rect x="14" y="36" width="16" height="6" rx="2" fill="#ffffff"/>
      <text x="45" y="43" font-size="13" text-anchor="middle">📦</text>
    `;
  } else {
    inner = `
      <rect x="16" y="18" width="32" height="32" rx="9" fill="#8b5cf6" stroke="#1e293b" stroke-width="3"/>
      <line x1="32" y1="18" x2="32" y2="9" stroke="#1e293b" stroke-width="3"/>
      <circle cx="32" cy="8" r="4" fill="#fef08a" stroke="#1e293b" stroke-width="2"/>
      <circle cx="25" cy="31" r="4" fill="#22d3ee"/>
      <circle cx="39" cy="31" r="4" fill="#22d3ee"/>
      <path d="M24,42 Q32,46 40,42" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
    `;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${
      size}" height="${size}" class="upgrade-svg" aria-hidden="true">${
      inner}</svg>`;
}

const api = {
  renderToySVG,
  renderMaterialSVG,
  renderCustomerSVG,
  renderUpgradeSVG,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
root.ToyFactorySVG = api;
})(typeof window !== 'undefined' ? window : globalThis);
