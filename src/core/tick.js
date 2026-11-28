import { BURST, OFFLINE } from './config.js';
import { steadyProduction } from './economy.js';
import { earn } from './commands.js';
import { nextBurstDelay } from './state.js';

/** Доход за dt секунд с учётом того, что бонусы могут закончиться внутри интервала. */
function incomeOver(s, dt) {
  const boosts = s.buffs.filter((b) => b.kind === 'prod');
  const edges = [...new Set([...boosts.map((b) => Math.min(b.remaining, dt)), dt])].sort((a, b) => a - b);
  let from = 0;
  let seconds = 0;
  for (const to of edges) {
    const mult = boosts.filter((b) => b.remaining > from).reduce((acc, b) => acc * b.mult, 1);
    seconds += (to - from) * mult;
    from = to;
  }
  return steadyProduction(s) * seconds;
}

function advanceBuffs(s, dt) {
  for (const b of s.buffs) b.remaining -= dt;
  s.buffs = s.buffs.filter((b) => b.remaining > 0);
}

/**
 * Продвигает игру на dt секунд активной игры.
 * @param {() => number} rng
 */
export function tick(s, dt, rng) {
  const events = { burstSpawned: false, burstExpired: false };
  if (!(dt > 0)) return events;
  earn(s, incomeOver(s, dt));
  advanceBuffs(s, dt);
  s.stats.playTime += dt;

  if (s.burst) {
    s.burst.remaining -= dt;
    if (s.burst.remaining <= 0) {
      s.burst = null;
      s.nextBurstIn = nextBurstDelay(rng);
      events.burstExpired = true;
    }
  } else {
    s.nextBurstIn -= dt;
    if (s.nextBurstIn <= 0) {
      s.burst = { remaining: BURST.lifetime, x: rng(), y: rng() };
      s.nextBurstIn = nextBurstDelay(rng);
      events.burstSpawned = true;
    }
  }
  return events;
}

/**
 * Начисляет доход за отсутствие игрока.
 * @returns {{seconds: number, gained: number} | null}
 */
export function applyOffline(s, seconds) {
  if (!(seconds >= OFFLINE.minSeconds)) return null;
  s.buffs = [];
  s.burst = null;
  const counted = Math.min(seconds, OFFLINE.maxSeconds);
  const gained = steadyProduction(s) * counted * OFFLINE.rate;
  if (gained <= 0) return null;
  earn(s, gained);
  return { seconds, gained };
}
