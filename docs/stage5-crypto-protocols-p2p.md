# Этап 5 — Криптография/протоколы, P2P и Discord API

**Категория**: Категория 4 (Часть 2) + начало Категори 5.
**Репозитории (5)**: libsignal, SimpleX Chat, Quiet, Tuwunel, discord-api-docs.
**Размеры клонов**: libsignal 27M, simplex-chat 495M, quiet 333M, tuwunel 21M,
discord-api-docs 311M.
**Язык/Стек**: Rust (libsignal, Tuwunel), Haskell/simplexmq (SimpleX),
TypeScript (Quiet), документация (Discord API).
**Формат отчёта**: русский, доставлен via `[MAIL to="decider1"]`.

## Общие данные об этапе

- Перед клонированием `df -h /tmp` — ~20G; `rm -rf /tmp/study/*` cleared
  from Stage 4.
- Клоны: libsignal, simplex-chat, quiet, tuwunel, discord-api-docs — через
  `git clone --depth 1 --filter=blob:none`, каждый verified `OK-*`.
- Все 5 репозиториев детально изучены на уровне кода.
- Русский отчёт доставлен decider1.
- Клоны удалены; `/home/user/Alligator` чист.

## 1. libsignal (`signalapp/libsignal`)

**Что это**: Rust-workspace с клиентской криптографией и протоколом Signal.

**Состав workspace** (`rust/`): `protocol`, `crypto`, `zkgroup`, `poksho`,
`net`, `message-backup`, `svrb`, `keytrans`, `attest`, `bridge`, плюс
`account-keys`, `core`, `debug`, `device-transfer`, `provisioning`, `usernames`,
`zkcredential`.

### libsignal-protocol (`rust/protocol/src/`)
- **`pqxdh.rs`** — **PQXDH** (Post-Quantum Extended Diffie-Hellman): 4 EC DH +
  1 ML-KEM encapsulation/decapsulation. `InitiatorMessage =
  kem::SerializedCiphertext`; ratchet-init keys через HKDF с константой
  `b"WhisperText_X25519_SHA-256_CRYSTALS-KYBER-1024"`. `PqxdhParameters`
  содержит identity/ephemeral/kyber pre-key пары; `perform_initiator/
  perform_responder` — ручек обеих сторон.
- **`kem/`** — `kyber1024.rs`, `kyber768.rs`, `mlkem1024.rs`. `KeyType`
  ограничивает ключ конкретному KEM (Kyber-1024 — групповая проверка порога,
  SPQR).
- **`double_ratchet.rs`** — `DoubleRatchetState` { `root_key`, `sender_chain`,
  `receiver_chains` (protobuf), message-ключи для out-of-order }.
  `SenderChain` = `ratchet_key: KeyPair` + `chain_key: ChainKey`. `max_jump` —
  лимит пропуска при скачке цепочки (аналог SPQR `max_jump`).
- **`ratchet.rs`** — ядро Double Ratchet: `RootKey`, `ChainKey`,
  `MessageKeyGenerator`; `initialize_alice/bob_session_record` — построение
  initial A2B/B2A состояний с пост-квантовым ratchet.
- **`group_cipher.rs`** — **Sender Keys**: `group_encrypt` загружает
  `SenderKeyState` по (sender, `distribution_id: Uuid`), выбирает
  `SenderMessageKey`, шифрует через `aes_256_cbc_encrypt` →
  `SenderKeyMessage`. Групповое шифрование для небольших/средних групп —
  один шифр на отправителя на распределение.
- **`sealed_sender.rs`** — **Sealed Sender**: `ServerCertificate` (serial,
  key_id, public_key, signature), `SenderCertificate`; шифрование
  sender-identity так, чтобы сервер видел только подпись анонимного
  серверного сертификата, но не целевой отправитель.
- **`session.rs`** — `build_prekey_session` (Bob), `PreKeysUsed`, инвариант:
  сессия используется только после AEAD-проверки;
  `try_decrypt_with_session`.

