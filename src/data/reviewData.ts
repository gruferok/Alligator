export type ReviewSeverity = 'critical' | 'moderate' | 'minor';

export interface AuditFinding {
  id: string;
  severity: ReviewSeverity;
  title: string;
  scope: string;
  observation: string;
  recommendation: string;
}

export interface StageAudit {
  stage: number;
  title: string;
  docId: string;
  repoCount: number;
  detailQuality: 'Обзорный уровень' | 'Уровень исходного кода';
  detailNote: string;
  strengths: string[];
  gaps: string[];
}

export interface StudiedRepo {
  id: string;
  name: string;
  stage: number;
  category:
    | 'Discord-analog клиенты'
    | 'Командные чаты'
    | 'RTC / Voice'
    | 'Бэкенд-брокеры'
    | 'Криптография / E2EE'
    | 'P2P / Федерация'
    | 'Поиск / Desktop / Плагины';
  stack: string;
  cloneSize: string;
  detailDepth: 'high' | 'summary';
  summary: string;
  keyArtifacts: string[];
  discordTakeaway: string;
}

export interface ArchitectureLayer {
  id: string;
  layer: string;
  localChoice: string;
  centralizedEquivalent: string;
  supportingRepos: string[];
  rationale: string;
  convenienceRule: string;
  openRisks: string[];
}

export interface LocalTopologyScenario {
  id: string;
  label: string;
  pcCount: string;
  network: string;
  discovery: string;
  messagingSync: string;
  voiceStrategy: string;
  offlineBehavior: string;
  verdict: string;
}

export interface NextActionItem {
  id: string;
  priority: 'P0' | 'P1' | 'P2';
  title: string;
  ownerArea: string;
  description: string;
  relatedDocs: string[];
}

export const AUDIT_FINDINGS: AuditFinding[] = [
  {
    id: 'gap-centralized-bias',
    severity: 'critical',
    title: 'Перекос наработок в сторону централизованной серверной архитектуры',
    scope: 'Этапы 2, 4, 5 (Centrifugo, NATS, Discord API, Meilisearch)',
    observation:
      'Большая часть выводов (Centrifugo proxy/broker, NATS Sublist, серверный Meilisearch, выделенный LiveKit SFU) предполагает единый постоянно работающий сервер. Для локальной версии на нескольких ПК без центрального сервера эти компоненты нельзя разворачивать в классическом виде.',
    recommendation:
      'Взять за основу P2P-стек из Quiet (Этап 5), но убрать Tor (заменив на LAN mDNS + прямой Noise/QUIC или WireGuard-overlay), дополнить CRDT-логовкой и локальным micro-SFU с выбором хоста.',
  },
  {
    id: 'gap-stage1-3-depth',
    severity: 'critical',
    title: 'Асимметрия глубины документации между Этапами 1–3 и 4–6',
    scope: 'docs/stage1-*.md, stage2-*.md, stage3-*.md',
    observation:
      'В Этапах 4–6 зафиксированы конкретные файлы, структуры и протоколы (internal/proxy/ в Centrifugo, sublist.go в NATS, pqxdh.rs в libsignal, milli/src/index.rs в Meilisearch). В Этапах 1–3 сохранены лишь краткие метаданные и выводы, так как подробные разборы остались в MAIL-сообщениях.',
    recommendation:
      'Дополнить docs/stage3 (pion/webrtc и livekit) деталями ICE/STUN-пробивания NAT и встроенного SFU, поскольку именно они критичны для связи между несколькими ПК без центрального сервера.',
  },
  {
    id: 'gap-offline-crdt-voice',
    severity: 'moderate',
    title: 'Не проработаны оффлайн-синхронизация ПК и выбор временного хоста для голоса',
    scope: 'Этапы 3, 5 (Quiet OrbitDB, Tuwunel, pion/webrtc)',
    observation:
      'В Quiet используется OrbitDB CRDT поверх Helia/IPFS и Tor, что даёт синхронизацию при выходе/входе узлов, но не решает низколатентный голос/скриншар. В Этапе 3 голос рассматривается только как выделенный SFU.',
    recommendation:
      'Для текста и прав использовать CRDT + SigChain на базе встроенной БД (SQLite/RocksDB), а для голоса — автоматическое переключение: Full-Mesh WebRTC (до 5–6 ПК) → Host-Elected Pion/LiveKit Micro-SFU на одном из активных ПК.',
  },
  {
    id: 'gap-root-readme-empty',
    severity: 'moderate',
    title: 'Корневой README.md содержит только заголовок «# Alligator»',
    scope: 'README.md',
    observation:
      'При входе в репозиторий отсутствует вводная навигация к docs/README.md и фиксация выбранного направления (локальная serverless multi-PC сборка).',
    recommendation:
      'Обновить корневой README.md: добавить ссылку на docs/README.md, резюме этапов 1–6 и архитектурные принципы локальной версии.',
  },
  {
    id: 'gap-text-typos',
    severity: 'minor',
    title: 'Опечатки и смешанные символы в текстах отчётов Этапов 2, 3, 5, 6',
    scope: 'stage2, stage3, stage5, stage6',
    observation:
      'Встречаются артефакты набора и машинного перевода: «фонеом» (stage2:15), «seletion» (stage3:29), «树状» вместо «древовидная» (stage3:43, 58), «peserta» (stage3:60), «Категори 5» и «ручек» (stage5:3, 36), «Inвертированные» и «рангирование» (stage6:197, 236).',
    recommendation:
      'Вычитать markdown-файлы и унифицировать русскоязычную терминологию.',
  },
  {
    id: 'gap-ux-onboarding',
    severity: 'minor',
    title: 'Не описан UX-сценарий подключения нескольких ПК («без боли настройки»)',
    scope: 'Этапы 5, 6 (Quiet, Tauri, Cinny)',
    observation:
      'P2P-системы часто неудобны из-за ручного обмена длинными ключами, IP-адресами или долгого бутстрапа Tor.',
    recommendation:
      'Спроектировать установку в один бинарник (Tauri) с автообнаружением в локальной сети (mDNS) и подключением по короткому одноразовому коду-инвайту (как в Quiet LFA / SimpleX).',
  },
];

