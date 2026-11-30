// Соединяет ядро, интерфейс и хранилище; ведёт игровой цикл.
import { AWAY_GAP_SECONDS, EPOCHS, SPECIALIZATION_BY_ID } from './core/config.js';
import { createState } from './core/state.js';
import {
  buyAllUpgrades, buyGenerator, buySkill, buyUpgrade, catchBurst, chooseSpecialization, click,
  finishTraining, prestige, train,
} from './core/commands.js';
import { applyOffline, tick } from './core/tick.js';
import { checkAchievements } from './core/achievements.js';
import { productionPerSecond } from './core/economy.js';
import { deserialize, exportSave, importSave, serialize } from './core/save.js';
import { formatNumber } from './core/format.js';
import { $ } from './ui/dom.js';
import { createNetwork } from './ui/network.js';
import { createShop } from './ui/shop.js';
import { createHud } from './ui/hud.js';
import { createInfo } from './ui/info.js';
import { createSound } from './ui/sound.js';
import { createNews } from './ui/news.js';
import { createTrainingView } from './ui/training.js';
import { createViews } from './ui/views.js';
import { createPopup } from './ui/popup.js';
import { answerCard, LABELS } from './core/labeling.js';
import { chooseIncident } from './core/incidents.js';
import { compete } from './core/arena.js';
import { reply } from './core/chat.js';
import { buyItem, cleanData, setShare } from './core/business.js';
import { sellData } from './core/market.js';
import { acceptOffer, declineOffer } from './core/investors.js';
import { createEconomy } from './ui/economy.js';
import { floatText, toast } from './ui/effects.js';
import {
  confirmPrestige, initDialogs, showAchievements, showBlocking, showMessage, showOffline,
  showEndings, showSettings, showSkills, showStats, showVictory,
} from './ui/dialogs.js';

const SAVE_KEY = 'neuroclicker-save';
const BROKEN_KEY = 'neuroclicker-save-broken';
const AUTOSAVE_MS = 5000;
const rng = Math.random;

initDialogs();

let storageWorks = true;
let frozen = false;

