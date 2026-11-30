// Подсказки игроку: что даст покупка, уровни, ближайшая цель, источники дохода.
import {
  ACHIEVEMENT_BONUS, EPOCHS, GENERATORS, GENERATOR_BY_ID, QUALITY_BONUS, SPEC_EPOCH, UPGRADES,
  UPGRADE_BY_ID, WEIGHT_BONUS,
} from './config.js';
import { perks } from './perks.js';
import { streakMultiplier } from './labeling.js';
import { dataFactor, serverBoost } from './business.js';
import {
  availableUpgrades, clickValue, generatorCost, generatorRate, isUnlocked, maxAffordable,
  nextEpoch, prestigeGain, steadyProduction,
} from './economy.js';

/** Копия, на которой можно «примерить» покупку. Временные бонусы не учитываются. */
const sandbox = (s) => ({ ...s, generators: { ...s.generators }, upgrades: [...s.upgrades], buffs: [] });

function difference(before, after) {
  const a = steadyProduction(before);
  const rateGain = steadyProduction(after) - a;
  return {
    rateGain,
    clickGain: clickValue(after) - clickValue({ ...before, buffs: [] }),
    /** null, если дохода ещё не было. */
    percent: a > 0 ? (rateGain / a) * 100 : null,
  };
}

const tiersOf = (id) => UPGRADES.filter((u) => u.requires.generator === id);

/** Уровень источника — число купленных улучшений из трёх. */
export function levelInfo(s, id) {
  const tiers = tiersOf(id);
  const owned = s.generators[id];
  const level = tiers.filter((u) => s.upgrades.includes(u.id)).length;
  const next = tiers.find((u) => owned < u.requires.count) ?? null;
  const reached = tiers.filter((u) => owned >= u.requires.count).length;
  const from = reached ? tiers[reached - 1].requires.count : 0;
  return {
    level,
    max: tiers.length,
    /** Открыто, но ещё не куплено. */
    waiting: reached - level,
    nextCount: next?.requires.count ?? null,
    progress: next ? (owned - from) / (next.requires.count - from) : 1,
  };
}

/**
 * Что даст покупка amount источников. Для «max» без денег показывается одна штука.
 * @param {number | 'max'} amount
 */
export function purchasePreview(s, id, amount) {
  const count = amount === 'max' ? Math.max(1, maxAffordable(s, id)) : amount;
  const cost = generatorCost(s, id, count);
  const after = sandbox(s);
  after.generators[id] += count;
  const owned = s.generators[id];
  const unlocks = tiersOf(id).filter(
    (u) => owned < u.requires.count && owned + count >= u.requires.count && !s.upgrades.includes(u.id));
  return { count, cost, affordable: cost <= s.data, unlocks, ...difference(s, after) };
}

export function upgradePreview(s, id) {
  const after = sandbox(s);
  after.upgrades.push(id);
  return difference(s, after);
}

/** Доступные по карману улучшения, от дешёвых к дорогим. */
export function affordableUpgrades(s) {
  let left = s.data;
  const list = [];
  for (const u of availableUpgrades(s)) {
    if (u.cost > left) break;
    left -= u.cost;
    list.push(u);
  }
  return list;
}

export function buyAllPreview(s) {
  const list = affordableUpgrades(s);
  const after = sandbox(s);
  after.upgrades.push(...list.map((u) => u.id));
  return { count: list.length, cost: list.reduce((sum, u) => sum + u.cost, 0), ...difference(s, after) };
}

/** Что мешает улучшению открыться. */
export function requirement(s, upgrade) {
  const { generator, count, clicks, epoch } = upgrade.requires;
  if (generator && s.generators[generator] < count) {
    return { kind: 'generator', target: generator, have: s.generators[generator], need: count };
  }
  if (clicks && s.stats.clicks < clicks) return { kind: 'clicks', have: s.stats.clicks, need: clicks };
  if (epoch && s.epoch < epoch) return { kind: 'epoch', target: epoch, have: s.epoch, need: epoch };
  return null;
}

