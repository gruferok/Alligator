import type { SignedPeerRecord } from './cryptoSigChain';

export type ConnectionRouteKind =
  | 'lan_mdns'
  | 'mesh_vpn'
  | 'direct_ipv6_upnp'
  | 'udp_hole_punch_dcutr'
  | 'peer_circuit_relay'
  | 'blocked_double_cgnat';

export interface RouteResolutionResult {
  kind: ConnectionRouteKind;
  label: string;
  targetEndpoint: string;
  estimatedRttMs: number;
  relayPeerName?: string;
  discoverySource: 'mDNS' | 'Encrypted Kademlia DHT' | 'Gossip PEX' | 'Mesh-VPN Interface';
  explanation: string;
}

export interface PeerLinkMetrics {
  peerId: string;
  displayName: string;
  uploadMbps: number;
  cpuHeadroomPct: number;
  uptimeMinutes: number;
  canRelay: boolean;
}

export interface AdaptiveRtcDecision {
  mode: 'full_mesh' | 'host_elected_micro_sfu';
  hostPeerId?: string;
  hostPeerName?: string;
  participantCount: number;
  estimatedSenderUploadMbps: number;
  reason: string;
}

function sameSubnet(ipA: string, ipB: string): boolean {
  const partsA = ipA.split('.');
  const partsB = ipB.split('.');
  if (partsA.length !== 4 || partsB.length !== 4) return false;
  return partsA[0] === partsB[0] && partsA[1] === partsB[1] && partsA[2] === partsB[2];
}

/**
 * Resolves how two PCs across same or different LANs (with dynamic IPs)
 * establish a connection without a central Alligator server.
 */
export function resolveP2PRoute(
  local: SignedPeerRecord,
  remote: SignedPeerRecord,
  onlinePeers: SignedPeerRecord[]
): RouteResolutionResult {
  // 1. Same LAN subnet -> mDNS (<1ms)
  if (sameSubnet(local.lanIp, remote.lanIp) && local.ipv4Public === remote.ipv4Public) {
    return {
      kind: 'lan_mdns',
      label: 'LAN mDNS (прямой)',
      targetEndpoint: `${remote.lanIp}:${remote.ipv4Port}`,
      estimatedRttMs: 1,
      discoverySource: 'mDNS',
      explanation:
        'Оба ПК находятся в одной подсети — соединение установлено напрямую через mDNS без интернета и STUN.',
    };
  }

  // 2. Virtual Mesh-VPN (Tailscale / ZeroTier)
  if (local.meshVpnIp && remote.meshVpnIp) {
    return {
      kind: 'mesh_vpn',
      label: 'Mesh-VPN (Tailscale/ZeroTier)',
      targetEndpoint: `${remote.meshVpnIp}:${remote.ipv4Port}`,
      estimatedRttMs: 22,
      discoverySource: 'Mesh-VPN Interface',
      explanation:
        'Обнаружен общий виртуальный адаптер Mesh-VPN: постоянные внутренние адреса игнорируют смену динамических IP провайдера.',
    };
  }

  // 3. Direct IPv6 or UPnP/Open port
  if (local.ipv6Public && remote.ipv6Public) {
    return {
      kind: 'direct_ipv6_upnp',
      label: 'Прямой IPv6 (без NAT)',
      targetEndpoint: `[${remote.ipv6Public}]:${remote.ipv4Port}`,
      estimatedRttMs: 18,
      discoverySource: 'Encrypted Kademlia DHT',
      explanation:
        'Свежий IPv6-адрес получен из зашифрованной записи SignedPeerRecord в DHT; соединение идёт напрямую без NAT.',
    };
  }

  if (remote.natType === 'open' || remote.hasUpnp || local.natType === 'open' || local.hasUpnp) {
    return {
      kind: 'direct_ipv6_upnp',
      label: 'Прямое P2P (UPnP / открытый порт)',
      targetEndpoint: `${remote.ipv4Public}:${remote.ipv4Port}`,
      estimatedRttMs: 24,
      discoverySource: 'Encrypted Kademlia DHT',
      explanation:
        'Актуальный динамический IP найден по PeerId через DHT/PEX; одна из сторон открыла порт через UPnP/NAT-PMP.',
    };
  }

  // 4. Simultaneous UDP Hole Punching (DCUtR / ICE) for Cone / Restricted NAT
  if (
    local.natType !== 'symmetric_cgnat' ||
    remote.natType !== 'symmetric_cgnat'
  ) {
    if (local.natType !== 'symmetric_cgnat' && remote.natType !== 'symmetric_cgnat') {
      return {
        kind: 'udp_hole_punch_dcutr',
        label: 'UDP Hole Punching (DCUtR / ICE)',
        targetEndpoint: `${remote.ipv4Public}:${remote.ipv4Port}`,
        estimatedRttMs: 28,
        discoverySource: 'Encrypted Kademlia DHT',
        explanation:
          'Оба ПК в разных LAN за домашним NAT: узнали динамические IP через STUN + DHT и одновременно пробили NAT встречными UDP-пакетами.',
      };
    }
  }

  // 5. Both behind strict Symmetric NAT / CGNAT -> look for a 3rd online group peer to act as Circuit Relay v2
  const relayCandidate = onlinePeers.find(
    (p) =>
      p.peerId !== local.peerId &&
      p.peerId !== remote.peerId &&
      (p.natType === 'open' || p.hasUpnp || Boolean(p.ipv6Public))
  );

  if (relayCandidate) {
    return {
      kind: 'peer_circuit_relay',
      label: `Пир-ретранслятор (${relayCandidate.displayName})`,
      targetEndpoint: `${relayCandidate.ipv4Public}:${relayCandidate.ipv4Port} -> ${remote.peerId.slice(0, 12)}`,
      estimatedRttMs: 46,
      relayPeerName: relayCandidate.displayName,
      discoverySource: 'Gossip PEX',
      explanation:
        'Оба ПК за жёстким провайдерским CGNAT: трафик автоматически шифруется (E2E) и идёт через третьего участника группы с UPnP/открытым портом.',
    };
  }

  return {
    kind: 'blocked_double_cgnat',
    label: 'Требуется пир-ретранслятор или Tailscale',
    targetEndpoint: 'нет прямого пути',
    estimatedRttMs: 0,
    discoverySource: 'Encrypted Kademlia DHT',
    explanation:
      'Оба ПК за серым CGNAT провайдера и в группе сейчас нет 3-го узла с UPnP/IPv6. Включите Tailscale/ZeroTier или домашний --seed узел.',
  };
}

