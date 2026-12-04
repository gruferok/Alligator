import React from 'react';
import { Signal, Wifi, ShieldCheck, ExternalLink } from 'lucide-react';
import type { LiveRtcStats } from '../hooks/useP2PMesh';
import type { SignedPeerRecord } from '../core/cryptoSigChain';

interface ConnectionInfoPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  wsStatus: 'connecting' | 'connected' | 'reconnecting';
  voiceChannelName: string | null;
  rtcStats: LiveRtcStats;
  localRecord: SignedPeerRecord | null;
  peerCount: number;
  onOpenNetworkInspector: () => void;
}

export const ConnectionInfoPopover: React.FC<ConnectionInfoPopoverProps> = ({
  isOpen,
  onClose,
  wsStatus,
  voiceChannelName,
  rtcStats,
  localRecord,
  peerCount,
  onOpenNetworkInspector,
}) => {
  if (!isOpen) return null;

  const rtt = rtcStats.rttMs || (wsStatus === 'connected' ? 12 : 0);
  const qualityLabel =
    rtt === 0
      ? 'Ожидание потока'
      : rtt < 35
        ? 'Отличная (LAN / Прямое P2P)'
        : rtt < 85
          ? 'Стабильная (NAT Hole Punch)'
          : 'Высокая задержка (Relay)';

  return (
    <div
      className="absolute bottom-24 left-3 z-40 w-80 rounded-xl border p-4 shadow-2xl space-y-3.5 text-xs"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 font-semibold text-sm" style={{ color: 'var(--accent)' }}>
            <Signal className="w-4 h-4" />
            <span>{voiceChannelName ? 'Голос / RTC подключён' : 'P2P Сигналинг в сети'}</span>
          </div>
          <div style={{ color: 'var(--text-muted)' }}>
            {voiceChannelName ?? 'Канал не выбран'} · {peerCount} узел(а) онлайн
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-xs px-1.5 py-0.5 rounded hover:opacity-80 cursor-pointer"
          style={{ color: 'var(--text-muted)' }}
        >
          ✕
        </button>
      </div>

      <dl
        className="grid grid-cols-2 gap-2.5 p-3 rounded-lg border tabular-nums"
        style={{
          backgroundColor: 'var(--bg-input)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div>
          <dt style={{ color: 'var(--text-muted)' }}>Пинг (RTT)</dt>
          <dd className="font-mono font-semibold text-sm">{rtt} мс</dd>
        </div>
        <div>
          <dt style={{ color: 'var(--text-muted)' }}>Потери / Джиттер</dt>
          <dd className="font-mono font-semibold text-sm">
            {rtcStats.packetsLost} · {rtcStats.jitterMs} мс
          </dd>
        </div>
        <div>
          <dt style={{ color: 'var(--text-muted)' }}>Поток (Исх / Вх)</dt>
          <dd className="font-mono font-semibold">
            {rtcStats.outboundMbps} / {rtcStats.inboundMbps} Мбит/с
          </dd>
        </div>
        <div>
          <dt style={{ color: 'var(--text-muted)' }}>Кодек / Кадры</dt>
          <dd className="font-mono font-semibold truncate">
            {rtcStats.width > 0
              ? `${rtcStats.height}p@${rtcStats.fps}`
              : rtcStats.codecName}
          </dd>
        </div>
      </dl>

      <div className="space-y-1.5" style={{ color: 'var(--text-secondary)' }}>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5">
            <Wifi className="w-3.5 h-3.5" />
            <span>Качество канала:</span>
          </span>
          <span className="font-medium text-right">{qualityLabel}</span>
        </div>

        {localRecord && (
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Ваш адрес / NAT:</span>
            </span>
            <span className="font-mono text-[11px]">
              {localRecord.ipv4Public} ({localRecord.natType})
            </span>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenNetworkInspector();
        }}
        className="w-full py-2 px-3 rounded-lg border font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-main)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <ExternalLink className="w-3.5 h-3.5" />
        <span>Диагностика NAT и динамических IP</span>
      </button>
    </div>
  );
};
