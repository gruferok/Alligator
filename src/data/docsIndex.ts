import rootReadmeRaw from '../../README.md?raw';
import docsReadmeRaw from '../../docs/README.md?raw';
import decisionsRaw from '../../docs/decisions-and-protocol.md?raw';
import stage1Raw from '../../docs/stage1-discord-analog-clients.md?raw';
import stage2Raw from '../../docs/stage2-team-chat-platforms.md?raw';
import stage3Raw from '../../docs/stage3-realtime-communications.md?raw';
import stage4Raw from '../../docs/stage4-backend-infrastructure-e2ee.md?raw';
import stage5Raw from '../../docs/stage5-crypto-protocols-p2p.md?raw';
import stage6Raw from '../../docs/stage6-clients-search-desktop-frameworks.md?raw';
import stage7Raw from '../../docs/stage7-development-and-review.md?raw';

export interface DocEntry {
  id: string;
  path: string;
  title: string;
  subtitle: string;
  stageNumber: number | null;
  detailLevel: 'index' | 'summary' | 'per-file';
  lineCount: number;
  wordCount: number;
  content: string;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function countLines(text: string): number {
  return text.split('\n').length;
}

export const DOCS_INDEX: DocEntry[] = [
  {
    id: 'docs-readme',
    path: 'docs/README.md',
    title: 'Сводный индекс документации',
    subtitle: 'Цель проекта, протокол группы, таблица этапов 1–6 и принятые решения',
    stageNumber: null,
    detailLevel: 'index',
    lineCount: countLines(docsReadmeRaw),
    wordCount: countWords(docsReadmeRaw),
    content: docsReadmeRaw,
  },
  {
    id: 'decisions-and-protocol',
    path: 'docs/decisions-and-protocol.md',
    title: 'Принятые решения и протокол группы',
    subtitle: 'Роли decider/executor, правила клонирования и хронология этапов',
    stageNumber: null,
    detailLevel: 'index',
    lineCount: countLines(decisionsRaw),
    wordCount: countWords(decisionsRaw),
    content: decisionsRaw,
  },
  {
    id: 'stage-1',
    path: 'docs/stage1-discord-analog-clients.md',
    title: 'Этап 1 — Discord-analog клиенты',
    subtitle: 'Stoat, for-web, Fluxer, flutter_client, Sharkord',
    stageNumber: 1,
    detailLevel: 'summary',
    lineCount: countLines(stage1Raw),
    wordCount: countWords(stage1Raw),
    content: stage1Raw,
  },
  {
    id: 'stage-2',
    path: 'docs/stage2-team-chat-platforms.md',
    title: 'Этап 2 — Платформы командного общения',
    subtitle: 'spacebar, fermi, tailchat, zulip, zulip-flutter',
    stageNumber: 2,
    detailLevel: 'summary',
    lineCount: countLines(stage2Raw),
    wordCount: countWords(stage2Raw),
    content: stage2Raw,
  },
  {
    id: 'stage-3',
    path: 'docs/stage3-realtime-communications.md',
    title: 'Этап 3 — Real-time коммуникации (RTC)',
    subtitle: 'livekit, mediasoup, pion/webrtc, galène, mumble',
    stageNumber: 3,
    detailLevel: 'summary',
    lineCount: countLines(stage3Raw),
    wordCount: countWords(stage3Raw),
    content: stage3Raw,
  },
  {
    id: 'stage-4',
    path: 'docs/stage4-backend-infrastructure-e2ee.md',
    title: 'Этап 4 — Бэкенд-инфраструктура и E2EE',
    subtitle: 'Centrifugo v6, NATS server, Tinode, Element Call, OpenMLS',
    stageNumber: 4,
    detailLevel: 'per-file',
    lineCount: countLines(stage4Raw),
    wordCount: countWords(stage4Raw),
    content: stage4Raw,
  },
  {
    id: 'stage-5',
    path: 'docs/stage5-crypto-protocols-p2p.md',
    title: 'Этап 5 — Криптография, P2P и Discord API',
    subtitle: 'libsignal, SimpleX Chat, Quiet, Tuwunel, discord-api-docs',
    stageNumber: 5,
    detailLevel: 'per-file',
    lineCount: countLines(stage5Raw),
    wordCount: countWords(stage5Raw),
    content: stage5Raw,
  },
  {
    id: 'stage-6',
    path: 'docs/stage6-clients-search-desktop-frameworks.md',
    title: 'Этап 6 — Клиенты, поиск и desktop-фреймворки',
    subtitle: 'Vencord, Vesktop, Cinny, Meilisearch, Tauri',
    stageNumber: 6,
    detailLevel: 'per-file',
    lineCount: countLines(stage6Raw),
    wordCount: countWords(stage6Raw),
    content: stage6Raw,
  },
  {
    id: 'stage-7',
    path: 'docs/stage7-development-and-review.md',
    title: 'Этап 7 — Реализация, ревью и сборка Windows 10/11',
    subtitle: 'Отчёт по шагам А–Д, тесты CRDT/NAT/WebRTC, оптимизации и Tauri-инструкция',
    stageNumber: 7,
    detailLevel: 'per-file',
    lineCount: countLines(stage7Raw),
    wordCount: countWords(stage7Raw),
    content: stage7Raw,
  },
  {
    id: 'root-readme',
    path: 'README.md',
    title: 'Корневой README.md',
    subtitle: 'Исходная заглушка репозитория (# Alligator)',
    stageNumber: null,
    detailLevel: 'index',
    lineCount: countLines(rootReadmeRaw),
    wordCount: countWords(rootReadmeRaw),
    content: rootReadmeRaw,
  },
];
