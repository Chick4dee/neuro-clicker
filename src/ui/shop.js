import { GENERATORS, GENERATOR_BY_ID, EPOCHS } from '../core/config.js';
import {
  availableUpgrades, generatorCost, generatorRate, isUnlocked, maxAffordable, steadyProduction,
} from '../core/economy.js';
import { formatDuration, formatNumber } from '../core/format.js';
import { $, h, setAttr, setText } from './dom.js';

const percent = (share) => `${Math.round(share * 100)} %`;

function describe(effect) {
  const mult = `×${String(effect.mult).replace('.', ',')}`;
  switch (effect.type) {
    case 'generator': return `${GENERATOR_BY_ID.get(effect.target).name}: доход ${mult}`;
    case 'click': return `Клик ${mult}`;
    case 'clickShare': return `Клик получает ещё ${percent(effect.share)} дохода в секунду`;
    default: return `Весь доход источников ${mult}`;
  }
}

function waitText(s, cost) {
  if (s.data >= cost) return '';
  const rate = steadyProduction(s);
  return rate > 0 ? `через ${formatDuration((cost - s.data) / rate)}` : 'накликайте';
}

export function createShop({ getState, onBuyGenerator, onBuyUpgrade }) {
  let amount = 1;
  const generators = $('generators');
  const upgrades = $('upgrades');

  const rows = GENERATORS.map((g) => {
    const parts = {
      count: h('span', { class: 'count' }),
      name: h('span', { class: 'name' }),
      desc: h('span', { class: 'desc' }),
      meta: h('span', { class: 'meta' }),
      price: h('span', {}),
      wait: h('small', {}),
    };
    const button = h('button', { type: 'button', class: 'item', onclick: () => onBuyGenerator(g.id, amount) },
      parts.count,
      h('span', {}, parts.name, parts.desc, parts.meta),
      h('span', { class: 'price' }, parts.price, parts.wait));
    const item = h('li', {}, button);
    generators.append(item);
    return { g, item, button, ...parts };
  });

  for (const button of $('amounts').children) {
    button.addEventListener('click', () => {
      amount = button.dataset.amount === 'max' ? 'max' : Number(button.dataset.amount);
      for (const other of $('amounts').children) other.setAttribute('aria-pressed', other === button);
      update();
    });
  }

  const tabs = [$('tab-generators'), $('tab-upgrades')];
  function select(tab) {
    for (const other of tabs) {
      other.setAttribute('aria-selected', other === tab);
      other.tabIndex = other === tab ? 0 : -1;
      $(other.getAttribute('aria-controls')).hidden = other !== tab;
    }
    $('amounts').hidden = tab !== tabs[0];
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const next = tabs[1 - i];
      select(next);
      next.focus();
    });
  });
  select(tabs[0]);

  let upgradeKey = null;
  let upgradeRows = [];

  function rebuildUpgrades(list) {
    // Фокус остаётся на том же месте списка после покупки.
    const focused = upgradeRows.findIndex((r) => r.button === document.activeElement);
    upgradeRows = list.map((u) => {
      const price = h('span', {}, formatNumber(u.cost));
      const wait = h('small', {});
      const button = h('button', { type: 'button', class: 'item upgrade', onclick: () => onBuyUpgrade(u.id) },
        h('span', {}, h('span', { class: 'name' }, u.name), h('span', { class: 'desc' }, describe(u.effect))),
        h('span', { class: 'price' }, price, wait));
      return { u, button, wait };
    });
    upgrades.replaceChildren(...(upgradeRows.length
      ? upgradeRows.map((r) => h('li', {}, r.button))
      : [h('li', { class: 'empty' }, 'Пока нечего улучшать. Купите 10 одинаковых источников или обучите следующую модель.')]));
    if (focused >= 0) (upgradeRows[Math.min(focused, upgradeRows.length - 1)]?.button ?? tabs[1]).focus();
  }

  function update() {
    const s = getState();
    let lockedShown = false;
    for (const row of rows) {
      const { g } = row;
      const open = isUnlocked(s, g.id);
      row.item.hidden = !open && lockedShown;
      row.button.classList.toggle('locked', !open);
      setText(row.name, open ? g.name : 'Пока закрыто');
      setText(row.desc, open ? g.note : `Обучите модель «${EPOCHS[g.epoch].name}»`);
      if (!open) {
        lockedShown = true;
        setText(row.count, '?');
        setText(row.meta, '');
        setText(row.price, '');
        setText(row.wait, '');
        setAttr(row.button, 'aria-disabled', true);
        continue;
      }
      const owned = s.generators[g.id];
      const count = amount === 'max' ? Math.max(1, maxAffordable(s, g.id)) : amount;
      const cost = generatorCost(s, g.id, count);
      const each = generatorRate(s, g.id);
      setText(row.count, String(owned));
      setText(row.meta, owned
        ? `Каждый даёт ${formatNumber(each, { decimals: true })}/с, все вместе ${formatNumber(each * owned, { decimals: true })}/с`
        : `Даёт ${formatNumber(each, { decimals: true })} в секунду`);
      setText(row.price, count > 1 ? `${count} за ${formatNumber(cost)}` : formatNumber(cost));
      setText(row.wait, waitText(s, cost));
      setAttr(row.button, 'aria-disabled', s.data < cost);
    }

    const list = availableUpgrades(s);
    const key = list.map((u) => u.id).join();
    if (key !== upgradeKey) {
      upgradeKey = key;
      rebuildUpgrades(list);
    }
    let affordable = 0;
    for (const row of upgradeRows) {
      const can = s.data >= row.u.cost;
      if (can) affordable++;
      setAttr(row.button, 'aria-disabled', !can);
      setText(row.wait, waitText(s, row.u.cost));
    }
    $('upgrade-badge').hidden = affordable === 0;
    setText($('upgrade-badge'), String(affordable));
  }

  return { update };
}
