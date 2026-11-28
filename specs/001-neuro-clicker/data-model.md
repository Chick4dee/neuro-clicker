# Data Model

## GameState

| Поле | Тип | Правило |
|------|-----|---------|
| data | number ≥ 0 | текущий запас |
| runEarned / totalEarned | number | за забег / за всё время |
| epoch | 0..7 | только растёт в пределах забега |
| generators | {id: int} | количество по видам |
| upgrades | string[] | купленные, без повторов |
| weights | int | переживает переобучение |
| achievements | string[] | переживает переобучение |
| buffs | {kind: 'prod'\|'click', mult, remaining}[] | секунды |
| burst | null \| {remaining, x, y} | активный всплеск |
| nextBurstIn | number | секунды |
| stats | {clicks, playTime, prestiges, bursts} | переживает переобучение |
| settings | {sound, motion} | переживает переобучение |

Не сохраняются: `burst`, окно ограничения кликов.

## Формулы

- Цена k-й покупки источника: `ceil(baseCost × 1.15^k)`.
- Доход/с = Σ(кол-во × базовый доход × 2^(купленные ярусы)) × эпоха × общие улучшения
  × (1 + 0.05·веса) × (1 + 0.01·достижения) × бонус всплеска.
- Клик = (множители клика × эпоха × веса × достижения + доля × доход/с без бонуса)
  × бонус клика.
- Веса за переобучение: `floor(10 × sqrt(runEarned / порог))` при `runEarned ≥ порог`.

Таблицы чисел (источники, эпохи, улучшения, достижения) — в `src/core/config.js`;
темп проверяет `tests/balance.test.js`.

## Переходы

- train: `data ≥ cost(epoch+1)` → data −= cost, epoch += 1; на epoch 7 `won = true`.
- prestige: сбрасывает data, runEarned, epoch, generators, upgrades, buffs, burst, won.
