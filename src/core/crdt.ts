export interface HlcTimestamp {
  wallMs: number;
  counter: number;
  nodeId: string;
}

export type CrdtOpType = 'create' | 'edit' | 'delete' | 'reaction' | 'pin';

export interface FileAttachmentMeta {
  hash: string;
  name: string;
  size: number;
  mimeType: string;
  chunkSize: number;
  totalChunks: number;
}

export interface CrdtMessageEntry {
  id: string;
  spaceId: string;
  channelId: string;
  authorPeerId: string;
  authorName: string;
  op: CrdtOpType;
  targetMessageId?: string;
  replyToId?: string;
  body: string;
  reactionEmoji?: string;
  attachments?: FileAttachmentMeta[];
  hlc: HlcTimestamp;
  signature: string;
}

export interface MaterializedMessage {
  id: string;
  spaceId: string;
  channelId: string;
  authorPeerId: string;
  authorName: string;
  replyToId?: string;
  body: string;
  edited: boolean;
  deleted: boolean;
  pinned: boolean;
  reactions: Record<string, string[]>;
  attachments: FileAttachmentMeta[];
  hlc: HlcTimestamp;
  createdAtMs: number;
}

export interface CrdtSnapshot {
  spaceId: string;
  epochSeq: number;
  compactedUpToHlc: HlcTimestamp;
  messages: MaterializedMessage[];
  seenEntryIds: string[];
  merkleRoot: string;
}

export function compareHlc(a: HlcTimestamp, b: HlcTimestamp): number {
  if (a.wallMs !== b.wallMs) return a.wallMs - b.wallMs;
  if (a.counter !== b.counter) return a.counter - b.counter;
  return a.nodeId.localeCompare(b.nodeId);
}

export function tickHlc(
  local: HlcTimestamp,
  nowMs: number,
  nodeId: string
): HlcTimestamp {
  if (nowMs > local.wallMs) {
    return { wallMs: nowMs, counter: 0, nodeId };
  }
  return { wallMs: local.wallMs, counter: local.counter + 1, nodeId };
}

export function receiveHlc(
  local: HlcTimestamp,
  remote: HlcTimestamp,
  nowMs: number,
  nodeId: string
): HlcTimestamp {
  const maxWall = Math.max(nowMs, local.wallMs, remote.wallMs);
  if (maxWall === local.wallMs && maxWall === remote.wallMs) {
    return {
      wallMs: maxWall,
      counter: Math.max(local.counter, remote.counter) + 1,
      nodeId,
    };
  }
  if (maxWall === local.wallMs) {
    return { wallMs: maxWall, counter: local.counter + 1, nodeId };
  }
  if (maxWall === remote.wallMs) {
    return { wallMs: maxWall, counter: remote.counter + 1, nodeId };
  }
  return { wallMs: maxWall, counter: 0, nodeId };
}

/**
 * Idempotently merges two CRDT entry lists, deduplicating by entry ID
 * and sorting strictly by total HLC order.
 */
export function mergeCrdtEntries(
  existing: CrdtMessageEntry[],
  incoming: CrdtMessageEntry[]
): CrdtMessageEntry[] {
  const byId = new Map<string, CrdtMessageEntry>();
  for (const item of existing) {
    byId.set(item.id, item);
  }
  for (const item of incoming) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).sort((a, b) => compareHlc(a.hlc, b.hlc));
}

/**
 * Materializes an ordered CRDT log (plus optional compacted snapshot) into
 * channel message views with deterministic edit/delete/reaction resolution.
 */
export function materializeCrdtMessages(
  entries: CrdtMessageEntry[],
  snapshot?: CrdtSnapshot,
  privilegedPeerIds?: Set<string>
): MaterializedMessage[] {
  const msgMap = new Map<string, MaterializedMessage>();

  if (snapshot) {
    for (const m of snapshot.messages) {
      msgMap.set(m.id, {
        ...m,
        reactions: { ...m.reactions },
        attachments: [...m.attachments],
      });
    }
  }

  const ordered = [...entries].sort((a, b) => compareHlc(a.hlc, b.hlc));

  for (const entry of ordered) {
    if (entry.op === 'create') {
      if (!msgMap.has(entry.id)) {
        msgMap.set(entry.id, {
          id: entry.id,
          spaceId: entry.spaceId,
          channelId: entry.channelId,
          authorPeerId: entry.authorPeerId,
          authorName: entry.authorName,
          replyToId: entry.replyToId,
          body: entry.body,
          edited: false,
          deleted: false,
          pinned: false,
          reactions: {},
          attachments: entry.attachments ? [...entry.attachments] : [],
          hlc: entry.hlc,
          createdAtMs: entry.hlc.wallMs,
        });
      }
      continue;
    }

    const targetId = entry.targetMessageId;
    if (!targetId) continue;
    const target = msgMap.get(targetId);
    if (!target) continue;

    if (entry.op === 'edit' && entry.authorPeerId === target.authorPeerId && !target.deleted) {
      target.body = entry.body;
      target.edited = true;
    } else if (
      entry.op === 'delete' &&
      (entry.authorPeerId === target.authorPeerId ||
        privilegedPeerIds?.has(entry.authorPeerId))
    ) {
      target.deleted = true;
      target.pinned = false;
      target.body = '[Сообщение удалено]';
      target.attachments = [];
    } else if (entry.op === 'pin' && !target.deleted) {
      target.pinned = !target.pinned;
    } else if (entry.op === 'reaction' && entry.reactionEmoji) {
      const emoji = entry.reactionEmoji;
      const current = target.reactions[emoji] ?? [];
      if (current.includes(entry.authorPeerId)) {
        target.reactions[emoji] = current.filter((p) => p !== entry.authorPeerId);
        if (target.reactions[emoji].length === 0) {
          delete target.reactions[emoji];
        }
      } else {
        target.reactions[emoji] = [...current, entry.authorPeerId];
      }
    }
  }

  return Array.from(msgMap.values()).sort((a, b) => compareHlc(a.hlc, b.hlc));
}

