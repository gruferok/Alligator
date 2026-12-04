import { describe, it, expect } from 'vitest';
import {
  compareHlc,
  compactCrdtLog,
  materializeCrdtMessages,
  mergeCrdtEntries,
  receiveHlc,
  searchCrdtMessages,
  tickHlc,
  type CrdtMessageEntry,
} from '../crdt';
import {
  createSigChainEvent,
  createSignedPeerRecord,
  decodePortableInvite,
  encodePortableInvite,
  generateLocalIdentity,
  verifySigChain,
  verifySignedPeerRecord,
} from '../cryptoSigChain';
import { decideVoiceVideoTopology, resolveP2PRoute } from '../natCascade';
import { buildDisplayMediaOptions, estimatePipelineLoad, DEFAULT_STREAM_PROFILES } from '../streamProfile';
import { evaluateSpectralVoiceGate } from '../voiceDsp';
import {
  canActOnPeer,
  canManageTargetRole,
  createDefaultGovernance,
  DEFAULT_CUSTOM_EMOJIS,
  DEFAULT_CUSTOM_SOUNDS,
  isCreatorAccount,
  resolveChannelPermissions,
} from '../rbac';
import {
  computeFunStats,
  DEFAULT_USAGE_STATS,
  formatDurationHms,
  formatHoursText,
} from '../usageStats';

describe('Stage A: CRDT EventLog, HLC, Compaction & Local Search', () => {
  it('merges CRDT entries idempotently regardless of arrival order', () => {
    const e1: CrdtMessageEntry = {
      id: 'm1',
      spaceId: 'sp1',
      channelId: 'general',
      authorPeerId: 'peerA',
      authorName: 'Alice',
      op: 'create',
      body: 'Привет, локальная сеть!',
      hlc: { wallMs: 1000, counter: 0, nodeId: 'peerA' },
      signature: 'sig1',
    };
    const e2: CrdtMessageEntry = {
      id: 'm2',
      spaceId: 'sp1',
      channelId: 'general',
      authorPeerId: 'peerB',
      authorName: 'Bob',
      op: 'create',
      body: 'Подключился из другой LAN',
      hlc: { wallMs: 1000, counter: 1, nodeId: 'peerB' },
      signature: 'sig2',
    };
    const e1Edit: CrdtMessageEntry = {
      id: 'm1-edit',
      spaceId: 'sp1',
      channelId: 'general',
      authorPeerId: 'peerA',
      authorName: 'Alice',
      op: 'edit',
      targetMessageId: 'm1',
      body: 'Привет, локальная сеть (обновлено)!',
      hlc: { wallMs: 1005, counter: 0, nodeId: 'peerA' },
      signature: 'sig3',
    };

    const mergedA = mergeCrdtEntries([e2, e1Edit], [e1, e2]);
    const mergedB = mergeCrdtEntries([e1], [e1Edit, e2, e1]);

    expect(mergedA.map((x) => x.id)).toEqual(['m1', 'm2', 'm1-edit']);
    expect(mergedB.map((x) => x.id)).toEqual(['m1', 'm2', 'm1-edit']);

    const mat = materializeCrdtMessages(mergedA);
    expect(mat).toHaveLength(2);
    expect(mat[0].edited).toBe(true);
    expect(mat[0].body).toContain('обновлено');
  });

  it('maintains monotonic HLC timestamps across clock skew and compacts snapshots', () => {
    const local = { wallMs: 5000, counter: 2, nodeId: 'peerA' };
    const next = tickHlc(local, 4900, 'peerA');
    expect(next.wallMs).toBe(5000);
    expect(next.counter).toBe(3);

    const synced = receiveHlc(next, { wallMs: 5000, counter: 9, nodeId: 'peerB' }, 4950, 'peerA');
    expect(compareHlc(synced, next)).toBeGreaterThan(0);
    expect(synced.counter).toBe(10);

    const entries: CrdtMessageEntry[] = Array.from({ length: 6 }, (_, i) => ({
      id: `msg-${i}`,
      spaceId: 'sp1',
      channelId: 'general',
      authorPeerId: 'peerA',
      authorName: 'Alice',
      op: 'create',
      body: `Сообщение #${i}`,
      hlc: { wallMs: 1000 + i * 10, counter: 0, nodeId: 'peerA' },
      signature: 'sig',
    }));

    const { snapshot, remainingEntries } = compactCrdtLog('sp1', entries, 2);
    expect(snapshot.messages).toHaveLength(4);
    expect(remainingEntries).toHaveLength(2);

    const rehydrated = materializeCrdtMessages(remainingEntries, snapshot);
    expect(rehydrated).toHaveLength(6);
    expect(searchCrdtMessages(rehydrated, 'from:alice #5')).toHaveLength(1);
  });

  it('supports replies (replyToId) and idempotent pin/unpin CRDT operations', () => {
    const base: CrdtMessageEntry = {
      id: 'orig-1',
      spaceId: 'sp1',
      channelId: 'general',
      authorPeerId: 'peerA',
      authorName: 'Alice',
      op: 'create',
      body: 'Важное правило сервера',
      hlc: { wallMs: 2000, counter: 0, nodeId: 'peerA' },
      signature: 's1',
    };
    const reply: CrdtMessageEntry = {
      id: 'rep-1',
      spaceId: 'sp1',
      channelId: 'general',
      authorPeerId: 'peerB',
      authorName: 'Bob',
      op: 'create',
      replyToId: 'orig-1',
      body: 'Принято!',
      hlc: { wallMs: 2001, counter: 0, nodeId: 'peerB' },
      signature: 's2',
    };
    const pinOp: CrdtMessageEntry = {
      id: 'pin-1',
      spaceId: 'sp1',
      channelId: 'general',
      authorPeerId: 'peerB',
      authorName: 'Bob',
      op: 'pin',
      targetMessageId: 'orig-1',
      body: '',
      hlc: { wallMs: 2002, counter: 0, nodeId: 'peerB' },
      signature: 's3',
    };

    const pinned = materializeCrdtMessages([base, reply, pinOp]);
    expect(pinned[0].pinned).toBe(true);
    expect(pinned[1].replyToId).toBe('orig-1');

    const unpinOp: CrdtMessageEntry = {
      ...pinOp,
      id: 'pin-2',
      hlc: { wallMs: 2003, counter: 0, nodeId: 'peerB' },
    };
    const unpinned = materializeCrdtMessages([base, reply, pinOp, unpinOp]);
    expect(unpinned[0].pinned).toBe(false);
  });
});

