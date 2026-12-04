import React, { useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Reply,
  SmilePlus,
  Pin,
  Edit3,
  Trash2,
  Download,
  CornerUpLeft,
  Crown,
  Bot,
} from 'lucide-react';
import type { FileAttachmentMeta, MaterializedMessage } from '../core/crdt';
import type { CustomEmojiItem } from '../core/rbac';
import { QUICK_REACTIONS } from '../core/emojiData';
import { EmojiPickerPopover } from './EmojiPickerPopover';
import { EmojiToken, findCustomEmoji } from './EmojiToken';

interface RichMessageItemProps {
  message: MaterializedMessage;
  repliedMessage?: MaterializedMessage;
  grouped: boolean;
  isOwn: boolean;
  currentUserPeerId?: string;
  currentUserDisplayName?: string;
  isReplyingToThis?: boolean;
  isJumpHighlighted?: boolean;
  customEmojis?: CustomEmojiItem[];
  onAddCustomEmoji?: (name: string, imageDataUrl: string) => void;
  onRemoveCustomEmoji?: (id: string) => void;
  onJumpToMessage?: (msgId: string) => void;
  density: 'cozy' | 'compact';
  fontScale: 'sm' | 'md' | 'lg';
  avatarColor?: string;
  authorColor?: string;
  isCreatorAuthor?: boolean;
  isBotAuthor?: boolean;
  onReply: (msg: MaterializedMessage) => void;
  onReact: (msgId: string, emoji: string) => void;
  onPin: (msgId: string) => void;
  onEdit: (msg: MaterializedMessage) => void;
  onDelete: (msgId: string) => void;
  onDownloadFile: (att: FileAttachmentMeta) => void;
}