export const STAGE_AUDITS: StageAudit[] = [
  {
    stage: 1,
    title: 'Discord-analog клиенты',
    docId: 'stage-1',
    repoCount: 5,
    detailQuality: 'Обзорный уровень',
    detailNote: '64 строки · Per-file детализация осталась в MAIL-отчёте',
    strengths: [
      'Выделена каноническая 4-зонная компоновка интерфейса (серверы, каналы, лента, drawer участников).',
      'Оценены как web/React-клиенты (Stoat, for-web, Fluxer, Sharkord), так и кроссплатформенный Flutter (flutter_client).',
    ],
    gaps: [
      'Не указаны конкретные файлы, state-менеджеры и библиотеки виртуализации по каждому из 5 клиентов.',
      'Не зафиксированы размеры клонов (в отличие от Этапов 2–6).',
    ],
  },
  {
    stage: 2,
    title: 'Платформы командного общения',
    docId: 'stage-2',
    repoCount: 5,
    detailQuality: 'Обзорный уровень',
    detailNote: '70 строк · Сводка по англоязычному consolidated-отчёту',
    strengths: [
      'Сравнены self-hosted Discord-клоны (spacebar, tailchat) и зрелые team-chat системы (zulip, zulip-flutter).',
      'Определена необходимость надёжной очереди событий и локального кэша на клиенте.',
    ],
    gaps: [
      'Нет разбора конкретных моделей данных spacebar и event-очереди Zulip на уровне модулей.',
      'Краткое описание fermi и tailchat не раскрывает детали их realtime-протокола.',
    ],
  },
  {
    stage: 3,
    title: 'Real-time коммуникации (RTC)',
    docId: 'stage-3',
    repoCount: 5,
    detailQuality: 'Обзорный уровень',
    detailNote: '71 строка · Содержит артефакты кодировки/языка',
    strengths: [
      'Чётко разграничены SFU-архитектуры (livekit, mediasoup, galène), чистый стек WebRTC (pion/webrtc) и классический голосовой сервер (mumble).',
      'Pure-Go стек pion/webrtc открывает путь к встраиванию голоса и P2P DataChannels прямо в локальный процесс на ПК.',
    ],
    gaps: [
      'Отсутствует привязка к конкретным файлам и структурам внутри livekit и pion/webrtc.',
      'Есть смешанные иероглифические/иноязычные вкрапления («树状», «peserta», «seletion»).',
    ],
  },
  {
    stage: 4,
    title: 'Бэкенд-инфраструктура и E2EE',
    docId: 'stage-4',
    repoCount: 5,
    detailQuality: 'Уровень исходного кода',
    detailNote: '167 строк · Эталонная детализация по файлам и структурам',
    strengths: [
      'Разобраны recovery-механики (offset/epoch, DeltaTypeFossil) в Centrifugo и topic-акторы с правами AccessMode в Tinode.',
      'Описаны TreeKEM O(log N) и RatchetTree в OpenMLS — ключевой механизм для группового шифрования без доверенного центрального сервера.',
    ],
    gaps: [
      'Модели Centrifugo/NATS ориентированы на серверный кластер — для локальной multi-PC версии применимы только их алгоритмы (Fossil-дельты, interest-only фильтрация), а не сама инфраструктура.',
    ],
  },
  {
    stage: 5,
    title: 'Криптография, P2P и Discord API',
    docId: 'stage-5',
    repoCount: 5,
    detailQuality: 'Уровень исходного кода',
    detailNote: '313 строк · Самый ценный этап для serverless multi-PC версии',
    strengths: [
      'Готовый рецепт serverless-сообщества из Quiet: libp2p (gossipsub, noise, yamux) + CRDT EventLog (OrbitDB) + криптографическая авторизация SigChain/X.509 без центрального сервера.',
      'Внутреннее устройство RocksDB и auth_chain/state_resolution в Tuwunel показывает, как быстро хранить и разрешать конфликты графа событий локально.',
      'Зафиксированы контракты Discord API v10 (Snowflake, Permissions, DAVE/MLS) и криптография libsignal.',
    ],
    gaps: [
      'Quiet завязан на Tor hidden services, что избыточно медленно для локальной сети нескольких ПК — требуется адаптация транспорта.',
    ],
  },
  {
    stage: 6,
    title: 'Клиенты, поиск и desktop-фреймворки',
    docId: 'stage-6',
    repoCount: 5,
    detailQuality: 'Уровень исходного кода',
    detailNote: '322 строки · Идеальная база для упаковки приложения на каждый ПК',
    strengths: [
      'Tauri (Tao + Wry + Rust backend + Channel<T> + ACL) позволяет упаковать и UI, и локальный P2P-узел в один лёгкий бинарник на каждый ПК.',
      'Ядро Meilisearch (`milli` поверх LMDB + Roaring Bitmaps) можно встроить прямо в Rust-слой Tauri для мгновенного локального поиска без отдельного сервера.',
      'UI-компоновка Cinny (Fold, `@tanstack/react-virtual`, Slate) и Linux/Wayland-находки Vesktop (venmic PipeWire, XDG Portal PTT).',
    ],
    gaps: [
      'Требуется проверка совместимости WebRTC/Insertable Streams внутри системного WebView в Tauri.',
    ],
  },
];

