// Product art drawn as SVG, so the template ships with no photos and makes no
// image requests. Each product has an "art" type and every colour variant is
// drawn in its own colour. Replace productArt() calls with <img> tags when you
// have real product photos.

const FALLBACK = '#8a8d93';

export const VIEWS = ['front', 'detail', 'pattern'];
export const VIEW_LABELS = { front: 'Front view', detail: 'Close-up', pattern: 'Fabric and finish' };

export function escapeXml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

/** Accepts #rgb or #rrggbb and returns #rrggbb, or the fallback grey. */
export function safeHex(hex) {
  const value = String(hex ?? '').trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(value)) return value;
  if (/^#[0-9a-f]{3}$/.test(value)) return `#${[...value.slice(1)].map((c) => c + c).join('')}`;
  return FALLBACK;
}

function toRgb(hex) {
  const v = safeHex(hex).slice(1);
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
}

function toHex(rgb) {
  return `#${rgb.map((n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')).join('')}`;
}

/** Mixes two colours. amount 0 returns a, 1 returns b. */
export function mix(a, b, amount) {
  const ca = toRgb(a);
  const cb = toRgb(b);
  return toHex(ca.map((v, i) => v + (cb[i] - v) * amount));
}

/** Relative luminance (0 dark to 1 light), as in WCAG. */
export function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function palette(color) {
  const base = safeHex(color);
  const light = luminance(base) > 0.45;
  return {
    base,
    bg: mix(base, '#f6f1e8', 0.84),
    bg2: mix(base, '#ffffff', 0.7),
    dark: mix(base, '#000000', light ? 0.32 : 0.35),
    lightTone: mix(base, '#ffffff', light ? 0.55 : 0.4),
    accent: light ? mix(base, '#3a2a12', 0.55) : '#e8c66a',
    line: light ? mix(base, '#000000', 0.4) : mix(base, '#ffffff', 0.35),
  };
}

const PATTERNS = {
  dots: (c) => `<circle cx="6" cy="6" r="2.2" fill="${c.lightTone}" opacity=".8"/><circle cx="18" cy="18" r="2.2" fill="${c.dark}" opacity=".45"/>`,
  floral: (c) => `<g fill="${c.lightTone}" opacity=".85"><circle cx="12" cy="7" r="3"/><circle cx="17" cy="12" r="3"/><circle cx="12" cy="17" r="3"/><circle cx="7" cy="12" r="3"/></g><circle cx="12" cy="12" r="2.4" fill="${c.accent}"/>`,
  diamond: (c) => `<path d="M12 1 23 12 12 23 1 12Z" fill="none" stroke="${c.lightTone}" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="${c.accent}"/><circle cx="0" cy="0" r="2" fill="${c.dark}"/><circle cx="24" cy="24" r="2" fill="${c.dark}"/>`,
  stripe: (c) => `<rect width="24" height="24" fill="none"/><path d="M0 4h24M0 16h24" stroke="${c.lightTone}" stroke-width="3" opacity=".7"/>`,
  weave: (c) => `<path d="M0 6h24M0 18h24" stroke="${c.dark}" stroke-width="1.2" opacity=".35"/><path d="M6 0v24M18 0v24" stroke="${c.lightTone}" stroke-width="1.2" opacity=".5"/>`,
};

