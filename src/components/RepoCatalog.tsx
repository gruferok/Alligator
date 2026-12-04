import React, { useMemo, useState } from 'react';
import { Search, FileCode2 } from 'lucide-react';
import { STUDIED_REPOS, type StudiedRepo } from '../data/reviewData';

interface RepoCatalogProps {
  onOpenStageDoc: (stage: number) => void;
}

const CATEGORIES = [
  'Все категории',
  'Discord-analog клиенты',
  'Командные чаты',
  'RTC / Voice',
  'Бэкенд-брокеры',
  'Криптография / E2EE',
  'P2P / Федерация',
  'Поиск / Desktop / Плагины',
] as const;

export const RepoCatalog: React.FC<RepoCatalogProps> = ({ onOpenStageDoc }) => {
  const [stageFilter, setStageFilter] = useState<number | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('Все категории');
  const [query, setQuery] = useState('');
  const [selectedRepo, setSelectedRepo] = useState<StudiedRepo>(
    STUDIED_REPOS.find((r) => r.id === 'quiet') ?? STUDIED_REPOS[0]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STUDIED_REPOS.filter((repo) => {
      if (stageFilter !== 'all' && repo.stage !== stageFilter) return false;
      if (categoryFilter !== 'Все категории' && repo.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        repo.name.toLowerCase().includes(q) ||
        repo.stack.toLowerCase().includes(q) ||
        repo.summary.toLowerCase().includes(q) ||
        repo.discordTakeaway.toLowerCase().includes(q) ||
        repo.keyArtifacts.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [stageFilter, categoryFilter, query]);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-serif text-3xl font-semibold text-[#18181B]">
          Каталог 30 изученных репозиториев
        </h1>
        <p className="text-sm text-[#52525B] max-w-2xl">
          Полная матрица проектов из Этапов 1–6: языковые стеки, размеры клонов, ключевые
          файлы исходного кода и выводы для локальной бессерверной версии.
        </p>
      </div>

      {/* Filter Controls */}
      <div className="bg-white border border-[#E4E2DC] rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3F2EE] rounded-lg">
            <button
              type="button"
              onClick={() => setStageFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                stageFilter === 'all'
                  ? 'bg-white text-[#18181B] shadow-xs'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              Все этапы
            </button>
            {[1, 2, 3, 4, 5, 6].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                  stageFilter === st
                    ? 'bg-white text-[#18181B] shadow-xs'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                Этап {st}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Фильтр по категории"
              className="px-3 py-2 text-xs font-medium bg-white border border-[#D4D4D8] rounded-lg text-[#18181B] focus:outline-none focus:border-[#14532D]"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Фильтр по названию, стеку или файлу..."
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-xs bg-white border border-[#D4D4D8] rounded-lg text-[#18181B] placeholder:text-[#71717A] focus:outline-none focus:border-[#14532D]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E4E2DC] rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-[#ECEAE4] flex items-center justify-between text-xs text-[#52525B]">
            <span>
              Найдено проектов:{' '}
              <strong className="font-mono text-[#18181B] tabular-nums">
                {filtered.length}
              </strong>
            </span>
            <span>Нажмите на строку для разбора</span>
          </div>

          {filtered.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#18181B]">
                Нет проектов, подходящих под фильтр
              </p>
              <button
                type="button"
                onClick={() => {
                  setStageFilter('all');
                  setCategoryFilter('Все категории');
                  setQuery('');
                }}
                className="text-xs font-medium text-[#14532D] hover:underline cursor-pointer"
              >
                Сбросить фильтры
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#ECEAE4]">
              {filtered.map((repo) => {
                const isSelected = selectedRepo.id === repo.id;
                return (
                  <button
                    key={repo.id}
                    type="button"
                    onClick={() => setSelectedRepo(repo)}
                    className={`w-full text-left px-5 py-3.5 transition-colors flex items-start justify-between gap-4 cursor-pointer ${
                      isSelected ? 'bg-[#14532D]/[0.05]' : 'hover:bg-[#FAFAF8]'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
                        <span className="font-mono tabular-nums">Этап {repo.stage}</span>
                        <span aria-hidden="true">·</span>
                        <span>{repo.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            repo.detailDepth === 'high'
                              ? 'text-[#14532D] font-medium'
                              : 'text-[#71717A]'
                          }
                        >
                          {repo.detailDepth === 'high' ? 'Код изучен' : 'Обзор'}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#18181B] truncate">
                        {repo.name}
                      </div>
                      <div className="text-xs text-[#52525B] truncate">{repo.stack}</div>
                    </div>

                    <span className="font-mono text-xs text-[#52525B] tabular-nums shrink-0 pt-1">
                      {repo.cloneSize}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Detail Card */}
        <aside className="lg:col-span-5 bg-white border border-[#E4E2DC] rounded-xl p-6 space-y-5 lg:sticky lg:top-24">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
              <span className="font-mono tabular-nums">Этап {selectedRepo.stage}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedRepo.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{selectedRepo.cloneSize}</span>
            </div>

            <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
              {selectedRepo.name}
            </h2>
            <p className="text-xs font-mono text-[#52525B]">{selectedRepo.stack}</p>
          </div>

          <p className="text-sm leading-relaxed text-[#3F3F46]">{selectedRepo.summary}</p>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#18181B] flex items-center gap-1.5">
              <FileCode2 className="w-3.5 h-3.5 text-[#52525B]" />
              <span>Ключевые файлы, структуры и механизмы</span>
            </h3>
            <ul className="space-y-1.5 text-xs font-mono text-[#3F3F46] bg-[#FAFAF8] border border-[#ECEAE4] rounded-lg p-3.5">
              {selectedRepo.keyArtifacts.map((art, i) => (
                <li key={i}>{art}</li>
              ))}
            </ul>
          </div>

          <div className="pt-3 border-t border-[#ECEAE4] space-y-1.5">
            <h3 className="text-xs font-semibold text-[#14532D]">
              Применимость к локальной версии
            </h3>
            <p className="text-sm text-[#18181B] leading-relaxed">
              {selectedRepo.discordTakeaway}
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onOpenStageDoc(selectedRepo.stage)}
              className="px-4 py-2 text-xs font-medium text-[#14532D] border border-[#14532D]/30 rounded-lg hover:bg-[#14532D]/5 transition-colors cursor-pointer"
            >
              Читать отчёт Этапа {selectedRepo.stage}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
