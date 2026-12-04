import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  mergeCrdtEntries,
  type CrdtMessageEntry,
} from './src/core/crdt';
import {
  verifySignedPeerRecord,
  type SignedPeerRecord,
  type SigChainEvent,
} from './src/core/cryptoSigChain';
import {
  canActOnPeer,
  createDefaultGovernance,
  getPeerRoleList,
  isCreatorAccount,
  type CustomEmojiItem,
  type CustomSoundItem,
  type SpaceGovernanceState,
} from './src/core/rbac';
import { executeSlashCommand } from './src/core/botRuntime';
import type { ActiveGameActivity } from './src/core/customizationCatalog';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ChannelDef {
  id: string;
  name: string;
  kind: 'text' | 'voice';
  category: string;
  topic?: string;
  slowmodeSec?: number;
  isRulesChannel?: boolean;
  roomRules?: string[];
  requireRoomRulesAck?: boolean;
  userLimit?: number;
  bitrateKbps?: number;
  nsfw?: boolean;
}

interface VoiceChannelStatusInfo {
  text: string;
  updatedBy: string;
  updatedAtMs: number;
}

interface SpaceRoomState {
  spaceId: string;
  spaceName: string;
  channels: ChannelDef[];
  crdtLog: CrdtMessageEntry[];
  sigChain: SigChainEvent[];
  governance: SpaceGovernanceState;
  voiceStatuses: Record<string, VoiceChannelStatusInfo>;
}

interface ActiveSoundEffect {
  soundId: string;
  name: string;
  emoji: string;
  startedAtMs: number;
}

interface ConnectedSocket {
  ws: WebSocket;
  peerId: string;
  spaceId: string;
  voiceChannelId: string | null;
  voiceJoinedAtMs: number | null;
  sharingScreen: boolean;
  micMuted: boolean;
  serverMuted: boolean;
  deafened: boolean;
  speaking: boolean;
  activeSoundEffect: ActiveSoundEffect | null;
  statusKind: 'online' | 'idle' | 'dnd';
  customStatus: string;
  avatarColor: string;
  currentActivity: ActiveGameActivity | null;
  noiseMode: string;
}

const PORT = 3000;

const dhtPeerRecords = new Map<string, SignedPeerRecord>();
const blobStore = new Map<
  string,
  { name: string; mimeType: string; base64: string; size: number }
>();
const MAX_BLOB_COUNT = 200;
const MAX_TOTAL_BLOB_BYTES = 150 * 1024 * 1024;
let totalBlobBytes = 0;
const spaces = new Map<string, SpaceRoomState>();
const connectedClients = new Map<WebSocket, ConnectedSocket>();

function isPeerBlockedInRoom(room: SpaceRoomState, peerId: string): boolean {
  if (!peerId || isCreatorAccount(room.governance, peerId)) return false;
  return room.governance.blockedPeers.includes(peerId);
}

function hasChannelManagePower(room: SpaceRoomState, peerId: string): boolean {
  if (isCreatorAccount(room.governance, peerId)) return true;
  return getPeerRoleList(room.governance, peerId).some(
    (r) => r.permissions.ADMINISTRATOR || r.permissions.MANAGE_CHANNELS
  );
}

const DEFAULT_SPACE_ID = 'alligator-lan-default';

