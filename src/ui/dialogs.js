import { ACHIEVEMENTS, EPOCHS, SKILLS, SKILL_BRANCHES, SKILL_BY_ID, WEIGHT_BONUS } from '../core/config.js';
import { freeWeights, skillBlock } from '../core/perks.js';
import { ENDINGS, ENDING_BY_ID } from '../core/story.js';
import { achievementProgress } from '../core/achievements.js';
import { prestigeGain } from '../core/economy.js';
import { formatDuration, formatNumber, formatWeights } from '../core/format.js';
import { $, h } from './dom.js';

const queue = [];
let current = null;

function showNext() {
  const dialog = $('dialog');
  if (dialog.open || !queue.length) return;
  current = queue.shift();
  dialog.replaceChildren(h('h2', { id: 'dialog-title' }, current.title), ...current.body());
  dialog.showModal();
}

function close() {
  $('dialog').close();
}

/** Диалоги показываются по очереди и не перебивают друг друга. */
function open(title, body, { locked = false } = {}) {
  queue.push({ title, body, locked });
  showNext();
}

export function initDialogs() {
  const dialog = $('dialog');
  dialog.addEventListener('close', () => {
    current = null;
    showNext();
  });
  dialog.addEventListener('cancel', (event) => {
    if (current?.locked) event.preventDefault();
  });
  // Chrome закрывает диалог повторным Esc даже после preventDefault.
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && current?.locked) event.preventDefault();
  });
}

const button = (label, onclick, className = '') =>
  h('button', { type: 'button', class: `btn ${className}`, onclick }, label);
const actions = (...buttons) => h('div', { class: 'actions' }, ...buttons);
const row = (label, value) => h('li', {}, h('span', {}, label), h('span', { class: 'value' }, value));

export function showMessage(title, text, label = 'Продолжить') {
  open(title, () => [h('p', {}, text), actions(button(label, close, 'solid'))]);
}

export function showBlocking(title, text, label, onclick) {
  queue.length = 0;
  if ($('dialog').open) close();
  // Событие close приходит позже, поэтому открываем в следующей задаче.
  setTimeout(() => open(title, () => [h('p', {}, text), actions(button(label, onclick, 'solid'))], { locked: true }));
}

export function showOffline({ seconds, gained, money, counted, rate }) {
  const earned = money >= 1 ? ` Клиенты заплатили ${formatNumber(money)} ₽.` : '';
  const capped = seconds > counted ? ` Засчитаны только первые ${formatDuration(counted)}.` : '';
  showMessage('Пока вас не было',
    `Прошло ${formatDuration(seconds)}. Источники собрали ${formatNumber(gained)} данных на ${Math.round(rate * 100)} % скорости.${earned}${capped}`,
    'Забрать');
}

export function showAchievements(s) {
  open('Достижения', () => [
    h('p', {}, `Получено ${s.achievements.length} из ${ACHIEVEMENTS.length}. Каждое даёт +1 % ко всему доходу.`),
    h('ul', { class: 'rows' }, ...ACHIEVEMENTS.map((a) => {
      const done = s.achievements.includes(a.id);
      return h('li', { class: done ? '' : 'pending' },
        h('span', {}, h('strong', {}, a.name), h('small', {}, a.goal)),
        h('span', { class: 'value' }, done ? 'Получено' : `${Math.floor(achievementProgress(s, a) * 100)} %`));
    })),
    actions(button('Закрыть', close, 'solid')),
  ]);
}

export function showStats(s) {
  open('Статистика', () => [
    h('ul', { class: 'rows' },
      row('Модель', EPOCHS[s.epoch].name),
      row('Кликов', formatNumber(s.stats.clicks)),
      row('Данных за этот забег', formatNumber(s.runEarned)),
      row('Данных за всё время', formatNumber(s.totalEarned)),
      row('Время в игре', formatDuration(s.stats.playTime)),
      row('Переобучений', formatNumber(s.stats.prestiges)),
      row('Весов', `${formatNumber(s.weights)} (+${formatNumber(Math.round(s.weights * WEIGHT_BONUS * 100))} % дохода)`),
      row('Поймано всплесков', formatNumber(s.stats.bursts))),
    actions(button('Закрыть', close, 'solid')),
  ]);
}

export function confirmPrestige(s, onConfirm) {
  open('Переобучить с нуля?', () => {
    const gain = prestigeGain(s);
    return [
      h('p', {}, 'Данные, рубли, источники, улучшения, модель и специализация сбросятся. Веса, умения, достижения и статистика останутся.'),
      h('p', {}, `Вы получите ${formatWeights(gain)}. Весь доход вырастет навсегда: каждый вес даёт +5 %. Всего станет ${formatNumber(s.weights + gain)}.`),
      actions(
        button('Отмена', close),
        button('Переобучить', () => { close(); onConfirm(); }, 'solid')),
    ];
  });
}

