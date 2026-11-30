// Инвесторы: задача на время или деньги за долю дохода.
import { clickValue, steadyProduction } from './economy.js';
import { earnMoney, fullIncome } from './business.js';

export const INVESTORS = {
  minEpoch: 2,
  firstDelay: 200,
  minDelay: 240,
  maxDelay: 420,
  lifetime: 30,
  challenge: {
    seconds: 180,
    /** Цель: чуть больше, чем модель добудет сама. */
    stretch: 1.15,
    clicksPerSecond: 2,
    payIncome: 120,
    reward: { mult: 1.5, remaining: 120 },
    penalty: { mult: 0.8, remaining: 120 },
  },
  stake: { payIncome: 200, share: { mult: 0.8, remaining: 300 } },
};

export const INVESTOR_NAMES = ['Фонд «Хайп и партнёры»', 'Дядя с чемоданом', 'Ангел по имени Аркадий', 'Банк «Оптимизм»'];

export const nextOfferDelay = (rng) =>
  INVESTORS.minDelay + rng() * (INVESTORS.maxDelay - INVESTORS.minDelay);

export function createOffer(s, rng) {
  const investor = INVESTOR_NAMES[Math.floor(rng() * INVESTOR_NAMES.length)];
  const base = { investor, remaining: INVESTORS.lifetime };
  if (rng() < 0.5) {
    const c = INVESTORS.challenge;
    const calm = { ...s, buffs: [] };
    return {
      ...base,
      kind: 'challenge',
      seconds: c.seconds,
      goal: Math.ceil(c.seconds * (steadyProduction(s) * c.stretch + clickValue(calm) * c.clicksPerSecond)),
      money: Math.ceil(fullIncome(s) * c.payIncome),
    };
  }
  return { ...base, kind: 'stake', money: Math.ceil(fullIncome(s) * INVESTORS.stake.payIncome) };
}

const buff = (s, effect) => s.buffs.push({ kind: 'prod', ...effect, source: 'event' });

function close(s, rng) {
  s.offer = null;
  s.nextOfferIn = nextOfferDelay(rng);
}

export function acceptOffer(s, rng) {
  const offer = s.offer;
  if (!offer || (offer.kind === 'challenge' && s.deal)) return false;
  if (offer.kind === 'stake') {
    earnMoney(s, offer.money);
    buff(s, INVESTORS.stake.share);
    s.stats.deals++;
  } else {
    s.deal = { goal: offer.goal, money: offer.money, from: s.totalEarned, left: offer.seconds };
  }
  close(s, rng);
  return true;
}

export function declineOffer(s, rng) {
  if (!s.offer) return false;
  close(s, rng);
  return true;
}

export const dealProgress = (s) => (s.deal ? Math.min(1, (s.totalEarned - s.deal.from) / s.deal.goal) : 0);

/** @returns {'won' | 'lost' | null} */
export function updateDeal(s, dt) {
  if (!s.deal) return null;
  s.deal.left -= dt;
  if (dealProgress(s) >= 1) {
    earnMoney(s, s.deal.money);
    buff(s, INVESTORS.challenge.reward);
    s.stats.deals++;
    s.deal = null;
    return 'won';
  }
  if (s.deal.left > 0) return null;
  buff(s, INVESTORS.challenge.penalty);
  s.deal = null;
  return 'lost';
}
