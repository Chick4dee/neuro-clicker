import { $, h } from './dom.js';

const MAX_FLOATS = 40;
const MAX_TOASTS = 2;

export function floatText(text, x, y) {
  const layer = $('floats');
  while (layer.childElementCount >= MAX_FLOATS) layer.firstElementChild.remove();
  const node = h('span', { class: 'float' }, text);
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  layer.append(node);
  // Таймер, а не animationend: при выключенной анимации событие не приходит.
  setTimeout(() => node.remove(), 900);
}

export function toast(title, text) {
  const box = $('toasts');
  while (box.childElementCount >= MAX_TOASTS) box.firstElementChild.remove();
  const node = h('div', { class: 'toast' }, h('strong', {}, title), text);
  box.append(node);
  setTimeout(() => node.remove(), 5000);
}
