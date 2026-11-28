import { test } from 'node:test';
import assert from 'node:assert/strict';
import { close, half, stateWith } from './helpers.js';
import { EPOCHS, GENERATORS, PRESTIGE_THRESHOLD, UPGRADES } from '../src/core/config.js';
import { availableUpgrades, clickValue, prestigeGain, productionPerSecond } from '../src/core/economy.js';
import { buyUpgrade, prestige, train } from '../src/core/commands.js';

test('объём контента соответствует требованиям', () => {
  assert.ok(GENERATORS.length >= 8);
  assert.ok(UPGRADES.length >= 30);
  assert.equal(EPOCHS.length, 8);
  assert.equal(new Set(UPGRADES.map((u) => u.id)).size, UPGRADES.length);
});

test('улучшение открывается по условию и действует один раз', () => {
  const s = stateWith({ data: 1e6 });
  s.generators.intern = 9;
  assert.equal(buyUpgrade(s, 'intern-1'), false);
  s.generators.intern = 10;
  assert.ok(availableUpgrades(s).some((u) => u.id === 'intern-1'));
  const before = productionPerSecond(s);
  assert.equal(buyUpgrade(s, 'intern-1'), true);
  close(assert, productionPerSecond(s), before * 2);
  assert.equal(buyUpgrade(s, 'intern-1'), false);
});

test('доля дохода добавляется к клику', () => {
  const s = stateWith({ epoch: 1, upgrades: ['autocomplete'] });
  s.generators.parser = 100;
  close(assert, clickValue(s), 1.3 + 0.02 * 130);
});

test('обучение списывает цену и повышает эпоху', () => {
  const s = stateWith({ data: EPOCHS[1].cost - 1 });
  assert.equal(train(s), false);
  s.data = EPOCHS[1].cost;
  assert.equal(train(s), true);
  assert.equal(s.epoch, 1);
  assert.equal(s.data, 0);
});

test('обучение AGI — победа, дальше обучать нечего', () => {
  const s = stateWith({ epoch: 6, data: 1e18 });
  assert.equal(train(s), true);
  assert.equal(s.won, true);
  assert.equal(train(s), false);
});

test('переобучение недоступно до порога', () => {
  const s = stateWith({ runEarned: PRESTIGE_THRESHOLD - 1, data: 5 });
  assert.equal(prestigeGain(s), 0);
  assert.equal(prestige(s, half), false);
  assert.equal(s.data, 5);
});

test('переобучение сбрасывает забег и сохраняет вечное', () => {
  const s = stateWith({
    data: 100, runEarned: PRESTIGE_THRESHOLD * 8, totalEarned: 1e12, epoch: 5, won: true,
    upgrades: ['mouse'], achievements: ['click-1'], weights: 3,
  });
  s.generators.intern = 40;
  s.stats.clicks = 77;
  s.settings.sound = false;
  assert.equal(prestige(s, half), true);
  assert.equal(s.weights, 23);
  assert.equal(s.stats.prestiges, 1);
  assert.deepEqual(
    [s.data, s.runEarned, s.epoch, s.generators.intern, s.upgrades.length, s.won],
    [0, 0, 0, 0, 0, false],
  );
  assert.equal(s.totalEarned, 1e12);
  assert.deepEqual(s.achievements, ['click-1']);
  assert.equal(s.stats.clicks, 77);
  assert.equal(s.settings.sound, false);
});
