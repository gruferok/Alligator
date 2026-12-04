export type PermissionKey =
  | 'ADMINISTRATOR'
  | 'MANAGE_ROLES'
  | 'MANAGE_CHANNELS'
  | 'MANAGE_BOTS'
  | 'VIEW_CHANNEL'
  | 'SEND_MESSAGES'
  | 'MANAGE_MESSAGES'
  | 'ATTACH_FILES'
  | 'ADD_REACTIONS'
  | 'CONNECT_VOICE'
  | 'SPEAK'
  | 'STREAM_SCREEN'
  | 'MOVE_MEMBERS'
  | 'MUTE_MEMBERS'
  | 'KICK_MEMBERS';

export const ALL_PERMISSIONS: {
  key: PermissionKey;
  label: string;
  description: string;
  group: 'governance' | 'text' | 'voice';
}[] = [
  {
    key: 'ADMINISTRATOR',
    label: 'Администратор',
    description: 'Полный доступ ко всем каналам, ролям, ботам и обход ограничений',
    group: 'governance',
  },
  {
    key: 'MANAGE_ROLES',
    label: 'Управление ролями',
    description: 'Создание, редактирование и выдача ролей ниже своей в иерархии',
    group: 'governance',
  },
  {
    key: 'MANAGE_CHANNELS',
    label: 'Управление каналами',
    description: 'Создание, перестановка и настройка категорий, слоумода и прав',
    group: 'governance',
  },
  {
    key: 'MANAGE_BOTS',
    label: 'Управление ботами и Webhooks',
    description: 'Добавление P2P-ботов, генерация токенов вебхуков и настройка скоупов',
    group: 'governance',
  },
  {
    key: 'VIEW_CHANNEL',
    label: 'Просмотр канала',
    description: 'Видимость канала в списке и чтение истории CRDT',
    group: 'text',
  },
  {
    key: 'SEND_MESSAGES',
    label: 'Отправка сообщений',
    description: 'Публикация сообщений и ответов в текстовых каналах',
    group: 'text',
  },
  {
    key: 'MANAGE_MESSAGES',
    label: 'Модерация сообщений',
    description: 'Закрепление и удаление сообщений других участников',
    group: 'text',
  },
  {
    key: 'ATTACH_FILES',
    label: 'Прикрепление файлов',
    description: 'Передача P2P-вложений и медиа по SHA-256',
    group: 'text',
  },
  {
    key: 'ADD_REACTIONS',
    label: 'Добавление реакций',
    description: 'Установка эмодзи-реакций под сообщениями',
    group: 'text',
  },
  {
    key: 'CONNECT_VOICE',
    label: 'Подключение к голосу',
    description: 'Вход в голосовые комнаты и просмотр стримов',
    group: 'voice',
  },
  {
    key: 'SPEAK',
    label: 'Говорить в микрофон',
    description: 'Передача голоса с шумоподавлением Krisp/RNNoise',
    group: 'voice',
  },
  {
    key: 'STREAM_SCREEN',
    label: 'Демонстрация экрана (до 4K/144 FPS)',
    description: 'Трансляция экрана, игр и системного звука другим пирам',
    group: 'voice',
  },
  {
    key: 'MOVE_MEMBERS',
    label: 'Перетаскивание в голосе',
    description: 'Перемещение участников между голосовыми комнатами (Drag & Drop)',
    group: 'voice',
  },
  {
    key: 'MUTE_MEMBERS',
    label: 'Серверный мут микрофона',
    description: 'Принудительное отключение микрофона участника в голосовой комнате',
    group: 'voice',
  },
  {
    key: 'KICK_MEMBERS',
    label: 'Отключение от голоса',
    description: 'Отключение участника от голосового канала',
    group: 'voice',
  },
];

export interface RoleDefinition {
  id: string;
  name: string;
  color: string;
  position: number;
  hoist: boolean;
  mentionable: boolean;
  isDefaultEveryone?: boolean;
  permissions: Partial<Record<PermissionKey, boolean>>;
}

export type TriStateOverride = 'allow' | 'inherit' | 'deny';

export interface ChannelPermissionOverride {
  targetType: 'role' | 'peer';
  targetId: string;
  overrides: Partial<Record<PermissionKey, TriStateOverride>>;
}

export interface ServerRuleItem {
  id: string;
  title: string;
  description: string;
}

export type BotScope =
  | 'read_messages'
  | 'send_messages'
  | 'moderate_voice'
  | 'webhook_push';

export interface BotCommandDef {
  command: string;
  description: string;
  usage: string;
}

export interface SpaceBotDefinition {
  id: string;
  name: string;
  description: string;
  botPeerId: string;
  avatarColor: string;
  enabled: boolean;
  webhookToken: string;
  scopes: BotScope[];
  commands: BotCommandDef[];
}