/**
 * Decides between Full-Mesh WebRTC (<= 5 peers, lowest latency) and
 * Host-Elected Micro-SFU (>= 6 peers or high-bitrate screen share).
 */
export function decideVoiceVideoTopology(
  participants: PeerLinkMetrics[],
  streamBitrateMbps: number
): AdaptiveRtcDecision {
  const count = participants.length;
  if (count <= 1) {
    return {
      mode: 'full_mesh',
      participantCount: count,
      estimatedSenderUploadMbps: 0,
      reason: 'В канале 1 участник — ожидание подключения других ПК.',
    };
  }

  const meshUploadNeeded = (count - 1) * streamBitrateMbps;
  if (count <= 5 && meshUploadNeeded <= 60) {
    return {
      mode: 'full_mesh',
      participantCount: count,
      estimatedSenderUploadMbps: Number(meshUploadNeeded.toFixed(1)),
      reason: `Для ${count} ПК прямой Full-Mesh WebRTC даёт минимальную задержку без промежуточного хоста.`,
    };
  }

  const ranked = [...participants].sort((a, b) => {
    const scoreA = a.uploadMbps * 0.6 + a.cpuHeadroomPct * 0.25 + Math.min(a.uptimeMinutes, 240) * 0.15;
    const scoreB = b.uploadMbps * 0.6 + b.cpuHeadroomPct * 0.25 + Math.min(b.uptimeMinutes, 240) * 0.15;
    return scoreB - scoreA;
  });

  const host = ranked[0];
  return {
    mode: 'host_elected_micro_sfu',
    hostPeerId: host.peerId,
    hostPeerName: host.displayName,
    participantCount: count,
    estimatedSenderUploadMbps: Number(streamBitrateMbps.toFixed(1)),
    reason: `При ${count} участниках или высоком битрейте (${streamBitrateMbps} Мбит/с) стример отправляет 1 поток на выбранный Host-SFU (${host.displayName}), экономя ${Math.round(meshUploadNeeded - streamBitrateMbps)} Мбит/с аплоада.`,
  };
}
