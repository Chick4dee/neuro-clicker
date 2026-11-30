// Всплывающая карточка в окне прибора: разметка или выходка модели.
import { INCIDENT_BY_ID, INCIDENTS_RULES } from '../core/incidents.js';
import { LABELING, LABELS } from '../core/labeling.js';
import { TRAITS } from '../core/story.js';
import { INVESTORS } from '../core/investors.js';
import { formatDuration, formatNumber } from '../core/format.js';
import { $, h, setText } from './dom.js';
import { picture } from './pictures.js';

const number = (value) => String(Math.round(value * 100) / 100).replace('.', ',');
const percent = (value) => `${Math.round(value * 100)} %`;

/** Перекрывающиеся множители превращаются в понятную последовательность. */
export function describeBuffs(buffs) {
  const edges = [...new Set(buffs.map(([, seconds]) => seconds))].sort((a, b) => a - b);
  let from = 0;
  return edges.map((to) => {
    const mult = buffs.filter(([, seconds]) => seconds > from).reduce((acc, [m]) => acc * m, 1);
    const span = formatDuration(to - from);
    from = to;
    return mult === 0 ? `${span} без дохода` : `доход ×${number(mult)} на ${span}`;
  }).join(', затем ');
}

export function describeEffect(effect) {
  const parts = [];
  if (effect.pay) parts.push(`потеряете ${percent(effect.pay)} данных`);
  if (effect.gain) parts.push(`сразу доход за ${formatDuration(effect.gain)}`);
  if (effect.buffs) parts.push(describeBuffs(effect.buffs));
  if (effect.verse) parts.push(`${formatDuration(effect.verse).replace(' 0 с', '')} стихов в чате`);
  if (effect.risk) parts.push(`риск ${percent(effect.risk.chance)}: ${describeEffect(effect.risk.effect)}`);
  return parts.join('; ');
}

const TRAIT_NAMES = Object.fromEntries(TRAITS.map((t) => [t.id, t.name.toLowerCase()]));

export function createPopup({ getState, onAnswer, onChoose, onOffer }) {
  const box = $('popup');
  let shown = '';
  let fill = null;
  let clock = null;

  function timer() {
    fill = h('i', {});
    clock = h('span', { class: 'clock' });
    return h('div', { class: 'popup-timer' }, h('span', { class: 'bar' }, fill), clock);
  }

  function cardView(card) {
    const [a, b] = card.options;
    return [
      h('div', { class: 'card-task' },
        picture(card.answer),
        h('div', {},
          h('h3', {}, `Это ${LABELS[a]} или ${LABELS[b]}?`),
          h('div', { class: 'answers' }, ...card.options.map((option) =>
            h('button', { type: 'button', onclick: () => onAnswer(option) }, LABELS[option]))))),
      timer(),
    ];
  }

  function incidentView(incident) {
    const data = INCIDENT_BY_ID.get(incident.id);
    return [
      h('h3', {}, data.title),
      h('p', {}, data.text),
      h('div', { class: 'choices' }, ...data.choices.map((c, i) =>
        h('button', { type: 'button', onclick: () => onChoose(i) },
          h('strong', {}, c.label),
          h('span', {}, describeEffect(c.effect)),
          h('small', {}, `Растёт ${TRAIT_NAMES[c.trait]}`)))),
      timer(),
    ];
  }

  function offerView(offer) {
    const money = `${formatNumber(offer.money)} ₽`;
    const { challenge, stake } = INVESTORS;
    const effect = ({ mult, remaining }) => describeBuffs([[mult, remaining]]);
    const text = offer.kind === 'stake'
      ? `Даёт ${money} прямо сейчас. Взамен: ${effect(stake.share)}.`
      : `Добудьте ${formatNumber(offer.goal)} данных за ${formatDuration(offer.seconds)}. Получится: ${money} и ${effect(challenge.reward)}. Не получится: ${effect(challenge.penalty)}.`;
    return [
      h('h3', {}, `${offer.investor} предлагает ${offer.kind === 'stake' ? 'деньги за долю' : 'задачу на время'}`),
      h('p', {}, text),
      h('div', { class: 'answers' },
        h('button', { type: 'button', onclick: () => onOffer(true) }, 'Согласиться'),
        h('button', { type: 'button', onclick: () => onOffer(false) }, 'Отказаться')),
      timer(),
    ];
  }

  return function update() {
    const s = getState();
    const { card, incident, offer } = s;
    const key = incident ? `incident-${incident.id}` : offer ? `offer-${offer.kind}-${offer.money}`
      : card ? `card-${card.answer}-${card.options.join()}` : '';
    if (key !== shown) {
      const hadFocus = box.contains(document.activeElement);
      shown = key;
      box.hidden = !key;
      box.replaceChildren(...(incident ? incidentView(incident) : offer ? offerView(offer)
        : card ? cardView(card) : []));
      if (hadFocus && !key) $('train-click').focus();
    }
    const active = incident ?? offer ?? card;
    if (!active) return;
    const total = incident ? INCIDENTS_RULES.lifetime : offer ? INVESTORS.lifetime : LABELING.lifetime;
    fill.style.width = `${Math.max(0, active.remaining / total) * 100}%`;
    setText(clock, `${Math.ceil(active.remaining)} с`);
  };
}