describe('Stage A/B: Ed25519/ECDSA Identity, SignedPeerRecord & SigChain', () => {
  it('signs and verifies SignedPeerRecord and rejects tampered dynamic IPs', async () => {
    const id = await generateLocalIdentity('Dmitry-PC');
    const record = await createSignedPeerRecord(id, {
      ipv4Public: '95.24.112.14',
      ipv4Port: 51820,
      lanIp: '192.168.1.42',
      hasUpnp: true,
      natType: 'full_cone',
      mode: 'desktop',
      epochSeq: 1,
      updatedAtMs: Date.now(),
      ttlMs: 900_000,
    });

    const ok = await verifySignedPeerRecord(record);
    expect(ok.valid).toBe(true);

    const tampered = { ...record, ipv4Public: '1.2.3.4' };
    const bad = await verifySignedPeerRecord(tampered);
    expect(bad.valid).toBe(false);
  });

  it('verifies SigChain admin authority and device revocation', async () => {
    const admin = await generateLocalIdentity('AdminPC');
    const guest = await generateLocalIdentity('GuestPC');

    const ev1 = await createSigChainEvent(admin, {
      id: 'ev1',
      spaceId: 'sp-main',
      prevHash: 'genesis',
      seq: 1,
      action: 'create_space',
      payload: { name: 'Home Guild' },
      mlsEpoch: 1,
    });
    const ev2 = await createSigChainEvent(admin, {
      id: 'ev2',
      spaceId: 'sp-main',
      prevHash: 'ev1',
      seq: 2,
      action: 'grant_role',
      payload: { targetPeerId: guest.peerId, role: 'MEMBER' },
      mlsEpoch: 2,
    });
    const ev3Invalid = await createSigChainEvent(guest, {
      id: 'ev3',
      spaceId: 'sp-main',
      prevHash: 'ev2',
      seq: 3,
      action: 'grant_role',
      payload: { targetPeerId: guest.peerId, role: 'ADMIN' },
      mlsEpoch: 3,
    });

    const validResult = await verifySigChain([ev1, ev2]);
    expect(validResult.valid).toBe(true);
    expect(validResult.admins.has(admin.peerId)).toBe(true);

    const invalidResult = await verifySigChain([ev1, ev2, ev3Invalid]);
    expect(invalidResult.valid).toBe(false);

    const token = encodePortableInvite({
      spaceId: 'sp-main',
      spaceName: 'Home Guild',
      inviterPeerId: admin.peerId,
    });
    const decoded = decodePortableInvite(token);
    expect(decoded?.inviterPeerId).toBe(admin.peerId);
  });
});

