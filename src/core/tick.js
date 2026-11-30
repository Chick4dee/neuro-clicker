import { OFFLINE } from './config.js';
import { clickValue, steadyProduction } from './economy.js';
import { perks } from './perks.js';
import { earn } from './commands.js';
import { nextBurstDelay } from './state.js';
import { createCard, nextCardDelay } from './labeling.js';
import { INCIDENTS_RULES, createIncident, nextIncidentDelay } from './incidents.js';
import { earnMoney, moneyPerSecond, updateDirt } from './business.js';
import { updateMarket } from './market.js';
import { INVESTORS, createOffer, nextOfferDelay, updateDeal } from './investors.js';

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
  const events = {
    burstSpawned: false, burstExpired: false, cardSpawned: false, incidentSpawned: false,
    offerSpawned: false, news: null, deal: null,
  };
  if (!(dt > 0)) return events;
  const bonus = perks(s);
  earn(s, incomeOver(s, dt));
  // Авторазметчик кликает без временных бонусов и не идёт в статистику кликов.
  if (bonus.autoClicks) earn(s, bonus.autoClicks * clickValue({ ...s, buffs: [] }) * dt);
  advanceBuffs(s, dt);
  earnMoney(s, moneyPerSecond(s) * dt);
  updateDirt(s, dt);
  events.news = updateMarket(s, dt, rng);
  events.deal = updateDeal(s, dt);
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
  tickOffer(s, dt, rng, hold, events);
  return events;
}

function tickOffer(s, dt, rng, hold, events) {
  if (s.offer) {
    s.offer.remaining -= dt;
    if (s.offer.remaining <= 0) {
      s.offer = null;
      s.nextOfferIn = nextOfferDelay(rng);
    }
    return;
  }
  if (s.epoch < INVESTORS.minEpoch || s.deal) return;
  s.nextOfferIn = Math.max(0, s.nextOfferIn - dt);
  if (!hold && !s.card && !s.incident && s.nextOfferIn === 0 && s.generators.intern + s.generators.parser > 0) {
    s.offer = createOffer(s, rng);
    events.offerSpawned = true;
  }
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
  if (hold || s.incident || s.offer) return;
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
  if (!hold && !s.card && !s.offer && s.nextIncidentIn === 0) {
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
  s.offer = null;
  // Сделка рассчитана на присутствие: пока игрока нет, она отменяется без штрафа.
  s.deal = null;
  s.verse = Math.max(0, s.verse - seconds);
  s.arenaWait = Math.max(0, s.arenaWait - seconds);
  const { offlineMax, offlineRate } = perks(s);
  const counted = Math.min(seconds, offlineMax);
  const gained = steadyProduction(s) * counted * offlineRate;
  const money = moneyPerSecond(s) * counted * offlineRate;
  if (gained <= 0) return null;
  earn(s, gained);
  earnMoney(s, money);
  return { seconds, gained, money, counted, rate: offlineRate };
}
