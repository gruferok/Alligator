import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  compactCrdtLog,
  materializeCrdtMessages,
  mergeCrdtEntries,
  receiveHlc,
  tickHlc,
  type CrdtMessageEntry,
  type CrdtSnapshot,
  type FileAttachmentMeta,
  type HlcTimestamp,
  type MaterializedMessage,
} from '../core/crdt';
import {
  createSignedPeerRecord,
  exportAccountBackupToken,
  importAccountBackupToken,
  loadOrCreateLocalIdentity,
  sha256Hex,
  signCanonicalPayload,
  type LocalKeyIdentity,
  type NatType,
  type SignedPeerRecord,
} from '../core/cryptoSigChain';
import {
  applySenderOptimizations,
  buildDisplayMediaOptions,
  DEFAULT_STREAM_PROFILES,
  type StreamProfileConfig,
} from '../core/streamProfile';
import { soundEngine } from '../core/soundEngine';
import {
  createVoiceDspPipeline,
  DEFAULT_VOICE_DSP,
  type NoiseSuppressionMode,
  type VoiceDspConfig,
  type VoiceDspHandle,
  type VoiceDspTelemetry,
} from '../core/voiceDsp';
import {
  DEFAULT_REGISTERED_GAMES,
  type ActiveGameActivity,
  type RegisteredGameEntry,
} from '../core/customizationCatalog';
import {
  createDefaultGovernance,
  isCreatorAccount,
  type CustomEmojiItem,
  type CustomSoundItem,
  type SpaceGovernanceState,
} from '../core/rbac';
import {
  DEFAULT_USAGE_STATS,
  type UsageStatsData,
} from '../core/usageStats';

export interface VoiceChannelStatusInfo {
  text: string;
  updatedBy: string;
  updatedAtMs: number;
}

export interface SpaceChannel {
  id: string;
  name: string;
  kind: 'text' | 'voice';
  category?: string;
  topic?: string;
  slowmodeSec?: number;
  isRulesChannel?: boolean;
  roomRules?: string[];
  requireRoomRulesAck?: boolean;
  userLimit?: number;
  bitrateKbps?: number;
  nsfw?: boolean;
}

export interface ActiveSoundEffect {
  soundId: string;
  name: string;
  emoji: string;
  startedAtMs: number;
}

export interface OnlinePeerPresence {
  peerId: string;
  record?: SignedPeerRecord;
  voiceChannelId: string | null;
  voiceJoinedAtMs?: number | null;
  sharingScreen: boolean;
  micMuted: boolean;
  serverMuted?: boolean;
  deafened: boolean;
  speaking: boolean;
  activeSoundEffect?: ActiveSoundEffect | null;
  statusKind: 'online' | 'idle' | 'dnd';
  customStatus: string;
  avatarColor: string;
  currentActivity?: ActiveGameActivity | null;
  noiseMode?: string;
}

export interface LiveRtcStats {
  outboundMbps: number;
  inboundMbps: number;
  fps: number;
  width: number;
  height: number;
  rttMs: number;
  packetsLost: number;
  jitterMs: number;
  codecName: string;
}

export type ThemePreset = 'obsidian' | 'amoled' | 'alligator' | 'nord' | 'paper';
export type MessageDensity = 'cozy' | 'compact';

export interface UiCustomization {
  theme: ThemePreset;
  accentHex: string;
  appIconId: string;
  gradientThemeId: string;
  gradientBackdropEnabled: boolean;
  saturationPct: number;
  highContrast: boolean;
  density: MessageDensity;
  fontScale: 'sm' | 'md' | 'lg';
  soundEnabled: boolean;
  soundVolume: number;
  statusKind: 'online' | 'idle' | 'dnd';
  customStatus: string;
  avatarColor: string;
  micDeviceId: string;
  micSensitivity: number;
  dspConfig: VoiceDspConfig;
  registeredGames: RegisteredGameEntry[];
  currentActivity: ActiveGameActivity | null;
  shareActivity: boolean;
  allowDirectStreamInvite: boolean;
}

const DEFAULT_UI_CONFIG: UiCustomization = {
  theme: 'obsidian',
  accentHex: '#22C55E',
  appIconId: 'alligator_emerald',
  gradientThemeId: 'mint_breeze',
  gradientBackdropEnabled: true,
  saturationPct: 100,
  highContrast: false,
  density: 'cozy',
  fontScale: 'md',
  soundEnabled: true,
  soundVolume: 0.45,
  statusKind: 'online',
  customStatus: 'Готов к созвону P2P',
  avatarColor: '#166534',
  micDeviceId: 'default',
  micSensitivity: 18,
  dspConfig: DEFAULT_VOICE_DSP,
  registeredGames: DEFAULT_REGISTERED_GAMES,
  currentActivity: null,
  shareActivity: true,
  allowDirectStreamInvite: true,
};

const STORAGE_NAME_KEY = 'alligator_display_name';
const STORAGE_UI_KEY = 'alligator_ui_config_v3';
const STORAGE_LOG_PREFIX = 'alligator_crdt_log_';
const STORAGE_USAGE_KEY = 'alligator_usage_stats_v1';
const STORAGE_ROOM_RULES_KEY = 'alligator_room_rules_ack_v1';