/**
 * Compacts older CRDT log entries into a deterministic checkpoint snapshot
 * to keep startup and offline catch-up fast even after months of chat history.
 */
export function compactCrdtLog(
  spaceId: string,
  entries: CrdtMessageEntry[],
  keepRecentCount: number,
  prevSnapshot?: CrdtSnapshot
): { snapshot: CrdtSnapshot; remainingEntries: CrdtMessageEntry[] } {
  const ordered = [...entries].sort((a, b) => compareHlc(a.hlc, b.hlc));
  if (ordered.length <= keepRecentCount) {
    const materialized = materializeCrdtMessages(ordered, prevSnapshot);
    const lastHlc =
      ordered[ordered.length - 1]?.hlc ??
      prevSnapshot?.compactedUpToHlc ?? { wallMs: 0, counter: 0, nodeId: 'genesis' };
    return {
      snapshot: {
        spaceId,
        epochSeq: (prevSnapshot?.epochSeq ?? 0) + 1,
        compactedUpToHlc: lastHlc,
        messages: materialized,
        seenEntryIds: Array.from(
          new Set([...(prevSnapshot?.seenEntryIds ?? []), ...ordered.map((e) => e.id)])
        ),
        merkleRoot: computeSimpleMerkleFingerprint(materialized.map((m) => `${m.id}:${m.body}:${m.deleted}`)),
      },
      remainingEntries: [],
    };
  }

  const cutoff = ordered.length - keepRecentCount;
  const toCompact = ordered.slice(0, cutoff);
  const remaining = ordered.slice(cutoff);
  const materialized = materializeCrdtMessages(toCompact, prevSnapshot);
  const compactedUpToHlc = toCompact[toCompact.length - 1].hlc;

  return {
    snapshot: {
      spaceId,
      epochSeq: (prevSnapshot?.epochSeq ?? 0) + 1,
      compactedUpToHlc,
      messages: materialized,
      seenEntryIds: Array.from(
        new Set([...(prevSnapshot?.seenEntryIds ?? []), ...toCompact.map((e) => e.id)])
      ),
      merkleRoot: computeSimpleMerkleFingerprint(materialized.map((m) => `${m.id}:${m.body}:${m.deleted}`)),
    },
    remainingEntries: remaining,
  };
}

export function computeSimpleMerkleFingerprint(leaves: string[]): string {
  let hash = 2166136261;
  for (const leaf of leaves) {
    for (let i = 0; i < leaf.length; i++) {
      hash ^= leaf.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
  }
  return `mkl_${(hash >>> 0).toString(16).padStart(8, '0')}_${leaves.length}`;
}

/**
 * Local Meilisearch-inspired faceted search (from:, in:, has:file) over synced messages.
 */
export function searchCrdtMessages(
  messages: MaterializedMessage[],
  rawQuery: string,
  allowedChannelIds?: Set<string>
): MaterializedMessage[] {
  const tokens = rawQuery.trim().split(/\s+/).filter(Boolean);
  let fromFilter: string | null = null;
  let inFilter: string | null = null;
  let hasFile = false;
  const textTerms: string[] = [];

  for (const tok of tokens) {
    const lower = tok.toLowerCase();
    if (lower.startsWith('from:')) {
      fromFilter = lower.slice(5);
    } else if (lower.startsWith('in:')) {
      inFilter = lower.slice(3);
    } else if (lower === 'has:file') {
      hasFile = true;
    } else {
      textTerms.push(lower);
    }
  }

  return messages
    .filter((m) => {
      if (m.deleted) return false;
      if (allowedChannelIds && !allowedChannelIds.has(m.channelId)) return false;
      if (fromFilter && !m.authorName.toLowerCase().includes(fromFilter)) return false;
      if (inFilter && !m.channelId.toLowerCase().includes(inFilter)) return false;
      if (hasFile && m.attachments.length === 0) return false;
      if (textTerms.length > 0) {
        const hay = `${m.body} ${m.authorName} ${m.attachments.map((a) => a.name).join(' ')}`.toLowerCase();
        return textTerms.every((t) => hay.includes(t));
      }
      return true;
    })
    .reverse();
}