### zkgroup (`rust/zkgroup/`) — Zero-Knowledge Groups
- `src/api/groups.rs` (+ `profile_key_ciphertext.rs`), `src/api/profiles.rs`
  (`ProfileKeyCiphertext`, `ExpiringProfileKeyCredential`, request/response) —
  анонимные профили и проверки прав без раскрытия списка участников.
- `src/crypto/` — `uid_encryption.rs`, `uid_struct.rs`,
  `profile_key_encryption.rs`, `profile_key_commitment.rs`, `signature.rs`,
  `proofs.rs` — доказательства (proofs) над UIDs/profile-keys, commitments.
- `src/api/` — `auth`, `avatars`, `backups`, `call_links`, `donations`,
  `groups`, `profiles`, `receipts` — пооперационные zk-CRUD с
  `GenericServerSecretParams` (legacy/standard).

### FFI-мост (`rust/bridge/`)
- `shared/` — совместимый API-уровень: `account_keys.rs`, `cds2.rs`,
  `crypto.rs`, `hsm_enclave.rs`, `incremental_mac.rs`, `message_backup.rs`,
  `media.rs`, `lib.rs`.
- Три платформы:
  - `node/` — TypeScript/Node.js (`src/`, `native_ts/`, `futures/`).
  - `jni/` — Java/Kotlin (`lib.rs`).
  - `ffi/` — C ABI (`lib.rs`).
- Swift получается через FFI-основу. Единая криптография в Rust-ядре для всех
  платформ.

## 2. SimpleX Chat (`simplex-chat/simplex-chat`)

**Что это**: мессенджер на **Haskell** + зависимость-протокол **simplexmq
>=6.3**. Без глобальных идентификаторов пользователей (нет User ID, телефонов,
юзернеймов на уровне сети).

**Структура**: `src/Simplex/Chat/` — `Core.hs`, `Controller.hs`, `Protocol.hs`,
`Messages.hs`, `Files.hs`, `Delivery.hs`, `Store/`, `Types/`, `Mobile.hs`
(FFI), `Terminal/`, `Web.hs`.

### SMP queues — ядро конфиденциальности
- **`Protocol.hs`** — `AppMessage` (Binary/Json), `MsgEncoding = Binary |
  Json`, `ConnectionEntity`, `MsgScope = MSMember`; версия протокола с
  комментариями-датами (v16 — owner-signed relay invitations и group
  invitations через member connections, 2026-10-10; v23 — link notices,
  2026-10-20).
- **Пара однонаправленных одноразовых очередей на relay-сервере** на каждый
  контакт/соединение: `SMPQueue` (import из
  `Simplex.Messaging.Agent.Protocol`), `ServerQueueInfo`. В `Controller.hs` —
  `CRQueueInfo {user, rcvMsgInfo, queueInfo}`, `APIDeleteUser {userId,
  delSMPQueues, ...}`. Анонимизация маршрутизации: сервер видит только очереди,
  но не кто с кем общается.
- **`Delivery.hs`** — системы задач/джобов доставки: `MessageDeliveryTask`
  (`DTSNew/DTSProcessed`), `MessageDeliveryJob` (`DJSPending...`).

### XFTP — доставка файлов
- **`Messages.hs`** — `fileChunkSize :: Integer`, `xftpDescrPartSize :: Int`,
  `xftpServers :: NonEmpty (ServerCfg 'PXFTP)`. Разбивка файла на **чанки
  равного размера** (`offerChunks=15`, `sendChunks=6`, `totalSendChunks=30`,
  `receiveChunks=8`) — защита от анализа трафика.

### Группы — fan-out через попарные соединения
- **`Store/Groups.hs`** — `createGroupLink`, `getGroupLinkConnection`;
  `memberRole`, `memberCategory`, `memberStatus`, `memberCode`; group
  member-строки с `relayLink`.
- `GroupMemberQueueInfo`, `APIGroupMemberQueueInfo` — каждое членство в группе
  имеет собственную пару SMP-queues.
- Роли/администрирование через делегируемые роли.

### Хранилище
- `Store/SQLite/Migrations.hs` (SQLCipher migrations), `Store/Postgres/`
  (опциональный серверный бэкенд), `Store/Shared.hs` — единая схема
  (`Connection`, `Contact`, `Group`, `Member`), `StoreError`.