export function useP2PMesh() {
  const [identity, setIdentity] = useState<LocalKeyIdentity | null>(null);
  const [localRecord, setLocalRecord] = useState<SignedPeerRecord | null>(null);
  const [wsStatus, setWsStatus] = useState<
    'connecting' | 'connected' | 'reconnecting'
  >('connecting');
  const [spaceId, setSpaceId] = useState('alligator-lan-default');
  const [spaceName, setSpaceName] = useState('Alligator Guild');
  const [channels, setChannels] = useState<SpaceChannel[]>([
    {
      id: 'rules',
      name: 'правила-сервера',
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
      id: 'voice-lounge',
      name: 'Голосовая комната',
      kind: 'voice',
      category: 'Голос и трансляции',
    },
    {
      id: 'stream-room',
      name: 'Стрим без лимитов (4K / 144 FPS)',
      kind: 'voice',
      category: 'Голос и трансляции',
    },
  ]);
  const [activeChannelId, setActiveChannelId] = useState('general');
  const [governance, setGovernance] = useState<SpaceGovernanceState>(() =>
    createDefaultGovernance()
  );
  const [crdtEntries, setCrdtEntries] = useState<CrdtMessageEntry[]>([]);
  const [snapshot, setSnapshot] = useState<CrdtSnapshot | undefined>(undefined);
  const [presence, setPresence] = useState<OnlinePeerPresence[]>([]);
  const [typingPeers, setTypingPeers] = useState<
    Record<string, { name: string; channelId: string; expiresAt: number }>
  >({});
  const [voiceChannelId, setVoiceChannelId] = useState<string | null>(null);
  const [localVoiceJoinedAtMs, setLocalVoiceJoinedAtMs] = useState<number | null>(null);
  const [voiceStatuses, setVoiceStatuses] = useState<
    Record<string, VoiceChannelStatusInfo>
  >({});
  const [acceptedRoomRules, setAcceptedRoomRules] = useState<
    Record<string, boolean>
  >(() => {
    try {
      const raw = localStorage.getItem(STORAGE_ROOM_RULES_KEY);
      if (raw) return JSON.parse(raw) as Record<string, boolean>;
    } catch {
      // Ignore
    }
    return {};
  });
  const [usageStats, setUsageStats] = useState<UsageStatsData>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_USAGE_KEY);
      if (raw) {
        return {
          ...DEFAULT_USAGE_STATS,
          ...(JSON.parse(raw) as Partial<UsageStatsData>),
        };
      }
    } catch {
      // Ignore
    }
    return { ...DEFAULT_USAGE_STATS, firstSeenAtMs: Date.now() };
  });
  const [micMuted, setMicMuted] = useState(false);
  const [serverMuted, setServerMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [adminNotice, setAdminNotice] = useState<string | null>(null);
  const [dspTelemetry, setDspTelemetry] = useState<VoiceDspTelemetry>({
    inputLevelPct: 0,
    outputLevelPct: 0,
    noiseFloorDb: -60,
    reductionDb: 0,
    gateOpen: false,
    speaking: false,
  });
  const [lastSentAtByChannel, setLastSentAtByChannel] = useState<
    Record<string, number>
  >({});
  const [streamProfile, setStreamProfile] = useState<StreamProfileConfig>(
    DEFAULT_STREAM_PROFILES.crisp_code_text
  );
  const [localScreenStream, setLocalScreenStream] =
    useState<MediaStream | null>(null);
  const [localMicStream, setLocalMicStream] = useState<MediaStream | null>(
    null
  );
  const [remoteStreams, setRemoteStreams] = useState<
    Record<string, MediaStream>
  >({});
  const [rtcStats, setRtcStats] = useState<LiveRtcStats>({
    outboundMbps: 0,
    inboundMbps: 0,
    fps: 0,
    width: 0,
    height: 0,
    rttMs: 0,
    packetsLost: 0,
    jitterMs: 0,
    codecName: 'Opus / WebRTC',
  });
  const [uiConfig, setUiConfig] = useState<UiCustomization>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_UI_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UiCustomization>;
        return {
          ...DEFAULT_UI_CONFIG,
          ...parsed,
          dspConfig: { ...DEFAULT_VOICE_DSP, ...(parsed.dspConfig ?? {}) },
          registeredGames:
            parsed.registeredGames ?? DEFAULT_REGISTERED_GAMES,
        };
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_UI_CONFIG;
  });

  const [networkConfig, setNetworkConfig] = useState<{
    ipv4Public: string;
    ipv4Port: number;
    lanIp: string;
    meshVpnIp: string;
    hasUpnp: boolean;
    natType: NatType;
    mode: 'desktop' | 'headless-seed';
    ddnsHost: string;
  }>({
    ipv4Public: '95.24.112.40',
    ipv4Port: 51820,
    lanIp: '192.168.1.42',
    meshVpnIp: '',
    hasUpnp: true,
    natType: 'full_cone',
    mode: 'desktop',
    ddnsHost: '',
  });

  const wsRef = useRef<WebSocket | null>(null);
  const hlcRef = useRef<HlcTimestamp>({
    wallMs: Date.now(),
    counter: 0,
    nodeId: 'init',
  });
  const peerConnsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingEntriesRef = useRef<CrdtMessageEntry[]>([]);
  const localScreenRef = useRef<MediaStream | null>(null);
  const rawMicRef = useRef<MediaStream | null>(null);
  const processedMicRef = useRef<MediaStream | null>(null);
  const dspHandleRef = useRef<VoiceDspHandle | null>(null);
  const prevBytesRef = useRef<{ out: number; in: number; ts: number }>({
    out: 0,
    in: 0,
    ts: Date.now(),
  });
  const lastTypingEmitRef = useRef<number>(0);
  const lastSpeakingSentRef = useRef<boolean>(false);
  const voiceChannelIdRef = useRef<string | null>(null);
  const deafenedRef = useRef<boolean>(false);
  const streamProfileRef = useRef<StreamProfileConfig>(streamProfile);
  const usageStatsRef = useRef<UsageStatsData>(usageStats);
  voiceChannelIdRef.current = voiceChannelId;
  deafenedRef.current = deafened;
  streamProfileRef.current = streamProfile;

  const commitUsageStats = useCallback(
    (updater: (prev: UsageStatsData) => UsageStatsData) => {
      const next = updater(usageStatsRef.current);
      usageStatsRef.current = next;
      setUsageStats(next);
      try {
        localStorage.setItem(STORAGE_USAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
    },
    []
  );

  // Track usage time stats in ref every 1s (zero React re-renders) and flush every 10s or on page hide
  useEffect(() => {
    const krispOn =
      uiConfig.dspConfig.mode === 'rnnoise' ||
      uiConfig.dspConfig.mode === 'krisp_max';
    let ticks = 0;

    const persistUsage = () => {
      try {
        localStorage.setItem(
          STORAGE_USAGE_KEY,
          JSON.stringify(usageStatsRef.current)
        );
      } catch {
        // Ignore
      }
    };

    const timer = setInterval(() => {
      const cur = usageStatsRef.current;
      usageStatsRef.current = {
        ...cur,
        appOnlineSeconds: cur.appOnlineSeconds + 1,
        voiceSeconds: voiceChannelId ? cur.voiceSeconds + 1 : cur.voiceSeconds,
        streamSeconds: localScreenStream
          ? cur.streamSeconds + 1
          : cur.streamSeconds,
        krispActiveSeconds:
          voiceChannelId && !micMuted && !deafened && krispOn
            ? cur.krispActiveSeconds + 1
            : cur.krispActiveSeconds,
      };
      ticks += 1;
      if (ticks % 10 === 0) {
        setUsageStats({ ...usageStatsRef.current });
        persistUsage();
      }
    }, 1000);

    const onVisibilityOrUnload = () => {
      if (document.visibilityState === 'hidden') {
        setUsageStats({ ...usageStatsRef.current });
        persistUsage();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityOrUnload);
    window.addEventListener('beforeunload', persistUsage);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityOrUnload);
      window.removeEventListener('beforeunload', persistUsage);
      persistUsage();
    };
  }, [voiceChannelId, localScreenStream, micMuted, deafened, uiConfig.dspConfig.mode]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_ROOM_RULES_KEY,
        JSON.stringify(acceptedRoomRules)
      );
    } catch {
      // Ignore
    }
  }, [acceptedRoomRules]);

  // Sync SoundEngine + DSP config + profile presence
  useEffect(() => {
    soundEngine.enabled = uiConfig.soundEnabled;
    soundEngine.volume = uiConfig.soundVolume;
    dspHandleRef.current?.updateConfig(uiConfig.dspConfig);

    try {
      localStorage.setItem(STORAGE_UI_KEY, JSON.stringify(uiConfig));
    } catch {
      // Ignore quota errors
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'profile:update',
          statusKind: uiConfig.statusKind,
          customStatus: uiConfig.customStatus,
          avatarColor: uiConfig.avatarColor,
          currentActivity: uiConfig.shareActivity ? uiConfig.currentActivity : null,
          noiseMode: uiConfig.dspConfig.mode,
        })
      );
    }
  }, [uiConfig]);

  // Restore local offline CRDT cache
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_LOG_PREFIX}${spaceId}`);
      if (saved) {
        const parsed = JSON.parse(saved) as CrdtMessageEntry[];
        if (Array.isArray(parsed)) {
          setCrdtEntries((prev) => mergeCrdtEntries(prev, parsed));
        }
      }
    } catch {
      // Ignore
    }
  }, [spaceId]);

  useEffect(() => {
    try {
      if (crdtEntries.length > 0) {
        localStorage.setItem(
          `${STORAGE_LOG_PREFIX}${spaceId}`,
          JSON.stringify(crdtEntries.slice(-250))
        );
      }
    } catch {
      // Ignore
    }
  }, [crdtEntries, spaceId]);

  // Load persistent local Ed25519/ECDSA identity (preserves Creator account PeerId across reloads)
  useEffect(() => {
    let cancelled = false;
    const savedName =
      localStorage.getItem(STORAGE_NAME_KEY) ||
      `WinPC-${Math.floor(100 + Math.random() * 900)}`;

    loadOrCreateLocalIdentity(savedName).then((id) => {
      if (cancelled) return;
      hlcRef.current = { wallMs: Date.now(), counter: 0, nodeId: id.peerId };
      setIdentity(id);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Re-sign SignedPeerRecord whenever identity or networkConfig changes
  useEffect(() => {
    if (!identity) return;
    let cancelled = false;
    createSignedPeerRecord(identity, {
      ipv4Public: networkConfig.ipv4Public,
      ipv4Port: networkConfig.ipv4Port,
      lanIp: networkConfig.lanIp,
      meshVpnIp: networkConfig.meshVpnIp || undefined,
      hasUpnp: networkConfig.hasUpnp,
      natType: networkConfig.natType,
      mode: networkConfig.mode,
      ddnsHost: networkConfig.ddnsHost || undefined,
      epochSeq: Math.floor(Date.now() / 1000),
      updatedAtMs: Date.now(),
      ttlMs: 900_000,
    }).then((rec) => {
      if (!cancelled) {
        setLocalRecord(rec);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'peer:announce',
              record: rec,
              spaceId,
              spaceName,
              statusKind: uiConfig.statusKind,
              customStatus: uiConfig.customStatus,
              avatarColor: uiConfig.avatarColor,
              currentActivity: uiConfig.shareActivity
                ? uiConfig.currentActivity
                : null,
              noiseMode: uiConfig.dspConfig.mode,
            })
          );
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [identity, networkConfig, spaceId, spaceName]);

  // Real-time Microphone DSP Chain (Krisp / RNNoise Spectral Gate + HPF + Compressor)
  useEffect(() => {
    if (!localMicStream || micMuted || deafened) {
      setDspTelemetry((prev) => ({
        ...prev,
        inputLevelPct: 0,
        outputLevelPct: 0,
        speaking: false,
        gateOpen: false,
      }));
      if (lastSpeakingSentRef.current) {
        lastSpeakingSentRef.current = false;
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({ type: 'voice:state', speaking: false })
          );
        }
      }
      dspHandleRef.current?.destroy();
      dspHandleRef.current = null;
      processedMicRef.current = null;
      return;
    }

    const handle = createVoiceDspPipeline(
      localMicStream,
      uiConfig.dspConfig,
      (telemetry) => {
        setDspTelemetry(telemetry);
        const speakingNow =
          telemetry.speaking &&
          telemetry.outputLevelPct >= Math.max(4, uiConfig.micSensitivity * 0.4);
        if (speakingNow !== lastSpeakingSentRef.current) {
          lastSpeakingSentRef.current = speakingNow;
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({ type: 'voice:state', speaking: speakingNow })
            );
          }
        }
      }
    );

    dspHandleRef.current = handle;
    processedMicRef.current = handle.processedStream;

    const processedAudioTrack = handle.processedStream.getAudioTracks()[0];
    if (processedAudioTrack) {
      for (const pc of peerConnsRef.current.values()) {
        const audioSender = pc
          .getSenders()
          .find((s) => s.track?.kind === 'audio');
        if (audioSender) {
          audioSender.replaceTrack(processedAudioTrack).catch(() => {});
        }
      }
    }

    return () => {
      handle.destroy();
      if (dspHandleRef.current === handle) {
        dspHandleRef.current = null;
      }
    };
  }, [localMicStream, micMuted, deafened]);

  // Clean up expired typing indicators
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setTypingPeers((prev) => {
        const next: typeof prev = {};
        let changed = false;
        for (const [k, v] of Object.entries(prev)) {
          if (v.expiresAt > now) {
            next[k] = v;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const sendSignal = useCallback((targetPeerId: string, signal: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'rtc:signal', targetPeerId, signal })
      );
    }
  }, []);

  const getOrCreatePeerConnection = useCallback(
    (remotePeerId: string): RTCPeerConnection => {
      const existing = peerConnsRef.current.get(remotePeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal(remotePeerId, {
            type: 'candidate',
            candidate: ev.candidate,
          });
        }
      };

      pc.ontrack = (ev) => {
        const stream = ev.streams[0] ?? new MediaStream([ev.track]);
        setRemoteStreams((prev) => ({ ...prev, [remotePeerId]: stream }));
      };

      if (localScreenRef.current) {
        for (const track of localScreenRef.current.getTracks()) {
          const sender = pc.addTrack(track, localScreenRef.current);
          if (track.kind === 'video') {
            applySenderOptimizations(sender, streamProfileRef.current);
          }
        }
      }
      const micToSend = processedMicRef.current ?? rawMicRef.current;
      if (micToSend) {
        for (const track of micToSend.getTracks()) {
          pc.addTrack(track, micToSend);
        }
      }

      peerConnsRef.current.set(remotePeerId, pc);
      return pc;
    },
    [sendSignal]
  );

  // WebSocket Rendezvous + Signaling lifecycle
  useEffect(() => {
    if (!localRecord) return;
    let closedByUser = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsStatus('connected');
        ws.send(
          JSON.stringify({
            type: 'peer:announce',
            record: localRecord,
            spaceId,
            spaceName,
            statusKind: uiConfig.statusKind,
            customStatus: uiConfig.customStatus,
            avatarColor: uiConfig.avatarColor,
            currentActivity: uiConfig.shareActivity
              ? uiConfig.currentActivity
              : null,
            noiseMode: uiConfig.dspConfig.mode,
          })
        );
        if (pendingEntriesRef.current.length > 0) {
          ws.send(
            JSON.stringify({
              type: 'crdt:push',
              entries: pendingEntriesRef.current,
            })
          );
          pendingEntriesRef.current = [];
        }
      };

      ws.onmessage = async (event) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }

        if (data.type === 'space:init') {
          if (Array.isArray(data.channels)) {
            setChannels(data.channels as SpaceChannel[]);
          }
          if (data.governance) {
            setGovernance(data.governance as SpaceGovernanceState);
          }
          if (data.voiceStatuses && typeof data.voiceStatuses === 'object') {
            setVoiceStatuses(
              data.voiceStatuses as Record<string, VoiceChannelStatusInfo>
            );
          }
          if (Array.isArray(data.crdtLog)) {
            const incoming = data.crdtLog as CrdtMessageEntry[];
            setCrdtEntries((prev) => mergeCrdtEntries(prev, incoming));
            for (const entry of incoming) {
              hlcRef.current = receiveHlc(
                hlcRef.current,
                entry.hlc,
                Date.now(),
                localRecord.peerId
              );
            }
          }
          if (Array.isArray(data.presence)) {
            setPresence(data.presence as OnlinePeerPresence[]);
          }
          return;
        }

        if (data.type === 'crdt:delta') {
          const incoming = (data.entries as CrdtMessageEntry[]) ?? [];
          setCrdtEntries((prev) => mergeCrdtEntries(prev, incoming));
          for (const entry of incoming) {
            hlcRef.current = receiveHlc(
              hlcRef.current,
              entry.hlc,
              Date.now(),
              localRecord.peerId
            );
            if (
              entry.op === 'create' &&
              entry.authorPeerId !== localRecord.peerId
            ) {
              const mentioned = entry.body
                .toLowerCase()
                .includes(`@${localRecord.displayName.toLowerCase()}`);
              soundEngine.play(mentioned ? 'mention' : 'message');
            }
          }
          return;
        }

        if (data.type === 'typing:peer') {
          const peerId = data.peerId as string;
          const name = data.displayName as string;
          const channelId = data.channelId as string;
          setTypingPeers((prev) => ({
            ...prev,
            [peerId]: { name, channelId, expiresAt: Date.now() + 3200 },
          }));
          return;
        }

        if (data.type === 'channels:update' && Array.isArray(data.channels)) {
          setChannels(data.channels as SpaceChannel[]);
          return;
        }

        if (data.type === 'governance:update' && data.governance) {
          setGovernance(data.governance as SpaceGovernanceState);
          return;
        }

        if (
          data.type === 'voice-statuses:update' &&
          data.voiceStatuses &&
          typeof data.voiceStatuses === 'object'
        ) {
          setVoiceStatuses(
            data.voiceStatuses as Record<string, VoiceChannelStatusInfo>
          );
          return;
        }

        if (data.type === 'presence:update' && Array.isArray(data.presence)) {
          const list = data.presence as OnlinePeerPresence[];
          setPresence(list);
          const self = list.find((p) => p.peerId === localRecord.peerId);
          if (self && typeof self.serverMuted === 'boolean') {
            setServerMuted(self.serverMuted);
            if (self.serverMuted) setMicMuted(true);
          }
          return;
        }

        if (data.type === 'voice:sound-played') {
          const channelId = data.channelId as string | undefined;
          const fromPeerId = data.peerId as string | undefined;
          const sound = data.sound as CustomSoundItem | undefined;
          if (
            sound &&
            fromPeerId !== localRecord.peerId &&
            channelId &&
            channelId === voiceChannelIdRef.current &&
            !deafenedRef.current
          ) {
            soundEngine.playSoundboardClip(sound);
          }
          return;
        }

        if (data.type === 'admin:applied') {
          const action = data.action as string;
          const byName = (data.byName as string) || 'Администратор';
          if (action === 'move' && typeof data.targetChannelId === 'string') {
            setVoiceChannelId(data.targetChannelId);
            soundEngine.play('voice_join');
            setAdminNotice(`${byName} переместил вас в другую голосовую комнату.`);
          } else if (action === 'server_mute') {
            setServerMuted(true);
            setMicMuted(true);
            if (rawMicRef.current) {
              rawMicRef.current.getAudioTracks().forEach((t) => {
                t.enabled = false;
              });
            }
            soundEngine.play('mute');
            setAdminNotice(`${byName} выдал вам серверный мут микрофона.`);
          } else if (action === 'server_unmute') {
            setServerMuted(false);
            setMicMuted(false);
            if (rawMicRef.current) {
              rawMicRef.current.getAudioTracks().forEach((t) => {
                t.enabled = !deafened;
              });
            }
            soundEngine.play('unmute');
            setAdminNotice(`${byName} снял с вас серверный мут.`);
          } else if (action === 'kick_voice' || action === 'blocked') {
            setVoiceChannelId(null);
            setLocalVoiceJoinedAtMs(null);
            lastSpeakingSentRef.current = false;
            dspHandleRef.current?.destroy();
            dspHandleRef.current = null;
            processedMicRef.current = null;
            if (rawMicRef.current) {
              rawMicRef.current.getTracks().forEach((t) => t.stop());
              rawMicRef.current = null;
              setLocalMicStream(null);
            }
            if (localScreenRef.current) {
              localScreenRef.current.getTracks().forEach((t) => t.stop());
              localScreenRef.current = null;
              setLocalScreenStream(null);
            }
            for (const pc of peerConnsRef.current.values()) {
              pc.close();
            }
            peerConnsRef.current.clear();
            setRemoteStreams({});
            soundEngine.play('voice_leave');
            setAdminNotice(
              action === 'blocked'
                ? `${byName} заблокировал ваш узел на этом сервере.`
                : `${byName} отключил вас от голосового канала.`
            );
          }
          return;
        }

        if (data.type === 'rtc:signal') {
          const fromPeerId = data.fromPeerId as string;
          const signal = data.signal as {
            type: 'offer' | 'answer' | 'candidate';
            sdp?: RTCSessionDescriptionInit;
            candidate?: RTCIceCandidateInit;
          };
          const pc = getOrCreatePeerConnection(fromPeerId);
          if (signal.type === 'offer' && signal.sdp) {
            await pc.setRemoteDescription(
              new RTCSessionDescription(signal.sdp)
            );
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendSignal(fromPeerId, {
              type: 'answer',
              sdp: pc.localDescription,
            });
          } else if (signal.type === 'answer' && signal.sdp) {
            await pc.setRemoteDescription(
              new RTCSessionDescription(signal.sdp)
            );
          } else if (signal.type === 'candidate' && signal.candidate) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
            } catch {
              // Ignore
            }
          }
        }
      };

      ws.onclose = () => {
        if (closedByUser) return;
        setWsStatus('reconnecting');
        reconnectTimer = setTimeout(connect, 1800);
      };
    };

    connect();
    return () => {
      closedByUser = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [
    localRecord?.peerId,
    spaceId,
    spaceName,
    getOrCreatePeerConnection,
    sendSignal,
  ]);

  // Poll real WebRTC stats every 1s only when peer connections are active
  useEffect(() => {
    const timer = setInterval(async () => {
      if (peerConnsRef.current.size === 0) {
        setRtcStats((prev) =>
          prev.outboundMbps === 0 &&
          prev.inboundMbps === 0 &&
          prev.fps === 0 &&
          prev.rttMs === 0
            ? prev
            : {
                outboundMbps: 0,
                inboundMbps: 0,
                fps: 0,
                width: 0,
                height: 0,
                rttMs: 0,
                packetsLost: 0,
                jitterMs: 0,
                codecName: 'Opus / WebRTC',
              }
        );
        return;
      }

      let totalOutBytes = 0;
      let totalInBytes = 0;
      let fps = 0;
      let width = 0;
      let height = 0;
      let rttMs = 0;
      let packetsLost = 0;
      let jitterMs = 0;
      let codecName = 'Opus / WebRTC';

      for (const pc of peerConnsRef.current.values()) {
        try {
          const stats = await pc.getStats();
          stats.forEach((report) => {
            if (report.type === 'outbound-rtp' && report.kind === 'video') {
              totalOutBytes += report.bytesSent ?? 0;
              fps = Math.max(fps, Math.round(report.framesPerSecond ?? 0));
              width = Math.max(width, report.frameWidth ?? 0);
              height = Math.max(height, report.frameHeight ?? 0);
            }
            if (report.type === 'inbound-rtp') {
              totalInBytes += report.bytesReceived ?? 0;
              if (report.kind === 'video') {
                fps = Math.max(fps, Math.round(report.framesPerSecond ?? 0));
                width = Math.max(width, report.frameWidth ?? 0);
                height = Math.max(height, report.frameHeight ?? 0);
              }
              packetsLost += report.packetsLost ?? 0;
              jitterMs = Math.max(
                jitterMs,
                Math.round((report.jitter ?? 0) * 1000)
              );
            }
            if (
              report.type === 'candidate-pair' &&
              report.state === 'succeeded'
            ) {
              rttMs = Math.round((report.currentRoundTripTime ?? 0) * 1000);
            }
            if (
              report.type === 'codec' &&
              report.mimeType?.startsWith('video/')
            ) {
              codecName = report.mimeType.replace('video/', '');
            }
          });
        } catch {
          // Ignore
        }
      }

      const now = Date.now();
      const dtSec = Math.max(0.5, (now - prevBytesRef.current.ts) / 1000);
      const outMbps = Math.max(
        0,
        ((totalOutBytes - prevBytesRef.current.out) * 8) / (dtSec * 1_000_000)
      );
      const inMbps = Math.max(
        0,
        ((totalInBytes - prevBytesRef.current.in) * 8) / (dtSec * 1_000_000)
      );

      prevBytesRef.current = { out: totalOutBytes, in: totalInBytes, ts: now };

      const nextOut = Number(outMbps.toFixed(2));
      const nextIn = Number(inMbps.toFixed(2));

      setRtcStats((prev) => {
        if (
          prev.outboundMbps === nextOut &&
          prev.inboundMbps === nextIn &&
          prev.fps === fps &&
          prev.width === width &&
          prev.height === height &&
          prev.rttMs === rttMs &&
          prev.packetsLost === packetsLost &&
          prev.jitterMs === jitterMs &&
          prev.codecName === codecName
        ) {
          return prev;
        }
        return {
          outboundMbps: nextOut,
          inboundMbps: nextIn,
          fps,
          width,
          height,
          rttMs,
          packetsLost,
          jitterMs,
          codecName,
        };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const updateDisplayName = useCallback((newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    localStorage.setItem(STORAGE_NAME_KEY, trimmed);
    setIdentity((prev) => (prev ? { ...prev, displayName: trimmed } : prev));
  }, []);

  const emitTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingEmitRef.current < 2000) return;
    lastTypingEmitRef.current = now;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'typing:start', channelId: activeChannelId })
      );
    }
  }, [activeChannelId]);

  const sendMessage = useCallback(
    async (
      body: string,
      opts?: {
        op?: 'create' | 'edit' | 'delete' | 'reaction' | 'pin';
        targetMessageId?: string;
        replyToId?: string;
        reactionEmoji?: string;
        attachments?: FileAttachmentMeta[];
      }
    ) => {
      if (!identity) return;
      const nextHlc = tickHlc(hlcRef.current, Date.now(), identity.peerId);
      hlcRef.current = nextHlc;
      const id = `${identity.peerId.slice(-6)}-${nextHlc.wallMs}-${nextHlc.counter}`;
      const op = opts?.op ?? 'create';
      const sig = await signCanonicalPayload(
        identity,
        JSON.stringify({
          id,
          channelId: activeChannelId,
          op,
          body,
          hlc: nextHlc,
        })
      );

      const entry: CrdtMessageEntry = {
        id,
        spaceId,
        channelId: activeChannelId,
        authorPeerId: identity.peerId,
        authorName: identity.displayName,
        op,
        targetMessageId: opts?.targetMessageId,
        replyToId: opts?.replyToId,
        body,
        reactionEmoji: opts?.reactionEmoji,
        attachments: opts?.attachments,
        hlc: nextHlc,
        signature: sig,
      };

      if (op === 'create') {
        setLastSentAtByChannel((prev) => ({
          ...prev,
          [activeChannelId]: Date.now(),
        }));
        commitUsageStats((prev) => ({
          ...prev,
          messagesSent: prev.messagesSent + 1,
          charactersTyped: prev.charactersTyped + body.length,
          longestMessageChars: Math.max(prev.longestMessageChars, body.length),
        }));
      } else if (op === 'reaction') {
        commitUsageStats((prev) => ({
          ...prev,
          reactionsUsed: prev.reactionsUsed + 1,
        }));
      }

      setCrdtEntries((prev) => mergeCrdtEntries(prev, [entry]));
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'crdt:push', entries: [entry] })
        );
      } else {
        pendingEntriesRef.current.push(entry);
      }
    },
    [identity, activeChannelId, spaceId, commitUsageStats]
  );

  const uploadFileAttachment = useCallback(
    async (file: File): Promise<FileAttachmentMeta> => {
      const buf = new Uint8Array(await file.arrayBuffer());
      const hash = await sha256Hex(buf);
      const CHUNK = 8192;
      const chunks: string[] = [];
      for (let i = 0; i < buf.length; i += CHUNK) {
        chunks.push(String.fromCharCode(...buf.subarray(i, i + CHUNK)));
      }
      const base64 = btoa(chunks.join(''));
      const res = await fetch('/api/blobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hash,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64,
          size: file.size,
        }),
      });
      if (!res.ok) {
        throw new Error(`Upload failed (${res.status})`);
      }
      commitUsageStats((prev) => ({
        ...prev,
        filesSharedCount: prev.filesSharedCount + 1,
        filesSharedBytes: prev.filesSharedBytes + file.size,
      }));
      const chunkSize = 65536;
      return {
        hash,
        name: file.name,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
        chunkSize,
        totalChunks: Math.max(1, Math.ceil(file.size / chunkSize)),
      };
    },
    [commitUsageStats]
  );

  const createChannel = useCallback(
    (name: string, kind: 'text' | 'voice', category?: string) => {
      const clean = name.trim().toLowerCase().replace(/\s+/g, '-');
      if (!clean) return;
      const channel: SpaceChannel = {
        id: `${clean}-${Date.now().toString().slice(-4)}`,
        name: clean,
        kind,
        category:
          category ||
          (kind === 'voice' ? 'Голос и трансляции' : 'Текстовые каналы'),
      };
      setChannels((prev) => [...prev, channel]);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'channel:create', channel }));
      }
    },
    []
  );

  const syncChannels = useCallback((nextChannels: SpaceChannel[]) => {
    setChannels(nextChannels);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'channels:sync', channels: nextChannels })
      );
    }
  }, []);

  const updateGovernance = useCallback((nextGov: SpaceGovernanceState) => {
    setGovernance(nextGov);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'governance:update', governance: nextGov })
      );
    }
  }, []);

  const acceptServerRules = useCallback(() => {
    if (!identity) return;
    setGovernance((prev) =>
      prev.rulesAcceptedPeers.includes(identity.peerId)
        ? prev
        : {
            ...prev,
            rulesAcceptedPeers: [...prev.rulesAcceptedPeers, identity.peerId],
          }
    );
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'rules:accept' }));
    }
  }, [identity]);

  const cycleNoiseSuppressionMode = useCallback(() => {
    const order: NoiseSuppressionMode[] = [
      'rnnoise',
      'krisp_max',
      'standard',
      'studio',
    ];
    setUiConfig((prev) => {
      const idx = order.indexOf(prev.dspConfig.mode);
      const nextMode = order[(idx + 1) % order.length];
      return {
        ...prev,
        dspConfig: { ...prev.dspConfig, mode: nextMode },
      };
    });
  }, []);

  const adminVoiceAction = useCallback(
    (
      action: 'move' | 'server_mute' | 'server_unmute' | 'kick_voice',
      targetPeerId: string,
      targetChannelId?: string
    ) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'admin:voice-action',
            action,
            targetPeerId,
            targetChannelId,
          })
        );
      }
    },
    []
  );

  const adminBlockPeer = useCallback(
    (action: 'block' | 'unblock', targetPeerId: string) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'admin:block-peer',
            action,
            targetPeerId,
          })
        );
      }
    },
    []
  );

  const setVoiceChannelStatus = useCallback(
    (channelId: string, text: string) => {
      const trimmed = text.trim().slice(0, 90);
      setVoiceStatuses((prev) => {
        const next = { ...prev };
        if (!trimmed) {
          delete next[channelId];
        } else {
          next[channelId] = {
            text: trimmed,
            updatedBy: identity?.displayName ?? 'Вы',
            updatedAtMs: Date.now(),
          };
        }
        return next;
      });
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'voice-status:set', channelId, text: trimmed })
        );
      }
    },
    [identity?.displayName]
  );

  const triggerSoundboard = useCallback(
    (sound: CustomSoundItem) => {
      soundEngine.playSoundboardClip(sound);
      if (wsRef.current?.readyState === WebSocket.OPEN && voiceChannelIdRef.current) {
        wsRef.current.send(
          JSON.stringify({ type: 'voice:sound-trigger', sound })
        );
      }
    },
    []
  );

  const addCustomEmoji = useCallback(
    (name: string, imageDataUrl: string) => {
      const cleanName = name
        .trim()
        .replace(/^:+|:+$/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9а-яё_-]/gi, '_')
        .slice(0, 28);
      if (!cleanName || !imageDataUrl) return;
      const emoji: CustomEmojiItem = {
        id: `ce-${Date.now().toString(36)}`,
        name: cleanName,
        imageDataUrl,
        addedBy: identity?.displayName ?? 'Участник',
      };
      setGovernance((prev) => ({
        ...prev,
        customEmojis: [
          ...(prev.customEmojis ?? []).filter((e) => e.name !== cleanName),
          emoji,
        ],
      }));
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'custom-emoji:add', emoji }));
      }
    },
    [identity?.displayName]
  );

  const removeCustomEmoji = useCallback((id: string) => {
    setGovernance((prev) => ({
      ...prev,
      customEmojis: (prev.customEmojis ?? []).filter((e) => e.id !== id),
    }));
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'custom-emoji:remove', id }));
    }
  }, []);

  const addCustomSound = useCallback(
    (item: Omit<CustomSoundItem, 'id' | 'addedBy'>) => {
      const sound: CustomSoundItem = {
        ...item,
        id: `csnd-${Date.now().toString(36)}`,
        addedBy: identity?.displayName ?? 'Участник',
      };
      setGovernance((prev) => ({
        ...prev,
        customSounds: [...(prev.customSounds ?? []), sound],
      }));
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'custom-sound:add', sound }));
      }
    },
    [identity?.displayName]
  );

  const removeCustomSound = useCallback((id: string) => {
    setGovernance((prev) => ({
      ...prev,
      customSounds: (prev.customSounds ?? []).filter((s) => s.id !== id),
    }));
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'custom-sound:remove', id }));
    }
  }, []);

  const acceptRoomRules = useCallback((channelId: string) => {
    setAcceptedRoomRules((prev) => ({ ...prev, [channelId]: true }));
  }, []);

  const selectChannel = useCallback(
    (channelId: string) => {
      setActiveChannelId((prev) => {
        if (prev !== channelId) {
          commitUsageStats((u) => ({
            ...u,
            channelSwitches: u.channelSwitches + 1,
          }));
        }
        return channelId;
      });
    },
    [commitUsageStats]
  );

  const resetUsageStats = useCallback(() => {
    commitUsageStats(() => ({ ...DEFAULT_USAGE_STATS, firstSeenAtMs: Date.now() }));
  }, [commitUsageStats]);

  const runBotCommand = useCallback(
    (rawInput: string) => {
      commitUsageStats((prev) => ({
        ...prev,
        botCommandsRun: prev.botCommandsRun + 1,
      }));
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'bot:command',
            rawInput,
            channelId: activeChannelId,
          })
        );
      }
    },
    [activeChannelId, commitUsageStats]
  );

  const exportAccountBackup = useCallback(async (): Promise<string> => {
    if (!identity) return '';
    return exportAccountBackupToken(identity);
  }, [identity]);

  const importAccountBackup = useCallback(
    async (token: string): Promise<boolean> => {
      const imported = await importAccountBackupToken(token);
      if (!imported) return false;
      localStorage.setItem(STORAGE_NAME_KEY, imported.displayName);
      hlcRef.current = {
        wallMs: Date.now(),
        counter: 0,
        nodeId: imported.peerId,
      };
      setIdentity(imported);
      return true;
    },
    []
  );

  const toggleMute = useCallback(() => {
    if (serverMuted && !isCreatorAccount(governance, identity?.peerId)) {
      setAdminNotice('Вы не можете включить микрофон, пока активен серверный мут.');
      return;
    }
    setMicMuted((prev) => {
      const next = !prev;
      soundEngine.play(next ? 'mute' : 'unmute');
      if (rawMicRef.current) {
        rawMicRef.current.getAudioTracks().forEach((t) => {
          t.enabled = !next && !deafened;
        });
      }
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'voice:state', micMuted: next })
        );
      }
      return next;
    });
  }, [deafened, serverMuted, governance, identity?.peerId]);

  const toggleDeafen = useCallback(() => {
    setDeafened((prev) => {
      const next = !prev;
      soundEngine.play(next ? 'deafen' : 'undeafen');
      if (rawMicRef.current) {
        rawMicRef.current.getAudioTracks().forEach((t) => {
          t.enabled = !next && !micMuted;
        });
      }
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'voice:state', deafened: next })
        );
      }
      return next;
    });
  }, [micMuted]);

  const joinVoiceChannel = useCallback(
    async (channelId: string) => {
      const targetCh = channels.find((c) => c.id === channelId);
      const currentMembersCount = presence.filter(
        (p) => p.voiceChannelId === channelId && p.peerId !== identity?.peerId
      ).length;
      if (
        targetCh?.userLimit &&
        targetCh.userLimit > 0 &&
        !isCreatorAccount(governance, identity?.peerId) &&
        currentMembersCount >= targetCh.userLimit
      ) {
        setAdminNotice(
          `Комната «${targetCh.name}» заполнена (${currentMembersCount}/${targetCh.userLimit}).`
        );
        return;
      }

      soundEngine.play('voice_join');
      setVoiceChannelId(channelId);
      setLocalVoiceJoinedAtMs((prev) => prev ?? Date.now());
      commitUsageStats((prev) => ({
        ...prev,
        voiceJoinsCount: prev.voiceJoinsCount + 1,
      }));
      if (!rawMicRef.current && navigator.mediaDevices?.getUserMedia) {
        try {
          const mic = await navigator.mediaDevices.getUserMedia({
            audio: {
              ...(uiConfig.micDeviceId !== 'default'
                ? { deviceId: uiConfig.micDeviceId }
                : {}),
              echoCancellation: uiConfig.dspConfig.echoCancellation,
              autoGainControl: uiConfig.dspConfig.autoGainControl,
              noiseSuppression: uiConfig.dspConfig.mode !== 'studio',
            },
          });
          mic.getAudioTracks().forEach((t) => {
            t.enabled = !micMuted && !deafened;
          });
          rawMicRef.current = mic;
          setLocalMicStream(mic);
        } catch {
          // Listen-only fallback
        }
      }
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'voice:state',
            voiceChannelId: channelId,
            sharingScreen: Boolean(localScreenRef.current),
            micMuted,
            deafened,
            noiseMode: uiConfig.dspConfig.mode,
          })
        );
      }

      for (const peer of presence) {
        if (
          peer.peerId !== identity?.peerId &&
          peer.voiceChannelId === channelId
        ) {
          const pc = getOrCreatePeerConnection(peer.peerId);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendSignal(peer.peerId, { type: 'offer', sdp: pc.localDescription });
        }
      }
    },
    [
      channels,
      governance,
      presence,
      identity?.peerId,
      getOrCreatePeerConnection,
      sendSignal,
      micMuted,
      deafened,
      uiConfig.micDeviceId,
      uiConfig.dspConfig,
    ]
  );

  const leaveVoiceChannel = useCallback(() => {
    soundEngine.play('voice_leave');
    setVoiceChannelId(null);
    setLocalVoiceJoinedAtMs(null);
    lastSpeakingSentRef.current = false;
    dspHandleRef.current?.destroy();
    dspHandleRef.current = null;
    processedMicRef.current = null;
    if (rawMicRef.current) {
      rawMicRef.current.getTracks().forEach((t) => t.stop());
      rawMicRef.current = null;
      setLocalMicStream(null);
    }
    if (localScreenRef.current) {
      localScreenRef.current.getTracks().forEach((t) => t.stop());
      localScreenRef.current = null;
      setLocalScreenStream(null);
    }
    for (const pc of peerConnsRef.current.values()) {
      pc.close();
    }
    peerConnsRef.current.clear();
    setRemoteStreams({});
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'voice:state',
          voiceChannelId: null,
          sharingScreen: false,
          speaking: false,
        })
      );
    }
  }, []);

  const startScreenShare = useCallback(
    async (customProfile?: StreamProfileConfig) => {
      const profile = customProfile ?? streamProfile;
      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error(
          'Браузер не поддерживает захват экрана getDisplayMedia'
        );
      }
      const stream = await navigator.mediaDevices.getDisplayMedia(
        buildDisplayMediaOptions(profile)
      );
      if (localScreenRef.current) {
        localScreenRef.current.getTracks().forEach((t) => t.stop());
      }
      localScreenRef.current = stream;
      setLocalScreenStream(stream);
      soundEngine.play('stream_start');

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          localScreenRef.current = null;
          setLocalScreenStream(null);
          soundEngine.play('stream_stop');
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: 'voice:state',
                voiceChannelId,
                sharingScreen: false,
              })
            );
          }
        };
      }

      for (const [remotePeerId, pc] of peerConnsRef.current.entries()) {
        for (const track of stream.getTracks()) {
          const sender = pc.addTrack(track, stream);
          if (track.kind === 'video') {
            await applySenderOptimizations(sender, profile);
          }
        }
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal(remotePeerId, { type: 'offer', sdp: pc.localDescription });
      }

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'voice:state',
            voiceChannelId: voiceChannelId ?? 'stream-room',
            sharingScreen: true,
          })
        );
      }
      if (!voiceChannelId) {
        setVoiceChannelId('stream-room');
      }
    },
    [streamProfile, voiceChannelId, sendSignal]
  );

  const stopScreenShare = useCallback(() => {
    if (localScreenRef.current) {
      localScreenRef.current.getTracks().forEach((t) => t.stop());
      localScreenRef.current = null;
      setLocalScreenStream(null);
      soundEngine.play('stream_stop');
    }
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'voice:state',
          voiceChannelId,
          sharingScreen: false,
        })
      );
    }
  }, [voiceChannelId]);

  const runCompaction = useCallback(() => {
    const res = compactCrdtLog(spaceId, crdtEntries, 25, snapshot);
    setSnapshot(res.snapshot);
    setCrdtEntries(res.remainingEntries);
  }, [spaceId, crdtEntries, snapshot]);

  const privilegedPeerIds = useMemo(() => {
    const ids = new Set<string>();
    if (governance.creatorPeerId) ids.add(governance.creatorPeerId);
    const privRoleIds = new Set(
      governance.roles
        .filter((r) => r.permissions.ADMINISTRATOR || r.permissions.MANAGE_MESSAGES)
        .map((r) => r.id)
    );
    for (const [peerId, roleIds] of Object.entries(governance.peerRoles)) {
      if (roleIds.some((rid) => privRoleIds.has(rid))) {
        ids.add(peerId);
      }
    }
    return ids;
  }, [governance]);

  const materializedMessages: MaterializedMessage[] = useMemo(
    () => materializeCrdtMessages(crdtEntries, snapshot, privilegedPeerIds),
    [crdtEntries, snapshot, privilegedPeerIds]
  );

  const switchSpace = useCallback(
    (newSpaceId: string, newSpaceName?: string) => {
      if (voiceChannelIdRef.current) {
        leaveVoiceChannel();
      }
      setSnapshot(undefined);
      setCrdtEntries([]);
      setVoiceStatuses({});
      setTypingPeers({});
      setSpaceId(newSpaceId);
      if (newSpaceName) setSpaceName(newSpaceName);
      setActiveChannelId('general');
    },
    [leaveVoiceChannel]
  );

  return {
    identity,
    localRecord,
    wsStatus,
    spaceId,
    spaceName,
    channels,
    activeChannelId,
    setActiveChannelId: selectChannel,
    governance,
    updateGovernance,
    syncChannels,
    acceptServerRules,
    acceptedRoomRules,
    acceptRoomRules,
    lastSentAtByChannel,
    materializedMessages,
    crdtEntries,
    snapshot,
    presence,
    typingPeers,
    voiceChannelId,
    localVoiceJoinedAtMs,
    voiceStatuses,
    setVoiceChannelStatus,
    triggerSoundboard,
    addCustomEmoji,
    removeCustomEmoji,
    addCustomSound,
    removeCustomSound,
    usageStats,
    resetUsageStats,
    micMuted,
    serverMuted,
    deafened,
    adminNotice,
    clearAdminNotice: () => setAdminNotice(null),
    localMicLevel: dspTelemetry.inputLevelPct,
    dspTelemetry,
    isSpeaking: dspTelemetry.speaking,
    cycleNoiseSuppressionMode,
    streamProfile,
    setStreamProfile,
    localScreenStream,
    localMicStream,
    remoteStreams,
    rtcStats,
    uiConfig,
    setUiConfig,
    networkConfig,
    setNetworkConfig,
    updateDisplayName,
    exportAccountBackup,
    importAccountBackup,
    emitTyping,
    sendMessage,
    runBotCommand,
    adminVoiceAction,
    adminBlockPeer,
    uploadFileAttachment,
    createChannel,
    toggleMute,
    toggleDeafen,
    joinVoiceChannel,
    leaveVoiceChannel,
    startScreenShare,
    stopScreenShare,
    runCompaction,
    switchSpace,
  };
}
