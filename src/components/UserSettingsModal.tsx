import React, { useEffect, useState } from 'react';
import {
  X,
  Volume2,
  Palette,
  User,
  Mic,
  MonitorUp,
  Play,
  Sparkles,
  Gamepad2,
  ShieldCheck,
  KeyRound,
  Crown,
  Plus,
  Trash2,
  Check,
  BarChart3,
  Upload,
  RotateCcw,
  Share2,
} from 'lucide-react';
import type { ThemePreset, UiCustomization } from '../hooks/useP2PMesh';
import type { VoiceDspTelemetry, NoiseSuppressionMode } from '../core/voiceDsp';
import {
  APP_ICON_PRESETS,
  GRADIENT_THEME_SWATCHES,
} from '../core/customizationCatalog';
import { AppLogoBadge } from './AppLogoBadge';
import { soundEngine, type SoundEventName } from '../core/soundEngine';
import {
  computeFunStats,
  DEFAULT_USAGE_STATS,
  formatDurationHms,
  formatHoursText,
  type UsageStatsData,
} from '../core/usageStats';

interface UserSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  identity: { peerId: string; displayName: string; signingAlg: string } | null;
  isCreator?: boolean;
  onUpdateDisplayName: (name: string) => void;
  onExportAccountBackup: () => Promise<string>;
  onImportAccountBackup: (token: string) => Promise<boolean>;
  uiConfig: UiCustomization;
  onUpdateUiConfig: React.Dispatch<React.SetStateAction<UiCustomization>>;
  localMicLevel: number;
  dspTelemetry: VoiceDspTelemetry;
  onOpenStreamStudio: () => void;
  usageStats?: UsageStatsData;
  crdtAuthoredMessages?: number;
  crdtAuthoredChars?: number;
  onShareStatsToChat?: (summaryText: string) => void;
  onResetUsageStats?: () => void;
}

type SettingsTab =
  | 'profile'
  | 'appearance'
  | 'appicon'
  | 'voice'
  | 'games'
  | 'stats'
  | 'streaming';

const THEME_OPTIONS: { id: ThemePreset; name: string; preview: string }[] = [
  { id: 'obsidian', name: 'Графит (Obsidian)', preview: '#232428' },
  { id: 'amoled', name: 'Полночь (AMOLED)', preview: '#09090b' },
  { id: 'alligator', name: 'Лесной (Alligator)', preview: '#14241d' },
  { id: 'nord', name: 'Северный (Nord)', preview: '#2e3440' },
  { id: 'paper', name: 'Светлая (Paper)', preview: '#fafaf8' },
];

const ACCENT_SWATCHES = [
  '#22c55e',
  '#3b82f6',
  '#a855f7',
  '#f59e0b',
  '#ef4444',
  '#06b6d4',
];
const AVATAR_SWATCHES = [
  '#166534',
  '#1d4ed8',
  '#7e22ce',
  '#b45309',
  '#be123c',
  '#0f766e',
];

const NOISE_MODES: {
  id: NoiseSuppressionMode;
  title: string;
  subtitle: string;
  badge: string;
}[] = [
  {
    id: 'rnnoise',
    title: 'RNNoise AI (Рекомендуется)',
    subtitle: 'Нейро-спектральный фильтр: убирает механическую клавиатуру и шум кулеров ПК без искажения голоса',
    badge: 'Баланс',
  },
  {
    id: 'krisp_max',
    title: 'Krisp Max (Агрессивный)',
    subtitle: 'Максимальное подавление фонового шума, кликов и речи на заднем плане до -34 дБ',
    badge: 'Ультра',
  },
  {
    id: 'standard',
    title: 'Стандартный WebRTC',
    subtitle: 'Базовое системное шумоподавление с минимальной задержкой CPU',
    badge: 'Лёгкий',
  },
  {
    id: 'studio',
    title: 'Студия (Без фильтров)',
    subtitle: 'Чистый необработанный звук для внешних аудиоинтерфейсов и музыки',
    badge: 'RAW',
  },
];

