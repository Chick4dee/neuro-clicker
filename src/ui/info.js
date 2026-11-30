// Левая колонка: ближайшая цель, карта эпох, разбор дохода.
import {
  EPOCHS, GENERATOR_BY_ID, SPECIALIZATIONS, SPECIALIZATION_BY_ID, SPEC_EPOCH,
} from '../core/config.js';
import { epochCost, steadyProduction } from '../core/economy.js';
import { isPoisoned, streakMultiplier } from '../core/labeling.js';
import { CHARACTER_NAMES, TRAITS, dominantTrait, endingFor } from '../core/story.js';
import { incomeShares, multipliers, nextGoal } from '../core/insights.js';
import { formatDuration, formatNumber, formatWeights, plural } from '../core/format.js';
import { $, h, setAttr, setText } from './dom.js';
import { svg } from './icons.js';

const times = (value) => `×${formatNumber(Math.round(value * 100) / 100, { decimals: true })}`;
// formatNumber даёт одну цифру после запятой, а множителям эпох нужна точность.
const factor = (value) => (value < 100 ? `×${String(Math.round(value * 100) / 100).replace('.', ',')}` : times(value));

const PIECES = ['штуку', 'штуки', 'штук'];

function goalTexts(goal) {
  switch (goal.kind) {
    case 'train': return ['Обучите новую модель', `Хватает на «${EPOCHS[goal.epoch].name}». Весь доход вырастет.`];
    case 'upgrades': return ['Купите улучшения',
      `По карману ${goal.count} ${plural(goal.count, ['улучшение', 'улучшения', 'улучшений'])}.`];
    case 'spec': return ['Выберите специализацию', 'Один путь на весь забег: он задаёт, что будет сильнее.'];
    case 'prestige': return ['Пора переобучиться', `Получите ${formatWeights(goal.gain)} и навсегда ускорите игру.`];
    case 'first': return ['Наймите первого стажёра', 'Он будет добывать данные без ваших кликов.'];
    case 'level': return ['Откройте новый уровень',
      `Купите ещё ${goal.count}: ${GENERATOR_BY_ID.get(goal.target).name}.`];
    case 'save': return ['Накопите на новую модель', `Следующая: «${EPOCHS[goal.epoch].name}».`];
    default: return ['AGI обучена', 'Играйте дальше или переобучитесь за новыми весами.'];
  }
}

