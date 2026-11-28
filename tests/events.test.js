import { test } from 'node:test';
import assert from 'node:assert/strict';
import { close, half, stateWith } from './helpers.js';
import { ACHIEVEMENTS, BURST, OFFLINE } from '../src/core/config.js';
import { catchBurst } from '../src/core/commands.js';
import { productionPerSecond } from '../src/core/economy.js';
import { applyOffline, tick } from '../src/core/tick.js';
import { checkAchievements } from '../src/core/achievements.js';

const producing = (patch) => {
  const s = stateWith(patch);
  s.generators.parser = 10; // 10 в секунду
  return s;
};

test('тик начисляет доход пропорционально времени', () => {
  const s = producing();
  tick(s, 2.5, half);
  close(assert, s.data, 25);
  assert.equal(s.stats.playTime, 2.5);
});

test('отрицательный и нулевой интервал игнорируются', () => {
  const s = producing();
  tick(s, -10, half);
  tick(s, 0, half);
  tick(s, NaN, half);
  assert.equal(s.data, 0);
});

test('бонус действует только до своего окончания, даже при длинном тике', () => {
  const s = producing({ buffs: [{ kind: 'prod', mult: 7, remaining: 3 }] });
  tick(s, 10, half);
  close(assert, s.data, 10 * (3 * 7 + 7));
  assert.equal(s.buffs.length, 0);
});

test('всплеск появляется и исчезает без штрафа', () => {
  const s = stateWith({ nextBurstIn: 1 });
  assert.equal(tick(s, 1, half).burstSpawned, true);
  assert.equal(s.burst.remaining, BURST.lifetime);
  assert.equal(tick(s, BURST.lifetime, half).burstExpired, true);
  assert.equal(s.burst, null);
  assert.ok(s.nextBurstIn >= BURST.minDelay && s.nextBurstIn <= BURST.maxDelay);
});

test('пойманный всплеск даёт каждый из трёх бонусов', () => {
  for (const [index, reward] of BURST.rewards.entries()) {
    const s = producing({ burst: { remaining: 5, x: 0, y: 0 } });
    const got = catchBurst(s, () => (index + 0.5) / BURST.rewards.length);
    assert.equal(got.kind, reward.kind);
    assert.equal(s.stats.bursts, 1);
    if (reward.kind === 'instant') close(assert, s.data, 1200);
    else assert.deepEqual(s.buffs, [{ kind: reward.kind, mult: reward.mult, remaining: reward.duration }]);
    assert.equal(catchBurst(s, half), null);
  }
});

test('повторный бонус продлевается, а не перемножается', () => {
  const s = producing({ buffs: [{ kind: 'prod', mult: 7, remaining: 2 }], burst: { remaining: 5 } });
  catchBurst(s, () => 0);
  close(assert, productionPerSecond(s), 70);
  assert.equal(s.buffs[0].remaining, 30);
});

test('офлайн-доход: половина и не больше восьми часов', () => {
  const s = producing();
  close(assert, applyOffline(s, 600).gained, 10 * 600 * 0.5);
  const long = producing();
  close(assert, applyOffline(long, 100 * 3600).gained, 10 * OFFLINE.maxSeconds * 0.5);
});

test('короткое отсутствие и переведённые назад часы не дают дохода', () => {
  const s = producing();
  assert.equal(applyOffline(s, 59), null);
  assert.equal(applyOffline(s, -3600), null);
  assert.equal(applyOffline(stateWith(), 3600), null);
  assert.equal(s.data, 0);
});

test('достижения выдаются один раз', () => {
  const s = stateWith();
  s.stats.clicks = 100;
  assert.deepEqual(checkAchievements(s).map((a) => a.id), ['click-1', 'click-100']);
  assert.deepEqual(checkAchievements(s), []);
  assert.ok(ACHIEVEMENTS.length >= 20);
});
