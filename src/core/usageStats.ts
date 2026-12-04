export interface UsageStatsData {
  appOnlineSeconds: number;
  voiceSeconds: number;
  streamSeconds: number;
  krispActiveSeconds: number;
  messagesSent: number;
  charactersTyped: number;
  longestMessageChars: number;
  reactionsUsed: number;
  filesSharedCount: number;
  filesSharedBytes: number;
  botCommandsRun: number;
  channelSwitches: number;
  voiceJoinsCount: number;
  firstSeenAtMs: number;
}

export const DEFAULT_USAGE_STATS: UsageStatsData = {
  appOnlineSeconds: 0,
  voiceSeconds: 0,
  streamSeconds: 0,
  krispActiveSeconds: 0,
  messagesSent: 0,
  charactersTyped: 0,
  longestMessageChars: 0,
  reactionsUsed: 0,
  filesSharedCount: 0,
  filesSharedBytes: 0,
  botCommandsRun: 0,
  channelSwitches: 0,
  voiceJoinsCount: 0,
  firstSeenAtMs: Date.now(),
};

export function formatDurationHms(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatHoursText(totalSeconds: number): string {
  const hours = totalSeconds / 3600;
  if (hours >= 10) return `${hours.toFixed(1)} ч`;
  if (hours >= 1) return `${hours.toFixed(2)} ч`;
  const mins = Math.floor(totalSeconds / 60);
  if (mins > 0) return `${mins} мин ${Math.floor(totalSeconds % 60)} с`;
  return `${Math.floor(totalSeconds)} с`;
}

export interface ComputedFunStats {
  totalMessages: number;
  totalChars: number;
  avgCharsPerMessage: number;
  bookPagesA4: number;
  warAndPeacePercent: number;
  estimatedKeystrokes: number;
  estimatedNoiseClicksBlocked: number;
  coffeeBreaksEquivalent: number;
  rankTitle: string;
  rankSubtitle: string;
}

export function computeFunStats(
  stats: UsageStatsData,
  crdtAuthoredMessages = 0,
  crdtAuthoredChars = 0
): ComputedFunStats {
  const totalMessages = Math.max(stats.messagesSent, crdtAuthoredMessages);
  const totalChars = Math.max(stats.charactersTyped, crdtAuthoredChars);
  const avgCharsPerMessage =
    totalMessages > 0 ? Math.round(totalChars / totalMessages) : 0;

  // 1800 characters ~ 1 standard A4 manuscript page; War & Peace ~ 3,050,000 chars
  const bookPagesA4 = Number((totalChars / 1800).toFixed(2));
  const warAndPeacePercent = Number(
    ((totalChars / 3_050_000) * 100).toFixed(4)
  );
  const estimatedKeystrokes = Math.round(totalChars * 1.15);
  const estimatedNoiseClicksBlocked = Math.round(
    stats.krispActiveSeconds * 0.45
  );
  const coffeeBreaksEquivalent = Number(
    (stats.voiceSeconds / 900).toFixed(1)
  );

  let rankTitle = 'Тихий наблюдатель';
  let rankSubtitle = 'Только подключаетесь к локальной сети';

  if (stats.streamSeconds >= 3600 || stats.voiceSeconds >= 18000) {
    rankTitle = 'Легенда локалки 4K';
    rankSubtitle = 'Держите весь отряд на связи без единого сервера';
  } else if (stats.streamSeconds >= 600) {
    rankTitle = 'Режиссёр 144 FPS';
    rankSubtitle = 'Мастер кристально чётких демонстраций экрана';
  } else if (stats.voiceSeconds >= 1800 || stats.voiceJoinsCount >= 5) {
    rankTitle = 'Голос отряда';
    rankSubtitle = 'Всегда на передовой в голосовых комнатах';
  } else if (totalMessages >= 15 || totalChars >= 1000) {
    rankTitle = 'Хроникёр CRDT';
    rankSubtitle = 'Активно наполняете распределённую историю сообщений';
  }

  return {
    totalMessages,
    totalChars,
    avgCharsPerMessage,
    bookPagesA4,
    warAndPeacePercent,
    estimatedKeystrokes,
    estimatedNoiseClicksBlocked,
    coffeeBreaksEquivalent,
    rankTitle,
    rankSubtitle,
  };
}
