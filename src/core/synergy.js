// Связки: источники двух видов вместе работают лучше.

const link = (id, name, need, mult) => ({ id, name, need, mult });

export const SYNERGIES = [
  link('markup', 'Разметочный цех', { intern: 25, crowd: 25 }, 1.5),
  link('harvest', 'Конвейер сбора', { parser: 25, gpu: 15 }, 1.4),
  link('compute', 'Вычислительный зал', { rack: 20, cluster: 15 }, 1.3),
  link('power', 'Своя энергия', { datacenter: 15, reactor: 10 }, 1.3),
  link('space', 'Космическая программа', { orbit: 10, dyson: 5 }, 1.3),
];

export const isActive = (s, synergy) =>
  Object.entries(synergy.need).every(([id, count]) => s.generators[id] >= count);

export const activeSynergies = (s) => SYNERGIES.filter((x) => isActive(s, x));

export const synergyMultiplier = (s, id) =>
  activeSynergies(s).filter((x) => id in x.need).reduce((acc, x) => acc * x.mult, 1);

/** Связка источника: активна или чего до неё не хватает. */
export function synergyStatus(s, id) {
  const synergy = SYNERGIES.find((x) => id in x.need);
  if (!synergy) return null;
  const missing = Object.entries(synergy.need)
    .filter(([source, count]) => s.generators[source] < count)
    .map(([source, count]) => ({ source, count: count - s.generators[source] }));
  return { synergy, missing };
}
