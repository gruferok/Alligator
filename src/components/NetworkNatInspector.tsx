import React, { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Network, Plus } from 'lucide-react';
import {
  createSignedPeerRecord,
  generateLocalIdentity,
  verifySignedPeerRecord,
  type NatType,
  type SignedPeerRecord,
} from '../core/cryptoSigChain';
import { resolveP2PRoute } from '../core/natCascade';

interface NetworkNatInspectorProps {
  localRecord: SignedPeerRecord | null;
  networkConfig: {
    ipv4Public: string;
    ipv4Port: number;
    lanIp: string;
    meshVpnIp: string;
    hasUpnp: boolean;
    natType: NatType;
    mode: 'desktop' | 'headless-seed';
    ddnsHost: string;
  };
  onUpdateNetworkConfig: React.Dispatch<
    React.SetStateAction<{
      ipv4Public: string;
      ipv4Port: number;
      lanIp: string;
      meshVpnIp: string;
      hasUpnp: boolean;
      natType: NatType;
      mode: 'desktop' | 'headless-seed';
      ddnsHost: string;
    }>
  >;
}

const NAT_LABELS: Record<NatType, string> = {
  open: 'Открытый IP / Белый',
  full_cone: 'Домашний NAT (Full Cone)',
  restricted: 'Ограниченный NAT (Port Restricted)',
  symmetric_cgnat: 'Жёсткий CGNAT провайдера (Symmetric)',
};

