// Единое место, где умения и специализация превращаются в числа для правил игры.
import { BURST, OFFLINE, SKILL_BY_ID, SPECIALIZATION_BY_ID } from './config.js';

const BASE = {
  clickMult: 1,
  productionMult: 1,
  burstDelay: 1,
  burstReward: 1,
  burstLifetime: BURST.lifetime,
  offlineMax: OFFLINE.maxSeconds,
  offlineRate: OFFLINE.rate,
  autoClicks: 0,
  trainDiscount: 0,
  starters: {},
};

const MULTIPLIED = new Set(['clickMult', 'productionMult', 'burstDelay', 'burstReward']);

export function perks(s) {
  const result = { ...BASE, starters: {} };
  const sources = s.skills.map((id) => SKILL_BY_ID.get(id).perk);
  if (s.spec) sources.push(SPECIALIZATION_BY_ID.get(s.spec).perk);
  for (const perk of sources) {
    for (const [key, value] of Object.entries(perk)) {
      if (key === 'starters') Object.assign(result.starters, value);
      else if (MULTIPLIED.has(key)) result[key] *= value;
      // Остальные параметры: действует самое сильное значение.
      else result[key] = Math.max(result[key], value);
    }
  }
  return result;
}

export const freeWeights = (s) =>
  s.weights - s.skills.reduce((sum, id) => sum + SKILL_BY_ID.get(id).cost, 0);

/** Почему умение нельзя купить: owned | requires | cost | null. */
export function skillBlock(s, id) {
  const skill = SKILL_BY_ID.get(id);
  if (s.skills.includes(id)) return 'owned';
  if (skill.requires && !s.skills.includes(skill.requires)) return 'requires';
  return freeWeights(s) < skill.cost ? 'cost' : null;
}
