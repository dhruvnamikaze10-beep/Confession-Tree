// All the drawings: trees, toppers, trims and ornaments, as SVG strings.
// To add an option, add it to one of the tables below and draw it in the matching function.
// Keep the option names in lib/store.js in step, because the server checks them.

const TREES = {
  pine:  { name: 'Pine',       base: '#1c7a54', shade: '#12593d', deep: '#0a3c29', light: '#43a478' },
  frost: { name: 'Frosted',    base: '#f7e6e6', shade: '#dcbcc2', deep: '#a87883', light: '#ffffff' },
  blush: { name: 'Pink',       base: '#f48ba4', shade: '#d4637f', deep: '#98344f', light: '#ffbccb' },
  blue:  { name: 'Night blue', base: '#2f74a3', shade: '#1f547b', deep: '#123754', light: '#61a3cd' },
  gold:  { name: 'Gold',       base: '#e3a72f', shade: '#b97c17', deep: '#7d4d0b', light: '#fbd06a' },
};

const TOPPERS = { star: 'Star', parol: 'Parol', bow: 'Bow', snowflake: 'Snowflake' };
const TRIMS = { lights: 'Lights', ribbon: 'Ribbon', snow: 'Snow' };

const SHAPES = {
  ball: 'Ball', parol: 'Parol', heart: 'Heart', bell: 'Bell',
  cane: 'Candy cane', mitten: 'Mitten', gift: 'Gift', cookie: 'Gingerbread',
};

const COLORS = {
  red:    { name: 'Red',    base: '#e22f45', shade: '#a81529', light: '#ff8391' },
  yellow: { name: 'Yellow', base: '#ffc933', shade: '#d6940f', light: '#ffe9a3' },
  pink:   { name: 'Pink',   base: '#ff9fb4', shade: '#dd6c87', light: '#ffd6df' },
  white:  { name: 'White',  base: '#fff6f1', shade: '#d9bfc1', light: '#ffffff' },
  blue:   { name: 'Blue',   base: '#63bfe6', shade: '#2f87b3', light: '#bfe9fb' },
  orange: { name: 'Orange', base: '#ff8242', shade: '#c9531a', light: '#ffc19c' },
};

