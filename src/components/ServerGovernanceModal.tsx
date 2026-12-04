import React, { useEffect, useMemo, useState } from 'react';
import {
  Shield,
  Hash,
  Volume2,
  ScrollText,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Check,
  Slash,
  X,
  Lock,
  Bot,
  Crown,
  Ban,
  Copy,
  Terminal,
  Sparkles,
  Music,
  Play,
  Upload,
} from 'lucide-react';
import {
  ALL_PERMISSIONS,
  isCreatorAccount,
  type ChannelPermissionOverride,
  type CustomEmojiItem,
  type CustomSoundItem,
  type PermissionKey,
  type RoleDefinition,
  type SpaceBotDefinition,
  type SpaceGovernanceState,
  type TriStateOverride,
} from '../core/rbac';
import type { OnlinePeerPresence, SpaceChannel } from '../hooks/useP2PMesh';
import { soundEngine } from '../core/soundEngine';

interface ServerGovernanceModalProps {
  isOpen: boolean;
  initialTab?: 'roles' | 'channels' | 'rules' | 'bots' | 'media';
  initialChannelId?: string;
  onClose: () => void;
  spaceId: string;
  spaceName: string;
  identityPeerId?: string | null;
  governance: SpaceGovernanceState;
  onUpdateGovernance: (next: SpaceGovernanceState) => void;
  channels: SpaceChannel[];
  onSyncChannels: (next: SpaceChannel[]) => void;
  presence: OnlinePeerPresence[];
  onAdminBlockPeer?: (action: 'block' | 'unblock', targetPeerId: string) => void;
  onAddCustomEmoji?: (name: string, imageDataUrl: string) => void;
  onRemoveCustomEmoji?: (id: string) => void;
  onAddCustomSound?: (item: Omit<CustomSoundItem, 'id' | 'addedBy'>) => void;
  onRemoveCustomSound?: (id: string) => void;
}

const ROLE_COLORS = [
  '#f59e0b',
  '#38bdf8',
  '#a855f7',
  '#22c55e',
  '#ef4444',
  '#ec4899',
  '#14b8a6',
  '#94a3b8',
];