export function showSkills(getState, onBuy) {
  open('Умения', () => {
    const box = h('div', {});
    const render = (focusId) => {
      const s = getState();
      box.replaceChildren(
        h('p', {}, s.weights
          ? `Свободно ${formatWeights(freeWeights(s))} из ${formatNumber(s.weights)}. Потраченные веса продолжают давать доход.`
          : 'Веса появляются после переобучения с нуля. Потраченные веса продолжают давать доход.'),
        ...SKILL_BRANCHES.map((branch) => h('div', { class: 'section' },
          h('h3', {}, branch.name),
          h('ol', { class: 'branch' }, ...SKILLS.filter((x) => x.branch === branch.id).map((x) => {
            const block = skillBlock(s, x.id);
            const state = {
              owned: 'Изучено',
              requires: `Сначала «${SKILL_BY_ID.get(x.requires)?.name}»`,
              cost: `Нужно ${formatWeights(x.cost)}`,
            }[block] ?? `Изучить за ${formatWeights(x.cost)}`;
            return h('li', { class: block ?? 'ready' },
              h('button', {
                type: 'button', 'data-skill': x.id, 'aria-disabled': block ? 'true' : 'false',
                onclick: () => { if (onBuy(x.id)) render(x.id); },
              }, h('strong', {}, x.name), h('span', {}, x.effect), h('small', {}, state)));
          })))));
      if (focusId) box.querySelector(`[data-skill="${focusId}"]`).focus();
    };
    render();
    return [box, actions(button('Закрыть', close, 'solid'))];
  });
}

export function showEndings(s) {
  open('Финалы', () => [
    h('p', {}, `Открыто ${s.endings.length} из ${ENDINGS.length}. Финал зависит от характера модели и специализации.`),
    h('ul', { class: 'rows' }, ...ENDINGS.map((e) => {
      const found = s.endings.includes(e.id);
      return h('li', { class: found ? '' : 'pending' },
        h('span', {}, h('strong', {}, found ? e.name : 'Неизвестный финал'), h('small', {}, found ? e.text : e.hint)));
    })),
    actions(button('Закрыть', close, 'solid')),
  ]);
}

export function showVictory(s) {
  const ending = ENDING_BY_ID.get(s.ending);
  open(ending ? `AGI обучена. Финал: ${ending.name}` : 'AGI обучена', () => [
    h('p', {}, ending?.text ?? 'Вы прошли путь от одного нейрона до модели, которая разобралась во всём.'),
    h('p', {}, `Открыто финалов: ${s.endings.length} из ${ENDINGS.length}. Переобучитесь, чтобы увидеть другие.`),
    h('ul', { class: 'rows' },
      row('Время в игре', formatDuration(s.stats.playTime)),
      row('Кликов', formatNumber(s.stats.clicks)),
      row('Данных за всё время', formatNumber(s.totalEarned)),
      row('Переобучений', formatNumber(s.stats.prestiges))),
    actions(button('Играть дальше', close, 'solid')),
  ]);
}

export function showSettings({ settings, onChange, onExport, onImport, onReset }) {
  const toggle = (key, label, note) => h('li', {},
    h('label', { for: `setting-${key}` }, label, h('small', {}, note)),
    h('input', {
      type: 'checkbox', id: `setting-${key}`, checked: settings[key],
      onchange: (event) => onChange(key, event.target.checked),
    }));

  open('Настройки', () => {
    const area = h('textarea', { id: 'save-text', 'aria-label': 'Строка сохранения', spellcheck: 'false', placeholder: 'Вставьте сюда строку сохранения, чтобы загрузить её' });
    const status = h('p', { class: 'error', role: 'status' });
    const reset = button('Сбросить всё', () => {
      if (reset.dataset.armed) {
        close();
        onReset();
        return;
      }
      reset.dataset.armed = '1';
      reset.textContent = 'Точно стереть весь прогресс?';
      reset.classList.add('solid');
    }, 'danger');

    return [
      h('ul', { class: 'rows' },
        toggle('sound', 'Звук', 'Щелчки и сигналы'),
        toggle('motion', 'Анимация', 'Импульсы в сети и всплывающие числа')),
      h('div', { class: 'section' },
        h('h3', {}, 'Перенос прогресса'),
        area, status,
        actions(
          button('Показать мою строку', async () => {
            area.value = onExport();
            area.select();
            try {
              await navigator.clipboard.writeText(area.value);
              status.textContent = 'Строка скопирована.';
            } catch {
              status.textContent = 'Скопируйте выделенную строку.';
            }
          }),
          button('Загрузить из строки', () => {
            const result = onImport(area.value);
            if (result.ok) close();
            else status.textContent = `Не загружено: ${result.reason}. Прогресс не изменён.`;
          }))),
      h('div', { class: 'section' },
        h('h3', {}, 'Начать заново'),
        h('p', {}, 'Стирает всё, включая веса и достижения.'),
        reset),
      actions(button('Закрыть', close, 'solid')),
    ];
  });
}