const pick = (table, key) => (Object.hasOwn(table, key) ? table[key] : Object.values(table)[0]);
let uid = 0;
const escapeXML = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(' ')})`; };

// ---------- small helpers ----------
function starPoints(cx, cy, outer, inner, points = 5) {
  return Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI * i) / points - Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)].map((n) => +n.toFixed(1));
  });
}

function facetStar(cx, cy, outer, inner, a, b) {
  const p = starPoints(cx, cy, outer, inner);
  return p.map((q, i) => {
    const next = p[(i + 1) % p.length];
    return `<path d="M${cx} ${cy}L${q}L${next}Z" fill="${i % 2 ? b : a}"/>`;
  }).join('');
}

// ---------- ornaments: hang from 0,0 and reach about 58 down ----------
function ornament(shape, colorKey) {
  const c = pick(COLORS, colorKey);
  const contrast = colorKey === 'white' ? '#e22f45' : '#fff6f1';
  const cap = '<path d="M0-2V6" stroke="#ffe9a3" stroke-width="2"/><rect x="-5" y="4" width="10" height="7" rx="2" fill="#ffc933"/>';
  switch (shape) {
    case 'parol':
      return `<path d="M0-2V8" stroke="#ffe9a3" stroke-width="2"/>
        <path d="M-15 50l-6 16M-13 50l0 17M-11 50l6 14M15 50l6 16M13 50l0 17M11 50l-6 14" stroke="${c.light}" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="0" cy="32" r="21" fill="none" stroke="${contrast}" stroke-width="3"/>
        ${facetStar(0, 32, 26, 11, c.base, c.shade)}
        <circle cx="0" cy="32" r="5" fill="${contrast}"/>`;
    case 'heart':
      return `${cap}<path d="M0 58C-34 36-28 9-12 9C-4 9 0 15 0 20C0 15 4 9 12 9C28 9 34 36 0 58Z" fill="${c.base}"/>
        <path d="M0 58C34 36 28 9 12 9C24 22 15 42 0 58Z" fill="${c.shade}"/>
        <path d="M-17 28C-17 21-14 17-10 17" fill="none" stroke="${c.light}" stroke-width="4" stroke-linecap="round"/>`;
    case 'bell':
      return `${cap}<circle cx="0" cy="53" r="6" fill="${c.shade}"/>
        <path d="M0 9C-15 9-14 25-16 37Q-18 45-24 50H24Q18 45 16 37C14 25 15 9 0 9Z" fill="${c.base}"/>
        <path d="M0 9C15 9 14 25 16 37Q18 45 24 50H8C12 36 11 18 0 9Z" fill="${c.shade}"/>
        <path d="M-16 37H16" stroke="${contrast}" stroke-width="4"/>
        <path d="M-8 18Q-9 24-9 30" fill="none" stroke="${c.light}" stroke-width="4" stroke-linecap="round"/>`;
    case 'cane':
      return `<path d="M2-2V8" stroke="#ffe9a3" stroke-width="2"/>
        <g fill="none" stroke-width="12"><path d="M13 58V21A11 11 0 0 0-9 21V27" stroke="${c.base}" stroke-linecap="round"/>
        <path d="M13 56V21A11 11 0 0 0-9 21V27" stroke="${contrast}" stroke-dasharray="7 9"/>
        <path d="M17.500 56V21" stroke="#3a0711" stroke-opacity=".18" stroke-width="3"/></g>`;
    case 'mitten':
      return `<path d="M0-2V10" stroke="#ffe9a3" stroke-width="2"/>
        <path d="M-10 28C-28 20-30 38-12 47Z" fill="${c.base}"/>
        <path d="M-14 18H14V40C14 63-14 63-14 40Z" fill="${c.base}"/>
        <path d="M14 18V40C14 53 5 58-3 57C6 48 7 32 5 18Z" fill="${c.shade}"/>
        <path d="M-8 34l4-4 4 4 4-4 4 4" fill="none" stroke="${contrast}" stroke-width="3" stroke-linejoin="round"/>
        <rect x="-17" y="9" width="34" height="12" rx="5" fill="${contrast}"/>`;
    case 'gift':
      return `<path d="M0-2V8" stroke="#ffe9a3" stroke-width="2"/>
        <rect x="-21" y="22" width="42" height="34" rx="2" fill="${c.base}"/><path d="M8 22H21V54a2 2 0 0 1-2 2H8Z" fill="${c.shade}"/>
        <rect x="-24" y="16" width="48" height="11" rx="2" fill="${c.light}"/>
        <path d="M-5 16H5V56H-5Z" fill="${contrast}"/>
        <path d="M0 16C-18 16-18 2-8 4C-3 5 0 11 0 16C0 11 3 5 8 4C18 2 18 16 0 16Z" fill="${contrast}" stroke="${c.shade}" stroke-width="1.500"/>`;
    case 'cookie':
      return `<path d="M0-2V8" stroke="#ffe9a3" stroke-width="2"/>
        <g stroke-linecap="round" fill="none"><path d="M-17 34H17M-1 42L-10 55M1 42L10 55" stroke="#8f4a1c" stroke-width="14"/>
        <path d="M-17 33H16M0 28V43M-1 41L-10 54M1 41L9 54" stroke="#c47433" stroke-width="12"/></g>
        <circle cx="0" cy="17" r="12" fill="#c47433"/><path d="M5 6A12 12 0 0 1 4 28.400A16 16 0 0 0 5 6Z" fill="#8f4a1c"/>
        <circle cx="-4" cy="15" r="1.800" fill="#fff6f1"/><circle cx="4" cy="15" r="1.800" fill="#fff6f1"/>
        <path d="M-4 20Q0 24 4 20" fill="none" stroke="#fff6f1" stroke-width="2" stroke-linecap="round"/>
        <path d="M-10 28H10" stroke="${c.base}" stroke-width="6" stroke-linecap="round"/><path d="M6 29V40" stroke="${c.shade}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="-2" cy="38" r="2.400" fill="${c.light}"/><circle cx="-2" cy="46" r="2.400" fill="${c.light}"/>`;
    default:
      return `${cap}<circle cx="0" cy="33" r="23" fill="${c.base}"/>
        <path d="M-22.500 29Q0 41 22.500 29" fill="none" stroke="${contrast}" stroke-width="5"/>
        <path d="M15 15.500A23 23 0 1 1-15 50.500A27 27 0 0 0 15 15.500Z" fill="${c.shade}" fill-opacity=".75"/>
        <ellipse cx="-9" cy="23" rx="4" ry="6.500" transform="rotate(35-9 23)" fill="${c.light}"/>`;
  }
}

