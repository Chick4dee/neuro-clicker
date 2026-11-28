// Звуки синтезируются на месте, без файлов.
const TUNES = {
  click: { notes: [660], length: 0.05, volume: 0.035, jitter: 0.12 },
  buy: { notes: [440, 660], length: 0.07, volume: 0.05 },
  train: { notes: [392, 523, 659, 784], length: 0.14, volume: 0.07 },
  burst: { notes: [880, 1175, 1568], length: 0.08, volume: 0.06 },
  achievement: { notes: [587, 880], length: 0.12, volume: 0.05 },
};

export function createSound(isEnabled) {
  let audio = null;
  return function play(name) {
    if (!isEnabled()) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    // Браузер разрешает звук только после действия игрока.
    if (!audio) {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      audio = new Context();
    }
    if (audio.state === 'suspended') audio.resume();
    const { notes, length, volume, jitter = 0 } = TUNES[name];
    notes.forEach((note, i) => {
      const start = audio.currentTime + i * length * 0.8;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'triangle';
      osc.frequency.value = note * (1 + (Math.random() - 0.5) * jitter);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start + length);
    });
  };
}