describe('Stage B/D: Different-LAN Dynamic IP NAT Cascade & Adaptive RTC Topology', () => {
  it('resolves LAN mDNS, DCUtR hole punching, and 3rd-peer Circuit Relay under double CGNAT', async () => {
    const aliceId = await generateLocalIdentity('Alice');
    const bobId = await generateLocalIdentity('Bob');
    const seedId = await generateLocalIdentity('HomeSeed');

    const now = Date.now();
    const aliceCgnat = await createSignedPeerRecord(aliceId, {
      ipv4Public: '100.64.10.2',
      ipv4Port: 40001,
      lanIp: '192.168.0.15',
      hasUpnp: false,
      natType: 'symmetric_cgnat',
      mode: 'desktop',
      epochSeq: 1,
      updatedAtMs: now,
      ttlMs: 900_000,
    });

    const bobCgnat = await createSignedPeerRecord(bobId, {
      ipv4Public: '100.64.99.8',
      ipv4Port: 40002,
      lanIp: '192.168.1.25',
      hasUpnp: false,
      natType: 'symmetric_cgnat',
      mode: 'desktop',
      epochSeq: 1,
      updatedAtMs: now,
      ttlMs: 900_000,
    });

    const seedOpen = await createSignedPeerRecord(seedId, {
      ipv4Public: '91.102.44.18',
      ipv4Port: 40010,
      lanIp: '10.0.0.5',
      hasUpnp: true,
      natType: 'open',
      mode: 'headless-seed',
      epochSeq: 1,
      updatedAtMs: now,
      ttlMs: 900_000,
    });

    const relayRoute = resolveP2PRoute(aliceCgnat, bobCgnat, [aliceCgnat, bobCgnat, seedOpen]);
    expect(relayRoute.kind).toBe('peer_circuit_relay');
    expect(relayRoute.relayPeerName).toBe('HomeSeed');

    const bobSameLan = await createSignedPeerRecord(bobId, {
      ipv4Public: '100.64.10.2',
      ipv4Port: 40002,
      lanIp: '192.168.0.29',
      hasUpnp: false,
      natType: 'symmetric_cgnat',
      mode: 'desktop',
      epochSeq: 2,
      updatedAtMs: now,
      ttlMs: 900_000,
    });
    const lanRoute = resolveP2PRoute(aliceCgnat, bobSameLan, [aliceCgnat, bobSameLan]);
    expect(lanRoute.kind).toBe('lan_mdns');
  });

  it('switches from Full-Mesh to Host-Elected Micro-SFU at 6+ peers and configures unrestricted screen stream', () => {
    const fourPeers = Array.from({ length: 4 }, (_, i) => ({
      peerId: `p${i}`,
      displayName: `PC-${i}`,
      uploadMbps: 50 + i * 20,
      cpuHeadroomPct: 60,
      uptimeMinutes: 120,
      canRelay: true,
    }));
    const meshDecision = decideVoiceVideoTopology(fourPeers, 15);
    expect(meshDecision.mode).toBe('full_mesh');

    const eightPeers = Array.from({ length: 8 }, (_, i) => ({
      peerId: `p${i}`,
      displayName: `PC-${i}`,
      uploadMbps: 40 + i * 30,
      cpuHeadroomPct: 70,
      uptimeMinutes: 90,
      canRelay: true,
    }));
    const sfuDecision = decideVoiceVideoTopology(eightPeers, 35);
    expect(sfuDecision.mode).toBe('host_elected_micro_sfu');
    expect(sfuDecision.hostPeerName).toBe('PC-7');

    const opts = buildDisplayMediaOptions(DEFAULT_STREAM_PROFILES.lan_raw_4k);
    expect((opts.video as MediaTrackConstraints).frameRate).toEqual({ ideal: 144, max: 144 });
    const load = estimatePipelineLoad(DEFAULT_STREAM_PROFILES.crisp_code_text);
    expect(load.senderCpuPct).toBeLessThan(10);
  });
});

