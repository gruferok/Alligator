export interface AppIconPreset {
  id: string;
  name: string;
  bgStyle: string;
  fgColor: string;
  pattern?: 'circuit' | 'halftone' | 'stars' | 'sakura' | 'prism' | 'camo';
  badge?: string;
}

export const APP_ICON_PRESETS: AppIconPreset[] = [
  {
    id: 'alligator_emerald',
    name: 'Alligator Классик',
    bgStyle: 'linear-gradient(135deg, #16a34a 0%, #14532d 100%)',
    fgColor: '#ffffff',
  },
  {
    id: 'discord_indigo',
    name: 'Индиго Неон',
    bgStyle: 'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)',
    fgColor: '#ffffff',
  },
  {
    id: 'obsidian_stealth',
    name: 'Стелс Обсидиан',
    bgStyle: 'linear-gradient(135deg, #18181b 0%, #09090b 100%)',
    fgColor: '#f4f4f5',
  },
  {
    id: 'manga_halftone',
    name: 'Манга Вспышка',
    bgStyle: 'radial-gradient(circle at center, #ffffff 30%, #d4d4d8 100%)',
    fgColor: '#111827',
    pattern: 'halftone',
  },
  {
    id: 'frost_white',
    name: 'Матовый Лёд',
    bgStyle: 'linear-gradient(135deg, #f4f4f5 0%, #d4d4d8 100%)',
    fgColor: '#18181b',
  },
  {
    id: 'holo_prism',
    name: 'Голограмма',
    bgStyle: 'linear-gradient(135deg, #a5f3fc 0%, #f0abfc 50%, #fde68a 100%)',
    fgColor: '#1e1b4b',
    pattern: 'prism',
  },
  {
    id: 'circuit_matrix',
    name: 'Кибер-плата',
    bgStyle: 'linear-gradient(135deg, #064e3b 0%, #022c22 100%)',
    fgColor: '#4ade80',
    pattern: 'circuit',
  },
  {
    id: 'synthwave',
    name: 'Ретровейв 84',
    bgStyle: 'linear-gradient(180deg, #facc15 0%, #ec4899 55%, #3b0764 100%)',
    fgColor: '#ffffff',
  },
  {
    id: 'deep_cosmos',
    name: 'Глубокий Космос',
    bgStyle: 'radial-gradient(circle at 30% 30%, #312e81 0%, #090d16 100%)',
    fgColor: '#e0e7ff',
    pattern: 'stars',
  },
  {
    id: 'cyber_glow',
    name: 'Кристалл RGB',
    bgStyle: 'linear-gradient(135deg, #38bdf8 0%, #818cf8 50%, #c084fc 100%)',
    fgColor: '#ffffff',
  },
  {
    id: 'sakura_bloom',
    name: 'Сакура',
    bgStyle: 'linear-gradient(135deg, #93c5fd 0%, #f9a8d4 100%)',
    fgColor: '#ffffff',
    pattern: 'sakura',
  },
  {
    id: 'forest_camo',
    name: 'Тактический',
    bgStyle: 'linear-gradient(135deg, #4d7c0f 0%, #3f6212 50%, #1c1917 100%)',
    fgColor: '#fef9c3',
    pattern: 'camo',
  },
  {
    id: 'magma_core',
    name: 'Магма',
    bgStyle: 'linear-gradient(135deg, #f97316 0%, #b91c1c 60%, #18181b 100%)',
    fgColor: '#ffffff',
  },
  {
    id: 'aurora_wave',
    name: 'Северное сияние',
    bgStyle: 'linear-gradient(135deg, #10b981 0%, #06b6d4 50%, #6366f1 100%)',
    fgColor: '#ffffff',
  },
];

export interface GradientThemeSwatch {
  id: string;
  name: string;
  swatchGradient: string;
  clientOverlay: string;
  recommendedAccent: string;
  isDark: boolean;
}

