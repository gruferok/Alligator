import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, FileText, FolderGit2 } from 'lucide-react';
import { DOCS_INDEX } from '../data/docsIndex';
import { STUDIED_REPOS } from '../data/reviewData';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectDoc: (docId: string) => void;
  onSelectRepoStage: (stage: number) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectDoc,
  onSelectRepoStage,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        repos: STUDIED_REPOS.slice(0, 5),
        docs: DOCS_INDEX.slice(0, 4).map((d) => ({ doc: d, snippet: d.subtitle })),
      };
    }

    const repoMatches = STUDIED_REPOS.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.stack.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.keyArtifacts.some((a) => a.toLowerCase().includes(q))
    ).slice(0, 6);

    const docMatches = DOCS_INDEX.flatMap((doc) => {
      const idx = doc.content.toLowerCase().indexOf(q);
      if (idx === -1 && !doc.title.toLowerCase().includes(q)) return [];
      const start = Math.max(0, idx - 45);
      const end = Math.min(doc.content.length, idx + q.length + 85);
      const snippet =
        idx === -1
          ? doc.subtitle
          : `...${doc.content.slice(start, end).replace(/\s+/g, ' ')}...`;
      return [{ doc, snippet }];
    }).slice(0, 6);

    return { repos: repoMatches, docs: docMatches };
  }, [query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-16 px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Поиск по документам и репозиториям"
    >
      <div
        className="w-full max-w-2xl border rounded-xl shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 px-4 py-3 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search
            className="w-4 h-4 shrink-0"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по 30 проектам, файлам и отчётам (например, TreeKEM, OrbitDB, Tauri)..."
            className="w-full text-sm bg-transparent focus:outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть поиск"
            className="p-1 rounded cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className="max-h-[65vh] overflow-y-auto divide-y"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {results.repos.length > 0 && (
            <div className="p-3 space-y-1">
              <div
                className="px-2 py-1 text-[11px] font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                Изученные проекты
              </div>
              {results.repos.map((repo) => (
                <button
                  key={repo.id}
                  type="button"
                  onClick={() => {
                    onSelectRepoStage(repo.stage);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg flex items-start gap-3 transition-colors cursor-pointer"
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <FolderGit2
                    className="w-4 h-4 mt-0.5 shrink-0"
                    style={{ color: 'var(--accent)' }}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">
                      {repo.name}{' '}
                      <span
                        className="text-xs font-normal"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        · Этап {repo.stage} · {repo.stack}
                      </span>
                    </div>
                    <div
                      className="text-xs truncate"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {repo.discordTakeaway}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {results.docs.length > 0 && (
            <div className="p-3 space-y-1">
              <div
                className="px-2 py-1 text-[11px] font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                Документы базы знаний
              </div>
              {results.docs.map(({ doc, snippet }) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    onSelectDoc(doc.id);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg flex items-start gap-3 transition-colors cursor-pointer"
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <FileText
                    className="w-4 h-4 mt-0.5 shrink-0"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">
                      {doc.title}{' '}
                      <span
                        className="text-xs font-mono font-normal"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {doc.path}
                      </span>
                    </div>
                    <div
                      className="text-xs line-clamp-2"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {snippet}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {results.repos.length === 0 && results.docs.length === 0 && (
            <div
              className="p-8 text-center text-sm"
              style={{ color: 'var(--text-muted)' }}
            >
              Ничего не найдено по запросу «{query}»
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
