// Бот, имитирующий активного игрока: кликает и покупает самое выгодное.
import { EPOCHS, GENERATORS, SKILLS, UPGRADES } from '../src/core/config.js';
import { createState } from '../src/core/state.js';
import {
  availableUpgrades, clickValue, generatorCost, isUnlocked, nextEpoch, prestigeGain,
  steadyProduction,
} from '../src/core/economy.js';
import {
  buyGenerator, buySkill, buyUpgrade, catchBurst, chooseSpecialization, click, finishTraining,
  prestige, train,
} from '../src/core/commands.js';
import { tick } from '../src/core/tick.js';
import { checkAchievements } from '../src/core/achievements.js';
import { answerCard } from '../src/core/labeling.js';
import { chooseIncident } from '../src/core/incidents.js';
import { compete } from '../src/core/arena.js';
import { ITEMS, buyItem, cleanCost, cleanData, setShare } from '../src/core/business.js';
import { acceptOffer } from '../src/core/investors.js';
import { sellData } from '../src/core/market.js';

export function seededRng(seed = 1) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    return x / 2 ** 32;
  };
}

const income = (s, cps) => steadyProduction(s) + cps * clickValue({ ...s, buffs: [] });

/** Покупка с наименьшим временем «накопить + окупить». */
function bestPurchase(s, cps) {
  const now = Math.max(income(s, cps), 0.001);
  const options = [];
  const consider = (cost, apply, buy) => {
    const copy = { ...s, generators: { ...s.generators }, upgrades: [...s.upgrades] };
    apply(copy);
    const delta = income(copy, cps) - now;
    if (delta > 0) options.push({ cost, buy, score: Math.max(0, cost - s.data) / now + cost / delta });
  };
  for (const g of GENERATORS) {
    if (!isUnlocked(s, g.id)) continue;
    consider(generatorCost(s, g.id), (c) => c.generators[g.id]++, () => buyGenerator(s, g.id, 1));
  }
  for (const u of availableUpgrades(s)) {
    consider(u.cost, (c) => c.upgrades.push(u.id), () => buyUpgrade(s, u.id));
  }
  const next = nextEpoch(s);
  if (next) consider(next.cost, (c) => c.epoch++, () => train(s));
  options.sort((a, b) => a.score - b.score);
  return options[0];
}

/**
 * @returns журнал: моменты первых событий и самая длинная пауза без покупок в первые 30 минут.
 */
export function playBot({
  hours = 12, cps = 5, seed = 7, allowPrestige = true, spec = 'language', skills = true, quality = 0,
  engaged = false, incidentChoice = 0, trader = false,
} = {}) {
  const rng = seededRng(seed);
  const s = createState(rng);
  const bySkillCost = [...SKILLS].sort((a, b) => a.cost - b.cost);
  const log = { firstGenerator: null, epochs: {}, firstPrestige: null, agi: null, longestGap: 0, prestiges: [] };
  let lastPurchase = 0;
  for (let t = 1; t <= hours * 3600; t++) {
    for (let i = 0; i < cps; i++) click(s, t * 1000 + (i * 1000) / cps);
    tick(s, 1, rng);
    if (s.burst) catchBurst(s, rng);
    checkAchievements(s);
    if (spec) chooseSpecialization(s, spec);
    // «Предприниматель» отдаёт клиентам пятую часть мощностей, тратит рубли и берёт сделки.
    if (trader) {
      setShare(s, 0.2);
      if (s.offer) acceptOffer(s, rng);
      for (const x of ITEMS) buyItem(s, x.id);
      if (s.dirt > 0.5 && s.money > cleanCost(s) * 3) cleanData(s);
      if (t % 300 === 0 && s.market.data > 1.3) sellData(s, 0.1);
    }
    // «Увлечённый» игрок отвечает на всё и участвует в арене.
    if (engaged) {
      if (s.card) answerCard(s, s.card.answer, rng);
      if (s.incident) chooseIncident(s, incidentChoice, rng);
      if (s.arenaWait === 0) compete(s, spec ?? 'vision', false, rng);
    }
    for (let n = 0; n < 50; n++) {
      const best = bestPurchase(s, cps);
      const epoch = s.epoch;
      if (!best || best.cost > s.data || !best.buy()) break;
      if (s.epoch > epoch) finishTraining(s, s.epoch, quality);
      if (log.firstPrestige === null && t <= 1800) {
        log.longestGap = Math.max(log.longestGap, t - lastPurchase);
      }
      lastPurchase = t;
      log.firstGenerator ??= t;
      if (s.epoch > 0) log.epochs[s.epoch] ??= t;
    }
    if (s.won) {
      log.agi = t;
      break;
    }
    const gain = prestigeGain(s);
    if (gain > 0) {
      log.firstPrestige ??= t;
      // Переобучаемся, когда веса вырастут минимум вдвое.
      if (allowPrestige && gain >= Math.max(15, s.weights)) {
        prestige(s, rng);
        if (skills) {
          while (bySkillCost.some((x) => buySkill(s, x.id)));
        }
        log.prestiges.push({ t, weights: s.weights });
        lastPurchase = t;
      }
    }
  }
  return { log, state: s, totals: { epochs: EPOCHS.length, upgrades: UPGRADES.length } };
}
