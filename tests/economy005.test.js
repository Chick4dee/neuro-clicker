import { test } from 'node:test';
import assert from 'node:assert/strict';
import { close, half, stateWith } from './helpers.js';
import {
  BUSINESS, ITEMS, buyItem, cleanData, dirtTarget, itemCost, moneyPerSecond, setShare, updateDirt,
} from '../src/core/business.js';
import { MARKET, NEWS, saleValue, sellData, updateMarket } from '../src/core/market.js';
import { SYNERGIES, activeSynergies, synergyStatus } from '../src/core/synergy.js';
import {
  INVESTORS, acceptOffer, createOffer, dealProgress, declineOffer, updateDeal,
} from '../src/core/investors.js';
import { generatorCost, rawProduction, steadyProduction } from '../src/core/economy.js';
import { purchasePreview } from '../src/core/insights.js';
import { buyGenerator, earn, prestige } from '../src/core/commands.js';
import { applyOffline, tick } from '../src/core/tick.js';
import { deserialize, serialize } from '../src/core/save.js';
import { PRESTIGE_THRESHOLD } from '../src/core/config.js';

const lab = (patch) => {
  const s = stateWith({ epoch: 3, ...patch });
  s.generators.gpu = 10;
  return s;
};

test('объём экономики соответствует требованиям', () => {
  assert.ok(SYNERGIES.length >= 4);
  assert.ok(ITEMS.length >= 3);
});

test('по умолчанию всё идёт в данные, доля клиентов превращает мощность в рубли', () => {
  const s = lab();
  const full = steadyProduction(s);
  assert.equal(moneyPerSecond(s), 0);
  setShare(s, 0.4);
  close(assert, steadyProduction(s), full * 0.6);
  close(assert, rawProduction(s), full);
  assert.ok(moneyPerSecond(s) > 0);
  const rate = moneyPerSecond(s);
  tick(s, 10, half);
  assert.ok(s.money > rate * 9);
});

test('доля ограничена и округляется', () => {
  const s = lab();
  setShare(s, 5);
  assert.equal(s.share, BUSINESS.maxShare);
  setShare(s, -1);
  assert.equal(s.share, 0);
  setShare(s, 0.33);
  assert.equal(s.share, 0.35);
  assert.equal(setShare(s, NaN), false);
});

test('товары дорожают, ограничены уровнем и действуют', () => {
  const s = lab({ money: 1e12 });
  const before = steadyProduction(s);
  const cost = itemCost(s, 'servers');
  assert.equal(buyItem(s, 'servers'), true);
  assert.equal(itemCost(s, 'servers'), cost * 4);
  close(assert, steadyProduction(s), before * 1.1);
  for (let i = 0; i < 10; i++) buyItem(s, 'cleaner');
  assert.equal(s.items.cleaner, 4);
  assert.equal(itemCost(s, 'cleaner'), null);
  assert.equal(buyItem(stateWith(), 'ads'), false);
});

test('дешёвые источники пачкают данные, чистка и автоочистка помогают', () => {
  const clean = lab();
  assert.equal(dirtTarget(clean), 0);
  const dirty = stateWith({ money: 1e9 });
  dirty.generators.intern = 20;
  assert.equal(dirtTarget(dirty), BUSINESS.cheapDirt);
  const before = steadyProduction(dirty);
  for (let i = 0; i < 100; i++) updateDirt(dirty, 60);
  close(assert, steadyProduction(dirty), before * (1 - BUSINESS.dirtPenalty * BUSINESS.cheapDirt));
  assert.equal(cleanData(dirty), true);
  assert.equal(dirty.dirt, 0);
  assert.equal(cleanData(dirty), false);
  dirty.items.cleaner = 4;
  assert.equal(dirtTarget(dirty), 0);
});

test('биржа остаётся в границах и помнит историю', () => {
  const s = stateWith();
  let n = 0;
  for (let i = 0; i < 2000; i++) updateMarket(s, 5, () => ((n = (n * 9301 + 49297) % 233280) / 233280));
  for (const [key, [low, high]] of Object.entries(MARKET.bounds)) {
    assert.ok(s.market[key] >= low && s.market[key] <= high, key);
  }
  assert.equal(s.market.history.length, MARKET.history);
  updateMarket(s, 1e7, half);
  assert.equal(s.market.history.length, MARKET.history);
});

test('новости сдвигают цены', () => {
  const s = stateWith();
  s.market.newsIn = 1;
  const published = updateMarket(s, 1, () => 0);
  assert.equal(published, NEWS[0]);
  assert.ok(s.market.data > 1.5);
});

test('цена железа меняет стоимость источников, а предпросмотр остаётся точным', () => {
  const s = lab({ data: 1e7 });
  const normal = generatorCost(s, 'gpu');
  s.market.hardware = 1.2;
  assert.ok(generatorCost(s, 'gpu') > normal * 1.19);
  const preview = purchasePreview(s, 'gpu', 'max');
  const data = s.data;
  assert.equal(buyGenerator(s, 'gpu', 'max'), preview.count);
  close(assert, data - s.data, preview.cost);
});

