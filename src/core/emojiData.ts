export interface EmojiCategory {
  id: string;
  label: string;
  items: { char: string; keywords: string }[];
}

export const QUICK_REACTIONS = ['👍', '🔥', '😂', '👀', '❤️', '🚀'];

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'faces',
    label: 'Эмоции',
    items: [
      { char: '😀', keywords: 'улыбка смех smile happy' },
      { char: '😂', keywords: 'слезы смех lol haha' },
      { char: '🥹', keywords: 'мило трогательно' },
      { char: '😎', keywords: 'круто очки cool' },
      { char: '🤔', keywords: 'думаю hmm think' },
      { char: '🫡', keywords: 'честь понял salute' },
      { char: '🤯', keywords: 'шок мозг mindblown' },
      { char: '😴', keywords: 'сон спать sleep' },
      { char: '😡', keywords: 'злость angry' },
      { char: '🥳', keywords: 'праздник party' },
      { char: '😭', keywords: 'плач cry' },
      { char: '🤝', keywords: 'рукопожатие deal' },
    ],
  },
  {
    id: 'gestures',
    label: 'Жесты',
    items: [
      { char: '👍', keywords: 'лайк ок like thumbs' },
      { char: '👎', keywords: 'дизлайк нет dislike' },
      { char: '👏', keywords: 'аплодисменты clap' },
      { char: '🙏', keywords: 'спасибо пожалуйста pray' },
      { char: '💪', keywords: 'сила мощь muscle' },
      { char: '✌️', keywords: 'победа peace' },
      { char: '👀', keywords: 'смотрю глаза eyes' },
      { char: '🫶', keywords: 'сердце руки love' },
    ],
  },
  {
    id: 'tech',
    label: 'Игры и сеть',
    items: [
      { char: '🎮', keywords: 'игры геймпад game' },
      { char: '🖥️', keywords: 'экран пк стрим pc monitor' },
      { char: '🎧', keywords: 'наушники звук голос audio' },
      { char: '🎙️', keywords: 'микрофон голос mic' },
      { char: '📡', keywords: 'сеть сигнал p2p network' },
      { char: '🔐', keywords: 'шифрование замок e2ee lock' },
      { char: '⚡', keywords: 'быстро молния fast' },
      { char: '🚀', keywords: 'ракета запуск rocket' },
      { char: '🐛', keywords: 'баг жук bug' },
      { char: '🛠️', keywords: 'инструменты фикс tools' },
      { char: '📁', keywords: 'файл папка file' },
      { char: '🐊', keywords: 'аллигатор крокодил alligator' },
    ],
  },
  {
    id: 'symbols',
    label: 'Символы',
    items: [
      { char: '❤️', keywords: 'сердце любовь heart' },
      { char: '🔥', keywords: 'огонь топ fire' },
      { char: '✅', keywords: 'готово галочка check' },
      { char: '❌', keywords: 'ошибка крест error' },
      { char: '⚠️', keywords: 'предупреждение warning' },
      { char: '📌', keywords: 'закрепить пин pin' },
      { char: '💡', keywords: 'идея лампа idea' },
      { char: '🏆', keywords: 'кубок победа win' },
    ],
  },
];
