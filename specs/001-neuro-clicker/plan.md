# Implementation Plan: Кликер «От перцептрона до AGI»

**Branch**: `001-neuro-clicker` | **Date**: 2026-11-28 | **Spec**: [spec.md](./spec.md)

## Summary

Статическая игра без сервера: чистое ядро правил на JavaScript, тонкий DOM-интерфейс,
анимированная сеть на Canvas, сборка в один `index.html`.

## Technical Context

**Language/Version**: JavaScript (ES2022, ES-модули, JSDoc); Node.js 22 для тестов и сборки

**Primary Dependencies**: runtime — нет; dev — `esbuild`, `@fontsource/unbounded`,
`@fontsource/golos-text` (OFL, встраиваются в сборку)

**Storage**: `localStorage`, ключ `neuroclicker-save`, версионированный JSON

**Testing**: `node:test`; бот-прохождение для проверки темпа; проверка в браузере

**Target Platform**: современные браузеры, компьютер и телефон

**Project Type**: одностраничное клиентское приложение

**Performance Goals**: 60 кадров/с; не более 120 импульсов и 40 всплывающих чисел

**Constraints**: один файл, офлайн

**Scale/Scope**: один экран и 4 диалога

## Constitution Check

| Принцип | Как соблюдается | Статус |
|---------|-----------------|--------|
| I. Обратная связь и следующая цель | всплывающие числа, импульсы, полоса обучения | PASS |
| II. Один файл без зависимостей | esbuild только на сборке | PASS |
| III. Чистое ядро | время и `rng` передаются аргументами; тест изоляции | PASS |
| IV. Баланс-данные | `src/core/config.js` и `tests/balance.test.js` | PASS |
| V. Сохранения | версия, резервная копия, экспорт/импорт, подтверждения | PASS |
| VI. Доступность | кнопки, `reduced-motion`, настройки, адаптив | PASS |

После проектирования (data-model, contracts) проверка повторена: нарушений нет.

## Project Structure

```text
src/
├── core/      config, state, economy, commands, tick, achievements, save, format
├── ui/        dom, hud, shop, network, dialogs, effects, sound, news
├── styles.css
└── main.js    хранилище, игровой цикл, сборка частей
build/         build.mjs, serve.mjs, shell.html
tests/         unit-тесты ядра, balance.test.js, bot.js
```

**Structure Decision**: один проект; границы по конституции: `core` не знает о `ui`.

## Complexity Tracking

Нарушений нет.

## Артефакты

[research.md](./research.md), [data-model.md](./data-model.md),
[contracts/core-api.md](./contracts/core-api.md), [quickstart.md](./quickstart.md)