export const ServerGovernanceModal: React.FC<ServerGovernanceModalProps> = ({
  isOpen,
  initialTab = 'roles',
  initialChannelId,
  onClose,
  spaceId,
  spaceName,
  identityPeerId,
  governance,
  onUpdateGovernance,
  channels,
  onSyncChannels,
  presence,
  onAdminBlockPeer,
  onAddCustomEmoji,
  onRemoveCustomEmoji,
  onAddCustomSound,
  onRemoveCustomSound,
}) => {
  const [tab, setTab] = useState<'roles' | 'channels' | 'rules' | 'bots' | 'media'>(initialTab);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    governance.roles[0]?.id ?? 'role-owner'
  );
  const [selectedScope, setSelectedScope] = useState<{
    kind: 'channel' | 'category';
    id: string;
  }>({
    kind: 'channel',
    id: initialChannelId || channels[0]?.id || 'general',
  });
  const [overrideTargetKey, setOverrideTargetKey] = useState<string>(
    'role:role-everyone'
  );
  const [newRuleTitle, setNewRuleTitle] = useState('');
  const [newRuleDesc, setNewRuleDesc] = useState('');
  const [newRoomRuleText, setNewRoomRuleText] = useState('');
  const [newEmojiName, setNewEmojiName] = useState('');
  const [newEmojiDataUrl, setNewEmojiDataUrl] = useState('');
  const [newSoundName, setNewSoundName] = useState('');
  const [newSoundEmoji, setNewSoundEmoji] = useState('🔊');
  const [newSoundDataUrl, setNewSoundDataUrl] = useState('');
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [newBotName, setNewBotName] = useState('');
  const [newBotCmd, setNewBotCmd] = useState('/custom');
  const [newBotDesc, setNewBotDesc] = useState('');
  const [copiedBotId, setCopiedBotId] = useState<string | null>(null);

  const isLocalCreator = isCreatorAccount(governance, identityPeerId);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      if (initialChannelId) {
        setSelectedScope({ kind: 'channel', id: initialChannelId });
      }
    }
  }, [isOpen, initialTab, initialChannelId]);

  const sortedRoles = useMemo(
    () => [...governance.roles].sort((a, b) => b.position - a.position),
    [governance.roles]
  );

  const selectedRole =
    sortedRoles.find((r) => r.id === selectedRoleId) ?? sortedRoles[0];

  const categories = useMemo(() => {
    const map = new Map<string, SpaceChannel[]>();
    for (const ch of channels) {
      const cat =
        ch.category ||
        (ch.kind === 'voice' ? 'Голос и трансляции' : 'Текстовые каналы');
      const arr = map.get(cat) ?? [];
      arr.push(ch);
      map.set(cat, arr);
    }
    return Array.from(map.entries());
  }, [channels]);

  if (!isOpen) return null;

  const updateRole = (roleId: string, updater: (r: RoleDefinition) => RoleDefinition) => {
    onUpdateGovernance({
      ...governance,
      roles: governance.roles.map((r) => (r.id === roleId ? updater(r) : r)),
    });
  };

  const handleCreateRole = () => {
    const id = `role-${Date.now().toString().slice(-5)}`;
    const maxNonOwner = Math.max(
      10,
      ...governance.roles
        .filter((r) => !r.permissions.ADMINISTRATOR)
        .map((r) => r.position)
    );
    const newRole: RoleDefinition = {
      id,
      name: 'Новая роль',
      color: '#38bdf8',
      position: Math.min(95, maxNonOwner + 5),
      hoist: true,
      mentionable: true,
      permissions: {
        VIEW_CHANNEL: true,
        SEND_MESSAGES: true,
        ADD_REACTIONS: true,
        CONNECT_VOICE: true,
        SPEAK: true,
      },
    };
    onUpdateGovernance({
      ...governance,
      roles: [...governance.roles, newRole],
    });
    setSelectedRoleId(id);
  };

  const handleMoveRole = (roleId: string, dir: -1 | 1) => {
    const idx = sortedRoles.findIndex((r) => r.id === roleId);
    if (idx === -1) return;
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= sortedRoles.length) return;
    const a = sortedRoles[idx];
    const b = sortedRoles[swapIdx];
    if (a.isDefaultEveryone || b.isDefaultEveryone) return;

    onUpdateGovernance({
      ...governance,
      roles: governance.roles.map((r) => {
        if (r.id === a.id) return { ...r, position: b.position };
        if (r.id === b.id) return { ...r, position: a.position };
        return r;
      }),
    });
  };

  const handleDeleteRole = (roleId: string) => {
    const role = governance.roles.find((r) => r.id === roleId);
    if (!role || role.isDefaultEveryone || role.id === 'role-owner') return;
    const nextPeerRoles: Record<string, string[]> = {};
    for (const [pid, list] of Object.entries(governance.peerRoles)) {
      nextPeerRoles[pid] = list.filter((id) => id !== roleId);
    }
    const nextRoles = governance.roles.filter((r) => r.id !== roleId);
    onUpdateGovernance({
      ...governance,
      roles: nextRoles,
      peerRoles: nextPeerRoles,
    });
    setSelectedRoleId(nextRoles[0]?.id ?? 'role-owner');
  };

  const togglePeerRole = (peerId: string, roleId: string) => {
    const current = new Set(governance.peerRoles[peerId] ?? []);
    if (current.has(roleId)) current.delete(roleId);
    else current.add(roleId);
    onUpdateGovernance({
      ...governance,
      peerRoles: {
        ...governance.peerRoles,
        [peerId]: Array.from(current),
      },
    });
  };

  const handleMoveChannel = (channelId: string, dir: -1 | 1) => {
    const idx = channels.findIndex((c) => c.id === channelId);
    const swapIdx = idx + dir;
    if (idx === -1 || swapIdx < 0 || swapIdx >= channels.length) return;
    const next = [...channels];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    onSyncChannels(next);
  };

  const activeChannel =
    selectedScope.kind === 'channel'
      ? channels.find((c) => c.id === selectedScope.id)
      : undefined;

  const [targetType, targetId] = overrideTargetKey.split(':') as [
    'role' | 'peer',
    string,
  ];

  const currentOverrideList: ChannelPermissionOverride[] =
    selectedScope.kind === 'channel'
      ? governance.channelOverrides[selectedScope.id] ?? []
      : governance.categoryOverrides[selectedScope.id] ?? [];

  const targetOverride = currentOverrideList.find(
    (o) => o.targetType === targetType && o.targetId === targetId
  );

  const setTriState = (perm: PermissionKey, state: TriStateOverride) => {
    const others = currentOverrideList.filter(
      (o) => !(o.targetType === targetType && o.targetId === targetId)
    );
    const nextOverrides = { ...(targetOverride?.overrides ?? {}), [perm]: state };
    if (state === 'inherit') delete nextOverrides[perm];

    const updatedList =
      Object.keys(nextOverrides).length > 0
        ? [...others, { targetType, targetId, overrides: nextOverrides }]
        : others;

    if (selectedScope.kind === 'channel') {
      onUpdateGovernance({
        ...governance,
        channelOverrides: {
          ...governance.channelOverrides,
          [selectedScope.id]: updatedList,
        },
      });
    } else {
      onUpdateGovernance({
        ...governance,
        categoryOverrides: {
          ...governance.categoryOverrides,
          [selectedScope.id]: updatedList,
        },
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Управление сервером, ролями и правами"
    >
      <div
        className="w-full max-w-5xl h-[86vh] max-h-[760px] rounded-xl border overflow-hidden flex flex-col md:flex-row shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-main)',
          color: 'var(--text-primary)',
          borderColor: 'var(--border-subtle)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Navigation */}
        <aside
          className="w-full md:w-56 p-4 border-b md:border-b-0 md:border-r shrink-0 flex md:flex-col gap-1 overflow-x-auto"
          style={{
            backgroundColor: 'var(--bg-sidebar)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="hidden md:block px-2.5 pb-2 text-[11px] font-semibold truncate"
            style={{ color: 'var(--text-muted)' }}
          >
            {spaceName}
          </div>

          {[
            {
              id: 'roles' as const,
              label: 'Роли и иерархия',
              icon: <Shield className="w-4 h-4" />,
            },
            {
              id: 'channels' as const,
              label: 'Каналы и права',
              icon: <Lock className="w-4 h-4" />,
            },
            {
              id: 'rules' as const,
              label: 'Правила и вход',
              icon: <ScrollText className="w-4 h-4" />,
            },
            {
              id: 'bots' as const,
              label: 'Боты и Webhooks',
              icon: <Bot className="w-4 h-4" />,
            },
            {
              id: 'media' as const,
              label: 'Эмодзи и звуки',
              icon: <Sparkles className="w-4 h-4" />,
            },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--bg-hover)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Body */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div
            className="px-6 py-4 border-b flex items-center justify-between shrink-0"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <h2 className="text-base font-semibold">
                {tab === 'roles' && 'Иерархия ролей, Создатель и права'}
                {tab === 'channels' && 'Настройки и правила каждой комнаты, лимиты и Overrides'}
                {tab === 'rules' && 'Правила сервера и онбординг новых пиров'}
                {tab === 'bots' && 'Локальные P2P-боты, slash-команды и Webhooks'}
                {tab === 'media' && 'Кастомные эмодзи сервера и звуки саундпада'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Все изменения мгновенно синхронизируются между узлами пространства
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть управление сервером"
              className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {/* TAB 1: ROLES & HIERARCHY + CREATOR SOVEREIGNTY */}
            {tab === 'roles' && (
              <div className="space-y-5">
                {/* Sovereign Developer / Creator Account Banner */}
                <div
                  className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: isLocalCreator
                      ? '#f59e0b'
                      : 'var(--border-subtle)',
                  }}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 font-semibold text-sm text-amber-400">
                      <Crown className="w-4 h-4 shrink-0" />
                      <span>
                        Роль Создателя (суверенный крипто-аккаунт разработчика)
                      </span>
                    </div>
                    <p style={{ color: 'var(--text-secondary)' }}>
                      Игнорирует любые запреты (Deny) в каналах/категориях и слоумод,
                      может блокировать и управлять любым участником, и имеет полный
                      иммунитет от мута, кика и блокировки.
                    </p>
                    <div
                      className="font-mono text-[11px] truncate"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Привязанный Creator PeerId:{' '}
                      {governance.creatorPeerId ?? 'Ещё не назначен'}
                      {isLocalCreator ? ' · (Это ваш текущий аккаунт)' : ''}
                    </div>
                  </div>
                  {!governance.creatorPeerId && identityPeerId && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateGovernance({
                          ...governance,
                          creatorPeerId: identityPeerId,
                        })
                      }
                      className="px-3 py-2 rounded-lg font-semibold text-black bg-amber-400 shrink-0 cursor-pointer"
                    >
                      Привязать к моему аккаунту
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div
                  className="lg:col-span-4 rounded-xl border p-3 space-y-2"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-semibold">
                      Иерархия ({sortedRoles.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleCreateRole}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <Plus className="w-3 h-3" />
                      <span>Создать</span>
                    </button>
                  </div>

                  <div className="space-y-1">
                    {sortedRoles.map((role, idx) => {
                      const active = selectedRole?.id === role.id;
                      const membersWithRole = Object.values(
                        governance.peerRoles
                      ).filter((arr) => arr.includes(role.id)).length;
                      return (
                        <div
                          key={role.id}
                          className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg text-xs cursor-pointer"
                          style={{
                            backgroundColor: active
                              ? 'var(--bg-hover)'
                              : 'transparent',
                          }}
                          onClick={() => setSelectedRoleId(role.id)}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: role.color }}
                            />
                            <span className="truncate font-medium">
                              {role.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {!role.isDefaultEveryone && (
                              <span
                                className="text-[10px] font-mono tabular-nums px-1"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {membersWithRole}
                              </span>
                            )}
                            {!role.isDefaultEveryone && idx > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveRole(role.id, -1);
                                }}
                                className="p-0.5 rounded hover:bg-white/10"
                                title="Повысить в иерархии"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                            )}
                            {!role.isDefaultEveryone &&
                              idx < sortedRoles.length - 2 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMoveRole(role.id, 1);
                                  }}
                                  className="p-0.5 rounded hover:bg-white/10"
                                  title="Понизить в иерархии"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {selectedRole && (
                  <div className="lg:col-span-8 space-y-5 text-xs">
                    <div
                      className="rounded-xl border p-4 space-y-4"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex-1 min-w-[180px] space-y-1">
                          <span style={{ color: 'var(--text-muted)' }}>
                            Название роли (позиция {selectedRole.position})
                          </span>
                          <input
                            type="text"
                            value={selectedRole.name}
                            disabled={selectedRole.isDefaultEveryone}
                            onChange={(e) =>
                              updateRole(selectedRole.id, (r) => ({
                                ...r,
                                name: e.target.value,
                              }))
                            }
                            className="w-full px-3 py-1.5 rounded-lg border font-medium"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-subtle)',
                            }}
                          />
                        </div>

                        {!selectedRole.isDefaultEveryone &&
                          selectedRole.id !== 'role-owner' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRole(selectedRole.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Удалить роль</span>
                            </button>
                          )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5">
                          {ROLE_COLORS.map((col) => (
                            <button
                              key={col}
                              type="button"
                              onClick={() =>
                                updateRole(selectedRole.id, (r) => ({
                                  ...r,
                                  color: col,
                                }))
                              }
                              className="w-6 h-6 rounded-full border-2 cursor-pointer"
                              style={{
                                backgroundColor: col,
                                borderColor:
                                  selectedRole.color === col
                                    ? '#ffffff'
                                    : 'transparent',
                              }}
                            />
                          ))}
                        </div>

                        {!selectedRole.isDefaultEveryone && (
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedRole.hoist}
                              onChange={(e) =>
                                updateRole(selectedRole.id, (r) => ({
                                  ...r,
                                  hoist: e.target.checked,
                                }))
                              }
                              style={{ accentColor: 'var(--accent)' }}
                            />
                            <span>Выделять группу в списке участников</span>
                          </label>
                        )}
                      </div>
                    </div>

                    {/* Granular Permissions */}
                    <div
                      className="rounded-xl border p-4 space-y-3"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="font-semibold text-sm">
                        Права роли
                      </div>
                      <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                        {ALL_PERMISSIONS.map((perm) => (
                          <label
                            key={perm.key}
                            className="py-2.5 flex items-center justify-between gap-4 cursor-pointer"
                          >
                            <div>
                              <div className="font-medium">{perm.label}</div>
                              <div style={{ color: 'var(--text-muted)' }}>
                                {perm.description}
                              </div>
                            </div>
                            <input
                              type="checkbox"
                              checked={Boolean(
                                selectedRole.permissions[perm.key]
                              )}
                              onChange={(e) =>
                                updateRole(selectedRole.id, (r) => ({
                                  ...r,
                                  permissions: {
                                    ...r.permissions,
                                    [perm.key]: e.target.checked,
                                  },
                                }))
                              }
                              className="w-4 h-4 shrink-0"
                              style={{ accentColor: 'var(--accent)' }}
                            />
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Assign Role to Online Peers */}
                    {!selectedRole.isDefaultEveryone && (
                      <div
                        className="rounded-xl border p-4 space-y-2.5"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="font-semibold">
                          Участники с этой ролью (онлайн-пиры)
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {presence.map((p) => {
                            const hasRole = (
                              governance.peerRoles[p.peerId] ?? []
                            ).includes(selectedRole.id);
                            return (
                              <label
                                key={p.peerId}
                                className="flex items-center justify-between px-3 py-2 rounded-lg border cursor-pointer"
                                style={{
                                  backgroundColor: 'var(--bg-input)',
                                  borderColor: 'var(--border-subtle)',
                                }}
                              >
                                <span className="truncate font-medium">
                                  {p.record?.displayName ?? p.peerId.slice(0, 12)}
                                </span>
                                <input
                                  type="checkbox"
                                  checked={hasRole}
                                  onChange={() =>
                                    togglePeerRole(p.peerId, selectedRole.id)
                                  }
                                  style={{ accentColor: 'var(--accent)' }}
                                />
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Blocked Peers List */}
              {governance.blockedPeers.length > 0 && (
                <div
                  className="rounded-xl border p-4 space-y-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-semibold flex items-center gap-2 text-rose-400">
                    <Ban className="w-4 h-4" />
                    <span>
                      Заблокированные узлы ({governance.blockedPeers.length})
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {governance.blockedPeers.map((pid) => (
                      <div
                        key={pid}
                        className="flex items-center justify-between px-3 py-2 rounded-lg border"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <span className="font-mono text-[11px] truncate">{pid}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (onAdminBlockPeer) {
                              onAdminBlockPeer('unblock', pid);
                            } else {
                              onUpdateGovernance({
                                ...governance,
                                blockedPeers: governance.blockedPeers.filter(
                                  (x) => x !== pid
                                ),
                              });
                            }
                          }}
                          className="px-2.5 py-1 rounded border font-medium cursor-pointer"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          Разблокировать
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              </div>
            )}

            {/* TAB 2: CHANNEL HIERARCHY & 3-STATE PERMISSION OVERRIDES */}
            {tab === 'channels' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start text-xs">
                <div
                  className="lg:col-span-4 rounded-xl border p-3 space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-semibold px-1">
                    Дерево категорий и каналов
                  </div>
                  <div className="space-y-3">
                    {categories.map(([catName, chList]) => (
                      <div key={catName} className="space-y-1">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedScope({ kind: 'category', id: catName })
                          }
                          className="w-full text-left px-2 py-1 rounded font-semibold uppercase tracking-wider text-[10px] cursor-pointer flex items-center justify-between"
                          style={{
                            backgroundColor:
                              selectedScope.kind === 'category' &&
                              selectedScope.id === catName
                                ? 'var(--bg-hover)'
                                : 'transparent',
                            color: 'var(--text-muted)',
                          }}
                        >
                          <span>▾ {catName}</span>
                          <span>Права категории</span>
                        </button>
                        {chList.map((ch) => {
                          const selected =
                            selectedScope.kind === 'channel' &&
                            selectedScope.id === ch.id;
                          return (
                            <div
                              key={ch.id}
                              onClick={() =>
                                setSelectedScope({ kind: 'channel', id: ch.id })
                              }
                              className="flex items-center justify-between gap-1 pl-4 pr-2 py-1.5 rounded-lg cursor-pointer"
                              style={{
                                backgroundColor: selected
                                  ? 'var(--bg-hover)'
                                  : 'transparent',
                              }}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                {ch.kind === 'text' ? (
                                  <Hash className="w-3.5 h-3.5 shrink-0 opacity-70" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                                )}
                                <span className="truncate font-medium">
                                  {ch.name}
                                </span>
                              </div>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMoveChannel(ch.id, -1);
                                  }}
                                  className="p-0.5 rounded hover:bg-white/10"
                                  title="Выше"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMoveChannel(ch.id, 1);
                                  }}
                                  className="p-0.5 rounded hover:bg-white/10"
                                  title="Ниже"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right Pane: Channel Settings + 3-State Overrides */}
                <div className="lg:col-span-8 space-y-4">
                  {selectedScope.kind === 'channel' && activeChannel && (
                    <div
                      className="rounded-xl border p-4 space-y-3"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm">
                          Параметры канала #{activeChannel.name}
                        </span>
                        {channels.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const remaining = channels.filter(
                                (c) => c.id !== activeChannel.id
                              );
                              onSyncChannels(remaining);
                              setSelectedScope({
                                kind: 'channel',
                                id: remaining[0].id,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-500/40 text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Удалить</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <label className="space-y-1">
                          <span style={{ color: 'var(--text-muted)' }}>
                            Название
                          </span>
                          <input
                            type="text"
                            value={activeChannel.name}
                            onChange={(e) =>
                              onSyncChannels(
                                channels.map((c) =>
                                  c.id === activeChannel.id
                                    ? { ...c, name: e.target.value }
                                    : c
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-subtle)',
                            }}
                          />
                        </label>

                        <label className="space-y-1">
                          <span style={{ color: 'var(--text-muted)' }}>
                            Категория
                          </span>
                          <input
                            type="text"
                            value={activeChannel.category ?? ''}
                            onChange={(e) =>
                              onSyncChannels(
                                channels.map((c) =>
                                  c.id === activeChannel.id
                                    ? { ...c, category: e.target.value }
                                    : c
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-subtle)',
                            }}
                          />
                        </label>

                        <label className="space-y-1">
                          <span style={{ color: 'var(--text-muted)' }}>
                            Медленный режим (Slowmode)
                          </span>
                          <select
                            value={activeChannel.slowmodeSec ?? 0}
                            onChange={(e) =>
                              onSyncChannels(
                                channels.map((c) =>
                                  c.id === activeChannel.id
                                    ? {
                                        ...c,
                                        slowmodeSec: Number(e.target.value),
                                      }
                                    : c
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-subtle)',
                            }}
                          >
                            <option value={0}>Выключен</option>
                            <option value={5}>5 секунд</option>
                            <option value={10}>10 секунд</option>
                            <option value={30}>30 секунд</option>
                            <option value={60}>1 минута</option>
                            <option value={300}>5 минут</option>
                          </select>
                        </label>
                      </div>

                      <label className="block space-y-1">
                        <span style={{ color: 'var(--text-muted)' }}>
                          Тема / описание комнаты
                        </span>
                        <input
                          type="text"
                          value={activeChannel.topic ?? ''}
                          onChange={(e) =>
                            onSyncChannels(
                              channels.map((c) =>
                                c.id === activeChannel.id
                                  ? { ...c, topic: e.target.value }
                                  : c
                              )
                            )
                          }
                          placeholder="Краткое описание или цель этой комнаты..."
                          className="w-full px-2.5 py-1.5 rounded-lg border"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        />
                      </label>

                      {activeChannel.kind === 'voice' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <label className="space-y-1">
                            <span style={{ color: 'var(--text-muted)' }}>
                              Лимит участников (0 = без лимита)
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={99}
                              value={activeChannel.userLimit ?? 0}
                              onChange={(e) =>
                                onSyncChannels(
                                  channels.map((c) =>
                                    c.id === activeChannel.id
                                      ? {
                                          ...c,
                                          userLimit: Math.max(
                                            0,
                                            Math.min(99, Number(e.target.value) || 0)
                                          ),
                                        }
                                      : c
                                  )
                                )
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border font-mono"
                              style={{
                                backgroundColor: 'var(--bg-input)',
                                borderColor: 'var(--border-subtle)',
                              }}
                            />
                          </label>

                          <label className="space-y-1">
                            <span style={{ color: 'var(--text-muted)' }}>
                              Битрейт аудио в комнате
                            </span>
                            <select
                              value={activeChannel.bitrateKbps ?? 128}
                              onChange={(e) =>
                                onSyncChannels(
                                  channels.map((c) =>
                                    c.id === activeChannel.id
                                      ? {
                                          ...c,
                                          bitrateKbps: Number(e.target.value),
                                        }
                                      : c
                                  )
                                )
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border font-mono"
                              style={{
                                backgroundColor: 'var(--bg-input)',
                                borderColor: 'var(--border-subtle)',
                              }}
                            >
                              <option value={64}>64 кбит/с (Эконом)</option>
                              <option value={96}>96 кбит/с (Стандарт)</option>
                              <option value={128}>128 кбит/с (Высокий)</option>
                              <option value={256}>256 кбит/с (Hi-Fi)</option>
                              <option value={384}>384 кбит/с (Студия)</option>
                              <option value={510}>510 кбит/с (Максимум Opus)</option>
                            </select>
                          </label>
                        </div>
                      )}

                      {/* Individual Per-Room Rules & Policy */}
                      <div
                        className="pt-3 border-t space-y-2.5"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-semibold">
                            Индивидуальные правила комнаты #{activeChannel.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(activeChannel.requireRoomRulesAck)}
                                onChange={(e) =>
                                  onSyncChannels(
                                    channels.map((c) =>
                                      c.id === activeChannel.id
                                        ? {
                                            ...c,
                                            requireRoomRulesAck: e.target.checked,
                                          }
                                        : c
                                    )
                                  )
                                }
                                style={{ accentColor: 'var(--accent)' }}
                              />
                              <span>Требовать согласие перед отправкой</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(activeChannel.nsfw)}
                                onChange={(e) =>
                                  onSyncChannels(
                                    channels.map((c) =>
                                      c.id === activeChannel.id
                                        ? { ...c, nsfw: e.target.checked }
                                        : c
                                    )
                                  )
                                }
                                style={{ accentColor: 'var(--accent)' }}
                              />
                              <span>Ограниченный / 18+ режим</span>
                            </label>
                          </div>
                        </div>

                        {(activeChannel.roomRules ?? []).length > 0 && (
                          <div className="space-y-1.5">
                            {(activeChannel.roomRules ?? []).map((ruleText, rIdx) => (
                              <div
                                key={`${activeChannel.id}-rr-${rIdx}`}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border"
                                style={{
                                  backgroundColor: 'var(--bg-input)',
                                  borderColor: 'var(--border-subtle)',
                                }}
                              >
                                <span className="truncate">
                                  {rIdx + 1}. {ruleText}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSyncChannels(
                                      channels.map((c) =>
                                        c.id === activeChannel.id
                                          ? {
                                              ...c,
                                              roomRules: (c.roomRules ?? []).filter(
                                                (_, idx) => idx !== rIdx
                                              ),
                                            }
                                          : c
                                      )
                                    )
                                  }
                                  className="text-rose-400 p-0.5 rounded hover:bg-rose-500/10 cursor-pointer shrink-0"
                                  title="Удалить правило комнаты"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newRoomRuleText}
                            onChange={(e) => setNewRoomRuleText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                if (!newRoomRuleText.trim()) return;
                                onSyncChannels(
                                  channels.map((c) =>
                                    c.id === activeChannel.id
                                      ? {
                                          ...c,
                                          roomRules: [
                                            ...(c.roomRules ?? []),
                                            newRoomRuleText.trim(),
                                          ],
                                        }
                                      : c
                                  )
                                );
                                setNewRoomRuleText('');
                              }
                            }}
                            placeholder="Добавить правило только для этой комнаты..."
                            className="flex-1 px-2.5 py-1.5 rounded-lg border"
                            style={{
                              backgroundColor: 'var(--bg-input)',
                              borderColor: 'var(--border-subtle)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newRoomRuleText.trim()) return;
                              onSyncChannels(
                                channels.map((c) =>
                                  c.id === activeChannel.id
                                    ? {
                                        ...c,
                                        roomRules: [
                                          ...(c.roomRules ?? []),
                                          newRoomRuleText.trim(),
                                        ],
                                      }
                                    : c
                                )
                              );
                              setNewRoomRuleText('');
                            }}
                            className="px-3 py-1.5 rounded-lg font-semibold text-white cursor-pointer"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            Добавить
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 3-State Permission Overrides Matrix */}
                  <div
                    className="rounded-xl border p-4 space-y-3"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm">
                          Переопределения прав (
                          {selectedScope.kind === 'category'
                            ? `Категория: ${selectedScope.id}`
                            : `Канал: #${activeChannel?.name ?? selectedScope.id}`}
                          )
                        </div>
                        <div style={{ color: 'var(--text-muted)' }}>
                          Трёхпозиционная логика: Запретить (✕) · Наследовать (/) · Разрешить (✓)
                        </div>
                      </div>

                      <select
                        value={overrideTargetKey}
                        onChange={(e) => setOverrideTargetKey(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border font-medium"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <optgroup label="Роли">
                          {sortedRoles.map((r) => (
                            <option key={r.id} value={`role:${r.id}`}>
                              Роль: {r.name}
                            </option>
                          ))}
                        </optgroup>
                        {presence.length > 0 && (
                          <optgroup label="Конкретные участники">
                            {presence.map((p) => (
                              <option
                                key={p.peerId}
                                value={`peer:${p.peerId}`}
                              >
                                Участник: {p.record?.displayName ?? p.peerId.slice(0, 10)}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>

                    <div
                      className="divide-y"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      {ALL_PERMISSIONS.filter((p) => p.key !== 'ADMINISTRATOR').map(
                        (perm) => {
                          const state: TriStateOverride =
                            targetOverride?.overrides[perm.key] ?? 'inherit';
                          return (
                            <div
                              key={perm.key}
                              className="py-2 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="font-medium truncate">
                                  {perm.label}
                                </div>
                                <div
                                  className="text-[11px] truncate"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  {perm.description}
                                </div>
                              </div>

                              <div
                                className="inline-flex rounded-lg border overflow-hidden shrink-0"
                                style={{ borderColor: 'var(--border-subtle)' }}
                              >
                                <button
                                  type="button"
                                  onClick={() => setTriState(perm.key, 'deny')}
                                  className="px-2.5 py-1.5 cursor-pointer"
                                  style={{
                                    backgroundColor:
                                      state === 'deny'
                                        ? '#dc2626'
                                        : 'var(--bg-input)',
                                    color:
                                      state === 'deny'
                                        ? '#ffffff'
                                        : 'var(--text-muted)',
                                  }}
                                  title="Запретить"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTriState(perm.key, 'inherit')}
                                  className="px-2.5 py-1.5 border-x cursor-pointer"
                                  style={{
                                    borderColor: 'var(--border-subtle)',
                                    backgroundColor:
                                      state === 'inherit'
                                        ? 'var(--bg-hover)'
                                        : 'var(--bg-input)',
                                    color:
                                      state === 'inherit'
                                        ? 'var(--text-primary)'
                                        : 'var(--text-muted)',
                                  }}
                                  title="Наследовать от роли/категории"
                                >
                                  <Slash className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTriState(perm.key, 'allow')}
                                  className="px-2.5 py-1.5 cursor-pointer"
                                  style={{
                                    backgroundColor:
                                      state === 'allow'
                                        ? '#16a34a'
                                        : 'var(--bg-input)',
                                    color:
                                      state === 'allow'
                                        ? '#ffffff'
                                        : 'var(--text-muted)',
                                  }}
                                  title="Разрешить"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: SERVER RULES & ONBOARDING GATE */}
            {tab === 'rules' && (
              <div className="space-y-5 text-xs">
                <div
                  className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <div className="text-sm font-semibold">
                      Экран принятия правил для новых участников
                    </div>
                    <div style={{ color: 'var(--text-muted)' }}>
                      Если включено, участники должны нажать «Принимаю правила» перед отправкой первых сообщений ({governance.rulesAcceptedPeers.length} приняли).
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={governance.rulesRequired}
                      onChange={(e) =>
                        onUpdateGovernance({
                          ...governance,
                          rulesRequired: e.target.checked,
                        })
                      }
                      className="w-4 h-4"
                      style={{ accentColor: 'var(--accent)' }}
                    />
                    <span className="font-semibold">Обязательный онбординг</span>
                  </label>
                </div>

                <div className="space-y-2.5">
                  {governance.rules.map((rule, idx) => (
                    <div
                      key={rule.id}
                      className="p-4 rounded-xl border flex items-start justify-between gap-3"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="space-y-1">
                        <div className="font-semibold text-sm">
                          {idx + 1}. {rule.title}
                        </div>
                        <div style={{ color: 'var(--text-secondary)' }}>
                          {rule.description}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateGovernance({
                            ...governance,
                            rules: governance.rules.filter(
                              (r) => r.id !== rule.id
                            ),
                          })
                        }
                        className="p-1.5 rounded text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        title="Удалить правило"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newRuleTitle.trim()) return;
                    onUpdateGovernance({
                      ...governance,
                      rules: [
                        ...governance.rules,
                        {
                          id: `rule-${Date.now().toString().slice(-4)}`,
                          title: newRuleTitle.trim(),
                          description:
                            newRuleDesc.trim() ||
                            'Соблюдается всеми участниками пространства.',
                        },
                      ],
                    });
                    setNewRuleTitle('');
                    setNewRuleDesc('');
                  }}
                  className="p-4 rounded-xl border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-semibold">Добавить новое правило</div>
                  <input
                    type="text"
                    value={newRuleTitle}
                    onChange={(e) => setNewRuleTitle(e.target.value)}
                    placeholder="Заголовок правила..."
                    className="w-full px-3 py-2 rounded-lg border"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  />
                  <input
                    type="text"
                    value={newRuleDesc}
                    onChange={(e) => setNewRuleDesc(e.target.value)}
                    placeholder="Пояснение для участников..."
                    className="w-full px-3 py-2 rounded-lg border"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Добавить правило
                  </button>
                </form>
              </div>
            )}

            {/* TAB 4: BOTS & WEBHOOKS */}
            {tab === 'bots' && (
              <div className="space-y-5 text-xs">
                <div className="space-y-3">
                  {governance.bots.map((bot) => {
                    const curlCmd = `curl -X POST http://localhost:3000/api/spaces/${spaceId}/webhooks/${bot.id} -H "Content-Type: application/json" -H "x-bot-token: ${bot.webhookToken}" -d '{"channelId":"general","content":"Привет от внешнего скрипта!"}'`;
                    return (
                      <div
                        key={bot.id}
                        className="p-4 rounded-xl border space-y-3"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold shrink-0"
                              style={{ backgroundColor: bot.avatarColor }}
                            >
                              <Bot className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-sm">
                                  {bot.name}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-bold">
                                  BOT
                                </span>
                              </div>
                              <div style={{ color: 'var(--text-muted)' }}>
                                {bot.description}
                              </div>
                            </div>
                          </div>

                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={bot.enabled}
                              onChange={(e) =>
                                onUpdateGovernance({
                                  ...governance,
                                  bots: governance.bots.map((b) =>
                                    b.id === bot.id
                                      ? { ...b, enabled: e.target.checked }
                                      : b
                                  ),
                                })
                              }
                              className="w-4 h-4"
                              style={{ accentColor: 'var(--accent)' }}
                            />
                            <span className="font-medium">
                              {bot.enabled ? 'Активен' : 'Отключён'}
                            </span>
                          </label>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {bot.commands.map((c) => (
                            <span
                              key={c.command}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border font-mono text-[11px]"
                              style={{
                                backgroundColor: 'var(--bg-input)',
                                borderColor: 'var(--border-subtle)',
                              }}
                              title={c.description}
                            >
                              <Terminal className="w-3 h-3 opacity-70" />
                              <span>{c.usage}</span>
                            </span>
                          ))}
                        </div>

                        <div
                          className="p-2.5 rounded-lg border flex items-center justify-between gap-2"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <code className="font-mono text-[10px] truncate opacity-85">
                            POST /api/spaces/{spaceId}/webhooks/{bot.id} · token:{' '}
                            {bot.webhookToken}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(curlCmd).catch(() => {});
                              setCopiedBotId(bot.id);
                              setTimeout(() => setCopiedBotId(null), 1800);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border shrink-0 cursor-pointer"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            {copiedBotId === bot.id ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>
                              {copiedBotId === bot.id ? 'Скопировано' : 'curl Webhook'}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newBotName.trim()) return;
                    const id = `bot-custom-${Date.now().toString().slice(-5)}`;
                    const cleanCmd = newBotCmd.trim().startsWith('/')
                      ? newBotCmd.trim().toLowerCase()
                      : `/${newBotCmd.trim().toLowerCase() || 'ping'}`;
                    const newBot: SpaceBotDefinition = {
                      id,
                      name: newBotName.trim(),
                      description:
                        newBotDesc.trim() ||
                        'Пользовательский P2P-бот и локальный Webhook.',
                      botPeerId: `bot:${id}`,
                      avatarColor: '#0284c7',
                      enabled: true,
                      webhookToken: `whk_${Math.random().toString(36).slice(2, 12)}`,
                      scopes: ['read_messages', 'send_messages', 'webhook_push'],
                      commands: [
                        {
                          command: cleanCmd,
                          description: 'Пользовательская slash-команда',
                          usage: cleanCmd,
                        },
                      ],
                    };
                    onUpdateGovernance({
                      ...governance,
                      bots: [...governance.bots, newBot],
                    });
                    setNewBotName('');
                    setNewBotDesc('');
                  }}
                  className="p-4 rounded-xl border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-semibold text-sm">
                    Создать нового локального бота / Webhook
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={newBotName}
                      onChange={(e) => setNewBotName(e.target.value)}
                      placeholder="Название бота (например, Build Notifier)"
                      className="px-3 py-2 rounded-lg border"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                    <input
                      type="text"
                      value={newBotCmd}
                      onChange={(e) => setNewBotCmd(e.target.value)}
                      placeholder="Slash-команда (/deploy)"
                      className="px-3 py-2 rounded-lg border font-mono"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                  </div>
                  <input
                    type="text"
                    value={newBotDesc}
                    onChange={(e) => setNewBotDesc(e.target.value)}
                    placeholder="Назначение бота..."
                    className="w-full px-3 py-2 rounded-lg border"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Добавить бота в пространство
                  </button>
                </form>
              </div>
            )}

            {/* TAB 5: CUSTOM SERVER EMOJIS & CUSTOM SOUNDBOARD */}
            {tab === 'media' && (
              <div className="space-y-5 text-xs">
                {mediaNotice && (
                  <div
                    className="p-2.5 rounded-lg border flex items-center justify-between"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--accent)',
                    }}
                  >
                    <span>{mediaNotice}</span>
                    <button
                      type="button"
                      onClick={() => setMediaNotice(null)}
                      className="cursor-pointer font-semibold"
                    >
                      OK
                    </button>
                  </div>
                )}

                {/* Custom Emojis Section */}
                <div
                  className="p-4 rounded-xl border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-semibold text-sm flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>
                      Кастомные эмодзи сервера ({(governance.customEmojis ?? []).length})
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(governance.customEmojis ?? []).map((ce) => (
                      <div
                        key={ce.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg border"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={ce.imageDataUrl}
                            alt={ce.name}
                            className="w-7 h-7 object-contain shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-mono truncate">:{ce.name}:</div>
                            <div
                              className="text-[10px] truncate"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {ce.addedBy}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (onRemoveCustomEmoji) {
                              onRemoveCustomEmoji(ce.id);
                            } else {
                              onUpdateGovernance({
                                ...governance,
                                customEmojis: (governance.customEmojis ?? []).filter(
                                  (x) => x.id !== ce.id
                                ),
                              });
                            }
                          }}
                          className="p-1 text-rose-400 hover:bg-rose-500/10 rounded cursor-pointer shrink-0"
                          title="Удалить эмодзи"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <label
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {newEmojiDataUrl ? 'Картинка выбрана' : 'Выбрать PNG/GIF/SVG'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          if (file.size > 1_500_000) {
                            setMediaNotice('Размер изображения не должен превышать 1.5 МБ.');
                            return;
                          }
                          const applyName = () => {
                            if (!newEmojiName.trim()) {
                              setNewEmojiName(
                                file.name
                                  .replace(/\.[^.]+$/, '')
                                  .replace(/[^a-z0-9а-яё_-]/gi, '_')
                                  .slice(0, 20)
                              );
                            }
                          };
                          if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
                            const reader = new FileReader();
                            reader.onload = () => {
                              setNewEmojiDataUrl(String(reader.result ?? ''));
                              applyName();
                            };
                            reader.readAsDataURL(file);
                            return;
                          }
                          const img = new Image();
                          const url = URL.createObjectURL(file);
                          img.onload = () => {
                            const maxDim = 96;
                            const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
                            const canvas = document.createElement('canvas');
                            canvas.width = Math.max(16, Math.round(img.width * scale));
                            canvas.height = Math.max(16, Math.round(img.height * scale));
                            const ctx = canvas.getContext('2d');
                            if (ctx) {
                              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                              setNewEmojiDataUrl(canvas.toDataURL('image/png'));
                              applyName();
                            }
                            URL.revokeObjectURL(url);
                          };
                          img.onerror = () => {
                            URL.revokeObjectURL(url);
                            setMediaNotice('Не удалось обработать изображение.');
                          };
                          img.src = url;
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      value={newEmojiName}
                      onChange={(e) => setNewEmojiName(e.target.value)}
                      placeholder="Шорткод (например, allig_win)"
                      className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border font-mono"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                    <button
                      type="button"
                      disabled={!newEmojiName.trim() || !newEmojiDataUrl}
                      onClick={() => {
                        const cleanName = newEmojiName
                          .trim()
                          .replace(/^:+|:+$/g, '')
                          .toLowerCase()
                          .replace(/[^a-z0-9а-яё_-]/gi, '_')
                          .slice(0, 28);
                        if (!cleanName || !newEmojiDataUrl) return;
                        if (onAddCustomEmoji) {
                          onAddCustomEmoji(cleanName, newEmojiDataUrl);
                        } else {
                          const item: CustomEmojiItem = {
                            id: `ce-${Date.now().toString(36)}`,
                            name: cleanName,
                            imageDataUrl: newEmojiDataUrl,
                            addedBy: 'Администратор',
                          };
                          onUpdateGovernance({
                            ...governance,
                            customEmojis: [...(governance.customEmojis ?? []), item],
                          });
                        }
                        setNewEmojiName('');
                        setNewEmojiDataUrl('');
                        setMediaNotice(`Эмодзи :${cleanName}: добавлен на сервер!`);
                      }}
                      className="px-3 py-1.5 rounded-lg font-semibold text-white disabled:opacity-40 cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      Добавить эмодзи
                    </button>
                  </div>
                </div>

                {/* Custom Soundboard Section */}
                <div
                  className="p-4 rounded-xl border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="font-semibold text-sm flex items-center gap-2">
                    <Music className="w-4 h-4 text-fuchsia-400" />
                    <span>
                      Саундпад сервера — кастомные звуки ({(governance.customSounds ?? []).length})
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(governance.customSounds ?? []).map((snd) => (
                      <div
                        key={snd.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg border"
                        style={{
                          backgroundColor: 'var(--bg-input)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-lg shrink-0">{snd.emoji}</span>
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{snd.name}</div>
                            <div
                              className="text-[10px] truncate"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {snd.kind === 'audio' ? 'Аудиофайл' : 'Синтезатор'} · {snd.addedBy}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => soundEngine.playSoundboardClip(snd)}
                            className="p-1.5 rounded border hover:bg-white/10 cursor-pointer"
                            style={{ borderColor: 'var(--border-subtle)' }}
                            title="Прослушать"
                          >
                            <Play className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (onRemoveCustomSound) {
                                onRemoveCustomSound(snd.id);
                              } else {
                                onUpdateGovernance({
                                  ...governance,
                                  customSounds: (governance.customSounds ?? []).filter(
                                    (x) => x.id !== snd.id
                                  ),
                                });
                              }
                            }}
                            className="p-1 text-rose-400 hover:bg-rose-500/10 rounded cursor-pointer"
                            title="Удалить звук"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <label
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {newSoundDataUrl ? 'Аудио выбрано' : 'Загрузить MP3 / WAV / OGG'}
                      </span>
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          if (file.size > 600_000) {
                            setMediaNotice('Аудиоклип саундпада должен быть до 600 КБ.');
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => {
                            setNewSoundDataUrl(String(reader.result ?? ''));
                            if (!newSoundName.trim()) {
                              setNewSoundName(file.name.replace(/\.[^.]+$/, '').slice(0, 22));
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      value={newSoundEmoji}
                      onChange={(e) => setNewSoundEmoji(e.target.value)}
                      className="w-12 px-2 py-1.5 rounded-lg border text-center"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                      title="Иконка звука"
                    />
                    <input
                      type="text"
                      value={newSoundName}
                      onChange={(e) => setNewSoundName(e.target.value)}
                      placeholder="Название звука..."
                      className="flex-1 min-w-[150px] px-3 py-1.5 rounded-lg border"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                    <button
                      type="button"
                      disabled={!newSoundName.trim() || !newSoundDataUrl}
                      onClick={() => {
                        if (!newSoundName.trim() || !newSoundDataUrl) return;
                        if (onAddCustomSound) {
                          onAddCustomSound({
                            name: newSoundName.trim(),
                            emoji: newSoundEmoji.trim() || '🔊',
                            kind: 'audio',
                            audioDataUrl: newSoundDataUrl,
                          });
                        } else {
                          const item: CustomSoundItem = {
                            id: `csnd-${Date.now().toString(36)}`,
                            name: newSoundName.trim(),
                            emoji: newSoundEmoji.trim() || '🔊',
                            kind: 'audio',
                            audioDataUrl: newSoundDataUrl,
                            addedBy: 'Администратор',
                          };
                          onUpdateGovernance({
                            ...governance,
                            customSounds: [...(governance.customSounds ?? []), item],
                          });
                        }
                        setNewSoundName('');
                        setNewSoundDataUrl('');
                        setMediaNotice('Звук добавлен в общий саундпад комнаты!');
                      }}
                      className="px-3 py-1.5 rounded-lg font-semibold text-white disabled:opacity-40 cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      Добавить звук
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
