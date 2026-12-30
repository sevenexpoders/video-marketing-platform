/**
 * Sample project names for tests: of the shared schema here, and of the
 * database's own check when the projects migration is tried out. Not part of
 * the built package.
 */

/** Names in many scripts, with emoji and the joiners they need. All must pass unchanged. */
export const MULTILINGUAL_NAMES = [
  'Café tour 🎬',
  'إطلاق المنتج ٢٠٢٧',
  'השקה 2027 גרסה 2',
  'می‌خواهم ویدیو', // Persian, with a zero-width non-joiner
  'नमस्ते दुनिया',
  'क्‍ष प्रचार', // Devanagari, with a zero-width joiner
  'தமிழ் விளம்பரம்',
  'বাংলা ভিডিও',
  'สวัสดีครับ',
  'Tiếng Việt: chiến dịch mùa hè',
  '春季新品发布',
  'ショート動画\u3000第1話', // ideographic space inside
  '여름 캠페인',
  'Запуск продукта',
  'Καλοκαίρι',
  'ሰላም ዓለም',
  'ქართული',
  'Prix 100\u00A0€',
  '👩‍👩‍👧‍👦 Family',
  '🏳️‍🌈 Pride',
  '👍🏽 1️⃣ ❤️',
  '🇬🇧 🇮🇳 🇯🇵',
  '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F} England',
  '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F} Scotland',
  '\u{1F3F4}\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F} Wales',
  '🎬',
  '!!!',
];

/** Names that must be refused, with what is wrong in them. */
export const REFUSED_NAMES: [name: string, what: string][] = [
  ['A\u202Eevil', 'right-to-left override'],
  ['a\u202Ab', 'left-to-right embedding'],
  ['\u2066isolated\u2069', 'directional isolates'],
  ['a\u200Eb', 'left-to-right mark'],
  ['a\u200Fb', 'right-to-left mark'],
  ['a\u061Cb', 'Arabic letter mark'],
  ['a\u200Bb', 'zero-width space'],
  ['a\u2060b', 'word joiner'],
  ['a\uFEFFb', 'byte order mark inside'],
  ['co\u00ADop', 'soft hyphen'],
  ['x\u180Ey', 'Mongolian vowel separator'],
  ['hi\u{E0041}\u{E0042}', 'tag characters outside a flag'],
  ['\u{1F3F4}\u{E0067}\u{E0062}\u{E0078}\u{E0078}\u{E007F}', 'a made-up tag flag'],
  ['a\u{E007F}', 'a lone cancel tag'],
  ['a\uE000b', 'private use'],
  ['a\u{F0000}b', 'supplementary private use'],
  ['a\uD800b', 'unpaired high surrogate'],
  ['a\uDC00', 'unpaired low surrogate'],
  ['a\u2028b', 'line separator'],
  ['a\u2029b', 'paragraph separator'],
  ['a\u034Fb', 'combining grapheme joiner'],
  ['\u3164', 'Hangul filler'],
  ['\u115F\u1160', 'Hangul choseong and jungseong fillers'],
  ['\uFFA0', 'halfwidth Hangul filler'],
  ['\u2800', 'blank Braille pattern'],
  ['\u200D\u200D', 'only joiners'],
  ['\u0301\u0301', 'only combining marks'],
  ['Line\nbreak', 'line break'],
  ['Tab\there', 'tab'],
  ['Null\u0000byte', 'NUL'],
  ['a\u0085b', 'next line (C1 control)'],
];
