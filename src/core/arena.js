// Бенчмарк-арена: соревнование с вымышленными моделями.
import { earn } from './commands.js';
import { clickValue, steadyProduction } from './economy.js';
import { isPoisoned } from './labeling.js';

export const ARENA = {
  cooldown: 180,
  cheatBonus: 22,
  cheatRisk: 0.35,
  penalty: { mult: 0.7, remaining: 120 },
  spread: 6,
  specBonus: 12,
  qualityBonus: 10,
  poisonPenalty: 10,
  /** Секунды дохода за 1-е, 2-е, 3-е место и за участие. */
  rewards: [60, 40, 25, 10],
};

const EPOCH_SCORE = [6, 16, 27, 39, 51, 64, 77, 94];

export const TESTS = [
  { id: 'vision', name: 'Коты и хлеб', note: 'Проверка зрения.', spec: 'vision' },
  { id: 'language', name: 'Диктант', note: 'Проверка языка.', spec: 'language' },
  { id: 'games', name: 'Шахматы на салфетке', note: 'Проверка игр.', spec: 'games' },
];

export const RIVALS = [
  { name: 'Калькулятор деда', vision: 4, language: 3, games: 14 },
  { name: 'Скрепка-помощник', vision: 14, language: 22, games: 9 },
  { name: 'ПредсказаТор', vision: 26, language: 31, games: 24 },
  { name: 'Сеть соседа', vision: 43, language: 36, games: 40 },
  { name: 'Бабушкин алгоритм', vision: 57, language: 60, games: 52 },
  { name: 'МегаМозг-7000', vision: 74, language: 70, games: 78 },
  { name: 'Оракул из подвала', vision: 90, language: 96, games: 88 },
];

/** Ожидаемый балл без удачи и жульничества. */
export function expectedScore(s, testId) {
  const test = TESTS.find((t) => t.id === testId);
  return EPOCH_SCORE[s.epoch] + s.quality * ARENA.qualityBonus +
    (s.spec === test.spec ? ARENA.specBonus : 0) -
    (testId === 'vision' && isPoisoned(s) ? ARENA.poisonPenalty : 0);
}

export function standings(testId, score) {
  return [...RIVALS.map((r) => ({ name: r.name, score: r[testId], you: false })),
    { name: 'Ваша модель', score, you: true }]
    .sort((a, b) => b.score - a.score || Number(b.you) - Number(a.you));
}

export const arenaReward = (s, place) =>
  ARENA.rewards[Math.min(place, ARENA.rewards.length) - 1] *
  Math.max(steadyProduction(s), clickValue({ ...s, buffs: [] }));

/** @returns {{score: number, place: number, reward: number, exposed: boolean} | null} */
export function compete(s, testId, cheat, rng) {
  if (s.arenaWait > 0 || !TESTS.some((t) => t.id === testId)) return null;
  s.arenaWait = ARENA.cooldown;
  s.stats.contests++;
  let score = expectedScore(s, testId) + (rng() * 2 - 1) * ARENA.spread;
  let exposed = false;
  if (cheat) {
    s.character.brash++;
    exposed = rng() < ARENA.cheatRisk;
    score += ARENA.cheatBonus;
  }
  score = exposed ? 0 : Math.max(0, Math.min(100, Math.round(score)));
  const place = standings(testId, score).findIndex((r) => r.you) + 1;
  let reward = 0;
  if (exposed) {
    s.buffs.push({ kind: 'prod', ...ARENA.penalty, source: 'event' });
  } else {
    reward = arenaReward(s, place);
    earn(s, reward);
    // Кубок только за честную победу.
    if (place === 1 && !cheat && !s.cups.includes(testId)) s.cups.push(testId);
  }
  return { score, place, reward, exposed };
}
