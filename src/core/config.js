// Весь баланс игры. Темп проверяет tests/balance.test.js.

export const COST_GROWTH = 1.15;
export const CLICKS_PER_SECOND_LIMIT = 20;
export const WEIGHT_BONUS = 0.05;
export const ACHIEVEMENT_BONUS = 0.01;
export const PRESTIGE_THRESHOLD = 5e7;
export const PRESTIGE_FACTOR = 10;
export const PRESTIGE_EXPONENT = 1 / 3;

export const OFFLINE = { minSeconds: 60, maxSeconds: 8 * 3600, rate: 0.5 };
/** Разрыв между тиками, после которого он считается отсутствием игрока. */
export const AWAY_GAP_SECONDS = 300;

export const BURST = {
  minDelay: 60,
  maxDelay: 180,
  lifetime: 12,
  rewards: [
    { kind: 'prod', mult: 7, duration: 30 },
    { kind: 'click', mult: 20, duration: 15 },
    { kind: 'instant', productionSeconds: 120, clicks: 50 },
  ],
};

/** Бонус дохода за идеально обученную модель. */
export const QUALITY_BONUS = 0.5;

export const TRAINING = {
  maxSeconds: 30,
  /** За столько секунд при идеальной скорости достигается progress = 1. */
  idealSeconds: 13,
  bestMin: 0.75,
  bestMax: 1.15,
  startRate: 0.35,
  idealStart: 0.75,
  idealEnd: 0.25,
  /** Насколько проверочная ошибка может упасть и как быстро растёт после минимума. */
  gain: 0.85,
  overfit: 2,
  divergeAt: 0.15,
};

/** С какой по счёту эпохи (с нуля) можно выбрать специализацию. */
export const SPEC_EPOCH = 2;

export const SPECIALIZATIONS = [
  { id: 'vision', name: 'Зрение', effect: 'Сила клика ×2,5', note: 'Для тех, кто играет активно.',
    perk: { clickMult: 2.5 } },
  { id: 'language', name: 'Язык', effect: 'Доход источников ×1,35', note: 'Для тех, кто заходит изредка.',
    perk: { productionMult: 1.35 } },
  { id: 'games', name: 'Игры', effect: 'Всплески вдвое чаще и в 1,5 раза щедрее',
    note: 'Для тех, кто ловит момент.', perk: { burstDelay: 0.5, burstReward: 1.5 } },
];

export const SKILL_BRANCHES = [
  { id: 'start', name: 'Старт забега' },
  { id: 'burst', name: 'Всплески' },
  { id: 'away', name: 'Пока вас нет' },
  { id: 'auto', name: 'Автоматизация' },
];

const skill = (id, branch, name, cost, effect, perk, requires = null) =>
  ({ id, branch, name, cost, effect, perk, requires });

export const SKILLS = [
  skill('kit-1', 'start', 'Стартовый набор', 10, 'Новый забег начинается с 10 стажёрами',
    { starters: { intern: 10 } }),
  skill('kit-2', 'start', 'Большой набор', 40, 'И ещё с 10 парсерами',
    { starters: { parser: 10 } }, 'kit-1'),
  skill('burst-1', 'burst', 'Чуткий детектор', 15, 'Всплески появляются на 25 % чаще',
    { burstDelay: 0.8 }),
  skill('burst-2', 'burst', 'Медленный всплеск', 50, 'Всплеск ждёт 20 секунд вместо 12',
    { burstLifetime: 20 }, 'burst-1'),
  skill('away-1', 'away', 'Долгий кэш', 10, 'Доход без вас копится до 16 часов',
    { offlineMax: 16 * 3600 }),
  skill('away-2', 'away', 'Ночная смена', 40, 'Без вас идёт 75 % дохода вместо 50 %',
    { offlineRate: 0.75 }, 'away-1'),
  skill('auto-1', 'auto', 'Авторазметчик', 20, 'Сам кликает 1 раз в секунду',
    { autoClicks: 1 }),
  skill('auto-2', 'auto', 'Конвейер разметки', 80, 'Сам кликает 4 раза в секунду',
    { autoClicks: 4 }, 'auto-1'),
  skill('auto-3', 'auto', 'Перенос обучения', 150, 'Новые модели дешевле на 15 %',
    { trainDiscount: 0.15 }, 'auto-2'),
];

