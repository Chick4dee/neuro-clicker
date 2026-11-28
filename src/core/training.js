// Ручное обучение модели: скорость обучения, две кривые ошибки и оценка остановки.
// progress — сколько сеть выучила; лучшая точка остановки у каждого запуска своя.
import { TRAINING } from './config.js';

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));

/** @param {() => number} rng */
export function createTraining(rng) {
  const best = TRAINING.bestMin + rng() * (TRAINING.bestMax - TRAINING.bestMin);
  const session = {
    best,
    progress: 0,
    time: 0,
    rate: TRAINING.startRate,
    done: false,
    diverged: false,
    /** @type {{time: number, train: number, validation: number}[]} */
    history: [],
  };
  record(session);
  return session;
}

/** Самая быстрая безопасная скорость: чем больше выучено, тем она меньше. */
export const idealRate = (session) =>
  TRAINING.idealStart - (TRAINING.idealStart - TRAINING.idealEnd) * clamp(session.progress / session.best);

/** От 1 (в самый раз) до отрицательных значений (расходится). */
function efficiency(session) {
  const ideal = idealRate(session);
  if (session.rate <= ideal) return session.rate / ideal;
  return Math.max(-1.5, 1 - (session.rate - ideal) * 5);
}

/** Подсказка о скорости: slow | good | fast | diverging */
export function pace(session) {
  const e = efficiency(session);
  if (e < 0) return 'diverging';
  if (session.rate > idealRate(session) + 0.04) return 'fast';
  return e < 0.7 ? 'slow' : 'good';
}

/** Ошибка на проверочной выборке: падает до лучшей точки, дальше растёт. */
export function validationError(session) {
  const { progress, best } = session;
  return progress <= best
    ? 1 - TRAINING.gain * (progress / best)
    : 1 - TRAINING.gain + (progress - best) * TRAINING.overfit;
}

/** Ошибка на обучающей выборке падает всегда — этим переобучение и обманывает. */
export const trainError = (session) => 1 - 0.96 * (1 - Math.exp(-2.2 * session.progress / session.best)) / (1 - Math.exp(-3));

function record(session) {
  session.history.push({
    time: session.time,
    train: clamp(trainError(session), 0.02, 1.2),
    validation: clamp(validationError(session), 0.02, 1.2),
  });
}

export function setRate(session, rate) {
  session.rate = clamp(rate);
}

export function stepTraining(session, dt) {
  if (session.done || !(dt > 0)) return session;
  const step = Math.min(dt, TRAINING.maxSeconds - session.time);
  session.time += step;
  session.progress += (step / TRAINING.idealSeconds) * efficiency(session);
  if (session.progress < -TRAINING.divergeAt) {
    session.diverged = true;
    session.done = true;
  }
  record(session);
  if (session.time >= TRAINING.maxSeconds - 1e-9) session.done = true;
  return session;
}

/** Качество от 0 до 1, если остановить сейчас. */
export function quality(session) {
  if (session.diverged) return 0;
  return clamp((1 - validationError(session)) / TRAINING.gain);
}

export function stopTraining(session) {
  session.done = true;
  return quality(session);
}
