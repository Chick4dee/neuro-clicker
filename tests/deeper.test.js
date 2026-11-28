import { test } from 'node:test';
import assert from 'node:assert/strict';
import { close, half, stateWith } from './helpers.js';
import { ACHIEVEMENTS, EPOCHS, PRESTIGE_THRESHOLD, SKILLS, TRAINING } from '../src/core/config.js';
import {
  createTraining, idealRate, pace, quality, setRate, stepTraining, stopTraining, trainError,
  validationError,
} from '../src/core/training.js';
import { freeWeights, perks, skillBlock } from '../src/core/perks.js';
import {
  buySkill, catchBurst, chooseSpecialization, finishTraining, prestige, train,
} from '../src/core/commands.js';
import { clickValue, nextEpoch, productionPerSecond } from '../src/core/economy.js';
import { applyOffline, tick } from '../src/core/tick.js';
import { nextGoal } from '../src/core/insights.js';
import { checkAchievements } from '../src/core/achievements.js';
import { deserialize, serialize } from '../src/core/save.js';

const run = (session, rateFor, until = () => false) => {
  while (!session.done && !until(session)) {
    setRate(session, rateFor(session));
    stepTraining(session, 0.1);
  }
  return session;
};

test('внимательный игрок получает высокое качество, остановившись у минимума', () => {
  for (const seed of [0, 0.5, 1]) {
    const session = createTraining(() => seed);
    let previous = Infinity;
    run(session, (x) => idealRate(x) - 0.02, (x) => {
      const now = validationError(x);
      const turned = now > previous;
      previous = now;
      return turned;
    });
    assert.ok(stopTraining(session) >= 0.9, `качество ${quality(session)}`);
    assert.ok(session.time < TRAINING.maxSeconds);
  }
});

test('переобучение: обучающая ошибка падает, проверочная растёт, качество снижается', () => {
  const session = run(createTraining(half), idealRate, (x) => x.progress >= x.best);
  const [atBest, trainAtBest, errorAtBest] = [quality(session), trainError(session), validationError(session)];
  run(session, idealRate, (x) => x.progress >= x.best + 0.3);
  assert.ok(trainError(session) < trainAtBest);
  assert.ok(validationError(session) > errorAtBest);
  assert.ok(quality(session) < atBest - 0.3);
});

test('слишком большая скорость ведёт к расхождению без бонуса', () => {
  const session = run(createTraining(half), () => 1);
  assert.equal(session.diverged, true);
  assert.equal(quality(session), 0);
});

test('обучение само заканчивается не позже 30 секунд', () => {
  const session = run(createTraining(half), () => 0.05);
  assert.equal(session.done, true);
  close(assert, session.time, TRAINING.maxSeconds);
  assert.ok(quality(session) < 0.5);
});

test('подсказка о скорости', () => {
  const session = createTraining(half);
  for (const [rate, expected] of [[0.1, 'slow'], [0.72, 'good'], [0.85, 'fast'], [1, 'diverging']]) {
    setRate(session, rate);
    assert.equal(pace(session), expected, String(rate));
  }
});

test('качество повышает доход текущей модели и сбрасывается следующей', () => {
  const s = stateWith({ data: 1e9, epoch: 1 });
  s.generators.parser = 10;
  const before = productionPerSecond(s);
  assert.equal(finishTraining(s, 0, 1), false, 'модель уже другая');
  assert.equal(finishTraining(s, 1, 0.8), true);
  close(assert, productionPerSecond(s), before * 1.4);
  train(s);
  assert.equal(s.quality, 0);
});

test('специализация выбирается один раз и не раньше третьей модели', () => {
  const s = stateWith({ epoch: 1 });
  assert.equal(chooseSpecialization(s, 'vision'), false);
  s.epoch = 2;
  assert.equal(nextGoal(s).kind, 'spec');
  const click = clickValue(s);
  assert.equal(chooseSpecialization(s, 'vision'), true);
  close(assert, clickValue(s), click * 2.5);
  assert.equal(chooseSpecialization(s, 'language'), false);
});

