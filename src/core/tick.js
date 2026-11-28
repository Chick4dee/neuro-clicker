import { OFFLINE } from './config.js';
import { clickValue, steadyProduction } from './economy.js';
import { perks } from './perks.js';
import { earn } from './commands.js';
import { nextBurstDelay } from './state.js';
import { createCard, nextCardDelay } from './labeling.js';
import { INCIDENTS_RULES, createIncident, nextIncidentDelay } from './incidents.js';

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
 * @param {{hold?: boolean}} [options] не готовить новые всплески и карточки, пока игрок занят
 */
export function tick(s, dt, rng, { hold = false } = {}) {
  const events = { burstSpawned: false, burstExpired: false, cardSpawned: false, incidentSpawned: false };
  if (!(dt > 0)) return events;
  const bonus = perks(s);
  earn(s, incomeOver(s, dt));
  // Авторазметчик кликает без временных бонусов и не идёт в статистику кликов.
  if (bonus.autoClicks) earn(s, bonus.autoClicks * clickValue({ ...s, buffs: [] }) * dt);
  advanceBuffs(s, dt);
  s.stats.playTime += dt;

  if (s.burst) {
    s.burst.remaining -= dt;
    if (s.burst.remaining <= 0) {
      s.burst = null;
      s.nextBurstIn = nextBurstDelay(rng) * bonus.burstDelay;
      events.burstExpired = true;
    }
  } else if (!hold) {
    s.nextBurstIn -= dt;
    if (s.nextBurstIn <= 0) {
      s.burst = { remaining: bonus.burstLifetime, x: rng(), y: rng() };
      s.nextBurstIn = nextBurstDelay(rng) * bonus.burstDelay;
      events.burstSpawned = true;
    }
  }
  s.verse = Math.max(0, s.verse - dt);
  s.arenaWait = Math.max(0, s.arenaWait - dt);
  tickCard(s, dt, rng, hold, events);
  tickIncident(s, dt, rng, hold, events);
  return events;
}

// На экране одновременно только одна карточка: разметка или выходка.
function tickCard(s, dt, rng, hold, events) {
  if (s.card) {
    s.card.remaining -= dt;
    if (s.card.remaining <= 0) {
      s.card = null;
      s.nextCardIn = nextCardDelay(rng);
    }
    return;
  }
  if (hold || s.incident) return;
  s.nextCardIn -= dt;
  if (s.nextCardIn <= 0) {
    s.card = createCard(rng);
    events.cardSpawned = true;
  }
}

function tickIncident(s, dt, rng, hold, events) {
  if (s.incident) {
    s.incident.remaining -= dt;
    if (s.incident.remaining <= 0) {
      s.incident = null;
      s.nextIncidentIn = nextIncidentDelay(rng);
    }
    return;
  }
  if (s.epoch < INCIDENTS_RULES.minEpoch) return;
  s.nextIncidentIn = Math.max(0, s.nextIncidentIn - dt);
  if (!hold && !s.card && s.nextIncidentIn === 0) {
    s.incident = createIncident(s, rng);
    events.incidentSpawned = true;
  }
}

/**
 * Начисляет доход за отсутствие игрока.
 * @returns {{seconds: number, gained: number} | null}
 */
export function applyOffline(s, seconds) {
  if (!(seconds >= OFFLINE.minSeconds)) return null;
  s.buffs = [];
  s.burst = null;
  s.card = null;
  s.incident = null;
  s.verse = Math.max(0, s.verse - seconds);
  s.arenaWait = Math.max(0, s.arenaWait - seconds);
  const { offlineMax, offlineRate } = perks(s);
  const counted = Math.min(seconds, offlineMax);
  const gained = steadyProduction(s) * counted * offlineRate;
  if (gained <= 0) return null;
  earn(s, gained);
  return { seconds, gained, counted, rate: offlineRate };
}
