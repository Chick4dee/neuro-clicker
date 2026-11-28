// Картинки для разметки: пары нарочно похожи друг на друга.
const INK = '#1c1f1a';
const eye = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const loaf = '<path d="M14 82V52c0-19 16-28 36-28s36 9 36 28v30z" fill="#d39a52"/>';
const fluff = (points, r) => points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#efece2"/>`).join('');

const ART = {
  bread: `${loaf}<path d="M30 36l8 14M47 31l8 15M64 35l7 13" fill="none"/>`,
  cat: `<path d="M23 39 24 17l17 12M77 39 76 17 59 29" fill="#d39a52"/>${loaf}
    <path d="M32 49q5 5 10 0M58 49q5 5 10 0M46 60l4 4 4-4M42 66l-20-3M42 70l-18 5M58 66l20-3M58 70l18 5M82 82q14-2 9-19" fill="none"/>`,
  muffin: `<path d="M27 56h46l-7 30H34z" fill="#e8d9b5"/><path d="M39 58l3 27M50 58v27M61 58l-3 27" fill="none"/>
    <path d="M18 56C9 30 32 16 50 16s41 14 32 40z" fill="#c98f55"/>${eye(37, 36, 5)}${eye(63, 36, 5)}${eye(50, 48, 4.5)}`,
  chihuahua: `<path d="M26 44 10 10l30 17M74 44l16-34-30 17" fill="#c98f55"/>
    <path d="M22 54c0-20 13-32 28-32s28 12 28 32-13 32-28 32-28-12-28-32z" fill="#c98f55"/>
    ${eye(37, 48, 5)}${eye(63, 48, 5)}${eye(50, 65, 4.5)}<path d="M50 69v5M42 75q8 6 16 0" fill="none"/>`,
  mop: `<path d="M50 6v32" fill="none" stroke-width="6"/><path d="M36 36h28v9H36z" fill="#8d6b45"/>
    ${fluff([[32, 55], [50, 52], [68, 55], [24, 68], [41, 67], [59, 67], [76, 68], [32, 80], [50, 81], [68, 80]], 11)}`,
  poodle: `${fluff([[50, 22], [37, 28], [63, 28], [24, 52], [22, 67], [76, 52], [78, 67], [38, 74], [62, 74], [50, 80]], 12)}
    <circle cx="50" cy="52" r="23" fill="#efece2"/>${eye(41, 46, 3.5)}${eye(59, 46, 3.5)}${eye(50, 60, 5)}<path d="M50 65v5M44 71q6 4 12 0" fill="none"/>`,
  apple: `<path d="M50 32c-8-9-36-8-34 22 2 24 18 36 34 28 16 8 32-4 34-28 2-30-26-31-34-22z" fill="#b5563a"/>
    <path d="M50 32q-1-12 7-20" fill="none" stroke-width="4"/><path d="M54 22q14-16 28-6-12 14-28 6z" fill="#6f8f45"/>`,
  owl: `<path d="M24 36 22 14l20 12h16l20-12-2 22" fill="#b5563a"/>
    <ellipse cx="50" cy="56" rx="34" ry="30" fill="#b5563a"/><circle cx="37" cy="48" r="12" fill="#efece2"/><circle cx="63" cy="48" r="12" fill="#efece2"/>
    ${eye(38, 49, 5)}${eye(62, 49, 5)}<path d="m45 60 5 9 5-9z" fill="#e8b23c"/><path d="M40 86v6M60 86v6" fill="none"/>`,
};

/** Описания для тех, кто не видит картинку: честные, но не называющие ответ прямо. */
const HINTS = {
  bread: 'Румяное и округлое, с тремя надрезами сверху.',
  cat: 'Румяное и округлое, с ушками, усами и хвостом.',
  muffin: 'Рыжеватая шапка с тремя тёмными точками в бумажной корзинке.',
  chihuahua: 'Рыжеватая голова с большими ушами, тремя тёмными точками и улыбкой.',
  mop: 'Белые клубки на длинной палке.',
  poodle: 'Белые клубки вокруг мордочки с носом и ртом.',
  apple: 'Красное и круглое, с черенком и листиком.',
  owl: 'Красно-бурое и круглое, с большими глазами и клювом.',
};

export function picture(name) {
  const node = document.createElement('span');
  node.className = 'picture';
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', HINTS[name]);
  node.innerHTML = `<svg viewBox="0 0 100 100" stroke="${INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[name]}</svg>`;
  return node;
}
