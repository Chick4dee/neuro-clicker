import { test } from 'node:test';
import assert from 'node:assert/strict';
import { close, stateWith } from './helpers.js';
import { clickValue, generatorCost, maxAffordable, productionPerSecond } from '../src/core/economy.js';
import { buyGenerator, click } from '../src/core/commands.js';
import { formatDuration, formatNumber, formatWeights } from '../src/core/format.js';

test('клик даёт данные и считается в статистике', () => {
  const s = stateWith();
  assert.equal(click(s, 0), 1);
  assert.equal(s.data, 1);
  assert.equal(s.runEarned, 1);
  assert.equal(s.totalEarned, 1);
  assert.equal(s.stats.clicks, 1);
});

test('засчитывается не более 20 кликов в секунду', () => {
  const s = stateWith();
  for (let i = 0; i < 50; i++) click(s, i * 10);
  assert.equal(s.stats.clicks, 20);
  assert.ok(click(s, 1200) > 0, 'через секунду клики снова проходят');
});

test('цена растёт на 15 % за покупку', () => {
  const s = stateWith();
  assert.equal(generatorCost(s, 'intern'), 15);
  s.generators.intern = 1;
  assert.equal(generatorCost(s, 'intern'), Math.ceil(15 * 1.15));
  assert.equal(generatorCost(s, 'intern', 2), Math.ceil(15 * 1.15) + Math.ceil(15 * 1.15 ** 2));
});

test('покупка списывает данные и даёт доход', () => {
  const s = stateWith({ data: 15 });
  assert.equal(buyGenerator(s, 'intern', 1), 1);
  assert.equal(s.data, 0);
  close(assert, productionPerSecond(s), 0.2);
});

test('при нехватке данных ничего не меняется', () => {
  const s = stateWith({ data: 20 });
  assert.equal(buyGenerator(s, 'intern', 10), 0);
  assert.equal(s.data, 20);
  assert.equal(s.generators.intern, 0);
});

test('закрытый эпохой источник купить нельзя', () => {
  const s = stateWith({ data: 1e12 });
  assert.equal(buyGenerator(s, 'gpu', 1), 0);
  assert.equal(buyGenerator(s, 'нет такого', 1), 0);
});

test('покупка «максимум» тратит сколько хватает', () => {
  const s = stateWith({ data: 1000 });
  const expected = maxAffordable(s, 'intern');
  assert.equal(buyGenerator(s, 'intern', 'max'), expected);
  assert.ok(s.data >= 0 && s.data < generatorCost(s, 'intern'));
});

test('веса и достижения увеличивают доход и клик', () => {
  const s = stateWith({ weights: 10, achievements: ['click-1', 'click-100'] });
  s.generators.intern = 10;
  close(assert, productionPerSecond(s), 2 * 1.5 * 1.02);
  close(assert, clickValue(s), 1.5 * 1.02);
});

test('числа и время показываются по-русски', () => {
  assert.deepEqual([1, 3, 5, 11, 21, 51, 112].map(formatWeights),
    ['1 вес', '3 веса', '5 весов', '11 весов', '21 вес', '51 вес', '112 весов']);
  assert.equal(formatNumber(0), '0');
  assert.equal(formatNumber(0.2, { decimals: true }), '0,2');
  assert.equal(formatNumber(999.9), '999');
  assert.equal(formatNumber(1500), '1,50 тыс');
  assert.equal(formatNumber(999999), '999 тыс');
  assert.equal(formatNumber(2.5e9), '2,50 млрд');
  assert.equal(formatNumber(1e30), '1,00e+30');
  assert.equal(formatDuration(5), '5 с');
  assert.equal(formatDuration(3725), '1 ч 2 мин');
  assert.equal(formatDuration(Infinity), 'очень долго');
});