// Each drawing uses the shared ids: P (pattern fill), S (shading gradient).
// Shapes are on a 400 x 500 canvas.
const DRAW = {
  kurta: (c, P, S) => {
    const body = 'M150 70 118 82 72 122 44 232 80 244 106 166 110 432H290L294 166 320 244 356 232 328 122 282 82 250 70Q200 98 150 70Z';
    return `<path d="${body}" fill="${c.base}"/><path d="${body}" fill="url(#${S})"/>
      <path d="M168 66Q200 90 232 66L232 78Q200 102 168 78Z" fill="${c.dark}"/>
      <path d="M200 92V200" stroke="${c.line}" stroke-width="3"/>
      <g fill="${c.line}"><circle cx="207" cy="112" r="4"/><circle cx="207" cy="140" r="4"/><circle cx="207" cy="168" r="4"/></g>
      <path d="M110 380 120 432M290 380 280 432M112 418H288" stroke="${c.line}" stroke-width="2" opacity=".6" fill="none"/>
      <path d="M120 240h36v40h-36z" fill="none" stroke="${c.line}" stroke-width="2" opacity=".35"/>`;
  },
  kurti: (c, P, S) => {
    const body = 'M155 72 124 84 84 128 70 214 104 222 118 166 116 230 80 432Q200 452 320 432L284 230 282 166 296 222 330 214 316 128 276 84 245 72Q200 104 155 72Z';
    return `<path d="${body}" fill="${c.base}"/><path d="${body}" fill="url(#${P})"/><path d="${body}" fill="url(#${S})"/>
      <path d="M170 70Q200 120 230 70" fill="none" stroke="${c.accent}" stroke-width="5"/>
      <path d="M84 422Q200 444 316 422" fill="none" stroke="${c.accent}" stroke-width="6"/>
      <path d="M72 206 104 214M328 206 296 214" stroke="${c.accent}" stroke-width="5"/>`;
  },
  suit: (c, P, S) => {
    const shirt = 'M152 66 122 78 86 118 70 222 102 230 116 160 118 410H282L284 160 298 230 330 222 314 118 278 78 248 66Q200 96 152 66Z';
    return `<path d="M136 400h56l-6 72h-44zM208 400h56l-6 72h-44z" fill="${c.dark}"/>
      <path d="${shirt}" fill="${c.base}"/><path d="${shirt}" fill="url(#${S})"/>
      <path d="M166 66Q200 150 234 66" fill="none" stroke="${c.accent}" stroke-width="6"/>
      <g fill="${c.accent}"><circle cx="200" cy="150" r="5"/><circle cx="186" cy="128" r="3.5"/><circle cx="214" cy="128" r="3.5"/><circle cx="178" cy="104" r="3"/><circle cx="222" cy="104" r="3"/></g>
      <path d="M118 120 154 72 300 360 262 392Z" fill="${c.lightTone}" opacity=".85"/><path d="M118 120 154 72 300 360 262 392Z" fill="url(#${P})"/>
      <path d="M262 392 300 360M118 400H282" stroke="${c.accent}" stroke-width="4"/>`;
  },
  waistcoat: (c, P, S) => {
    const body = 'M150 76 124 92 118 168Q110 176 114 188V410L196 426V196L170 92ZM250 76 276 92 282 168Q290 176 286 188V410L204 426V196L230 92Z';
    return `<path d="M150 76Q200 66 250 76L232 100 200 200 168 100Z" fill="#f2efe6"/>
      <path d="M180 74H220V92H180Z" fill="${c.dark}"/>
      <path d="${body}" fill="${c.base}"/><path d="${body}" fill="url(#${P})"/><path d="${body}" fill="url(#${S})"/>
      <g fill="${c.accent}"><circle cx="212" cy="236" r="5"/><circle cx="212" cy="276" r="5"/><circle cx="212" cy="316" r="5"/><circle cx="212" cy="356" r="5"/></g>
      <path d="M136 300H180M222 300H266M240 180H270" stroke="${c.line}" stroke-width="4" stroke-linecap="round"/>`;
  },
  shawl: (c, P, S) => {
    const cloth = 'M90 100H310V380H90Z';
    return `<path d="${cloth}" fill="${c.base}"/><path d="${cloth}" fill="url(#${P})"/>
      <path d="M90 100H310L200 210Z" fill="${c.dark}" opacity=".35"/>
      <path d="M90 100 200 210 310 100" fill="none" stroke="${c.lightTone}" stroke-width="2"/>
      <path d="M90 360H310" stroke="${c.accent}" stroke-width="6"/>
      <path d="${cloth}" fill="url(#${S})"/>
      <g stroke="${c.dark}" stroke-width="3" stroke-linecap="round">${Array.from({ length: 23 }, (_, i) => `<path d="M${94 + i * 9.6} 382v${24 + (i % 3) * 6}"/>`).join('')}</g>`;
  },
  khussa: (c, P, S) => {
    const shoe = 'M52 330C50 296 84 282 126 280L228 278C270 276 310 296 338 290 348 288 356 280 352 270 364 286 350 312 318 328 286 340 160 344 52 330Z';
    return `<g transform="translate(200 300) scale(1.08) translate(-200 -300)"><g transform="translate(26 -40) scale(.94)"><path d="${shoe}" fill="${c.dark}"/></g>
      <path d="${shoe}" fill="${c.base}"/><path d="${shoe}" fill="url(#${P})"/><path d="${shoe}" fill="url(#${S})"/>
      <path d="M86 292Q120 274 168 282" fill="none" stroke="#2a1d14" stroke-width="10" stroke-linecap="round"/>
      <path d="M200 286Q250 282 300 304" fill="none" stroke="${c.accent}" stroke-width="5" stroke-dasharray="2 7" stroke-linecap="round"/>
      <path d="M52 330C160 346 286 342 318 328L320 340C286 354 150 356 54 342Z" fill="#3a2a1d"/></g>`;
  },
  chappal: (c, P, S) => {
    const sole = (x) => `M${x + 55} 90C${x + 100} 90 ${x + 112} 140 ${x + 110} 210L${x + 104} 380C${x + 102} 420 ${x + 8} 420 ${x + 6} 380L${x} 210C${x - 2} 140 ${x + 10} 90 ${x + 55} 90Z`;
    const one = (x) => `<path d="${sole(x)}" fill="#3a2a1d"/><path d="${sole(x)}" transform="translate(4 -6)" fill="${c.base}"/>
      <path d="M${x + 6} 150H${x + 116}V200H${x + 6}Z" fill="${c.dark}"/><path d="M${x + 6} 150H${x + 116}V200H${x + 6}Z" fill="url(#${P})"/>
      <path d="M${x + 22} 240H${x + 102}V270H${x + 22}Z" fill="${c.dark}"/><rect x="${x + 90}" y="236" width="18" height="38" rx="3" fill="none" stroke="#d8b25a" stroke-width="5"/>
      <path d="M${x + 30} 120Q${x + 59} 100 ${x + 88} 120" fill="none" stroke="${c.line}" stroke-width="3" stroke-dasharray="3 6"/>`;
    return `<g>${one(76)}${one(214)}</g><path d="M60 80H340V430H60Z" fill="url(#${S})" opacity=".5"/>`;
  },
  watch: (c, P, S) => `<rect x="160" y="30" width="80" height="440" rx="30" fill="${c.dark}"/>
      <g stroke="${c.base}" stroke-width="2" opacity=".6">${Array.from({ length: 6 }, (_, i) => `<path d="M168 ${70 + i * 22}H232M168 ${330 + i * 22}H232"/>`).join('')}</g>
      <circle cx="200" cy="250" r="100" fill="${c.base}"/><circle cx="200" cy="250" r="100" fill="url(#${S})"/>
      <rect x="296" y="238" width="20" height="24" rx="4" fill="${c.dark}"/>
      <circle cx="200" cy="250" r="80" fill="#1d2230"/><circle cx="200" cy="250" r="80" fill="url(#${S})" opacity=".6"/>
      <g stroke="#e9eef6" stroke-width="4" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        const r1 = i % 3 === 0 ? 58 : 64;
        return `<path d="M${(200 + Math.sin(a) * r1).toFixed(1)} ${(250 - Math.cos(a) * r1).toFixed(1)}L${(200 + Math.sin(a) * 72).toFixed(1)} ${(250 - Math.cos(a) * 72).toFixed(1)}"/>`;
      }).join('')}</g>
      <circle cx="176" cy="268" r="14" fill="none" stroke="${c.base}" stroke-width="2"/><circle cx="224" cy="268" r="14" fill="none" stroke="${c.base}" stroke-width="2"/>
      <path d="M200 250 200 196M200 250 236 262" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/><path d="M200 250 160 220" stroke="#e8c66a" stroke-width="2"/><circle cx="200" cy="250" r="6" fill="${c.base}"/>`,
  handbag: (c, P, S) => {
    const body = 'M96 200H304L330 412Q332 430 314 430H86Q68 430 70 412Z';
    return `<path d="M146 204C146 92 254 92 254 204" fill="none" stroke="${c.dark}" stroke-width="16" stroke-linecap="round"/>
      <path d="${body}" fill="${c.base}"/><path d="${body}" fill="url(#${P})"/><path d="${body}" fill="url(#${S})"/>
      <path d="M90 250H310" stroke="${c.dark}" stroke-width="4"/><rect x="184" y="238" width="32" height="26" rx="5" fill="#d8b25a"/>
      <path d="M90 412H310" stroke="${c.line}" stroke-width="2" stroke-dasharray="4 6" opacity=".7"/>`;
  },
  wallet: (c, P, S) => {
    const body = 'M86 170H314Q330 170 330 186V334Q330 350 314 350H86Q70 350 70 334V186Q70 170 86 170Z';
    return `<rect x="110" y="140" width="120" height="60" rx="6" fill="#e9eef6"/><rect x="130" y="150" width="120" height="60" rx="6" fill="#c9d4e6"/>
      <path d="${body}" fill="${c.base}"/><path d="${body}" fill="url(#${P})"/><path d="${body}" fill="url(#${S})"/>
      <path d="M200 170V350" stroke="${c.dark}" stroke-width="4"/>
      <path d="${body}" fill="none" stroke="${c.line}" stroke-width="2" stroke-dasharray="5 6" transform="translate(200 260) scale(.94) translate(-200 -260)"/>`;
  },
  cushion: (c, P, S) => {
    const body = 'M86 106Q200 132 314 106Q292 250 314 394Q200 368 86 394Q108 250 86 106Z';
    return `<path d="${body}" fill="${c.base}"/><path d="${body}" fill="url(#${P})"/>
      <circle cx="200" cy="250" r="54" fill="${c.dark}"/><circle cx="200" cy="250" r="54" fill="url(#${P})"/><circle cx="200" cy="250" r="20" fill="${c.accent}"/>
      <path d="${body}" fill="url(#${S})"/>
      <path d="M100 120Q200 144 300 120M100 380Q200 356 300 380" fill="none" stroke="${c.accent}" stroke-width="4" opacity=".8"/>`;
  },
  bedsheet: (c, P, S) => {
    const layer = (y, fill) => `<path d="M70 ${y}H330Q342 ${y} 342 ${y + 12}V${y + 50}Q342 ${y + 62} 330 ${y + 62}H70Q58 ${y + 62} 58 ${y + 50}V${y + 12}Q58 ${y} 70 ${y}Z" fill="${fill}"/>`;
    return `${layer(340, c.dark)}${layer(280, c.base)}<path d="M58 292H342V330H58Z" fill="url(#${P})"/>${layer(220, c.lightTone)}
      <path d="M110 120H290Q320 120 320 150V184Q320 214 290 214H110Q80 214 80 184V150Q80 120 110 120Z" fill="#fbf8f1"/><path d="M110 120H290Q320 120 320 150V184Q320 214 290 214H110Q80 214 80 184V150Q80 120 110 120Z" fill="url(#${P})" opacity=".6"/>
      <path d="M58 220H342V402H58Z" fill="url(#${S})" opacity=".5"/>
      <path d="M96 132H304" stroke="${c.accent}" stroke-width="3" stroke-dasharray="6 6"/>`;
  },
  rug: (c, P, S) => `<g stroke="#d9cbb0" stroke-width="3">${Array.from({ length: 21 }, (_, i) => `<path d="M${90 + i * 11} 40v22M${90 + i * 11} 438v22"/>`).join('')}</g>
      <rect x="80" y="60" width="240" height="380" rx="6" fill="${c.base}"/>
      <rect x="96" y="76" width="208" height="348" fill="none" stroke="${c.lightTone}" stroke-width="12"/>
      <rect x="96" y="76" width="208" height="348" fill="none" stroke="url(#${P})" stroke-width="12"/>
      <path d="M200 140 268 250 200 360 132 250Z" fill="${c.dark}"/><path d="M200 140 268 250 200 360 132 250Z" fill="url(#${P})"/>
      <path d="M200 190 236 250 200 310 164 250Z" fill="${c.accent}"/><circle cx="200" cy="250" r="12" fill="${c.base}"/>
      <rect x="80" y="60" width="240" height="380" rx="6" fill="url(#${S})"/>`,
  lamp: (c, P, S) => `<circle cx="200" cy="160" r="150" fill="#fff6d8" opacity=".55"/>
      <path d="M126 80H274L320 230H80Z" fill="#efe4cc"/><path d="M126 80H274L320 230H80Z" fill="url(#${P})" opacity=".35"/><path d="M80 230H320" stroke="#d8c9a6" stroke-width="6"/>
      <rect x="190" y="230" width="20" height="140" fill="${c.base}"/><ellipse cx="200" cy="300" rx="38" ry="44" fill="${c.base}"/><ellipse cx="200" cy="300" rx="38" ry="44" fill="url(#${S})"/>
      <path d="M130 420Q130 380 200 380Q270 380 270 420Z" fill="${c.dark}"/><path d="M130 420Q130 380 200 380Q270 380 270 420Z" fill="url(#${S})"/>`,
  mug: (c, P, S) => {
    const body = 'M120 170H280V370Q280 410 240 410H160Q120 410 120 370Z';
    return `<path d="M280 220Q340 220 340 280Q340 340 280 340" fill="none" stroke="#f4f1ea" stroke-width="24"/><path d="M280 220Q340 220 340 280Q340 340 280 340" fill="none" stroke="${c.base}" stroke-width="6" opacity=".5"/>
      <path d="${body}" fill="#f8f6f0"/><path d="${body}" fill="url(#${P})"/>
      <path d="M120 186H280M120 390H280" stroke="${c.base}" stroke-width="8"/>
      <g fill="${c.base}"><circle cx="200" cy="290" r="26"/><circle cx="200" cy="244" r="15"/><circle cx="200" cy="336" r="15"/><circle cx="154" cy="290" r="15"/><circle cx="246" cy="290" r="15"/></g><circle cx="200" cy="290" r="10" fill="#f8f6f0"/>
      <ellipse cx="200" cy="170" rx="80" ry="12" fill="#e6e1d6"/><path d="${body}" fill="url(#${S})"/>`;
  },
  sunglasses: (c, P, S) => `<path d="M64 200 40 170M336 200 360 170" stroke="${c.base}" stroke-width="10" stroke-linecap="round"/>
      <rect x="62" y="196" width="124" height="100" rx="26" fill="${c.base}"/><rect x="214" y="196" width="124" height="100" rx="26" fill="${c.base}"/>
      <rect x="74" y="208" width="100" height="76" rx="18" fill="#1f2a36"/><rect x="226" y="208" width="100" height="76" rx="18" fill="#1f2a36"/>
      <path d="M84 222 120 214M236 222 272 214" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity=".45"/>
      <path d="M186 226Q200 210 214 226" fill="none" stroke="${c.base}" stroke-width="10"/>
      <rect x="62" y="196" width="276" height="100" fill="url(#${S})" opacity=".6"/>`,
};