export const STUDIED_REPOS: StudiedRepo[] = [
  {
    id: 'stoat',
    name: 'Stoat',
    stage: 1,
    category: 'Discord-analog клиенты',
    stack: 'TypeScript / React',
    cloneSize: 'н/д',
    detailDepth: 'summary',
    summary: 'Self-hosted клиентская реализация Discord-analog: серверы, каналы, лента сообщений и UI-логика.',
    keyArtifacts: ['UI-компоненты ленты', 'Клиентская интеграция API'],
    discordTakeaway: 'Базовая 4-зонная компоновка Discord-интерфейса и optimistic updates.',
  },
  {
    id: 'for-web',
    name: 'for-web',
    stage: 1,
    category: 'Discord-analog клиенты',
    stack: 'TypeScript / Web',
    cloneSize: 'н/д',
    detailDepth: 'summary',
    summary: 'Браузерная веб-реализация клиента Discord-analog с клиентским рендером и сетевым слоем.',
    keyArtifacts: ['Web-сборка', 'Клиентские вызовы API'],
    discordTakeaway: 'Лёгкий браузерный транспорт и рендер ленты без тяжёлых нативных зависимостей.',
  },
  {
    id: 'fluxer',
    name: 'Fluxer',
    stage: 1,
    category: 'Discord-analog клиенты',
    stack: 'TypeScript / Web',
    cloneSize: 'н/д',
    detailDepth: 'summary',
    summary: 'Клиентская платформа для чатов в духе Discord с модульной организацией UI.',
    keyArtifacts: ['Компоненты интерфейса', 'Клиент-серверное взаимодействие'],
    discordTakeaway: 'Разделение состояния интерфейса и транспортного слоя.',
  },
  {
    id: 'flutter-client',
    name: 'flutter_client',
    stage: 1,
    category: 'Discord-analog клиенты',
    stack: 'Flutter / Dart',
    cloneSize: 'н/д',
    detailDepth: 'summary',
    summary: 'Кроссплатформенный клиент для iOS, Android, Web и Desktop на единой кодовой базе Flutter.',
    keyArtifacts: ['Платформенные адаптеры', 'Реактивный UI', 'Сетевой слой'],
    discordTakeaway: 'Выгода единой UI-базы для мобильных и десктопных платформ.',
  },
  {
    id: 'sharkord',
    name: 'Sharkord',
    stage: 1,
    category: 'Discord-analog клиенты',
    stack: 'TypeScript',
    cloneSize: 'н/д',
    detailDepth: 'summary',
    summary: 'Альтернативный Discord-analog клиент и чат-платформа с акцентом на простоту.',
    keyArtifacts: ['UI-модули', 'Клиент-серверная логика'],
    discordTakeaway: 'Минимально достаточный набор сущностей для старта Discord-подобного чата.',
  },
  {
    id: 'spacebar',
    name: 'spacebar',
    stage: 2,
    category: 'Командные чаты',
    stack: 'TypeScript (NestJS-style + React)',
    cloneSize: '29M',
    detailDepth: 'summary',
    summary: 'Self-hosted Discord-compatible сервер и клиент на TypeScript.',
    keyArtifacts: ['Совместимый Discord Gateway/REST', 'Модули хранения'],
    discordTakeaway: 'Практический ориентир по модели данных каналов/сообщений в духе Discord.',
  },
  {
    id: 'fermi',
    name: 'fermi',
    stage: 2,
    category: 'Командные чаты',
    stack: 'TypeScript / Rust',
    cloneSize: '106M',
    detailDepth: 'summary',
    summary: 'Платформа командного общения с выделенным бэкендом и real-time доставкой.',
    keyArtifacts: ['Backend/Frontend модули', 'Real-time слой'],
    discordTakeaway: 'Организация командных пространств и прав доступа.',
  },
  {
    id: 'tailchat',
    name: 'tailchat',
    stage: 2,
    category: 'Командные чаты',
    stack: 'TypeScript / React / Rust (MongoDB)',
    cloneSize: '79M',
    detailDepth: 'summary',
    summary: 'Расширяемый self-hosted мессенджер с плагинной архитектурой и базой на MongoDB.',
    keyArtifacts: ['UI-компоненты', 'Real-time доставка', 'Хранилище'],
    discordTakeaway: 'Гибкая модель расширений и плагинов поверх базового мессенджера.',
  },
  {
    id: 'zulip',
    name: 'zulip',
    stage: 2,
    category: 'Командные чаты',
    stack: 'Python / Django + React',
    cloneSize: '204M',
    detailDepth: 'summary',
    summary: 'Эталонный team-chat с топиками внутри потоков, собственной системой очередей и строгой моделью читаемости.',
    keyArtifacts: ['Zulip queue/event system', 'Django apps', 'Модель каналов/топиков'],
    discordTakeaway: 'Надёжная очередь событий для доставки и трекинга непрочитанного.',
  },
  {
    id: 'zulip-flutter',
    name: 'zulip-flutter',
    stage: 2,
    category: 'Командные чаты',
    stack: 'Flutter / Dart',
    cloneSize: '23M',
    detailDepth: 'summary',
    summary: 'Современный кроссплатформенный клиент Zulip с локальным кэшированием и реактивным состоянием.',
    keyArtifacts: ['Сетевой клиент очередей', 'Локальный кэш', 'Платформенные интеграции'],
    discordTakeaway: 'Подход к оффлайн-кэшу и инкрементальной синхронизации событий.',
  },
  {
    id: 'livekit',
    name: 'livekit',
    stage: 3,
    category: 'RTC / Voice',
    stack: 'Go + Rust (медиа-ядро)',
    cloneSize: '9.2M',
    detailDepth: 'summary',
    summary: 'Промышленный WebRTC SFU с поддержкой комнат, участников, TURN/STUN и маршрутизации медиапотоков.',
    keyArtifacts: ['SFU-роутер', 'Room/Participant менеджмент', 'TURN/STUN'],
    discordTakeaway: 'Можно запускать как встроенный временный micro-SFU на хост-ПК при 6+ участниках.',
  },
  {
    id: 'mediasoup',
    name: 'mediasoup',
    stage: 3,
    category: 'RTC / Voice',
    stack: 'C++ + Node.js / TypeScript',
    cloneSize: '27M',
    detailDepth: 'summary',
    summary: 'Низкоуровневый WebRTC SFU с C++ воркерами и TypeScript-управлением (Workers/Routers/Transports, SVC).',
    keyArtifacts: ['C++ RTP-воркеры', 'Simulcast / SVC', 'Transports & Routers'],
    discordTakeaway: 'Мощный контроль над RTP, но тяжелее для распространения в виде единого файла на ПК.',
  },
  {
    id: 'pion-webrtc',
    name: 'pion/webrtc',
    stage: 3,
    category: 'RTC / Voice',
    stack: 'Pure Go',
    cloneSize: '4.3M',
    detailDepth: 'summary',
    summary: 'Чистая реализация полного стека WebRTC на Go (ICE, DTLS, SRTP, SCTP, RTP/RTCP) без CGo.',
    keyArtifacts: ['ICE/DTLS/SRTP/SCTP стек', 'Медиа-процессор'],
    discordTakeaway: 'Идеален для P2P-сигналинга, пробивания NAT (ICE) и лёгкого встроенного SFU.',
  },
  {
    id: 'galene',
    name: 'galène',
    stage: 3,
    category: 'RTC / Voice',
    stack: 'Python',
    cloneSize: '3.3M',
    detailDepth: 'summary',
    summary: 'Компактный и простой в развёртывании WebRTC SFU для видеоконференций.',
    keyArtifacts: ['Логика комнат', 'Простой медиа-форвардинг'],
    discordTakeaway: 'Показательный минимализм при проектировании комнатных RTC-сервисов.',
  },
  {
    id: 'mumble',
    name: 'mumble',
    stage: 3,
    category: 'RTC / Voice',
    stack: 'C++',
    cloneSize: '39M',
    detailDepth: 'summary',
    summary: 'Классический голосовой чат с древовидной структурой каналов, ACL и низколатентным аудио.',
    keyArtifacts: ['Дерево каналов и права', 'Аудио-кодирование', 'Client-server протокол'],
    discordTakeaway: 'Образцовая модель голосовых комнат, иерархии прав и низкой задержки звука.',
  },
  {
    id: 'centrifugo',
    name: 'Centrifugo v6',
    stage: 4,
    category: 'Бэкенд-брокеры',
    stack: 'Go',
    cloneSize: '23M',
    detailDepth: 'high',
    summary: 'Реалтайм-брокер (WS/SSE/gRPC) с разделением proxy и broker, recovery-оффсетами и Fossil-дельтами.',
    keyArtifacts: [
      'internal/app/engine.go',
      'internal/proxy/',
      'internal/apiproto/api.proto',
      'DeltaTypeFossil',
      'redisshard / natsbroker / pgmapbroker',
    ],
    discordTakeaway: 'Идеи epoch/offset recovery и сжатия дельт полезны даже при P2P-догонке пропущенных сообщений.',
  },
  {
    id: 'nats-server',
    name: 'NATS server',
    stage: 4,
    category: 'Бэкенд-брокеры',
    stack: 'Go',
    cloneSize: '21M',
    detailDepth: 'high',
    summary: 'Сверхбыстрый pub/sub брокер с zero-allocation парсером, Sublist token-trie и JetStream persistence.',
    keyArtifacts: [
      'server/parser.go',
      'server/sublist.go (L1/L2 + token trie)',
      'server/client.go (interest-only fan-out)',
      'jetstream.go (JSMsgId dedup)',
    ],
    discordTakeaway: 'Interest-only маршрутизация подписок (как в NATS/GossipSub) экономит трафик между ПК.',
  },
  {
    id: 'tinode',
    name: 'Tinode',
    stage: 4,
    category: 'Бэкенд-брокеры',
    stack: 'Go',
    cloneSize: '37M',
    detailDepth: 'high',
    summary: 'Мессенджер на Go с actor-моделью (Topic goroutine на комнату), ringhash-кластером и правами AccessMode JRWPASDO.',
    keyArtifacts: [
      'server/topic.go (Topic actor)',
      'server/hub.go',
      'server/session.go (SessionProto)',
      'pbx/model.proto (JRWPASDO)',
      'ringhash/',
    ],
    discordTakeaway: 'Изоляция состояния канала в виде актора и компактная битовая маска прав JRWPASDO.',
  },
  {
    id: 'element-call',
    name: 'Element Call',
    stage: 4,
    category: 'RTC / Voice',
    stack: 'TypeScript',
    cloneSize: '20M',
    detailDepth: 'high',
    summary: 'Эталонный клиент групповых E2EE-звонков поверх Matrix signaling и LiveKit SFU (MSC4143 / MSC4195).',
    keyArtifacts: [
      'src/CallMatrixBackend.ts',
      'src/e2ee/sharedKeyManagement.ts',
      'src/useLocalMedia.ts',
      'MSC4143 / MSC4195',
    ],
    discordTakeaway: 'Схема публикации членства в звонке (call.member event) подходит и для P2P-журнала событий.',
  },
  {
    id: 'openmls',
    name: 'OpenMLS',
    stage: 4,
    category: 'Криптография / E2EE',
    stack: 'Rust',
    cloneSize: '37M',
    detailDepth: 'high',
    summary: 'Полная реализация RFC 9420 Messaging Layer Security: RatchetTree, TreeKEM O(log N) и KeyPackage.',
    keyArtifacts: [
      'mls_group/mod.rs (MlsGroup)',
      'treesync/treekem.rs (TreeKEM)',
      'staged_commit.rs',
      'key_packages/mod.rs',
    ],
    discordTakeaway: 'Групповое E2EE без доверенного сервера: TreeKEM + offline KeyPackage.',
  },
  {
    id: 'libsignal',
    name: 'libsignal',
    stage: 5,
    category: 'Криптография / E2EE',
    stack: 'Rust + FFI (Node/JNI/C)',
    cloneSize: '27M',
    detailDepth: 'high',
    summary: 'Криптографическое ядро Signal: постквантовый PQXDH (Kyber-1024), Double Ratchet, Sender Keys, Sealed Sender и zkgroup.',
    keyArtifacts: [
      'rust/protocol/src/pqxdh.rs',
      'double_ratchet.rs / ratchet.rs',
      'group_cipher.rs / sealed_sender.rs',
      'rust/zkgroup/',
      'rust/bridge/{node,jni,ffi}',
    ],
    discordTakeaway: 'Единое Rust-ядро шифрования, которое легко встроить в локальное Tauri-приложение.',
  },
  {
    id: 'simplex-chat',
    name: 'SimpleX Chat',
    stage: 5,
    category: 'P2P / Федерация',
    stack: 'Haskell (simplexmq)',
    cloneSize: '495M',
    detailDepth: 'high',
    summary: 'Мессенджер без глобальных ID пользователей: однонаправленные SMP-очереди на relay и равные XFTP-чанки.',
    keyArtifacts: [
      'src/Simplex/Chat/Protocol.hs (SMPQueue)',
      'Delivery.hs',
      'Messages.hs (XFTP chunks)',
      'Store/Groups.hs & SQLite/Migrations.hs',
    ],
    discordTakeaway: 'Удобный UX обмена инвайтами без глобальных аккаунтов + локальное SQLCipher-хранилище.',
  },
  {
    id: 'quiet',
    name: 'Quiet',
    stage: 5,
    category: 'P2P / Федерация',
    stack: 'TypeScript (NestJS + libp2p + Tor)',
    cloneSize: '333M',
    detailDepth: 'high',
    summary: 'Serverless P2P-аналог Discord/Slack поверх Tor onion-сервисов, libp2p, Helia/IPFS, OrbitDB и X.509 SigChain.',
    keyArtifacts: [
      'nest/tor/ (hidden-service-lifecycle)',
      'nest/libp2p/ (gossipsub, noise)',
      'OrbitDB EventLog CRDT',
      'nest/auth/sigchain.ts & identity/',
    ],
    discordTakeaway: 'Главный прообраз локальной multi-PC архитектуры: CRDT-лог + GossipSub + крипто-права SigChain.',
  },
  {
    id: 'tuwunel',
    name: 'Tuwunel',
    stage: 5,
    category: 'P2P / Федерация',
    stack: 'Rust (RocksDB)',
    cloneSize: '21M',
    detailDepth: 'high',
    summary: 'Быстрый Matrix homeserver поверх RocksDB column families с state resolution, state_cache и очередью федерации.',
    keyArtifacts: [
      'src/database/engine.rs (RocksDB CF)',
      'src/service/rooms/auth_chain/',
      'timeline/append.rs (PDU)',
      'state_cache/mod.rs',
      'service/sending/',
    ],
    discordTakeaway: 'Встроенная RocksDB-база и алгоритм auth_chain для разрешения конфликтов прав и сообщений.',
  },
  {
    id: 'discord-api-docs',
    name: 'Discord API Docs',
    stage: 5,
    category: 'Бэкенд-брокеры',
    stack: 'Спецификация API v10 (Mintlify)',
    cloneSize: '311M',
    detailDepth: 'high',
    summary: 'Каноническая спецификация Discord: Snowflake 64-bit, Gateway v10, Sharding, Intents, Permissions, Rate Limits и DAVE.',
    keyArtifacts: [
      'developers/reference.mdx (Snowflake)',
      'events/gateway.mdx (Hello/Resume/Sharding)',
      'topics/permissions.mdx',
      'topics/rate-limits.mdx (X-RateLimit-Bucket)',
      'topics/voice-connections.mdx (DAVE/MLS)',
    ],
    discordTakeaway: 'Модель сущностей (Guild → Channel → Message, битовые права) и DAVE (MLS для голоса).',
  },
  {
    id: 'vencord',
    name: 'Vencord',
    stage: 6,
    category: 'Поиск / Desktop / Плагины',
    stack: 'TypeScript',
    cloneSize: '6.3M',
    detailDepth: 'high',
    summary: 'Система runtime-патчинга Discord Web: перехват Webpack, lazy-поиск модулей, regex-патчи и 170 плагинов.',
    keyArtifacts: [
      'src/webpack/patchWebpack.ts',
      'src/webpack/webpack.ts (findByProps/Store)',
      'src/utils/types.ts (definePlugin, Patch)',
      'src/plugins/ (170 плагинов)',
    ],
    discordTakeaway: 'Чистый Plugin API с точками расширения (renderMessageAccessory, chatBarButton, slash-команды).',
  },
  {
    id: 'vesktop',
    name: 'Vesktop',
    stage: 6,
    category: 'Поиск / Desktop / Плагины',
    stack: 'Electron / TypeScript',
    cloneSize: '9.8M',
    detailDepth: 'high',
    summary: 'Облегчённая Electron-обёртка со строгим sandbox, захватом аудио PipeWire (venmic), Wayland PTT и arRPC.',
    keyArtifacts: [
      'src/main/mainWindow.ts (sandbox: true)',
      'src/main/venmic.ts (PipeWire)',
      'src/main/keybinds/portal.ts (XDG Portal)',
      'src/main/rpc/index.ts (arRPC)',
    ],
    discordTakeaway: 'Практическое решение системного аудио при скриншаре и хоткеев на Linux/Wayland.',
  },
  {
    id: 'cinny',
    name: 'Cinny',
    stage: 6,
    category: 'Поиск / Desktop / Плагины',
    stack: 'React / TypeScript (Vite)',
    cloneSize: '12M',
    detailDepth: 'high',
    summary: 'Discord-подобный Matrix-клиент с дизайн-системой Fold, 4-колоночным лейаутом, виртуализацией и редактором Slate.',
    keyArtifacts: [
      'Fold (SidebarItem / SpaceTabs)',
      '@tanstack/react-virtual (VirtualTile)',
      'src/app/components/editor/ (Slate + Prism)',
      'features/message-search/',
    ],
    discordTakeaway: 'Готовый UI-ориентир для локального клиента: Fold-панели, виртуальная лента, Slate-редактор.',
  },
  {
    id: 'meilisearch',
    name: 'Meilisearch',
    stage: 6,
    category: 'Поиск / Desktop / Плагины',
    stack: 'Rust (LMDB / Milli)',
    cloneSize: '57M',
    detailDepth: 'high',
    summary: 'Поисковый движок поверх LMDB: Roaring Bitmaps, FST + Levenshtein, bucket-sort, Tenant Tokens и гибридный HNSW.',
    keyArtifacts: [
      'crates/milli/src/index.rs (LMDB + Roaring)',
      'search/new/ranking_rules.rs & bucket_sort.rs',
      'crates/meilisearch-auth/ (Tenant Tokens)',
      'vector/ + search/hybrid.rs (arroy HNSW)',
    ],
    discordTakeaway: 'Библиотеку `milli` на Rust можно встроить прямо в локальный узел на каждом ПК без сервера.',
  },
  {
    id: 'tauri',
    name: 'Tauri',
    stage: 6,
    category: 'Поиск / Desktop / Плагины',
    stack: 'Rust + WebView (Tao / Wry)',
    cloneSize: '39M',
    detailDepth: 'high',
    summary: 'Безопасный desktop-фреймворк на системном WebView с типизированным IPC, стриминг-каналами и ACL Capabilities.',
    keyArtifacts: [
      'Tao (0.38) + Wry (0.58.2)',
      'crates/tauri/src/ipc/ (command, Channel<T>)',
      'crates/tauri-utils/src/acl/ (Capabilities)',
      'crates/tauri/src/plugin.rs',
    ],
    discordTakeaway: 'Идеальная оболочка для локальной версии: один установщик на ПК с встроенным Rust P2P-движком.',
  },
];