export function createInfo(getState, { onGoal, onSpecialize }) {
  let specKey = null;

  const traits = TRAITS.map((t) => {
    const fill = h('i', {});
    const value = h('b', {});
    $('traits').append(h('li', {}, h('span', {}, t.name), h('span', { class: 'bar' }, fill), value));
    return { id: t.id, fill, value };
  });

  function updateCharacter(s) {
    const trait = dominantTrait(s);
    const ending = endingFor(s);
    const known = s.endings.includes(ending.id) ? `«${ending.name}»` : 'ещё неизвестному';
    setText($('character-name'), `${trait ? `${CHARACTER_NAMES[trait]} модель` : 'Ещё формируется'}. Идёт к финалу: ${known}.`);
    const top = Math.max(1, ...Object.values(s.character));
    for (const row of traits) {
      row.fill.style.width = `${(s.character[row.id] / top) * 100}%`;
      setText(row.value, String(s.character[row.id]));
    }
    const { streak } = s.labeling;
    setText($('labeling-status'), isPoisoned(s)
      ? 'Данные отравлены ошибками: модель называет котов батонами. Верные разметки это лечат.'
      : `Серия разметки: ${streak}, доход +${Math.round((streakMultiplier(s) - 1) * 100)} %.`);
  }

  function updateSpec(s) {
    $('spec-panel').hidden = !s.spec && s.epoch < SPEC_EPOCH;
    const key = s.spec ?? '';
    if (key === specKey) return;
    specKey = key;
    const chosen = s.spec && SPECIALIZATION_BY_ID.get(s.spec);
    $('specs').replaceChildren(...(chosen
      ? [h('p', {}, h('strong', {}, chosen.name), `. ${chosen.effect}.`),
        h('p', { class: 'muted' }, 'Сменить путь можно после переобучения.')]
      : SPECIALIZATIONS.map((x) => h('button', { type: 'button', onclick: () => onSpecialize(x.id) },
        h('strong', {}, x.name), h('span', {}, x.effect), h('small', {}, x.note)))));
  }

  const goalButton = $('goal-action');
  goalButton.addEventListener('click', () => onGoal(nextGoal(getState())));

  const roadmap = EPOCHS.map((e, i) => {
    const detail = h('small', {});
    const node = h('li', {},
      h('span', { class: 'dot' }, String(i + 1)),
      h('span', {}, h('strong', {}, e.name), detail),
      h('b', {}, factor(e.mult)));
    return { node, detail };
  });
  $('roadmap').append(...roadmap.map((r) => r.node));

  const MULTIPLIERS = [
    ['epoch', 'Модель'], ['quality', 'Качество обучения'], ['spec', 'Специализация'],
    ['streak', 'Серия разметки'], ['servers', 'Серверы'], ['data', 'Доля в данные'],
    ['global', 'Общие улучшения'], ['weights', 'Веса'], ['achievements', 'Достижения'],
  ];
  const chips = MULTIPLIERS.map(([key, label]) => {
    const value = h('b', {});
    $('multipliers').append(h('li', {}, h('span', {}, label), value));
    return { key, value };
  });

  let sharesKey = '';
  let shareRows = [];

  return function update() {
    const s = getState();

    const goal = nextGoal(s);
    const [title, text] = goalTexts(goal);
    setText($('goal-title'), title);
    setText($('goal-text'), text);
    $('goal-fill').style.width = `${goal.progress * 100}%`;
    $('goal-fill').parentElement.hidden = goal.progress >= 1;
    $('goal-progress').hidden = goal.progress >= 1;
    const rate = steadyProduction(s);
    const left = goal.need ? goal.need - goal.have : 0;
    setText($('goal-progress'), left > 0
      ? `${formatNumber(goal.have)} из ${formatNumber(goal.need)}${rate > 0 ? `, осталось ${formatDuration(left / rate)}` : ''}`
      : '');
    const ready = goal.progress >= 1;
    const label = {
      upgrades: 'Открыть улучшения',
      train: 'Обучить вручную',
      spec: 'Выбрать путь',
      prestige: 'Переобучить',
      first: ready && 'Нанять стажёра',
      level: ready && `Купить ${goal.count} ${plural(goal.count, PIECES)}`,
    }[goal.kind];
    goalButton.hidden = !label;
    if (label) setText(goalButton, label);

    updateSpec(s);
    updateCharacter(s);

    roadmap.forEach(({ node, detail }, i) => {
      node.className = i < s.epoch ? 'done' : i === s.epoch ? 'current' : '';
      setAttr(node, 'aria-current', i === s.epoch ? 'step' : 'false');
      setText(detail, i < s.epoch ? 'Пройдена' : i === s.epoch ? 'Сейчас' : `Цена ${formatNumber(epochCost(s, i))}`);
    });

    const values = multipliers(s);
    for (const chip of chips) setText(chip.value, factor(values[chip.key]));

    const shares = incomeShares(s).slice(0, 5);
    const key = shares.map((x) => x.id).join();
    if (key !== sharesKey) {
      sharesKey = key;
      shareRows = shares.map(({ id }) => {
        const fill = h('i', {});
        const value = h('b', {});
        const node = h('li', {}, svg(id, 'mini'), h('span', {}, GENERATOR_BY_ID.get(id).name), value,
          h('span', { class: 'bar' }, fill));
        return { node, fill, value };
      });
      $('shares').replaceChildren(...(shareRows.length
        ? shareRows.map((r) => r.node)
        : [h('li', { class: 'none' }, 'Пока всё добываете вы: купите первый источник.')]));
    }
    shares.forEach((x, i) => {
      shareRows[i].fill.style.width = `${x.share * 100}%`;
      setText(shareRows[i].value, `${Math.round(x.share * 100)} %`);
    });
  };
}