function readSave() {
  try {
    return localStorage.getItem(SAVE_KEY);
  } catch {
    storageWorks = false;
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function load() {
  const text = readSave();
  if (text === null) return createState(rng);
  const result = deserialize(text);
  if (result.ok) {
    const report = applyOffline(result.state, (Date.now() - result.savedAt) / 1000);
    if (report) showOffline(report);
    return result.state;
  }
  const kept = write(BROKEN_KEY, text);
  // Без резервной копии старое сохранение не перезаписываем.
  if (!kept) storageWorks = false;
  showMessage('Сохранение не загрузилось',
    `Причина: ${result.reason}. Начата новая игра. ${kept
      ? `Копия старого сохранения лежит в хранилище браузера под ключом ${BROKEN_KEY}.`
      : 'Сделать копию не удалось, поэтому старое сохранение не будет перезаписано.'}`);
  return createState(rng);
}

let state = load();

// Прогрессом владеет вкладка, открытая последней. Следим за отдельным ключом, а не за
// сохранением: при перезагрузке новая страница может получить запись, сделанную старой.
const TAB_KEY = 'neuroclicker-tab';
const tabId = `${Date.now()}-${Math.random()}`;
write(TAB_KEY, tabId);

function save() {
  if (frozen || !storageWorks) return;
  const owner = localStorage.getItem(TAB_KEY);
  if (owner !== null && owner !== tabId) {
    freeze();
    return;
  }
  if (!write(SAVE_KEY, serialize(state, Date.now()))) {
    storageWorks = false;
    warnStorage();
  }
}

function warnStorage() {
  toast('Прогресс не сохраняется', 'Хранилище браузера недоступно. Экспортируйте строку сохранения в настройках.');
}

if (!storageWorks) warnStorage();
save();

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motion = () => state.settings.motion && !reducedMotion.matches;

const play = createSound(() => state.settings.sound);
const network = createNetwork($('network'));
const hud = createHud(() => state);
const news = createNews($('news'));
const shop = createShop({
  getState: () => state,
  onBuyGenerator: (id, amount) => act(() => buyGenerator(state, id, amount), 'buy'),
  onBuyUpgrade: (id) => act(() => buyUpgrade(state, id), 'buy'),
  onBuyAll: () => act(() => buyAllUpgrades(state), 'buy'),
});
// Кнопка цели выполняет то же действие, что и основные кнопки.
const info = createInfo(() => state, {
  onGoal: (goal) => {
    if (goal.kind === 'upgrades') shop.showUpgrades();
    else if (goal.kind === 'train') $('train').click();
    else if (goal.kind === 'spec') $('specs').querySelector('button')?.focus();
    else if (goal.kind === 'prestige') $('prestige').click();
    else if (goal.kind === 'first') act(() => buyGenerator(state, goal.target, 1), 'buy');
    else if (goal.kind === 'level') act(() => buyGenerator(state, goal.target, goal.count), 'buy');
  },
  onSpecialize: (id) => {
    if (!act(() => chooseSpecialization(state, id), 'train')) return;
    toast(`Специализация: ${SPECIALIZATION_BY_ID.get(id).name}`, SPECIALIZATION_BY_ID.get(id).effect);
    $('train-click').focus();
  },
});
const training = createTrainingView({
  rng,
  onFinish: (epoch, quality) => {
    act(() => finishTraining(state, epoch, quality), 'achievement');
    if (state.won && state.epoch === epoch) showVictory(state);
  },
});

const economy = createEconomy({
  getState: () => state,
  onShare: (share) => {
    if (frozen) return;
    advance();
    setShare(state, share);
    save();
    render();
  },
  onSell: (fraction) => {
    let money = 0;
    act(() => (money = sellData(state, fraction)), 'buy');
    if (money) toast('Данные проданы', `+${formatNumber(money)} ₽`);
  },
  onBuyItem: (id) => act(() => buyItem(state, id), 'buy'),
  onClean: () => act(() => cleanData(state), 'achievement'),
});
const views = createViews({
  getState: () => state,
  // Вкладку только что открыли: заполняем сразу, не дожидаясь следующего кадра.
  onShow: () => economy(),
  onSay: (text) => {
    if (frozen) return null;
    const answer = reply(state, text, rng);
    play('click');
    awardAchievements();
    return answer;
  },
  onCompete: (testId, cheat) => {
    let outcome = null;
    act(() => (outcome = compete(state, testId, cheat, rng)), 'burst');
    return outcome;
  },
});
const popup = createPopup({
  getState: () => state,
  onAnswer: (choice) => {
    let result = null;
    act(() => (result = answerCard(state, choice, rng)), 'buy');
    if (!result) return;
    if (result.correct) toast('Верно', `+${formatNumber(result.reward)} данных, серия ${result.streak}`);
    else toast('Мимо', `Это был ${LABELS[result.answer]}. Серия обнулилась.`);
  },
  onOffer: (accept) => {
    const done = act(() => (accept ? acceptOffer : declineOffer)(state, rng), 'train');
    if (done && accept) toast('Договорились', state.deal ? 'Задача пошла. Следите на вкладке «Биржа».' : 'Деньги на счёте.');
  },
  onChoose: (index) => {
    let result = null;
    act(() => (result = chooseIncident(state, index, rng)), 'train');
    if (!result) return;
    if (result.backfired) toast('Не обошлось', 'Риск сработал: смотрите на доход и запас данных.');
    else if (result.gained) toast('Решено', `+${formatNumber(result.gained)} данных`);
    else toast('Решено', 'Модель это запомнит.');
  },
});

function render() {
  views.update();
  economy();
  popup();
  document.body.classList.toggle('still', !motion());
  network.setEpoch(state.epoch);
  hud();
  info();
  shop.update();
}

function awardAchievements() {
  const fresh = checkAchievements(state);
  for (const a of fresh) toast(`Достижение: ${a.name}`, a.goal);
  if (fresh.length) play('achievement');
}

/** Выполняет команду игрока и, если она удалась, сохраняет и перерисовывает. */
function act(command, sound) {
  if (frozen) return false;
  advance();
  const result = command();
  if (result) {
    play(sound);
    awardAchievements();
    save();
  }
  render();
  return result;
}

let last = Date.now();

function advance() {
  const now = Date.now();
  const dt = (now - last) / 1000;
  last = now;
  if (frozen || dt <= 0) return;
  if (dt > AWAY_GAP_SECONDS) {
    const report = applyOffline(state, dt);
    if (report) showOffline(report);
  } else {
    const events = tick(state, dt, rng, { hold: training.active || $('dialog').open });
    if (events.cardSpawned || events.incidentSpawned || events.offerSpawned) play('achievement');
    if (events.news) toast('Новости биржи', events.news.text);
    if (events.deal === 'won') toast('Сделка выполнена', 'Рубли получены, доход временно выше.');
    if (events.deal === 'lost') toast('Сделка провалена', 'Доход временно ниже.');
  }
}

$('train-click').addEventListener('click', (event) => {
  if (frozen) return;
  const gained = click(state, performance.now());
  if (!gained) return;
  const box = $('arena').getBoundingClientRect();
  // У клика с клавиатуры нет координат — показываем число в центре.
  const x = event.detail ? event.clientX - box.left : box.width / 2;
  const y = event.detail ? event.clientY - box.top : box.height / 2;
  floatText(`+${formatNumber(gained, { decimals: true })}`, x, y);
  network.pulse(motion());
  play('click');
  awardAchievements();
  render();
});

$('burst').addEventListener('click', () => {
  let reward = null;
  act(() => (reward = catchBurst(state, rng)), 'burst');
  if (!reward) return;
  if (reward.kind === 'instant') toast('Всплеск пойман', `Сразу +${formatNumber(reward.amount)} данных`);
  else {
    const mult = formatNumber(reward.mult, { decimals: true });
    toast('Всплеск пойман', `${reward.kind === 'prod' ? 'Доход' : 'Клик'} ×${mult} на ${reward.duration} секунд`);
  }
});

$('train').addEventListener('click', () => {
  if (training.active || !act(() => train(state), 'train')) return;
  training.start(state.epoch);
});

$('train-auto').addEventListener('click', () => {
  if (training.active || !act(() => train(state), 'train')) return;
  if (state.won) showVictory(state);
  else toast(`Обучена модель: ${EPOCHS[state.epoch].name}`, EPOCHS[state.epoch].note);
  $('train-click').focus();
});

$('prestige').addEventListener('click', () => {
  if (training.active || $('prestige').getAttribute('aria-disabled') === 'true') return;
  confirmPrestige(state, () => {
    if (act(() => prestige(state, rng), 'train')) views.reset();
  });
});

function replaceState(next) {
  training.cancel();
  state = next;
  last = Date.now();
  views.reset();
  save();
  render();
}

$('open-skills').addEventListener('click', () => showSkills(() => state,
  (id) => act(() => buySkill(state, id), 'buy')));
$('open-endings').addEventListener('click', () => showEndings(state));
$('open-achievements').addEventListener('click', () => showAchievements(state));
$('open-stats').addEventListener('click', () => showStats(state));
$('open-settings').addEventListener('click', () => showSettings({
  settings: state.settings,
  onChange: (key, value) => {
    state.settings[key] = value;
    save();
    render();
  },
  onExport: () => exportSave(state, Date.now()),
  onImport: (text) => {
    const result = importSave(text);
    if (result.ok) {
      replaceState(result.state);
      toast('Прогресс загружен', EPOCHS[state.epoch].name);
    }
    return result;
  },
  onReset: () => {
    replaceState(createState(rng));
    toast('Новая игра', 'Всё начинается с одного нейрона.');
  },
}));

function freeze() {
  if (frozen) return;
  frozen = true;
  training.cancel();
  showBlocking('Игра открыта в другой вкладке',
    'Эта вкладка остановлена, чтобы не затереть прогресс. Закройте её или перезагрузите, чтобы продолжить здесь.',
    'Продолжить здесь', () => location.reload());
}

window.addEventListener('storage', (event) => {
  if (event.key === TAB_KEY && event.newValue && event.newValue !== tabId) freeze();
});

const flush = () => {
  advance();
  save();
};
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush();
});

let previousFrame = performance.now();
let sinceRender = 0;

function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - previousFrame) / 1000));
  previousFrame = now;
  sinceRender += dt;
  advance();
  if (sinceRender >= 0.1) {
    news(sinceRender, state.epoch);
    sinceRender = 0;
    awardAchievements();
    render();
  }
  const activity = Math.min(1, Math.log10(1 + productionPerSecond(state)) / 8);
  network.frame(dt, motion(), activity);
  requestAnimationFrame(frame);
}

// В фоновой вкладке кадры не приходят, поэтому доход считается и по таймеру.
setInterval(advance, 1000);
setInterval(save, AUTOSAVE_MS);

news(0, state.epoch);
render();
requestAnimationFrame(frame);
