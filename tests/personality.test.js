import { test } from 'node:test';
import assert from 'node:assert/strict';
import { close, half, stateWith } from './helpers.js';
import { EPOCHS, PRESTIGE_THRESHOLD } from '../src/core/config.js';
import { LABELING, PAIRS, answerCard, isPoisoned, streakMultiplier } from '../src/core/labeling.js';
import { INCIDENTS, chooseIncident } from '../src/core/incidents.js';
import { ENDINGS, dominantTrait, endingFor } from '../src/core/story.js';
import { ARENA, RIVALS, TESTS, compete, standings } from '../src/core/arena.js';
import { QUICK_QUESTIONS, intentOf, reply } from '../src/core/chat.js';
import { catchBurst, prestige, train } from '../src/core/commands.js';
import { productionPerSecond } from '../src/core/economy.js';
import { applyOffline, tick } from '../src/core/tick.js';
import { deserialize, serialize } from '../src/core/save.js';

const card = (answer = 'cat') => ({ options: ['cat', 'bread'], answer, remaining: 8 });
const producing = (patch) => {
  const s = stateWith(patch);
  s.generators.parser = 10;
  return s;
};

test('объём контента соответствует требованиям', () => {
  assert.ok(PAIRS.length >= 4);
  assert.ok(INCIDENTS.length >= 8);
  assert.equal(ENDINGS.length, 7);
  assert.equal(TESTS.length, 3);
});

test('первая карточка появляется в первую минуту и исчезает без последствий', () => {
  const s = stateWith();
  assert.equal(tick(s, LABELING.firstDelay, half).cardSpawned, true);
  assert.ok(LABELING.firstDelay <= 60);
  tick(s, LABELING.lifetime, half);
  assert.equal(s.card, null);
  assert.deepEqual(s.labeling, { streak: 0, best: 0, correct: 0, poison: 0 });
});

test('верная разметка даёт данные и серию до +20 %', () => {
  const s = producing();
  for (let i = 0; i < 12; i++) {
    s.card = card();
    assert.ok(answerCard(s, 'cat', half).reward > 0);
  }
  assert.equal(s.labeling.best, 12);
  close(assert, streakMultiplier(s), 1.2);
  close(assert, productionPerSecond(s), 12);
  assert.equal(answerCard(s, 'cat', half), null);
});

test('ошибки отравляют данные, верные ответы лечат', () => {
  const s = stateWith();
  for (let i = 0; i < 3; i++) {
    s.card = card();
    answerCard(s, 'bread', half);
  }
  assert.equal(isPoisoned(s), true);
  assert.equal(s.data, 0);
  s.card = card();
  answerCard(s, 'cat', half);
  assert.equal(isPoisoned(s), false);
});

test('выходки приходят со второй эпохи, не вместе с карточкой, и истекают', () => {
  const young = stateWith({ nextIncidentIn: 1, nextCardIn: 999 });
  tick(young, 5, half);
  assert.equal(young.incident, null);
  const s = stateWith({ epoch: 1, nextIncidentIn: 1, nextCardIn: 999 });
  assert.equal(tick(s, 1, half).incidentSpawned, true);
  tick(s, 100, half);
  assert.equal(s.incident, null);
  assert.equal(dominantTrait(s), null);
});

test('во время обучения новые карточки не появляются', () => {
  const s = stateWith({ epoch: 1, nextCardIn: 1, nextIncidentIn: 1 });
  tick(s, 5, half, { hold: true });
  assert.deepEqual([s.card, s.incident], [null, null]);
});

test('выбор меняет характер и доход', () => {
  const s = producing({ epoch: 1, data: 1000, incident: { id: 'pizza', remaining: 9 } });
  const before = productionPerSecond(s);
  const result = chooseIncident(s, 0, half);
  assert.equal(result.paid, 100);
  assert.equal(s.character.honest, 1);
  close(assert, productionPerSecond(s), before * 1.3);
  assert.equal(chooseIncident(s, 0, half), null);
});

test('риск срабатывает с объявленным шансом', () => {
  for (const [roll, backfired, data] of [[0.1, true, 700], [0.9, false, 1000]]) {
    const s = stateWith({ data: 1000, incident: { id: 'pizza', remaining: 9 } });
    assert.equal(chooseIncident(s, 1, () => roll).backfired, backfired);
    close(assert, s.data, data);
  }
});

test('выходной: сначала пауза, потом тройной доход', () => {
  const s = producing({ epoch: 1, incident: { id: 'holiday', remaining: 9 }, nextCardIn: 999 });
  chooseIncident(s, 0, half);
  const rate = 10 * EPOCHS[1].mult;
  tick(s, 80, half);
  close(assert, s.data, rate * 60 * 3);
});

test('всплеск не затирает эффекты событий', () => {
  const s = producing({ burst: { remaining: 5 }, buffs: [{ kind: 'prod', mult: 0.5, remaining: 50, source: 'event' }] });
  catchBurst(s, () => 0);
  assert.equal(s.buffs.length, 2);
});

