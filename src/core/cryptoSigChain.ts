export type NatType = 'open' | 'full_cone' | 'restricted' | 'symmetric_cgnat';

export interface SignedPeerRecord {
  peerId: string;
  displayName: string;
  publicKeyJwk: JsonWebKey;
  signingAlg: 'Ed25519' | 'ECDSA';
  ipv4Public: string;
  ipv4Port: number;
  ipv6Public?: string;
  lanIp: string;
  meshVpnIp?: string;
  hasUpnp: boolean;
  natType: NatType;
  mode: 'desktop' | 'headless-seed';
  ddnsHost?: string;
  epochSeq: number;
  updatedAtMs: number;
  ttlMs: number;
  signature: string;
}

export type SigChainAction =
  | 'create_space'
  | 'create_channel'
  | 'invite_member'
  | 'grant_role'
  | 'link_device'
  | 'revoke_device';

export interface SigChainEvent {
  id: string;
  spaceId: string;
  prevHash: string;
  seq: number;
  actorPeerId: string;
  actorPublicKeyJwk: JsonWebKey;
  signingAlg: 'Ed25519' | 'ECDSA';
  action: SigChainAction;
  payload: Record<string, string>;
  mlsEpoch: number;
  timestampMs: number;
  signature: string;
}

export interface LocalKeyIdentity {
  peerId: string;
  displayName: string;
  signingAlg: 'Ed25519' | 'ECDSA';
  publicKeyJwk: JsonWebKey;
  privateKey: CryptoKey;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const data = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function generateLocalIdentity(displayName: string): Promise<LocalKeyIdentity> {
  let keyPair: CryptoKeyPair;
  let signingAlg: 'Ed25519' | 'ECDSA' = 'Ed25519';

  try {
    keyPair = (await globalThis.crypto.subtle.generateKey(
      { name: 'Ed25519' },
      true,
      ['sign', 'verify']
    )) as CryptoKeyPair;
  } catch {
    signingAlg = 'ECDSA';
    keyPair = await globalThis.crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify']
    );
  }

  const publicKeyJwk = await globalThis.crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const digest = await sha256Hex(JSON.stringify(publicKeyJwk));
  const peerId = `12D3KooW${digest.slice(0, 20)}`;

  return {
    peerId,
    displayName,
    signingAlg,
    publicKeyJwk,
    privateKey: keyPair.privateKey,
  };
}

const IDENTITY_STORAGE_KEY = 'alligator_account_keypair_v1';

interface StoredKeypairPayload {
  displayName: string;
  signingAlg: 'Ed25519' | 'ECDSA';
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
}

export async function loadOrCreateLocalIdentity(
  fallbackDisplayName: string
): Promise<LocalKeyIdentity> {
  try {
    const raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(IDENTITY_STORAGE_KEY)
        : null;
    if (raw) {
      const saved = JSON.parse(raw) as StoredKeypairPayload;
      const importAlgo =
        saved.signingAlg === 'Ed25519'
          ? ({ name: 'Ed25519' } as const)
          : ({ name: 'ECDSA', namedCurve: 'P-256' } as const);
      const privateKey = await globalThis.crypto.subtle.importKey(
        'jwk',
        saved.privateKeyJwk,
        importAlgo,
        true,
        ['sign']
      );
      const digest = await sha256Hex(JSON.stringify(saved.publicKeyJwk));
      return {
        peerId: `12D3KooW${digest.slice(0, 20)}`,
        displayName: fallbackDisplayName || saved.displayName,
        signingAlg: saved.signingAlg,
        publicKeyJwk: saved.publicKeyJwk,
        privateKey,
      };
    }
  } catch {
    // Fall through to generate fresh identity
  }

  const created = await generateLocalIdentity(fallbackDisplayName);
  try {
    if (typeof localStorage !== 'undefined') {
      const privateKeyJwk = await globalThis.crypto.subtle.exportKey(
        'jwk',
        created.privateKey
      );
      const payload: StoredKeypairPayload = {
        displayName: created.displayName,
        signingAlg: created.signingAlg,
        publicKeyJwk: created.publicKeyJwk,
        privateKeyJwk,
      };
      localStorage.setItem(IDENTITY_STORAGE_KEY, JSON.stringify(payload));
    }
  } catch {
    // Ignore non-extractable or storage errors
  }
  return created;
}

export async function exportAccountBackupToken(
  identity: LocalKeyIdentity
): Promise<string> {
  const privateKeyJwk = await globalThis.crypto.subtle.exportKey(
    'jwk',
    identity.privateKey
  );
  const payload: StoredKeypairPayload = {
    displayName: identity.displayName,
    signingAlg: identity.signingAlg,
    publicKeyJwk: identity.publicKeyJwk,
    privateKeyJwk,
  };
  return `alligator-key://${toBase64Url(new TextEncoder().encode(JSON.stringify(payload)))}`;
}