const ART_PATTERN = {
  kurta: 'weave', kurti: 'dots', suit: 'floral', waistcoat: 'weave', shawl: 'floral', khussa: 'floral', chappal: 'weave',
  watch: 'weave', handbag: 'weave', wallet: 'weave', cushion: 'diamond', bedsheet: 'stripe', rug: 'diamond', lamp: 'weave',
  mug: 'floral', sunglasses: 'weave',
};

// Centre point and zoom for the close-up view of each drawing.
const FOCUS = {
  kurta: [200, 150, 1.8], kurti: [200, 160, 1.8], suit: [200, 150, 1.8], waistcoat: [200, 230, 1.7], shawl: [200, 300, 1.7],
  khussa: [210, 305, 1.5], chappal: [150, 220, 1.7], watch: [200, 250, 1.6], handbag: [200, 260, 1.6], wallet: [200, 260, 1.7],
  cushion: [200, 250, 1.6], bedsheet: [200, 260, 1.5], rug: [200, 250, 1.6], lamp: [200, 220, 1.5], mug: [210, 290, 1.7],
  sunglasses: [200, 246, 1.6],
};

export const ART_TYPES = Object.keys(DRAW);

function fallbackDraw(c, P, S) {
  return `<rect x="100" y="120" width="200" height="260" rx="20" fill="${c.base}"/><rect x="100" y="120" width="200" height="260" rx="20" fill="url(#${S})"/>`;
}