describe('Stage E: Voice DSP (Krisp / RNNoise), Hierarchical RBAC & Sovereign Creator', () => {
  it('attenuates low-SNR keyboard noise in rnnoise/krisp_max modes while passing speech', () => {
    const quietNoise = evaluateSpectralVoiceGate(0.002, 0.0018, 'krisp_max', -48);
    expect(quietNoise.gateOpen).toBe(false);
    expect(quietNoise.reductionDb).toBeGreaterThan(8);
    expect(quietNoise.gain).toBeLessThan(0.5);

    const speech = evaluateSpectralVoiceGate(0.09, 0.002, 'rnnoise', -48);
    expect(speech.gateOpen).toBe(true);
    expect(speech.gain).toBe(1);
    expect(speech.reductionDb).toBe(0);
  });

  it('enforces role hierarchy, category overrides, and peer-level channel overrides', () => {
    const gov = createDefaultGovernance();
    gov.peerRoles = {
      'peer-owner': ['role-owner'],
      'peer-mod': ['role-mod'],
      'peer-guest': [],
    };
    gov.categoryOverrides['Разработка'] = [
      {
        targetType: 'role',
        targetId: 'role-everyone',
        overrides: { SEND_MESSAGES: 'deny' },
      },
    ];
    gov.channelOverrides['dev-review'] = [
      {
        targetType: 'peer',
        targetId: 'peer-guest',
        overrides: { SEND_MESSAGES: 'allow' },
      },
    ];

    const guestOtherDev = resolveChannelPermissions(gov, 'peer-guest', 'dev-notes', 'Разработка');
    expect(guestOtherDev.SEND_MESSAGES).toBe(false);

    const guestAllowedHere = resolveChannelPermissions(gov, 'peer-guest', 'dev-review', 'Разработка');
    expect(guestAllowedHere.SEND_MESSAGES).toBe(true);

    const ownerDev = resolveChannelPermissions(gov, 'peer-owner', 'dev-notes', 'Разработка');
    expect(ownerDev.SEND_MESSAGES).toBe(true);
    expect(ownerDev.ADMINISTRATOR).toBe(true);

    expect(canManageTargetRole(gov, 'peer-mod', 'role-owner')).toBe(false);
    expect(canManageTargetRole(gov, 'peer-mod', 'role-streamer')).toBe(false);
    expect(canManageTargetRole(gov, 'peer-owner', 'role-mod')).toBe(true);
  });

  it('guarantees Creator account ignores all channel denies and is immune to blocks/moderation', () => {
    const gov = createDefaultGovernance();
    gov.creatorPeerId = 'peer-creator-dev';
    gov.peerRoles = {
      'peer-admin': ['role-owner'],
      'peer-regular': [],
    };
    gov.channelOverrides['rules'] = [
      {
        targetType: 'peer',
        targetId: 'peer-creator-dev',
        overrides: { SEND_MESSAGES: 'deny', CONNECT_VOICE: 'deny', VIEW_CHANNEL: 'deny' },
      },
    ];
    gov.blockedPeers = ['peer-creator-dev', 'peer-regular'];

    expect(isCreatorAccount(gov, 'peer-creator-dev')).toBe(true);

    const creatorPerms = resolveChannelPermissions(gov, 'peer-creator-dev', 'rules', 'Информация и правила');
    expect(creatorPerms.SEND_MESSAGES).toBe(true);
    expect(creatorPerms.ADMINISTRATOR).toBe(true);
    expect(creatorPerms.MOVE_MEMBERS).toBe(true);

    const blockedPerms = resolveChannelPermissions(gov, 'peer-regular', 'general');
    expect(blockedPerms.SEND_MESSAGES).toBe(false);

    expect(canActOnPeer(gov, 'peer-admin', 'peer-creator-dev')).toBe(false);
    expect(canActOnPeer(gov, 'peer-creator-dev', 'peer-admin')).toBe(true);
  });
});

