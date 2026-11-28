import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateWith } from './helpers.js';
import { deserialize, exportSave, importSave, serialize } from '../src/core/save.js';

const sample = () => {
  const s = stateWith({
    data: 12.5, runEarned: 100, totalEarned: 200, epoch: 3, weights: 4,
    upgrades: ['mouse'], achievements: ['click-1'], won: false,
    buffs: [{ kind: 'prod', mult: 7, remaining: 4 }],
  });
  s.generators.gpu = 6;
  s.stats.clicks = 9;
  s.settings.motion = false;
  s.clickTimes = [1, 2];
  s.burst = { remaining: 3, x: 0.1, y: 0.2 };
  return s;
};

const persistent = ({ clickTimes, burst, ...rest }) => rest;

test('сохранение восстанавливается без потерь', () => {
  const s = sample();
  const result = deserialize(serialize(s, 1234));
  assert.equal(result.ok, true);
  assert.equal(result.savedAt, 1234);
  assert.deepEqual(persistent(result.state), persistent(s));
  assert.equal(result.state.burst, null);
});

test('экспорт и импорт переносят прогресс, пробелы не мешают', () => {
  const s = sample();
  const text = exportSave(s, 5);
  const result = importSave(`  ${text.slice(0, 20)}\n${text.slice(20)} `);
  assert.deepEqual(persistent(result.state), persistent(s));
});

test('мусор и обрезанная строка дают причину, а не исключение', () => {
  for (const bad of ['', '!!!', 'привет', btoa('{"a":1}'), exportSave(sample(), 1).slice(0, 40)]) {
    const result = importSave(bad);
    assert.equal(result.ok, false, bad);
    assert.ok(result.reason);
  }
});

test('повреждённые поля отклоняются', () => {
  const raw = JSON.parse(serialize(sample(), 1));
  for (const [key, value] of [['data', -1], ['data', 'много'], ['generators', null], ['upgrades', 5]]) {
    const broken = structuredClone(raw);
    broken.state[key] = value;
    assert.equal(deserialize(JSON.stringify(broken)).ok, false, key);
  }
});

test('неизвестные идентификаторы отбрасываются', () => {
  const raw = JSON.parse(serialize(sample(), 1));
  raw.state.upgrades.push('выдумка', 'mouse');
  raw.state.generators.fake = 3;
  const { state } = deserialize(JSON.stringify(raw));
  assert.deepEqual(state.upgrades, ['mouse']);
  assert.equal(state.generators.fake, undefined);
});

test('сохранение новой версии не принимается', () => {
  const raw = JSON.parse(serialize(sample(), 1));
  raw.version = 3;
  const result = deserialize(JSON.stringify(raw));
  assert.equal(result.ok, false);
  assert.equal(result.newer, true);
});
