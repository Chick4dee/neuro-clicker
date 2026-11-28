// Ламповая панель сети: узлы-лампы, провода и бегущие по ним сигналы.
import { EPOCHS } from '../core/config.js';

const MAX_PULSES = 120;
const LAMP = '#ffab1f';
const WIRE = '#9aa092';
const SOCKET = '#2b2e27';

export function createNetwork(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let epoch = -1;
  let layers = [];
  let pulses = [];
  let grow = 1;
  let ambient = 0;
  let dirty = true;

  function layout() {
    const spec = EPOCHS[epoch].layers;
    const biggest = Math.max(...spec);
    const padX = Math.max(26, width * 0.1);
    const padY = 26;
    const stepY = Math.min(58, (height - padY * 2) / Math.max(1, biggest - 1));
    const spanX = Math.min(width - padX * 2, (spec.length - 1) * 190);
    const radius = Math.max(3.5, Math.min(15, stepY * 0.3));
    layers = spec.map((count, i) => Array.from({ length: count }, (_, j) => ({
      x: width / 2 - spanX / 2 + (spec.length > 1 ? (spanX * i) / (spec.length - 1) : 0),
      y: height / 2 + (j - (count - 1) / 2) * stepY,
      r: radius,
      glow: layers[i]?.[j]?.glow ?? 0,
    })));
    dirty = true;
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (epoch >= 0) layout();
  }
  new ResizeObserver(resize).observe(canvas);

  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  function fire(speed = 3.2) {
    if (pulses.length >= MAX_PULSES || layers.length < 2) return;
    const path = layers.map(pick);
    path[0].glow = 1;
    pulses.push({ path, at: 0, speed });
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 1;
    ctx.globalAlpha = (layers.flat().length > 40 ? 0.13 : 0.34) * grow;
    ctx.strokeStyle = WIRE;
    ctx.beginPath();
    for (let i = 1; i < layers.length; i++) {
      for (const a of layers[i - 1]) {
        for (const b of layers[i]) {
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(a.x + (b.x - a.x) * grow, a.y + (b.y - a.y) * grow);
        }
      }
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    for (const p of pulses) {
      const i = Math.floor(p.at);
      const [a, b] = [p.path[i], p.path[i + 1]];
      if (!b) continue;
      const t = p.at - i;
      const tail = Math.max(0, t - 0.28);
      ctx.strokeStyle = LAMP;
      ctx.lineCap = 'round';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x + (b.x - a.x) * tail, a.y + (b.y - a.y) * tail);
      ctx.lineTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      ctx.stroke();
    }

    for (const node of layers.flat()) {
      if (node.glow > 0.02) {
        ctx.globalAlpha = node.glow * 0.28;
        ctx.fillStyle = LAMP;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.r * (1.4 + node.glow), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = node.glow > 0.35 ? LAMP : SOCKET;
      ctx.strokeStyle = WIRE;
      ctx.lineWidth = Math.max(1.5, node.r * 0.22);
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.r * grow, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Блик на стекле лампы.
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(node.x - node.r * 0.32, node.y - node.r * 0.32, node.r * 0.2 * grow, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return {
    setEpoch(value) {
      if (value === epoch) return;
      dirty = true;
      grow = epoch === -1 ? 1 : 0;
      epoch = value;
      layers = [];
      pulses = [];
      if (width) layout();
    },
    /** Отклик на клик: импульс через всю сеть. */
    pulse(motion) {
      if (motion) fire();
      else if (layers.length) pick(layers.flat()).glow = 1;
      dirty = true;
    },
    /** @param {number} activity 0…1 — насколько часто сеть «думает» сама */
    frame(dt, motion, activity) {
      if (!width || epoch < 0) return;
      if (!motion) {
        if (grow < 1 || pulses.length) dirty = true;
        grow = 1;
        pulses = [];
        for (const node of layers.flat()) {
          if (node.glow > 0) {
            node.glow = Math.max(0, node.glow - dt * 4);
            dirty = true;
          }
        }
        if (dirty) draw();
        dirty = false;
        return;
      }
      grow = Math.min(1, grow + dt * 1.2);
      ambient += dt * activity * 8;
      while (ambient >= 1) {
        ambient--;
        fire(1.6);
      }
      for (const node of layers.flat()) node.glow = Math.max(0, node.glow - dt * 2.2);
      for (const p of pulses) {
        const before = Math.floor(p.at);
        p.at += dt * p.speed;
        const after = Math.floor(p.at);
        if (after > before && p.path[after]) p.path[after].glow = 1;
      }
      pulses = pulses.filter((p) => p.at < p.path.length - 1);
      draw();
    },
  };
}
