// Картинки-превью, нарисованные кодом: входят в один файл и не требуют сети.

/** Штриховые рисунки в поле 48×48. */
const ART = {
  intern: '<circle cx="24" cy="15" r="7"/><path d="M11 40c1-9 6-14 13-14s12 5 13 14"/><path d="m29 32 4 4 8-9" stroke-width="3.5"/>',
  parser: '<circle cx="22" cy="22" r="14"/><path d="M8 22h28M22 8c-8 8-8 20 0 28M22 8c8 8 8 20 0 28"/><path d="m32 32 9 9" stroke-width="4"/>',
  crowd: '<circle cx="24" cy="16" r="6"/><circle cx="10" cy="21" r="4"/><circle cx="38" cy="21" r="4"/><path d="M13 39c1-8 5-12 11-12s10 4 11 12M3 36c0-5 3-8 7-8M45 36c0-5-3-8-7-8"/>',
  gpu: '<rect x="5" y="13" width="38" height="22" rx="3"/><circle cx="17" cy="24" r="6"/><circle cx="32" cy="24" r="6"/><path d="M17 18v12M32 18v12M10 35v5M16 35v5M22 35v5"/>',
  rack: '<rect x="11" y="6" width="26" height="36" rx="3"/><path d="M11 18h26M11 30h26M17 12h8M17 24h8M17 36h8"/><circle cx="31" cy="12" r="1.5" fill="currentColor"/><circle cx="31" cy="24" r="1.5" fill="currentColor"/><circle cx="31" cy="36" r="1.5" fill="currentColor"/>',
  cluster: '<path d="M24 6 40 15v18L24 42 8 33V15zM8 15l16 9 16-9M24 24v18"/><circle cx="24" cy="24" r="4" fill="currentColor"/><circle cx="24" cy="6" r="3" fill="currentColor"/><circle cx="8" cy="33" r="3" fill="currentColor"/><circle cx="40" cy="33" r="3" fill="currentColor"/>',
  datacenter: '<path d="M5 41h38M9 41V19l15-9 15 9v22M18 41V29h12v12"/><path d="M15 22h4M22 22h4M29 22h4"/>',
  reactor: '<path d="M10 41c5-10 5-20 3-31h12c-2 11-2 21 3 31zM31 41c2-6 2-12 1-18h8c-1 6-1 12 2 18z"/><path d="m21 17-5 9h5l-2 8 7-11h-5l2-6z" fill="currentColor"/>',
  orbit: '<circle cx="24" cy="24" r="8"/><ellipse cx="24" cy="24" rx="21" ry="8" transform="rotate(-25 24 24)"/><rect x="36" y="8" width="7" height="7" rx="1" fill="currentColor"/>',
  dyson: '<circle cx="24" cy="24" r="7" fill="currentColor"/><circle cx="24" cy="24" r="14" stroke-dasharray="7 5"/><circle cx="24" cy="24" r="20" stroke-dasharray="3 7"/>',

  mouse: '<rect x="14" y="7" width="20" height="34" rx="10"/><path d="M24 7v12M14 20h20"/><path d="M24 11v5" stroke-width="4"/>',
  hotkeys: '<rect x="4" y="13" width="40" height="23" rx="4"/><path d="M11 20h2M19 20h2M27 20h2M35 20h2M11 29h26"/>',
  autocomplete: '<path d="m9 39 22-22M27 13l8 8"/><path d="M36 5v8M32 9h8M14 9v6M11 12h6M39 28v6M36 31h6"/>',
  active: '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="9"/><circle cx="24" cy="24" r="2" fill="currentColor"/><path d="M24 3v8M24 37v8M3 24h8M37 24h8"/>',
  selfsup: '<path d="M39 20a16 16 0 0 0-29-5M9 28a16 16 0 0 0 29 5"/><path d="M9 7v9h9M39 41v-9h-9"/><circle cx="24" cy="24" r="4" fill="currentColor"/>',
  backprop: '<circle cx="9" cy="24" r="5"/><circle cx="39" cy="12" r="5"/><circle cx="39" cy="36" r="5"/><path d="M34 14 15 22M34 34 15 26"/><path d="m22 15-7 7 9 2"/>',
  dropout: '<circle cx="12" cy="12" r="5" fill="currentColor"/><circle cx="36" cy="12" r="5"/><circle cx="24" cy="24" r="5" fill="currentColor"/><circle cx="12" cy="36" r="5"/><circle cx="36" cy="36" r="5" fill="currentColor"/>',
  adam: '<path d="M7 34a17 17 0 1 1 34 0"/><path d="m24 34 10-12" stroke-width="3.5"/><circle cx="24" cy="34" r="3" fill="currentColor"/><path d="M12 40h24"/>',
  attention: '<path d="M4 24c5-9 12-14 20-14s15 5 20 14c-5 9-12 14-20 14S9 33 4 24z"/><circle cx="24" cy="24" r="7"/><circle cx="24" cy="24" r="2" fill="currentColor"/>',
  rlhf: '<path d="M8 22h7v19H8zM15 24l8-16c4 0 5 3 4 7l-1 5h12c3 0 4 3 3 6l-4 13c-1 2-2 2-4 2H15"/>',
  coffee: '<path d="M9 19h25v13a9 9 0 0 1-9 9h-7a9 9 0 0 1-9-9zM34 22h3a6 6 0 0 1 0 12h-4"/><path d="M16 6c-3 4 3 5 0 9M25 6c-3 4 3 5 0 9"/>',

  goal: '<path d="M12 43V6M12 8h24l-6 8 6 8H12"/>',
  weights: '<path d="M16 17h16l7 24H9z"/><circle cx="24" cy="11" r="6"/>',
  locked: '<rect x="11" y="21" width="26" height="19" rx="4"/><path d="M16 21v-6a8 8 0 0 1 16 0v6M24 28v5"/>',
};

const ROMAN = ['', 'I', 'II', 'III'];

export function svg(name, className = 'art') {
  const node = document.createElement('span');
  node.className = className;
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${ART[name]}</svg>`;
  return node;
}

/** Клеймо-превью; для ярусов источника — с римским номером уровня. */
export function tile(name, badge = '') {
  const node = svg(name, 'tile');
  if (badge) {
    const mark = document.createElement('b');
    mark.textContent = badge;
    node.append(mark);
  }
  return node;
}

export function upgradeTile(upgrade) {
  const { type, target } = upgrade.effect;
  if (type === 'generator') return tile(target, ROMAN[Number(upgrade.id.split('-').pop())]);
  return tile(upgrade.id);
}