export const NetworkNatInspector: React.FC<NetworkNatInspectorProps> = ({
  localRecord,
  networkConfig,
  onUpdateNetworkConfig,
}) => {
  const [dhtPeers, setDhtPeers] = useState<SignedPeerRecord[]>([]);
  const [simulatedPeers, setSimulatedPeers] = useState<SignedPeerRecord[]>([]);
  const [verifyStatus, setVerifyStatus] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function seedPeers() {
      const now = Date.now();
      const [idLan, idOtherNat, idCgnat, idSeed] = await Promise.all([
        generateLocalIdentity('ПК-Сосед (та же LAN)'),
        generateLocalIdentity('Друг-1 (другая LAN, динам. IP)'),
        generateLocalIdentity('Друг-2 (серый CGNAT)'),
        generateLocalIdentity('Домашний Seed (--seed)'),
      ]);

      const recs = await Promise.all([
        createSignedPeerRecord(idLan, {
          ipv4Public: networkConfig.ipv4Public,
          ipv4Port: 51821,
          lanIp: '192.168.1.88',
          hasUpnp: false,
          natType: 'restricted',
          mode: 'desktop',
          epochSeq: 1,
          updatedAtMs: now,
          ttlMs: 900_000,
        }),
        createSignedPeerRecord(idOtherNat, {
          ipv4Public: '178.44.19.104',
          ipv4Port: 49210,
          lanIp: '192.168.31.12',
          hasUpnp: false,
          natType: 'full_cone',
          mode: 'desktop',
          epochSeq: 1,
          updatedAtMs: now,
          ttlMs: 900_000,
        }),
        createSignedPeerRecord(idCgnat, {
          ipv4Public: '100.64.77.21',
          ipv4Port: 41200,
          lanIp: '10.10.2.5',
          hasUpnp: false,
          natType: 'symmetric_cgnat',
          mode: 'desktop',
          epochSeq: 1,
          updatedAtMs: now,
          ttlMs: 900_000,
        }),
        createSignedPeerRecord(idSeed, {
          ipv4Public: '84.201.14.92',
          ipv4Port: 51820,
          lanIp: '192.168.50.2',
          hasUpnp: true,
          natType: 'open',
          mode: 'headless-seed',
          ddnsHost: 'alligator-home.duckdns.org',
          epochSeq: 1,
          updatedAtMs: now,
          ttlMs: 900_000,
        }),
      ]);

      if (!cancelled) {
        setSimulatedPeers(recs);
      }
    }
    seedPeers();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshDhtFromServer = async () => {
    try {
      const res = await fetch('/api/dht/peers');
      if (res.ok) {
        const list = (await res.json()) as SignedPeerRecord[];
        setDhtPeers(list);
      }
    } catch {
      // Ignore offline fetch
    }
  };

  useEffect(() => {
    refreshDhtFromServer();
  }, [localRecord?.epochSeq]);

  const handleRotateLocalDynamicIp = () => {
    const octet3 = Math.floor(10 + Math.random() * 220);
    const octet4 = Math.floor(2 + Math.random() * 240);
    const newPort = Math.floor(40000 + Math.random() * 20000);
    onUpdateNetworkConfig((prev) => ({
      ...prev,
      ipv4Public: `95.${Math.floor(20 + Math.random() * 60)}.${octet3}.${octet4}`,
      ipv4Port: newPort,
    }));
  };

  const handlePublishToDht = async () => {
    if (!localRecord) return;
    const check = await verifySignedPeerRecord(localRecord);
    if (!check.valid) {
      setVerifyStatus(`Ошибка подписи: ${check.reason}`);
      return;
    }
    const res = await fetch('/api/dht/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(localRecord),
    });
    if (res.ok) {
      setVerifyStatus(
        `SignedPeerRecord #${localRecord.epochSeq} подтверждён (${localRecord.signingAlg}) и опубликован в DHT.`
      );
      await refreshDhtFromServer();
    } else {
      setVerifyStatus('Сервер DHT отклонил запись.');
    }
  };

  const handleRotateRemoteIp = (peerId: string) => {
    setSimulatedPeers((prev) =>
      prev.map((p) => {
        if (p.peerId !== peerId) return p;
        return {
          ...p,
          ipv4Public: `176.${Math.floor(10 + Math.random() * 190)}.${Math.floor(1 + Math.random() * 250)}.${Math.floor(2 + Math.random() * 240)}`,
          ipv4Port: Math.floor(35000 + Math.random() * 25000),
          epochSeq: p.epochSeq + 1,
          updatedAtMs: Date.now(),
        };
      })
    );
  };

  const handleToggleSeedPeer = () => {
    setSimulatedPeers((prev) => {
      const hasSeed = prev.some((p) => p.mode === 'headless-seed');
      if (hasSeed) {
        return prev.filter((p) => p.mode !== 'headless-seed');
      }
      return prev;
    });
  };

  const allKnownPeers = localRecord ? [localRecord, ...simulatedPeers] : simulatedPeers;

  return (
    <div className="space-y-6" style={{ color: 'var(--text-primary)' }}>
      <div className="space-y-1.5">
        <div
          className="flex flex-wrap items-center gap-2 text-xs font-medium"
          style={{ color: 'var(--text-muted)' }}
        >
          <span>Разные LAN без центрального сервера</span>
          <span aria-hidden="true">·</span>
          <span>Динамические IP</span>
          <span aria-hidden="true">·</span>
          <span>Encrypted DHT + PEX + DCUtR + Peer-Relay</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Инспектор NAT, динамических IP и маршрутов
        </h1>
        <p className="text-sm max-w-3xl" style={{ color: 'var(--text-secondary)' }}>
          Узлы находят друг друга не по статическому IP, а по постоянному{' '}
          <span className="font-mono" style={{ color: 'var(--text-primary)' }}>
            PeerId
          </span>
          . При смене динамического IP у провайдера каждый ПК переподписывает запись{' '}
          <span className="font-mono" style={{ color: 'var(--text-primary)' }}>
            SignedPeerRecord
          </span>{' '}
          и публикует её в DHT/PEX.
        </p>
      </div>

      {/* Local Node Config + Cryptographic DHT Publish */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          className="lg:col-span-5 border rounded-xl p-6 space-y-5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Network className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Твой локальный узел (SignedPeerRecord)</span>
            </h2>
            <button
              type="button"
              onClick={handleRotateLocalDynamicIp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-lg hover:opacity-85 transition-opacity cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent)',
                backgroundColor: 'var(--bg-input)',
              }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Сменить динам. IP</span>
            </button>
          </div>

          {localRecord && (
            <div
              className="p-3 border rounded-lg space-y-1 text-xs font-mono"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div style={{ color: 'var(--text-muted)' }}>
                PeerId ({localRecord.signingAlg}):
              </div>
              <div className="font-semibold break-all">{localRecord.peerId}</div>
              <div className="pt-1" style={{ color: 'var(--text-muted)' }}>
                epochSeq:{' '}
                <span style={{ color: 'var(--text-primary)' }}>
                  {localRecord.epochSeq}
                </span>{' '}
                · подпись:{' '}
                <span style={{ color: 'var(--accent)' }}>
                  {localRecord.signature.slice(0, 18)}…
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span
                className="font-medium block"
                style={{ color: 'var(--text-secondary)' }}
              >
                Внешний IPv4 (STUN)
              </span>
              <input
                type="text"
                value={networkConfig.ipv4Public}
                onChange={(e) =>
                  onUpdateNetworkConfig((p) => ({
                    ...p,
                    ipv4Public: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 font-mono border rounded-lg"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>
            <label className="space-y-1">
              <span
                className="font-medium block"
                style={{ color: 'var(--text-secondary)' }}
              >
                Локальный LAN IP
              </span>
              <input
                type="text"
                value={networkConfig.lanIp}
                onChange={(e) =>
                  onUpdateNetworkConfig((p) => ({ ...p, lanIp: e.target.value }))
                }
                className="w-full px-3 py-2 font-mono border rounded-lg"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>

            <label className="col-span-2 space-y-1">
              <span
                className="font-medium block"
                style={{ color: 'var(--text-secondary)' }}
              >
                Тип NAT провайдера
              </span>
              <select
                value={networkConfig.natType}
                onChange={(e) =>
                  onUpdateNetworkConfig((p) => ({
                    ...p,
                    natType: e.target.value as NatType,
                  }))
                }
                className="w-full px-3 py-2 border rounded-lg"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {Object.entries(NAT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="col-span-2 space-y-1">
              <span
                className="font-medium block"
                style={{ color: 'var(--text-secondary)' }}
              >
                Mesh-VPN IP (если запущен Tailscale/ZeroTier)
              </span>
              <input
                type="text"
                placeholder="например, 100.101.5.12 (необязательно)"
                value={networkConfig.meshVpnIp}
                onChange={(e) =>
                  onUpdateNetworkConfig((p) => ({
                    ...p,
                    meshVpnIp: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 font-mono border rounded-lg"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={networkConfig.hasUpnp}
                onChange={(e) =>
                  onUpdateNetworkConfig((p) => ({
                    ...p,
                    hasUpnp: e.target.checked,
                  }))
                }
                style={{ accentColor: 'var(--accent)' }}
              />
              <span>UPnP / NAT-PMP активен</span>
            </label>

            <button
              type="button"
              onClick={handlePublishToDht}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Опубликовать в DHT</span>
            </button>
          </div>

          {verifyStatus && (
            <div
              className="p-3 border rounded-lg text-xs"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              {verifyStatus}
            </div>
          )}
        </section>

        {/* Cascade Route Resolution Table */}
        <section className="lg:col-span-7 space-y-5">
          <div
            className="border rounded-xl p-6 space-y-4"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">
                Матрица маршрутов до ПК в разных LAN (автоматический каскад)
              </h2>
              {simulatedPeers.some((p) => p.mode === 'headless-seed') && (
                <button
                  type="button"
                  onClick={handleToggleSeedPeer}
                  className="text-xs text-amber-400 hover:underline cursor-pointer"
                >
                  Симулировать отключение Seed-пира
                </button>
              )}
            </div>

            {!localRecord ? (
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Инициализация криптоключей...
              </p>
            ) : (
              <div
                className="divide-y"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {simulatedPeers.map((remote) => {
                  const route = resolveP2PRoute(
                    localRecord,
                    remote,
                    allKnownPeers
                  );
                  return (
                    <div key={remote.peerId} className="py-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold">
                            {remote.displayName}
                          </div>
                          <div
                            className="text-xs font-mono"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {remote.ipv4Public}:{remote.ipv4Port} · LAN{' '}
                            {remote.lanIp} · {NAT_LABELS[remote.natType]}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRotateRemoteIp(remote.peerId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border rounded-md hover:opacity-85 cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Сменить IP друга</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className="font-semibold"
                          style={{
                            color:
                              route.kind === 'blocked_double_cgnat'
                                ? '#f87171'
                                : route.kind === 'peer_circuit_relay'
                                  ? '#fbbf24'
                                  : 'var(--accent)',
                          }}
                        >
                          {route.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className="font-mono"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {route.discoverySource}
                        </span>
                        {route.estimatedRttMs > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              ~{route.estimatedRttMs} мс
                            </span>
                          </>
                        )}
                      </div>

                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {route.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Real DHT Peer Store from server.ts */}
          <div
            className="border rounded-xl p-6 space-y-3"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Реестр DHT / Онлайн-пиры текущей сессии ({dhtPeers.length})
              </h3>
              <button
                type="button"
                onClick={refreshDhtFromServer}
                className="text-xs hover:underline inline-flex items-center gap-1 cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                <Plus className="w-3 h-3" />
                <span>Обновить</span>
              </button>
            </div>
            {dhtPeers.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Откройте приложение во второй вкладке или на другом ПК, чтобы увидеть
                живые подписанные записи узлов.
              </p>
            ) : (
              <div
                className="divide-y text-xs font-mono"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {dhtPeers.map((p) => (
                  <div
                    key={p.peerId}
                    className="py-2 flex items-center justify-between gap-4"
                  >
                    <span className="truncate">
                      {p.displayName} ({p.peerId.slice(0, 14)}…)
                    </span>
                    <span
                      className="tabular-nums shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {p.ipv4Public}:{p.ipv4Port} · epoch #{p.epochSeq}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
