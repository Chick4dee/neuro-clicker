import { ACHIEVEMENTS } from './config.js';
import { ownedTotal } from './economy.js';

const READERS = {
  clicks: (s) => s.stats.clicks,
  totalEarned: (s) => s.totalEarned,
  owned: ownedTotal,
  epoch: (s) => s.epoch,
  prestiges: (s) => s.stats.prestiges,
  bursts: (s) => s.stats.bursts,
  upgrades: (s) => s.upgrades.length,
  quality: (s) => s.quality,
  specialized: (s) => (s.spec ? 1 : 0),
  skills: (s) => s.skills.length,
  streak: (s) => s.labeling.best,
  incidents: (s) => s.stats.incidents,
  chats: (s) => s.stats.chats,
  cups: (s) => s.cups.length,
  endings: (s) => s.endings.length,
};

export const achievementProgress = (s, a) => Math.min(1, READERS[a.stat](s) / a.value);

/** Добавляет выполненные достижения и возвращает новые. */
export function checkAchievements(s) {
  const fresh = ACHIEVEMENTS.filter(
    (a) => !s.achievements.includes(a.id) && READERS[a.stat](s) >= a.value,
  );
  s.achievements.push(...fresh.map((a) => a.id));
  return fresh;
}
