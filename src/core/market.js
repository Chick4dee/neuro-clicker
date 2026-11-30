// Биржа: спрос на услуги, цена данных и цена железа.
import { earnMoney, moneyPerData } from './business.js';

export const MARKET = {
  step: 5,
  history: 40,
  pull: 0.08,
  noise: 0.12,
  bounds: { demand: [0.6, 1.7], data: [0.5, 1.8], hardware: [0.85, 1.25] },
  /** Продать запас менее выгодно, чем обслуживать клиентов. */
  sellRate: 0.7,
  minNews: 150,
  maxNews: 260,
};

const news = (text, key, delta) => ({ text, key, delta });

export const NEWS = [
  news('Мода на котов: данные дорожают.', 'data', 0.55),
  news('Слили чей-то датасет: данные дешевеют.', 'data', -0.35),
  news('Дефицит видеокарт: железо дорожает.', 'hardware', 0.2),
  news('Майнеры распродают видеокарты: железо дешевеет.', 'hardware', -0.15),
  news('Все хотят чат-бота: спрос на услуги растёт.', 'demand', 0.5),
  news('Инвесторы заговорили о пузыре: спрос падает.', 'demand', -0.3),
];

const KEYS = Object.keys(MARKET.bounds);
const clampTo = (key, value) => Math.min(MARKET.bounds[key][1], Math.max(MARKET.bounds[key][0], value));
const point = (m) => ({ demand: m.demand, data: m.data, hardware: m.hardware });

export const createMarket = () => ({
  demand: 1, data: 1, hardware: 1,
  history: [{ demand: 1, data: 1, hardware: 1 }],
  wait: MARKET.step,
  newsIn: MARKET.minNews,
  news: /** @type {null | number} */ (null),
});

/** @returns {{text: string} | null} новость, если вышла в этот раз */
export function updateMarket(s, dt, rng) {
  const m = s.market;
  let published = null;
  m.newsIn -= dt;
  if (m.newsIn <= 0) {
    m.news = Math.floor(rng() * NEWS.length);
    published = NEWS[m.news];
    m[published.key] = clampTo(published.key, m[published.key] + published.delta);
    m.newsIn = MARKET.minNews + rng() * (MARKET.maxNews - MARKET.minNews);
  }
  m.wait -= dt;
  // Долгий разрыв не должен прокручивать тысячи шагов.
  for (let steps = 0; m.wait <= 0 && steps < MARKET.history; steps++) {
    for (const key of KEYS) {
      m[key] = clampTo(key, m[key] + (1 - m[key]) * MARKET.pull + (rng() - 0.5) * MARKET.noise);
    }
    m.history.push(point(m));
    m.wait += MARKET.step;
  }
  if (m.wait <= 0) m.wait = MARKET.step;
  if (m.history.length > MARKET.history) m.history.splice(0, m.history.length - MARKET.history);
  return published;
}

export const saleValue = (s, fraction) =>
  s.data * fraction * moneyPerData(s) * s.market.data * MARKET.sellRate;

/** Продаёт долю запаса данных. @returns {number} вырученные рубли */
export function sellData(s, fraction) {
  if (!(fraction > 0 && fraction <= 1)) return 0;
  const value = saleValue(s, fraction);
  if (value < 1) return 0;
  s.data -= s.data * fraction;
  earnMoney(s, value);
  s.stats.sales++;
  return value;
}