/**
 * Returns an SVG string.
 * options: { art, color, view = 'front', label, uid, cover }
 * uid keeps gradient and pattern ids unique when many drawings share a page.
 * cover: true fills a box of any shape (like CSS object-fit: cover).
 */
export function productArt({ art, color, view = 'front', label = '', uid = 'a', cover = false }) {
  const c = palette(color);
  const id = String(uid).replace(/[^a-zA-Z0-9_-]/g, '') || 'a';
  const P = `${id}-p`;
  const S = `${id}-s`;
  const G = `${id}-g`;
  const kind = ART_PATTERN[art] || 'dots';
  const draw = DRAW[art] || fallbackDraw;
  const scale = view === 'pattern' ? 3 : 1;
  const defs = `<defs>
    <pattern id="${P}" width="${24 * scale}" height="${24 * scale}" patternUnits="userSpaceOnUse"><g transform="scale(${scale})">${PATTERNS[kind](c)}</g></pattern>
    <linearGradient id="${S}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".22"/><stop offset=".55" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity=".18"/></linearGradient>
    <radialGradient id="${G}" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="${c.bg2}"/><stop offset="1" stop-color="${c.bg}"/></radialGradient>
  </defs>`;
  let body;
  if (view === 'pattern') {
    body = `<rect width="400" height="500" fill="${c.base}"/><rect width="400" height="500" fill="url(#${P})"/>
      <circle cx="200" cy="250" r="120" fill="none" stroke="#ffffff" stroke-width="6" opacity=".75"/>
      <rect width="400" height="500" fill="url(#${S})"/>`;
  } else {
    const drawing = draw(c, P, S);
    const shadow = '<ellipse cx="200" cy="462" rx="150" ry="16" fill="#000000" opacity=".08"/>';
    const [fx, fy, zoom] = FOCUS[art] || [200, 250, 1.6];
    body = view === 'detail'
      ? `<g transform="translate(200 250) scale(${zoom}) translate(${-fx} ${-fy})">${drawing}</g>`
      : `${shadow}${drawing}`;
  }
  const title = label ? `<title>${escapeXml(label)}</title>` : '';
  const a11y = label ? `role="img" aria-label="${escapeXml(label)}"` : 'aria-hidden="true"';
  const fit = cover ? ' preserveAspectRatio="xMidYMid slice"' : '';
  return `<svg class="art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"${fit} ${a11y} focusable="false">${title}${defs}<rect width="400" height="500" fill="url(#${G})"/>${body}</svg>`;
}

/** Small round swatch for colour pickers and cart lines. */
export function swatchStyle(hex) {
  return `--swatch: ${safeHex(hex)}`;
}