export async function importAccountBackupToken(
  token: string
): Promise<LocalKeyIdentity | null> {
  try {
    const cleaned = token.trim().replace(/^alligator-key:\/\//, '');
    const parsed = JSON.parse(
      new TextDecoder().decode(fromBase64Url(cleaned))
    ) as StoredKeypairPayload;
    const importAlgo =
      parsed.signingAlg === 'Ed25519'
        ? ({ name: 'Ed25519' } as const)
        : ({ name: 'ECDSA', namedCurve: 'P-256' } as const);
    const privateKey = await globalThis.crypto.subtle.importKey(
      'jwk',
      parsed.privateKeyJwk,
      importAlgo,
      true,
      ['sign']
    );
    const digest = await sha256Hex(JSON.stringify(parsed.publicKeyJwk));
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(IDENTITY_STORAGE_KEY, JSON.stringify(parsed));
    }
    return {
      peerId: `12D3KooW${digest.slice(0, 20)}`,
      displayName: parsed.displayName,
      signingAlg: parsed.signingAlg,
      publicKeyJwk: parsed.publicKeyJwk,
      privateKey,
    };
  } catch {
    return null;
  }
}

export async function signCanonicalPayload(
  identity: LocalKeyIdentity,
  canonicalText: string
): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalText);
  const algo =
    identity.signingAlg === 'Ed25519'
      ? ({ name: 'Ed25519' } as const)
      : ({ name: 'ECDSA', hash: 'SHA-256' } as const);
  const sig = await globalThis.crypto.subtle.sign(algo, identity.privateKey, bytes);
  return toBase64Url(new Uint8Array(sig));
}

export async function verifyCanonicalPayload(
  publicKeyJwk: JsonWebKey,
  signingAlg: 'Ed25519' | 'ECDSA',
  canonicalText: string,
  signatureB64: string
): Promise<boolean> {
  try {
    const importAlgo =
      signingAlg === 'Ed25519'
        ? ({ name: 'Ed25519' } as const)
        : ({ name: 'ECDSA', namedCurve: 'P-256' } as const);
    const verifyAlgo =
      signingAlg === 'Ed25519'
        ? ({ name: 'Ed25519' } as const)
        : ({ name: 'ECDSA', hash: 'SHA-256' } as const);

    const key = await globalThis.crypto.subtle.importKey(
      'jwk',
      publicKeyJwk,
      importAlgo,
      false,
      ['verify']
    );
    const sigBytes = fromBase64Url(signatureB64);
    const sigCopy = new Uint8Array(sigBytes.byteLength);
    sigCopy.set(sigBytes);
    const msgBytes = new TextEncoder().encode(canonicalText);
    return await globalThis.crypto.subtle.verify(verifyAlgo, key, sigCopy.buffer, msgBytes);
  } catch {
    return false;
  }
}

export function canonicalizePeerRecord(
  rec: Omit<SignedPeerRecord, 'signature'>
): string {
  return JSON.stringify({
    peerId: rec.peerId,
    ipv4Public: rec.ipv4Public,
    ipv4Port: rec.ipv4Port,
    ipv6Public: rec.ipv6Public ?? '',
    lanIp: rec.lanIp,
    meshVpnIp: rec.meshVpnIp ?? '',
    hasUpnp: rec.hasUpnp,
    natType: rec.natType,
    mode: rec.mode,
    ddnsHost: rec.ddnsHost ?? '',
    epochSeq: rec.epochSeq,
    updatedAtMs: rec.updatedAtMs,
    ttlMs: rec.ttlMs,
  });
}

export async function createSignedPeerRecord(
  identity: LocalKeyIdentity,
  networkProps: Omit<
    SignedPeerRecord,
    'peerId' | 'displayName' | 'publicKeyJwk' | 'signingAlg' | 'signature'
  >
): Promise<SignedPeerRecord> {
  const unsigned: Omit<SignedPeerRecord, 'signature'> = {
    peerId: identity.peerId,
    displayName: identity.displayName,
    publicKeyJwk: identity.publicKeyJwk,
    signingAlg: identity.signingAlg,
    ...networkProps,
  };
  const signature = await signCanonicalPayload(
    identity,
    canonicalizePeerRecord(unsigned)
  );
  return { ...unsigned, signature };
}

export async function verifySignedPeerRecord(
  record: SignedPeerRecord,
  nowMs = Date.now()
): Promise<{ valid: boolean; reason?: string }> {
  const expectedPeerId = `12D3KooW${(await sha256Hex(JSON.stringify(record.publicKeyJwk))).slice(0, 20)}`;
  if (expectedPeerId !== record.peerId) {
    return { valid: false, reason: 'PeerId не соответствует публичному ключу' };
  }
  if (nowMs > record.updatedAtMs + record.ttlMs) {
    return { valid: false, reason: 'Запись SignedPeerRecord просрочена (TTL истёк)' };
  }
  const { signature, ...unsigned } = record;
  const ok = await verifyCanonicalPayload(
    record.publicKeyJwk,
    record.signingAlg,
    canonicalizePeerRecord(unsigned),
    signature
  );
  return ok ? { valid: true } : { valid: false, reason: 'Невалидная крипто-подпись' };
}