function createInitialDefaultSpace(): SpaceRoomState {
  const gov = createDefaultGovernance();
  gov.channelOverrides['rules'] = [
    {
      targetType: 'role',
      targetId: 'role-everyone',
      overrides: {
        VIEW_CHANNEL: 'allow',
        SEND_MESSAGES: 'deny',
        ADD_REACTIONS: 'allow',
      },
    },
  ];
  gov.channelOverrides['announcements'] = [
    {
      targetType: 'role',
      targetId: 'role-everyone',
      overrides: {
        VIEW_CHANNEL: 'allow',
        SEND_MESSAGES: 'deny',
        ADD_REACTIONS: 'allow',
      },
    },
  ];

  return {
    spaceId: DEFAULT_SPACE_ID,
    spaceName: 'Alligator Guild',
    channels: [
      {
        id: 'rules',
        name: 'правила-сервера',
        kind: 'text',
        category: 'Информация и правила',
        topic: 'Официальные правила локального P2P-сервера и онбординг',
        isRulesChannel: true,
      },
      {
        id: 'announcements',
        name: 'объявления',
        kind: 'text',
        category: 'Информация и правила',
        topic: 'Обновления сборки и расписание совместных игр/стримов',
      },
      {
        id: 'general',
        name: 'общий-чат',
        kind: 'text',
        category: 'Текстовые каналы',
        topic: 'Локальный P2P чат с CRDT-историей, эмодзи, ответами и обменом файлами',
        roomRules: [
          'Обсуждайте любые темы без флуда и дублирования вложений.',
          'Крупные файлы сопровождайте коротким описанием.',
        ],
      },
      {
        id: 'gaming-streams',
        name: 'стримы-и-настройки',
        kind: 'text',
        category: 'Текстовые каналы',
        topic: 'Обсуждение профилей 4:4:4, 120 FPS и тестов NAT между сетями',
      },
      {
        id: 'dev-review',
        name: 'архитектура-alligator',
        kind: 'text',
        category: 'Разработка и сеть',
        topic: 'Ревью этапов 1–7, схемы CRDT и Rust/Tauri-контура для Windows 10/11',
      },
      {
        id: 'voice-lounge',
        name: 'Голосовая комната',
        kind: 'voice',
        category: 'Голос и трансляции',
        bitrateKbps: 128,
        userLimit: 0,
        roomRules: [
          'Включайте RNNoise/Krisp при шумной механической клавиатуре.',
          'Не перебивайте участников во время активного обсуждения.',
        ],
      },
      {
        id: 'stream-room',
        name: 'Стрим без лимитов (4K / 144 FPS)',
        kind: 'voice',
        category: 'Голос и трансляции',
        bitrateKbps: 510,
        userLimit: 0,
        roomRules: [
          'Максимальный битрейт 4K/144 FPS открыт для всех участников.',
          'Предупреждайте голосом перед записью экрана.',
        ],
      },
    ],
    crdtLog: [
      {
        id: 'seed-rules-1',
        spaceId: DEFAULT_SPACE_ID,
        channelId: 'rules',
        authorPeerId: '12D3KooWSeedNodeAlligator01',
        authorName: 'Seed-узел (--seed)',
        op: 'create',
        body: '### Правила пространства Alligator Guild\n1. **Уважение в сети:** без флуда и преднамеренной перегрузки голосовых комнат.\n2. **Стримы 4K/144 FPS:** предупреждайте участников перед записью экрана.\n3. **Безопасность файлов:** все вложения проверяются по хэшу SHA-256.',
        hlc: {
          wallMs: Date.now() - 240_000,
          counter: 0,
          nodeId: '12D3KooWSeedNodeAlligator01',
        },
        signature: 'seed-rules-sig',
      },
      {
        id: 'seed-msg-1',
        spaceId: DEFAULT_SPACE_ID,
        channelId: 'general',
        authorPeerId: '12D3KooWSeedNodeAlligator01',
        authorName: 'Seed-узел (--seed)',
        op: 'create',
        body: 'Добро пожаловать в **Alligator**! Локальный P2P-клиент с голосовым шумоподавлением **RNNoise / Krisp**, градиентными темами, значками приложения, игровой активностью и детальной иерархией ролей и прав каналов.',
        hlc: {
          wallMs: Date.now() - 180_000,
          counter: 0,
          nodeId: '12D3KooWSeedNodeAlligator01',
        },
        signature: 'seed-genesis',
      },
      {
        id: 'seed-msg-2',
        spaceId: DEFAULT_SPACE_ID,
        channelId: 'general',
        authorPeerId: '12D3KooWSeedNodeAlligator01',
        authorName: 'Seed-узел (--seed)',
        op: 'create',
        body: 'Откройте **Настройки сервера** (клик по названию пространства) чтобы настроить иерархию ролей, 3-позиционные права каналов (`✓ / — / ✕`), слоумод и правила, а внизу слева доступен переключатель **Шумоподавления Krisp / RNNoise**.',
        hlc: {
          wallMs: Date.now() - 120_000,
          counter: 1,
          nodeId: '12D3KooWSeedNodeAlligator01',
        },
        signature: 'seed-genesis-2',
      },
    ],
    sigChain: [],
    governance: gov,
    voiceStatuses: {},
  };
}

spaces.set(DEFAULT_SPACE_ID, createInitialDefaultSpace());

function broadcastToSpace(
  spaceId: string,
  payload: unknown,
  excludeWs?: WebSocket
) {
  const encoded = JSON.stringify(payload);
  for (const [sock, meta] of connectedClients.entries()) {
    if (
      meta.spaceId === spaceId &&
      sock !== excludeWs &&
      sock.readyState === WebSocket.OPEN
    ) {
      sock.send(encoded);
    }
  }
}

