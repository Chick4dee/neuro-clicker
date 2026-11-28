# Контракт ядра

Все функции работают с объектом состояния и не обращаются к DOM, часам и `Math.random`.

## state.js
- `createState(rng)` → новое состояние.

## economy.js (чистое чтение)
- `productionPerSecond(s)`, `clickValue(s)`
- `generatorCost(s, id, count)`, `maxAffordable(s, id)`
- `availableUpgrades(s)`, `nextEpoch(s)`, `prestigeGain(s)`, `isUnlocked(s, id)`

## commands.js (изменяют состояние; при отказе — `false`/0, без изменений)
- `click(s, nowMs)` → полученные данные (0 при превышении 20/с)
- `buyGenerator(s, id, amount: 1|10|'max')` → купленное количество
- `buyUpgrade(s, id)`, `train(s)`, `prestige(s, rng)` → boolean
- `catchBurst(s, rng)` → `{kind, amount?, mult?, duration?}` или `null`

## tick.js
- `tick(s, dt, rng)` → события `{burstSpawned, burstExpired}`
- `applyOffline(s, seconds)` → `{seconds, gained}` или `null`

## achievements.js
- `checkAchievements(s)` → список впервые полученных

## save.js
- `serialize(s, nowMs)` → строка
- `deserialize(text)` → `{ok: true, state, savedAt}` | `{ok: false, reason}`
- `exportSave(s, nowMs)` / `importSave(text)` — base64 того же JSON

## Формат сохранения v1
`{"game":"neuroclicker","version":1,"savedAt":<ms>,"state":{...}}`.
Неизвестные id источников/улучшений/достижений отбрасываются; неверные типы чисел —
отказ с причиной; `version > 1` — отказ `newer`.
