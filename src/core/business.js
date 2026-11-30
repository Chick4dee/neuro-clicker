// Рубли: доля мощностей для клиентов, покупки лаборатории и чистота данных.
import { rawProduction } from './economy.js';

export const BUSINESS = {
  /** Рубли растут как корень из мощности: цены товаров тоже растут геометрически. */
  rate: 10,
  maxShare: 0.9,
  dirtPenalty: 0.15,
  /** За сколько секунд грязь заметно приближается к своему уровню. */
  dirtTime: 180,
  cheapDirt: 0.8,
  cleanSeconds: 60,
};

export const CHEAP_SOURCES = ['intern', 'parser', 'crowd'];

const item = (id, name, effect, cost, growth, max) => ({ id, name, effect, cost, growth, max });

export const ITEMS = [
  item('servers', 'Серверные мощности', '+10 % к мощности всех источников за уровень', 600, 4, 30),
  item('ads', 'Реклама услуг', '+25 % рублей за уровень', 900, 5, 15),
  item('cleaner', 'Автоочистка', 'На четверть меньше грязи за уровень', 1500, 6, 4),
];
export const ITEM_BY_ID = new Map(ITEMS.map((x) => [x.id, x]));

export const emptyItems = () => Object.fromEntries(ITEMS.map((x) => [x.id, 0]));

export const serverBoost = (s) => 1 + 0.1 * s.items.servers;
export const adBoost = (s) => 1 + 0.25 * s.items.ads;
export const cleanliness = (s) => 1 - BUSINESS.dirtPenalty * s.dirt;
/** Что остаётся от мощности на добычу данных. */
export const dataFactor = (s) => (1 - s.share) * cleanliness(s);

/** Сколько мощности считается «обычной» для эпохи: защищает от копеечных цен в начале. */
const referencePower = (s) => Math.max(rawProduction(s), 10 ** (s.epoch + 1));

/** Рубли за одну единицу данных, без учёта биржи. */
export const moneyPerData = (s) => (BUSINESS.rate * adBoost(s)) / Math.sqrt(referencePower(s));

/** Выручка за секунду, если отдать клиентам все мощности по текущему спросу. */
export const fullIncome = (s) => rawProduction(s) * moneyPerData(s) * s.market.demand;

export const moneyPerSecond = (s) => s.share * fullIncome(s);

export function earnMoney(s, amount) {
  s.money += amount;
  s.stats.moneyEarned += amount;
}

export function setShare(s, share) {
  if (!Number.isFinite(share)) return false;
  s.share = Math.round(Math.min(BUSINESS.maxShare, Math.max(0, share)) * 20) / 20;
  return true;
}

export const itemCost = (s, id) => {
  const x = ITEM_BY_ID.get(id);
  return s.items[id] >= x.max ? null : Math.round(x.cost * x.growth ** s.items[id]);
};

export function buyItem(s, id) {
  if (!ITEM_BY_ID.has(id)) return false;
  const cost = itemCost(s, id);
  if (cost === null || s.money < cost) return false;
  s.money -= cost;
  s.items[id]++;
  return true;
}

/** К какому уровню грязи стремятся данные при нынешних источниках. */
export function dirtTarget(s) {
  const raw = rawProduction(s);
  if (!raw) return 0;
  const cheap = rawProduction(s, CHEAP_SOURCES);
  return BUSINESS.cheapDirt * (cheap / raw) * Math.max(0, 1 - 0.25 * s.items.cleaner);
}

export function updateDirt(s, dt) {
  s.dirt += (dirtTarget(s) - s.dirt) * Math.min(1, dt / BUSINESS.dirtTime);
}

export const cleanCost = (s) => Math.ceil(
  BUSINESS.cleanSeconds * BUSINESS.rate * Math.sqrt(referencePower(s)) * s.dirt);

export function cleanData(s) {
  const cost = cleanCost(s);
  if (s.dirt < 0.01 || s.money < cost) return false;
  s.money -= cost;
  s.dirt = 0;
  return true;
}