export async function createSigChainEvent(
  identity: LocalKeyIdentity,
  params: {
    id: string;
    spaceId: string;
    prevHash: string;
    seq: number;
    action: SigChainAction;
    payload: Record<string, string>;
    mlsEpoch: number;
    timestampMs?: number;
  }
): Promise<SigChainEvent> {
  const timestampMs = params.timestampMs ?? Date.now();
  const canonical = JSON.stringify({
    id: params.id,
    spaceId: params.spaceId,
    prevHash: params.prevHash,
    seq: params.seq,
    actorPeerId: identity.peerId,
    action: params.action,
    payload: params.payload,
    mlsEpoch: params.mlsEpoch,
    timestampMs,
  });
  const signature = await signCanonicalPayload(identity, canonical);
  return {
    id: params.id,
    spaceId: params.spaceId,
    prevHash: params.prevHash,
    seq: params.seq,
    actorPeerId: identity.peerId,
    actorPublicKeyJwk: identity.publicKeyJwk,
    signingAlg: identity.signingAlg,
    action: params.action,
    payload: params.payload,
    mlsEpoch: params.mlsEpoch,
    timestampMs,
    signature,
  };
}

export async function verifySigChain(events: SigChainEvent[]): Promise<{
  valid: boolean;
  admins: Set<string>;
  revokedPeers: Set<string>;
  mlsEpoch: number;
  error?: string;
}> {
  const ordered = [...events].sort((a, b) => a.seq - b.seq);
  const admins = new Set<string>();
  const revokedPeers = new Set<string>();
  let mlsEpoch = 0;

  for (let i = 0; i < ordered.length; i++) {
    const ev = ordered[i];
    const canonical = JSON.stringify({
      id: ev.id,
      spaceId: ev.spaceId,
      prevHash: ev.prevHash,
      seq: ev.seq,
      actorPeerId: ev.actorPeerId,
      action: ev.action,
      payload: ev.payload,
      mlsEpoch: ev.mlsEpoch,
      timestampMs: ev.timestampMs,
    });
    const ok = await verifyCanonicalPayload(
      ev.actorPublicKeyJwk,
      ev.signingAlg,
      canonical,
      ev.signature
    );
    if (!ok) {
      return {
        valid: false,
        admins,
        revokedPeers,
        mlsEpoch,
        error: `Нарушена подпись события #${ev.seq} (${ev.action})`,
      };
    }

    if (ev.action === 'create_space') {
      admins.add(ev.actorPeerId);
    } else if (ev.action === 'grant_role') {
      if (!admins.has(ev.actorPeerId)) {
        return {
          valid: false,
          admins,
          revokedPeers,
          mlsEpoch,
          error: `Узел ${ev.actorPeerId} не имеет прав ADMIN для выдачи ролей`,
        };
      }
      if (ev.payload.role === 'ADMIN' && ev.payload.targetPeerId) {
        admins.add(ev.payload.targetPeerId);
      }
    } else if (ev.action === 'revoke_device') {
      if (!admins.has(ev.actorPeerId) && ev.payload.targetPeerId !== ev.actorPeerId) {
        return {
          valid: false,
          admins,
          revokedPeers,
          mlsEpoch,
          error: `Отзыв устройства запрещён для ${ev.actorPeerId}`,
        };
      }
      if (ev.payload.targetPeerId) {
        revokedPeers.add(ev.payload.targetPeerId);
        admins.delete(ev.payload.targetPeerId);
      }
    }

    mlsEpoch = Math.max(mlsEpoch, ev.mlsEpoch);
  }

  return { valid: true, admins, revokedPeers, mlsEpoch };
}

/**
 * Generates an invite token embedding SpaceId, PeerId, and optional bootstrap hints
 * without hardcoding a permanent static IP.
 */
export function encodePortableInvite(params: {
  spaceId: string;
  spaceName: string;
  inviterPeerId: string;
  inviterDdns?: string;
  lastKnownIp?: string;
}): string {
  const json = JSON.stringify(params);
  return `alligator://join/${toBase64Url(new TextEncoder().encode(json))}`;
}

export function decodePortableInvite(token: string): {
  spaceId: string;
  spaceName: string;
  inviterPeerId: string;
  inviterDdns?: string;
  lastKnownIp?: string;
} | null {
  try {
    const cleaned = token.trim().replace(/^alligator:\/\/join\//, '');
    const bytes = fromBase64Url(cleaned);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed.spaceId || !parsed.inviterPeerId) return null;
    return parsed;
  } catch {
    return null;
  }
}