const ornamentIcon = (shape, color) => `<svg viewBox="-34 -6 68 76" aria-hidden="true">${ornament(shape, color)}</svg>`;

// ---------- toppers: centred on 0,0 ----------
function topper(kind) {
  switch (kind) {
    case 'parol':
      return `<path d="M-27 34l-14 34M-25 35l-6 36M-22 36l3 34M27 34l14 34M25 35l6 36M22 36l-3 34" stroke="#ff9fb4" stroke-width="3.500" stroke-linecap="round"/>
        <circle r="38" fill="none" stroke="#63bfe6" stroke-width="7"/><circle r="38" fill="none" stroke="#fff6f1" stroke-width="7" stroke-dasharray="6 12"/>
        ${facetStar(0, 0, 50, 20, '#ffc933', '#ff8242')}
        <circle r="11" fill="#e22f45"/><circle r="5" fill="#ffe9a3"/>`;
    case 'bow':
      return `<path d="M-6 6L-30 58L-13 50L-4 62L4 8Z" fill="#dcbcc2"/><path d="M6 6L30 58L13 50L4 62L-4 8Z" fill="#fff6f1"/>
        <path d="M0 0C-22-40-64-34-58-4C-54 22-22 18 0 0Z" fill="#fff6f1"/><path d="M0 0C-20-14-44-18-46-6C-46 8-20 8 0 0Z" fill="#dcbcc2"/>
        <path d="M0 0C22-40 64-34 58-4C54 22 22 18 0 0Z" fill="#fff6f1"/><path d="M0 0C20-14 44-18 46-6C46 8 20 8 0 0Z" fill="#dcbcc2"/>
        <rect x="-13" y="-13" width="26" height="25" rx="8" fill="#ffffff"/><path d="M4-13H5a8 8 0 0 1 8 8V4a8 8 0 0 1-8 8H1Q8 0 4-13Z" fill="#dcbcc2"/>`;
    case 'snowflake': {
      const arm = '<path d="M0 0V-48M0-20L-11-31M0-20L11-31M0-33L-9-42M0-33L9-42"/>';
      return `<g fill="none" stroke="#ffffff" stroke-width="6.500" stroke-linecap="round">${[0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a})">${arm}</g>`).join('')}</g><circle r="7" fill="#63bfe6"/>`;
    }
    default:
      return `${facetStar(0, 0, 50, 21, '#ffd95e', '#e39c17')}`;
  }
}

const topperIcon = (kind) => `<svg viewBox="-66 -66 132 142" aria-hidden="true">${topper(kind)}</svg>`;

// ---------- the tree: five fans of folded paper ----------
const CX = 300;
const TIERS = [
  { y0: 118, y1: 226, w0: 6,   w1: 98,  n: 5 },
  { y0: 176, y1: 320, w0: 34,  w1: 146, n: 7 },
  { y0: 266, y1: 418, w0: 62,  w1: 192, n: 7 },
  { y0: 360, y1: 518, w0: 92,  w1: 236, n: 9 },
  { y0: 456, y1: 622, w0: 126, w1: 276, n: 11 },
];
const TIP = 27; // how far each fold hangs below the hem
const hemY = (t, k) => t.y1 + 20 * (1 - k * k);
const n1 = (v) => +v.toFixed(1);

// One crease running from the top of a tier to its hem. k is -1 at the left edge, 1 at the right.
function crease(t, k) {
  const mid = t.w0 + (t.w1 - t.w0) * 0.34;
  return { top: `${n1(CX + k * t.w0)} ${n1(t.y0 - 8 * (1 - k * k))}`, bend: `${n1(CX + k * mid)} ${n1(t.y0 + (t.y1 - t.y0) * 0.7)}`, x: n1(CX + k * t.w1), y: n1(hemY(t, k)) };
}
const folds = (t) => Array.from({ length: t.n }, (_, j) => {
  const k0 = (j / t.n) * 2 - 1, k1 = ((j + 1) / t.n) * 2 - 1, k = (k0 + k1) / 2;
  return { k, a: crease(t, k0), b: crease(t, k1), top: crease(t, k), tip: [n1(CX + k * t.w1), n1(hemY(t, k) + TIP)] };
});
const toTip = (f) => `Q${n1(f.a.x + (f.tip[0] - f.a.x) * 0.22)} ${n1(f.tip[1] - 3)} ${f.tip[0]} ${f.tip[1]}`;
const fromTip = (f) => `Q${n1(f.b.x + (f.tip[0] - f.b.x) * 0.22)} ${n1(f.tip[1] - 3)} ${f.b.x} ${f.b.y}`;

function outline(t) {
  const all = folds(t), a = all[0].a, b = all[all.length - 1].b;
  return `M${a.top}Q${a.bend} ${a.x} ${a.y}${all.map((f) => toTip(f) + fromTip(f)).join('')}Q${b.bend} ${b.top}Q${CX} ${t.y0 - 18} ${a.top}Z`;
}

// Light comes from the left, so paper gets darker toward the right and on the far side of every fold.
function tone(c, v) {
  if (v < 0.4) return mix(c.light, c.base, v / 0.4);
  if (v < 0.8) return mix(c.base, c.shade, (v - 0.4) / 0.4);
  return mix(c.shade, c.deep, Math.min(1, (v - 0.8) / 0.45));
}

const pleats = (t, c) => folds(t).map((f) => {
  const v = ((f.k + 1) / 2) * 0.72;
  const spine = `Q${f.top.bend} ${f.top.top}`;
  return `<path d="M${f.a.top}Q${f.a.bend} ${f.a.x} ${f.a.y}${toTip(f)}${spine}Z" fill="${tone(c, v)}" stroke="${tone(c, v)}"/>
    <path d="M${f.top.top}Q${f.top.bend} ${f.tip[0]} ${f.tip[1]}${fromTip(f)}Q${f.b.bend} ${f.b.top}Z" fill="${tone(c, v + 0.3)}" stroke="${tone(c, v + 0.3)}"/>`;
}).join('');

const snowCaps = (t) => folds(t).map((f, j) => `<path d="M${f.a.x} ${f.a.y - 7}V${f.a.y}${toTip(f)}${fromTip(f)}V${f.b.y - 7}Q${n1(f.tip[0] + (j % 2 ? 9 : -9))} ${f.tip[1] - (j % 2 ? 6 : 16)} ${f.a.x} ${f.a.y - 7}Z" fill="${mix('#fff8f4', '#dcb9c1', Math.max(0, f.k * 0.5 + 0.35))}"/>`).join('');

function halfWidthAt(t, y) {
  const c = t.w0 + (t.w1 - t.w0) * 0.34, cy = t.y0 + (t.y1 - t.y0) * 0.7;
  let best = t.w0;
  for (let s = 0; s <= 1; s += 0.02) {
    if ((1 - s) ** 2 * t.y0 + 2 * s * (1 - s) * cy + s * s * t.y1 <= y) best = (1 - s) ** 2 * t.w0 + 2 * s * (1 - s) * c + s * s * t.w1;
  }
  return best;
}

const BULBS = ['#ffc933', '#ff9fb4', '#fff6f1', '#63bfe6', '#ff8242'];
const BULB_COUNT = 36; // 6 + 8 + 10 + 12, one row on each tier below the top

function garland(t, i, kind, c, lit, glowId) {
  if (i === 0) return '';
  const yL = t.y1 - 36, yR = t.y1 - 20, dip = (yL + yR) / 2 + 66;
  const wL = halfWidthAt(t, yL) + 5, wR = halfWidthAt(t, yR) + 5;
  const d = `M${n1(CX - wL)} ${yL}Q${CX} ${dip} ${n1(CX + wR)} ${yR}`;
  if (kind === 'ribbon') {
    return `<g fill="none"><path d="${d}" transform="translate(4 10)" stroke="${c.deep}" stroke-opacity=".45" stroke-width="17"/>
      <path d="${d}" stroke="#ffc933" stroke-width="17"/><path d="${d}" transform="translate(0 6)" stroke="#d6940f" stroke-width="5"/><path d="${d}" transform="translate(0 -5)" stroke="#ffe9a3" stroke-width="2"/></g>`;
  }
  const n = 4 + i * 2, before = [0, 0, 6, 14, 24][i];
  let out = `<path d="${d}" fill="none" stroke="${c.deep}" stroke-width="2.500"/>`;
  for (let b = 0; b < n; b++) {
    const s = (b + 0.5) / n, u = 1 - s;
    const x = n1(u * u * (CX - wL) + 2 * s * u * CX + s * s * (CX + wR)), y = n1(u * u * yL + 2 * s * u * dip + s * s * yR + 6);
    const col = BULBS[(b + i) % BULBS.length], turn = ((before + b) * 7) % BULB_COUNT;
    out += turn < lit
      ? `<g class="bulb" style="--t:${turn}"><circle cx="${x}" cy="${y}" r="20" fill="url(#${glowId}${(b + i) % BULBS.length})"/><circle cx="${x}" cy="${y}" r="7" fill="${col}"/><circle cx="${n1(x - 2)}" cy="${n1(y - 2.5)}" r="2.200" fill="#fff"/></g>`
      : `<circle cx="${x}" cy="${y}" r="6" fill="${mix(col, c.deep, 0.62)}"/>`;
  }
  return out;
}

// Twenty fold tips to hang an ornament from, and the order they fill up in.
const SPOTS = [[0, [1, 3]], [1, [1, 3, 5]], [2, [0, 2, 4, 6]], [3, [0, 2, 4, 6, 8]], [4, [0, 2, 4, 6, 8, 10]]]
  .flatMap(([row, js]) => { const all = folds(TIERS[row]); return js.map((j) => [all[j].tip[0], all[j].tip[1] - 7]); });
const FILL = [6, 11, 3, 15, 8, 1, 18, 9, 5, 13, 16, 2, 10, 7, 0, 19, 12, 4, 14, 17];
const PER_TREE = SPOTS.length;
const spot = (i) => SPOTS[FILL[i % PER_TREE]];

function present(x, y, w, h, c, ribbon) {
  const col = COLORS[c], r = COLORS[ribbon];
  return `<g transform="translate(${x} ${y})"><path d="M0 0H${w}L${w + 34} -9L${w} -${h * 0.5}Z" fill="#b8707f" opacity=".45"/>
    <rect y="${-h}" width="${w}" height="${h}" fill="${col.base}"/><path d="M${w * 0.7} ${-h}H${w}V0H${w * 0.7}Z" fill="${col.shade}"/>
    <rect x="-4" y="${-h - 9}" width="${w + 8}" height="13" fill="${col.light}"/><path d="M${w * 0.7} ${-h - 9}H${w + 4}v13H${w * 0.7}Z" fill="${col.base}"/>
    <path d="M${w * 0.4} ${-h - 9}h${w * 0.18}V0h${-w * 0.18}Z" fill="${r.base}"/>
    <path d="M${w / 2} ${-h - 9}c-26 0-28-24-12-22c7 1 11 12 12 22c1-10 5-21 12-22c16-2 14 22-12 22Z" fill="${r.base}" stroke="${r.shade}" stroke-width="2"/></g>`;
}

const signSize = (text) => Math.max(17, Math.min(31, 600 / text.length));

// A paper ribbon at the foot of the tree with the owner's name on it.
function nameRibbon(text) {
  const size = signSize(text);
  const w = Math.max(150, text.length * size * 0.5 + 52), x = CX - w / 2;
  return `<path d="M${n1(x - 26)} 736H${n1(x + 14)}V778H${n1(x - 26)}L${n1(x - 12)} 757Z" fill="#7a0d1f"/><path d="M${n1(x + w + 26)} 736H${n1(x + w - 14)}V778H${n1(x + w + 26)}L${n1(x + w + 12)} 757Z" fill="#5c0816"/>
    <rect x="${n1(x)}" y="726" width="${n1(w)}" height="44" fill="#c9203a"/><path d="M${n1(x + 5)} 731.500H${n1(x + w - 5)}M${n1(x + 5)} 764.500H${n1(x + w - 5)}" stroke="#ff9fb4" stroke-width="1.500" stroke-dasharray="5 4"/>
    <text x="${CX}" y="${n1(748 + size * 0.33)}" text-anchor="middle" font-size="${n1(size)}" class="sign">${escapeXML(text)}</text>`;
}

// options: { color, topper, trim }
// hang: markup for the ornaments   lit: how many bulbs are on (0 keeps the whole tree dark)
// sign: text for the ribbon        small: just the tree, for thumbnails
function treeSVG(options, { hang = '', small = false, lit = BULB_COUNT, sign = '' } = {}) {
  const c = pick(TREES, options.color);
  const trim = Object.hasOwn(TRIMS, options.trim) ? options.trim : 'lights';
  const id = `t${++uid}`;
  let out = '';
  for (let i = TIERS.length - 1; i >= 0; i--) {
    const t = TIERS[i], above = TIERS[i - 1];
    out += `<clipPath id="${id}c${i}"><path d="${outline(t)}"/></clipPath><g stroke-width=".8">${pleats(t, c)}</g>
      <g clip-path="url(#${id}c${i})">${above ? `<path d="${outline(above)}" transform="translate(7 17)" fill="${c.deep}" opacity=".55"/>` : ''}
      ${trim === 'snow' ? '' : garland(t, i, trim, c, lit, `${id}g`)}</g>${trim === 'snow' ? snowCaps(t) : ''}`;
  }
  const glows = [...BULBS, '#ffd95e'].map((col, i) => `<radialGradient id="${id}g${i}"><stop offset=".2" stop-color="${col}" stop-opacity="${i === 5 ? 0.75 : 0.7}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`).join('');
  const foot = small ? '' : `<path d="M300 742L610 716Q560 776 330 780Z" fill="#b8707f" opacity=".45"/>`;
  const gifts = small ? '' : present(44, 752, 78, 60, 'yellow', 'red') + present(128, 764, 46, 36, 'blue', 'white') + present(468, 758, 86, 46, 'pink', 'white');
  return `<svg viewBox="0 30 600 ${small ? 730 : 752}" class="tree" role="group"><defs>${glows}</defs>${foot}
    <path d="M274 620H326L334 740H266Z" fill="#8a4a29"/><path d="M304 620H326L334 740H308Z" fill="#552813"/>
    <path d="M196 750Q236 712 300 720Q366 712 406 750Q300 768 196 750Z" fill="#fff6f1"/><path d="M300 720Q366 712 406 750Q370 757 320 758Q350 740 300 720Z" fill="#f3cdd2"/>
    ${out}<g transform="translate(${CX} 104)" class="topper">${lit ? `<circle class="shine" r="98" fill="url(#${id}g5)"/>${topper(options.topper)}` : `<g opacity=".5">${topper(options.topper)}</g>`}</g>
    ${gifts}${sign ? nameRibbon(sign) : ''}<g class="hang">${hang}</g></svg>`;
}

// A close-up of one branch, for the "hang a confession" window.
function branchSVG(color, shape, paint) {
  const c = pick(TREES, color), t = { y0: -190, y1: 62, w0: 60, w1: 250, n: 7 };
  return `<svg viewBox="110 20 380 255" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path d="${outline(t)}" transform="translate(8 16)" fill="#3a0510" opacity=".35"/><g stroke-width=".8">${pleats(t, c)}</g>
    <g transform="translate(${CX} ${hemY(t, 0) + TIP - 10}) scale(2.500)"><g class="swing">${ornament(shape, paint)}</g></g></svg>`;
}