function getSpacePresence(spaceId: string) {
  const online: {
    peerId: string;
    record: SignedPeerRecord | undefined;
    voiceChannelId: string | null;
    voiceJoinedAtMs: number | null;
    sharingScreen: boolean;
    micMuted: boolean;
    serverMuted: boolean;
    deafened: boolean;
    speaking: boolean;
    activeSoundEffect: ActiveSoundEffect | null;
    statusKind: 'online' | 'idle' | 'dnd';
    customStatus: string;
    avatarColor: string;
    currentActivity: ActiveGameActivity | null;
    noiseMode: string;
  }[] = [];

  for (const meta of connectedClients.values()) {
    if (meta.spaceId === spaceId && meta.peerId) {
      online.push({
        peerId: meta.peerId,
        record: dhtPeerRecords.get(meta.peerId),
        voiceChannelId: meta.voiceChannelId,
        voiceJoinedAtMs: meta.voiceJoinedAtMs,
        sharingScreen: meta.sharingScreen,
        micMuted: meta.micMuted,
        serverMuted: meta.serverMuted,
        deafened: meta.deafened,
        speaking: meta.speaking,
        activeSoundEffect: meta.activeSoundEffect,
        statusKind: meta.statusKind,
        customStatus: meta.customStatus,
        avatarColor: meta.avatarColor,
        currentActivity: meta.currentActivity,
        noiseMode: meta.noiseMode,
      });
    }
  }
  return online;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      peersInDht: dhtPeerRecords.size,
      activeConnections: connectedClients.size,
      spaces: spaces.size,
    });
  });

  app.get('/api/dht/peers', (_req, res) => {
    res.json(Array.from(dhtPeerRecords.values()));
  });

  app.post('/api/dht/publish', async (req, res) => {
    const record = req.body as SignedPeerRecord;
    if (!record || !record.peerId || !record.signature) {
      res.status(400).json({ error: 'Invalid SignedPeerRecord' });
      return;
    }
    const check = await verifySignedPeerRecord(record);
    if (!check.valid) {
      res.status(400).json({ error: check.reason ?? 'Signature rejected' });
      return;
    }
    const prev = dhtPeerRecords.get(record.peerId);
    if (prev && prev.epochSeq > record.epochSeq) {
      res.status(409).json({ error: 'Stale epochSeq' });
      return;
    }
    dhtPeerRecords.set(record.peerId, record);
    res.json({ ok: true, record });
  });

  app.post('/api/blobs', (req, res) => {
    const { hash, name, mimeType, base64, size } = req.body as {
      hash: string;
      name: string;
      mimeType: string;
      base64: string;
      size: number;
    };
    if (!hash || !base64 || typeof base64 !== 'string') {
      res.status(400).json({ error: 'Missing hash or data' });
      return;
    }
    const byteSize = typeof size === 'number' && size > 0 ? size : base64.length;
    if (!blobStore.has(hash)) {
      while (
        blobStore.size >= MAX_BLOB_COUNT ||
        (totalBlobBytes + byteSize > MAX_TOTAL_BLOB_BYTES && blobStore.size > 0)
      ) {
        const oldestKey = blobStore.keys().next().value;
        if (!oldestKey) break;
        const evicted = blobStore.get(oldestKey);
        if (evicted) totalBlobBytes = Math.max(0, totalBlobBytes - evicted.size);
        blobStore.delete(oldestKey);
      }
      totalBlobBytes += byteSize;
    }
    blobStore.set(hash, {
      name: String(name || 'file').slice(0, 180),
      mimeType: String(mimeType || 'application/octet-stream').slice(0, 120),
      base64,
      size: byteSize,
    });
    res.json({ ok: true, hash });
  });

  app.get('/api/blobs/:hash', (req, res) => {
    const blob = blobStore.get(req.params.hash);
    if (!blob) {
      res.status(404).json({ error: 'Blob not found in local peer cache' });
      return;
    }
    res.json(blob);
  });

  app.post('/api/spaces/:spaceId/webhooks/:botId', (req, res) => {
    const { spaceId, botId } = req.params;
    const room = spaces.get(spaceId);
    if (!room) {
      res.status(404).json({ error: 'Space not found' });
      return;
    }
    const bot = room.governance.bots.find((b) => b.id === botId);
    if (!bot || !bot.enabled) {
      res.status(404).json({ error: 'Bot not found or disabled' });
      return;
    }
    const tokenHeader =
      (req.headers['x-bot-token'] as string | undefined) ||
      req.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (tokenHeader !== bot.webhookToken) {
      res.status(401).json({ error: 'Invalid webhook token' });
      return;
    }
    const { channelId = 'general', content } = req.body as {
      channelId?: string;
      content?: string;
    };
    if (!content?.trim()) {
      res.status(400).json({ error: 'Missing content' });
      return;
    }
    const now = Date.now();
    const entry: CrdtMessageEntry = {
      id: `whk-${bot.id}-${now}`,
      spaceId,
      channelId,
      authorPeerId: bot.botPeerId,
      authorName: bot.name,
      op: 'create',
      body: content.trim(),
      hlc: { wallMs: now, counter: 0, nodeId: bot.botPeerId },
      signature: `bot-sig-${now}`,
    };
    room.crdtLog = mergeCrdtEntries(room.crdtLog, [entry]);
    broadcastToSpace(spaceId, { type: 'crdt:delta', entries: [entry] });
    res.json({ ok: true, messageId: entry.id });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    connectedClients.set(ws, {
      ws,
      peerId: '',
      spaceId: DEFAULT_SPACE_ID,
      voiceChannelId: null,
      voiceJoinedAtMs: null,
      sharingScreen: false,
      micMuted: false,
      serverMuted: false,
      deafened: false,
      speaking: false,
      activeSoundEffect: null,
      statusKind: 'online',
      customStatus: '',
      avatarColor: '#166534',
      currentActivity: null,
      noiseMode: 'rnnoise',
    });

    ws.on('message', async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const clientMeta = connectedClients.get(ws);
      if (!clientMeta) return;

      if (msg.type === 'peer:announce') {
        const record = msg.record as SignedPeerRecord;
        const spaceId = (msg.spaceId as string) || DEFAULT_SPACE_ID;
        const spaceName = (msg.spaceName as string) || 'Alligator Guild';

        const check = await verifySignedPeerRecord(record);
        if (!check.valid) {
          ws.send(JSON.stringify({ type: 'error', message: check.reason }));
          return;
        }

        dhtPeerRecords.set(record.peerId, record);
        clientMeta.peerId = record.peerId;
        clientMeta.spaceId = spaceId;
        if (typeof msg.statusKind === 'string') {
          clientMeta.statusKind = msg.statusKind as 'online' | 'idle' | 'dnd';
        }
        if (typeof msg.customStatus === 'string') {
          clientMeta.customStatus = msg.customStatus;
        }
        if (typeof msg.avatarColor === 'string') {
          clientMeta.avatarColor = msg.avatarColor;
        }
        if ('currentActivity' in msg) {
          clientMeta.currentActivity =
            (msg.currentActivity as ActiveGameActivity | null) ?? null;
        }
        if (typeof msg.noiseMode === 'string') {
          clientMeta.noiseMode = msg.noiseMode;
        }

        if (!spaces.has(spaceId)) {
          spaces.set(spaceId, {
            spaceId,
            spaceName,
            channels: [
              {
                id: 'rules',
                name: 'правила',
                kind: 'text',
                category: 'Информация и правила',
                isRulesChannel: true,
              },
              {
                id: 'general',
                name: 'общий-чат',
                kind: 'text',
                category: 'Текстовые каналы',
              },
              {
                id: 'stream-room',
                name: 'Голос и стрим',
                kind: 'voice',
                category: 'Голос и трансляции',
              },
            ],
            crdtLog: [],
            sigChain: [],
            governance: createDefaultGovernance(),
            voiceStatuses: {},
          });
        }

        const room = spaces.get(spaceId)!;

        // Bind sovereign creatorPeerId permanently to the founding developer account on first connect
        if (!room.governance.creatorPeerId) {
          room.governance.creatorPeerId = record.peerId;
        }
        const hasAnyOwner = Object.values(room.governance.peerRoles).some(
          (roles) => roles.includes('role-owner')
        );
        if (!hasAnyOwner) {
          room.governance.peerRoles[record.peerId] = ['role-owner'];
        }

        ws.send(
          JSON.stringify({
            type: 'space:init',
            spaceId: room.spaceId,
            spaceName: room.spaceName,
            channels: room.channels,
            crdtLog: room.crdtLog,
            sigChain: room.sigChain,
            governance: room.governance,
            voiceStatuses: room.voiceStatuses,
            presence: getSpacePresence(spaceId),
          })
        );

        broadcastToSpace(
          spaceId,
          { type: 'presence:update', presence: getSpacePresence(spaceId) },
          ws
        );
        return;
      }

      if (msg.type === 'crdt:push') {
        const rawEntries = msg.entries;
        const room = spaces.get(clientMeta.spaceId);
        if (!room || !Array.isArray(rawEntries) || rawEntries.length === 0) return;
        if (isPeerBlockedInRoom(room, clientMeta.peerId)) return;

        const validEntries = (rawEntries as CrdtMessageEntry[]).filter(
          (e) =>
            e &&
            typeof e.id === 'string' &&
            typeof e.channelId === 'string' &&
            e.hlc &&
            typeof e.hlc.wallMs === 'number' &&
            e.authorPeerId === clientMeta.peerId
        );
        if (validEntries.length === 0) return;

        room.crdtLog = mergeCrdtEntries(room.crdtLog, validEntries);
        broadcastToSpace(
          clientMeta.spaceId,
          { type: 'crdt:delta', entries: validEntries },
          ws
        );
        return;
      }

      if (msg.type === 'typing:start') {
        const room = spaces.get(clientMeta.spaceId);
        if (room && isPeerBlockedInRoom(room, clientMeta.peerId)) return;
        broadcastToSpace(
          clientMeta.spaceId,
          {
            type: 'typing:peer',
            channelId: msg.channelId,
            peerId: clientMeta.peerId,
            displayName:
              dhtPeerRecords.get(clientMeta.peerId)?.displayName ?? 'Пир',
          },
          ws
        );
        return;
      }

      if (msg.type === 'channel:create') {
        const channel = msg.channel as ChannelDef;
        const room = spaces.get(clientMeta.spaceId);
        if (!room || !channel?.id || isPeerBlockedInRoom(room, clientMeta.peerId)) {
          return;
        }
        if (!hasChannelManagePower(room, clientMeta.peerId)) return;
        if (!room.channels.some((c) => c.id === channel.id)) {
          room.channels.push(channel);
          broadcastToSpace(clientMeta.spaceId, {
            type: 'channels:update',
            channels: room.channels,
          });
        }
        return;
      }

      if (msg.type === 'channels:sync') {
        const channels = msg.channels as ChannelDef[];
        const room = spaces.get(clientMeta.spaceId);
        if (
          !room ||
          !Array.isArray(channels) ||
          isPeerBlockedInRoom(room, clientMeta.peerId) ||
          !hasChannelManagePower(room, clientMeta.peerId)
        ) {
          return;
        }
        room.channels = channels;
        broadcastToSpace(clientMeta.spaceId, {
          type: 'channels:update',
          channels: room.channels,
        });
        return;
      }

      if (msg.type === 'governance:update') {
        const governance = msg.governance as SpaceGovernanceState;
        const room = spaces.get(clientMeta.spaceId);
        if (!room || !governance?.roles) return;

        const isCreator = isCreatorAccount(room.governance, clientMeta.peerId);
        const actorRoles = getPeerRoleList(room.governance, clientMeta.peerId);
        const canManageGov =
          isCreator ||
          actorRoles.some(
            (r) =>
              r.permissions.ADMINISTRATOR ||
              r.permissions.MANAGE_ROLES ||
              r.permissions.MANAGE_CHANNELS ||
              r.permissions.MANAGE_BOTS
          );
        if (!canManageGov) return;

        // Preserve immutable creatorPeerId unless changed by Creator themselves, and never allow blocking the Creator
        const lockedCreatorId = isCreator
          ? governance.creatorPeerId ?? room.governance.creatorPeerId
          : room.governance.creatorPeerId;
        const sanitizedBlocked = (governance.blockedPeers ?? []).filter(
          (pid) => pid !== lockedCreatorId
        );

        room.governance = {
          ...governance,
          creatorPeerId: lockedCreatorId,
          blockedPeers: sanitizedBlocked,
        };
        broadcastToSpace(clientMeta.spaceId, {
          type: 'governance:update',
          governance: room.governance,
        });
        return;
      }

      if (msg.type === 'rules:accept') {
        const room = spaces.get(clientMeta.spaceId);
        if (!room || !clientMeta.peerId) return;
        if (!room.governance.rulesAcceptedPeers.includes(clientMeta.peerId)) {
          room.governance.rulesAcceptedPeers.push(clientMeta.peerId);
          broadcastToSpace(clientMeta.spaceId, {
            type: 'governance:update',
            governance: room.governance,
          });
        }
        return;
      }

      if (msg.type === 'voice:state') {
        const room = spaces.get(clientMeta.spaceId);
        if (
          room &&
          isPeerBlockedInRoom(room, clientMeta.peerId) &&
          msg.voiceChannelId
        ) {
          return;
        }
        if ('voiceChannelId' in msg) {
          const nextVoiceId = (msg.voiceChannelId as string | null) ?? null;
          const prevVoiceId = clientMeta.voiceChannelId;
          clientMeta.voiceChannelId = nextVoiceId;
          if (!prevVoiceId && nextVoiceId) {
            clientMeta.voiceJoinedAtMs = Date.now();
          } else if (!nextVoiceId) {
            clientMeta.voiceJoinedAtMs = null;
          }
        }
        if ('sharingScreen' in msg) {
          clientMeta.sharingScreen = Boolean(msg.sharingScreen);
        }
        if ('micMuted' in msg) {
          clientMeta.micMuted = Boolean(msg.micMuted);
        }
        if ('deafened' in msg) {
          clientMeta.deafened = Boolean(msg.deafened);
        }
        if ('speaking' in msg) {
          clientMeta.speaking = Boolean(msg.speaking);
        }
        if (typeof msg.noiseMode === 'string') {
          clientMeta.noiseMode = msg.noiseMode;
        }
        broadcastToSpace(clientMeta.spaceId, {
          type: 'presence:update',
          presence: getSpacePresence(clientMeta.spaceId),
        });
        return;
      }

      if (msg.type === 'voice-status:set') {
        const room = spaces.get(clientMeta.spaceId);
        if (!room || isPeerBlockedInRoom(room, clientMeta.peerId)) return;
        const channelId = msg.channelId as string;
        const rawText =
          typeof msg.text === 'string' ? msg.text.trim().slice(0, 90) : '';
        if (!channelId) return;
        if (!rawText) {
          delete room.voiceStatuses[channelId];
        } else {
          room.voiceStatuses[channelId] = {
            text: rawText,
            updatedBy:
              dhtPeerRecords.get(clientMeta.peerId)?.displayName ?? 'Участник',
            updatedAtMs: Date.now(),
          };
        }
        broadcastToSpace(clientMeta.spaceId, {
          type: 'voice-statuses:update',
          voiceStatuses: room.voiceStatuses,
        });
        return;
      }

      if (msg.type === 'voice:sound-trigger') {
        const room = spaces.get(clientMeta.spaceId);
        const reqSound = msg.sound as CustomSoundItem | undefined;
        if (
          !room ||
          !reqSound ||
          !clientMeta.peerId ||
          !clientMeta.voiceChannelId ||
          isPeerBlockedInRoom(room, clientMeta.peerId)
        ) {
          return;
        }
        const canonicalSound =
          room.governance.customSounds?.find((s) => s.id === reqSound.id) ??
          (reqSound.kind === 'synth' ? reqSound : undefined);
        if (!canonicalSound) return;

        const startedAtMs = Date.now();
        clientMeta.activeSoundEffect = {
          soundId: canonicalSound.id,
          name: canonicalSound.name,
          emoji: canonicalSound.emoji,
          startedAtMs,
        };
        broadcastToSpace(clientMeta.spaceId, {
          type: 'voice:sound-played',
          peerId: clientMeta.peerId,
          displayName:
            dhtPeerRecords.get(clientMeta.peerId)?.displayName ?? 'Участник',
          channelId: clientMeta.voiceChannelId,
          sound: canonicalSound,
        });
        broadcastToSpace(clientMeta.spaceId, {
          type: 'presence:update',
          presence: getSpacePresence(clientMeta.spaceId),
        });
        setTimeout(() => {
          if (
            clientMeta.activeSoundEffect?.startedAtMs === startedAtMs &&
            connectedClients.has(ws)
          ) {
            clientMeta.activeSoundEffect = null;
            broadcastToSpace(clientMeta.spaceId, {
              type: 'presence:update',
              presence: getSpacePresence(clientMeta.spaceId),
            });
          }
        }, 2600);
        return;
      }

      if (msg.type === 'custom-emoji:add') {
        const room = spaces.get(clientMeta.spaceId);
        const emoji = msg.emoji as CustomEmojiItem | undefined;
        if (
          !room ||
          !emoji?.id ||
          !emoji?.name ||
          !emoji?.imageDataUrl ||
          isPeerBlockedInRoom(room, clientMeta.peerId) ||
          !emoji.imageDataUrl.startsWith('data:image/') ||
          emoji.imageDataUrl.length > 260_000
        ) {
          return;
        }
        const cleanName = emoji.name
          .toLowerCase()
          .replace(/[^a-z0-9а-яё_-]/gi, '_')
          .slice(0, 28);
        if (!cleanName) return;
        const list = room.governance.customEmojis ?? [];
        if (list.length >= 64) return;
        room.governance.customEmojis = [
          ...list.filter((e) => e.name !== cleanName),
          { ...emoji, name: cleanName },
        ];
        broadcastToSpace(clientMeta.spaceId, {
          type: 'governance:update',
          governance: room.governance,
        });
        return;
      }

      if (msg.type === 'custom-emoji:remove') {
        const room = spaces.get(clientMeta.spaceId);
        const id = msg.id as string;
        if (!room || !id || isPeerBlockedInRoom(room, clientMeta.peerId)) return;
        room.governance.customEmojis = (
          room.governance.customEmojis ?? []
        ).filter((e) => e.id !== id);
        broadcastToSpace(clientMeta.spaceId, {
          type: 'governance:update',
          governance: room.governance,
        });
        return;
      }

      if (msg.type === 'custom-sound:add') {
        const room = spaces.get(clientMeta.spaceId);
        const sound = msg.sound as CustomSoundItem | undefined;
        if (
          !room ||
          !sound?.id ||
          !sound?.name ||
          isPeerBlockedInRoom(room, clientMeta.peerId)
        ) {
          return;
        }
        if (
          sound.kind === 'audio' &&
          (!sound.audioDataUrl ||
            !sound.audioDataUrl.startsWith('data:audio/') ||
            sound.audioDataUrl.length > 1_200_000)
        ) {
          return;
        }
        const list = room.governance.customSounds ?? [];
        if (list.length >= 48) return;
        room.governance.customSounds = [
          ...list,
          { ...sound, name: sound.name.trim().slice(0, 32) },
        ];
        broadcastToSpace(clientMeta.spaceId, {
          type: 'governance:update',
          governance: room.governance,
        });
        return;
      }

      if (msg.type === 'custom-sound:remove') {
        const room = spaces.get(clientMeta.spaceId);
        const id = msg.id as string;
        if (!room || !id || isPeerBlockedInRoom(room, clientMeta.peerId)) return;
        room.governance.customSounds = (
          room.governance.customSounds ?? []
        ).filter((s) => s.id !== id);
        broadcastToSpace(clientMeta.spaceId, {
          type: 'governance:update',
          governance: room.governance,
        });
        return;
      }

      if (msg.type === 'profile:update') {
        if (typeof msg.statusKind === 'string') {
          clientMeta.statusKind = msg.statusKind as 'online' | 'idle' | 'dnd';
        }
        if (typeof msg.customStatus === 'string') {
          clientMeta.customStatus = msg.customStatus;
        }
        if (typeof msg.avatarColor === 'string') {
          clientMeta.avatarColor = msg.avatarColor;
        }
        if ('currentActivity' in msg) {
          clientMeta.currentActivity =
            (msg.currentActivity as ActiveGameActivity | null) ?? null;
        }
        if (typeof msg.noiseMode === 'string') {
          clientMeta.noiseMode = msg.noiseMode;
        }
        broadcastToSpace(clientMeta.spaceId, {
          type: 'presence:update',
          presence: getSpacePresence(clientMeta.spaceId),
        });
        return;
      }

      if (msg.type === 'bot:command') {
        const room = spaces.get(clientMeta.spaceId);
        if (!room || isPeerBlockedInRoom(room, clientMeta.peerId)) return;
        const rawInput = (msg.rawInput as string) || '';
        const channelId = (msg.channelId as string) || 'general';
        const invokerName =
          dhtPeerRecords.get(clientMeta.peerId)?.displayName ?? 'Участник';
        const voicePeerCount = Array.from(connectedClients.values()).filter(
          (c) => c.spaceId === clientMeta.spaceId && c.voiceChannelId
        ).length;
        const result = executeSlashCommand(rawInput, {
          spaceName: room.spaceName,
          onlinePeerCount: getSpacePresence(clientMeta.spaceId).length,
          voicePeerCount,
          crdtLogCount: room.crdtLog.length,
          governance: room.governance,
          invokerName,
        });
        if (!result) return;
        const now = Date.now();
        const entry: CrdtMessageEntry = {
          id: `bot-${result.bot.id}-${now}-${Math.floor(Math.random() * 999)}`,
          spaceId: clientMeta.spaceId,
          channelId,
          authorPeerId: result.bot.botPeerId,
          authorName: result.bot.name,
          op: 'create',
          body: result.replyMarkdown,
          hlc: { wallMs: now, counter: 1, nodeId: result.bot.botPeerId },
          signature: `bot-cmd-${now}`,
        };
        room.crdtLog = mergeCrdtEntries(room.crdtLog, [entry]);
        broadcastToSpace(clientMeta.spaceId, {
          type: 'crdt:delta',
          entries: [entry],
        });
        return;
      }

      if (msg.type === 'admin:block-peer') {
        const room = spaces.get(clientMeta.spaceId);
        if (!room) return;
        const action = msg.action as 'block' | 'unblock';
        const targetPeerId = msg.targetPeerId as string;
        if (!targetPeerId || isCreatorAccount(room.governance, targetPeerId)) {
          return;
        }
        const actorRoles = getPeerRoleList(room.governance, clientMeta.peerId);
        const hasPower =
          isCreatorAccount(room.governance, clientMeta.peerId) ||
          actorRoles.some(
            (r) => r.permissions.ADMINISTRATOR || r.permissions.KICK_MEMBERS
          );
        if (!hasPower || !canActOnPeer(room.governance, clientMeta.peerId, targetPeerId)) {
          return;
        }

        if (action === 'block') {
          if (!room.governance.blockedPeers.includes(targetPeerId)) {
            room.governance.blockedPeers.push(targetPeerId);
          }
          for (const [sock, targetMeta] of connectedClients.entries()) {
            if (
              targetMeta.peerId === targetPeerId &&
              targetMeta.spaceId === clientMeta.spaceId
            ) {
              targetMeta.voiceChannelId = null;
              targetMeta.voiceJoinedAtMs = null;
              targetMeta.sharingScreen = false;
              targetMeta.speaking = false;
              if (sock.readyState === WebSocket.OPEN) {
                sock.send(
                  JSON.stringify({
                    type: 'admin:applied',
                    action: 'blocked',
                    byName:
                      dhtPeerRecords.get(clientMeta.peerId)?.displayName ??
                      'Создатель',
                  })
                );
              }
            }
          }
        } else {
          room.governance.blockedPeers = room.governance.blockedPeers.filter(
            (pid) => pid !== targetPeerId
          );
        }

        broadcastToSpace(clientMeta.spaceId, {
          type: 'governance:update',
          governance: room.governance,
        });
        broadcastToSpace(clientMeta.spaceId, {
          type: 'presence:update',
          presence: getSpacePresence(clientMeta.spaceId),
        });
        return;
      }

      if (msg.type === 'admin:voice-action') {
        const room = spaces.get(clientMeta.spaceId);
        if (!room) return;
        const actorRoles = getPeerRoleList(room.governance, clientMeta.peerId);
        const action = msg.action as
          | 'move'
          | 'server_mute'
          | 'server_unmute'
          | 'kick_voice';
        const targetPeerId = msg.targetPeerId as string;
        const targetChannelId = msg.targetChannelId as string | undefined;

        if (!canActOnPeer(room.governance, clientMeta.peerId, targetPeerId)) {
          return;
        }

        const isCreator = isCreatorAccount(room.governance, clientMeta.peerId);
        const isAdmin =
          isCreator || actorRoles.some((r) => r.permissions.ADMINISTRATOR);
        const canMove =
          isAdmin || actorRoles.some((r) => r.permissions.MOVE_MEMBERS);
        const canMute =
          isAdmin || actorRoles.some((r) => r.permissions.MUTE_MEMBERS);
        const canKick =
          isAdmin || actorRoles.some((r) => r.permissions.KICK_MEMBERS);

        if (
          (action === 'move' && !canMove) ||
          ((action === 'server_mute' || action === 'server_unmute') &&
            !canMute) ||
          (action === 'kick_voice' && !canKick)
        ) {
          return;
        }

        for (const [sock, targetMeta] of connectedClients.entries()) {
          if (
            targetMeta.peerId === targetPeerId &&
            targetMeta.spaceId === clientMeta.spaceId
          ) {
            if (action === 'move' && targetChannelId) {
              targetMeta.voiceChannelId = targetChannelId;
              if (!targetMeta.voiceJoinedAtMs) {
                targetMeta.voiceJoinedAtMs = Date.now();
              }
            } else if (action === 'server_mute') {
              targetMeta.serverMuted = true;
              targetMeta.micMuted = true;
              targetMeta.speaking = false;
            } else if (action === 'server_unmute') {
              targetMeta.serverMuted = false;
              targetMeta.micMuted = false;
            } else if (action === 'kick_voice') {
              targetMeta.voiceChannelId = null;
              targetMeta.voiceJoinedAtMs = null;
              targetMeta.sharingScreen = false;
              targetMeta.speaking = false;
            }
            if (sock.readyState === WebSocket.OPEN) {
              sock.send(
                JSON.stringify({
                  type: 'admin:applied',
                  action,
                  targetChannelId,
                  byName:
                    dhtPeerRecords.get(clientMeta.peerId)?.displayName ??
                    'Модератор',
                })
              );
            }
          }
        }
        broadcastToSpace(clientMeta.spaceId, {
          type: 'presence:update',
          presence: getSpacePresence(clientMeta.spaceId),
        });
        return;
      }

      if (msg.type === 'rtc:signal') {
        const targetPeerId = msg.targetPeerId as string;
        for (const [sock, meta] of connectedClients.entries()) {
          if (
            meta.peerId === targetPeerId &&
            meta.spaceId === clientMeta.spaceId &&
            sock.readyState === WebSocket.OPEN
          ) {
            sock.send(
              JSON.stringify({
                type: 'rtc:signal',
                fromPeerId: clientMeta.peerId,
                signal: msg.signal,
              })
            );
          }
        }
      }
    });

    ws.on('close', () => {
      const meta = connectedClients.get(ws);
      connectedClients.delete(ws);
      if (meta?.spaceId) {
        broadcastToSpace(meta.spaceId, {
          type: 'presence:update',
          presence: getSpacePresence(meta.spaceId),
        });
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Alligator P2P & Review workspace listening on http://0.0.0.0:${PORT}`
    );
  });
}

startServer();
