import { test } from 'node:test';
import assert from 'node:assert/strict';
import { close, stateWith } from './helpers.js';
import { buyAllUpgrades, buyGenerator } from '../src/core/commands.js';
import { clickValue, steadyProduction } from '../src/core/economy.js';
import {
  buyAllPreview, incomeShares, levelInfo, nextGoal, purchasePreview, upcomingUpgrades,
  upgradePreview,
} from '../src/core/insights.js';

const rich = (data) => {
  const s = stateWith({ data, epoch: 2, spec: 'games', upgrades: ['autocomplete'] });
  Object.assign(s.generators, { intern: 8, parser: 12 });
  return s;
};

test('предпросмотр «Макс» совпадает с тем, что даёт покупка', () => {
  const s = rich(5000);
  const preview = purchasePreview(s, 'intern', 'max');
  const [rate, click, data] = [steadyProduction(s), clickValue(s), s.data];
  assert.equal(buyGenerator(s, 'intern', 'max'), preview.count);
  close(assert, data - s.data, preview.cost);
  close(assert, steadyProduction(s) - rate, preview.rateGain);
  close(assert, clickValue(s) - click, preview.clickGain);
  close(assert, preview.percent, (preview.rateGain / rate) * 100);
  assert.deepEqual(preview.unlocks.map((u) => u.id), ['intern-1', 'intern-2']);
});

test('предпросмотр не меняет состояние и без денег показывает одну штуку', () => {
  const s = rich(0);
  const before = structuredClone(s);
  const preview = purchasePreview(s, 'intern', 'max');
  assert.equal(preview.count, 1);
  assert.equal(preview.affordable, false);
  upgradePreview(s, 'parser-1');
  buyAllPreview(s);
  assert.deepEqual(s, before);
});

test('без дохода процент прироста не определён', () => {
  assert.equal(purchasePreview(stateWith(), 'intern', 1).percent, null);
});

test('«Купить всё» делает ровно обещанное', () => {
  const s = rich(80_000);
  const preview = buyAllPreview(s);
  assert.ok(preview.count >= 2);
  const rate = steadyProduction(s);
  assert.equal(buyAllUpgrades(s), preview.count);
  close(assert, 80_000 - s.data, preview.cost);
  close(assert, steadyProduction(s) - rate, preview.rateGain);
  assert.equal(buyAllUpgrades(stateWith()), 0);
});

test('уровень источника и прогресс до следующего', () => {
  const s = rich(0);
  s.generators.parser = 17;
  assert.deepEqual(levelInfo(s, 'parser'),
    { level: 0, max: 3, waiting: 1, nextCount: 25, progress: 7 / 15 });
  s.upgrades.push('parser-1');
  s.generators.parser = 60;
  assert.deepEqual(levelInfo(s, 'parser'),
    { level: 1, max: 3, waiting: 2, nextCount: null, progress: 1 });
});

test('скоро открываются только достижимые улучшения', () => {
  const list = upcomingUpgrades(rich(0), 20);
  assert.ok(list.length > 0);
  assert.ok(list.every((x) => x.progress < 1));
  assert.ok(!list.some((x) => x.upgrade.id.startsWith('dyson')));
  assert.ok(list.some((x) => x.upgrade.id === 'intern-1'));
});

test('доли дохода в сумме дают единицу', () => {
  const shares = incomeShares(rich(0));
  assert.equal(shares[0].id, 'parser');
  close(assert, shares.reduce((sum, x) => sum + x.share, 0), 1);
});

test('ближайшая цель меняется по ситуации', () => {
  assert.equal(nextGoal(stateWith()).kind, 'first');
  assert.equal(nextGoal(stateWith({ data: 1500 })).kind, 'train');
  assert.equal(nextGoal(rich(5000)).kind, 'upgrades');
  assert.equal(nextGoal(rich(0)).kind, 'level');
  assert.equal(nextGoal(stateWith({ runEarned: 1e9 })).kind, 'prestige');
  assert.equal(nextGoal(stateWith({ epoch: 7, spec: 'games' })).kind, 'done');
});