export interface CustomEmojiItem {
  id: string;
  name: string;
  imageDataUrl: string;
  addedBy: string;
}

export interface CustomSoundItem {
  id: string;
  name: string;
  emoji: string;
  kind: 'synth' | 'audio';
  synthPreset?: 'airhorn' | 'rimshot' | 'alert' | 'laser' | 'chime';
  audioDataUrl?: string;
  addedBy: string;
}

export interface SpaceGovernanceState {
  creatorPeerId: string | null;
  blockedPeers: string[];
  roles: RoleDefinition[];
  peerRoles: Record<string, string[]>;
  channelOverrides: Record<string, ChannelPermissionOverride[]>;
  categoryOverrides: Record<string, ChannelPermissionOverride[]>;
  rulesRequired: boolean;
  rules: ServerRuleItem[];
  rulesAcceptedPeers: string[];
  bots: SpaceBotDefinition[];
  customEmojis: CustomEmojiItem[];
  customSounds: CustomSoundItem[];
}

export const DEFAULT_ROLES: RoleDefinition[] = [
  {
    id: 'role-owner',
    name: 'Администратор',
    color: '#f59e0b',
    position: 100,
    hoist: true,
    mentionable: true,
    permissions: {
      ADMINISTRATOR: true,
      MANAGE_ROLES: true,
      MANAGE_CHANNELS: true,
      MANAGE_BOTS: true,
      VIEW_CHANNEL: true,
      SEND_MESSAGES: true,
      MANAGE_MESSAGES: true,
      ATTACH_FILES: true,
      ADD_REACTIONS: true,
      CONNECT_VOICE: true,
      SPEAK: true,
      STREAM_SCREEN: true,
      MOVE_MEMBERS: true,
      MUTE_MEMBERS: true,
      KICK_MEMBERS: true,
    },
  },
  {
    id: 'role-mod',
    name: 'Модератор',
    color: '#38bdf8',
    position: 60,
    hoist: true,
    mentionable: true,
    permissions: {
      MANAGE_CHANNELS: true,
      VIEW_CHANNEL: true,
      SEND_MESSAGES: true,
      MANAGE_MESSAGES: true,
      ATTACH_FILES: true,
      ADD_REACTIONS: true,
      CONNECT_VOICE: true,
      SPEAK: true,
      STREAM_SCREEN: true,
      MOVE_MEMBERS: true,
      MUTE_MEMBERS: true,
      KICK_MEMBERS: true,
    },
  },
  {
    id: 'role-streamer',
    name: 'Стример 4K',
    color: '#a855f7',
    position: 40,
    hoist: true,
    mentionable: true,
    permissions: {
      VIEW_CHANNEL: true,
      SEND_MESSAGES: true,
      ATTACH_FILES: true,
      ADD_REACTIONS: true,
      CONNECT_VOICE: true,
      SPEAK: true,
      STREAM_SCREEN: true,
    },
  },
  {
    id: 'role-everyone',
    name: '@everyone',
    color: '#22c55e',
    position: 0,
    hoist: false,
    mentionable: false,
    isDefaultEveryone: true,
    permissions: {
      VIEW_CHANNEL: true,
      SEND_MESSAGES: true,
      ATTACH_FILES: true,
      ADD_REACTIONS: true,
      CONNECT_VOICE: true,
      SPEAK: true,
      STREAM_SCREEN: true,
    },
  },
];

export const DEFAULT_RULES: ServerRuleItem[] = [
  {
    id: 'r1',
    title: 'Уважение к участникам локальной сети',
    description:
      'Запрещены флуд, спам-пинг и намеренная перегрузка голосовых комнат.',
  },
  {
    id: 'r2',
    title: 'Согласие на запись и рестрим',
    description:
      'Перед записью или ретрансляцией экрана 4K/144 FPS предупредите участников комнаты.',
  },
  {
    id: 'r3',
    title: 'Безопасность P2P-файлов',
    description:
      'Передавайте только проверенные архивы; каждый файл подписывается и хэшируется по SHA-256.',
  },
];

