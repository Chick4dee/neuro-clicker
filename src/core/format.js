const UNITS = ['', 'тыс', 'млн', 'млрд', 'трлн', 'квдрлн', 'квнтлн', 'скстлн'];

/** 1234567 → «1,23 млн». Дробная часть у малых чисел только при decimals. */
export function formatNumber(value, { decimals = false } = {}) {
  if (!Number.isFinite(value)) return '∞';
  if (value < 1000) {
    const digits = decimals && value < 100 && !Number.isInteger(value) ? 1 : 0;
    const factor = 10 ** digits;
    return (Math.floor(value * factor + 1e-9) / factor).toString().replace('.', ',');
  }
  let unit = Math.floor(Math.log10(value) / 3);
  if (unit >= UNITS.length) return value.toExponential(2).replace('.', ',');
  const scaled = value / 1000 ** unit;
  const digits = scaled < 10 ? 2 : scaled < 100 ? 1 : 0;
  const factor = 10 ** digits;
  const text = (Math.floor(scaled * factor + 1e-9) / factor).toFixed(digits);
  return `${text.replace('.', ',')} ${UNITS[unit]}`;
}

/** plural(51, ['вес', 'веса', 'весов']) → «вес». Для сокращённых чисел — родительный множественный. */
export function plural(value, [one, few, many]) {
  if (value >= 1000) return many;
  const tens = value % 100;
  const ones = value % 10;
  if (ones === 1 && tens !== 11) return one;
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return few;
  return many;
}

export const formatWeights = (value) =>
  `${formatNumber(value)} ${plural(value, ['вес', 'веса', 'весов'])}`;

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return 'очень долго';
  const total = Math.max(0, Math.ceil(seconds));
  const days = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (days) return `${days} д ${h} ч`;
  if (h) return `${h} ч ${m} мин`;
  if (m) return `${m} мин ${s} с`;
  return `${s} с`;
}
