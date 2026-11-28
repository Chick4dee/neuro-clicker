// Соединяет ядро, интерфейс и хранилище; ведёт игровой цикл.
import { AWAY_GAP_SECONDS, EPOCHS } from './core/config.js';
import { createState } from './core/state.js';
import { buyGenerator, buyUpgrade, catchBurst, click, prestige, train } from './core/commands.js';
import { applyOffline, tick } from './core/tick.js';
import { checkAchievements } from './core/achievements.js';
import { productionPerSecond } from './core/economy.js';
import { deserialize, exportSave, importSave, serialize } from './core/save.js';
import { formatNumber } from './core/format.js';
import { $ } from './ui/dom.js';
import { createNetwork } from './ui/network.js';
import { createShop } from './ui/shop.js';
import { createHud } from './ui/hud.js';
import { createSound } from './ui/sound.js';
import { createNews } from './ui/news.js';
import { floatText, toast } from './ui/effects.js';
import {
  confirmPrestige, initDialogs, showAchievements, showBlocking, showMessage, showOffline,
  showSettings, showStats, showVictory,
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
});

function render() {
  document.body.classList.toggle('still', !motion());
  network.setEpoch(state.epoch);
  hud();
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
    tick(state, dt, rng);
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
  else toast('Всплеск пойман', `${reward.kind === 'prod' ? 'Доход' : 'Клик'} ×${reward.mult} на ${reward.duration} секунд`);
});

$('train').addEventListener('click', () => {
  if (!act(() => train(state), 'train')) return;
  if (state.won) showVictory(state);
  else toast(`Обучена модель: ${EPOCHS[state.epoch].name}`, EPOCHS[state.epoch].note);
});

$('prestige').addEventListener('click', () => {
  if ($('prestige').getAttribute('aria-disabled') === 'true') return;
  confirmPrestige(state, () => act(() => prestige(state, rng), 'train'));
});

function replaceState(next) {
  state = next;
  last = Date.now();
  save();
  render();
}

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
