import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Hash,
  Volume2,
  Mic,
  MicOff,
  Headphones,
  HeadphoneOff,
  Settings,
  MonitorUp,
  PhoneOff,
  Pin,
  Users,
  Search,
  Plus,
  Send,
  Paperclip,
  Smile,
  Copy,
  Check,
  Info,
  Network,
  BookOpen,
  Maximize2,
  X,
  Archive,
  Menu,
  ChevronDown,
  ChevronRight,
  Lock,
  Crown,
  Bot,
  Gamepad2,
  AudioLines,
  Ban,
  UserX,
  ArrowRightLeft,
  Shield,
  ScrollText,
  Clock,
  Music,
  Sparkles,
} from 'lucide-react';
import {
  searchCrdtMessages,
  type FileAttachmentMeta,
  type MaterializedMessage,
} from '../core/crdt';
import {
  decodePortableInvite,
  encodePortableInvite,
  type SignedPeerRecord,
} from '../core/cryptoSigChain';
import { resolveP2PRoute } from '../core/natCascade';
import {
  canActOnPeer,
  canManageTargetRole,
  getHighestPeerRole,
  getPeerRoleList,
  isCreatorAccount,
  resolveChannelPermissions,
  type CustomSoundItem,
  type SpaceGovernanceState,
} from '../core/rbac';
import type { VoiceDspTelemetry } from '../core/voiceDsp';
import { formatDurationHms } from '../core/usageStats';
import type {
  LiveRtcStats,
  OnlinePeerPresence,
  SpaceChannel,
  UiCustomization,
  VoiceChannelStatusInfo,
} from '../hooks/useP2PMesh';
import type { StreamProfileConfig } from '../core/streamProfile';
import { RichMessageItem } from './RichMessageItem';
import { EmojiPickerPopover } from './EmojiPickerPopover';
import { ConnectionInfoPopover } from './ConnectionInfoPopover';
import { AppLogoBadge } from './AppLogoBadge';

interface DiscordClientShellProps {
  identity: { peerId: string; displayName: string; signingAlg: string } | null;
  localRecord: SignedPeerRecord | null;
  wsStatus: 'connecting' | 'connected' | 'reconnecting';
  spaceId: string;
  spaceName: string;
  channels: SpaceChannel[];
  activeChannelId: string;
  onSelectChannel: (id: string) => void;
  messages: MaterializedMessage[];
  crdtEntryCount: number;
  snapshotEpoch?: number;
  presence: OnlinePeerPresence[];
  typingPeers: Record<string, { name: string; channelId: string; expiresAt: number }>;
  voiceChannelId: string | null;
  micMuted: boolean;
  serverMuted?: boolean;
  deafened: boolean;
  isSpeaking: boolean;
  dspTelemetry: VoiceDspTelemetry;
  onCycleNoiseMode: () => void;
  governance: SpaceGovernanceState;
  onUpdateGovernance: (next: SpaceGovernanceState) => void;
  onAcceptRules: () => void;
  lastSentAtByChannel: Record<string, number>;
  adminNotice: string | null;
  onClearAdminNotice: () => void;
  onRunBotCommand: (rawInput: string) => void;
  onAdminVoiceAction: (
    action: 'move' | 'server_mute' | 'server_unmute' | 'kick_voice',
    targetPeerId: string,
    targetChannelId?: string
  ) => void;
  onAdminBlockPeer: (action: 'block' | 'unblock', targetPeerId: string) => void;
  onOpenServerSettings: (
    tab?: 'roles' | 'channels' | 'rules' | 'bots' | 'media',
    channelId?: string
  ) => void;
  voiceStatuses?: Record<string, VoiceChannelStatusInfo>;
  onSetVoiceStatus?: (channelId: string, statusText: string) => void;
  localVoiceJoinedAtMs?: number | null;
  acceptedRoomRules?: Record<string, boolean>;
  onAcceptRoomRules?: (channelId: string) => void;
  onTriggerSoundboard?: (sound: CustomSoundItem) => void;
  onAddCustomEmoji?: (name: string, imageDataUrl: string) => void;
  onRemoveCustomEmoji?: (id: string) => void;
  onUpdateUiStatus?: (
    statusKind: 'online' | 'idle' | 'dnd',
    customStatus?: string
  ) => void;
  streamProfile: StreamProfileConfig;
  localScreenStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  rtcStats: LiveRtcStats;
  uiConfig: UiCustomization;
  onSendMessage: (
    body: string,
    opts?: {
      op?: 'create' | 'edit' | 'delete' | 'reaction' | 'pin';
      targetMessageId?: string;
      replyToId?: string;
      reactionEmoji?: string;
      attachments?: FileAttachmentMeta[];
    }
  ) => Promise<void>;
  onEmitTyping: () => void;
  onUploadFile: (file: File) => Promise<FileAttachmentMeta>;
  onCreateChannel: (name: string, kind: 'text' | 'voice', category?: string) => void;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onJoinVoice: (channelId: string) => Promise<void>;
  onLeaveVoice: () => void;
  onStartScreenShare: () => Promise<void>;
  onStopScreenShare: () => void;
  onCompactCrdt: () => void;
  onSwitchSpace: (spaceId: string, spaceName?: string) => void;
  onOpenSettings: () => void;
  onOpenStreamStudio: () => void;
  onOpenNetworkInspector: () => void;
  onOpenKnowledgeBase: () => void;
  activeModule?: 'chat' | 'studio' | 'network' | 'knowledge';
  onReturnToChat?: () => void;
}

const STATUS_COLORS: Record<'online' | 'idle' | 'dnd', string> = {
  online: '#22c55e',
  idle: '#f59e0b',
  dnd: '#ef4444',
};