test('продажа по частям не выгоднее продажи сразу', () => {
  const once = lab({ data: 1e6 });
  const twice = lab({ data: 1e6 });
  const total = sellData(once, 1);
  close(assert, sellData(twice, 0.5) + sellData(twice, 1), total);
  assert.equal(once.data, 0);
  assert.equal(once.stats.sales, 1);
  assert.equal(sellData(once, 1), 0);
  assert.equal(sellData(once, 2), 0);
  close(assert, saleValue(lab({ data: 100 }), 0.5) * 2, saleValue(lab({ data: 100 }), 1));
});

test('связка включается при обоих источниках и подсказывает, чего не хватает', () => {
  const s = stateWith();
  s.generators.intern = 25;
  s.generators.crowd = 20;
  assert.deepEqual(activeSynergies(s), []);
  assert.deepEqual(synergyStatus(s, 'intern').missing, [{ source: 'crowd', count: 5 }]);
  const before = rawProduction(s);
  s.generators.crowd = 25;
  assert.equal(activeSynergies(s)[0].id, 'markup');
  assert.ok(rawProduction(s) > before * 1.5);
});

test('инвестор: деньги за долю дохода', () => {
  const s = lab({ offer: createOffer(lab(), () => 0.9) });
  assert.equal(s.offer.kind, 'stake');
  const money = s.offer.money;
  const before = steadyProduction(s);
  assert.equal(acceptOffer(s, half), true);
  assert.equal(s.money, money);
  assert.equal(s.buffs[0].mult, 0.8);
  close(assert, steadyProduction(s), before);
  assert.equal(acceptOffer(s, half), false);
});

test('инвестор: задача на время выигрывается и проигрывается', () => {
  for (const win of [true, false]) {
    const s = lab({ offer: createOffer(lab(), () => 0.1) });
    assert.equal(s.offer.kind, 'challenge');
    acceptOffer(s, half);
    assert.equal(updateDeal(s, 1), null);
    if (win) earn(s, s.deal.goal);
    assert.equal(dealProgress(s), win ? 1 : 0);
    assert.equal(updateDeal(s, win ? 1 : INVESTORS.challenge.seconds), win ? 'won' : 'lost');
    assert.equal(s.deal, null);
    assert.equal(s.buffs[0].mult, win ? 1.5 : 0.8);
    assert.equal(s.money > 0, win);
  }
});

test('предложения приходят с третьей модели и не мешают другим карточкам', () => {
  const young = lab({ epoch: 1, nextOfferIn: 1, nextCardIn: 999, nextIncidentIn: 999 });
  young.generators.intern = 1;
  tick(young, 5, half);
  assert.equal(young.offer, null);
  const s = lab({ nextOfferIn: 1, nextCardIn: 999, nextIncidentIn: 999 });
  s.generators.parser = 1;
  assert.equal(tick(s, 1, half).offerSpawned, true);
  s.nextCardIn = 1;
  tick(s, 5, half);
  assert.equal(s.card, null);
  assert.equal(declineOffer(s, half), true);
});

test('переобучение сбрасывает экономику, но сохраняет долю клиентов', () => {
  const s = lab({
    runEarned: PRESTIGE_THRESHOLD, money: 500, share: 0.3, dirt: 0.5,
    items: { servers: 2, ads: 1, cleaner: 1 }, deal: { goal: 1, money: 1, from: 0, left: 5 },
  });
  prestige(s, half);
  assert.deepEqual([s.money, s.share, s.dirt, s.items.servers, s.deal], [0, 0.3, 0, 0, null]);
});

test('без игрока идут и данные, и рубли, а сделка отменяется', () => {
  const s = lab({ share: 0.5, deal: { goal: 1e12, money: 1, from: 0, left: 5 } });
  const report = applyOffline(s, 600);
  assert.ok(report.money > 0 && s.money > 0);
  assert.equal(s.deal, null);
});

test('сохранение v3 переносится, новые поля сохраняются', () => {
  const raw = JSON.parse(serialize(stateWith({ data: 9 }), 1));
  raw.version = 3;
  for (const key of ['money', 'share', 'items', 'dirt', 'market', 'nextOfferIn', 'deal']) delete raw.state[key];
  for (const key of ['moneyEarned', 'sales', 'deals']) delete raw.state.stats[key];
  const old = deserialize(JSON.stringify(raw));
  assert.equal(old.ok, true, old.reason);
  assert.deepEqual([old.state.data, old.state.money, old.state.share, old.state.items.ads], [9, 0, 0, 0]);

  const s = lab({ money: 77, share: 0.25, dirt: 0.4, deal: { goal: 10, money: 5, from: 1, left: 9 } });
  s.items.ads = 3;
  s.market.news = 2;
  const { state } = deserialize(serialize(s, 1));
  assert.deepEqual(
    [state.money, state.share, state.dirt, state.items.ads, state.market.news, state.deal],
    [77, 0.25, 0.4, 3, 2, { goal: 10, money: 5, from: 1, left: 9 }]);
});
