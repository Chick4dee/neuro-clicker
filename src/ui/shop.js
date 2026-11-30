import { EPOCHS, GENERATORS, GENERATOR_BY_ID } from '../core/config.js';
import { availableUpgrades, generatorRate, isUnlocked, steadyProduction } from '../core/economy.js';
import {
  buyAllPreview, incomeShares, levelInfo, purchasePreview, purchasedUpgrades, upcomingUpgrades,
  upgradePreview,
} from '../core/insights.js';
import { formatDuration, formatNumber, plural } from '../core/format.js';
import { $, h, setAttr, setText } from './dom.js';
import { tile, upgradeTile } from './icons.js';
import { synergyStatus } from '../core/synergy.js';

const decimal = (value) => formatNumber(value, { decimals: true });
const mult = (value) => `×${String(value).replace('.', ',')}`;

function describe(effect) {
  switch (effect.type) {
    case 'generator': return `${GENERATOR_BY_ID.get(effect.target).name} приносит ${mult(effect.mult)}`;
    case 'click': return `Сила клика ${mult(effect.mult)}`;
    case 'clickShare': return `Клик забирает ещё ${Math.round(effect.share * 100)} % дохода в секунду`;
    default: return `Все источники приносят ${mult(effect.mult)}`;
  }
}

function percentText(percent) {
  if (percent === null) return '';
  if (percent >= 1000) return ` (${mult(Math.round(percent / 100 + 1))})`;
  const rounded = percent >= 10 ? Math.round(percent) : Math.round(percent * 10) / 10;
  return rounded > 0 ? ` (+${String(rounded).replace('.', ',')} %)` : '';
}

/** Главный эффект покупки: доход в секунду, а если он не меняется — клик. */
export function gainText({ rateGain, clickGain, percent }) {
  if (rateGain > 0) return `Доход +${decimal(rateGain)}/с${percentText(percent)}`;
  if (clickGain > 0) return `Клик +${decimal(clickGain)}`;
  return 'Усилит будущие источники';
}

function waitText(s, cost) {
  const rate = steadyProduction(s);
  const missing = `Не хватает ${formatNumber(Math.ceil(cost - s.data))}`;
  return rate > 0 ? `${missing}, это ${formatDuration((cost - s.data) / rate)}` : missing;
}

const bar = () => {
  const fill = h('i', {});
  return { node: h('span', { class: 'bar' }, fill), set: (v) => { fill.style.width = `${Math.min(1, v) * 100}%`; } };
};

function buyButton(onclick) {
  const action = h('span', { class: 'action' });
  const price = h('strong', {});
  const wait = h('small', {});
  const node = h('button', { type: 'button', class: 'buy', onclick },
    action, h('span', { class: 'cost' }, 'за ', price, ' данных'));
  return { node, action, price, wait };
}

function generatorRow(g, onBuy) {
  const art = tile(g.id);
  const locked = tile('locked');
  const count = h('em', { class: 'count' });
  const name = h('h3', {});
  const level = h('span', { class: 'level' });
  const pips = [0, 1, 2].map(() => h('i', {}));
  const income = h('p', { class: 'income' });
  const progress = bar();
  const next = h('p', { class: 'next' });
  const link = h('p', { class: 'next' });
  const gain = h('p', { class: 'gain' });
  const unlock = h('p', { class: 'unlock' });
  const buy = buyButton(() => onBuy(g.id));
  const item = h('li', { class: 'card source', title: g.note },
    h('div', { class: 'preview' }, art, locked, count),
    h('div', { class: 'info' },
      h('div', { class: 'title' }, name, h('span', { class: 'levels' }, level, h('span', { class: 'pips' }, ...pips))),
      income, progress.node, next, link),
    h('div', { class: 'deal' }, h('div', {}, gain, unlock, buy.wait), buy.node));
  return { g, item, art, locked, count, name, level, pips, income, progress, next, link, gain, unlock, buy };
}

