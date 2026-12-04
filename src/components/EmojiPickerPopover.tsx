import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Search, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { EMOJI_CATEGORIES } from '../core/emojiData';
import type { CustomEmojiItem } from '../core/rbac';

interface EmojiPickerPopoverProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
  customEmojis?: CustomEmojiItem[];
  onAddCustomEmoji?: (name: string, imageDataUrl: string) => void;
  onRemoveCustomEmoji?: (id: string) => void;
  fixedPosition?: { top: number; left: number } | null;
}

async function fileToResizedEmojiDataUrl(file: File): Promise<string> {
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(new Error('Read failed'));
      reader.readAsDataURL(file);
    });
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxDim = 96;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
      const w = Math.max(16, Math.round(img.width * scale));
      const h = Math.max(16, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('No canvas'));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Invalid image'));
    };
    img.src = url;
  });
}

export const EmojiPickerPopover: React.FC<EmojiPickerPopoverProps> = ({
  onSelect,
  onClose,
  customEmojis = [],
  onAddCustomEmoji,
  onRemoveCustomEmoji,
  fixedPosition,
}) => {
  const [query, setQuery] = useState('');
  const [activeCat, setActiveCat] = useState<string>('custom');
  const [hoveredPreview, setHoveredPreview] = useState<{
    isCustom: boolean;
    value: string;
    label: string;
  } | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newEmojiName, setNewEmojiName] = useState('');
  const [newEmojiPreviewUrl, setNewEmojiPreviewUrl] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const filteredCustom = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customEmojis;
    return customEmojis.filter((e) => e.name.toLowerCase().includes(q));
  }, [customEmojis, query]);

  const filteredStandard = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return EMOJI_CATEGORIES.flatMap((c) => c.items).filter((item) =>
        item.keywords.toLowerCase().includes(q)
      );
    }
    if (activeCat === 'custom') return [];
    return (
      EMOJI_CATEGORIES.find((c) => c.id === activeCat)?.items ??
      EMOJI_CATEGORIES[0].items
    );
  }, [query, activeCat]);

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1_500_000) {
      setUploadError('Файл слишком большой (макс. 1.5 МБ)');
      return;
    }
    try {
      const dataUrl = await fileToResizedEmojiDataUrl(file);
      setNewEmojiPreviewUrl(dataUrl);
      if (!newEmojiName.trim()) {
        const stem = file.name.replace(/\.[^.]+$/, '').replace(/[^a-z0-9а-яё_-]/gi, '_');
        setNewEmojiName(stem.slice(0, 20) || 'custom_emoji');
      }
      setUploadError(null);
    } catch {
      setUploadError('Не удалось прочитать изображение');
    }
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCustomEmoji || !newEmojiName.trim() || !newEmojiPreviewUrl) return;
    onAddCustomEmoji(newEmojiName, newEmojiPreviewUrl);
    setNewEmojiName('');
    setNewEmojiPreviewUrl('');
    setShowAddForm(false);
    setActiveCat('custom');
  };

  const categoryTabs = [
    { id: 'custom', label: 'Сервера', badge: customEmojis.length },
    ...EMOJI_CATEGORIES.map((c) => ({ id: c.id, label: c.label, badge: null as number | null })),
  ];

  return (
    <div
      ref={rootRef}
      onClick={(e) => e.stopPropagation()}
      className="w-[388px] max-w-[94vw] rounded-xl border shadow-2xl overflow-hidden text-xs z-50 flex flex-col"
      style={{
        position: fixedPosition ? 'fixed' : 'relative',
        top: fixedPosition ? `${fixedPosition.top}px` : undefined,
        left: fixedPosition ? `${fixedPosition.left}px` : undefined,
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Search + Add Custom Header */}
      <div
        className="p-2.5 border-b flex items-center gap-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="relative flex-1">
          <Search
            className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск эмодзи или :тега:..."
            autoFocus
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
        {onAddCustomEmoji && (
          <button
            type="button"
            onClick={() => {
              setActiveCat('custom');
              setShowAddForm((v) => !v);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold text-white shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--accent)' }}
            title="Добавить свой эмодзи сервера"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Свой</span>
          </button>
        )}
      </div>

      {/* Category Switcher Tabs */}
      {!query.trim() && (
        <div
          className="flex items-center border-b px-1.5 pt-1.5 gap-0.5 overflow-x-auto"
          style={{
            backgroundColor: 'var(--bg-sidebar)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {categoryTabs.map((cat) => {
            const active = activeCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCat(cat.id)}
                className="px-2 py-1.5 rounded-t-lg text-[11px] font-medium whitespace-nowrap cursor-pointer inline-flex items-center gap-1 transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent',
                }}
              >
                {cat.id === 'custom' && <Sparkles className="w-3 h-3 text-amber-400" />}
                <span>{cat.label}</span>
                {cat.badge !== null && (
                  <span className="text-[10px] opacity-70 font-mono">
                    {cat.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Optional Add Custom Emoji Inline Drawer */}
      {showAddForm && onAddCustomEmoji && (
        <form
          onSubmit={handleSaveCustom}
          className="p-3 border-b space-y-2.5"
          style={{
            backgroundColor: 'var(--bg-main)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between font-semibold">
            <span>Добавить свой эмодзи (PNG / GIF / SVG)</span>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="cursor-pointer opacity-70 hover:opacity-100"
              aria-label="Закрыть добавление эмодзи"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              className="hidden"
              onChange={handlePickImage}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
              }}
              title="Выбрать картинку"
            >
              {newEmojiPreviewUrl ? (
                <img
                  src={newEmojiPreviewUrl}
                  alt="preview"
                  className="w-8 h-8 object-contain"
                />
              ) : (
                <Upload className="w-4 h-4 opacity-70" />
              )}
            </button>
            <input
              type="text"
              value={newEmojiName}
              onChange={(e) => setNewEmojiName(e.target.value)}
              placeholder="Имя (например, gator_gg)"
              className="flex-1 px-2.5 py-1.5 rounded-lg border font-mono text-[11px]"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
              }}
            />
            <button
              type="submit"
              disabled={!newEmojiName.trim() || !newEmojiPreviewUrl}
              className="px-3 py-1.5 rounded-lg font-semibold text-white disabled:opacity-40 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Ок
            </button>
          </div>
          {uploadError && <div className="text-[11px] text-rose-400">{uploadError}</div>}
        </form>
      )}

      {/* Main Emoji Grid */}
      <div className="p-2.5 h-56 overflow-y-auto space-y-3">
        {(activeCat === 'custom' || query.trim()) && filteredCustom.length > 0 && (
          <div className="space-y-1.5">
            <div
              className="text-[10px] font-semibold uppercase tracking-wider px-1"
              style={{ color: 'var(--text-muted)' }}
            >
              Кастомные эмодзи сервера
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {filteredCustom.map((ce) => (
                <div key={ce.id} className="relative group/ce">
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(`:${ce.name}:`);
                      onClose();
                    }}
                    onMouseEnter={() =>
                      setHoveredPreview({
                        isCustom: true,
                        value: ce.imageDataUrl,
                        label: `:${ce.name}: · добавил ${ce.addedBy}`,
                      })
                    }
                    className="w-full h-10 rounded-lg flex items-center justify-center transition-transform hover:scale-110 hover:bg-white/10 cursor-pointer"
                    title={`:${ce.name}:`}
                    aria-label={`:${ce.name}:`}
                  >
                    <img
                      src={ce.imageDataUrl}
                      alt={ce.name}
                      className="w-7 h-7 object-contain"
                    />
                  </button>
                  {onRemoveCustomEmoji && ce.addedBy !== 'Система' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveCustomEmoji(ce.id);
                      }}
                      className="opacity-0 group-hover/ce:opacity-100 absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                      title="Удалить кастомный эмодзи"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {(activeCat !== 'custom' || query.trim()) && filteredStandard.length > 0 && (
          <div className="space-y-1.5">
            {query.trim() && (
              <div
                className="text-[10px] font-semibold uppercase tracking-wider px-1"
                style={{ color: 'var(--text-muted)' }}
              >
                Стандартные эмодзи
              </div>
            )}
            <div className="grid grid-cols-8 gap-1">
              {filteredStandard.map((item) => (
                <button
                  key={item.char}
                  type="button"
                  onClick={() => {
                    onSelect(item.char);
                    onClose();
                  }}
                  onMouseEnter={() =>
                    setHoveredPreview({
                      isCustom: false,
                      value: item.char,
                      label: item.keywords,
                    })
                  }
                  className="h-9 rounded-lg text-[20px] leading-none flex items-center justify-center transition-transform hover:scale-115 hover:bg-white/10 cursor-pointer"
                  title={item.keywords}
                >
                  {item.char}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeCat === 'custom' && !query.trim() && filteredCustom.length === 0 && (
          <div className="py-8 text-center space-y-2" style={{ color: 'var(--text-muted)' }}>
            <p>Пока нет кастомных эмодзи.</p>
            {onAddCustomEmoji && (
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="px-3 py-1.5 rounded-lg font-medium text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Загрузить первый эмодзи
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Inspector Footer (Discord style) */}
      <div
        className="px-3 py-2 border-t flex items-center gap-2.5 h-10 shrink-0"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {hoveredPreview ? (
          <>
            {hoveredPreview.isCustom ? (
              <img
                src={hoveredPreview.value}
                alt=""
                className="w-6 h-6 object-contain shrink-0"
              />
            ) : (
              <span className="text-xl leading-none shrink-0">{hoveredPreview.value}</span>
            )}
            <span className="truncate font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {hoveredPreview.label}
            </span>
          </>
        ) : (
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Наведите на эмодзи или нажмите «+ Свой» для загрузки
          </span>
        )}
      </div>
    </div>
  );
};
