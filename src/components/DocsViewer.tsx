import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { DOCS_INDEX } from '../data/docsIndex';

interface DocsViewerProps {
  activeDocId: string;
  onSelectDoc: (docId: string) => void;
}

export const DocsViewer: React.FC<DocsViewerProps> = ({ activeDocId, onSelectDoc }) => {
  const activeDoc =
    DOCS_INDEX.find((d) => d.id === activeDocId) ?? DOCS_INDEX[0];

  const headings = useMemo(() => {
    return activeDoc.content
      .split('\n')
      .filter((line) => /^#{1,3}\s+/.test(line))
      .map((line) => {
        const match = line.match(/^(#{1,3})\s+(.*)$/);
        return {
          level: match ? match[1].length : 2,
          text: match ? match[2].trim() : line,
        };
      });
  }, [activeDoc]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Document List */}
      <aside className="lg:col-span-3 bg-white border border-[#E4E2DC] rounded-xl overflow-hidden lg:sticky lg:top-24">
        <div className="px-4 py-3 border-b border-[#ECEAE4] text-xs font-semibold text-[#18181B]">
          Исходные файлы репозитория
        </div>
        <nav className="divide-y divide-[#ECEAE4]" aria-label="Список документов">
          {DOCS_INDEX.map((doc) => {
            const isActive = doc.id === activeDoc.id;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => onSelectDoc(doc.id)}
                className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                  isActive ? 'bg-[#14532D]/[0.06]' : 'hover:bg-[#FAFAF8]'
                }`}
              >
                <div className="text-xs font-mono text-[#52525B] truncate">
                  {doc.path}
                </div>
                <div
                  className={`text-sm font-medium mt-0.5 leading-snug ${
                    isActive ? 'text-[#14532D] font-semibold' : 'text-[#18181B]'
                  }`}
                >
                  {doc.title}
                </div>
                <div className="text-[11px] text-[#71717A] mt-1 tabular-nums">
                  {doc.lineCount} строк · {doc.wordCount} слов
                </div>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Center Markdown Content */}
      <article className="lg:col-span-6 bg-white border border-[#E4E2DC] rounded-xl p-6 sm:p-8 min-w-0">
        <div className="pb-4 mb-6 border-b border-[#ECEAE4] flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
          <span className="font-mono">{activeDoc.path}</span>
          <span className="tabular-nums">
            {activeDoc.lineCount} строк · {activeDoc.wordCount} слов
          </span>
        </div>

        <div className="prose-alligator space-y-4 text-[15px] leading-relaxed text-[#27272A]">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1: ({ children }) => (
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#18181B] pb-2 border-b border-[#ECEAE4]">
                  {children}
                </h1>
              ),
              h2: ({ children }) => (
                <h2 className="font-serif text-xl font-semibold text-[#18181B] pt-5">
                  {children}
                </h2>
              ),
              h3: ({ children }) => (
                <h3 className="text-base font-semibold text-[#18181B] pt-3">
                  {children}
                </h3>
              ),
              p: ({ children }) => <p className="leading-relaxed">{children}</p>,
              ul: ({ children }) => (
                <ul className="list-disc pl-5 space-y-1.5">{children}</ul>
              ),
              ol: ({ children }) => (
                <ol className="list-decimal pl-5 space-y-1.5">{children}</ol>
              ),
              li: ({ children }) => <li className="leading-relaxed">{children}</li>,
              code: ({ children }) => (
                <code className="font-mono text-[13px] bg-[#F3F2EE] text-[#18181B] px-1.5 py-0.5 rounded">
                  {children}
                </code>
              ),
              pre: ({ children }) => (
                <pre className="font-mono text-xs bg-[#F3F2EE] border border-[#E4E2DC] rounded-lg p-4 overflow-x-auto">
                  {children}
                </pre>
              ),
              table: ({ children }) => (
                <div className="overflow-x-auto border border-[#E4E2DC] rounded-lg my-4">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    {children}
                  </table>
                </div>
              ),
              thead: ({ children }) => (
                <thead className="bg-[#F3F2EE] text-[#18181B] border-b border-[#E4E2DC]">
                  {children}
                </thead>
              ),
              th: ({ children }) => (
                <th className="px-3 py-2.5 font-semibold">{children}</th>
              ),
              td: ({ children }) => (
                <td className="px-3 py-2 border-t border-[#ECEAE4] align-top">
                  {children}
                </td>
              ),
              blockquote: ({ children }) => (
                <blockquote className="p-4 bg-[#FAFAF8] border border-[#E4E2DC] rounded-lg text-sm text-[#52525B]">
                  {children}
                </blockquote>
              ),
              a: ({ href, children }) => {
                const matchedDoc = DOCS_INDEX.find(
                  (d) => href && d.path.endsWith(href.replace(/^\.\//, ''))
                );
                if (matchedDoc) {
                  return (
                    <button
                      type="button"
                      onClick={() => onSelectDoc(matchedDoc.id)}
                      className="text-[#14532D] font-medium underline cursor-pointer"
                    >
                      {children}
                    </button>
                  );
                }
                return (
                  <span className="text-[#14532D] underline">{children}</span>
                );
              },
            }}
          >
            {activeDoc.content}
          </ReactMarkdown>
        </div>
      </article>

      {/* Right Outline Sidebar */}
      <aside className="lg:col-span-3 bg-white border border-[#E4E2DC] rounded-xl p-5 space-y-3 lg:sticky lg:top-24">
        <div className="text-xs font-semibold text-[#18181B]">
          Оглавление документа
        </div>
        <ul className="space-y-1.5 text-xs text-[#52525B] max-h-[65vh] overflow-y-auto">
          {headings.map((h, i) => (
            <li
              key={i}
              className={
                h.level === 1
                  ? 'font-semibold text-[#18181B]'
                  : h.level === 2
                    ? 'pl-2 font-medium text-[#3F3F46]'
                    : 'pl-4 text-[#71717A]'
              }
            >
              {h.text}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
};
