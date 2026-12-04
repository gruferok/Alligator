# Этап 4 — Бэкенд-инфраструктура и сквозная криптография (E2EE)

**Категория**: Категория 4 (Часть 1) — серверная инфраструктура real-time и
сквозная криптография.
**Репозитории (5)**: Centrifugo, NATS server, Tinode, Element Call, OpenMLS.
**Размеры клонов**: centrifugo 23M, nats-server 21M, chat/tinode 37M,
element-call 20M, openmls 37M.
**Язык/Стек**: Go (Centrifugo, NATS, Tinode), TypeScript (Element Call),
Rust (OpenMLS).
**Формат отчёта**: русский, доставлен via `[MAIL to="decider1"]`.

## Общие данные об этапе

- Перед клонированием `df -h /tmp` — ~20G свободно; `rm -rf /tmp/study/*`
  очищена from Stage 3.
- Клоны: centrifugo, nats-server, chat/tinode, element-call, openmls — через
  `git clone --depth 1 --filter=blob:none`, каждый verified `OK-*`.
- Все 5 репозиториев детально изучены на уровне кода.
- Русский отчёт доставлен decider1.
- Клоны удалены; `/home/user/Alligator` чист.

## 1. Centrifugo v6

**Что это**: self-hosted реалтайм-броккер соединений (WebSocket/SSE/gRPC),
разделяющий proxy (заявки от клиентов) и broker (доставка сообщений между
серверами). Архитектура **proxy/broker split**.

**Ключевые файлы и компоненты**:
- `internal/app/engine.go` — `configureEngines`: конфигурация и запуск движков.
- `app/node.go` — `centrifugeNodeConfig`: конфигурация узла.
- `internal/proxy/` — **интерфейсы по операциям**: `Connect`, `Subscribe`,
  `Publish`, `Refresh`, `RPC`, `SubRefresh`, `SubscribeStream`, `MapPublish`,
  `MapRemove`. HTTP + gRPC интерфейсы.
- `app/proxy.go` — `buildProxyMap` / `fillProxyMap`: сборка map proxy-соединений.
- `internal/apiproto/api.proto` — **CentrifugoApi gRPC** (канонический API).
- **Брокеры**:
  - `redisshard` / `redisbroker` — Redis-backed broker (разделённый).
  - `natsbroker` — NATS-backed broker.
  - `pgmapbroker` / `pgstreambroker` — PostgreSQL-backed brokers (map и stream).
  - `pubsub/{redis,nats}` — pub/sub.
- **Recovery / delta**:
  - `configtypes/namespace.go` — `RecoveryMode` (`stream` | `cache`),
    `HistoryMetaTTL`, `AllowedDeltaTypes` (включая `DeltaTypeFossil` —
    сжатие истории сообщений).
- **Batching**: `cleanup_batch_size=100`, `batch_size=1000`.
- **Присутствие (presence)**: отслеживание онлайн-состояния.

**Архитектурный вывод**: Centrifugo демонстрирует чёткое разделение
**proxy (вход) ↔ broker (дистрибуция)**, что позволяет масштабировать
реалтайм-доставку независимо. Recovery-механика (offset/epoch, Fossil-delta)
даёт толерантность к сбоям и сжатие истории.

## 2. NATS server

**Что это**: высокопроизводительный publish/subscribe messaging server,
основа для реалтайм-инфраструктуры.

**Ключевые файлы и компоненты**:
- `server/parser.go` — **zero-allocation state machine** для парсинга протокола
  NATS (минимальные затраты на распределение).
- `server/sublist.go` — **Sublist: token trie** с фонемами:
  - `*` — single-token wildcard,
  - `>` — multi-token (последний) wildcard,
  - **L1/L2 cache**,
  - `RegisterNotification` / `HasInterest` — проверка интереса подписчика.
- `server/client.go` — **interest-only fan-out short-circuit**: если у
  темы нет интереса, сообщение не распределяется (критично для Discord-style
  fan-out).
- `server/route.go` — маршрутизация между серверами.
- `server/gateway.go` — gateway-почта (inter-server).
- `server/leafnode.go` — leafnode-соединения.
- **JetStream**: `jetstream.go`, `stream.go`, `consumer.go` — persistence,
  dedup через `JSMsgId="Nats-Msg-Id"`, streams/consumers/KV/object store.

**Архитектурный вывод**: NATS показывает эталонный реалтайм-broker:
zero-allocation parser + token-trie subject-matching + interest-only routing
(громадная выгода для масштабируемого fan-out). JetStream добавляет
persistence и dedup.

## 3. Tinode

**Что это**: самообслуживаемый мессенджер на Go с actor-модельным сервером.

**Ключевые файлы и компоненты**:
- `server/topic.go` — **actor `Topic`**: goroutine, потребляющий channel-queues:
  `clientMsg`, `serverMsg`, `meta`, `reg`, `unreg`, `supd`, `userStatus`,
  `userDelete`, `exit`, `proxy`, `master`.