export function createShop({ getState, onBuyGenerator, onBuyUpgrade, onBuyAll }) {
  let amount = 1;

  const rows = GENERATORS.map((g) => generatorRow(g, (id) => onBuyGenerator(id, amount)));
  $('generators').append(...rows.map((r) => r.item));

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
      const other = tabs[1 - i];
      select(other);
      other.focus();
    });
  });
  select(tabs[0]);

  function updateGenerators(s) {
    const shares = new Map(incomeShares(s).map((x) => [x.id, x]));
    let lockedShown = false;
    for (const row of rows) {
      const { g, buy } = row;
      const open = isUnlocked(s, g.id);
      row.item.hidden = !open && lockedShown;
      row.item.classList.toggle('locked', !open);
      row.art.hidden = !open;
      row.locked.hidden = open;
      row.count.hidden = !open;
      row.level.parentElement.hidden = !open;
      row.progress.node.hidden = !open;
      buy.node.parentElement.hidden = !open;
      setText(row.name, open ? g.name : 'Новый источник');
      if (!open) {
        lockedShown = true;
        setText(row.income, `Откроется с моделью «${EPOCHS[g.epoch].name}»`);
        setText(row.next, '');
        setText(row.link, '');
        continue;
      }
      const owned = s.generators[g.id];
      const info = levelInfo(s, g.id);
      const preview = purchasePreview(s, g.id, amount);
      const share = shares.get(g.id);
      setText(row.count, formatNumber(owned));
      setAttr(row.count, 'title', `Куплено: ${owned}`);
      setText(row.level, `Уровень ${info.level} из ${info.max}`);
      row.pips.forEach((pip, i) => {
        pip.className = i < info.level ? 'on' : i < info.level + info.waiting ? 'ready' : '';
      });
      setText(row.income, share
        ? `Даёт ${decimal(share.rate)}/с, это ${Math.round(share.share * 100)} % дохода`
        : `Одна штука даёт ${decimal(generatorRate(s, g.id))}/с`);
      row.progress.set(info.progress);
      setText(row.next, info.waiting
        ? 'Уровень ждёт в «Улучшениях»'
        : info.nextCount
          ? `${owned} из ${info.nextCount} до уровня ${info.level + 1} (доход ×2)`
          : 'Все уровни открыты');
      row.next.classList.toggle('hot', info.waiting > 0);
      const status = synergyStatus(s, g.id);
      row.link.hidden = !status || !owned;
      if (status && owned) {
        const { synergy, missing } = status;
        const power = `×${String(synergy.mult).replace('.', ',')}`;
        setText(row.link, missing.length
          ? `Связка «${synergy.name}» ${power}: ещё ${missing.map((m) => `${m.count} (${GENERATOR_BY_ID.get(m.source).name.toLowerCase()})`).join(' и ')}`
          : `Связка «${synergy.name}» работает: ${power}`);
        row.link.classList.toggle('hot', !missing.length);
      }
      setText(row.gain, gainText(preview));
      const levels = preview.unlocks.map((u) => u.id.split('-').pop()).join(' и ');
      setText(row.unlock, levels ? `Откроет улучшение уровня ${levels}` : '');
      setText(buy.action, `Купить ${preview.count} ${plural(preview.count, ['штуку', 'штуки', 'штук'])}`);
      setText(buy.price, formatNumber(preview.cost));
      setText(buy.wait, preview.affordable ? '' : waitText(s, preview.cost));
      setAttr(buy.node, 'aria-disabled', !preview.affordable);
      setAttr(buy.node, 'aria-label',
        `Купить ${preview.count}: ${g.name}, цена ${formatNumber(preview.cost)}, ${gainText(preview)}`);
    }
  }

  // Улучшения: доступные, скоро открывающиеся и купленные.
  const buyAll = {
    title: h('strong', {}),
    sub: h('span', {}),
  };
  const buyAllButton = h('button', { type: 'button', class: 'buy-all', onclick: onBuyAll }, buyAll.title, buyAll.sub);
  const availableList = h('ul', { class: 'cards' });
  const empty = h('p', { class: 'empty' }, 'Сейчас покупать нечего. Ниже видно, что нужно для следующих улучшений.');
  const upcomingList = h('ul', { class: 'cards' });
  const doneSummary = h('summary', {});
  const doneList = h('ul', { class: 'done-grid' });
  const done = h('details', {}, doneSummary, doneList);
  const upcomingTitle = h('h2', {}, 'Скоро откроются');
  $('upgrades').append(buyAllButton, h('h2', {}, 'Можно улучшить'), empty, availableList,
    upcomingTitle, upcomingList, done);

  let key = '';
  let available = [];
  let upcoming = [];

  function rebuild(s, list, soon) {
    // Фокус остаётся на том же месте списка после покупки.
    const focused = available.findIndex((r) => r.buy.node === document.activeElement);
    available = list.map((u) => {
      const gain = h('p', { class: 'gain' });
      const progress = bar();
      const buy = buyButton(() => onBuyUpgrade(u.id));
      const item = h('li', { class: 'card upgrade' },
        h('div', { class: 'preview' }, upgradeTile(u)),
        h('div', { class: 'info' }, h('h3', {}, u.name), h('p', { class: 'income' }, describe(u.effect)), progress.node),
        h('div', { class: 'deal' }, h('div', {}, gain, buy.wait), buy.node));
      return { u, item, gain, progress, buy };
    });
    availableList.replaceChildren(...available.map((r) => r.item));

    upcoming = soon.map(({ upgrade }) => {
      const need = h('p', { class: 'next' });
      const progress = bar();
      const item = h('li', { class: 'card upgrade locked' },
        h('div', { class: 'preview' }, upgradeTile(upgrade)),
        h('div', { class: 'info' }, h('h3', {}, upgrade.name),
          h('p', { class: 'income' }, `${describe(upgrade.effect)}. Цена ${formatNumber(upgrade.cost)}`),
          progress.node, need));
      return { upgrade, item, need, progress };
    });
    upcomingList.replaceChildren(...upcoming.map((r) => r.item));
    upcomingTitle.hidden = !upcoming.length;

    const bought = purchasedUpgrades(s);
    doneList.replaceChildren(...bought.map((u) => {
      const label = `${u.name}: ${describe(u.effect)}`;
      return h('li', { title: label }, upgradeTile(u), h('span', { class: 'sr' }, label));
    }));
    setText(doneSummary, `Куплено улучшений: ${bought.length}`);
    done.hidden = !bought.length;

    if (focused >= 0) (available[Math.min(focused, available.length - 1)]?.buy.node ?? tabs[1]).focus();
  }

  function updateUpgrades(s) {
    const list = availableUpgrades(s);
    const soon = upcomingUpgrades(s);
    const nextKey = [list, soon.map((x) => x.upgrade), s.upgrades.map((id) => ({ id }))]
      .map((group) => group.map((u) => u.id).join()).join('|');
    if (nextKey !== key) {
      key = nextKey;
      rebuild(s, list, soon);
    }

    const all = buyAllPreview(s);
    buyAllButton.hidden = all.count < 2;
    setText(buyAll.title, `Купить все ${all.count} ${plural(all.count, ['улучшение', 'улучшения', 'улучшений'])}`);
    setText(buyAll.sub, `за ${formatNumber(all.cost)} данных. ${gainText(all)}`);
    empty.hidden = list.length > 0;

    for (const row of available) {
      const can = s.data >= row.u.cost;
      setText(row.gain, gainText(upgradePreview(s, row.u.id)));
      row.progress.set(s.data / row.u.cost);
      row.progress.node.hidden = can;
      setText(row.buy.action, 'Улучшить');
      setText(row.buy.price, formatNumber(row.u.cost));
      setText(row.buy.wait, can ? '' : waitText(s, row.u.cost));
      setAttr(row.buy.node, 'aria-disabled', !can);
      setAttr(row.buy.node, 'aria-label', `Улучшить: ${row.u.name}, цена ${formatNumber(row.u.cost)}`);
    }
    for (const row of upcoming) {
      const found = soon.find((x) => x.upgrade === row.upgrade);
      if (!found) continue;
      const { need } = found;
      row.progress.set(found.progress);
      setText(row.need, need.kind === 'generator'
        ? `Нужно: ${GENERATOR_BY_ID.get(need.target).name}, ${need.have} из ${need.need}`
        : need.kind === 'clicks'
          ? `Нужно кликов: ${need.have} из ${need.need}`
          : `Нужна модель «${EPOCHS[need.need].name}»`);
    }

    const affordable = list.filter((u) => u.cost <= s.data).length;
    $('upgrade-badge').hidden = affordable === 0;
    setText($('upgrade-badge'), String(affordable));
  }

  function update() {
    const s = getState();
    updateGenerators(s);
    updateUpgrades(s);
  }

  return { update, showUpgrades: () => { select(tabs[1]); tabs[1].focus(); } };
}
