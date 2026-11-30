import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playBot } from './bot.js';

const minutes = (t) => t / 60;
const between = (value, low, high, what) =>
  assert.ok(value !== null && value !== undefined && value >= low && value <= high,
    `${what}: ${value}, ожидалось ${low}–${high}`);

for (const seed of [7, 99]) {
  test(`темп активной игры соответствует спецификации (seed ${seed})`, () => {
    const { log } = playBot({ seed });
    between(log.firstGenerator, 1, 30, 'SC-001 первый источник, с');
    between(minutes(log.epochs[1]), 1, 6, 'SC-002 вторая модель, мин');
    between(minutes(log.firstPrestige), 15, 60, 'SC-003 первое переобучение, мин');
    between(minutes(log.agi), 90, 360, 'SC-004 AGI, мин');
    between(log.longestGap, 0, 180, 'SC-005 пауза без покупок, с');
  });
}

test('неторопливый игрок тоже доходит до AGI в срок', () => {
  const { log } = playBot({ cps: 2 });
  between(minutes(log.epochs[1]), 1, 6, 'вторая модель, мин');
  between(minutes(log.agi), 90, 360, 'AGI, мин');
});

test('без переобучений игра длиннее, чем с ними', () => {
  const withPrestige = playBot().log.agi;
  const without = playBot({ allowPrestige: false, hours: 24 }).log.agi;
  assert.ok(without === null || without > withPrestige);
});

test('003 SC-001: без умений и ручного обучения темп прежний', () => {
  const { log } = playBot({ spec: null, skills: false });
  between(minutes(log.firstPrestige), 15, 60, 'первое переобучение, мин');
  between(minutes(log.agi), 90, 360, 'AGI, мин');
  between(minutes(playBot({ spec: null, skills: false, cps: 2 }).log.agi), 90, 360, 'неторопливый, мин');
});

for (const spec of ['vision', 'language', 'games']) {
  test(`003 SC-002: идеальное обучение и умения не ломают темп (${spec})`, () => {
    const { log } = playBot({ spec, quality: 1, cps: spec === 'vision' ? 8 : 5 });
    between(minutes(log.agi), 60, 360, 'AGI, мин');
    between(log.longestGap, 0, 180, 'пауза без покупок, с');
  });
}

for (const [name, options] of [
  ['обычный увлечённый', { engaged: true }],
  ['самый сильный', { engaged: true, quality: 1, spec: 'games', incidentChoice: 1 }],
  ['кликающий, зрение', { engaged: true, quality: 1, spec: 'vision', cps: 8, incidentChoice: 1 }],
  ['неторопливый без умений', { engaged: true, spec: null, skills: false, cps: 2 }],
]) {
  test(`004 SC-001: темп со всеми занятиями (${name})`, () => {
    const { log } = playBot(options);
    between(minutes(log.agi), 60, 360, 'AGI, мин');
    between(log.longestGap, 0, 180, 'пауза без покупок, с');
  });
}

test('005 SC-001: без экономики темп в пределах (обычный и неторопливый)', () => {
  for (const options of [{ spec: null, skills: false }, { spec: null, skills: false, cps: 2 }]) {
    const { log } = playBot(options);
    between(minutes(log.agi), 90, 420, 'AGI, мин');
    between(log.longestGap, 0, 180, 'SC-003 пауза без покупок, с');
  }
});

for (const [name, options] of [
  ['предприниматель', { trader: true, engaged: true }],
  ['сильнейший предприниматель', { trader: true, engaged: true, quality: 1, spec: 'vision', cps: 8, incidentChoice: 1 }],
  ['неторопливый предприниматель', { trader: true, spec: null, skills: false, cps: 2 }],
]) {
  test(`005 SC-002: темп с экономикой (${name})`, () => {
    const { log } = playBot(options);
    between(minutes(log.agi), 50, 420, 'AGI, мин');
    between(log.longestGap, 0, 180, 'пауза без покупок, с');
  });
}
