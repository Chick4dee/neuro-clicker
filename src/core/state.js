import { BURST, GENERATORS } from './config.js';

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
    stats: { clicks: 0, playTime: 0, prestiges: 0, bursts: 0 },
    settings: { sound: true, motion: true },
    won: false,
    /** Времена недавних кликов, не сохраняются. */
    clickTimes: /** @type {number[]} */ ([]),
  };
}