/** Ближайшие закрытые улучшения: по одному на источник и вид эффекта. */
export function upcomingUpgrades(s, limit = 5) {
  const seen = new Set();
  const list = [];
  for (const upgrade of UPGRADES) {
    const need = requirement(s, upgrade);
    if (!need || s.upgrades.includes(upgrade.id)) continue;
    const { type, target } = upgrade.effect;
    if (target && !isUnlocked(s, target)) continue;
    if (need.kind === 'epoch' && need.need > s.epoch + 1) continue;
    const group = target ?? type;
    if (seen.has(group)) continue;
    seen.add(group);
    list.push({ upgrade, need, progress: need.have / need.need });
  }
  return list.sort((a, b) => b.progress - a.progress).slice(0, limit);
}

export const purchasedUpgrades = (s) => s.upgrades.map((id) => UPGRADE_BY_ID.get(id));

/** Доли источников в доходе, по убыванию. */
export function incomeShares(s) {
  const total = steadyProduction(s);
  return GENERATORS.filter((g) => s.generators[g.id] > 0)
    .map((g) => {
      const rate = s.generators[g.id] * generatorRate(s, g.id);
      return { id: g.id, rate, share: total ? rate / total : 0 };
    })
    .sort((a, b) => b.rate - a.rate);
}

export function multipliers(s) {
  const global = s.upgrades
    .map((id) => UPGRADE_BY_ID.get(id).effect)
    .filter((e) => e.type === 'global')
    .reduce((acc, e) => acc * e.mult, 1);
  return {
    epoch: EPOCHS[s.epoch].mult,
    quality: 1 + QUALITY_BONUS * s.quality,
    spec: perks(s).productionMult,
    streak: streakMultiplier(s),
    servers: serverBoost(s),
    // Сколько мощности остаётся данным после клиентов и грязи.
    data: dataFactor(s),
    global,
    weights: 1 + WEIGHT_BONUS * s.weights,
    achievements: 1 + ACHIEVEMENT_BONUS * s.achievements.length,
  };
}

/**
 * Самый полезный следующий шаг.
 * kind: train | spec | upgrades | prestige | first | level | save | done
 */
export function nextGoal(s) {
  const next = nextEpoch(s);
  const gain = prestigeGain(s);
  const money = (kind, cost, extra) =>
    ({ kind, have: Math.min(s.data, cost), need: cost, progress: Math.min(1, s.data / cost), ...extra });

  if (next && s.data >= next.cost) return money('train', next.cost, { epoch: s.epoch + 1 });
  if (!s.spec && s.epoch >= SPEC_EPOCH) return { kind: 'spec', progress: 1 };
  const ready = affordableUpgrades(s);
  if (ready.length) return { kind: 'upgrades', count: ready.length, progress: 1 };
  if (gain >= Math.max(15, s.weights)) return { kind: 'prestige', gain, progress: 1 };
  if (!next) return { kind: 'done', progress: 1 };
  const first = GENERATORS[0];
  if (Object.values(s.generators).every((n) => n === 0) && s.epoch === 0) {
    return money('first', generatorCost(s, first.id), { target: first.id });
  }
  // Ближайший уровень источника, если он заметно дешевле следующей модели.
  let best = null;
  for (const id of GENERATOR_BY_ID.keys()) {
    if (!isUnlocked(s, id) || !s.generators[id]) continue;
    const { nextCount } = levelInfo(s, id);
    if (!nextCount) continue;
    const count = nextCount - s.generators[id];
    const cost = generatorCost(s, id, count);
    if (!best || cost < best.cost) best = { target: id, count, cost };
  }
  if (best && best.cost < (next.cost - s.data) / 2) {
    return money('level', best.cost, { target: best.target, count: best.count });
  }
  return money('save', next.cost, { epoch: s.epoch + 1 });
}
