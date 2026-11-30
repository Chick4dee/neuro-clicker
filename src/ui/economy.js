// Вкладка «Биржа»: мощности, цены, продажа данных, покупки за рубли и чистота.
import {
  BUSINESS, ITEMS, cleanCost, dirtTarget, fullIncome, itemCost, moneyPerSecond,
} from '../core/business.js';
import { MARKET, NEWS, saleValue } from '../core/market.js';
import { dealProgress } from '../core/investors.js';
import { activeSynergies } from '../core/synergy.js';
import { rawProduction } from '../core/economy.js';
import { formatDuration, formatNumber } from '../core/format.js';
import { $, h, setAttr, setText } from './dom.js';

const rubles = (value) => `${formatNumber(value)} ₽`;
const times = (value) => `×${value.toFixed(2).replace('.', ',')}`;
const percent = (value) => `${Math.round(value * 100)} %`;

const SERIES = [
  { key: 'demand', name: 'Спрос на услуги', color: '#ffab1f', dash: [] },
  { key: 'data', name: 'Цена данных', color: '#e8ebe2', dash: [] },
  { key: 'hardware', name: 'Цена железа', color: '#ff6a4d', dash: [5, 4] },
];
const SALES = [[0.25, 'четверть'], [0.5, 'половину'], [1, 'всё']];

export function createEconomy({ getState, onShare, onSell, onBuyItem, onClean }) {
  const slider = $('share');
  slider.max = String(BUSINESS.maxShare * 100);
  slider.addEventListener('input', () => onShare(slider.value / 100));

  const prices = SERIES.map((series) => {
    const value = h('b', {});
    const node = h('li', {}, h('span', { class: 'swatch' }), h('span', {}, series.name), value);
    node.style.setProperty('--tint', series.color);
    $('prices').append(node);
    return { ...series, value };
  });

  const sales = SALES.map(([fraction, label]) => {
    const value = h('small', {});
    const button = h('button', { type: 'button', onclick: () => onSell(fraction) },
      h('strong', {}, `Продать ${label}`), value);
    $('sales').append(button);
    return { fraction, value, button };
  });

  const items = ITEMS.map((x) => {
    const level = h('span', {});
    const price = h('small', {});
    const button = h('button', { type: 'button', onclick: () => onBuyItem(x.id) },
      h('strong', {}, x.name), h('span', {}, x.effect), level, price);
    $('items').append(button);
    return { id: x.id, max: x.max, level, price, button };
  });

  $('clean').addEventListener('click', onClean);

  const canvas = $('market-chart');
  const ctx = canvas.getContext('2d');
  let drawn = '';

  function draw(history) {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    const last = history.at(-1);
    const key = `${box.width}:${history.length}:${last.demand}:${last.data}:${last.hardware}`;
    if (key === drawn) return;
    drawn = key;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const [low, high] = [0.4, 1.9];
    const y = (v) => box.height - ((v - low) / (high - low)) * box.height;
    const x = (i) => (box.width * (i + MARKET.history - history.length)) / (MARKET.history - 1);
    // Линия обычной цены.
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(0, y(1));
    ctx.lineTo(box.width, y(1));
    ctx.stroke();
    for (const series of SERIES) {
      ctx.strokeStyle = series.color;
      ctx.lineWidth = 2;
      ctx.setLineDash(series.dash);
      ctx.beginPath();
      history.forEach((p, i) => {
        if (i) ctx.lineTo(x(i), y(p[series.key]));
        else ctx.moveTo(x(i), y(p[series.key]));
      });
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  return function update() {
    const s = getState();
    if ($('economy-view').hidden) return;
    const share = Math.round(s.share * 100);
    if (document.activeElement !== slider) slider.value = String(share);
    setText($('share-text'), s.share
      ? `Клиентам ${share} % мощности: данных на ${share} % меньше, зато ${rubles(moneyPerSecond(s))} в секунду.`
      : `Всё идёт в данные. Если отдать мощности клиентам, каждые 10 % принесут около ${rubles(fullIncome(s) * 0.1)} в секунду.`);
    if (!rawProduction(s)) setText($('share-text'), 'Купите первый источник: без него клиентам нечего предложить.');

    for (const price of prices) setText(price.value, times(s.market[price.key]));
    draw(s.market.history);
    setText($('market-news'), s.market.news === null ? 'Новостей пока нет.' : NEWS[s.market.news].text);

    for (const sale of sales) {
      const value = saleValue(s, sale.fraction);
      setText(sale.value, `${formatNumber(s.data * sale.fraction)} данных за ${rubles(value)}`);
      setAttr(sale.button, 'aria-disabled', value < 1);
    }

    for (const item of items) {
      const cost = itemCost(s, item.id);
      setText(item.level, `Уровень ${s.items[item.id]} из ${item.max}`);
      setText(item.price, cost === null ? 'Куплено всё' : `Цена ${rubles(cost)}`);
      setAttr(item.button, 'aria-disabled', cost === null || s.money < cost);
    }

    $('dirt-fill').style.width = percent(s.dirt);
    setText($('dirt-text'), `Грязи ${percent(s.dirt)}: данных меньше на ${percent(BUSINESS.dirtPenalty * s.dirt)}. ` +
      `При нынешних источниках стремится к ${percent(dirtTarget(s))}.`);
    const clean = $('clean');
    setText(clean, `Почистить за ${rubles(cleanCost(s))}`);
    setAttr(clean, 'aria-disabled', s.dirt < 0.01 || s.money < cleanCost(s));

    const links = activeSynergies(s);
    setText($('links'), links.length
      ? `Работают связки: ${links.map((x) => `«${x.name}»`).join(', ')}.`
      : 'Связок пока нет: они видны на карточках источников.');

    $('deal').hidden = !s.deal;
    if (s.deal) {
      $('deal-fill').style.width = percent(dealProgress(s));
      setText($('deal-text'), `Сделка: добыть ${formatNumber(s.deal.goal)} данных, готово ${percent(dealProgress(s))}, осталось ${formatDuration(s.deal.left)}. Награда ${rubles(s.deal.money)}.`);
    }
  };
}