export const RichMessageItem: React.FC<RichMessageItemProps> = React.memo(({
  message,
  repliedMessage,
  grouped,
  isOwn,
  currentUserPeerId,
  currentUserDisplayName,
  isReplyingToThis = false,
  isJumpHighlighted = false,
  customEmojis = [],
  onAddCustomEmoji,
  onRemoveCustomEmoji,
  onJumpToMessage,
  density,
  fontScale,
  avatarColor = '#166534',
  authorColor,
  isCreatorAuthor = false,
  isBotAuthor,
  onReply,
  onReact,
  onPin,
  onEdit,
  onDelete,
  onDownloadFile,
}) => {
  const [pickerPos, setPickerPos] = useState<{ top: number; left: number } | null>(
    null
  );
  const emojiBtnRef = useRef<HTMLButtonElement>(null);
  const isBot = isBotAuthor ?? message.authorPeerId.startsWith('bot:');

  const isReplyToMe = Boolean(
    currentUserPeerId &&
      repliedMessage &&
      repliedMessage.authorPeerId === currentUserPeerId
  );
  const isMentionToMe = Boolean(
    currentUserDisplayName &&
      message.body.toLowerCase().includes(`@${currentUserDisplayName.toLowerCase()}`)
  );

  const fontSizeClass =
    fontScale === 'sm'
      ? 'text-[13px]'
      : fontScale === 'lg'
        ? 'text-[16px]'
        : 'text-[14px]';

  const timeStr = new Date(message.createdAtMs).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const isCompact = density === 'compact' || grouped;

  const openEmojiPickerAtButton = () => {
    if (pickerPos) {
      setPickerPos(null);
      return;
    }
    const rect = emojiBtnRef.current?.getBoundingClientRect();
    if (!rect) {
      setPickerPos({ top: 120, left: 120 });
      return;
    }
    const pickerW = Math.min(344, window.innerWidth - 24);
    const pickerH = 380;
    const openUpward = rect.bottom + pickerH > window.innerHeight - 16;
    const top = openUpward
      ? Math.max(12, rect.top - pickerH - 8)
      : Math.min(window.innerHeight - pickerH - 12, rect.bottom + 8);
    const left = Math.max(12, Math.min(window.innerWidth - pickerW - 12, rect.right - pickerW));
    setPickerPos({ top, left });
  };

  // Render inline :custom_emoji: tokens inside plain text paragraphs
  const bodySegments = useMemo(() => {
    if (!customEmojis.length || !message.body.includes(':')) return null;
    const parts = message.body.split(/(:[a-z0-9а-яё_-]+:)/gi);
    const hasCustomMatch = parts.some(
      (part) =>
        part.startsWith(':') &&
        part.endsWith(':') &&
        Boolean(findCustomEmoji(part, customEmojis))
    );
    return hasCustomMatch ? parts : null;
  }, [message.body, customEmojis]);

  const highlightStyle: React.CSSProperties = isJumpHighlighted
    ? {
        backgroundColor: 'rgba(88, 101, 242, 0.22)',
        borderLeft: '3px solid #818cf8',
      }
    : isReplyingToThis
      ? {
          backgroundColor: 'rgba(34, 197, 94, 0.13)',
          borderLeft: '3px solid var(--accent)',
        }
      : isReplyToMe || isMentionToMe
        ? {
            backgroundColor: 'rgba(245, 158, 11, 0.09)',
            borderLeft: '3px solid #f59e0b',
          }
        : message.pinned
          ? {
              backgroundColor: 'rgba(245, 158, 11, 0.05)',
              borderLeft: '3px solid transparent',
            }
          : {
              borderLeft: '3px solid transparent',
            };

  return (
    <div
      id={`msg-${message.id}`}
      className={`group relative px-3.5 transition-colors ${
        isCompact ? 'py-0.5' : 'pt-3 pb-1'
      }`}
      style={highlightStyle}
      onMouseEnter={(e) => {
        if (!isJumpHighlighted && !isReplyingToThis && !isReplyToMe && !isMentionToMe && !message.pinned) {
          e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
        }
      }}
      onMouseLeave={(e) => {
        if (!isJumpHighlighted && !isReplyingToThis && !isReplyToMe && !isMentionToMe && !message.pinned) {
          e.currentTarget.style.backgroundColor = 'transparent';
        }
      }}
    >
      {/* Hover Action Toolbar (stays visible if emoji picker is open) */}
      {!message.deleted && (
        <div
          className={`${
            pickerPos ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
          } transition-opacity absolute -top-3.5 right-4 z-20 flex items-center gap-0.5 px-1.5 py-1 rounded-lg border shadow-lg`}
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {QUICK_REACTIONS.slice(0, 4).map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => onReact(message.id, em)}
              className="w-7 h-7 rounded hover:bg-white/10 text-base leading-none flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
              title={`Реакция ${em}`}
            >
              {em}
            </button>
          ))}
          <button
            ref={emojiBtnRef}
            type="button"
            onClick={openEmojiPickerAtButton}
            className="w-7 h-7 rounded hover:bg-white/10 flex items-center justify-center cursor-pointer"
            style={{ color: pickerPos ? 'var(--accent)' : 'var(--text-secondary)' }}
            title="Выбрать эмодзи / добавить свой"
          >
            <SmilePlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onReply(message)}
            className="w-7 h-7 rounded hover:bg-white/10 flex items-center justify-center cursor-pointer"
            style={{ color: isReplyingToThis ? 'var(--accent)' : 'var(--text-secondary)' }}
            title="Ответить на сообщение"
          >
            <Reply className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onPin(message.id)}
            className="w-7 h-7 rounded hover:bg-white/10 flex items-center justify-center cursor-pointer"
            style={{ color: message.pinned ? 'var(--accent)' : 'var(--text-secondary)' }}
            title={message.pinned ? 'Открепить' : 'Закрепить'}
          >
            <Pin className="w-4 h-4" />
          </button>
          {isOwn && (
            <>
              <button
                type="button"
                onClick={() => onEdit(message)}
                className="w-7 h-7 rounded hover:bg-white/10 flex items-center justify-center cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
                title="Редактировать"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(message.id)}
                className="w-7 h-7 rounded hover:bg-white/10 flex items-center justify-center text-rose-400 cursor-pointer"
                title="Удалить"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      )}

      {pickerPos && (
        <EmojiPickerPopover
          fixedPosition={pickerPos}
          customEmojis={customEmojis}
          onAddCustomEmoji={onAddCustomEmoji}
          onRemoveCustomEmoji={onRemoveCustomEmoji}
          onSelect={(emoji) => onReact(message.id, emoji)}
          onClose={() => setPickerPos(null)}
        />
      )}

      {/* Reply Reference Header (clickable jump-to-original + highlights reply target) */}
      {repliedMessage && (
        <button
          type="button"
          onClick={() => onJumpToMessage?.(repliedMessage.id)}
          className="flex items-center gap-1.5 text-xs mb-1 pl-12 max-w-full truncate text-left hover:underline cursor-pointer"
          style={{ color: isReplyToMe ? '#fbbf24' : 'var(--text-muted)' }}
          title="Нажмите, чтобы перейти и подсветить исходное сообщение"
        >
          <CornerUpLeft className="w-3.5 h-3.5 shrink-0" />
          <span
            className="font-semibold shrink-0"
            style={{ color: isReplyToMe ? '#fbbf24' : 'var(--text-secondary)' }}
          >
            @{repliedMessage.authorName}
          </span>
          <span className="truncate opacity-85">{repliedMessage.body}</span>
        </button>
      )}

      {isReplyingToThis && (
        <div
          className="pl-14 mb-0.5 text-[10px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--accent)' }}
        >
          ↳ Вы отвечаете на это сообщение
        </div>
      )}

      <div className="flex items-start gap-3.5">
        {/* Avatar or Compact Timestamp Gutter */}
        {density === 'compact' ? (
          <span
            className="w-11 text-[10px] font-mono tabular-nums pt-1 shrink-0 text-right"
            style={{ color: 'var(--text-muted)' }}
          >
            {timeStr}
          </span>
        ) : grouped ? (
          <span
            className="w-10 text-[10px] font-mono tabular-nums pt-1 opacity-0 group-hover:opacity-100 shrink-0 text-right"
            style={{ color: 'var(--text-muted)' }}
          >
            {timeStr}
          </span>
        ) : (
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 mt-0.5"
            style={{ backgroundColor: avatarColor }}
          >
            {message.authorName.slice(0, 2).toUpperCase()}
          </div>
        )}

        <div className="flex-1 min-w-0">
          {(!grouped || density === 'compact') && (
            <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
              <span
                className="font-semibold text-sm"
                style={{
                  color: isBot
                    ? '#818cf8'
                    : isCreatorAuthor
                      ? '#fbbf24'
                      : authorColor || 'var(--text-primary)',
                }}
              >
                {message.authorName}
              </span>
              {isCreatorAuthor && (
                <span
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold uppercase tracking-wider"
                  title="Создатель (суверенный аккаунт разработчика)"
                >
                  <Crown className="w-2.5 h-2.5" />
                  <span>Создатель</span>
                </span>
              )}
              {isBot && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-200 text-[9px] font-bold uppercase tracking-wider">
                  <Bot className="w-2.5 h-2.5" />
                  <span>BOT</span>
                </span>
              )}
              {density !== 'compact' && (
                <span
                  className="text-[11px] font-mono tabular-nums"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {timeStr}
                </span>
              )}
              {message.pinned && (
                <span
                  className="text-[11px] inline-flex items-center gap-1"
                  style={{ color: 'var(--accent)' }}
                >
                  <Pin className="w-3 h-3" /> закреплено
                </span>
              )}
            </div>
          )}

          <div
            className={`${fontSizeClass} leading-relaxed break-words`}
            style={{
              color: message.deleted ? 'var(--text-muted)' : 'var(--text-secondary)',
              fontStyle: message.deleted ? 'italic' : 'normal',
            }}
          >
            {bodySegments ? (
              <span className="inline-flex flex-wrap items-center gap-1">
                {bodySegments.map((seg, i) =>
                  seg.startsWith(':') &&
                  seg.endsWith(':') &&
                  findCustomEmoji(seg, customEmojis) ? (
                    <EmojiToken
                      key={`${seg}-${i}`}
                      value={seg}
                      customEmojis={customEmojis}
                      size="sm"
                    />
                  ) : (
                    <span key={i}>{seg}</span>
                  )
                )}
              </span>
            ) : (
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  p: ({ children }) => <span>{children}</span>,
                  strong: ({ children }) => (
                    <strong style={{ color: 'var(--text-primary)' }}>{children}</strong>
                  ),
                  code: ({ children }) => (
                    <code
                      className="font-mono text-[12px] px-1.5 py-0.5 rounded"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {children}
                    </code>
                  ),
                  pre: ({ children }) => (
                    <pre
                      className="font-mono text-xs p-3 rounded-lg border my-1.5 overflow-x-auto"
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {children}
                    </pre>
                  ),
                }}
              >
                {message.body}
              </ReactMarkdown>
            )}
            {message.edited && !message.deleted && (
              <span
                className="text-[10px] ml-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                (изменено)
              </span>
            )}
          </div>

          {message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {message.attachments.map((att) => (
                <button
                  key={att.hash}
                  type="button"
                  onClick={() => onDownloadFile(att)}
                  className="inline-flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Download className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <div className="text-left">
                    <div className="font-medium">{att.name}</div>
                    <div
                      className="text-[10px] font-mono tabular-nums"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {(att.size / 1024).toFixed(1)} КБ · SHA-256 {att.hash.slice(0, 8)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {Object.keys(message.reactions).length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {Object.entries(message.reactions).map(([emoji, peers]) => {
                const reactedByMe = Boolean(
                  currentUserPeerId && peers.includes(currentUserPeerId)
                );
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onReact(message.id, emoji)}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs font-mono tabular-nums cursor-pointer transition-colors"
                    style={{
                      backgroundColor: reactedByMe
                        ? 'rgba(34, 197, 94, 0.16)'
                        : 'var(--bg-elevated)',
                      borderColor: reactedByMe
                        ? 'var(--accent)'
                        : 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    title={
                      reactedByMe
                        ? 'Нажмите, чтобы убрать свою реакцию'
                        : 'Нажмите, чтобы поставить реакцию'
                    }
                  >
                    <EmojiToken
                      value={emoji}
                      customEmojis={customEmojis}
                      size="xs"
                    />
                    <span>{peers.length}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
