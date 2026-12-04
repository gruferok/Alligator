import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MonitorUp, Square, Cpu, Gauge, Volume2, Sliders } from 'lucide-react';
import {
  DEFAULT_STREAM_PROFILES,
  estimatePipelineLoad,
  type AudioCaptureMode,
  type ChromaMode,
  type StreamProfileConfig,
  type VideoCodecChoice,
} from '../core/streamProfile';
import { decideVoiceVideoTopology } from '../core/natCascade';
import type { LiveRtcStats } from '../hooks/useP2PMesh';

interface ScreenShareStudioProps {
  profile: StreamProfileConfig;
  onChangeProfile: (next: StreamProfileConfig) => void;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  rtcStats: LiveRtcStats;
  onStartShare: (profile: StreamProfileConfig) => Promise<void>;
  onStopShare: () => void;
}

export const ScreenShareStudio: React.FC<ScreenShareStudioProps> = ({
  profile,
  onChangeProfile,
  localStream,
  remoteStreams,
  rtcStats,
  onStartShare,
  onStopShare,
}) => {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [simulatedViewers, setSimulatedViewers] = useState(4);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  const estimatedLoad = useMemo(() => estimatePipelineLoad(profile), [profile]);

  const topologyDecision = useMemo(() => {
    const peers = Array.from({ length: simulatedViewers }, (_, idx) => ({
      peerId: `pc-${idx + 1}`,
      displayName: idx === 0 ? 'Твой ПК (Стример)' : `Друг-ПК-${idx}`,
      uploadMbps: idx === 1 ? 300 : 100,
      cpuHeadroomPct: idx === 1 ? 82 : 65,
      uptimeMinutes: 120 - idx * 10,
      canRelay: true,
    }));
    return decideVoiceVideoTopology(peers, estimatedLoad.targetBandwidthMbps);
  }, [simulatedViewers, estimatedLoad.targetBandwidthMbps]);

  const handleToggleShare = async () => {
    setShareError(null);
    if (localStream) {
      onStopShare();
      return;
    }
    try {
      await onStartShare(profile);
    } catch (err) {
      setShareError(
        err instanceof Error
          ? err.message
          : 'Не удалось захватить экран (отменено пользователем или нет доступа).'
      );
    }
  };

  const remoteEntries = Object.entries(remoteStreams);

  return (
    <div className="space-y-6" style={{ color: 'var(--text-primary)' }}>
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div
            className="flex flex-wrap items-center gap-2 text-xs font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            <span>Windows 10 / 11 Pipeline</span>
            <span aria-hidden="true">·</span>
            <span>Без ограничений качества</span>
            <span aria-hidden="true">·</span>
            <span>Оптимизация отправителя и зрителя</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            Студия демонстрации экрана
          </h1>
          <p className="text-sm max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            Полный контроль над разрешением, частотой кадров, битрейтом, кодеком и
            чёткостью текста (4:4:4). В браузере поток уходит по реальному WebRTC в
            открытые вкладки, а в Windows-сборке Tauri задействует DXGI и NVENC/AMF/QSV.
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleShare}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: localStream ? '#991B1B' : 'var(--accent)',
          }}
        >
          {localStream ? (
            <>
              <Square className="w-4 h-4" />
              <span>Остановить трансляцию</span>
            </>
          ) : (
            <>
              <MonitorUp className="w-4 h-4" />
              <span>Начать демонстрацию экрана</span>
            </>
          )}
        </button>
      </div>

      {shareError && (
        <div className="p-4 bg-rose-950/50 border border-rose-500/40 rounded-xl text-sm text-rose-200">
          {shareError}
        </div>
      )}

      {/* Main Split: Preview + Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Video Preview & Live WebRTC Telemetry */}
        <div className="lg:col-span-7 space-y-5">
          <div
            className="bg-black border rounded-xl overflow-hidden aspect-video flex items-center justify-center relative"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {localStream ? (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-center p-8 space-y-2">
                <MonitorUp className="w-8 h-8 text-zinc-400 mx-auto" />
                <p className="text-sm font-medium text-white">
                  Предпросмотр экрана не активен
                </p>
                <p className="text-xs text-zinc-400 max-w-md">
                  Нажмите «Начать демонстрацию экрана», чтобы выбрать монитор или окно и
                  протестировать реальный WebRTC-поток с живой статистикой.
                </p>
              </div>
            )}
          </div>

          {/* Live Telemetry Grid */}
          <div
            className="border rounded-xl p-5 space-y-4"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Gauge className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>Живая телеметрия WebRTC и прогноз нагрузки Windows 10/11</span>
              </h2>
              <span
                className="font-mono text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                {rtcStats.codecName}
              </span>
            </div>

            <dl
              className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t text-sm"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <dt className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Разрешение / FPS
                </dt>
                <dd className="font-mono font-semibold tabular-nums mt-0.5">
                  {rtcStats.width > 0
                    ? `${rtcStats.width}×${rtcStats.height} @ ${rtcStats.fps}`
                    : `${profile.resolutionPreset} @ ${profile.fps}`}
                </dd>
              </div>
              <div>
                <dt className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Исходящий поток
                </dt>
                <dd
                  className="font-mono font-semibold tabular-nums mt-0.5"
                  style={{ color: 'var(--accent)' }}
                >
                  {rtcStats.outboundMbps > 0
                    ? `${rtcStats.outboundMbps} Мбит/с`
                    : `${estimatedLoad.targetBandwidthMbps} Мбит/с (план)`}
                </dd>
              </div>
              <div>
                <dt className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Задержка RTT / Потери
                </dt>
                <dd className="font-mono font-semibold tabular-nums mt-0.5">
                  {rtcStats.rttMs} мс · {rtcStats.packetsLost}
                </dd>
              </div>
              <div>
                <dt className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Нагрузка DXGI + GPU
                </dt>
                <dd className="font-mono font-semibold tabular-nums mt-0.5">
                  CPU {estimatedLoad.senderCpuPct}% · GPU {estimatedLoad.senderGpuPct}%
                </dd>
              </div>
            </dl>

            <div
              className="pt-3 border-t text-xs flex flex-wrap items-center justify-between gap-2"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <span>
                Прогноз декодера у зрителя (GPU):{' '}
                <strong
                  className="font-mono tabular-nums"
                  style={{ color: 'var(--text-primary)' }}
                >
                  ~{estimatedLoad.receiverGpuPct}%
                </strong>
              </span>
              <span>
                {profile.skipIdleFrames
                  ? 'Dirty-Rect активен: при статичном экране кадры не жрут GPU и канал'
                  : 'Непрерывный захват всех кадров (для 120–144 FPS игр)'}
              </span>
            </div>
          </div>

          {/* Remote Streams received via WebRTC */}
          {remoteEntries.length > 0 && (
            <div
              className="border rounded-xl p-5 space-y-3"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <h3 className="text-sm font-semibold">
                Входящие трансляции от других ПК ({remoteEntries.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {remoteEntries.map(([peerId, stream]) => (
                  <RemoteVideoTile key={peerId} peerId={peerId} stream={stream} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Settings Column */}
        <div
          className="lg:col-span-5 border rounded-xl p-6 space-y-5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Sliders className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Профиль качества и аппаратных оптимизаций</span>
            </h2>
          </div>

          {/* Presets */}
          <div
            className="flex flex-wrap gap-1.5 p-1 rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {[
              { key: 'crisp_code_text', label: 'Текст/Код 4:4:4' },
              { key: 'competitive_gaming_120', label: 'Игры 120 FPS' },
              { key: 'lan_raw_4k', label: 'LAN 4K 144 FPS' },
            ].map((p) => {
              const preset = DEFAULT_STREAM_PROFILES[p.key];
              const isSelected =
                profile.resolutionPreset === preset.resolutionPreset &&
                profile.fps === preset.fps &&
                profile.codec === preset.codec &&
                profile.chromaMode === preset.chromaMode;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => onChangeProfile(DEFAULT_STREAM_PROFILES[p.key])}
                  className="flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--bg-hover)'
                      : 'transparent',
                    color: isSelected
                      ? 'var(--text-primary)'
                      : 'var(--text-secondary)',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <label className="space-y-1.5">
              <span
                className="font-medium block"
                style={{ color: 'var(--text-secondary)' }}
              >
                Разрешение
              </span>
              <select
                value={profile.resolutionPreset}
                onChange={(e) =>
                  onChangeProfile({
                    ...profile,
                    resolutionPreset: e.target
                      .value as StreamProfileConfig['resolutionPreset'],
                  })
                }
                className="w-full px-3 py-2 border rounded-lg"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="native">Нативное (без даунскейла)</option>
                <option value="2160p">4K (3840×2160)</option>
                <option value="1440p">2K (2560×1440)</option>
                <option value="1080p">FullHD (1920×1080)</option>
                <option value="720p">HD (1280×720)</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span
                className="font-medium block"
                style={{ color: 'var(--text-secondary)' }}
              >
                Частота кадров
              </span>
              <select
                value={profile.fps}
                onChange={(e) =>
                  onChangeProfile({
                    ...profile,
                    fps: Number(e.target.value) as StreamProfileConfig['fps'],
                  })
                }
                className="w-full px-3 py-2 border rounded-lg font-mono"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value={30}>30 FPS</option>
                <option value={60}>60 FPS</option>
                <option value={120}>120 FPS</option>
                <option value={144}>144 FPS</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span
                className="font-medium block"
                style={{ color: 'var(--text-secondary)' }}
              >
                Видеокодек
              </span>
              <select
                value={profile.codec}
                onChange={(e) =>
                  onChangeProfile({
                    ...profile,
                    codec: e.target.value as VideoCodecChoice,
                  })
                }
                className="w-full px-3 py-2 border rounded-lg font-mono"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="AV1">AV1 (NVENC/AMF/QSV)</option>
                <option value="HEVC">HEVC / H.265</option>
                <option value="H264">H.264 High</option>
                <option value="VP9">VP9 (WebRTC fallback)</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span
                className="font-medium block"
                style={{ color: 'var(--text-secondary)' }}
              >
                Субдискретизация
              </span>
              <select
                value={profile.chromaMode}
                onChange={(e) =>
                  onChangeProfile({
                    ...profile,
                    chromaMode: e.target.value as ChromaMode,
                  })
                }
                className="w-full px-3 py-2 border rounded-lg"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="4:4:4">4:4:4 (чёткий текст/UI)</option>
                <option value="4:2:0">4:2:0 (динамика и игры)</option>
              </select>
            </label>
          </div>

          {/* Bitrate Control */}
          <div
            className="space-y-2 pt-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">
                Битрейт:{' '}
                {profile.unlimitedBitrate
                  ? 'Без лимита (до 120 Мбит/с)'
                  : `${profile.maxBitrateMbps} Мбит/с`}
              </span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.unlimitedBitrate}
                  onChange={(e) =>
                    onChangeProfile({
                      ...profile,
                      unlimitedBitrate: e.target.checked,
                    })
                  }
                  style={{ accentColor: 'var(--accent)' }}
                />
                <span className="font-medium" style={{ color: 'var(--accent)' }}>
                  Без ограничений
                </span>
              </label>
            </div>
            <input
              type="range"
              min={2}
              max={100}
              value={profile.maxBitrateMbps}
              disabled={profile.unlimitedBitrate}
              onChange={(e) =>
                onChangeProfile({
                  ...profile,
                  maxBitrateMbps: Number(e.target.value),
                })
              }
              className="w-full disabled:opacity-40"
              style={{ accentColor: 'var(--accent)' }}
            />
          </div>

          {/* Windows Hardware Optimizations */}
          <div
            className="space-y-2.5 pt-3 border-t text-xs"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="font-semibold flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>Оптимизации Windows 10/11 (отправитель и зритель)</span>
            </div>

            {[
              {
                key: 'hardwareAccel' as const,
                label:
                  'Аппаратное кодирование/декодирование (NVENC / AMF / QSV)',
              },
              {
                key: 'skipIdleFrames' as const,
                label:
                  'DXGI Dirty-Rect: пропускать статичные кадры (экономия GPU/сети)',
              },
              {
                key: 'hdrToneMap' as const,
                label: 'Авто HDR → SDR тонмаппинг на GPU',
              },
              {
                key: 'simulcastSvc' as const,
                label:
                  'Simulcast / SVC: не снижать качество быстрым зрителям из-за медленных',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-start gap-2 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <input
                  type="checkbox"
                  checked={profile[item.key]}
                  onChange={(e) =>
                    onChangeProfile({ ...profile, [item.key]: e.target.checked })
                  }
                  className="mt-0.5"
                  style={{ accentColor: 'var(--accent)' }}
                />
                <span>{item.label}</span>
              </label>
            ))}

            <label className="block pt-1 space-y-1">
              <span
                className="font-medium flex items-center gap-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Захват звука Windows (WASAPI)</span>
              </span>
              <select
                value={profile.audioMode}
                onChange={(e) =>
                  onChangeProfile({
                    ...profile,
                    audioMode: e.target.value as AudioCaptureMode,
                  })
                }
                className="w-full px-3 py-2 border rounded-lg"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="process_exclude_self">
                  Звук окна/ПК с исключением голоса Alligator (без эха)
                </option>
                <option value="system_loopback">
                  Весь системный звук (WASAPI Loopback)
                </option>
                <option value="muted">Без звука</option>
              </select>
            </label>
          </div>

          {/* Adaptive Mesh -> Host-Elected Micro-SFU Planner */}
          <div
            className="p-4 border rounded-lg space-y-2 text-xs"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold">
                Топология при числе зрителей: {simulatedViewers}
              </span>
              <input
                type="range"
                min={2}
                max={12}
                value={simulatedViewers}
                onChange={(e) => setSimulatedViewers(Number(e.target.value))}
                className="w-24"
                style={{ accentColor: 'var(--accent)' }}
              />
            </div>
            <div className="font-mono font-semibold" style={{ color: 'var(--accent)' }}>
              {topologyDecision.mode === 'full_mesh'
                ? 'Режим: Прямой Full-Mesh WebRTC'
                : `Режим: Временный Host-SFU (${topologyDecision.hostPeerName})`}
            </div>
            <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {topologyDecision.reason}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const RemoteVideoTile: React.FC<{ peerId: string; stream: MediaStream }> = ({
  peerId,
  stream,
}) => {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div
      className="bg-black rounded-lg overflow-hidden border"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <video
        ref={ref}
        autoPlay
        playsInline
        controls
        className="w-full aspect-video object-contain"
      />
      <div className="px-3 py-1.5 text-[11px] font-mono text-zinc-400">
        Пир {peerId}
      </div>
    </div>
  );
};
