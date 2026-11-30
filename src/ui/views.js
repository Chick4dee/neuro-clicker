// Переключатель окна прибора: сеть, чат с моделью, арена.
import { EPOCHS } from '../core/config.js';
import {
  ARENA, TESTS, arenaReward, expectedScore, standings,
} from '../core/arena.js';
import { QUICK_QUESTIONS } from '../core/chat.js';
import { formatDuration, formatNumber } from '../core/format.js';
import { $, h, setAttr, setText } from './dom.js';

const MAX_MESSAGES = 40;
const VIEWS = ['network-view', 'chat-view', 'arena-view', 'economy-view'];

export function createViews({ getState, onSay, onCompete, onShow }) {
  const tabs = [...$('board-tabs').children];
  const log = $('chat-log');
  let current = 0;
  let generation = 0;

  function select(index) {
    current = index;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', i === index);
      tab.tabIndex = i === index ? 0 : -1;
      $(VIEWS[i]).hidden = i !== index;
    });
    update();
    onShow();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      const next = (i + step + tabs.length) % tabs.length;
      select(next);
      tabs[next].focus();
    });
  });

  // Чат.
  function message(text, who) {
    while (log.childElementCount >= MAX_MESSAGES) log.firstElementChild.remove();
    const node = h('li', { class: who }, h('span', { class: 'sr' }, who === 'you' ? 'Вы: ' : 'Модель: '), text);
    log.append(node);
    log.scrollTop = log.scrollHeight;
  }

  function say(text) {
    const question = text.trim().slice(0, 120);
    if (!question) return;
    message(question, 'you');
    const answer = onSay(question);
    if (!answer) return;
    const mine = generation;
    // Модель «думает» мгновение; после сброса игры старый ответ не нужен.
    setTimeout(() => { if (mine === generation) message(answer, 'model'); }, 350);
  }

  $('chat-quick').append(...QUICK_QUESTIONS.map((q) =>
    h('button', { type: 'button', onclick: () => say(q) }, q)));
  $('chat-form').addEventListener('submit', (event) => {
    event.preventDefault();
    say($('chat-input').value);
    $('chat-input').value = '';
  });

  // Арена.
  let testId = TESTS[0].id;
  let result = null;
  let tableKey = '';

  const testButtons = TESTS.map((t) => {
    const button = h('button', { type: 'button', title: t.note, onclick: () => { testId = t.id; result = null; update(); } }, t.name);
    $('arena-tests').append(button);
    return { id: t.id, button };
  });
  setText($('cheat-text'),
    `Схитрить: +${ARENA.cheatBonus} балла, но с шансом ${Math.round(ARENA.cheatRisk * 100)} % попадётесь: балл 0 и доход ×${String(ARENA.penalty.mult).replace('.', ',')} на ${formatDuration(ARENA.penalty.remaining).replace(' 0 с', '')}`);

  $('arena-go').addEventListener('click', () => {
    const outcome = onCompete(testId, $('cheat').checked);
    if (!outcome) return;
    result = { ...outcome, testId };
    $('cheat').checked = false;
    update();
  });

  function updateArena(s) {
    for (const t of testButtons) {
      setAttr(t.button, 'aria-pressed', t.id === testId);
    }
    const fresh = result && result.testId === testId;
    const score = fresh ? result.score : Math.max(0, Math.min(100, Math.round(expectedScore(s, testId))));
    const key = `${testId}:${score}:${fresh}`;
    if (key !== tableKey) {
      tableKey = key;
      $('arena-table').replaceChildren(...standings(testId, score).map((r) =>
        h('li', { class: r.you ? 'you' : '' },
          h('span', {}, r.you && !fresh ? 'Ваша модель (прогноз)' : r.name),
          h('b', {}, String(r.score)))));
    }
    const cup = s.cups.includes(testId) ? ' Кубок уже ваш.' : '';
    setText($('arena-status'), !fresh
      ? `За первое место: ${formatNumber(arenaReward(s, 1))} данных.${cup || ' Честная победа даёт кубок.'}`
      : result.exposed
        ? 'Вас разоблачили: балл аннулирован, доход временно снижен.'
        : `${result.place}-е место. Награда: ${formatNumber(result.reward)} данных.${cup}`);
    const waiting = s.arenaWait > 0;
    setAttr($('arena-go'), 'aria-disabled', waiting);
    setText($('arena-go'), waiting ? `Следующий выход через ${formatDuration(s.arenaWait)}` : 'Выйти на арену');
  }

  function update() {
    const s = getState();
    if (current === 1) {
      setText($('chat-who'), `Собеседник: ${EPOCHS[s.epoch].name}${s.verse > 0 && s.epoch > 0 ? ', говорит стихами' : ''}`);
    }
    if (current === 2) updateArena(s);
  }

  return {
    update,
    /** Новая игра или переобучение: прежние разговоры и результаты не относятся к модели. */
    reset() {
      generation++;
      result = null;
      tableKey = '';
      log.replaceChildren();
      update();
    },
  };
}
