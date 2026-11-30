// Счётчик, бонусы, панель модели и всплеск.
import { ACHIEVEMENTS, EPOCHS, PRESTIGE_THRESHOLD, QUALITY_BONUS, SKILLS } from '../core/config.js';
import { freeWeights, skillBlock } from '../core/perks.js';
import { ENDINGS } from '../core/story.js';
import { clickValue, nextEpoch, prestigeGain, productionPerSecond, steadyProduction } from '../core/economy.js';
import { formatDuration, formatNumber, formatWeights } from '../core/format.js';
import { $, h, setAttr, setText } from './dom.js';

const BUFF_NAMES = { prod: 'Доход', click: 'Клик' };
const decimal = (value) => formatNumber(value, { decimals: true });

export function createHud(getState) {
  function updateModel(s) {
    setText($('epoch-name'), EPOCHS[s.epoch].name);
    setText($('epoch-note'), s.quality > 0
      ? `Качество обучения ${Math.round(s.quality * 100)} %: доход +${Math.round(s.quality * QUALITY_BONUS * 100)} %. ${EPOCHS[s.epoch].note}`
      : EPOCHS[s.epoch].note);

    const train = $('train');
    const next = nextEpoch(s);
    $('train-auto').hidden = !next || s.data < next.cost;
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
        ? `Вручную за ${formatNumber(next.cost)}: доход ×${gain} и до +${QUALITY_BONUS * 100} % за точность`
        : `${formatNumber(s.data)} из ${formatNumber(next.cost)}${wait}. Даст доход ×${gain}`);
      $('train-fill').style.width = `${Math.min(1, s.data / next.cost) * 100}%`;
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
    setText($('per-second'), decimal(productionPerSecond(s)));
    setText($('per-click'), decimal(clickValue(s)));
    setText($('weights'), formatNumber(s.weights));
    setText($('money'), `${formatNumber(s.money)} ₽`);
    const learnable = SKILLS.filter((x) => !skillBlock(s, x.id)).length;
    $('skill-badge').hidden = !learnable;
    setText($('skill-badge'), String(learnable));
    setAttr($('open-skills'), 'title', `Свободных весов: ${formatNumber(freeWeights(s))}`);
    setText($('achievement-count'), `${s.achievements.length}/${ACHIEVEMENTS.length}`);
    setText($('ending-count'), `${s.endings.length}/${ENDINGS.length}`);
    setText($('tap-gain'), `+${decimal(clickValue(s))}`);

    const buffs = $('buffs');
    while (buffs.childElementCount > s.buffs.length) buffs.lastElementChild.remove();
    s.buffs.forEach((b, i) => {
      const node = buffs.children[i] ?? buffs.appendChild(h('li', {}));
      const name = b.mult === 0 ? 'Модель отдыхает' : `${BUFF_NAMES[b.kind]} ×${String(Math.round(b.mult * 100) / 100).replace('.', ',')}`;
      setText(node, `${name}, ещё ${Math.ceil(b.remaining)} с`);
      node.classList.toggle('bad', b.mult < 1);
    });

    const burst = $('burst');
    if (s.burst) {
      if (burst.hidden) {
        const box = burst.parentElement.getBoundingClientRect();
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
