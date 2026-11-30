import {
  ACHIEVEMENT_BONUS, COST_GROWTH, EPOCHS, GENERATORS, GENERATOR_BY_ID, PRESTIGE_FACTOR,
  PRESTIGE_EXPONENT, PRESTIGE_THRESHOLD, QUALITY_BONUS, UPGRADES, UPGRADE_BY_ID, WEIGHT_BONUS,
} from './config.js';
import { perks } from './perks.js';
import { streakMultiplier } from './labeling.js';
import { dataFactor, serverBoost } from './business.js';
import { synergyMultiplier } from './synergy.js';

const effects = (s, type) =>
  s.upgrades.map((id) => UPGRADE_BY_ID.get(id).effect).filter((e) => e.type === type);

const product = (list) => list.reduce((acc, e) => acc * e.mult, 1);

/** Множители эпохи, качества, весов и достижений — действуют и на клик, и на источники. */
export const baseMultiplier = (s) =>
  EPOCHS[s.epoch].mult *
  (1 + QUALITY_BONUS * s.quality) *
  streakMultiplier(s) *
  (1 + WEIGHT_BONUS * s.weights) *
  (1 + ACHIEVEMENT_BONUS * s.achievements.length);

export const buffMultiplier = (s, kind) =>
  s.buffs.filter((b) => b.kind === kind).reduce((acc, b) => acc * b.mult, 1);

/** Полная мощность одного источника: до раздачи клиентам и потерь от грязи. */
export function grossRate(s, id) {
  const own = effects(s, 'generator').filter((e) => e.target === id);
  return GENERATOR_BY_ID.get(id).rate * product(own) * product(effects(s, 'global')) *
    baseMultiplier(s) * perks(s).productionMult * serverBoost(s) * synergyMultiplier(s, id);
}

export const rawProduction = (s, ids = GENERATORS.map((g) => g.id)) =>
  ids.reduce((sum, id) => sum + (s.generators[id] ? s.generators[id] * grossRate(s, id) : 0), 0);

/** Данные в секунду от одного источника без временных бонусов. */
export const generatorRate = (s, id) => grossRate(s, id) * dataFactor(s);

export const steadyProduction = (s) =>
  GENERATORS.reduce((sum, g) => sum + (s.generators[g.id] ? s.generators[g.id] * generatorRate(s, g.id) : 0), 0);

export const productionPerSecond = (s) => steadyProduction(s) * buffMultiplier(s, 'prod');

export function clickValue(s) {
  const flat = product(effects(s, 'click')) * baseMultiplier(s);
  const share = effects(s, 'clickShare').reduce((sum, e) => sum + e.share, 0);
  return (flat + share * steadyProduction(s)) * perks(s).clickMult * buffMultiplier(s, 'click');
}

/** Цена покупки count штук подряд. */
export function generatorCost(s, id, count = 1) {
  const owned = s.generators[id];
  let total = 0;
  for (let i = 0; i < count; i++) total += unitCost(s, id, owned + i);
  return total;
}

/** Цена штуки с номером index с учётом биржевой цены железа. */
const unitCost = (s, id, index) =>
  Math.ceil(GENERATOR_BY_ID.get(id).cost * COST_GROWTH ** index * s.market.hardware);

export function maxAffordable(s, id) {
  let left = s.data;
  let count = 0;
  for (;;) {
    const price = unitCost(s, id, s.generators[id] + count);
    if (price > left) return count;
    left -= price;
    count++;
  }
}

export const isUnlocked = (s, id) => s.epoch >= GENERATOR_BY_ID.get(id).epoch;

export const ownedTotal = (s) => Object.values(s.generators).reduce((a, b) => a + b, 0);

export function isUpgradeAvailable(s, upgrade) {
  if (s.upgrades.includes(upgrade.id)) return false;
  const { generator, count, clicks, epoch } = upgrade.requires;
  if (generator && s.generators[generator] < count) return false;
  if (clicks && s.stats.clicks < clicks) return false;
  if (epoch && s.epoch < epoch) return false;
  return true;
}

export const availableUpgrades = (s) =>
  UPGRADES.filter((u) => isUpgradeAvailable(s, u)).sort((a, b) => a.cost - b.cost);

export const epochCost = (s, index) => Math.ceil(EPOCHS[index].cost * (1 - perks(s).trainDiscount));

/** Следующая модель с ценой с учётом скидки. */
export function nextEpoch(s) {
  const next = EPOCHS[s.epoch + 1];
  return next ? { ...next, cost: epochCost(s, s.epoch + 1) } : null;
}

export const prestigeGain = (s) =>
  s.runEarned < PRESTIGE_THRESHOLD
    ? 0
    : Math.floor(PRESTIGE_FACTOR * (s.runEarned / PRESTIGE_THRESHOLD) ** PRESTIGE_EXPONENT);
