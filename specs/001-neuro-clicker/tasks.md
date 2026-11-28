# Tasks: Кликер «От перцептрона до AGI»

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), data-model.md, contracts/

## Phase 1: Setup

- [x] T001 Создать `package.json`, `.gitignore`, установить dev-зависимости
- [x] T002 Сборка и сервер предпросмотра: `build/build.mjs`, `build/serve.mjs`, `build/shell.html`, `.claude/launch.json`

## Phase 2: Foundational

- [x] T003 Таблицы баланса в `src/core/config.js` (FR-002–FR-008)
- [x] T004 [P] Состояние в `src/core/state.js`
- [x] T005 [P] Формат чисел и времени в `src/core/format.js`

## Phase 3: US1 — разметка и производство (P1, MVP)

- [x] T006 [US1] Тесты в `tests/economy.test.js`: цены, доход, покупки, лимит кликов
- [x] T007 [US1] `src/core/economy.js`, `src/core/commands.js`, `src/core/tick.js`
- [x] T008 [US1] Тесты и реализация сохранения: `tests/save.test.js`, `src/core/save.js`
- [x] T009 [US1] Интерфейс: `src/ui/hud.js`, `src/ui/shop.js`, `src/styles.css`, `src/main.js`
- [x] T010 [US1] Живая сеть и эффекты клика: `src/ui/network.js`, `src/ui/effects.js`

## Phase 4: US2 — эпохи и улучшения (P2)

- [x] T011 [US2] Тесты в `tests/progress.test.js`: улучшения, обучение, победа
- [x] T012 [US2] Улучшения и обучение в ядре и интерфейсе, финальный экран в `src/ui/dialogs.js`

## Phase 5: US3 — переобучение (P3)

- [x] T013 [US3] Тесты и реализация переобучения с подтверждением

## Phase 6: US4 — события, достижения, офлайн (P4)

- [x] T014 [US4] Тесты в `tests/events.test.js`: всплески, достижения, офлайн
- [x] T015 [US4] `src/core/achievements.js`, всплеск на экране, уведомления, `src/ui/news.js`

## Phase 7: US5 — настройки и сохранность (P5)

- [x] T016 [US5] Статистика, настройки, экспорт/импорт/сброс, `src/ui/sound.js`
- [x] T017 [US5] Повреждённое сохранение, недоступное хранилище, вторая вкладка в `src/main.js`

## Phase 8: Polish

- [x] T018 Бот и проверка темпа SC-001–SC-005: `tests/bot.js`, `tests/balance.test.js`
- [x] T019 [P] Тест изоляции ядра `tests/core-isolation.test.js`
- [x] T020 [P] `README.md`
- [x] T021 Проверка по quickstart.md в браузере, включая 360 px и клавиатуру

## Покрытие требований (проверка согласованности)

| Требование | Задачи |
|------------|--------|
| FR-001 клики | T006, T007, T009, T010 |
| FR-002 источники | T003, T007, T009 |
| FR-003 улучшения | T003, T011, T012 |
| FR-004 эпохи | T010–T012 |
| FR-005 переобучение | T013 |
| FR-006 достижения | T014, T015 |
| FR-007 всплески | T014, T015 |
| FR-008 офлайн | T014, T017 |
| FR-009 автосохранение | T008, T017 |
| FR-010 экспорт, импорт, сброс | T008, T016 |
| FR-011 звук и анимации | T016 |
| FR-012 статистика | T016 |
| FR-013 язык, клавиатура, 360 px | T009, T021 |
| SC-001–SC-005 | T018 |
| SC-006, SC-007 | T002, T021 |

Требований без задач и задач без назначения нет; противоречий с конституцией не найдено.

## Dependencies

Setup → Foundational → US1 → US2 → US3; US4 и US5 после US1. Polish в конце.
MVP: фазы 1–3.
