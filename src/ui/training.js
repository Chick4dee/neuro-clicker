// Окно ручного обучения: график ошибок, ручка скорости и кнопка остановки.
import { EPOCHS, QUALITY_BONUS, TRAINING } from '../core/config.js';
import {
  createTraining, pace, quality, setRate, stepTraining, stopTraining,
} from '../core/training.js';
import { $, setText } from './dom.js';

const ADVICE = {
  slow: 'Учится медленно: скорость можно прибавить.',
  good: 'Скорость в самый раз.',
  fast: 'Многовато: убавьте скорость.',
  diverging: 'Ошибка растёт! Срочно убавьте скорость.',
};

const percent = (q) => Math.round(q * 100);

export function createTrainingView({ rng, onFinish }) {
  const panel = $('training');
  const canvas = $('training-chart');
  const ctx = canvas.getContext('2d');
  const slider = $('training-rate');
  const stop = $('training-stop');
  let session = null;
  let epoch = 0;
  let frameId = 0;
  let previous = 0;
  let wobble = [];

  function draw() {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const { width, height } = box;
    const x = (time) => 4 + (time / TRAINING.maxSeconds) * (width - 8);
    const y = (error) => height - 6 - (Math.min(1.2, error) / 1.2) * (height - 12);

    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const line = 6 + (i * (height - 12)) / 4;
      ctx.moveTo(0, line);
      ctx.lineTo(width, line);
    }
    for (let t = 5; t < TRAINING.maxSeconds; t += 5) {
      ctx.moveTo(x(t), 0);
      ctx.lineTo(x(t), height);
    }
    ctx.stroke();

    const curve = (key, color, thickness, dash) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.setLineDash(dash);
      ctx.beginPath();
      session.history.forEach((p, i) => {
        // Лёгкая дрожь, как у настоящих кривых; на оценку не влияет.
        const noisy = p[key] + (wobble[i] ?? 0) * (key === 'validation' ? 0.012 : 0.007);
        if (i) ctx.lineTo(x(p.time), y(noisy));
        else ctx.moveTo(x(p.time), y(noisy));
      });
      ctx.stroke();
      ctx.setLineDash([]);
    };
    curve('train', '#a2a897', 2, [5, 4]);
    curve('validation', '#ffab1f', 3, []);
  }

  function describe() {
    const q = quality(session);
    if (!session.done) {
      setText($('training-advice'), ADVICE[pace(session)]);
      setText($('training-score'),
        `Если остановить сейчас: качество ${percent(q)} %, доход +${percent(q * QUALITY_BONUS)} %`);
    } else {
      setText($('training-advice'), session.diverged
        ? 'Обучение разошлось. Модель работает, но без бонуса.'
        : 'Обучение остановлено.');
      setText($('training-score'),
        `Качество ${percent(q)} %, доход +${percent(q * QUALITY_BONUS)} % до следующей модели`);
    }
    setText($('training-time'), `${Math.max(0, Math.ceil(TRAINING.maxSeconds - session.time))} с`);
  }

  function finish() {
    cancelAnimationFrame(frameId);
    slider.disabled = true;
    stop.textContent = 'Вернуться к сети';
    describe();
    draw();
    onFinish(epoch, quality(session));
  }

  function frame(now) {
    // Потолок шага: после паузы в фоне обучение не должно перепрыгнуть вперёд.
    const dt = Math.min(0.25, Math.max(0, (now - previous) / 1000));
    previous = now;
    stepTraining(session, dt);
    while (wobble.length < session.history.length) wobble.push(Math.random() * 2 - 1);
    if (session.done) {
      finish();
      return;
    }
    describe();
    draw();
    frameId = requestAnimationFrame(frame);
  }

  function close() {
    cancelAnimationFrame(frameId);
    session = null;
    panel.hidden = true;
    document.body.classList.remove('is-training');
  }

  slider.addEventListener('input', () => {
    if (!session) return;
    setRate(session, slider.value / 100);
    setText($('training-rate-value'), `${slider.value} %`);
  });
  stop.addEventListener('click', () => {
    if (!session) return;
    if (session.done) {
      close();
      $('train-click').focus();
      return;
    }
    stopTraining(session);
    finish();
  });

  return {
    get active() {
      return session !== null;
    },
    start(newEpoch) {
      epoch = newEpoch;
      session = createTraining(rng);
      wobble = [0];
      slider.disabled = false;
      slider.value = String(Math.round(session.rate * 100));
      setText($('training-rate-value'), `${slider.value} %`);
      setText($('training-title'), `Обучается: ${EPOCHS[epoch].name}`);
      stop.textContent = 'Остановить обучение';
      panel.hidden = false;
      document.body.classList.add('is-training');
      describe();
      draw();
      panel.scrollIntoView({ block: 'nearest' });
      slider.focus();
      previous = performance.now();
      frameId = requestAnimationFrame(frame);
    },
    /** Прерывает без бонуса: сменилось сохранение или игра остановлена. */
    cancel: close,
  };
}
