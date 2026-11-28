// Счётчик, бонусы, панель модели и всплеск.
import { ACHIEVEMENTS, EPOCHS, PRESTIGE_THRESHOLD } from '../core/config.js';
import {
  clickValue, nextEpoch, prestigeGain, productionPerSecond, steadyProduction,
} from '../core/economy.js';
import { formatDuration, formatNumber, formatWeights } from '../core/format.js';
import { $, h, setAttr, setText } from './dom.js';

const BUFF_NAMES = { prod: 'Доход', click: 'Клик' };

export function createHud(getState) {
  const ladder = $('ladder');
  ladder.append(...EPOCHS.map((e) => h('li', { title: e.name }, '')));

  function updateModel(s) {
    [...ladder.children].forEach((node, i) => {
      node.classList.toggle('done', i < s.epoch);
      node.classList.toggle('current', i === s.epoch);
      setAttr(node, 'aria-label', `${EPOCHS[i].name}${i < s.epoch ? ', пройдена' : i === s.epoch ? ', текущая' : ''}`);
    });
    setText($('epoch-name'), EPOCHS[s.epoch].name);
    setText($('epoch-note'), EPOCHS[s.epoch].note);

    const train = $('train');
    const next = nextEpoch(s);
    if (!next) {
      train.hidden = true;
    } else {
      train.hidden = false;
      const ready = s.data >= next.cost;
      train.classList.toggle('ready', ready);
      setAttr(train, 'aria-disabled', !ready);
      setText($('train-label'), `Обучить: ${next.name}`);
      const rate = steadyProduction(s);
      const wait = !ready && rate > 0 ? `, через ${formatDuration((next.cost - s.data) / rate)}` : '';
      const gain = String(Math.round((next.mult / EPOCHS[s.epoch].mult) * 10) / 10).replace('.', ',');
      setText($('train-sub'), ready
        ? `${formatNumber(next.cost)} данных, весь доход ×${gain}`
        : `${formatNumber(s.data)} из ${formatNumber(next.cost)}${wait}`);
      $('train-fill').style.transform = `scaleX(${Math.min(1, s.data / next.cost)})`;
    }

    const prestige = $('prestige');
    const gain = prestigeGain(s);
    prestige.hidden = gain === 0 && s.runEarned < PRESTIGE_THRESHOLD / 20 && s.stats.prestiges === 0;
    setAttr(prestige, 'aria-disabled', gain === 0);
    setText(prestige, gain
      ? `Переобучить с нуля: +${formatWeights(gain)}`
      : `До переобучения: ещё ${formatNumber(PRESTIGE_THRESHOLD - s.runEarned)} данных`);
  }

  return function update() {
    const s = getState();
    setText($('data'), formatNumber(s.data));
    const weights = s.weights ? ` (весов: ${formatNumber(s.weights)})` : '';
    setText($('per-second'), `${formatNumber(productionPerSecond(s), { decimals: true })} в секунду${weights}`);
    setText($('per-click'), `${formatNumber(clickValue(s), { decimals: true })} за клик`);
    setText($('achievement-count'), `${s.achievements.length}/${ACHIEVEMENTS.length}`);
    $('hint').hidden = s.stats.clicks >= 10;

    const buffs = $('buffs');
    while (buffs.childElementCount > s.buffs.length) buffs.lastElementChild.remove();
    s.buffs.forEach((b, i) => {
      const node = buffs.children[i] ?? buffs.appendChild(h('li', {}));
      setText(node, `${BUFF_NAMES[b.kind]} ×${b.mult}, ещё ${Math.ceil(b.remaining)} с`);
    });

    const burst = $('burst');
    if (s.burst) {
      if (burst.hidden) {
        const box = $('arena').getBoundingClientRect();
        burst.style.left = `${18 + s.burst.x * Math.max(0, box.width - 128)}px`;
        burst.style.top = `${18 + s.burst.y * Math.max(0, box.height - 128)}px`;
        burst.hidden = false;
      }
      setText($('burst-time'), `${Math.ceil(s.burst.remaining)} с`);
    } else if (!burst.hidden) {
      const hadFocus = document.activeElement === burst;
      burst.hidden = true;
      if (hadFocus) $('train-click').focus();
    }

    updateModel(s);
  };
}