export const DEFAULT_BOTS: SpaceBotDefinition[] = [
  {
    id: 'bot-alligator-guard',
    name: 'Alligator Guard',
    description:
      'Автомодерация, вывод правил, сводка сети и диагностика узлов без центрального сервера.',
    botPeerId: 'bot:alligator-guard-v1',
    avatarColor: '#0f766e',
    enabled: true,
    webhookToken: 'whk_alligator_guard_local',
    scopes: ['read_messages', 'send_messages', 'moderate_voice', 'webhook_push'],
    commands: [
      {
        command: '/rules',
        description: 'Показать актуальные правила сервера в текущем канале',
        usage: '/rules',
      },
      {
        command: '/stats',
        description: 'Сводка по онлайн-пирам, голосовым комнатам и CRDT-логу',
        usage: '/stats',
      },
      {
        command: '/ping',
        description: 'Проверить отклик локального P2P-бота и узлов',
        usage: '/ping',
      },
    ],
  },
  {
    id: 'bot-squad-utils',
    name: 'Squad & Stream Bot',
    description:
      'Утилиты для отряда: случайный бросок кубика, быстрые голосования и пресеты стримов.',
    botPeerId: 'bot:squad-utils-v1',
    avatarColor: '#6366f1',
    enabled: true,
    webhookToken: 'whk_squad_utils_local',
    scopes: ['read_messages', 'send_messages', 'webhook_push'],
    commands: [
      {
        command: '/roll',
        description: 'Случайное число от 1 до N (по умолчанию 100)',
        usage: '/roll 100',
      },
      {
        command: '/poll',
        description: 'Создать опрос для команды',
        usage: '/poll Во что играем? | CS2 | Dota 2 | Rust',
      },
      {
        command: '/stream4k',
        description: 'Памятка по оптимальным параметрам 4K/144 FPS на Windows 10/11',
        usage: '/stream4k',
      },
    ],
  },
];