export const LOCAL_TOPOLOGY_SCENARIOS: LocalTopologyScenario[] = [
  {
    id: 'lan-direct',
    label: '2–6 ПК в одной локальной сети (LAN / офис / общежитие)',
    pcCount: '2–6 ПК',
    network: 'Общая локальная сеть (Wi-Fi / Ethernet), нулевая настройка портов',
    discovery: 'mDNS (автообнаружение узлов в подсети) + QR/короткий код комнаты',
    messagingSync: 'Прямой libp2p (Noise + Yamux + GossipSub) + CRDT-лог в локальном SQLite/RocksDB',
    voiceStrategy: 'Full-Mesh WebRTC напрямую между ПК (минимальная задержка < 10 мс, сервер не нужен)',
    offlineBehavior: 'Любой включившийся позже ПК автоматически дотягивает пропущенные CRDT-события от онлайн-соседей',
    verdict: 'Оптимальный режим по умолчанию: мгновенный запуск за 5 секунд без паролей к БД и IP-адресов.',
  },
  {
    id: 'mesh-vpn-internet',
    label: '4–15 ПК в разных сетях (дома у друзей / удалёнка)',
    pcCount: '4–15 ПК',
    network: 'Разные провайдеры и NAT; единого выделенного сервера нет',
    discovery: 'Обмен инвайт-строкой (PeerID + Ed25519 ключ) + ICE/STUN пробивание NAT или overlay-сеть (Tailscale/ZeroTier)',
    messagingSync: 'P2P GossipSub + Merkle-CRDT синхронизация с автоподхватом файлов через content-hash (как в Helia)',
    voiceStrategy: 'До 5 ПК — Mesh WebRTC; 6+ ПК — динамический выбор хоста-лидера (ПК с лучшим аптаймом/каналом поднимает встроенный micro-SFU)',
    offlineBehavior: 'При полном выключении всех ПК сообщения ждут до первого одновременного онлайна двух пиров; спасает опциональный режим «домашнего seed-узла»',
    verdict: 'Лучший баланс без сервера: инвайт в 1 клик + авто-эскалация голоса в локальный micro-SFU при росте комнаты.',
  },
  {
    id: 'hybrid-seed-pc',
    label: 'Несколько ПК + 1 старый ноут / Raspberry Pi в роли «вечного пира»',
    pcCount: '3–30 ПК',
    network: 'P2P-сеть, где один домашний ПК работает в headless-режиме (без привязки как единственная точка отказа)',
    discovery: 'Peer-list из SigChain: домашний узел выступает стабильным bootstrap-пиром',
    messagingSync: 'Тот же CRDT-лог — но «вечный пир» хранит полную реплику истории и файлов 24/7, отдавая её при входе любого ПК',
    voiceStrategy: 'По умолчанию встроенный micro-SFU запускается на всегда доступном узле; если он уходит в оффлайн — перевыбор хоста среди активных ПК',
    offlineBehavior: 'Даже если все пользователи выключили свои рабочие ПК, новые сообщения или оффлайн-возврат синхронизируются мгновенно',
    verdict: 'Рекомендуемый «удобный» сценарий: архитектура остаётся на 100% бессерверной и P2P, но решается главная боль P2P — доставка сообщений оффлайн-участникам.',
  },
];