## 3. Quiet (`TryQuiet/quiet`)

**Что это**: serverless P2P-аналог Discord/Slack — монорепозиторий (lerna).

**packages/**: `backend`, `backend-bundle`, `desktop`, `mobile`,
`state-manager`, `identity`, `common`, `helia`, `node-common`, `types`,
`logger`, `@types`, `e2e-tests`. Backend — NestJS + Tor + libp2p + Helia/IPFS +
OrbitDB + LocalFirstAuth.

### Tor (onion-сервисы)
- `packages/backend/src/nest/tor/`: `tor.service.ts` (управление процессом
  Tor), `tor-control.service.ts` (CONTROL-соединение),
  `tor-password.provider.ts`, `tor-control.transport.ts`,
  `hidden-service-lifecycle.ts` (жизненный цикл onion-сервиса: publish, retry
  timers, collide detection). Каждый пирующий сервер — own onion-address.

### libp2p
- `packages/backend/src/nest/libp2p/`: `libp2p.service.ts` (createLibp2p),
  `libp2p.const.ts`, `libp2p.datastore.ts`,
  `libp2p.connection-protector.ts`, `libp2p.auth.ts`, `memberRoleGrant.ts`,
  `peerConnectionAddress.ts`.
- Deps: `@chainsafe/libp2p-gossipsub` (pubsub), `@chainsafe/libp2p-noise`
  (шифрование), `@chainsafe/libp2p-yamux`, `@libp2p/websockets` (транспорт поверх
  Tor), `@libp2p/kad-dht`, `@libp2p/pnet`.

### Helia/IPFS
- `packages/backend/src/nest/ipfs/ipfs.service.ts`: `createHelia` +
  `HeliaLibp2p`, `createDatastore`/`createBlockstore` (level).
- `ipfs-file-manager/` — UnixFS (`@helia/unixfs`) для файлов.

### OrbitDB (CRDT)
- `@orbitdb/core` (patched). **CRDT EventLog** для синхронизации сообщений
  каналов и метаданных сообщества без центрального сервера.
- `connections-manager.service.ts` — `open()/close()` OrbitDB sync,
  hibernate/wake (`stopping/resuming OrbitDB sync`).
- `websocketOverTor/` — маппинг WS-соединения через Tor.

### QSS/QPS
- `qss/` (Quiet Sync Service — auth-соединения, sync-менеджер, client) и
  `qps/` (Quiet PubSub — private-channels).

### LocalFirstAuth/LFA (SigChain)
- `packages/backend/src/nest/auth/`:
  - **`sigchain.ts`** — `class SigChain extends EventEmitter`, агрегирует
    операции цепочки (roles, invites, devices, members, servers).
  - `services/roles/roles.ts` — `enum RoleName` (MEMBER, ADMIN...),
    `PUBLIC_CHANNEL_MODIFICATION_ROLES=[RoleName.ADMIN]`,
    `SELF_ASSIGN_ROLES=[RoleName.MEMBER]`.
  - `services/invites/invite.service.ts` — `createDeviceInvite()`,
    `admitDeviceFromInvite()`, device-link lifetime.
  - `services/members/` — `user.service.ts`, `device.service.ts`,
    `server.service.ts` (`addServer`).
  - **`identity/`** (пакет) — `createRootCA.ts`, `createUserCert.ts`,
    `createUserCsr.ts`, `verifyUserCertificate.ts`, `extractPubKey.ts`,
    `sign.ts` — криптографическое управление идентичностью на X.509.
  - `admission/` — `admission.machine.ts`,
    `admission-coordinator.service.ts`, `p2p-admission.adapter.ts`,
    `qss-admission.adapter.ts`, `community-lifecycle.ts` — координация
    приёма в P2P-группу.
- `packages/state-manager/src/sagas/` — Redux-saga (app, appConnection,
  communities, files, identity, messages, publicChannels, users, socket).

## 4. Tuwunel (`matrix-construct/tuwunel`)

**Что это**: сверхбыстрый Matrix homeserver (преемник Conduwuit/Conduit) на
встроенной БД **RocksDB**.

**Rust-крейты** (`src/`): `main`, `core`, `database`, `service`, `api`,
`router`, `admin`, `matrix`.

### RocksDB-база (`src/database/`)
- **`engine.rs`** — `pub struct Engine`; `Backing RocksDB type: multi-threaded
  column-family access, no transactions`; flush memtable→SST (LSM-tree);
  worker-pool и shared resources.
- `engine/` — `open.rs`, `db_opts.rs`, `cf_opts.rs`, `descriptor.rs`,
  `env.rs`, `backup.rs`, `repair.rs`, `memory_usage.rs`, `events.rs`.
- `map.rs`/`maps.rs`/`keyval.rs`/`stream.rs`/`pool.rs` — Map-АБИ над column
  families (каждый Map = один CF, `Arc<Map>`), streams для упорядоченного
  перебора.

### Федерация Matrix в `src/service/rooms/`
- **State Resolution / auth_chain** — `auth_chain/mod.rs`: `get_auth_chain`,
  `get_auth_chain_strict`, `get_chunk_auth_chain` — обход auth-цепочки для
  разрешения конфликтов графа событий между независимыми серверами
  (bucketed по short-event-id). `state/` — fetch_state, prune, state-snapshots
  и resolved-extremities.
- **pdu (Persistent Data Units)** — `timeline/append.rs`: входящие события
  получают state snapshot, принятые — stream count и commit в timeline;
  `PduCount`, `PduEvent`, `PduId`, `RawPduId`.
- **timeline** — `timeline/mod.rs` + `append.rs` (side-effects),
  `backfill/`, `pdus.rs`, `build.rs`, `checked.rs`, `redact.rs`, `purge.rs`.
- **state_cache** — `state_cache/mod.rs`: «Persistent indexes derived from room
  membership state» — `userroomid_invitestate`, `userroomid_leftstate`,
  `userroomid_knockedstate`, `appservice_in_room_cache`; aggregate counts,
  participating-server indexes, stripped state.
- **edus (Ephemeral Data Units)** — `rooms/typing/mod.rs` (typing-индикаторы
  в `RwLock<BTreeMap>`, broadcast channel, `typing_start`, timeouts); presence
  — `service/presence/`; receipts — `rooms/read_receipt/`.
- **sending** — `service/sending/`: `mod.rs` (`queue_and_dispatch`,
  `Dispatch` — queue rows в durable store + пул отправителей),
  `data.rs` (`queue_requests`, `queued_requests`, `queued_room`,
  `retain_queued`), `queue.rs`, `worker.rs` (pool of senders),
  `sender/`, `dest.rs`. Outgoing federation — очередь исходящих событий.
- **Слои**: `api/` (client, federation, admin, mas, oidc) → `router/` →
  `service/` (rooms, sending, federation, presence, sync, membership, media,
  pusher, resolver...).

## 5. Discord API Docs (`discord/discord-api-docs`)

**Что это**: каноническая спецификация **Discord API v10**. Mintlify-документация.
Структура: `developers/` (reference.mdx, events/, topics/, resources/,
interactions/, gateway/, guides/...), `docs.json` (Mintlify-навигация),
`snippets/`, `specs/`.

### `developers/reference.mdx`
- **Версионирование**: Base URL `https://discord.com/api`; v10 (default), v9,
  v8/7/6 deprecated, v5/4/3 discontinued. Указание версии в пути
  `/api/v{version_number}`.
- **Snowflake (64-bit)**: 42 bits timestamp (ms since Discord Epoch
  `1420070400000`), 5 bits worker, 5 bits process, 12 bits increment.
  Вернётся как string (uint64 → string для preventing overflow).
- **Пагинация**: `before`/`after` + `limit`; snowflake-ID как cursors.
- **CDN**: `https://cdn.discordapp.com/`; image size = степень двойки 16–4096;
  Signed Attachment CDN URLs (срок и авто-refresh). File limit 20 MiB
  (Nitro/Boost).

### Gateway (`developers/events/gateway.mdx`, `gateway-events.mdx`)
- **Жизненный цикл**: Get Gateway → Hello (opcode 10, `heartbeat_interval`) →
  Heartbeat (op 1)/ACK (op 11) → Identify (op 2) → Ready (op 0, с
  `resume_gateway_url`) → Disconnect → Resume (op 6) или пере-Identify.
  IDENTIFY лимит 1000/24h (global, across shards).
- **Gateway Intents** — битовые маски (OR): `GUILDS (1<<0)`,
  `GUILD_MEMBERS (1<<1)**`, `GUILD_MESSAGES (1<<9)`,
  `MESSAGE_CONTENT (1<<15)***`. Привилегированные intents
  (GUILD_MEMBERS, GUILD_PRESENCES, MESSAGE_CONTENT) — off by default, require
  Developer Portal approval.
- **Sharding**: `shard_id = (guild_id >> 22) % num_shards`; max 2500 guilds/shard;
  `[shard_id, num_shards]` в Identify; события без guild_id → shard 0.
- **Компрессия/кодировки**: `encoding=json|etf`,
  `compress=zlib-stream|zstd-stream`; payload ≤ 4096 bytes (close code 4002).
- **Request Guild Members** — через gateway, affected by intents.

### `developers/topics/permissions.mdx`
- Битовые флаги прав (string в API v8+); `ADMINISTRATOR (1<<3)`;
  role-hierarchy (position, @everyone=0).
- Иерархия применения: base @everyone → role allows → @everyone deny →
  @everyone allow → role allows → role deny → member allows → member deny.
  `compute_base_permissions(member, guild)` и per-channel overwrites.

### `developers/topics/rate-limits.mdx`
- Per-route бакеты + глобальные. `X-RateLimit-*` headers: Limit, Remaining,
  Reset, Reset-After, **Bucket** (routing key), Global, Scope
  (user/global/shared). Top-level resource (channel/guild/webhook) → раздельные
  бакеты.

### `developers/topics/voice-connections.mdx` (voice gateway v8)
- **DAVE (Discord Audio/Video End-to-End Encryption)**: с Sep 2024 migrate к
  E2EE на базе **MLS (RFC 9420)**; members обмениваются ключами через
  MLS-группу → ratcheted per-sender media keys. Opcodes: 21 Prepare Transition
  (downgrade to v0), 22 Execute Transition, 23 Transition Ready, 24 Prepare
  Epoch (new MLS epoch), 26 DAVE MLS Key Package. open-source `libdave`.
- Режимы шифрования: `aead_aes256_gcm_rtpsize`,
  `aead_xchacha20_poly1305_rtpsize`.

### Interactions (`developers/interactions/`)
- `application-commands.mdx` (Slash-команды),
  `receiving-and-responding.mdx` (interaction object, callback, modals,
  Message Components v2), webhook-events.

## Итоговые выводы Stage 5 для Discord-analog

1. **libsignal** — эталонный Rust-крипто-ядро: PQXDH (Kyber-1024) + Double
   Ratchet + Sender Keys + Sealed Sender + zkgroup (anonymous group
   credentials). Один Rust-ядро + FFI-мост (Node/JNI/FFI) → одна
   implementation для всех платформ.
2. **SimpleX Chat** — ультра-приватность: нет глобальных идентификаторов,
   анонимные однонаправленные SMP-очереди на relay, XFTP-чанки для
   трафик-защиты, SQLCipher-хранилище, групповой fan-out.
3. **Quiet** — serverless-P2P: Tor onion + libp2p (over WS+Tor) + Helia/IPFS +
   OrbitDB (CRDT EventLog) + SigChain/LFA (крипто-права/роли/инвайт-администрирование).
4. **Tuwunel** — reference Matrix-homeserver: RocksDB (column families) +
   state_resolution (auth_chain) + pdu/timeline + state_cache + edus +
   sending-queue.
5. **Discord API Docs** — канонический contract: Snowflake, intents-битовые
   маски, sharding-формула, zlib/zstd-компрессия + json/etf, bitwise
   permissions + overwrites, X-RateLimit-Bucket routing, voice gateway v8 +
   DAVE(MLS).