test('«Язык» усиливает источники, «Игры» — всплески', () => {
  const s = stateWith({ epoch: 2, spec: 'language' });
  s.generators.parser = 10;
  close(assert, productionPerSecond(s), 10 * 1.7 * 1.35);
  const games = stateWith({ epoch: 2, spec: 'games', burst: { remaining: 5 } });
  assert.equal(perks(games).burstDelay, 0.5);
  assert.equal(catchBurst(games, () => 0).mult, 10.5);
});

test('умения требуют весов и предыдущего узла, веса продолжают давать доход', () => {
  const s = stateWith({ weights: 55 });
  assert.ok(SKILLS.length >= 8);
  assert.equal(skillBlock(s, 'kit-2'), 'requires');
  s.generators.parser = 10;
  const income = productionPerSecond(s);
  assert.equal(buySkill(s, 'kit-1'), true);
  assert.equal(buySkill(s, 'kit-1'), false);
  assert.equal(freeWeights(s), 45);
  assert.equal(buySkill(s, 'kit-2'), true);
  assert.equal(freeWeights(s), 5);
  assert.equal(skillBlock(s, 'auto-1'), 'cost');
  close(assert, productionPerSecond(s), income);
});

test('переобучение сохраняет умения, сбрасывает путь и выдаёт стартовый набор', () => {
  const s = stateWith({ runEarned: PRESTIGE_THRESHOLD, epoch: 3, spec: 'vision', quality: 1, weights: 50, skills: ['kit-1', 'kit-2'] });
  prestige(s, half);
  assert.deepEqual([s.spec, s.quality, s.generators.intern, s.generators.parser], [null, 0, 10, 10]);
  assert.deepEqual(s.skills, ['kit-1', 'kit-2']);
});

test('умения всплесков, отсутствия, авторазметки и скидки действуют', () => {
  const burst = stateWith({ skills: ['burst-1', 'burst-2'], nextBurstIn: 1 });
  tick(burst, 1, half);
  assert.equal(burst.burst.remaining, 20);
  close(assert, burst.nextBurstIn, 120 * 0.8);

  const away = stateWith({ skills: ['away-1', 'away-2'] });
  away.generators.parser = 10;
  close(assert, applyOffline(away, 100 * 3600).gained, 10 * 16 * 3600 * 0.75);

  const auto = stateWith({ skills: ['auto-1'] });
  tick(auto, 3, half);
  close(assert, auto.data, 3);
  assert.equal(auto.stats.clicks, 0);

  const cheap = stateWith({ skills: ['auto-3'] });
  assert.equal(nextEpoch(cheap).cost, Math.ceil(EPOCHS[1].cost * 0.85));
});

test('новые достижения выдаются', () => {
  const s = stateWith({ quality: 0.95, spec: 'games', skills: ['kit-1'] });
  const ids = checkAchievements(s).map((a) => a.id);
  assert.deepEqual(ids, ['quality-90', 'spec-1', 'skill-1']);
  assert.equal(ACHIEVEMENTS.length, 35);
});

test('сохранение версии 1 переносится без потерь', () => {
  const old = stateWith({ data: 42, epoch: 3, weights: 7 });
  const raw = JSON.parse(serialize(old, 1));
  raw.version = 1;
  for (const key of ['quality', 'spec', 'skills']) delete raw.state[key];
  const result = deserialize(JSON.stringify(raw));
  assert.equal(result.ok, true, result.reason);
  assert.deepEqual(
    [result.state.data, result.state.epoch, result.state.weights, result.state.quality, result.state.spec, result.state.skills],
    [42, 3, 7, 0, null, []]);
});

test('новые поля сохраняются, неизвестные отбрасываются', () => {
  const s = stateWith({ quality: 0.5, spec: 'language', skills: ['kit-1', 'мусор'] });
  const { state } = deserialize(serialize(s, 1));
  assert.deepEqual([state.quality, state.spec, state.skills], [0.5, 'language', ['kit-1']]);
});