- `server/hub.go` — хаб, управляющий topics.
- `server/session.go` — **`SessionProto`**: `WEBSOCK`, `LPOLL`, `GRPC`,
  `PROXY`, `MULTIPLEX` (варианты соединений).
- `pbx/model.proto` — **wire protocol**: `ClientHi/Acc/Login/Sub/Leave/Pub/Get/
  Set/Del/Note`, `ServerCtrl/Data/Pres/Meta`; **`AccessMode JRWPASDO`**
  (Join, Read, Write, Post, Admin, ...).
- `cluster.go` / `ringhash/` — кластеризация через ringhash.
- `push/` — push-notifications.
- `store/` — adapters для хранения.

**Архитектурный вывод**: Tinode — пример actor-модельного сервера мессенджера:
Topic-actors с channel-queues дают изолированность и параллельность;
wire-protocol с явными AccessMode правами; ringhash-кластеризация.

## 4. Element Call

**Что это**: реалтайм-звонковый клиент/сервер на базе **Matrix + LiveKit SFU**
с сквозной криптографией (E2EE).

**Ключевые файлы и компоненты**:
- `src/CallMatrixBackend.ts` — `createSdkMatrixBackend` из
  `@element-hq/matrixrtc-sdk`.
- `src/e2ee/sharedKeyManagement.ts` — **useRoomSharedKey**, ключ
  `room-shared-key-${roomId}` в localStorage, `EncryptionSystem` —
  сквозное управление ключами (shared-key/ratchet).
- `src/e2ee/e2eeType.ts` — `E2eeType`.
- `src/useLocalMedia.ts` — `createLocalMedia` — локальные медиа-потоки.
- **MSC4143 call membership** — `widget.ts`:
  - `org.matrix.msc3401.call.member` (legacy),
  - `_${userId}_${deviceId}_${rtcApplication}` session membership.
- **MSC4195 SFU focus** — `CallView.tsx`, `RoomStateEvent.Members`.
- **Dependencies**: `livekit-client 2.18.1`, `matrix-js-sdk`,
  `@element-hq/matrixrtc-sdk`.

**Архитектурный вывод**: Element Call — эталонная интеграция Matrix (присутствие,
членство, E2EE-ключи) с LiveKit (SFU-транспорт). E2EE через
Insertable Streams/Encoded Transform; звонки-членства как Matrix-события
(MSC4143/MSC4195).

## 5. OpenMLS

**Что это**: Rust-реализация **MLS (Messaging Layer Security, RFC 9420)** —
групповая сквозная криптография.

**Ключевые файлы и компоненты**:
- `openmls/src/group/mls_group/mod.rs` — `MlsGroup` struct, `MlsGroupState`.
- `staged_commit.rs` — `StagedCommit` — применение предложений в group.
- `proposal.rs` — **`Proposal` enum**: `Add`, `Update`, `Remove`,
  `RemoveCredential`, `PreSharedKey`, `ReInit`, `ExternalInit`,
  `UpdateAppDataComponent`, `RemoveAppDataComponent`.
- `treesync/mod.rs` — **`RatchetTree`** — `Vec<Option<Node>>` (квадратное дерево
  рачутинга).
- `treesync/treekem.rs` — **TreeKEM**: `encrypt_path` / `decrypt_path`,
  `UpdatePath` — O(log N) обновление/удаление участника.
- `treesync/diff.rs` — `add_leaf` / `update_leaf`.
- `key_packages/mod.rs` — `KeyPackage`, `KeyPackageBuilder`,
  `KeyPackageBundle` — offline-генерация ключей для добавления.
- `framing/` — `MlsMessageIn`/`MlsMessageOut`, `PublicMessage`,
  `PrivateMessage`.
- `schedule/mod.rs` — `KeySchedule`, `GroupEpochSecrets` — генерация ключей
  группы по epoch.

**Архитектурный вывод**: OpenMLS — полная RFC 9420 MLS: RatchetTree + TreeKEM
(эффективное обновление/удаление), Stage-commit для добавления/удаления
участников, KeyPackage для offline-добавления. Это современный стандарт
групповой E2EE — применим к Discord-analog group-шифрованию.

## Итоговые выводы Stage 4 для Discord-analog

1. **Realtime-инфраструктура**: разделение proxy/broker (Centrifugo) +
   interest-only fan-out (NATS Sublist) — масштабируемый шаблон для
   распределения сообщений в Discord-analog.
2. **Сервер мессенджера**: actor-модель с channel-queues и явными AccessMode
   правами (Tinode).
3. **E2EE**: два подхода — shared-key/ratchet (Element Call на Matrix) и
   современный MLS/RFC 9420 (OpenMLS) — основы групповой сквозной
   криптографии.
4. **Медиа**: SFU (LiveKit в Element Call) — основа voice/video в
   Discord-analog.
