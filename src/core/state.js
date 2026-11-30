import { BURST, GENERATORS } from './config.js';
import { LABELING } from './labeling.js';
import { INCIDENTS_RULES } from './incidents.js';
import { emptyCharacter } from './story.js';
import { emptyItems } from './business.js';
import { createMarket } from './market.js';
import { INVESTORS } from './investors.js';

/** @typedef {ReturnType<typeof createState>} GameState */

export const nextBurstDelay = (rng) => BURST.minDelay + rng() * (BURST.maxDelay - BURST.minDelay);

export const emptyGenerators = () => Object.fromEntries(GENERATORS.map((g) => [g.id, 0]));

/** @param {() => number} rng число в [0, 1) */
export function createState(rng) {
  return {
    data: 0,
    runEarned: 0,
    totalEarned: 0,
    epoch: 0,
    generators: emptyGenerators(),
    upgrades: /** @type {string[]} */ ([]),
    weights: 0,
    /** Качество ручного обучения текущей модели, 0…1. */
    quality: 0,
    spec: /** @type {null | string} */ (null),
    skills: /** @type {string[]} */ ([]),
    achievements: /** @type {string[]} */ ([]),
    buffs: /** @type {{kind: 'prod'|'click', mult: number, remaining: number}[]} */ ([]),
    burst: /** @type {null | {remaining: number, x: number, y: number}} */ (null),
    nextBurstIn: nextBurstDelay(rng),
    stats: {
      clicks: 0, playTime: 0, prestiges: 0, bursts: 0, incidents: 0, contests: 0, chats: 0,
      moneyEarned: 0, sales: 0, deals: 0,
    },
    money: 0,
    /** Доля мощностей, отданная клиентам. */
    share: 0,
    items: emptyItems(),
    dirt: 0,
    market: createMarket(),
    /** Предложение на экране не сохраняется. */
    offer: /** @type {any} */ (null),
    nextOfferIn: INVESTORS.firstDelay,
    deal: /** @type {null | {goal: number, money: number, from: number, left: number}} */ (null),
    labeling: { streak: 0, best: 0, correct: 0, poison: 0 },
    /** Карточка и выходка на экране не сохраняются. */
    card: /** @type {null | {options: string[], answer: string, remaining: number}} */ (null),
    nextCardIn: LABELING.firstDelay,
    incident: /** @type {null | {id: string, remaining: number}} */ (null),
    nextIncidentIn: INCIDENTS_RULES.firstDelay,
    lastIncident: /** @type {null | string} */ (null),
    character: emptyCharacter(),
    /** Сколько секунд модель ещё говорит стихами. */
    verse: 0,
    arenaWait: 0,
    cups: /** @type {string[]} */ ([]),
    ending: /** @type {null | string} */ (null),
    endings: /** @type {string[]} */ ([]),
    settings: { sound: true, motion: true },
    won: false,
    /** Времена недавних кликов, не сохраняются. */
    clickTimes: /** @type {number[]} */ ([]),
  };
}
