import {
  BURST, CLICKS_PER_SECOND_LIMIT, EPOCHS, GENERATOR_BY_ID, SKILL_BY_ID, SPEC_EPOCH,
  SPECIALIZATION_BY_ID, UPGRADE_BY_ID,
} from './config.js';
import { perks, skillBlock } from './perks.js';
import {
  clickValue, generatorCost, isUnlocked, isUpgradeAvailable, maxAffordable, nextEpoch,
  prestigeGain, steadyProduction,
} from './economy.js';
import { emptyGenerators, nextBurstDelay } from './state.js';
import { affordableUpgrades } from './insights.js';
import { emptyCharacter, recordEnding } from './story.js';
import { LABELING } from './labeling.js';
import { INCIDENTS_RULES } from './incidents.js';
import { emptyItems } from './business.js';
import { INVESTORS } from './investors.js';

export function earn(s, amount) {
  s.data += amount;
  s.runEarned += amount;
  s.totalEarned += amount;
}

/** @returns {number} полученные данные; 0, если превышен лимит кликов */
export function click(s, nowMs) {
  s.clickTimes = s.clickTimes.filter((t) => nowMs - t < 1000 && t <= nowMs);
  if (s.clickTimes.length >= CLICKS_PER_SECOND_LIMIT) return 0;
  s.clickTimes.push(nowMs);
  const gained = clickValue(s);
  s.stats.clicks++;
  earn(s, gained);
  return gained;
}

/** @param {number | 'max'} amount */
export function buyGenerator(s, id, amount) {
  if (!GENERATOR_BY_ID.has(id) || !isUnlocked(s, id)) return 0;
  const count = amount === 'max' ? maxAffordable(s, id) : amount;
  if (count < 1) return 0;
  const price = generatorCost(s, id, count);
  if (price > s.data) return 0;
  s.data -= price;
  s.generators[id] += count;
  return count;
}

export function buyUpgrade(s, id) {
  const upgrade = UPGRADE_BY_ID.get(id);
  if (!upgrade || !isUpgradeAvailable(s, upgrade) || upgrade.cost > s.data) return false;
  s.data -= upgrade.cost;
  s.upgrades.push(id);
  return true;
}

/** Покупает всё, на что хватает, от дешёвых к дорогим. @returns {number} сколько куплено */
export function buyAllUpgrades(s) {
  let count = 0;
  for (const upgrade of affordableUpgrades(s)) {
    if (buyUpgrade(s, upgrade.id)) count++;
  }
  return count;
}

export function train(s) {
  const next = nextEpoch(s);
  if (!next || next.cost > s.data) return false;
  s.data -= next.cost;
  s.epoch++;
  s.quality = 0;
  if (s.epoch === EPOCHS.length - 1) {
    s.won = true;
    recordEnding(s);
  }
  return true;
}

/** Записывает качество ручного обучения, если модель с тех пор не сменилась. */
export function finishTraining(s, epoch, quality) {
  if (s.epoch !== epoch || !(quality > 0)) return false;
  s.quality = Math.min(1, quality);
  return true;
}

export function chooseSpecialization(s, id) {
  if (s.spec || s.epoch < SPEC_EPOCH || !SPECIALIZATION_BY_ID.has(id)) return false;
  s.spec = id;
  return true;
}

export function buySkill(s, id) {
  if (!SKILL_BY_ID.has(id) || skillBlock(s, id)) return false;
  s.skills.push(id);
  return true;
}

export function prestige(s, rng) {
  const gain = prestigeGain(s);
  if (gain < 1) return false;
  s.weights += gain;
  s.stats.prestiges++;
  Object.assign(s, {
    data: 0,
    runEarned: 0,
    epoch: 0,
    quality: 0,
    spec: null,
    upgrades: [],
    buffs: [],
    burst: null,
    won: false,
    // Новая модель начинает с чистого листа.
    character: emptyCharacter(),
    labeling: { ...s.labeling, streak: 0, poison: 0 },
    card: null,
    nextCardIn: LABELING.firstDelay,
    incident: null,
    nextIncidentIn: INCIDENTS_RULES.firstDelay,
    verse: 0,
    arenaWait: 0,
    ending: null,
    money: 0,
    items: emptyItems(),
    dirt: 0,
    offer: null,
    deal: null,
    nextOfferIn: INVESTORS.firstDelay,
  });
  const next = perks(s);
  s.generators = { ...emptyGenerators(), ...next.starters };
  s.nextBurstIn = nextBurstDelay(rng) * next.burstDelay;
  return true;
}

export function catchBurst(s, rng) {
  if (!s.burst) return null;
  s.burst = null;
  s.stats.bursts++;
  const reward = BURST.rewards[Math.floor(rng() * BURST.rewards.length)];
  const { burstReward } = perks(s);
  if (reward.kind === 'instant') {
    const amount = burstReward * Math.max(
      steadyProduction(s) * reward.productionSeconds,
      clickValue(s) * reward.clicks,
    );
    earn(s, amount);
    return { kind: reward.kind, amount };
  }
  // Эффекты событий живут отдельно: всплеск продлевает только свой бонус.
  const existing = s.buffs.find((b) => b.kind === reward.kind && !b.source);
  const mult = reward.mult * burstReward;
  if (existing) Object.assign(existing, { mult, remaining: reward.duration });
  else s.buffs.push({ kind: reward.kind, mult, remaining: reward.duration });
  return { ...reward, mult };
}
