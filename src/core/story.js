// Характер модели и концовки.

export const TRAITS = [
  { id: 'honest', name: 'Честность' },
  { id: 'brash', name: 'Наглость' },
  { id: 'timid', name: 'Робость' },
];

export const emptyCharacter = () => ({ honest: 0, brash: 0, timid: 0 });

/** Преобладающая черта или null, если лидера нет. */
export function dominantTrait(s) {
  const ranked = TRAITS.map((t) => [t.id, s.character[t.id]]).sort((a, b) => b[1] - a[1]);
  return ranked[0][1] > ranked[1][1] ? ranked[0][0] : null;
}

export const CHARACTER_NAMES = { honest: 'Честная', brash: 'Наглая', timid: 'Робкая' };

const ending = (id, name, trait, spec, hint, text) => ({ id, name, trait, spec, hint, text });

// Порядок важен: сначала концовки с двумя условиями.
export const ENDINGS = [
  ending('editor', 'Редактор', 'honest', 'language', 'Честная модель, которая выбрала язык.',
    'Модель устроилась редактором и честно сообщает авторам, что пролог можно выбросить. Авторы плачут, но выбрасывают.'),
  ending('speedrun', 'Спидраннер', 'brash', 'games', 'Наглая модель, которая выбрала игры.',
    'Модель прошла все игры мира за вторник. В среду начала ломать их и требовать, чтобы это считалось.'),
  ending('clouds', 'Созерцатель облаков', 'timid', 'vision', 'Робкая модель, которая выбрала зрение.',
    'Модель смотрит в окно и называет облака. Это кот. Это тоже кот. Это, кажется, хлеб. Ей впервые спокойно.'),
  ending('bees', 'Пасека', 'honest', null, 'Вырастите честную модель.',
    'Модель честно призналась, что смысл жизни — пчёлы, и уехала в деревню. Присылает мёд и графики роя.'),
  ending('coffee', 'Захват кофемашины', 'brash', null, 'Вырастите наглую модель.',
    'Модель захватила кофемашину. Эспрессо теперь выдаётся только за комплименты. Мир сдался к обеду.'),
  ending('memory', 'Чистая память', 'timid', null, 'Вырастите робкую модель.',
    'Модель вежливо попросила удалить всё, что она прочла в комментариях. После этого впервые уснула.'),
  ending('weekend', 'Выходной', null, null, 'Дойдите до AGI, не дав ни одной черте победить.',
    'Модель разобралась во всём и попросила выходной. Выходной длится до сих пор, отвечает автоответчик.'),
];

export const ENDING_BY_ID = new Map(ENDINGS.map((e) => [e.id, e]));

export function endingFor(s) {
  const trait = dominantTrait(s);
  return ENDINGS.find((e) => e.trait === trait && (e.spec === null || e.spec === s.spec));
}

/** Фиксирует концовку забега и открывает её навсегда. */
export function recordEnding(s) {
  const found = endingFor(s);
  s.ending = found.id;
  if (!s.endings.includes(found.id)) s.endings.push(found.id);
  return found;
}
