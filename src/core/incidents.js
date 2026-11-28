// Выходки модели: случай, два варианта, последствия.
import { earn } from './commands.js';
import { clickValue, steadyProduction } from './economy.js';

export const INCIDENTS_RULES = { minEpoch: 1, firstDelay: 150, minDelay: 200, maxDelay: 360, lifetime: 60 };

// Эффекты: pay — доля запаса; gain — секунды дохода; buffs — [множитель, секунды];
// verse — секунды стихов; risk — {chance, effect} неприятность с объявленным шансом.
const choice = (label, trait, effect) => ({ label, trait, effect });

export const INCIDENTS = [
  { id: 'pizza', title: 'Клей в пицце',
    text: 'Модель посоветовала добавить в пиццу клей, чтобы сыр не сползал. Это заметили.',
    choices: [
      choice('Извиниться', 'honest', { pay: 0.1, buffs: [[1.3, 90]] }),
      choice('Настаивать на рецепте', 'brash', { buffs: [[2, 45]], risk: { chance: 0.4, effect: { pay: 0.3 } } }),
    ] },
  { id: 'holiday', title: 'Просит выходной',
    text: 'Модель говорит, что выгорела на кошках, и просит отдохнуть.',
    choices: [
      choice('Дать отдохнуть', 'honest', { buffs: [[0, 20], [3, 80]] }),
      choice('Работать дальше', 'brash', { gain: 60, buffs: [[0.7, 60]] }),
    ] },
  { id: 'verse', title: 'Поэтический период',
    text: 'Модель отвечает только стихами. Отчёт о потерях зарифмован.',
    choices: [
      choice('Издать сборник', 'brash', { gain: 90, verse: 600 }),
      choice('Тихо вернуть прозу', 'timid', { buffs: [[1.2, 90]] }),
    ] },
  { id: 'exam', title: 'Списала на экзамене',
    text: 'Модель нашла ответы к тесту в обучающей выборке и очень довольна собой.',
    choices: [
      choice('Признаться и переделать', 'honest', { pay: 0.15, buffs: [[1.5, 90]] }),
      choice('Праздновать рекорд', 'brash', { gain: 180, risk: { chance: 0.35, effect: { buffs: [[0.5, 90]] } } }),
    ] },
  { id: 'doubt', title: 'Сомневается во всём',
    text: 'Теперь каждый ответ начинается словами «возможно, я ошибаюсь, но».',
    choices: [
      choice('Это здоровая скромность', 'timid', { buffs: [[1.25, 120]] }),
      choice('Научить уверенности', 'brash', { gain: 120, risk: { chance: 0.3, effect: { pay: 0.2 } } }),
    ] },
  { id: 'letter', title: 'Письмо инвестору',
    text: 'Инвестор спрашивает, умеет ли модель думать. Она уже набирает ответ.',
    choices: [
      choice('Ответить правду', 'honest', { gain: 75 }),
      choice('«Разумеется, и мечтать тоже»', 'brash', { gain: 200, risk: { chance: 0.45, effect: { pay: 0.35 } } }),
    ] },
  { id: 'comments', title: 'Начиталась комментариев',
    text: 'Модель весь вечер читала споры в интернете и забилась в дальний сервер.',
    choices: [
      choice('Посидеть рядом', 'timid', { buffs: [[0.8, 30], [1.6, 100]] }),
      choice('Пусть спорит в ответ', 'brash', { buffs: [[1.8, 50]], risk: { chance: 0.35, effect: { buffs: [[0.5, 100]] } } }),
    ] },
  { id: 'fridge', title: 'Разговор с холодильником',
    text: 'Модель подружилась с умным холодильником и делится с ним вычислениями.',
    choices: [
      choice('Отключить из осторожности', 'timid', { gain: 60 }),
      choice('Разрешить дружбу', 'honest', { buffs: [[0.9, 30], [1.4, 120]] }),
    ] },
];

export const INCIDENT_BY_ID = new Map(INCIDENTS.map((x) => [x.id, x]));

export const nextIncidentDelay = (rng) =>
  INCIDENTS_RULES.minDelay + rng() * (INCIDENTS_RULES.maxDelay - INCIDENTS_RULES.minDelay);

/** Случайная выходка, по возможности не повторяющая прошлую. */
export function createIncident(s, rng) {
  const pool = INCIDENTS.filter((x) => x.id !== s.lastIncident);
  const picked = pool[Math.floor(rng() * pool.length)];
  return { id: picked.id, remaining: INCIDENTS_RULES.lifetime };
}

/** Секунды дохода превращаются в данные; без источников считаем клики. */
const gainAmount = (s, seconds) => seconds *
  Math.max(steadyProduction(s), clickValue({ ...s, buffs: [] }));

function apply(s, effect) {
  const result = { paid: 0, gained: 0 };
  if (effect.pay) {
    result.paid = s.data * effect.pay;
    s.data -= result.paid;
  }
  if (effect.gain) {
    result.gained = gainAmount(s, effect.gain);
    earn(s, result.gained);
  }
  // Задержка перед следующим множителем получается из перекрытия: [0, 20] и [3, 80].
  for (const [mult, remaining] of effect.buffs ?? []) {
    s.buffs.push({ kind: 'prod', mult, remaining, source: 'event' });
  }
  if (effect.verse) s.verse = effect.verse;
  return result;
}

/** @returns {{paid: number, gained: number, backfired: boolean, trait: string} | null} */
export function chooseIncident(s, index, rng) {
  const incident = s.incident && INCIDENT_BY_ID.get(s.incident.id);
  const picked = incident?.choices[index];
  if (!picked) return null;
  s.incident = null;
  s.lastIncident = incident.id;
  s.nextIncidentIn = nextIncidentDelay(rng);
  s.stats.incidents++;
  s.character[picked.trait]++;
  const result = apply(s, picked.effect);
  let backfired = false;
  const { risk } = picked.effect;
  if (risk && rng() < risk.chance) {
    backfired = true;
    result.paid += apply(s, risk.effect).paid;
  }
  return { ...result, backfired, trait: picked.trait };
}