const makeSvgEmoji = (svg: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export const DEFAULT_CUSTOM_EMOJIS: CustomEmojiItem[] = [
  {
    id: 'ce-gator',
    name: 'gator_pro',
    imageDataUrl: makeSvgEmoji(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#14532d"/><path d="M12 40c4-14 14-20 28-20 8 0 14 4 16 10l-14 2 10 8H12z" fill="#22c55e"/><circle cx="38" cy="26" r="4" fill="#fff"/><circle cx="39" cy="26" r="2" fill="#000"/><path d="M18 44l4-4 4 4 4-4 4 4 4-4 4 4" stroke="#fff" stroke-width="2.5" fill="none"/></svg>'
    ),
    addedBy: 'Система',
  },
  {
    id: 'ce-4k',
    name: 'stream_4k',
    imageDataUrl: makeSvgEmoji(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#312e81"/><rect x="8" y="14" width="48" height="32" rx="6" fill="#6366f1"/><text x="32" y="36" text-anchor="middle" font-family="monospace" font-weight="bold" font-size="18" fill="#fff">4K</text></svg>'
    ),
    addedBy: 'Система',
  },
  {
    id: 'ce-krisp',
    name: 'krisp_ai',
    imageDataUrl: makeSvgEmoji(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0f766e"/><path d="M16 32h6l4-14 6 28 6-22 4 8h6" stroke="#5eead4" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'
    ),
    addedBy: 'Система',
  },
];

export const DEFAULT_CUSTOM_SOUNDS: CustomSoundItem[] = [
  {
    id: 'snd-airhorn',
    name: 'Фанфары',
    emoji: '🎺',
    kind: 'synth',
    synthPreset: 'airhorn',
    addedBy: 'Система',
  },
  {
    id: 'snd-rimshot',
    name: 'Ба-дум-тсс',
    emoji: '🥁',
    kind: 'synth',
    synthPreset: 'rimshot',
    addedBy: 'Система',
  },
  {
    id: 'snd-alert',
    name: 'Тревога',
    emoji: '🚨',
    kind: 'synth',
    synthPreset: 'alert',
    addedBy: 'Система',
  },
  {
    id: 'snd-laser',
    name: 'Лазер',
    emoji: '⚡',
    kind: 'synth',
    synthPreset: 'laser',
    addedBy: 'Система',
  },
  {
    id: 'snd-chime',
    name: 'Победа',
    emoji: '🏆',
    kind: 'synth',
    synthPreset: 'chime',
    addedBy: 'Система',
  },
];

export function createDefaultGovernance(): SpaceGovernanceState {
  return {
    creatorPeerId: null,
    blockedPeers: [],
    roles: DEFAULT_ROLES.map((r) => ({ ...r, permissions: { ...r.permissions } })),
    peerRoles: {},
    channelOverrides: {},
    categoryOverrides: {},
    rulesRequired: false,
    rules: DEFAULT_RULES.map((r) => ({ ...r })),
    rulesAcceptedPeers: [],
    bots: DEFAULT_BOTS.map((b) => ({
      ...b,
      scopes: [...b.scopes],
      commands: b.commands.map((c) => ({ ...c })),
    })),
    customEmojis: DEFAULT_CUSTOM_EMOJIS.map((e) => ({ ...e })),
    customSounds: DEFAULT_CUSTOM_SOUNDS.map((s) => ({ ...s })),
  };
}

export function isCreatorAccount(
  gov: SpaceGovernanceState,
  peerId?: string | null
): boolean {
  return Boolean(peerId && gov.creatorPeerId && gov.creatorPeerId === peerId);
}

export function canActOnPeer(
  gov: SpaceGovernanceState,
  actorPeerId: string,
  targetPeerId: string
): boolean {
  if (actorPeerId === targetPeerId) return false;
  // Creator account is completely immune to any moderation, mute, kick, or block
  if (isCreatorAccount(gov, targetPeerId)) return false;
  // Creator can act independently on anyone
  if (isCreatorAccount(gov, actorPeerId)) return true;

  const actorMax = Math.max(
    0,
    ...getPeerRoleList(gov, actorPeerId).map((r) => r.position)
  );
  const targetMax = Math.max(
    0,
    ...getPeerRoleList(gov, targetPeerId).map((r) => r.position)
  );
  return actorMax > targetMax;
}

export function getPeerRoleList(
  gov: SpaceGovernanceState,
  peerId: string
): RoleDefinition[] {
  const assignedIds = new Set(gov.peerRoles[peerId] ?? []);
  return gov.roles
    .filter((r) => r.isDefaultEveryone || assignedIds.has(r.id))
    .sort((a, b) => b.position - a.position);
}

export function getHighestPeerRole(
  gov: SpaceGovernanceState,
  peerId: string
): RoleDefinition | undefined {
  const list = getPeerRoleList(gov, peerId);
  return list.find((r) => !r.isDefaultEveryone) ?? list[0];
}

export function resolveChannelPermissions(
  gov: SpaceGovernanceState,
  peerId: string,
  channelId: string,
  categoryName?: string
): Record<PermissionKey, boolean> {
  const resolved = {} as Record<PermissionKey, boolean>;

  // Sovereign Creator Account: ignores ALL channel/category denies, blocks, and limits
  if (isCreatorAccount(gov, peerId)) {
    for (const perm of ALL_PERMISSIONS) {
      resolved[perm.key] = true;
    }
    return resolved;
  }

  // Blocked peers cannot interact in any channel
  if (gov.blockedPeers.includes(peerId)) {
    for (const perm of ALL_PERMISSIONS) {
      resolved[perm.key] = false;
    }
    return resolved;
  }

  const roles = getPeerRoleList(gov, peerId);
  for (const perm of ALL_PERMISSIONS) {
    resolved[perm.key] = roles.some((r) => Boolean(r.permissions[perm.key]));
  }

  if (resolved.ADMINISTRATOR) {
    for (const perm of ALL_PERMISSIONS) {
      resolved[perm.key] = true;
    }
    return resolved;
  }

  const roleIds = new Set(roles.map((r) => r.id));

  const applyOverrides = (list: ChannelPermissionOverride[] | undefined) => {
    if (!list || list.length === 0) return;

    const roleOv = list.filter(
      (o) => o.targetType === 'role' && roleIds.has(o.targetId)
    );
    for (const perm of ALL_PERMISSIONS) {
      let hasAllow = false;
      let hasDeny = false;
      for (const ov of roleOv) {
        const state = ov.overrides[perm.key];
        if (state === 'deny') hasDeny = true;
        if (state === 'allow') hasAllow = true;
      }
      if (hasDeny) resolved[perm.key] = false;
      else if (hasAllow) resolved[perm.key] = true;
    }

    const peerOv = list.find(
      (o) => o.targetType === 'peer' && o.targetId === peerId
    );
    if (peerOv) {
      for (const perm of ALL_PERMISSIONS) {
        const state = peerOv.overrides[perm.key];
        if (state === 'deny') resolved[perm.key] = false;
        else if (state === 'allow') resolved[perm.key] = true;
      }
    }
  };

  if (categoryName) {
    applyOverrides(gov.categoryOverrides[categoryName]);
  }
  applyOverrides(gov.channelOverrides[channelId]);

  return resolved;
}

export function canManageTargetRole(
  gov: SpaceGovernanceState,
  actorPeerId: string,
  targetRoleId: string
): boolean {
  if (isCreatorAccount(gov, actorPeerId)) return true;
  const actorRoles = getPeerRoleList(gov, actorPeerId);
  if (actorRoles.some((r) => r.permissions.ADMINISTRATOR)) return true;
  if (!actorRoles.some((r) => r.permissions.MANAGE_ROLES)) return false;

  const actorMaxPos = Math.max(0, ...actorRoles.map((r) => r.position));
  const targetRole = gov.roles.find((r) => r.id === targetRoleId);
  if (!targetRole) return false;
  return actorMaxPos > targetRole.position;
}