export const EPOCHS = [
  { id: 'perceptron', name: 'Перцептрон', cost: 0, mult: 1,
    layers: [2, 1], note: 'Один нейрон. Умеет проводить прямую и очень этим гордится.' },
  { id: 'mlp', name: 'Многослойная сеть', cost: 1500, mult: 1.3,
    layers: [3, 4, 2], note: 'Появился скрытый слой. Что в нём происходит, никто не знает.' },
  { id: 'cnn', name: 'Свёрточная сеть', cost: 70e3, mult: 1.7,
    layers: [4, 6, 4, 3], note: 'Научилась отличать кошек от хлеба. Почти всегда.' },
  { id: 'rnn', name: 'Рекуррентная сеть', cost: 4e6, mult: 2.2,
    layers: [4, 6, 6, 4], note: 'Помнит начало предложения. К концу уже не очень.' },
  { id: 'transformer', name: 'Трансформер', cost: 250e6, mult: 3,
    layers: [5, 7, 7, 7, 4], note: 'Внимание — это всё, что ей нужно. И ещё электричество.' },
  { id: 'llm', name: 'Большая языковая модель', cost: 100e9, mult: 4,
    layers: [6, 8, 9, 9, 8, 5], note: 'Уверенно отвечает на любой вопрос. Иногда даже верно.' },
  { id: 'multimodal', name: 'Мультимодальная модель', cost: 100e12, mult: 5.5,
    layers: [7, 9, 10, 10, 10, 8, 5], note: 'Видит, слышит и всё равно переспрашивает.' },
  { id: 'agi', name: 'AGI', cost: 250e15, mult: 8,
    layers: [8, 10, 11, 12, 11, 10, 8, 1], note: 'Разобралась во всём. Просит выходной.' },
];

export const GENERATORS = [
  { id: 'intern', name: 'Стажёр-разметчик', cost: 15, rate: 0.2, epoch: 0,
    note: 'Отличает светофор от пожарного гидранта за печеньки.' },
  { id: 'parser', name: 'Парсер сайтов', cost: 100, rate: 1, epoch: 0,
    note: 'Читает весь интернет, включая комментарии. Ему тяжело.' },
  { id: 'crowd', name: 'Краудсорсинг', cost: 1100, rate: 8, epoch: 1,
    note: 'Тысяча людей спорит, кот это или рысь.' },
  { id: 'gpu', name: 'Игровая видеокарта', cost: 12e3, rate: 47, epoch: 2,
    note: 'Куплена «для учёбы».' },
  { id: 'rack', name: 'Серверная стойка', cost: 130e3, rate: 260, epoch: 3,
    note: 'Гудит так, что соседи пишут жалобы.' },
  { id: 'cluster', name: 'Кластер ускорителей', cost: 1.4e6, rate: 1400, epoch: 4,
    note: 'Очередь на запуск расписана до весны.' },
  { id: 'datacenter', name: 'Дата-центр', cost: 20e6, rate: 7800, epoch: 5,
    note: 'Охлаждается соседним озером. Рыбы не в восторге.' },
  { id: 'reactor', name: 'Своя электростанция', cost: 330e6, rate: 44e3, epoch: 5,
    note: 'Розетки в здании закончились.' },
  { id: 'orbit', name: 'Орбитальный дата-центр', cost: 5.1e9, rate: 260e3, epoch: 6,
    note: 'Охлаждение бесплатное, техподдержка дорогая.' },
  { id: 'dyson', name: 'Сфера Дайсона', cost: 75e9, rate: 1.6e6, epoch: 6,
    note: 'Маленькая, на одну звезду.' },
];

const TIERS = [
  { count: 10, costFactor: 10, suffix: 'курсы повышения квалификации' },
  { count: 25, costFactor: 60, suffix: 'оптимизация' },
  { count: 50, costFactor: 600, suffix: 'прорыв' },
];

const tierUpgrades = GENERATORS.flatMap((g) =>
  TIERS.map((t, i) => ({
    id: `${g.id}-${i + 1}`,
    name: `${g.name}: ${t.suffix}`,
    cost: g.cost * t.costFactor,
    effect: { type: 'generator', target: g.id, mult: 2 },
    requires: { generator: g.id, count: t.count },
  })),
);

const click = (id, name, cost, effect, requires) => ({ id, name, cost, effect, requires });

const clickUpgrades = [
  click('mouse', 'Мышка с лишней кнопкой', 100, { type: 'click', mult: 2 }, { clicks: 20 }),
  click('hotkeys', 'Горячие клавиши', 1500, { type: 'click', mult: 3 }, { clicks: 100 }),
  click('autocomplete', 'Автодополнение разметки', 8e3, { type: 'clickShare', share: 0.02 }, { epoch: 1 }),
  click('active', 'Активное обучение', 400e3, { type: 'clickShare', share: 0.03 }, { epoch: 3 }),
  click('selfsup', 'Самообучение', 40e6, { type: 'clickShare', share: 0.05 }, { epoch: 5 }),
];

const global = (id, name, cost, epoch) => ({
  id, name, cost, effect: { type: 'global', mult: 1.25 }, requires: { epoch },
});