test('концовка зависит от характера и специализации', () => {
  const pick = (character, spec) => endingFor(stateWith({ character: { honest: 0, brash: 0, timid: 0, ...character }, spec })).id;
  assert.equal(pick({}, null), 'weekend');
  assert.equal(pick({ honest: 2 }, 'vision'), 'bees');
  assert.equal(pick({ honest: 2 }, 'language'), 'editor');
  assert.equal(pick({ brash: 2 }, 'games'), 'speedrun');
  assert.equal(pick({ timid: 2 }, 'vision'), 'clouds');
  assert.equal(pick({ brash: 1, timid: 1 }, 'games'), 'weekend');
});

test('AGI открывает концовку, переобучение сохраняет коллекцию', () => {
  const s = stateWith({ epoch: 6, data: 1e18, character: { honest: 0, brash: 3, timid: 0 }, cups: ['vision'] });
  train(s);
  assert.equal(s.ending, 'coffee');
  assert.deepEqual(s.endings, ['coffee']);
  s.runEarned = PRESTIGE_THRESHOLD;
  s.labeling = { streak: 4, best: 9, correct: 20, poison: 2 };
  prestige(s, half);
  assert.deepEqual([s.ending, s.endings, s.cups], [null, ['coffee'], ['vision']]);
  assert.deepEqual(s.labeling, { streak: 0, best: 9, correct: 20, poison: 0 });
  assert.equal(s.character.brash, 0);
});

test('арена: место, награда, пауза и кубок', () => {
  const s = producing({ epoch: 7, spec: 'vision', quality: 1 });
  const result = compete(s, 'vision', false, half);
  assert.equal(result.place, 1);
  assert.ok(result.reward > 0);
  assert.deepEqual(s.cups, ['vision']);
  assert.equal(compete(s, 'vision', false, half), null);
  tick(s, ARENA.cooldown, half);
  assert.ok(compete(s, 'language', false, half));
  assert.equal(standings('vision', 0).at(-1).you, true);
  assert.equal(standings('vision', 0).length, RIVALS.length + 1);
});

test('жульничество: выше балл, но можно попасться; кубка не дают', () => {
  const honest = compete(producing({ epoch: 3 }), 'games', false, () => 0.5).score;
  const lucky = producing({ epoch: 3 });
  assert.equal(compete(lucky, 'games', true, () => 0.5).score, honest + ARENA.cheatBonus);
  assert.equal(lucky.character.brash, 1);
  const caught = producing({ epoch: 7 });
  const result = compete(caught, 'games', true, () => 0.1);
  assert.deepEqual([result.exposed, result.score, result.reward], [true, 0, 0]);
  close(assert, productionPerSecond(caught), productionPerSecond(producing({ epoch: 7 })) * 0.7);
  assert.deepEqual(caught.cups, []);
});

test('модель отвечает на любой вопрос в любой эпохе', () => {
  for (let epoch = 0; epoch < EPOCHS.length; epoch++) {
    for (const text of [...QUICK_QUESTIONS, 'абракадабра', '???', '']) {
      for (const roll of [0, 0.5, 0.999]) {
        const answer = reply(stateWith({ epoch }), text, () => roll);
        assert.ok(answer && !answer.includes('{') && !answer.includes('undefined'), `${epoch} ${text}: ${answer}`);
      }
    }
  }
  assert.match(reply(stateWith(), 'Привет!', half), /^[01]/);
});

test('вопросы распознаются, отравление и стихи слышны', () => {
  assert.deepEqual(QUICK_QUESTIONS.map(intentOf), ['hello', 'how', 'who', 'math', 'cat', 'joke', 'meaning']);
  const poisoned = stateWith({ epoch: 2, labeling: { streak: 0, best: 0, correct: 0, poison: 3 } });
  assert.match(reply(poisoned, 'Это кот?', () => 0), /Батон/);
  assert.match(reply(stateWith({ epoch: 5, verse: 60 }), 'Кто ты?', () => 0), /ответ мой будет прост/);
});

test('сохранение v2 переносится, новые поля сохраняются', () => {
  const raw = JSON.parse(serialize(stateWith({ data: 5, skills: ['kit-1'], weights: 20 }), 1));
  raw.version = 2;
  for (const key of ['labeling', 'nextCardIn', 'nextIncidentIn', 'lastIncident', 'character', 'verse', 'arenaWait', 'cups', 'ending', 'endings']) delete raw.state[key];
  for (const key of ['incidents', 'contests', 'chats']) delete raw.state.stats[key];
  const old = deserialize(JSON.stringify(raw));
  assert.equal(old.ok, true, old.reason);
  assert.deepEqual([old.state.data, old.state.skills, old.state.endings, old.state.stats.chats], [5, ['kit-1'], [], 0]);

  const s = stateWith({
    cups: ['games'], endings: ['bees'], verse: 30, card: card(), incident: { id: 'pizza', remaining: 1 },
    buffs: [{ kind: 'prod', mult: 0, remaining: 10, source: 'event' }],
  });
  const { state } = deserialize(serialize(s, 1));
  assert.deepEqual([state.cups, state.endings, state.verse, state.buffs[0].source], [['games'], ['bees'], 30, 'event']);
  assert.deepEqual([state.card, state.incident], [null, null]);
});

test('офлайн убирает карточки', () => {
  const s = producing({ card: card(), incident: { id: 'pizza', remaining: 5 }, arenaWait: 100 });
  applyOffline(s, 600);
  assert.deepEqual([s.card, s.incident, s.arenaWait], [null, null, 0]);
});