export const ARCHITECTURE_BLUEPRINT: ArchitectureLayer[] = [
  {
    id: 'p2p-discovery-transport',
    layer: 'Транспорт и обнаружение ПК (без сервера)',
    localChoice: 'libp2p (Noise + Yamux + GossipSub) + LAN mDNS + ICE/STUN (без Tor)',
    centralizedEquivalent: 'Centrifugo v6 Proxy + NATS Server + постоянный домен/TLS',
    supportingRepos: ['Quiet', 'pion/webrtc', 'NATS server'],
    rationale:
      'Quiet доказал жизнеспособность Discord-логики поверх libp2p + GossipSub, но Tor скрытые сервисы дают секунды задержки. Замена Tor на mDNS в LAN и прямое шифрованное TCP/QUIC (Noise) или ICE/STUN между ПК даёт отклик на уровне локального чата.',
    convenienceRule:
      'Внутри одной сети ПК находят друг друга автоматически; для разных сетей достаточно одной короткой ссылки-инвайта или работы поверх Tailscale/ZeroTier.',
    openRisks: [
      'Симметричный NAT у обоих домашних провайдеров без TURN не пробьётся напрямую — стоит поддержать публичный STUN и подсказку про VPN/проброс.',
    ],
  },
  {
    id: 'local-sync-storage',
    layer: 'Хранение истории и синхронизация оффлайн-ПК',
    localChoice: 'Локальная встроенная БД (SQLite / RocksDB) + CRDT EventLog (Merkle-DAG)',
    centralizedEquivalent: 'PostgreSQL / ScyllaDB кластер + Centrifugo Fossil recovery',
    supportingRepos: ['Quiet', 'Tuwunel', 'SimpleX Chat'],
    rationale:
      'Каждому ПК нужна собственная локальная копия переписки. CRDT-лог (подход OrbitDB из Quiet + auth_chain/state_resolution из Tuwunel) позволяет двум ПК разойтись в оффлайн и автоматически склеить историю без конфликтов и без главного сервера.',
    convenienceRule:
      'Никаких установок Postgres, Redis или Docker: база данных создаётся в папке профиля пользователя автоматически при первом запуске.',
    openRisks: [
      'Нужно сжимать старые снапшоты состояния (compaction), чтобы файл БД на ПК не разрастался бесконечно.',
    ],
  },
  {
    id: 'local-auth-permissions',
    layer: 'Идентичность, инвайты и права в каналах',
    localChoice: 'Локальные ключи Ed25519 + SigChain (подписанная цепочка ролей) + OpenMLS',
    centralizedEquivalent: 'OAuth/JWT сервер + Discord bitwise permissions в центральной БД',
    supportingRepos: ['Quiet', 'OpenMLS', 'Discord API Docs', 'libsignal'],
    rationale:
      'Без единого сервера некому проверять пароли. Подход LocalFirstAuth/SigChain из Quiet хранит выдачу ролей (Admin/Member) и баны как криптографически подписанные события, которые каждый ПК проверяет локально. OpenMLS (RFC 9420) даёт сквозное шифрование групп за O(log N).',
    convenienceRule:
      'Первый запуск: ввёл никнейм — профиль создан локально за 1 секунду. Приглашение друга: скопировал 1 инвайт-токен.',
    openRisks: [
      'Потеря приватного ключа устройства без резервной фразы/второго устройства означает потерю прав администратора пространства.',
    ],
  },
  {
    id: 'local-voice-video',
    layer: 'Голос, видео и демонстрация экрана',
    localChoice: 'Адаптивный RTC: Mesh WebRTC (до 6 ПК) → Host-Elected Micro-SFU (pion/LiveKit)',
    centralizedEquivalent: 'Выделенный сервер LiveKit SFU + TURN-кластер',
    supportingRepos: ['pion/webrtc', 'livekit', 'Element Call', 'Vesktop'],
    rationale:
      'Для компании из 2–6 человек на отдельных ПК полный mesh (каждый шлёт аудио напрямую каждому) даёт минимальную задержку и нулевой сервер. Когда в комнате 6+ человек, один из мощных ПК в комнате автоматически становится временным micro-SFU (на базе Go `pion/webrtc` или встраиваемого LiveKit) с перевыбором хоста при выходе.',
    convenienceRule:
      'Пользователь просто нажимает на голосовой канал — выбор между Mesh и временным Host-SFU происходит незаметно в фоне.',
    openRisks: [
      'На Linux/Wayland для захвата системного звука при скриншаре и Push-to-Talk потребуются наработки Vesktop (PipeWire venmic + XDG Portal).',
    ],
  },
  {
    id: 'local-files-search',
    layer: 'Файлы и мгновенный поиск по сообщениям',
    localChoice: 'P2P-раздача файлов по хешу (CID/chunks) + встроенный Rust-движок `milli` (LMDB)',
    centralizedEquivalent: 'S3/CDN + отдельный сервер Meilisearch с Tenant Tokens',
    supportingRepos: ['Quiet', 'SimpleX Chat', 'Meilisearch'],
    rationale:
      'Вместо загрузки картинок на сервер каждый ПК хранит локальный кэш файлов и раздаёт их пирам по content-hash (Helia/chunking). А крейт `milli` из Meilisearch (LMDB + Roaring Bitmaps + Levenshtein) встраивается прямо в Rust-процесс приложения для локального поиска `from:/in:/has:` за миллисекунды.',
    convenienceRule:
      'Поиск работает полностью локально, мгновенно и даже без интернета (по уже синхронизированной истории).',
    openRisks: [
      'Если загрузивший большой файл ПК выключился до того, как файл скачал хотя бы один другой онлайн-ПК, файл временно недоступен.',
    ],
  },
  {
    id: 'desktop-packaging',
    layer: 'Упаковка и интерфейс на каждом ПК',
    localChoice: 'Единое desktop-приложение на Tauri (Rust P2P-ядро + React Fold UI по мотивам Cinny)',
    centralizedEquivalent: 'Web SPA + Electron (Vesktop) + отдельные микросервисы',
    supportingRepos: ['Tauri', 'Cinny', 'Vencord', 'Vesktop'],
    rationale:
      'Чтобы развернуть чат на нескольких ПК «удобно и правильно», нельзя просить пользователей запускать сервер в терминале. Tauri объединяет React-интерфейс в стиле Cinny и фоновый Rust-узел (libp2p + SQLite/RocksDB + milli + pion/webrtc) в одном лёгком установщике (~15–25 МБ) с малым расходом RAM.',
    convenienceRule:
      'Опционально тот же бинарник можно запускать с флагом `--headless` на старом мини-ПК/NAS как «дежурный пир» для круглосуточной репликации.',
    openRisks: [
      'Нужно проверить стабильность WebRTC DataChannels/MediaStream в системном WebView (WebKitGTK на Linux vs WebView2 на Windows) — при необходимости медиа-поток можно прокидывать напрямую из Rust-слоя Tauri.',
    ],
  },
];