export const GRADIENT_THEME_SWATCHES: GradientThemeSwatch[] = [
  {
    id: 'none',
    name: 'Стандарт (без градиента)',
    swatchGradient: 'linear-gradient(135deg, #27272a 0%, #18181b 100%)',
    clientOverlay: 'none',
    recommendedAccent: '#22c55e',
    isDark: true,
  },
  {
    id: 'mint_breeze',
    name: 'Мятный бриз',
    swatchGradient: 'linear-gradient(135deg, #064e3b 0%, #115e59 55%, #0f172a 100%)',
    clientOverlay:
      'radial-gradient(circle at 18% 15%, rgba(52, 211, 153, 0.16), transparent 45%), radial-gradient(circle at 85% 80%, rgba(20, 184, 166, 0.12), transparent 50%)',
    recommendedAccent: '#34d399',
    isDark: true,
  },
  {
    id: 'cyber_neon',
    name: 'Киберпанк Неон',
    swatchGradient: 'linear-gradient(135deg, #ec4899 0%, #6366f1 55%, #0ea5e9 100%)',
    clientOverlay:
      'radial-gradient(circle at 15% 12%, rgba(236, 72, 153, 0.18), transparent 45%), radial-gradient(circle at 82% 88%, rgba(56, 189, 248, 0.18), transparent 50%)',
    recommendedAccent: '#f472b6',
    isDark: true,
  },
  {
    id: 'crimson_noir',
    name: 'Багровый Нуар',
    swatchGradient: 'linear-gradient(135deg, #7f1d1d 0%, #1c1917 65%, #09090b 100%)',
    clientOverlay:
      'radial-gradient(circle at 20% 20%, rgba(220, 38, 38, 0.2), transparent 48%), radial-gradient(circle at 90% 90%, rgba(127, 29, 29, 0.14), transparent 50%)',
    recommendedAccent: '#ef4444',
    isDark: true,
  },
  {
    id: 'midnight_indigo',
    name: 'Ночной Индиго',
    swatchGradient: 'linear-gradient(135deg, #1e1b4b 0%, #0f172a 70%, #020617 100%)',
    clientOverlay:
      'radial-gradient(circle at 25% 10%, rgba(99, 102, 241, 0.2), transparent 50%), radial-gradient(circle at 80% 85%, rgba(59, 130, 246, 0.15), transparent 50%)',
    recommendedAccent: '#818cf8',
    isDark: true,
  },
  {
    id: 'sunset_dusk',
    name: 'Закат над городом',
    swatchGradient: 'linear-gradient(135deg, #9333ea 0%, #ea580c 55%, #facc15 100%)',
    clientOverlay:
      'radial-gradient(circle at 20% 15%, rgba(249, 115, 22, 0.18), transparent 45%), radial-gradient(circle at 85% 85%, rgba(168, 85, 247, 0.16), transparent 50%)',
    recommendedAccent: '#f59e0b',
    isDark: true,
  },
  {
    id: 'aurora_borealis',
    name: 'Северное сияние',
    swatchGradient: 'linear-gradient(135deg, #065f46 0%, #0891b2 50%, #1e1b4b 100%)',
    clientOverlay:
      'radial-gradient(circle at 15% 20%, rgba(16, 185, 129, 0.17), transparent 48%), radial-gradient(circle at 85% 75%, rgba(6, 182, 212, 0.16), transparent 52%)',
    recommendedAccent: '#06b6d4',
    isDark: true,
  },
  {
    id: 'amber_coffee',
    name: 'Тёплый Янтарь',
    swatchGradient: 'linear-gradient(135deg, #451a03 0%, #292524 65%, #18181b 100%)',
    clientOverlay:
      'radial-gradient(circle at 20% 25%, rgba(217, 119, 6, 0.16), transparent 50%)',
    recommendedAccent: '#f59e0b',
    isDark: true,
  },
  {
    id: 'arctic_slate',
    name: 'Арктический шифер',
    swatchGradient: 'linear-gradient(135deg, #334155 0%, #1e293b 60%, #0f172a 100%)',
    clientOverlay:
      'radial-gradient(circle at 75% 15%, rgba(148, 163, 184, 0.15), transparent 50%)',
    recommendedAccent: '#38bdf8',
    isDark: true,
  },
  {
    id: 'emerald_forest',
    name: 'Хвойный лес',
    swatchGradient: 'linear-gradient(135deg, #14532d 0%, #064e3b 50%, #022c22 100%)',
    clientOverlay:
      'radial-gradient(circle at 25% 20%, rgba(34, 197, 94, 0.18), transparent 48%)',
    recommendedAccent: '#22c55e',
    isDark: true,
  },
  {
    id: 'deep_ocean',
    name: 'Марианская впадина',
    swatchGradient: 'linear-gradient(135deg, #0c4a6e 0%, #1e3a8a 60%, #090d16 100%)',
    clientOverlay:
      'radial-gradient(circle at 80% 20%, rgba(14, 165, 233, 0.18), transparent 48%)',
    recommendedAccent: '#0ea5e9',
    isDark: true,
  },
  {
    id: 'amethyst_haze',
    name: 'Аметист',
    swatchGradient: 'linear-gradient(135deg, #581c87 0%, #312e81 60%, #111827 100%)',
    clientOverlay:
      'radial-gradient(circle at 20% 80%, rgba(192, 132, 252, 0.17), transparent 50%)',
    recommendedAccent: '#a855f7',
    isDark: true,
  },
];

export interface RegisteredGameEntry {
  id: string;
  name: string;
  exe: string;
  category: 'game' | 'app';
  verifiedOverlay: boolean;
}

export const DEFAULT_REGISTERED_GAMES: RegisteredGameEntry[] = [
  { id: 'cs2', name: 'Counter-Strike 2', exe: 'cs2.exe', category: 'game', verifiedOverlay: true },
  { id: 'dota2', name: 'Dota 2', exe: 'dota2.exe', category: 'game', verifiedOverlay: true },
  { id: 'rust', name: 'Rust', exe: 'RustClient.exe', category: 'game', verifiedOverlay: true },
  { id: 'valorant', name: 'VALORANT', exe: 'VALORANT-Win64-Shipping.exe', category: 'game', verifiedOverlay: true },
  { id: 'cyberpunk', name: 'Cyberpunk 2077', exe: 'Cyberpunk2077.exe', category: 'game', verifiedOverlay: true },
  { id: 'minecraft', name: 'Minecraft', exe: 'javaw.exe', category: 'game', verifiedOverlay: true },
  { id: 'vscode', name: 'Visual Studio Code', exe: 'Code.exe', category: 'app', verifiedOverlay: false },
  { id: 'obs', name: 'OBS Studio', exe: 'obs64.exe', category: 'app', verifiedOverlay: false },
];

export interface ActiveGameActivity {
  name: string;
  exe: string;
  startedAtMs: number;
}