describe('Stage F: Usage Stats, Fun Records, Custom Emojis/Sounds & Per-Room Isolation', () => {
  it('formats durations and computes fun statistics accurately', () => {
    expect(formatDurationHms(65)).toBe('01:05');
    expect(formatDurationHms(3661)).toBe('01:01:01');
    expect(formatHoursText(1800)).toBe('30 мин 0 с');
    expect(formatHoursText(5400)).toBe('1.50 ч');

    const stats = computeFunStats(
      {
        ...DEFAULT_USAGE_STATS,
        voiceSeconds: 7200,
        streamSeconds: 3600,
        appOnlineSeconds: 14400,
        messagesSent: 40,
        charactersTyped: 18000,
        filesSharedCount: 3,
        reactionsUsed: 25,
        voiceJoinsCount: 4,
      },
      50,
      20000
    );

    expect(stats.totalMessages).toBe(50);
    expect(stats.totalChars).toBe(20000);
    expect(stats.avgCharsPerMessage).toBe(400);
    expect(stats.bookPagesA4).toBeGreaterThan(10);
    expect(stats.coffeeBreaksEquivalent).toBe(8);
    expect(stats.rankTitle).toBe('Легенда локалки 4K');
  });

  it('seeds default custom emojis & soundboard clips and isolates per-room permission overrides', () => {
    const gov = createDefaultGovernance();
    expect(gov.customEmojis.length).toBe(DEFAULT_CUSTOM_EMOJIS.length);
    expect(gov.customSounds.length).toBe(DEFAULT_CUSTOM_SOUNDS.length);

    gov.peerRoles['peer-user'] = [];
    gov.channelOverrides['room-a'] = [
      {
        targetType: 'role',
        targetId: 'role-everyone',
        overrides: { SEND_MESSAGES: 'deny', CONNECT_VOICE: 'deny' },
      },
    ];

    const roomAPerms = resolveChannelPermissions(gov, 'peer-user', 'room-a');
    const roomBPerms = resolveChannelPermissions(gov, 'peer-user', 'room-b');
    expect(roomAPerms.SEND_MESSAGES).toBe(false);
    expect(roomAPerms.CONNECT_VOICE).toBe(false);
    expect(roomBPerms.SEND_MESSAGES).toBe(true);
    expect(roomBPerms.CONNECT_VOICE).toBe(true);
  });

  it('allows Creator/moderator CRDT deletion via privilegedPeerIds and enforces allowedChannelIds in search', () => {
    const entries: CrdtMessageEntry[] = [
      {
        id: 'm-user',
        spaceId: 'sp1',
        channelId: 'general',
        authorPeerId: 'peer-regular',
        authorName: 'Guest',
        op: 'create',
        body: 'Сообщение для удаления',
        hlc: { wallMs: 1000, counter: 0, nodeId: 'peer-regular' },
        signature: 's1',
      },
      {
        id: 'm-secret',
        spaceId: 'sp1',
        channelId: 'private-mods',
        authorPeerId: 'peer-creator',
        authorName: 'Creator',
        op: 'create',
        body: 'Секретный лог модерации',
        hlc: { wallMs: 1001, counter: 0, nodeId: 'peer-creator' },
        signature: 's2',
      },
      {
        id: 'del-by-creator',
        spaceId: 'sp1',
        channelId: 'general',
        authorPeerId: 'peer-creator',
        authorName: 'Creator',
        op: 'delete',
        targetMessageId: 'm-user',
        body: '',
        hlc: { wallMs: 1002, counter: 0, nodeId: 'peer-creator' },
        signature: 's3',
      },
    ];

    const mats = materializeCrdtMessages(
      entries,
      undefined,
      new Set(['peer-creator'])
    );
    expect(mats[0].deleted).toBe(true);

    const searchGuest = searchCrdtMessages(mats, 'Секретный', new Set(['general']));
    expect(searchGuest).toHaveLength(0);

    const searchCreator = searchCrdtMessages(
      mats,
      'Секретный',
      new Set(['general', 'private-mods'])
    );
    expect(searchCreator).toHaveLength(1);
  });
});