export const UserSettingsModal: React.FC<UserSettingsModalProps> = ({
  isOpen,
  onClose,
  identity,
  isCreator = false,
  onUpdateDisplayName,
  onExportAccountBackup,
  onImportAccountBackup,
  uiConfig,
  onUpdateUiConfig,
  localMicLevel,
  dspTelemetry,
  onOpenStreamStudio,
  usageStats = DEFAULT_USAGE_STATS,
  crdtAuthoredMessages = 0,
  crdtAuthoredChars = 0,
  onShareStatsToChat,
  onResetUsageStats,
}) => {
  const [tab, setTab] = useState<SettingsTab>('appearance');
  const [nameDraft, setNameDraft] = useState(identity?.displayName ?? '');
  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [backupToken, setBackupToken] = useState('');
  const [importInput, setImportInput] = useState('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [newGameName, setNewGameName] = useState('');
  const [newGameExe, setNewGameExe] = useState('');
  const [customEventSounds, setCustomEventSounds] = useState(() =>
    soundEngine.getCustomEventSounds()
  );
  const [soundUploadNote, setSoundUploadNote] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(identity?.displayName ?? '');
  }, [identity?.displayName]);

  useEffect(() => {
    if (!isOpen || !navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((devs) => {
        setAudioInputs(devs.filter((d) => d.kind === 'audioinput'));
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const selectedIcon =
    APP_ICON_PRESETS.find((p) => p.id === uiConfig.appIconId) ??
    APP_ICON_PRESETS[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Настройки клиента"
    >
      <div
        className="w-full max-w-5xl h-[86vh] max-h-[760px] rounded-xl border overflow-hidden flex flex-col md:flex-row shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-main)',
          color: 'var(--text-primary)',
          borderColor: 'var(--border-subtle)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Settings Left Rail */}
        <aside
          className="w-full md:w-60 p-4 border-b md:border-b-0 md:border-r shrink-0 flex md:flex-col gap-1 overflow-x-auto"
          style={{
            backgroundColor: 'var(--bg-sidebar)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="hidden md:block px-2.5 pb-2 text-[11px] font-semibold"
            style={{ color: 'var(--text-muted)' }}
          >
            Настройки Alligator
          </div>

          {[
            {
              id: 'profile' as const,
              label: 'Мой профиль и ключ',
              icon: <User className="w-4 h-4" />,
            },
            {
              id: 'appearance' as const,
              label: 'Внешний вид и темы',
              icon: <Palette className="w-4 h-4" />,
            },
            {
              id: 'appicon' as const,
              label: 'Значок приложения',
              icon: <Sparkles className="w-4 h-4" />,
            },
            {
              id: 'voice' as const,
              label: 'Голос, Krisp и звуки',
              icon: <Mic className="w-4 h-4" />,
            },
            {
              id: 'games' as const,
              label: 'Игры и приложения',
              icon: <Gamepad2 className="w-4 h-4" />,
            },
            {
              id: 'stats' as const,
              label: 'Статистика и рекорды',
              icon: <BarChart3 className="w-4 h-4" />,
            },
            {
              id: 'streaming' as const,
              label: 'Стриминг экрана',
              icon: <MonitorUp className="w-4 h-4" />,
            },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--bg-hover)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Settings Main Content */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div
            className="px-6 py-4 border-b flex items-center justify-between shrink-0"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="text-base font-semibold">
              {tab === 'profile' && 'Профиль, PeerId и резервная копия ключа'}
              {tab === 'appearance' && 'Цветовые темы, градиенты и доступность'}
              {tab === 'appicon' && 'Значок приложения (14 стилей без ограничений)'}
              {tab === 'voice' && 'Голос, Krisp / RNNoise и кастомные звуки'}
              {tab === 'games' && 'Зарегистрированные игры и конфиденциальность активности'}
              {tab === 'stats' && 'Статистика использования и забавные рекорды'}
              {tab === 'streaming' && 'Аппаратный стрим экрана (Windows 10/11)'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть настройки"
              className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
            {/* TAB 1: PROFILE & PERSISTENT CREATOR KEY BACKUP */}
            {tab === 'profile' && (
              <>
                <div
                  className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: isCreator ? '#f59e0b' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0"
                      style={{ backgroundColor: uiConfig.avatarColor }}
                    >
                      {(identity?.displayName ?? 'A').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-semibold text-base">
                        <span className="truncate">{identity?.displayName ?? 'Узел'}</span>
                        {isCreator && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                            <Crown className="w-3 h-3" />
                            <span>Создатель</span>
                          </span>
                        )}
                      </div>
                      <div
                        className="text-xs font-mono truncate max-w-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {identity?.peerId}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {AVATAR_SWATCHES.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          onUpdateUiConfig((p) => ({ ...p, avatarColor: col }))
                        }
                        aria-label={`Цвет аватара ${col}`}
                        className="w-6 h-6 rounded-full border-2 cursor-pointer"
                        style={{
                          backgroundColor: col,
                          borderColor:
                            uiConfig.avatarColor === col ? '#ffffff' : 'transparent',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <label className="space-y-1.5">
                    <span style={{ color: 'var(--text-secondary)' }} className="block font-medium">
                      Отображаемое имя
                    </span>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-lg border focus:outline-none"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => onUpdateDisplayName(nameDraft)}
                        className="px-3 py-2 rounded-lg font-medium text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        Сохранить
                      </button>
                    </div>
                  </label>

                  <label className="space-y-1.5">
                    <span style={{ color: 'var(--text-secondary)' }} className="block font-medium">
                      Сетевой статус
                    </span>
                    <select
                      value={uiConfig.statusKind}
                      onChange={(e) =>
                        onUpdateUiConfig((p) => ({
                          ...p,
                          statusKind: e.target.value as UiCustomization['statusKind'],
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="online">В сети</option>
                      <option value="idle">Отошёл</option>
                      <option value="dnd">Не беспокоить</option>
                    </select>
                  </label>

                  <label className="sm:col-span-2 space-y-1.5">
                    <span style={{ color: 'var(--text-secondary)' }} className="block font-medium">
                      Пользовательский статус (виден всем в списке участников)
                    </span>
                    <input
                      type="text"
                      value={uiConfig.customStatus}
                      onChange={(e) =>
                        onUpdateUiConfig((p) => ({ ...p, customStatus: e.target.value }))
                      }
                      placeholder="Например: Стримлю 4K 120 FPS"
                      className="w-full px-3 py-2 rounded-lg border focus:outline-none"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>
                </div>

                {/* Cryptographic Account Key Backup (preserves Creator PeerId across PCs) */}
                <div
                  className="p-4 rounded-xl border space-y-3 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <KeyRound className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    <span>Криптографический ключ аккаунта (перенос прав Создателя на другой ПК)</span>
                  </div>
                  <p style={{ color: 'var(--text-muted)' }}>
                    Ваш PeerId и роль Создателя привязаны к ключевой паре {identity?.signingAlg}.
                    Экспортируйте токен, чтобы перенести свой аккаунт на другой компьютер Windows 10/11.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const tok = await onExportAccountBackup();
                        setBackupToken(tok);
                        navigator.clipboard?.writeText(tok).catch(() => {});
                        setBackupStatus('Ключ экспортирован и скопирован в буфер обмена.');
                      }}
                      className="px-3 py-2 rounded-lg font-semibold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      Экспортировать ключ аккаунта
                    </button>
                  </div>
                  {backupToken && (
                    <textarea
                      readOnly
                      value={backupToken}
                      rows={2}
                      className="w-full p-2 rounded-lg border font-mono text-[10px]"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                  )}
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={importInput}
                      onChange={(e) => setImportInput(e.target.value)}
                      placeholder="Вставьте токен alligator-key://..."
                      className="flex-1 px-3 py-1.5 rounded-lg border font-mono text-[11px]"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await onImportAccountBackup(importInput);
                        setBackupStatus(
                          ok
                            ? 'Аккаунт восстановлен! PeerId и права Создателя обновлены.'
                            : 'Неверный формат токена ключа.'
                        );
                        if (ok) setImportInput('');
                      }}
                      className="px-3 py-1.5 rounded-lg border font-medium cursor-pointer"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      Импортировать
                    </button>
                  </div>
                  {backupStatus && (
                    <div style={{ color: 'var(--accent)' }}>{backupStatus}</div>
                  )}
                </div>
              </>
            )}

            {/* TAB 2: APPEARANCE, GRADIENT COLOR THEMES & ACCESSIBILITY */}
            {tab === 'appearance' && (
              <>
                <div className="space-y-3">
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Базовая палитра клиента
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {THEME_OPTIONS.map((opt) => {
                      const active = uiConfig.theme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateUiConfig((p) => ({ ...p, theme: opt.id }))
                          }
                          className="p-3 rounded-xl border text-left space-y-2 transition-colors cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: active
                              ? 'var(--accent)'
                              : 'var(--border-subtle)',
                          }}
                        >
                          <div
                            className="w-full h-9 rounded-lg border"
                            style={{
                              backgroundColor: opt.preview,
                              borderColor: 'rgba(255,255,255,0.12)',
                            }}
                          />
                          <div className="text-xs font-medium">{opt.name}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Rich Gradient Color Themes (Zero Nitro Paywall) */}
                <div
                  className="p-4 rounded-xl border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold">
                        Цветовые градиентные темы (всё открыто бесплатно)
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Добавляет мягкую атмосферу и адаптирует акцент без потери читаемости текста
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={uiConfig.gradientBackdropEnabled}
                        onChange={(e) =>
                          onUpdateUiConfig((p) => ({
                            ...p,
                            gradientBackdropEnabled: e.target.checked,
                          }))
                        }
                        style={{ accentColor: 'var(--accent)' }}
                      />
                      <span>Включить градиент</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                    {GRADIENT_THEME_SWATCHES.map((sw) => {
                      const active = uiConfig.gradientThemeId === sw.id;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() =>
                            onUpdateUiConfig((p) => ({
                              ...p,
                              gradientThemeId: sw.id,
                              gradientBackdropEnabled: sw.id !== 'none',
                              accentHex:
                                sw.id === 'none'
                                  ? p.accentHex
                                  : sw.recommendedAccent,
                            }))
                          }
                          title={sw.name}
                          className="group relative h-12 rounded-xl border-2 transition-transform hover:scale-105 cursor-pointer flex items-end p-1.5"
                          style={{
                            background: sw.swatchGradient,
                            borderColor: active ? '#ffffff' : 'rgba(255,255,255,0.12)',
                          }}
                        >
                          {active && (
                            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-white text-black flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                          <span className="text-[9px] font-medium text-white/90 truncate drop-shadow">
                            {sw.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accessibility: Saturation & High Contrast */}
                <div
                  className="p-4 rounded-xl border space-y-3 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-semibold flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    <span>Специальные возможности (насыщенность и контраст)</span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Насыщенность цветов интерфейса
                      </span>
                      <span className="font-mono tabular-nums">
                        {uiConfig.saturationPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={70}
                      max={130}
                      value={uiConfig.saturationPct}
                      onChange={(e) =>
                        onUpdateUiConfig((p) => ({
                          ...p,
                          saturationPct: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={uiConfig.highContrast}
                      onChange={(e) =>
                        onUpdateUiConfig((p) => ({
                          ...p,
                          highContrast: e.target.checked,
                        }))
                      }
                      style={{ accentColor: 'var(--accent)' }}
                    />
                    <span>Режим повышенного контраста границ и текста</span>
                  </label>
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Акцентный цвет интерфейса
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {ACCENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onUpdateUiConfig((p) => ({ ...p, accentHex: hex }))
                        }
                        aria-label={`Акцент ${hex}`}
                        className="w-8 h-8 rounded-lg border-2 cursor-pointer"
                        style={{
                          backgroundColor: hex,
                          borderColor:
                            uiConfig.accentHex === hex ? '#ffffff' : 'transparent',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-2">
                    <div className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Плотность ленты сообщений
                    </div>
                    <div className="flex gap-2">
                      {[
                        { id: 'cozy' as const, label: 'Уютная (с аватарами)' },
                        { id: 'compact' as const, label: 'Компактная (IRC-стиль)' },
                      ].map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() =>
                            onUpdateUiConfig((p) => ({ ...p, density: d.id }))
                          }
                          className="flex-1 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                          style={{
                            backgroundColor:
                              uiConfig.density === d.id
                                ? 'var(--bg-hover)'
                                : 'var(--bg-elevated)',
                            borderColor:
                              uiConfig.density === d.id
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                          }}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Размер текста сообщений
                    </div>
                    <div className="flex gap-2">
                      {[
                        { id: 'sm' as const, label: 'Мелкий (13px)' },
                        { id: 'md' as const, label: 'Обычный (14px)' },
                        { id: 'lg' as const, label: 'Крупный (16px)' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() =>
                            onUpdateUiConfig((p) => ({ ...p, fontScale: f.id }))
                          }
                          className="flex-1 px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                          style={{
                            backgroundColor:
                              uiConfig.fontScale === f.id
                                ? 'var(--bg-hover)'
                                : 'var(--bg-elevated)',
                            borderColor:
                              uiConfig.fontScale === f.id
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                          }}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* TAB 3: CUSTOM APP ICON GALLERY */}
            {tab === 'appicon' && (
              <div className="space-y-5">
                <div
                  className="p-4 rounded-xl border flex items-center justify-between gap-4"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-4">
                    <AppLogoBadge presetId={uiConfig.appIconId} size="lg" />
                    <div>
                      <div className="font-semibold text-sm">
                        Текущий значок: {selectedIcon.name}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        Отображается в верхнем левом углу клиента Alligator и в трее Windows 10/11
                      </div>
                    </div>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-md text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'rgba(34, 197, 94, 0.15)',
                      color: '#4ade80',
                    }}
                  >
                    Все 14 стилей открыты
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-3">
                  {APP_ICON_PRESETS.map((preset) => {
                    const active = uiConfig.appIconId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onUpdateUiConfig((p) => ({ ...p, appIconId: preset.id }))
                        }
                        className="p-2.5 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer relative"
                        style={{
                          backgroundColor: active
                            ? 'var(--bg-hover)'
                            : 'var(--bg-elevated)',
                          borderColor: active
                            ? 'var(--accent)'
                            : 'var(--border-subtle)',
                        }}
                      >
                        <AppLogoBadge presetId={preset.id} size="md" />
                        <span className="text-[10px] font-medium text-center leading-tight line-clamp-2">
                          {preset.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 4: VOICE, KRISP / RNNOISE DSP & SOUND ENGINE */}
            {tab === 'voice' && (
              <>
                <div
                  className="p-4 rounded-xl border space-y-4 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm">
                        Подавление шума голоса (Krisp / RNNoise DSP)
                      </div>
                      <div style={{ color: 'var(--text-muted)' }}>
                        Обработка микрофона в реальном времени через Web Audio API перед отправкой в WebRTC
                      </div>
                    </div>
                    <span className="font-mono text-[11px] px-2 py-1 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                      Подавление: -{dspTelemetry.reductionDb} дБ · Шум фона: {dspTelemetry.noiseFloorDb} дБ
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {NOISE_MODES.map((m) => {
                      const active = uiConfig.dspConfig.mode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            onUpdateUiConfig((p) => ({
                              ...p,
                              dspConfig: { ...p.dspConfig, mode: m.id },
                            }))
                          }
                          className="p-3 rounded-xl border text-left space-y-1 cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active
                              ? 'var(--bg-hover)'
                              : 'var(--bg-main)',
                            borderColor: active
                              ? 'var(--accent)'
                              : 'var(--border-subtle)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">{m.title}</span>
                            <span
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                color: active ? 'var(--accent)' : 'var(--text-muted)',
                              }}
                            >
                              {m.badge}
                            </span>
                          </div>
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {m.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Live Dual DSP Meter (Raw Input vs Processed Output) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span style={{ color: 'var(--text-muted)' }}>Сырой вход (до DSP)</span>
                        <span className="font-mono tabular-nums">{dspTelemetry.inputLevelPct}%</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-input)' }}>
                        <div
                          className="h-full bg-amber-400 transition-all"
                          style={{ width: `${dspTelemetry.inputLevelPct}%` }}
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span style={{ color: 'var(--text-muted)' }}>Очищенный выход (в WebRTC)</span>
                        <span className="font-mono tabular-nums">{dspTelemetry.outputLevelPct}%</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-input)' }}>
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${dspTelemetry.outputLevelPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <label className="space-y-1">
                      <div className="flex justify-between">
                        <span style={{ color: 'var(--text-secondary)' }}>High-Pass срез (гул ПК/вентилятора)</span>
                        <span className="font-mono">{uiConfig.dspConfig.highPassFilterHz} Гц</span>
                      </div>
                      <input
                        type="range"
                        min={40}
                        max={160}
                        value={uiConfig.dspConfig.highPassFilterHz}
                        onChange={(e) =>
                          onUpdateUiConfig((p) => ({
                            ...p,
                            dspConfig: {
                              ...p.dspConfig,
                              highPassFilterHz: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full"
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={uiConfig.dspConfig.echoCancellation}
                          onChange={(e) =>
                            onUpdateUiConfig((p) => ({
                              ...p,
                              dspConfig: {
                                ...p.dspConfig,
                                echoCancellation: e.target.checked,
                              },
                            }))
                          }
                          style={{ accentColor: 'var(--accent)' }}
                        />
                        <span>Эхоподавление (AEC)</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={uiConfig.dspConfig.autoGainControl}
                          onChange={(e) =>
                            onUpdateUiConfig((p) => ({
                              ...p,
                              dspConfig: {
                                ...p.dspConfig,
                                autoGainControl: e.target.checked,
                              },
                            }))
                          }
                          style={{ accentColor: 'var(--accent)' }}
                        />
                        <span>Автоусиление (AGC)</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Web Audio Sound Alerts */}
                <div
                  className="p-4 rounded-xl border space-y-4 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-2">
                      <Volume2 className="w-4 h-4" />
                      <span>Звуковые эффекты (Web Audio синтез)</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={uiConfig.soundEnabled}
                      onChange={(e) =>
                        onUpdateUiConfig((p) => ({
                          ...p,
                          soundEnabled: e.target.checked,
                        }))
                      }
                      className="accent-emerald-500 w-4 h-4"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Громкость сигналов
                      </span>
                      <span className="font-mono tabular-nums">
                        {Math.round(uiConfig.soundVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(uiConfig.soundVolume * 100)}
                      onChange={(e) =>
                        onUpdateUiConfig((p) => ({
                          ...p,
                          soundVolume: Number(e.target.value) / 100,
                        }))
                      }
                      className="w-full"
                    />
                  </div>

                  <div className="space-y-2 pt-1">
                    <div className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Кастомные звуки событий (MP3 / WAV / OGG или встроенный синтез)
                    </div>
                    {soundUploadNote && (
                      <div className="text-[11px]" style={{ color: 'var(--accent)' }}>
                        {soundUploadNote}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(
                        [
                          { ev: 'voice_join', label: 'Вход в голос' },
                          { ev: 'voice_leave', label: 'Выход из голоса' },
                          { ev: 'mute', label: 'Мут микрофона' },
                          { ev: 'unmute', label: 'Включение микрофона' },
                          { ev: 'stream_start', label: 'Старт стрима' },
                          { ev: 'message', label: 'Новое сообщение' },
                          { ev: 'mention', label: 'Упоминание @Вы' },
                        ] as { ev: SoundEventName; label: string }[]
                      ).map((s) => {
                        const hasCustom = Boolean(customEventSounds[s.ev]);
                        return (
                          <div
                            key={s.ev}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border"
                            style={{
                              backgroundColor: 'var(--bg-main)',
                              borderColor: hasCustom
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => soundEngine.play(s.ev)}
                              className="inline-flex items-center gap-1.5 min-w-0 text-left cursor-pointer hover:opacity-80"
                              title="Прослушать звук"
                            >
                              <Play className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
                              <span className="truncate font-medium">{s.label}</span>
                            </button>
                            <div className="flex items-center gap-1 shrink-0">
                              <label
                                className="px-2 py-0.5 rounded border text-[10px] cursor-pointer hover:bg-white/10 inline-flex items-center gap-1"
                                style={{ borderColor: 'var(--border-subtle)' }}
                                title="Загрузить свой MP3/WAV/OGG"
                              >
                                <Upload className="w-2.5 h-2.5" />
                                <span>{hasCustom ? 'Заменить' : 'Свой'}</span>
                                <input
                                  type="file"
                                  accept="audio/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    if (file.size > 512_000) {
                                      setSoundUploadNote('Файл звука слишком большой (макс. 512 КБ).');
                                      return;
                                    }
                                    const reader = new FileReader();
                                    reader.onload = () => {
                                      const dataUrl = String(reader.result ?? '');
                                      soundEngine.setCustomEventSound(s.ev, dataUrl);
                                      setCustomEventSounds(soundEngine.getCustomEventSounds());
                                      soundEngine.play(s.ev);
                                      setSoundUploadNote(`Установлен кастомный звук для «${s.label}».`);
                                    };
                                    reader.readAsDataURL(file);
                                  }}
                                />
                              </label>
                              {hasCustom && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.setCustomEventSound(s.ev, null);
                                    setCustomEventSounds(soundEngine.getCustomEventSounds());
                                    setSoundUploadNote(`Сброшен звук «${s.label}» на стандартный.`);
                                  }}
                                  className="p-1 rounded text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                  title="Сбросить на встроенный синтезатор"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <label className="space-y-1.5 block">
                    <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Устройство ввода (микрофон)
                    </span>
                    <select
                      value={uiConfig.micDeviceId}
                      onChange={(e) =>
                        onUpdateUiConfig((p) => ({ ...p, micDeviceId: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="default">Системный по умолчанию</option>
                      {audioInputs.map((d, idx) => (
                        <option key={d.deviceId} value={d.deviceId}>
                          {d.label || `Микрофон #${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Порог активации голоса (текущий уровень: {localMicLevel}%)
                      </span>
                      <span className="font-mono tabular-nums">
                        {uiConfig.micSensitivity}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={60}
                      value={uiConfig.micSensitivity}
                      onChange={(e) =>
                        onUpdateUiConfig((p) => ({
                          ...p,
                          micSensitivity: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              </>
            )}

            {/* TAB 5: REGISTERED GAMES & ACTIVITY PRIVACY */}
            {tab === 'games' && (
              <div className="space-y-5 text-xs">
                {/* Current Activity */}
                <div
                  className="p-4 rounded-xl border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-sm">Текущая игра / процесс Windows</div>
                    {uiConfig.currentActivity && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateUiConfig((p) => ({ ...p, currentActivity: null }))
                        }
                        className="px-2.5 py-1 rounded border text-rose-400 cursor-pointer"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        Очистить статус
                      </button>
                    )}
                  </div>
                  <div style={{ color: 'var(--text-muted)' }}>
                    {uiConfig.currentActivity
                      ? `Сейчас активно: ${uiConfig.currentActivity.name} (${uiConfig.currentActivity.exe})`
                      : 'Игра не выбрана. Выберите из добавленных ниже или укажите свой .exe процесс.'}
                  </div>
                </div>

                {/* Activity Privacy */}
                <div
                  className="p-4 rounded-xl border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-semibold text-sm">Конфиденциальность активности</div>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span>Отображать текущую игру в списке участников пространства</span>
                    <input
                      type="checkbox"
                      checked={uiConfig.shareActivity}
                      onChange={(e) =>
                        onUpdateUiConfig((p) => ({
                          ...p,
                          shareActivity: e.target.checked,
                        }))
                      }
                      className="w-4 h-4"
                      style={{ accentColor: 'var(--accent)' }}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span>Показывать кнопку быстрого запуска стрима игры в нижней панели</span>
                    <input
                      type="checkbox"
                      checked={uiConfig.allowDirectStreamInvite}
                      onChange={(e) =>
                        onUpdateUiConfig((p) => ({
                          ...p,
                          allowDirectStreamInvite: e.target.checked,
                        }))
                      }
                      className="w-4 h-4"
                      style={{ accentColor: 'var(--accent)' }}
                    />
                  </label>
                </div>

                {/* Registered Games List */}
                <div
                  className="p-4 rounded-xl border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-semibold text-sm">
                    Добавленные игры и приложения ({uiConfig.registeredGames.length})
                  </div>
                  <div className="space-y-1.5">
                    {uiConfig.registeredGames.map((g) => {
                      const active = uiConfig.currentActivity?.exe === g.exe;
                      return (
                        <div
                          key={g.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: active
                              ? 'var(--accent)'
                              : 'var(--border-subtle)',
                          }}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{g.name}</div>
                            <div className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              {g.exe} · {g.verifiedOverlay ? 'DXGI Overlay Ready' : 'Обычное окно'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateUiConfig((p) => ({
                                  ...p,
                                  currentActivity: active
                                    ? null
                                    : {
                                        name: g.name,
                                        exe: g.exe,
                                        startedAtMs: Date.now(),
                                      },
                                }))
                              }
                              className="px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer"
                              style={{
                                backgroundColor: active
                                  ? 'var(--accent)'
                                  : 'var(--bg-elevated)',
                                color: active ? '#ffffff' : 'var(--text-primary)',
                              }}
                            >
                              {active ? 'Активно' : 'Запустить'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateUiConfig((p) => ({
                                  ...p,
                                  registeredGames: p.registeredGames.filter(
                                    (x) => x.id !== g.id
                                  ),
                                }))
                              }
                              className="p-1 text-rose-400 hover:bg-rose-500/10 rounded cursor-pointer"
                              title="Удалить"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newGameName.trim() || !newGameExe.trim()) return;
                      onUpdateUiConfig((p) => ({
                        ...p,
                        registeredGames: [
                          ...p.registeredGames,
                          {
                            id: `game-${Date.now().toString().slice(-4)}`,
                            name: newGameName.trim(),
                            exe: newGameExe.trim(),
                            category: 'game',
                            verifiedOverlay: true,
                          },
                        ],
                      }));
                      setNewGameName('');
                      setNewGameExe('');
                    }}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2"
                  >
                    <input
                      type="text"
                      value={newGameName}
                      onChange={(e) => setNewGameName(e.target.value)}
                      placeholder="Название игры..."
                      className="px-2.5 py-1.5 rounded-lg border"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                    <input
                      type="text"
                      value={newGameExe}
                      onChange={(e) => setNewGameExe(e.target.value)}
                      placeholder="Процесс (game.exe)"
                      className="px-2.5 py-1.5 rounded-lg border font-mono"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg font-semibold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Добавить игру</span>
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* TAB 6: USAGE STATISTICS & FUN RECORDS */}
            {tab === 'stats' && (() => {
              const fun = computeFunStats(
                usageStats,
                crdtAuthoredMessages,
                crdtAuthoredChars
              );
              const mbShared = (usageStats.filesSharedBytes / (1024 * 1024)).toFixed(2);
              const totalTimeBase = Math.max(1, usageStats.appOnlineSeconds);
              const voiceSharePct = Math.min(
                100,
                Math.round((usageStats.voiceSeconds / totalTimeBase) * 100)
              );
              const streamSharePct = Math.min(
                100,
                Math.round((usageStats.streamSeconds / totalTimeBase) * 100)
              );

              const shareSummary = `📊 **Статистика ${identity?.displayName ?? 'Участника'} (${fun.rankTitle})**\n• В голосе: **${formatHoursText(usageStats.voiceSeconds)}** (${formatDurationHms(usageStats.voiceSeconds)})\n• Демонстрация экрана: **${formatHoursText(usageStats.streamSeconds)}**\n• Сообщений / символов: **${fun.totalMessages}** / **${fun.totalChars}** (~${fun.bookPagesA4} стр. А4)\n• Подавлено шумов Krisp/RNNoise: **~${fun.estimatedNoiseClicksBlocked} кликов**`;

              return (
                <div className="space-y-5 text-xs">
                  {/* Rank & Action Header */}
                  <div
                    className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--accent)',
                    }}
                  >
                    <div>
                      <div
                        className="text-[11px] uppercase tracking-wider font-semibold"
                        style={{ color: 'var(--accent)' }}
                      >
                        Ваш ранг активности в локалке
                      </div>
                      <div className="text-lg font-bold mt-0.5">{fun.rankTitle}</div>
                      <div style={{ color: 'var(--text-muted)' }}>
                        {fun.rankSubtitle}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {onShareStatsToChat && (
                        <button
                          type="button"
                          onClick={() => {
                            onShareStatsToChat(shareSummary);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-white cursor-pointer"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Поделиться в чат</span>
                        </button>
                      )}
                      {onResetUsageStats && (
                        <button
                          type="button"
                          onClick={onResetUsageStats}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border font-medium cursor-pointer hover:bg-white/5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Сбросить</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 4 Primary KPI Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      {
                        label: 'В голосовых комнатах',
                        value: formatHoursText(usageStats.voiceSeconds),
                        sub: `Таймер: ${formatDurationHms(usageStats.voiceSeconds)}`,
                      },
                      {
                        label: 'Демонстрация экрана',
                        value: formatHoursText(usageStats.streamSeconds),
                        sub: `Таймер: ${formatDurationHms(usageStats.streamSeconds)}`,
                      },
                      {
                        label: 'Всего онлайн в клиенте',
                        value: formatHoursText(usageStats.appOnlineSeconds),
                        sub: `Входов в голос: ${usageStats.voiceJoinsCount}`,
                      },
                      {
                        label: 'Сообщений / символов',
                        value: `${fun.totalMessages}`,
                        sub: `${fun.totalChars.toLocaleString('ru-RU')} знаков`,
                      },
                    ].map((card) => (
                      <div
                        key={card.label}
                        className="p-3.5 rounded-xl border space-y-1"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div style={{ color: 'var(--text-muted)' }}>{card.label}</div>
                        <div className="text-base font-bold font-mono tabular-nums">
                          {card.value}
                        </div>
                        <div
                          className="text-[11px] font-mono tabular-nums"
                          style={{ color: 'var(--accent)' }}
                        >
                          {card.sub}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Time Breakdown Bars */}
                  <div
                    className="p-4 rounded-xl border space-y-2.5"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>Баланс времени в сети</span>
                      <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Голос {voiceSharePct}% · Стрим экрана {streamSharePct}%
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <div
                        className="h-2.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg-input)' }}
                        title={`В голосе: ${voiceSharePct}%`}
                      >
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${voiceSharePct}%` }}
                        />
                      </div>
                      <div
                        className="h-2.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg-input)' }}
                        title={`Демонстрация экрана: ${streamSharePct}%`}
                      >
                        <div
                          className="h-full bg-indigo-500 transition-all"
                          style={{ width: `${streamSharePct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Detailed Counters */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {[
                      { k: 'Средняя длина сообщения', v: `${fun.avgCharsPerMessage} симв.` },
                      { k: 'Рекорд длины сообщения', v: `${usageStats.longestMessageChars} симв.` },
                      { k: 'Реакций и эмодзи', v: `${usageStats.reactionsUsed}` },
                      { k: 'Передано файлов P2P', v: `${usageStats.filesSharedCount} (${mbShared} МБ)` },
                      { k: 'Slash-команд ботам', v: `${usageStats.botCommandsRun}` },
                      { k: 'Переходов по каналам', v: `${usageStats.channelSwitches}` },
                    ].map((row) => (
                      <div
                        key={row.k}
                        className="p-3 rounded-xl border flex flex-col gap-0.5"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <span style={{ color: 'var(--text-muted)' }}>{row.k}</span>
                        <span className="font-semibold font-mono text-sm tabular-nums">
                          {row.v}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Fun Statistics */}
                  <div
                    className="p-4 rounded-xl border space-y-3"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="font-semibold text-sm flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span>Забавная статистика</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div
                        className="p-2.5 rounded-lg border"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        📄 Напечатано рукописи: <strong>{fun.bookPagesA4} стр. А4</strong>
                      </div>
                      <div
                        className="p-2.5 rounded-lg border"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        📚 Объём от «Войны и мира»: <strong>{fun.warAndPeacePercent}%</strong>
                      </div>
                      <div
                        className="p-2.5 rounded-lg border"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        ⌨️ Примерно нажатий клавиш: <strong>~{fun.estimatedKeystrokes}</strong>
                      </div>
                      <div
                        className="p-2.5 rounded-lg border"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        🎙️ Заглушено кликов Krisp/RNNoise: <strong>~{fun.estimatedNoiseClicksBlocked}</strong>
                      </div>
                      <div
                        className="p-2.5 rounded-lg border sm:col-span-2"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        ☕ Эквивалент разговоров за кофе-брейками (по 15 мин):{' '}
                        <strong>{fun.coffeeBreaksEquivalent}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* TAB 7: SCREEN STREAMING */}
            {tab === 'streaming' && (
              <div className="space-y-4">
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Нативные настройки захвата экрана (разрешение до 4K+, 30/60/120/144 FPS,
                  безлимитный битрейт, режим текста 4:4:4, аппаратное кодирование NVENC/AMF/QSV и
                  исключение эха WASAPI) вынесены в отдельную студию.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenStreamStudio();
                  }}
                  className="px-4 py-2.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Открыть Студию демонстрации экрана
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
