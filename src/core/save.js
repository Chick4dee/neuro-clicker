import {
  ACHIEVEMENT_BY_ID, EPOCHS, GENERATORS, SKILL_BY_ID, SPECIALIZATION_BY_ID, UPGRADE_BY_ID,
} from './config.js';
import { createState } from './state.js';

export const SAVE_VERSION = 2;
const GAME = 'neuroclicker';

export function serialize(s, nowMs) {
  const { clickTimes, burst, ...state } = s;
  return JSON.stringify({ game: GAME, version: SAVE_VERSION, savedAt: nowMs, state });
}

class BadSave extends Error {}

/** Переносы между версиями: ключ — из какой версии переносим. */
const MIGRATIONS = {
  1: (state) => ({ ...state, quality: 0, spec: null, skills: [] }),
};

const number = (value, name) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new BadSave(`поле «${name}» повреждено`);
  }
  return value;
};
const integer = (value, name) => Math.floor(number(value, name));
const object = (value, name) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadSave(`поле «${name}» повреждено`);
  }
  return value;
};
const knownIds = (value, name, known) => {
  if (!Array.isArray(value)) throw new BadSave(`поле «${name}» повреждено`);
  return [...new Set(value)].filter((id) => known.has(id));
};

function restore(raw) {
  const s = createState(() => 0.5);
  s.data = number(raw.data, 'data');
  s.runEarned = number(raw.runEarned, 'runEarned');
  s.totalEarned = number(raw.totalEarned, 'totalEarned');
  s.epoch = Math.min(integer(raw.epoch, 'epoch'), EPOCHS.length - 1);
  const generators = object(raw.generators, 'generators');
  for (const g of GENERATORS) s.generators[g.id] = integer(generators[g.id] ?? 0, g.id);
  s.upgrades = knownIds(raw.upgrades, 'upgrades', UPGRADE_BY_ID);
  s.weights = integer(raw.weights, 'weights');
  s.achievements = knownIds(raw.achievements, 'achievements', ACHIEVEMENT_BY_ID);
  s.quality = Math.min(1, number(raw.quality, 'quality'));
  s.spec = SPECIALIZATION_BY_ID.has(raw.spec) ? raw.spec : null;
  s.skills = knownIds(raw.skills, 'skills', SKILL_BY_ID);
  if (!Array.isArray(raw.buffs)) throw new BadSave('поле «buffs» повреждено');
  s.buffs = raw.buffs
    .filter((b) => b && (b.kind === 'prod' || b.kind === 'click'))
    .map((b) => ({ kind: b.kind, mult: number(b.mult, 'mult'), remaining: number(b.remaining, 'remaining') }));
  s.nextBurstIn = number(raw.nextBurstIn, 'nextBurstIn');
  const stats = object(raw.stats, 'stats');
  for (const key of Object.keys(s.stats)) s.stats[key] = number(stats[key], key);
  const settings = object(raw.settings, 'settings');
  for (const key of Object.keys(s.settings)) s.settings[key] = settings[key] !== false;
  s.won = raw.won === true;
  return s;
}

/**
 * @returns {{ok: true, state: import('./state.js').GameState, savedAt: number}
 *   | {ok: false, reason: string, newer?: boolean}}
 */
export function deserialize(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'это не сохранение игры' };
  }
  if (parsed?.game !== GAME) return { ok: false, reason: 'это не сохранение игры' };
  if (parsed.version > SAVE_VERSION) {
    return { ok: false, newer: true, reason: 'сохранение сделано более новой версией игры' };
  }
  try {
    let raw = object(parsed.state, 'state');
    for (let version = parsed.version; version !== SAVE_VERSION; version++) {
      if (!MIGRATIONS[version]) throw new BadSave('неизвестная версия');
      raw = MIGRATIONS[version](raw);
    }
    const state = restore(raw);
    return { ok: true, state, savedAt: number(parsed.savedAt, 'savedAt') };
  } catch (error) {
    if (error instanceof BadSave) return { ok: false, reason: error.message };
    throw error;
  }
}

/** Строка для переноса: base64 от UTF-8 JSON. */
export function exportSave(s, nowMs) {
  const bytes = new TextEncoder().encode(serialize(s, nowMs));
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
}

export function importSave(text) {
  let json;
  try {
    const binary = atob(text.replace(/\s+/g, ''));
    json = new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  } catch {
    return { ok: false, reason: 'строка повреждена или скопирована не целиком' };
  }
  return deserialize(json);
}