export const NEXT_ACTIONS: NextActionItem[] = [
  {
    id: 'act-1',
    priority: 'P0',
    title: 'Зафиксировать локальный P2P-протокол без Tor (LAN + Overlay/ICE)',
    ownerArea: 'Сеть / P2P-ядро',
    description:
      'Взять модель Quiet (libp2p + GossipSub + SigChain), отключить Tor-слой и утвердить связку mDNS (для LAN) + прямой Noise/QUIC + ICE/STUN для разных подсетей.',
    relatedDocs: ['stage-5', 'stage-3'],
  },
  {
    id: 'act-2',
    priority: 'P0',
    title: 'Выбрать движок CRDT-синхронизации и локального хранилища',
    ownerArea: 'Storage / Sync',
    description:
      'Сравнить Merkle-CRDT (подход OrbitDB/Automerge) и state-resolution граф (подход Tuwunel/RocksDB) поверх встроенной БД SQLite или RocksDB внутри Tauri Rust-ядра.',
    relatedDocs: ['stage-5', 'stage-6'],
  },
  {
    id: 'act-3',
    priority: 'P0',
    title: 'Провести PoC голосовой комнаты: Mesh WebRTC + Host-Elected Micro-SFU',
    ownerArea: 'RTC / Voice',
    description:
      'Проверить связку WebRTC внутри Tauri (WebView2 / WebKitGTK) и быстрое переключение на временный локальный SFU (pion/webrtc) при подключении 6+ ПК.',
    relatedDocs: ['stage-3', 'stage-6'],
  },
  {
    id: 'act-4',
    priority: 'P1',
    title: 'Спроектировать UX «1-клик подключения» и режим дежурного headless-пира',
    ownerArea: 'UX / Desktop',
    description:
      'Реализовать LAN-радар (автопоиск серверов в локалке), инвайт-коды и флаг `--headless` для желающих держать дома 1 тихий узел для 24/7 истории.',
    relatedDocs: ['stage-5', 'stage-6'],
  },
  {
    id: 'act-5',
    priority: 'P1',
    title: 'Дополнить Этапы 1–3 и очистить опечатки в docs/',
    ownerArea: 'Документация',
    description:
      'Восстановить per-file детализацию по pion/webrtc, livekit и spacebar, исправить опечатки («树状», «seletion», «peserta») и обновить корневой README.md.',
    relatedDocs: ['root-readme', 'stage-1', 'stage-2', 'stage-3'],
  },
];