export const DiscordClientShell: React.FC<DiscordClientShellProps> = ({
  identity,
  localRecord,
  wsStatus,
  spaceId,
  spaceName,
  channels,
  activeChannelId,
  onSelectChannel,
  messages,
  crdtEntryCount,
  snapshotEpoch,
  presence,
  typingPeers,
  voiceChannelId,
  micMuted,
  serverMuted = false,
  deafened,
  isSpeaking,
  dspTelemetry,
  onCycleNoiseMode,
  governance,
  onUpdateGovernance,
  onAcceptRules,
  lastSentAtByChannel,
  adminNotice,
  onClearAdminNotice,
  onRunBotCommand,
  onAdminVoiceAction,
  onAdminBlockPeer,
  onOpenServerSettings,
  voiceStatuses = {},
  onSetVoiceStatus,
  localVoiceJoinedAtMs = null,
  acceptedRoomRules = {},
  onAcceptRoomRules,
  onTriggerSoundboard,
  onAddCustomEmoji,
  onRemoveCustomEmoji,
  onUpdateUiStatus,
  streamProfile,
  localScreenStream,
  remoteStreams,
  rtcStats,
  uiConfig,
  onSendMessage,
  onEmitTyping,
  onUploadFile,
  onCreateChannel,
  onToggleMute,
  onToggleDeafen,
  onJoinVoice,
  onLeaveVoice,
  onStartScreenShare,
  onStopScreenShare,
  onCompactCrdt,
  onSwitchSpace,
  onOpenSettings,
  onOpenStreamStudio,
  onOpenNetworkInspector,
  onOpenKnowledgeBase,
  activeModule = 'chat',
  onReturnToChat,
}) => {
  const [draft, setDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [replyTarget, setReplyTarget] = useState<MaterializedMessage | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [pendingFiles, setPendingFiles] = useState<FileAttachmentMeta[]>([]);
  const [composerEmojiPos, setComposerEmojiPos] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [voiceStatusDraft, setVoiceStatusDraft] = useState('');
  const [showStatusPopover, setShowStatusPopover] = useState(false);
  const [showRoomRulesBanner, setShowRoomRulesBanner] = useState(false);
  const [showPinnedModal, setShowPinnedModal] = useState(false);
  const [showMembersDrawer, setShowMembersDrawer] = useState(true);
  const [showConnPopover, setShowConnPopover] = useState(false);
  const [showSpaceMenu, setShowSpaceMenu] = useState(false);
  const [showNewChannel, setShowNewChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelKind, setNewChannelKind] = useState<'text' | 'voice'>('text');
  const [newChannelCategory, setNewChannelCategory] = useState('');
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});
  const [draggedVoicePeerId, setDraggedVoicePeerId] = useState<string | null>(null);
  const [dropTargetVoiceId, setDropTargetVoiceId] = useState<string | null>(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [joinToken, setJoinToken] = useState('');
  const [inviteCopied, setInviteCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'chat' | 'voice-stage'>('chat');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const fileInputRef = useRef<HTMLInputElement>(null);
  const feedEndRef = useRef<HTMLDivElement>(null);
  const composerEmojiBtnRef = useRef<HTMLButtonElement>(null);
  const jumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedMember = useMemo(
    () => presence.find((p) => p.peerId === selectedMemberId) ?? null,
    [presence, selectedMemberId]
  );

  const isLocalCreator = isCreatorAccount(governance, identity?.peerId);
  const localGlobalPerms = useMemo(
    () =>
      identity
        ? resolveChannelPermissions(governance, identity.peerId, activeChannelId)
        : null,
    [governance, identity, activeChannelId]
  );
  const canManageServer = Boolean(
    isLocalCreator ||
      localGlobalPerms?.ADMINISTRATOR ||
      localGlobalPerms?.MANAGE_ROLES ||
      localGlobalPerms?.MANAGE_CHANNELS ||
      localGlobalPerms?.MANAGE_BOTS
  );
  const canMoveVoiceMembers = Boolean(
    isLocalCreator ||
      localGlobalPerms?.ADMINISTRATOR ||
      localGlobalPerms?.MOVE_MEMBERS
  );

  const activeChannel =
    channels.find((c) => c.id === activeChannelId) ?? channels[0];
  const activeVoiceChannel = channels.find((c) => c.id === voiceChannelId) ?? null;

  const activeChannelPerms = useMemo(
    () =>
      identity
        ? resolveChannelPermissions(
            governance,
            identity.peerId,
            activeChannel?.id ?? activeChannelId,
            activeChannel?.category
          )
        : null,
    [governance, identity, activeChannel, activeChannelId]
  );

  const isBlockedLocally = Boolean(
    identity &&
      !isLocalCreator &&
      governance.blockedPeers.includes(identity.peerId)
  );

  const needsRulesAcceptance = Boolean(
    governance.rulesRequired &&
      identity &&
      !isLocalCreator &&
      !governance.rulesAcceptedPeers.includes(identity.peerId)
  );

  const needsRoomRulesAck = Boolean(
    activeChannel?.requireRoomRulesAck &&
      activeChannel.roomRules &&
      activeChannel.roomRules.length > 0 &&
      identity &&
      !isLocalCreator &&
      !acceptedRoomRules[activeChannel.id]
  );

  const slowmodeSec = isLocalCreator ? 0 : activeChannel?.slowmodeSec ?? 0;
  const lastSentAt = lastSentAtByChannel[activeChannelId] ?? 0;
  const slowmodeRemainingSec =
    slowmodeSec > 0 && lastSentAt > 0
      ? Math.max(0, Math.ceil((lastSentAt + slowmodeSec * 1000 - nowTick) / 1000))
      : 0;

  const hasVoiceActivity = Boolean(
    voiceChannelId || presence.some((p) => Boolean(p.voiceChannelId))
  );

  useEffect(() => {
    if (slowmodeRemainingSec <= 0 && !hasVoiceActivity) return;
    const t = setInterval(
      () => setNowTick(Date.now()),
      slowmodeRemainingSec > 0 ? 500 : 1000
    );
    return () => clearInterval(t);
  }, [slowmodeRemainingSec, hasVoiceActivity]);

  useEffect(() => {
    if (!voiceChannelId) {
      setVoiceStatusDraft('');
      return;
    }
    setVoiceStatusDraft(voiceStatuses[voiceChannelId]?.text ?? '');
  }, [voiceChannelId, voiceStatuses]);

  useEffect(() => {
    return () => {
      if (jumpTimerRef.current) clearTimeout(jumpTimerRef.current);
    };
  }, []);

  const handleJumpToMessage = useCallback((msgId: string) => {
    const el = document.getElementById(`msg-${msgId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setHighlightedMessageId(msgId);
    if (jumpTimerRef.current) clearTimeout(jumpTimerRef.current);
    jumpTimerRef.current = setTimeout(() => {
      setHighlightedMessageId(null);
    }, 2200);
  }, []);

  const matchingSlashCommands = useMemo(() => {
    const q = draft.trim().toLowerCase();
    if (!q.startsWith('/')) return [];
    const cmdPrefix = q.split(/\s+/)[0];
    const items: {
      botName: string;
      botColor: string;
      command: string;
      description: string;
      usage: string;
    }[] = [];
    for (const b of governance.bots) {
      if (!b.enabled) continue;
      for (const c of b.commands) {
        if (c.command.toLowerCase().startsWith(cmdPrefix)) {
          items.push({
            botName: b.name,
            botColor: b.avatarColor,
            command: c.command,
            description: c.description,
            usage: c.usage,
          });
        }
      }
    }
    return items;
  }, [draft, governance.bots]);

  const visibleChannelIds = useMemo(() => {
    const set = new Set<string>();
    for (const ch of channels) {
      if (
        !identity ||
        resolveChannelPermissions(governance, identity.peerId, ch.id, ch.category)
          .VIEW_CHANNEL
      ) {
        set.add(ch.id);
      }
    }
    return set;
  }, [channels, governance, identity]);

  const channelMessages = useMemo(() => {
    const scoped = messages.filter((m) => m.channelId === activeChannelId);
    if (!searchQuery.trim()) return scoped;
    return searchCrdtMessages(messages, searchQuery, visibleChannelIds).reverse();
  }, [messages, activeChannelId, searchQuery, visibleChannelIds]);

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.channelId === activeChannelId && m.pinned && !m.deleted),
    [messages, activeChannelId]
  );

  const messageMap = useMemo(() => {
    const map = new Map<string, MaterializedMessage>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  const channelTypers = useMemo(
    () =>
      Object.values(typingPeers)
        .filter((t) => t.channelId === activeChannelId)
        .map((t) => t.name),
    [typingPeers, activeChannelId]
  );

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [channelMessages.length, activeChannelId]);

  const categories = useMemo(() => {
    const groups = new Map<string, SpaceChannel[]>();
    for (const ch of channels) {
      const cat =
        ch.category || (ch.kind === 'voice' ? 'Голос и трансляции' : 'Текстовые каналы');
      const arr = groups.get(cat) ?? [];
      arr.push(ch);
      groups.set(cat, arr);
    }
    return Array.from(groups.entries());
  }, [channels]);

  const allOnlineRecords = useMemo(
    () =>
      presence
        .map((p) => p.record)
        .filter((r): r is SignedPeerRecord => Boolean(r)),
    [presence]
  );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed && pendingFiles.length === 0) return;
    if (isBlockedLocally || needsRulesAcceptance || needsRoomRulesAck) return;
    if (activeChannelPerms && !activeChannelPerms.SEND_MESSAGES && !editingMsgId) {
      setNotice('У вас нет разрешения писать сообщения в этот канал.');
      return;
    }
    if (slowmodeRemainingSec > 0 && !editingMsgId) {
      setNotice(`Медленный режим: подождите ещё ${slowmodeRemainingSec} сек.`);
      return;
    }

    if (editingMsgId) {
      await onSendMessage(trimmed, { op: 'edit', targetMessageId: editingMsgId });
      setEditingMsgId(null);
      setDraft('');
      return;
    }

    if (trimmed.startsWith('/') && pendingFiles.length === 0) {
      const cmdWord = trimmed.split(/\s+/)[0].toLowerCase();
      const isBotCmd = governance.bots.some(
        (b) =>
          b.enabled &&
          b.commands.some((c) => c.command.toLowerCase() === cmdWord)
      );
      if (isBotCmd) {
        onRunBotCommand(trimmed);
        setDraft('');
        return;
      }
    }

    await onSendMessage(trimmed || 'Вложение', {
      op: 'create',
      replyToId: replyTarget?.id,
      attachments: pendingFiles.length > 0 ? pendingFiles : undefined,
    });
    setDraft('');
    setReplyTarget(null);
    setPendingFiles([]);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const meta = await onUploadFile(file);
      setPendingFiles((prev) => [...prev, meta]);
    } catch {
      setNotice('Не удалось прочитать файл.');
    }
    e.target.value = '';
  };

  const handleReplyMsg = useCallback((m: MaterializedMessage) => {
    setReplyTarget(m);
  }, []);

  const handleReactMsg = useCallback(
    (id: string, emoji: string) => {
      onSendMessage('', {
        op: 'reaction',
        targetMessageId: id,
        reactionEmoji: emoji,
      });
    },
    [onSendMessage]
  );

  const handlePinMsg = useCallback(
    (id: string) => {
      onSendMessage('', { op: 'pin', targetMessageId: id });
    },
    [onSendMessage]
  );

  const handleEditMsg = useCallback((m: MaterializedMessage) => {
    setEditingMsgId(m.id);
    setDraft(m.body);
  }, []);

  const handleDeleteMsg = useCallback(
    (id: string) => {
      onSendMessage('', { op: 'delete', targetMessageId: id });
    },
    [onSendMessage]
  );

  const handleDownloadBlob = useCallback(async (att: FileAttachmentMeta) => {
    const res = await fetch(`/api/blobs/${att.hash}`);
    if (!res.ok) {
      setNotice('Файл недоступен в кэше онлайн-пиров.');
      return;
    }
    const data = (await res.json()) as { name: string; mimeType: string; base64: string };
    const byteChars = atob(data.base64);
    const bytes = new Uint8Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) {
      bytes[i] = byteChars.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: data.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = data.name;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleCopyInvite = async () => {
    if (!identity || !localRecord) return;
    const token = encodePortableInvite({
      spaceId,
      spaceName,
      inviterPeerId: identity.peerId,
      inviterDdns: localRecord.ddnsHost,
      lastKnownIp: `${localRecord.ipv4Public}:${localRecord.ipv4Port}`,
    });
    try {
      await navigator.clipboard.writeText(token);
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      setNotice(token);
    }
  };

  const handleJoinInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const decoded = decodePortableInvite(joinToken);
    if (!decoded) {
      setNotice('Неверный формат инвайта alligator://join/...');
      return;
    }
    onSwitchSpace(decoded.spaceId, decoded.spaceName);
    setJoinToken('');
    setShowInviteModal(false);
  };

  const peerColorById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of presence) {
      map.set(p.peerId, p.avatarColor || '#166534');
    }
    return map;
  }, [presence]);

  const remoteStreamEntries = Object.entries(remoteStreams);

  return (
    <div
      className="flex h-screen w-screen overflow-hidden select-none"
      style={{ backgroundColor: 'var(--bg-main)', color: 'var(--text-primary)' }}
    >
      {/* Hidden audio elements for real incoming WebRTC voice playback */}
      {remoteStreamEntries.map(([peerId, stream]) => (
        <RemoteAudioPlayer key={`aud-${peerId}`} stream={stream} muted={deafened} />
      ))}

      {/* 1. Far-Left Server Rail */}
      <aside
        className="w-[70px] shrink-0 flex flex-col items-center justify-between py-3 border-r"
        style={{
          backgroundColor: 'var(--bg-rail)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-col items-center gap-2.5 w-full">
          <button
            type="button"
            onClick={() => {
              onSwitchSpace('alligator-lan-default', 'Alligator Guild');
              setViewMode('chat');
              onReturnToChat?.();
            }}
            className="rounded-2xl transition-all hover:scale-105 cursor-pointer ring-offset-2"
            style={{
              boxShadow:
                activeModule === 'chat' && spaceId === 'alligator-lan-default'
                  ? '0 0 0 2px var(--accent)'
                  : 'none',
            }}
            title="Alligator Guild (Основной сервер)"
          >
            <AppLogoBadge presetId={uiConfig.appIconId} size="md" />
          </button>

          <button
            type="button"
            onClick={() => {
              onSwitchSpace('home-lan-squad', 'Домашний отряд');
              setViewMode('chat');
              onReturnToChat?.();
            }}
            className="w-12 h-12 rounded-2xl font-bold text-sm flex items-center justify-center transition-all hover:rounded-xl cursor-pointer"
            style={{
              backgroundColor:
                activeModule === 'chat' && spaceId === 'home-lan-squad'
                  ? 'var(--accent)'
                  : 'var(--bg-elevated)',
              color:
                activeModule === 'chat' && spaceId === 'home-lan-squad'
                  ? '#ffffff'
                  : 'var(--text-primary)',
            }}
            title="Домашний отряд (LAN)"
          >
            ДО
          </button>

          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all hover:rounded-xl cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--accent)',
            }}
            title="Пригласить или войти по PeerId"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        {/* Bottom Utility Modules */}
        <div className="flex flex-col items-center gap-2 w-full pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={onOpenStreamStudio}
            className="w-11 h-11 rounded-xl flex items-center justify-center transition-colors hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor: localScreenStream
                ? '#991B1B'
                : activeModule === 'studio'
                  ? 'var(--accent)'
                  : 'var(--bg-elevated)',
              color:
                localScreenStream || activeModule === 'studio'
                  ? '#ffffff'
                  : 'var(--text-secondary)',
            }}
            title="Студия демонстрации экрана (без лимитов)"
          >
            <MonitorUp className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onOpenNetworkInspector}
            className="w-11 h-11 rounded-xl flex items-center justify-center transition-colors hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor:
                activeModule === 'network'
                  ? 'var(--accent)'
                  : 'var(--bg-elevated)',
              color:
                activeModule === 'network' ? '#ffffff' : 'var(--text-secondary)',
            }}
            title="Инспектор NAT и динамических IP"
          >
            <Network className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onOpenKnowledgeBase}
            className="w-11 h-11 rounded-xl flex items-center justify-center transition-colors hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor:
                activeModule === 'knowledge'
                  ? 'var(--accent)'
                  : 'var(--bg-elevated)',
              color:
                activeModule === 'knowledge' ? '#ffffff' : 'var(--text-secondary)',
            }}
            title="База знаний и ревью Alligator (Этапы 1–7)"
          >
            <BookOpen className="w-5 h-5" />
          </button>
        </div>
      </aside>

      {/* Mobile backdrop when channels drawer is open */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* 2. Channels Sidebar + Voice Dock + User Dock */}
      <aside
        className={`${
          mobileSidebarOpen
            ? 'fixed left-[70px] top-0 bottom-0 z-30 flex'
            : 'hidden md:flex'
        } w-64 shrink-0 flex-col justify-between border-r relative`}
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Top Space Header + Dropdown Menu */}
        <div className="flex flex-col flex-1 min-h-0">
          <div
            className="h-12 px-3 border-b flex items-center justify-between gap-1 shrink-0 relative"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setShowSpaceMenu((v) => !v)}
              className="flex-1 min-w-0 flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg hover:bg-white/5 cursor-pointer text-left"
              title="Настройки пространства, ролей, правил и ботов"
            >
              <span className="font-semibold text-sm truncate flex items-center gap-1.5">
                {isLocalCreator && (
                  <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                )}
                <span className="truncate">{spaceName}</span>
              </span>
              <ChevronDown className="w-4 h-4 shrink-0 opacity-70" />
            </button>

            <button
              type="button"
              onClick={() => {
                setNewChannelCategory('');
                setShowNewChannel((v) => !v);
              }}
              className="p-1.5 rounded hover:bg-white/10 cursor-pointer shrink-0"
              style={{ color: 'var(--text-secondary)' }}
              title="Создать канал"
            >
              <Plus className="w-4 h-4" />
            </button>

            {showSpaceMenu && (
              <div
                className="absolute left-2 right-2 top-13 z-40 rounded-xl border p-1.5 shadow-2xl space-y-0.5 text-xs"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowSpaceMenu(false);
                    onOpenServerSettings('roles');
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                >
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  <span>Роли, иерархия и Создатель</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSpaceMenu(false);
                    onOpenServerSettings('channels', activeChannelId);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                >
                  <Lock className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>Права каналов и категорий</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSpaceMenu(false);
                    onOpenServerSettings('bots');
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                >
                  <Bot className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Боты и Webhooks</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSpaceMenu(false);
                    onOpenServerSettings('rules');
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>Правила сервера</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSpaceMenu(false);
                    onOpenServerSettings('media');
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                >
                  <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
                  <span>Эмодзи и саундпад</span>
                </button>
                <div className="border-t my-1" style={{ borderColor: 'var(--border-subtle)' }} />
                <button
                  type="button"
                  onClick={() => {
                    setShowSpaceMenu(false);
                    setShowInviteModal(true);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                  style={{ color: 'var(--accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Пригласить по PeerId</span>
                </button>
              </div>
            )}
          </div>

          {showNewChannel && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCreateChannel(
                  newChannelName,
                  newChannelKind,
                  newChannelCategory || undefined
                );
                setNewChannelName('');
                setNewChannelCategory('');
                setShowNewChannel(false);
              }}
              className="m-2.5 p-2.5 rounded-lg border space-y-2 text-xs"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <input
                type="text"
                value={newChannelName}
                onChange={(e) => setNewChannelName(e.target.value)}
                placeholder="Имя канала..."
                className="w-full px-2.5 py-1.5 rounded border focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                }}
              />
              <input
                type="text"
                value={newChannelCategory}
                onChange={(e) => setNewChannelCategory(e.target.value)}
                placeholder="Категория (опционально)"
                className="w-full px-2.5 py-1.5 rounded border focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                }}
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={newChannelKind}
                  onChange={(e) =>
                    setNewChannelKind(e.target.value as 'text' | 'voice')
                  }
                  className="px-2 py-1 rounded border text-xs"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <option value="text">Текст</option>
                  <option value="voice">Голос / Стрим</option>
                </select>
                <button
                  type="submit"
                  className="px-3 py-1 rounded font-medium text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Создать
                </button>
              </div>
            </form>
          )}

          {/* Scrollable Collapsible Categorized Channels */}
          <div className="flex-1 overflow-y-auto px-2 py-3 space-y-3">
            {categories.map(([catName, chList]) => {
              const visibleChannels = chList.filter((ch) => {
                if (!identity) return true;
                return resolveChannelPermissions(
                  governance,
                  identity.peerId,
                  ch.id,
                  ch.category
                ).VIEW_CHANNEL;
              });
              if (visibleChannels.length === 0) return null;
              const collapsed = Boolean(collapsedCats[catName]);

              return (
                <div key={catName} className="space-y-0.5">
                  <div className="flex items-center justify-between px-1 pb-1">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedCats((prev) => ({
                          ...prev,
                          [catName]: !prev[catName],
                        }))
                      }
                      className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider cursor-pointer hover:opacity-100 opacity-85 truncate"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {collapsed ? (
                        <ChevronRight className="w-3 h-3 shrink-0" />
                      ) : (
                        <ChevronDown className="w-3 h-3 shrink-0" />
                      )}
                      <span className="truncate">{catName}</span>
                    </button>
                    {canManageServer && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewChannelCategory(catName);
                          setShowNewChannel(true);
                        }}
                        className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                        title={`Создать канал в "${catName}"`}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {!collapsed &&
                    visibleChannels.map((ch) => {
                      const isTextActive =
                        ch.kind === 'text' &&
                        activeChannelId === ch.id &&
                        viewMode === 'chat';
                      const isVoiceJoined =
                        ch.kind === 'voice' && voiceChannelId === ch.id;
                      const voiceMembers = presence.filter(
                        (p) => p.voiceChannelId === ch.id
                      );
                      const hasRestriction = (
                        governance.channelOverrides[ch.id] ?? []
                      ).some((o) =>
                        Object.values(o.overrides).some((v) => v === 'deny')
                      );
                      const isDropTarget =
                        ch.kind === 'voice' && dropTargetVoiceId === ch.id;
                      const roomStatusText =
                        ch.kind === 'voice' ? voiceStatuses[ch.id]?.text : undefined;

                      return (
                        <div
                          key={ch.id}
                          className="space-y-0.5"
                          onDragOver={(e) => {
                            if (
                              ch.kind === 'voice' &&
                              canMoveVoiceMembers &&
                              draggedVoicePeerId
                            ) {
                              e.preventDefault();
                              setDropTargetVoiceId(ch.id);
                            }
                          }}
                          onDragLeave={() => {
                            if (dropTargetVoiceId === ch.id) {
                              setDropTargetVoiceId(null);
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            setDropTargetVoiceId(null);
                            if (
                              ch.kind === 'voice' &&
                              canMoveVoiceMembers &&
                              draggedVoicePeerId
                            ) {
                              onAdminVoiceAction('move', draggedVoicePeerId, ch.id);
                              setDraggedVoicePeerId(null);
                            }
                          }}
                        >
                          <div
                            className="group flex items-center justify-between gap-1 px-2 py-1.5 rounded-md text-sm transition-colors"
                            style={{
                              backgroundColor: isDropTarget
                                ? 'rgba(34, 197, 94, 0.2)'
                                : isTextActive || isVoiceJoined
                                  ? 'var(--bg-hover)'
                                  : 'transparent',
                              outline: isDropTarget
                                ? '1px dashed var(--accent)'
                                : 'none',
                              color:
                                isTextActive || isVoiceJoined
                                  ? 'var(--text-primary)'
                                  : 'var(--text-secondary)',
                              fontWeight: isTextActive || isVoiceJoined ? 600 : 500,
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (ch.kind === 'text') {
                                  onSelectChannel(ch.id);
                                  setViewMode('chat');
                                } else if (!isVoiceJoined) {
                                  // Join voice without kicking user out of active text channel
                                  onJoinVoice(ch.id);
                                } else {
                                  setViewMode('voice-stage');
                                }
                              }}
                              className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                              title={
                                ch.kind === 'voice'
                                  ? isVoiceJoined
                                    ? 'Открыть сцену голосовой комнаты'
                                    : 'Подключиться к голосу (оставаясь в чате)'
                                  : undefined
                              }
                            >
                              {ch.kind === 'text' ? (
                                <Hash className="w-4 h-4 shrink-0 opacity-70" />
                              ) : (
                                <Volume2
                                  className="w-4 h-4 shrink-0"
                                  style={{
                                    color: isVoiceJoined
                                      ? 'var(--accent)'
                                      : 'var(--text-muted)',
                                  }}
                                />
                              )}
                              <span className="truncate">{ch.name}</span>
                              {ch.nsfw && (
                                <span className="px-1 py-0.2 rounded bg-rose-500/20 text-rose-400 font-mono text-[9px] shrink-0">
                                  18+
                                </span>
                              )}
                              {hasRestriction && (
                                <Lock className="w-3 h-3 shrink-0 opacity-50" />
                              )}
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              {ch.kind === 'voice' &&
                                (voiceMembers.length > 0 || (ch.userLimit ?? 0) > 0) && (
                                  <span className="text-[11px] font-mono tabular-nums opacity-75">
                                    {(ch.userLimit ?? 0) > 0
                                      ? `${voiceMembers.length}/${ch.userLimit}`
                                      : voiceMembers.length}
                                  </span>
                                )}
                              {canManageServer && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenServerSettings('channels', ch.id);
                                  }}
                                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/10 cursor-pointer transition-opacity"
                                  title="Настройки и правила комнаты"
                                >
                                  <Settings className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {roomStatusText && (
                            <div
                              className="pl-8 pr-2 pb-0.5 text-[10px] truncate italic"
                              style={{ color: 'var(--accent)' }}
                              title={`Статус комнаты: ${roomStatusText}`}
                            >
                              {roomStatusText}
                            </div>
                          )}

                          {/* Voice Participants nested under voice channel (Discord-style highlights + timers) */}
                          {ch.kind === 'voice' &&
                            voiceMembers.map((m) => {
                              const draggable = Boolean(
                                canMoveVoiceMembers &&
                                  identity &&
                                  canActOnPeer(
                                    governance,
                                    identity.peerId,
                                    m.peerId
                                  )
                              );
                              const activeSound =
                                m.activeSoundEffect &&
                                nowTick - m.activeSoundEffect.startedAtMs < 3200
                                  ? m.activeSoundEffect
                                  : null;
                              const joinedAt =
                                m.voiceJoinedAtMs ??
                                (m.peerId === identity?.peerId
                                  ? localVoiceJoinedAtMs
                                  : null);
                              const onlineSec = joinedAt
                                ? Math.max(0, Math.floor((nowTick - joinedAt) / 1000))
                                : null;

                              return (
                                <div
                                  key={m.peerId}
                                  draggable={draggable}
                                  onDragStart={() => setDraggedVoicePeerId(m.peerId)}
                                  onDragEnd={() => {
                                    setDraggedVoicePeerId(null);
                                    setDropTargetVoiceId(null);
                                  }}
                                  onClick={() => setSelectedMemberId(m.peerId)}
                                  title={
                                    draggable
                                      ? 'Перетащите участника в другой голосовой канал'
                                      : undefined
                                  }
                                  className={`pl-7 pr-2 py-1 flex items-center justify-between gap-1 text-xs rounded transition-colors ${
                                    draggable
                                      ? 'cursor-grab active:cursor-grabbing'
                                      : 'cursor-pointer'
                                  } hover:bg-white/5`}
                                  style={{
                                    color: activeSound
                                      ? '#e9d5ff'
                                      : m.speaking
                                        ? '#dcfce7'
                                        : 'var(--text-secondary)',
                                    backgroundColor: activeSound
                                      ? 'rgba(168, 85, 247, 0.16)'
                                      : m.speaking
                                        ? 'rgba(34, 197, 94, 0.14)'
                                        : 'transparent',
                                  }}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div
                                      className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0 transition-shadow"
                                      style={{
                                        backgroundColor: m.avatarColor || '#166534',
                                        boxShadow: activeSound
                                          ? '0 0 0 2px #a855f7, 0 0 10px rgba(168,85,247,0.75)'
                                          : m.speaking
                                            ? '0 0 0 2px #22c55e, 0 0 8px rgba(34,197,94,0.65)'
                                            : 'none',
                                      }}
                                    >
                                      {(m.record?.displayName ?? 'U')
                                        .slice(0, 2)
                                        .toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="truncate leading-tight">
                                        {m.record?.displayName ?? m.peerId.slice(0, 10)}
                                      </div>
                                      {activeSound ? (
                                        <div className="text-[9px] font-semibold text-fuchsia-300 truncate">
                                          🔊 {activeSound.emoji} {activeSound.name}
                                        </div>
                                      ) : onlineSec !== null ? (
                                        <div
                                          className="text-[9px] font-mono tabular-nums"
                                          style={{ color: 'var(--text-muted)' }}
                                        >
                                          {formatDurationHms(onlineSec)}
                                        </div>
                                      ) : null}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {m.deafened && (
                                      <span title="Звук отключён">
                                        <HeadphoneOff className="w-3 h-3 text-rose-400" />
                                      </span>
                                    )}
                                    {(m.micMuted || m.serverMuted) && (
                                      <span
                                        title={
                                          m.serverMuted
                                            ? 'Серверный мут администратора'
                                            : 'Микрофон выключен'
                                        }
                                      >
                                        <MicOff
                                          className={`w-3 h-3 ${
                                            m.serverMuted
                                              ? 'text-amber-400'
                                              : 'text-rose-400'
                                          }`}
                                        />
                                      </span>
                                    )}
                                    {m.sharingScreen && (
                                      <span className="px-1 py-0.5 rounded bg-rose-600 text-white font-mono text-[9px] font-semibold">
                                        LIVE
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      );
                    })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Dock: Voice Connection Info + User Profile */}
        <div
          className="border-t shrink-0"
          style={{
            backgroundColor: 'var(--bg-rail)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {/* Connection Info Popover */}
          <ConnectionInfoPopover
            isOpen={showConnPopover}
            onClose={() => setShowConnPopover(false)}
            wsStatus={wsStatus}
            voiceChannelName={activeVoiceChannel?.name ?? null}
            rtcStats={rtcStats}
            localRecord={localRecord}
            peerCount={presence.length}
            onOpenNetworkInspector={onOpenNetworkInspector}
          />

          {/* Active Game Activity Bar */}
          {uiConfig.currentActivity && (
            <div
              className="px-3 py-2 border-b flex items-center justify-between gap-2 text-xs"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Gamepad2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0">
                  <div className="font-semibold truncate text-[11px]">
                    {uiConfig.currentActivity.name}
                  </div>
                  <div className="font-mono text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                    {uiConfig.currentActivity.exe}
                  </div>
                </div>
              </div>
              {uiConfig.allowDirectStreamInvite && (
                <button
                  type="button"
                  onClick={() =>
                    localScreenStream ? onStopScreenShare() : onStartScreenShare()
                  }
                  className="px-2 py-1 rounded text-[10px] font-semibold text-white shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: localScreenStream ? '#991b1b' : 'var(--accent)',
                  }}
                >
                  {localScreenStream ? 'Стоп' : 'Стрим'}
                </button>
              )}
            </div>
          )}

          {/* Voice / P2P Connection Status Strip + Krisp/RNNoise Quick Toggle */}
          <div
            className="px-3 py-2 border-b flex items-center justify-between gap-2 text-xs"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setShowConnPopover((v) => !v)}
              className="text-left min-w-0 flex-1 cursor-pointer group"
              title="Нажмите для подробной информации о связи"
            >
              <div
                className="font-semibold flex items-center gap-1.5"
                style={{
                  color:
                    wsStatus === 'connected' ? 'var(--accent)' : '#f59e0b',
                }}
              >
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {voiceChannelId
                    ? `Голос${
                        localVoiceJoinedAtMs
                          ? ` · ${formatDurationHms(
                              Math.max(
                                0,
                                Math.floor((nowTick - localVoiceJoinedAtMs) / 1000)
                              )
                            )}`
                          : ' подключён'
                      }`
                    : wsStatus === 'connected'
                      ? 'P2P Онлайн'
                      : 'Переподключение'}
                </span>
              </div>
              <div
                className="text-[11px] font-mono tabular-nums truncate group-hover:underline"
                style={{ color: 'var(--text-muted)' }}
              >
                {rtcStats.rttMs > 0 ? `${rtcStats.rttMs} мс` : '12 мс'} ·{' '}
                {voiceChannelId && voiceStatuses[voiceChannelId]?.text
                  ? voiceStatuses[voiceChannelId].text
                  : activeVoiceChannel?.name ?? `CRDT ${crdtEntryCount}`}
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onCycleNoiseMode}
                className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md border text-[10px] font-mono cursor-pointer hover:bg-white/5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color:
                    uiConfig.dspConfig.mode === 'studio'
                      ? 'var(--text-muted)'
                      : 'var(--accent)',
                }}
                title={`Шумоподавление: ${uiConfig.dspConfig.mode} (нажмите для смены)`}
              >
                <AudioLines className="w-3 h-3" />
                <span>
                  {uiConfig.dspConfig.mode === 'krisp_max'
                    ? 'Krisp'
                    : uiConfig.dspConfig.mode === 'rnnoise'
                      ? 'RNN'
                      : uiConfig.dspConfig.mode === 'standard'
                        ? 'Std'
                        : 'RAW'}
                </span>
                {dspTelemetry.reductionDb > 0 && (
                  <span className="opacity-75">-{dspTelemetry.reductionDb}</span>
                )}
              </button>

              {voiceChannelId && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      localScreenStream
                        ? onStopScreenShare()
                        : onStartScreenShare()
                    }
                    className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
                    style={{
                      color: localScreenStream
                        ? 'var(--accent)'
                        : 'var(--text-secondary)',
                    }}
                    title={
                      localScreenStream
                        ? 'Остановить демонстрацию'
                        : 'Быстрая демонстрация экрана'
                    }
                  >
                    <MonitorUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onLeaveVoice();
                      setViewMode('chat');
                    }}
                    className="p-1.5 rounded-md hover:bg-white/10 text-rose-400 cursor-pointer"
                    title="Отключиться от голоса"
                  >
                    <PhoneOff className="w-4 h-4" />
                  </button>
                </>
              )}
              {!voiceChannelId && (
                <button
                  type="button"
                  onClick={onCompactCrdt}
                  className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                  title={`Сжать CRDT-лог (снапшот #${snapshotEpoch ?? 0})`}
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* User Profile Control Bar + Quick Status Switcher */}
          <div className="px-2.5 py-2 flex items-center justify-between gap-2 relative">
            {showStatusPopover && (
              <div
                className="absolute left-2 right-2 bottom-14 z-50 rounded-xl border p-2.5 shadow-2xl space-y-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Статус в сети</span>
                  <button
                    type="button"
                    onClick={() => setShowStatusPopover(false)}
                    className="cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Закрыть панель статуса"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'online', label: 'В сети' },
                      { id: 'idle', label: 'Отошёл' },
                      { id: 'dnd', label: 'Не бесп.' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onUpdateUiStatus?.(st.id)}
                      className="px-1.5 py-1.5 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      style={{
                        borderColor:
                          uiConfig.statusKind === st.id
                            ? STATUS_COLORS[st.id]
                            : 'var(--border-subtle)',
                        backgroundColor:
                          uiConfig.statusKind === st.id
                            ? 'var(--bg-main)'
                            : 'transparent',
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: STATUS_COLORS[st.id] }}
                      />
                      <span className="truncate">{st.label}</span>
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={uiConfig.customStatus}
                  onChange={(e) =>
                    onUpdateUiStatus?.(uiConfig.statusKind, e.target.value)
                  }
                  placeholder="Свой статус (напр. В игре)..."
                  className="w-full px-2 py-1 rounded border text-[11px] focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setShowStatusPopover(false);
                    onOpenSettings();
                  }}
                  className="w-full py-1.5 rounded-lg border text-[11px] font-medium hover:bg-white/5 cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  Все настройки профиля
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowStatusPopover((v) => !v)}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-md p-1 hover:bg-white/5 cursor-pointer"
              title="Нажмите для быстрой смены статуса"
            >
              <div className="relative shrink-0">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                  style={{
                    backgroundColor: uiConfig.avatarColor,
                    boxShadow: isSpeaking ? '0 0 0 2px #22c55e' : 'none',
                  }}
                >
                  {(identity?.displayName ?? 'AL').slice(0, 2).toUpperCase()}
                </div>
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2"
                  style={{
                    backgroundColor: STATUS_COLORS[uiConfig.statusKind],
                    borderColor: 'var(--bg-rail)',
                  }}
                />
              </div>

              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">
                  {identity?.displayName ?? 'Узел'}
                </div>
                <div
                  className="text-[10px] truncate"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {uiConfig.customStatus ||
                    (uiConfig.statusKind === 'online'
                      ? 'В сети'
                      : uiConfig.statusKind === 'idle'
                        ? 'Отошёл'
                        : 'Не беспокоить')}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={onToggleMute}
                className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
                style={{
                  color: serverMuted
                    ? '#f59e0b'
                    : micMuted
                      ? '#f87171'
                      : 'var(--text-secondary)',
                }}
                title={
                  serverMuted
                    ? 'Серверный мут администратора'
                    : micMuted
                      ? 'Включить микрофон'
                      : 'Выключить микрофон'
                }
              >
                {micMuted || serverMuted ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={onToggleDeafen}
                className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
                style={{
                  color: deafened ? '#f87171' : 'var(--text-secondary)',
                }}
                title={deafened ? 'Включить звук' : 'Отключить звук'}
              >
                {deafened ? (
                  <HeadphoneOff className="w-4 h-4" />
                ) : (
                  <Headphones className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
                title="Настройки интерфейса, звука и профиля"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* 3. Center Main Stage (Chat OR Voice/Stream Theater) */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Channel Header */}
        <header
          className="h-12 px-4 border-b flex items-center justify-between gap-4 shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen((v) => !v)}
              className="md:hidden p-1.5 rounded-md hover:bg-white/10 cursor-pointer shrink-0"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Открыть список каналов"
            >
              <Menu className="w-4 h-4" />
            </button>
            {viewMode === 'voice-stage' && activeVoiceChannel ? (
              <Volume2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            ) : (
              <Hash className="w-4 h-4 shrink-0 opacity-70" />
            )}
            <h1 className="font-semibold text-sm shrink-0 max-w-[260px] truncate">
              {viewMode === 'voice-stage' && activeVoiceChannel
                ? activeVoiceChannel.name
                : activeChannel?.name}
            </h1>
            {activeChannel?.nsfw && viewMode === 'chat' && (
              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 font-mono text-[10px] shrink-0">
                18+
              </span>
            )}
            {activeChannel?.topic && viewMode === 'chat' && (
              <span
                className="hidden xl:inline flex-1 min-w-0 text-xs truncate pl-2 border-l"
                style={{
                  color: 'var(--text-muted)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {activeChannel.topic}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeChannel?.roomRules &&
              activeChannel.roomRules.length > 0 &&
              viewMode === 'chat' && (
                <button
                  type="button"
                  onClick={() => setShowRoomRulesBanner((v) => !v)}
                  className="px-2 py-1 rounded-md border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    borderColor: showRoomRulesBanner
                      ? 'var(--accent)'
                      : 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                  title="Правила этой комнаты"
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">
                    Правила ({activeChannel.roomRules.length})
                  </span>
                </button>
              )}

            {canManageServer && (
              <button
                type="button"
                onClick={() =>
                  onOpenServerSettings(
                    'channels',
                    viewMode === 'voice-stage' && activeVoiceChannel
                      ? activeVoiceChannel.id
                      : activeChannelId
                  )
                }
                className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
                title="Настройки и правила этой комнаты"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}

            {voiceChannelId && (
              <button
                type="button"
                onClick={() =>
                  setViewMode((m) => (m === 'chat' ? 'voice-stage' : 'chat'))
                }
                className="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--accent)',
                }}
              >
                {viewMode === 'chat' ? 'Открыть сцену голоса' : 'Вернуться в чат'}
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowPinnedModal((v) => !v)}
                className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer relative"
                style={{ color: 'var(--text-secondary)' }}
                title="Закреплённые сообщения"
              >
                <Pin className="w-4 h-4" />
                {pinnedMessages.length > 0 && (
                  <span
                    className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full text-[9px] font-bold text-white flex items-center justify-center"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {pinnedMessages.length}
                  </span>
                )}
              </button>

              {showPinnedModal && (
                <div
                  className="absolute right-0 top-9 z-40 w-80 rounded-xl border p-3 shadow-2xl space-y-2 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span>Закреплённые сообщения ({pinnedMessages.length})</span>
                    <button
                      type="button"
                      onClick={() => setShowPinnedModal(false)}
                      className="cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {pinnedMessages.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)' }}>
                      Наведите на сообщение и нажмите иконку булавки.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {pinnedMessages.map((pm) => (
                        <div
                          key={pm.id}
                          className="p-2 rounded-lg border"
                          style={{
                            backgroundColor: 'var(--bg-main)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <div className="font-semibold">{pm.authorName}</div>
                          <div style={{ color: 'var(--text-secondary)' }}>{pm.body}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="relative hidden sm:block">
              <Search
                className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск (from: has:file)"
                className="w-44 pl-8 pr-2.5 py-1 text-xs rounded-md border focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => setShowMembersDrawer((v) => !v)}
              className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
              style={{
                color: showMembersDrawer
                  ? 'var(--text-primary)'
                  : 'var(--text-muted)',
              }}
              title="Список участников"
            >
              <Users className="w-4 h-4" />
            </button>
          </div>
        </header>

        {(notice || adminNotice) && (
          <div
            className="px-4 py-2 text-xs flex items-center justify-between border-b"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <span>{adminNotice || notice}</span>
            <button
              type="button"
              onClick={() => {
                setNotice(null);
                onClearAdminNotice();
              }}
              className="font-semibold cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              Закрыть
            </button>
          </div>
        )}

        {/* Voice & Screen Share Theater View */}
        {viewMode === 'voice-stage' ? (
          <div className="flex-1 flex flex-col justify-between p-5 lg:p-6 overflow-y-auto bg-black/20 space-y-5">
            <div className="space-y-5">
              {/* Voice Room Status, Session Timer, Personal Status & Per-Room Rules Card */}
              <div
                className="rounded-2xl border p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-sm font-bold flex items-center gap-1.5">
                      <Volume2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                      <span>{activeVoiceChannel?.name ?? 'Голосовая комната'}</span>
                    </span>
                    {localVoiceJoinedAtMs && (
                      <span
                        className="px-2 py-0.5 rounded-md border font-mono text-[11px] tabular-nums inline-flex items-center gap-1"
                        style={{
                          backgroundColor: 'var(--bg-main)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--accent)',
                        }}
                      >
                        <Clock className="w-3 h-3" />
                        <span>
                          Онлайн:{' '}
                          {formatDurationHms(
                            Math.max(
                              0,
                              Math.floor((nowTick - localVoiceJoinedAtMs) / 1000)
                            )
                          )}
                        </span>
                      </span>
                    )}
                    {(activeVoiceChannel?.bitrateKbps ?? 0) > 0 && (
                      <span
                        className="px-2 py-0.5 rounded-md border font-mono text-[10px]"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {activeVoiceChannel?.bitrateKbps} кбит/с
                      </span>
                    )}
                    {(activeVoiceChannel?.userLimit ?? 0) > 0 && (
                        <span
                          className="px-2 py-0.5 rounded-md border font-mono text-[10px]"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          Лимит:{' '}
                          {
                            presence.filter(
                              (p) => p.voiceChannelId === voiceChannelId
                            ).length
                          }
                          /{activeVoiceChannel?.userLimit}
                        </span>
                      )}
                  </div>

                  {/* Personal Status Switcher inside Voice Stage */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {(
                      [
                        { id: 'online', label: 'В сети' },
                        { id: 'idle', label: 'Отошёл' },
                        { id: 'dnd', label: 'Не бесп.' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onUpdateUiStatus?.(st.id)}
                        className="px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        style={{
                          borderColor:
                            uiConfig.statusKind === st.id
                              ? STATUS_COLORS[st.id]
                              : 'var(--border-subtle)',
                          backgroundColor:
                            uiConfig.statusKind === st.id
                              ? 'var(--bg-main)'
                              : 'transparent',
                        }}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: STATUS_COLORS[st.id] }}
                        />
                        <span>{st.label}</span>
                      </button>
                    ))}
                    {canManageServer && activeVoiceChannel && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenServerSettings('channels', activeVoiceChannel.id)
                        }
                        className="px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <Settings className="w-3 h-3" />
                        <span>Настройки комнаты</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Voice Room Status Editor */}
                {voiceChannelId && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onSetVoiceStatus?.(voiceChannelId, voiceStatusDraft.trim());
                      }}
                      className="flex-1 min-w-[260px] flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={voiceStatusDraft}
                        onChange={(e) => setVoiceStatusDraft(e.target.value)}
                        placeholder="Статус комнаты (напр. Идём в рейд)..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        Задать
                      </button>
                      {voiceStatuses[voiceChannelId]?.text && (
                        <button
                          type="button"
                          onClick={() => {
                            setVoiceStatusDraft('');
                            onSetVoiceStatus?.(voiceChannelId, '');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          Сброс
                        </button>
                      )}
                    </form>

                    <div className="flex flex-wrap items-center gap-1">
                      {[
                        '🎮 Играем',
                        '🖥️ Стрим 4K',
                        '💻 Кодинг',
                        '🎬 Смотрим',
                        '☕ Чилл',
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setVoiceStatusDraft(preset);
                            onSetVoiceStatus?.(voiceChannelId, preset);
                          }}
                          className="px-2 py-1 rounded-md border text-[11px] hover:bg-white/10 cursor-pointer"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeVoiceChannel?.roomRules &&
                  activeVoiceChannel.roomRules.length > 0 && (
                    <div
                      className="pt-2 border-t text-xs space-y-1"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div
                        className="font-semibold text-[11px] flex items-center gap-1.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <ScrollText className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        <span>Правила этой комнаты:</span>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {activeVoiceChannel.roomRules.map((rule, i) => (
                          <span key={i}>
                            {i + 1}. {rule}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              {/* Soundboard Bar */}
              <div
                className="rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="text-xs font-semibold inline-flex items-center gap-1.5 pr-1"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Music className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Саундпад комнаты:</span>
                  </span>
                  {governance.customSounds.map((snd) => {
                    const selfPeer = presence.find(
                      (x) => x.peerId === identity?.peerId
                    );
                    const isSelfPlaying =
                      selfPeer?.activeSoundEffect?.soundId === snd.id &&
                      nowTick - (selfPeer.activeSoundEffect?.startedAtMs ?? 0) <
                        3000;
                    return (
                      <button
                        key={snd.id}
                        type="button"
                        onClick={() => onTriggerSoundboard?.(snd)}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer hover:scale-[1.03]"
                        style={{
                          backgroundColor: isSelfPlaying
                            ? 'rgba(168, 85, 247, 0.25)'
                            : 'var(--bg-main)',
                          borderColor: isSelfPlaying
                            ? '#a855f7'
                            : 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span>{snd.emoji}</span>
                        <span>{snd.name}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenServerSettings('media')}
                  className="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-white/5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <Plus className="w-3 h-3" />
                  <span>Свой звук</span>
                </button>
              </div>

              {/* Active Screen Shares */}
              {(localScreenStream || remoteStreamEntries.length > 0) && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {localScreenStream && (
                    <StreamTile
                      title={`Ваш экран · ${streamProfile.resolutionPreset} @ ${streamProfile.fps} FPS (${streamProfile.codec})`}
                      stream={localScreenStream}
                      muted
                      statsText={`${rtcStats.outboundMbps} Мбит/с`}
                      onOpenSettings={onOpenStreamStudio}
                    />
                  )}
                  {remoteStreamEntries.map(([peerId, stream]) => {
                    const p = presence.find((x) => x.peerId === peerId);
                    return (
                      <StreamTile
                        key={peerId}
                        title={`Трансляция: ${p?.record?.displayName ?? peerId.slice(0, 10)}`}
                        stream={stream}
                        muted={deafened}
                        statsText={`${rtcStats.width}×${rtcStats.height} @ ${rtcStats.fps} FPS · ${rtcStats.inboundMbps} Мбит/с`}
                        onOpenSettings={onOpenStreamStudio}
                      />
                    );
                  })}
                </div>
              )}

              {/* Voice Participant Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {presence
                  .filter((p) => p.voiceChannelId === voiceChannelId)
                  .map((p) => {
                    const activeSound =
                      p.activeSoundEffect &&
                      nowTick - p.activeSoundEffect.startedAtMs < 3200
                        ? p.activeSoundEffect
                        : null;
                    const joinedAt =
                      p.voiceJoinedAtMs ??
                      (p.peerId === identity?.peerId ? localVoiceJoinedAtMs : null);
                    const elapsedSec = joinedAt
                      ? Math.max(0, Math.floor((nowTick - joinedAt) / 1000))
                      : null;

                    return (
                      <div
                        key={p.peerId}
                        className="rounded-xl p-5 flex flex-col items-center justify-center gap-2.5 border transition-all relative"
                        style={{
                          backgroundColor: activeSound
                            ? 'rgba(168, 85, 247, 0.14)'
                            : 'var(--bg-elevated)',
                          borderColor: activeSound
                            ? '#a855f7'
                            : p.speaking
                              ? '#22c55e'
                              : 'var(--border-subtle)',
                          boxShadow: activeSound
                            ? '0 0 0 2px rgba(168,85,247,0.45)'
                            : p.speaking
                              ? '0 0 0 2px rgba(34,197,94,0.4)'
                              : 'none',
                        }}
                      >
                        {elapsedSec !== null && (
                          <span
                            className="absolute top-2.5 left-2.5 text-[10px] font-mono tabular-nums"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            ⏱ {formatDurationHms(elapsedSec)}
                          </span>
                        )}
                        {p.sharingScreen && (
                          <span className="absolute top-2.5 right-2.5 px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-[9px] font-bold">
                            LIVE
                          </span>
                        )}

                        <div className="relative mt-2">
                          <div
                            className="w-16 h-16 rounded-full flex items-center justify-center text-white text-xl font-bold"
                            style={{ backgroundColor: p.avatarColor || '#166534' }}
                          >
                            {(p.record?.displayName ?? 'U')
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <span
                            className="absolute bottom-0 right-0 w-4 h-4 rounded-full border-2"
                            style={{
                              backgroundColor: STATUS_COLORS[p.statusKind ?? 'online'],
                              borderColor: 'var(--bg-elevated)',
                            }}
                          />
                        </div>

                        <div className="text-sm font-semibold truncate max-w-full">
                          {p.record?.displayName ?? p.peerId.slice(0, 12)}
                        </div>

                        {activeSound ? (
                          <div className="px-2 py-0.5 rounded-md bg-fuchsia-500/20 border border-fuchsia-400/50 text-[11px] font-semibold text-fuchsia-300 truncate max-w-full">
                            🔊 {activeSound.emoji} {activeSound.name}
                          </div>
                        ) : (
                          <div
                            className="text-[11px] flex items-center gap-1.5"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {p.deafened ? (
                              <HeadphoneOff className="w-3.5 h-3.5 text-rose-400" />
                            ) : p.micMuted || p.serverMuted ? (
                              <MicOff
                                className={`w-3.5 h-3.5 ${
                                  p.serverMuted
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                                }`}
                              />
                            ) : (
                              <Mic
                                className="w-3.5 h-3.5"
                                style={{
                                  color: p.speaking ? '#22c55e' : 'var(--text-muted)',
                                }}
                              />
                            )}
                            <span>
                              {p.sharingScreen
                                ? 'Стримит экран'
                                : p.speaking
                                  ? 'Говорит'
                                  : p.customStatus || 'В комнате'}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Bottom Floating Voice Stage Toolbar */}
            <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onToggleMute}
                className="px-4 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: micMuted ? '#991b1b' : 'var(--bg-elevated)',
                  color: '#ffffff',
                }}
              >
                {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{micMuted ? 'Микрофон выкл' : 'Микрофон вкл'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  localScreenStream ? onStopScreenShare() : onStartScreenShare()
                }
                className="px-4 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: localScreenStream
                    ? '#991b1b'
                    : 'var(--accent)',
                  color: '#ffffff',
                }}
              >
                <MonitorUp className="w-4 h-4" />
                <span>
                  {localScreenStream ? 'Остановить экран' : 'Поделиться экраном'}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenStreamStudio}
                className="px-4 py-2.5 rounded-full text-xs font-semibold border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Настроить качество (до 4K / 144 FPS)
              </button>

              <button
                type="button"
                onClick={() => {
                  onLeaveVoice();
                  setViewMode('chat');
                }}
                className="px-4 py-2.5 rounded-full text-xs font-semibold bg-rose-700 text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                <span>Выйти</span>
              </button>
            </div>
          </div>
        ) : (
          /* Text Channel View */
          <>
            <div className="flex-1 overflow-y-auto py-3 select-text">
              {channelMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-2">
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <Hash className="w-6 h-6" />
                  </div>
                  <h2 className="text-lg font-semibold">
                    Добро пожаловать в #{activeChannel?.name}
                  </h2>
                  <p className="text-xs max-w-md" style={{ color: 'var(--text-muted)' }}>
                    Начало истории CRDT в этом канале. Все сообщения и файлы
                    синхронизируются напрямую между компьютерами группы.
                  </p>
                </div>
              ) : (
                channelMessages.map((msg, idx) => {
                  const prev = idx > 0 ? channelMessages[idx - 1] : null;
                  const grouped =
                    Boolean(prev) &&
                    prev!.authorPeerId === msg.authorPeerId &&
                    !msg.replyToId &&
                    msg.createdAtMs - prev!.createdAtMs < 5 * 60 * 1000;
                  const authorRole = getHighestPeerRole(
                    governance,
                    msg.authorPeerId
                  );
                  const authorIsCreator = isCreatorAccount(
                    governance,
                    msg.authorPeerId
                  );
                  return (
                    <RichMessageItem
                      key={msg.id}
                      message={msg}
                      repliedMessage={
                        msg.replyToId ? messageMap.get(msg.replyToId) : undefined
                      }
                      grouped={grouped}
                      isOwn={
                        msg.authorPeerId === identity?.peerId ||
                        Boolean(activeChannelPerms?.MANAGE_MESSAGES) ||
                        isLocalCreator
                      }
                      currentUserPeerId={identity?.peerId}
                      currentUserDisplayName={identity?.displayName}
                      isReplyingToThis={replyTarget?.id === msg.id}
                      isJumpHighlighted={highlightedMessageId === msg.id}
                      customEmojis={governance.customEmojis}
                      onAddCustomEmoji={onAddCustomEmoji}
                      onRemoveCustomEmoji={onRemoveCustomEmoji}
                      onJumpToMessage={handleJumpToMessage}
                      density={uiConfig.density}
                      fontScale={uiConfig.fontScale}
                      avatarColor={
                        peerColorById.get(msg.authorPeerId) ??
                        (msg.authorPeerId === identity?.peerId
                          ? uiConfig.avatarColor
                          : '#166534')
                      }
                      authorColor={authorRole?.color}
                      isCreatorAuthor={authorIsCreator}
                      onReply={handleReplyMsg}
                      onReact={handleReactMsg}
                      onPin={handlePinMsg}
                      onEdit={handleEditMsg}
                      onDelete={handleDeleteMsg}
                      onDownloadFile={handleDownloadBlob}
                    />
                  );
                })
              )}
              <div ref={feedEndRef} />
            </div>

            {/* Rules Onboarding Gate + Per-Room Rules Gate + Typing Indicator + Slash Commands + Composer */}
            <div className="px-4 pb-4 pt-1 shrink-0 space-y-1.5 relative">
              {showRoomRulesBanner &&
                !needsRoomRulesAck &&
                activeChannel?.roomRules &&
                activeChannel.roomRules.length > 0 && (
                  <div
                    className="p-3 rounded-xl border flex items-start justify-between gap-3 text-xs"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="space-y-1">
                      <div className="font-semibold flex items-center gap-1.5">
                        <ScrollText className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        <span>Правила комнаты #{activeChannel.name}</span>
                      </div>
                      <ol className="list-decimal list-inside space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {activeChannel.roomRules.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ol>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRoomRulesBanner(false)}
                      className="cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

              {needsRulesAcceptance && (
                <div
                  className="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--accent)',
                  }}
                >
                  <div className="space-y-1">
                    <div className="font-semibold flex items-center gap-1.5">
                      <ScrollText className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                      <span>Ознакомьтесь с правилами сервера перед отправкой сообщений</span>
                    </div>
                    <div style={{ color: 'var(--text-muted)' }}>
                      {governance.rules.map((r, i) => `${i + 1}. ${r.title}`).join(' · ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onAcceptRules}
                    className="px-4 py-2 rounded-lg font-semibold text-white shrink-0 cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Принимаю правила
                  </button>
                </div>
              )}

              {!needsRulesAcceptance && needsRoomRulesAck && activeChannel && (
                <div
                  className="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--accent)',
                  }}
                >
                  <div className="space-y-1">
                    <div className="font-semibold flex items-center gap-1.5">
                      <ScrollText className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                      <span>Правила комнаты #{activeChannel.name}</span>
                    </div>
                    <ol
                      className="list-decimal list-inside space-y-0.5"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {(activeChannel.roomRules ?? []).map((rule, idx) => (
                        <li key={idx}>{rule}</li>
                      ))}
                    </ol>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAcceptRoomRules?.(activeChannel.id)}
                    className="px-4 py-2 rounded-lg font-semibold text-white shrink-0 cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Принимаю правила комнаты
                  </button>
                </div>
              )}

              {matchingSlashCommands.length > 0 && (
                <div
                  className="rounded-xl border p-2 shadow-2xl space-y-1 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div
                    className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Команды ботов
                  </div>
                  {matchingSlashCommands.map((cmd) => (
                    <button
                      key={`${cmd.botName}-${cmd.command}`}
                      type="button"
                      onClick={() => setDraft(`${cmd.usage} `)}
                      className="w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-3 hover:bg-white/10 cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="px-1.5 py-0.5 rounded font-mono font-semibold text-white text-[11px]"
                          style={{ backgroundColor: cmd.botColor }}
                        >
                          {cmd.command}
                        </span>
                        <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                          {cmd.description}
                        </span>
                      </div>
                      <span
                        className="text-[10px] font-mono shrink-0"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {cmd.botName}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {(channelTypers.length > 0 || slowmodeSec > 0) && (
                <div
                  className="flex items-center justify-between text-xs px-1"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span>
                    {channelTypers.length > 0 ? (
                      <>
                        <strong style={{ color: 'var(--text-secondary)' }}>
                          {channelTypers.join(', ')}
                        </strong>{' '}
                        печатает…
                      </>
                    ) : (
                      ''
                    )}
                  </span>
                  {slowmodeSec > 0 && (
                    <span className="font-mono text-[11px]">
                      {slowmodeRemainingSec > 0
                        ? `Медленный режим: ${slowmodeRemainingSec}с`
                        : `Слоумод: ${slowmodeSec}с`}
                    </span>
                  )}
                </div>
              )}

              {(replyTarget || editingMsgId || pendingFiles.length > 0) && (
                <div
                  className="px-3 py-2 rounded-t-lg border-x border-t flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {replyTarget && (
                      <span>
                        Ответ для <strong>@{replyTarget.authorName}</strong>
                      </span>
                    )}
                    {editingMsgId && <span>Редактирование сообщения</span>}
                    {pendingFiles.map((f) => (
                      <span
                        key={f.hash}
                        className="font-mono"
                        style={{ color: 'var(--accent)' }}
                      >
                        [Файл: {f.name}]
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTarget(null);
                      setEditingMsgId(null);
                      setPendingFiles([]);
                    }}
                    className="cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Отмена
                  </button>
                </div>
              )}

              <form
                onSubmit={handleSend}
                className={`flex items-center gap-2 px-3 py-2 border relative ${
                  replyTarget || editingMsgId || pendingFiles.length > 0
                    ? 'rounded-b-lg'
                    : 'rounded-xl'
                }`}
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  opacity:
                    isBlockedLocally ||
                    needsRulesAcceptance ||
                    needsRoomRulesAck ||
                    (activeChannelPerms && !activeChannelPerms.SEND_MESSAGES)
                      ? 0.65
                      : 1,
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={handleFilePick}
                />
                <button
                  type="button"
                  disabled={
                    isBlockedLocally ||
                    needsRulesAcceptance ||
                    needsRoomRulesAck ||
                    Boolean(activeChannelPerms && !activeChannelPerms.ATTACH_FILES)
                  }
                  onClick={() => fileInputRef.current?.click()}
                  className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer disabled:opacity-40"
                  style={{ color: 'var(--text-secondary)' }}
                  title="Прикрепить файл (SHA-256 P2P)"
                >
                  <Paperclip className="w-4 h-4" />
                </button>

                <input
                  type="text"
                  value={draft}
                  disabled={
                    isBlockedLocally ||
                    needsRulesAcceptance ||
                    needsRoomRulesAck ||
                    Boolean(activeChannelPerms && !activeChannelPerms.SEND_MESSAGES)
                  }
                  onChange={(e) => {
                    setDraft(e.target.value);
                    onEmitTyping();
                  }}
                  placeholder={
                    isBlockedLocally
                      ? 'Ваш узел заблокирован на этом сервере'
                      : needsRulesAcceptance
                        ? 'Примите правила сервера выше, чтобы писать в чат'
                        : needsRoomRulesAck
                          ? 'Примите правила этой комнаты выше, чтобы писать'
                          : activeChannelPerms && !activeChannelPerms.SEND_MESSAGES
                            ? `Нет прав на отправку сообщений в #${activeChannel?.name ?? 'канал'}`
                            : `Написать в #${activeChannel?.name ?? 'канал'} (Markdown, :эмодзи: или /команда)...`
                  }
                  className="flex-1 bg-transparent text-sm focus:outline-none disabled:cursor-not-allowed"
                  style={{ color: 'var(--text-primary)' }}
                />

                <div className="relative">
                  <button
                    ref={composerEmojiBtnRef}
                    type="button"
                    onClick={() => {
                      if (composerEmojiPos) {
                        setComposerEmojiPos(null);
                      } else if (composerEmojiBtnRef.current) {
                        const rect =
                          composerEmojiBtnRef.current.getBoundingClientRect();
                        setComposerEmojiPos({
                          top: Math.max(12, rect.top - 410),
                          left: Math.max(
                            12,
                            Math.min(window.innerWidth - 360, rect.right - 340)
                          ),
                        });
                      }
                    }}
                    className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                    title="Вставить эмодзи или кастомный стикер"
                  >
                    <Smile className="w-4 h-4" />
                  </button>
                  {composerEmojiPos && (
                    <EmojiPickerPopover
                      fixedPosition={composerEmojiPos}
                      customEmojis={governance.customEmojis}
                      onAddCustomEmoji={onAddCustomEmoji}
                      onRemoveCustomEmoji={onRemoveCustomEmoji}
                      onSelect={(emoji) => setDraft((d) => `${d}${emoji}`)}
                      onClose={() => setComposerEmojiPos(null)}
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={
                    isBlockedLocally ||
                    needsRulesAcceptance ||
                    needsRoomRulesAck ||
                    slowmodeRemainingSec > 0 ||
                    Boolean(activeChannelPerms && !activeChannelPerms.SEND_MESSAGES)
                  }
                  className="p-2 rounded-lg text-white cursor-pointer disabled:opacity-40"
                  style={{ backgroundColor: 'var(--accent)' }}
                  title="Отправить"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </>
        )}
      </main>

      {/* 4. Right Member Sidebar (Role-Hoisted + Creator Crown + Admin Moderation Popover) */}
      {showMembersDrawer && (
        <aside
          className="hidden lg:flex w-64 shrink-0 flex-col border-l p-3 space-y-4 overflow-y-auto relative"
          style={{
            backgroundColor: 'var(--bg-sidebar)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {(() => {
            const groups: {
              key: string;
              title: string;
              color?: string;
              isCreatorGroup?: boolean;
              members: OnlinePeerPresence[];
            }[] = [];
            const assigned = new Set<string>();

            const creatorPeers = presence.filter((p) =>
              isCreatorAccount(governance, p.peerId)
            );
            if (creatorPeers.length > 0) {
              groups.push({
                key: 'creator',
                title: `Создатель — ${creatorPeers.length}`,
                color: '#fbbf24',
                isCreatorGroup: true,
                members: creatorPeers,
              });
              creatorPeers.forEach((p) => assigned.add(p.peerId));
            }

            const hoistedRoles = [...governance.roles]
              .filter((r) => r.hoist && !r.isDefaultEveryone)
              .sort((a, b) => b.position - a.position);

            for (const role of hoistedRoles) {
              const roleMembers = presence.filter(
                (p) =>
                  !assigned.has(p.peerId) &&
                  (governance.peerRoles[p.peerId] ?? []).includes(role.id)
              );
              if (roleMembers.length > 0) {
                groups.push({
                  key: role.id,
                  title: `${role.name} — ${roleMembers.length}`,
                  color: role.color,
                  members: roleMembers,
                });
                roleMembers.forEach((p) => assigned.add(p.peerId));
              }
            }

            const rest = presence.filter((p) => !assigned.has(p.peerId));
            if (rest.length > 0) {
              groups.push({
                key: 'online',
                title: `В сети — ${rest.length}`,
                members: rest,
              });
            }

            return groups.map((g) => (
              <div key={g.key} className="space-y-1">
                <div
                  className="text-[10px] font-semibold uppercase tracking-wider px-2 flex items-center gap-1"
                  style={{ color: g.color || 'var(--text-muted)' }}
                >
                  {g.isCreatorGroup && <Crown className="w-3 h-3 text-amber-400" />}
                  <span>{g.title}</span>
                </div>
                {g.members.map((p) => {
                  const isSelf = p.peerId === identity?.peerId;
                  const topRole = getHighestPeerRole(governance, p.peerId);
                  const peerIsCreator = isCreatorAccount(governance, p.peerId);
                  const route =
                    !isSelf && localRecord && p.record
                      ? resolveP2PRoute(localRecord, p.record, allOnlineRecords)
                      : null;
                  const activeSound =
                    p.activeSoundEffect &&
                    nowTick - p.activeSoundEffect.startedAtMs < 3200
                      ? p.activeSoundEffect
                      : null;

                  return (
                    <button
                      key={p.peerId}
                      type="button"
                      onClick={() => setSelectedMemberId(p.peerId)}
                      className="w-full text-left px-2 py-2 rounded-lg flex items-center gap-2.5 transition-colors cursor-pointer"
                      style={{
                        backgroundColor: activeSound
                          ? 'rgba(168, 85, 247, 0.14)'
                          : p.speaking
                            ? 'rgba(34, 197, 94, 0.10)'
                            : 'transparent',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = activeSound
                          ? 'rgba(168, 85, 247, 0.14)'
                          : p.speaking
                            ? 'rgba(34, 197, 94, 0.10)'
                            : 'transparent';
                      }}
                    >
                      <div className="relative shrink-0">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                          style={{
                            backgroundColor: p.avatarColor || '#166534',
                            boxShadow: activeSound
                              ? '0 0 0 2px #a855f7'
                              : p.speaking
                                ? '0 0 0 2px #22c55e'
                                : 'none',
                          }}
                        >
                          {(p.record?.displayName ?? 'U').slice(0, 2).toUpperCase()}
                        </div>
                        <span
                          className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2"
                          style={{
                            backgroundColor: STATUS_COLORS[p.statusKind ?? 'online'],
                            borderColor: 'var(--bg-sidebar)',
                          }}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div
                          className="text-xs font-semibold truncate flex items-center gap-1"
                          style={{
                            color: peerIsCreator
                              ? '#fbbf24'
                              : topRole && !topRole.isDefaultEveryone
                                ? topRole.color
                                : 'var(--text-primary)',
                          }}
                        >
                          <span className="truncate">
                            {p.record?.displayName ?? p.peerId.slice(0, 10)}
                            {isSelf ? ' (Вы)' : ''}
                          </span>
                          {peerIsCreator && (
                            <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                          )}
                        </div>
                        <div
                          className="text-[11px] truncate"
                          style={{
                            color: activeSound
                              ? '#e9d5ff'
                              : p.speaking
                                ? '#86efac'
                                : 'var(--text-muted)',
                          }}
                        >
                          {activeSound
                            ? `🔊 ${activeSound.emoji} ${activeSound.name}`
                            : p.sharingScreen
                              ? 'Стримит экран'
                              : p.speaking
                                ? 'Говорит в голосе'
                                : p.currentActivity
                                  ? `Играет в ${p.currentActivity.name}`
                                  : p.customStatus || (route ? route.label : 'Локальный ПК')}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ));
          })()}

          {/* Selected Member Profile + Roles + Admin/Creator Moderation Card */}
          {selectedMember && (
            <div
              className="mt-auto p-3.5 rounded-xl border space-y-3 text-xs"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: isCreatorAccount(governance, selectedMember.peerId)
                  ? '#f59e0b'
                  : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-sm flex items-center gap-1.5">
                    <span className="truncate">
                      {selectedMember.record?.displayName ?? 'Узел'}
                    </span>
                    {isCreatorAccount(governance, selectedMember.peerId) && (
                      <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                  </div>
                  <div
                    className="font-mono text-[10px] break-all"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {selectedMember.peerId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMemberId(null)}
                  className="cursor-pointer shrink-0"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Member Roles */}
              <div className="flex flex-wrap gap-1">
                {getPeerRoleList(governance, selectedMember.peerId)
                  .filter((r) => !r.isDefaultEveryone)
                  .map((r) => (
                    <span
                      key={r.id}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: r.color }}
                      />
                      <span>{r.name}</span>
                    </span>
                  ))}
              </div>

              {selectedMember.record && localRecord && (
                <div className="space-y-0.5">
                  <div style={{ color: 'var(--text-secondary)' }}>
                    NAT: <span className="font-mono">{selectedMember.record.natType}</span>
                  </div>
                  <div style={{ color: 'var(--accent)' }}>
                    {selectedMember.peerId === identity?.peerId
                      ? 'Ваш текущий ПК'
                      : resolveP2PRoute(
                          localRecord,
                          selectedMember.record,
                          allOnlineRecords
                        ).label}
                  </div>
                </div>
              )}

              {/* Quick Role Assignment & Moderation Controls (respecting Hierarchy & Creator Sovereignty) */}
              {identity &&
                canActOnPeer(
                  governance,
                  identity.peerId,
                  selectedMember.peerId
                ) && (
                  <div
                    className="pt-2 border-t space-y-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {canManageServer && (
                      <div className="space-y-1">
                        <div
                          className="text-[10px] font-semibold uppercase"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Роли участника
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {governance.roles
                            .filter(
                              (r) =>
                                !r.isDefaultEveryone &&
                                canManageTargetRole(governance, identity.peerId, r.id)
                            )
                            .map((r) => {
                              const has = (
                                governance.peerRoles[selectedMember.peerId] ?? []
                              ).includes(r.id);
                              return (
                                <button
                                  key={r.id}
                                  type="button"
                                  onClick={() => {
                                    const cur = new Set(
                                      governance.peerRoles[selectedMember.peerId] ?? []
                                    );
                                    if (has) cur.delete(r.id);
                                    else cur.add(r.id);
                                    onUpdateGovernance({
                                      ...governance,
                                      peerRoles: {
                                        ...governance.peerRoles,
                                        [selectedMember.peerId]: Array.from(cur),
                                      },
                                    });
                                  }}
                                  className="px-1.5 py-0.5 rounded border text-[10px] cursor-pointer"
                                  style={{
                                    borderColor: has ? r.color : 'var(--border-subtle)',
                                    backgroundColor: has
                                      ? 'var(--bg-main)'
                                      : 'transparent',
                                  }}
                                >
                                  {has ? '✓ ' : '+ '}
                                  {r.name}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    {/* Voice Move / Server Mute / Kick */}
                    {selectedMember.voiceChannelId && (
                      <div className="space-y-1.5">
                        {canMoveVoiceMembers && (
                          <div className="flex items-center gap-1">
                            <ArrowRightLeft className="w-3 h-3 shrink-0 opacity-70" />
                            <select
                              value={selectedMember.voiceChannelId}
                              onChange={(e) =>
                                onAdminVoiceAction(
                                  'move',
                                  selectedMember.peerId,
                                  e.target.value
                                )
                              }
                              className="flex-1 px-2 py-1 rounded border text-[11px]"
                              style={{
                                backgroundColor: 'var(--bg-input)',
                                borderColor: 'var(--border-subtle)',
                              }}
                            >
                              {channels
                                .filter((c) => c.kind === 'voice')
                                .map((vc) => (
                                  <option key={vc.id} value={vc.id}>
                                    Переместить: {vc.name}
                                  </option>
                                ))}
                            </select>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onAdminVoiceAction(
                                selectedMember.serverMuted
                                  ? 'server_unmute'
                                  : 'server_mute',
                                selectedMember.peerId
                              )
                            }
                            className="px-2 py-1 rounded border text-[10px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            <MicOff className="w-3 h-3" />
                            <span>
                              {selectedMember.serverMuted
                                ? 'Снять мут'
                                : 'Серв. мут'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onAdminVoiceAction(
                                'kick_voice',
                                selectedMember.peerId
                              )
                            }
                            className="px-2 py-1 rounded border border-rose-500/40 text-rose-400 text-[10px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <UserX className="w-3 h-3" />
                            <span>Из голоса</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Block / Unblock in Space */}
                    {(isLocalCreator || localGlobalPerms?.ADMINISTRATOR) && (
                      <button
                        type="button"
                        onClick={() => {
                          const blocked = governance.blockedPeers.includes(
                            selectedMember.peerId
                          );
                          onAdminBlockPeer(
                            blocked ? 'unblock' : 'block',
                            selectedMember.peerId
                          );
                        }}
                        className="w-full py-1.5 rounded-lg border border-rose-500/40 text-rose-400 font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-rose-500/10"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>
                          {governance.blockedPeers.includes(selectedMember.peerId)
                            ? 'Разблокировать на сервере'
                            : 'Заблокировать на сервере'}
                        </span>
                      </button>
                    )}
                  </div>
                )}

              <button
                type="button"
                onClick={() => {
                  const name = selectedMember.record?.displayName ?? '';
                  if (name) setDraft((d) => `${d}@${name} `);
                }}
                className="w-full py-1.5 rounded-lg font-medium text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Упомянуть в чате
              </button>
            </div>
          )}
        </aside>
      )}

      {/* Portable Invite Modal */}
      {showInviteModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setShowInviteModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border p-6 space-y-4 text-sm shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base">Пригласить ПК или войти по PeerId</h2>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Инвайт не привязан к статическому IP: при смене адреса у провайдера ПК найдут
              друг друга по криптографическому PeerId через DHT и PEX.
            </p>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {inviteCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>
                {inviteCopied
                  ? 'Инвайт скопирован в буфер'
                  : 'Скопировать приглашение alligator://'}
              </span>
            </button>
            <form onSubmit={handleJoinInvite} className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <input
                type="text"
                value={joinToken}
                onChange={(e) => setJoinToken(e.target.value)}
                placeholder="Вставьте чужой alligator://join/..."
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                }}
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg text-xs font-medium border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-main)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Присоединиться к пространству
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const RemoteAudioPlayer: React.FC<{ stream: MediaStream; muted: boolean }> = ({
  stream,
  muted,
}) => {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.srcObject = stream;
      ref.current.muted = muted;
    }
  }, [stream, muted]);
  return <audio ref={ref} autoPlay className="hidden" />;
};

const StreamTile: React.FC<{
  title: string;
  stream: MediaStream;
  muted: boolean;
  statsText: string;
  onOpenSettings: () => void;
}> = ({ title, stream, muted, statsText, onOpenSettings }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.muted = muted;
    }
  }, [stream, muted]);

  const handleFullscreen = () => {
    videoRef.current?.requestFullscreen?.().catch(() => {});
  };

  return (
    <div
      className="rounded-xl overflow-hidden border bg-black flex flex-col"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <div className="relative aspect-video bg-black">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-contain"
        />
        <button
          type="button"
          onClick={handleFullscreen}
          className="absolute top-3 right-3 p-1.5 rounded-lg bg-black/60 text-white hover:bg-black/80 cursor-pointer"
          title="На весь экран"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>
      <div
        className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
        style={{ backgroundColor: 'var(--bg-elevated)' }}
      >
        <div className="min-w-0">
          <div className="font-semibold truncate">{title}</div>
          <div
            className="font-mono text-[11px] tabular-nums"
            style={{ color: 'var(--text-muted)' }}
          >
            {statsText}
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="px-2.5 py-1 rounded border text-[11px] font-medium shrink-0 cursor-pointer"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          Качество
        </button>
      </div>
    </div>
  );
};
