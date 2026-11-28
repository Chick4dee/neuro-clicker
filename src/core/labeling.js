// Карточки разметки: «это кот или хлеб?».
import { earn } from './commands.js';
import { clickValue, steadyProduction } from './economy.js';

export const LABELING = {
  firstDelay: 30,
  minDelay: 50,
  maxDelay: 100,
  lifetime: 8,
  rewardSeconds: 8,
  rewardClicks: 10,
  streakBonus: 0.02,
  streakCap: 10,
  poisonedAt: 3,
};

export const PAIRS = [
  ['cat', 'bread'],
  ['chihuahua', 'muffin'],
  ['poodle', 'mop'],
  ['owl', 'apple'],
];

export const LABELS = {
  cat: 'кот', bread: 'хлеб', chihuahua: 'чихуахуа', muffin: 'кекс',
  poodle: 'пудель', mop: 'швабра', owl: 'сова', apple: 'яблоко',
};

export const streakMultiplier = (s) =>
  1 + LABELING.streakBonus * Math.min(s.labeling.streak, LABELING.streakCap);

export const isPoisoned = (s) => s.labeling.poison >= LABELING.poisonedAt;

export const nextCardDelay = (rng) => LABELING.minDelay + rng() * (LABELING.maxDelay - LABELING.minDelay);

export function createCard(rng) {
  const options = PAIRS[Math.floor(rng() * PAIRS.length)];
  return { options: [...options], answer: options[Math.floor(rng() * 2)], remaining: LABELING.lifetime };
}

export function cardReward(s) {
  return Math.max(
    steadyProduction(s) * LABELING.rewardSeconds,
    clickValue({ ...s, buffs: [] }) * LABELING.rewardClicks,
  );
}

/** @returns {{correct: boolean, answer: string, reward: number, streak: number} | null} */
export function answerCard(s, choice, rng) {
  const card = s.card;
  if (!card || !card.options.includes(choice)) return null;
  s.card = null;
  s.nextCardIn = nextCardDelay(rng);
  const correct = choice === card.answer;
  let reward = 0;
  if (correct) {
    s.labeling.streak++;
    s.labeling.best = Math.max(s.labeling.best, s.labeling.streak);
    s.labeling.correct++;
    s.labeling.poison = Math.max(0, s.labeling.poison - 1);
    reward = cardReward(s);
    earn(s, reward);
  } else {
    s.labeling.streak = 0;
    s.labeling.poison++;
  }
  return { correct, answer: card.answer, reward, streak: s.labeling.streak };
}