const globalUpgrades = [
  global('backprop', 'Обратное распространение ошибки', 3e3, 1),
  global('dropout', 'Дропаут', 70e3, 2),
  global('adam', 'Оптимизатор получше', 1.8e6, 3),
  global('attention', 'Механизм внимания', 45e6, 4),
  global('rlhf', 'Обучение на отзывах людей', 1.2e9, 5),
  global('coffee', 'Бесконечный кофе для команды', 35e9, 6),
];

export const UPGRADES = [...clickUpgrades, ...globalUpgrades, ...tierUpgrades];

const achievement = (id, name, goal, stat, value) => ({ id, name, goal, stat, value });

export const ACHIEVEMENTS = [
  achievement('click-1', 'Первый пример', 'Кликните по сети', 'clicks', 1),
  achievement('click-100', 'Рука набита', '100 кликов', 'clicks', 100),
  achievement('click-1000', 'Туннельный синдром', '1000 кликов', 'clicks', 1000),
  achievement('click-10000', 'Человек-датасет', '10 000 кликов', 'clicks', 10000),
  achievement('data-1k', 'Маленький датасет', 'Заработайте тысячу данных', 'totalEarned', 1e3),
  achievement('data-1m', 'Большие данные', 'Заработайте миллион данных', 'totalEarned', 1e6),
  achievement('data-1b', 'Очень большие данные', 'Заработайте миллиард данных', 'totalEarned', 1e9),
  achievement('data-1t', 'Интернет кончился', 'Заработайте триллион данных', 'totalEarned', 1e12),
  achievement('own-10', 'Отдел разметки', '10 источников', 'owned', 10),
  achievement('own-50', 'Фабрика данных', '50 источников', 'owned', 50),
  achievement('own-150', 'Промышленный масштаб', '150 источников', 'owned', 150),
  achievement('own-300', 'Всё есть данные', '300 источников', 'owned', 300),
  ...EPOCHS.slice(1).map((e, i) =>
    achievement(`epoch-${i + 1}`, e.name, `Обучите модель «${e.name}»`, 'epoch', i + 1)),
  achievement('prestige-1', 'С чистого листа', 'Переобучитесь с нуля', 'prestiges', 1),
  achievement('prestige-5', 'Вечный эксперимент', '5 переобучений', 'prestiges', 5),
  achievement('burst-1', 'Поймал!', 'Поймайте всплеск', 'bursts', 1),
  achievement('burst-10', 'Охотник за всплесками', 'Поймайте 10 всплесков', 'bursts', 10),
  achievement('upgrade-10', 'Тюнинг', '10 улучшений за забег', 'upgrades', 10),
  achievement('upgrade-25', 'Гиперпараметры подобраны', '25 улучшений за забег', 'upgrades', 25),
  achievement('quality-90', 'Ранняя остановка', 'Обучите модель с качеством от 90 %', 'quality', 0.9),
  achievement('spec-1', 'Узкий специалист', 'Выберите специализацию', 'specialized', 1),
  achievement('skill-1', 'Первое умение', 'Купите умение за веса', 'skills', 1),
  achievement('skill-5', 'Опытная модель', 'Купите 5 умений', 'skills', 5),
  achievement('streak-10', 'Глаз-алмаз', '10 верных разметок подряд', 'streak', 10),
  achievement('incident-1', 'Что она опять натворила', 'Разберитесь с выходкой', 'incidents', 1),
  achievement('chat-10', 'Задушевная беседа', 'Отправьте модели 10 сообщений', 'chats', 10),
  achievement('cup-1', 'Первый кубок', 'Победите на арене без жульничества', 'cups', 1),
  achievement('cup-3', 'Абсолютный чемпион', 'Соберите все три кубка', 'cups', 3),
  achievement('ending-3', 'Коллекционер финалов', 'Откройте 3 концовки', 'endings', 3),
  achievement('money-1m', 'Первый миллион', 'Заработайте миллион рублей', 'moneyEarned', 1e6),
  achievement('synergy-3', 'Всё связано', 'Соберите 3 связки одновременно', 'synergies', 3),
  achievement('sales-10', 'Биржевой волк', 'Продайте данные 10 раз', 'sales', 10),
  achievement('deal-3', 'Надёжный партнёр', 'Закройте 3 сделки с инвесторами', 'deals', 3),
];

export const byId = (list) => new Map(list.map((item) => [item.id, item]));
export const GENERATOR_BY_ID = byId(GENERATORS);
export const UPGRADE_BY_ID = byId(UPGRADES);
export const ACHIEVEMENT_BY_ID = byId(ACHIEVEMENTS);
export const SKILL_BY_ID = byId(SKILLS);
export const SPECIALIZATION_BY_ID = byId(SPECIALIZATIONS);
