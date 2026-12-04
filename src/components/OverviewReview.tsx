import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, AlertTriangle, Info, FileText } from 'lucide-react';
import {
  AUDIT_FINDINGS,
  STAGE_AUDITS,
  NEXT_ACTIONS,
  type ReviewSeverity,
} from '../data/reviewData';
import { DOCS_INDEX } from '../data/docsIndex';

interface OverviewReviewProps {
  onOpenDoc: (docId: string) => void;
  onNavigateTab: (tab: 'overview' | 'catalog' | 'architecture' | 'docs') => void;
}

const SEVERITY_LABEL: Record<ReviewSeverity, { text: string; color: string }> = {
  critical: { text: 'Критичное замечание', color: 'text-[#991B1B]' },
  moderate: { text: 'Существенный пробел', color: 'text-[#92400E]' },
  minor: { text: 'Редакционная правка', color: 'text-[#52525B]' },
};

export const OverviewReview: React.FC<OverviewReviewProps> = ({
  onOpenDoc,
  onNavigateTab,
}) => {
  const [severityFilter, setSeverityFilter] = useState<'all' | ReviewSeverity>('all');
  const [completedActions, setCompletedActions] = useState<Record<string, boolean>>({});

  const totalLines = DOCS_INDEX.reduce((acc, doc) => acc + doc.lineCount, 0);
  const filteredFindings =
    severityFilter === 'all'
      ? AUDIT_FINDINGS
      : AUDIT_FINDINGS.filter((f) => f.severity === severityFilter);

  const toggleAction = (id: string) => {
    setCompletedActions((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-14">
      {/* Hero / Editorial Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2">
        <div className="lg:col-span-8 space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B] font-medium">
            <span>Аудит репозитория gruferok/Alligator</span>
            <span aria-hidden="true">·</span>
            <span>Этапы 1–6</span>
            <span aria-hidden="true">·</span>
            <span>Адаптация под локальную multi-PC сборку</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] leading-[1.15] font-semibold text-[#18181B] tracking-tight">
            Ревью наработок Alligator и стратегия локальной сети без единого сервера
          </h1>

          <p className="text-base sm:text-[17px] leading-relaxed text-[#3F3F46] max-w-2xl">
            За шесть этапов в репозитории собраны исследования 30 open-source проектов — от
            клиентов и WebRTC-серверов до P2P-протоколов и поиска. Главный итог ревью:
            высокая техническая ценность Этапов 4–6 (Quiet, Tuwunel, OpenMLS, Tauri,
            Meilisearch) сочетается с обзорностью Этапов 1–3 и выраженным перекосом в
            серверные брокеры, который нужно переосмыслить для запуска на нескольких ПК без
            центрального узла.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => onNavigateTab('architecture')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Архитектура для нескольких ПК</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('catalog')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#18181B] bg-white border border-[#D4D4D8] rounded-lg hover:bg-[#F3F2EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Каталог 30 репозиториев</span>
            </button>
          </div>
        </div>

        {/* Clean Unboxed KPI Column */}
        <div className="lg:col-span-4 bg-white border border-[#E4E2DC] rounded-xl p-6 space-y-5">
          <h2 className="text-sm font-semibold text-[#18181B]">
            Сводка массива документации
          </h2>
          <dl className="divide-y divide-[#ECEAE4] text-sm">
            <div className="py-3 flex items-baseline justify-between gap-4">
              <dt className="text-[#52525B]">Изучено репозиториев</dt>
              <dd className="font-mono font-semibold text-lg text-[#18181B] tabular-nums">
                30
              </dd>
            </div>
            <div className="py-3 flex items-baseline justify-between gap-4">
              <dt className="text-[#52525B]">Этапов с разбором кода</dt>
              <dd className="font-mono font-semibold text-lg text-[#14532D] tabular-nums">
                3 из 6
              </dd>
            </div>
            <div className="py-3 flex items-baseline justify-between gap-4">
              <dt className="text-[#52525B]">Файлов в базе знаний</dt>
              <dd className="font-mono font-semibold text-lg text-[#18181B] tabular-nums">
                {DOCS_INDEX.length}
              </dd>
            </div>
            <div className="pt-3 flex items-baseline justify-between gap-4">
              <dt className="text-[#52525B]">Строк в документах</dt>
              <dd className="font-mono font-semibold text-lg text-[#18181B] tabular-nums">
                {totalLines.toLocaleString('ru-RU')}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <hr className="border-[#E4E2DC]" />

      {/* Findings & Gaps */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
              01. Выявленные пробелы и противоречия
            </h2>
            <p className="text-sm text-[#52525B]">
              Что мешает прямому переходу к разработке, особенно с учётом работы без единого
              сервера.
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 bg-[#F3F2EE] border border-[#E4E2DC] rounded-lg self-start"
            role="group"
            aria-label="Фильтр замечаний по критичности"
          >
            {(
              [
                { key: 'all', label: 'Все' },
                { key: 'critical', label: 'Критичные' },
                { key: 'moderate', label: 'Средние' },
                { key: 'minor', label: 'Редактура' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSeverityFilter(opt.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  severityFilter === opt.key
                    ? 'bg-white text-[#18181B] shadow-xs'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredFindings.map((finding) => {
            const sev = SEVERITY_LABEL[finding.severity];
            return (
              <article
                key={finding.id}
                className="bg-white border border-[#E4E2DC] rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`inline-flex items-center gap-1.5 font-semibold ${sev.color}`}>
                      {finding.severity === 'critical' ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <Info className="w-3.5 h-3.5" />
                      )}
                      {sev.text}
                    </span>
                    <span aria-hidden="true" className="text-[#A1A1AA]">
                      ·
                    </span>
                    <span className="font-mono text-[#52525B]">{finding.scope}</span>
                  </div>

                  <h3 className="text-base font-semibold text-[#18181B] leading-snug">
                    {finding.title}
                  </h3>

                  <p className="text-sm text-[#3F3F46] leading-relaxed">
                    {finding.observation}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#ECEAE4] text-sm">
                  <span className="font-semibold text-[#14532D]">Рекомендация: </span>
                  <span className="text-[#3F3F46]">{finding.recommendation}</span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <hr className="border-[#E4E2DC]" />

      {/* Stage-by-Stage Audit */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
            02. Оценка глубины по этапам 1–6
          </h2>
          <p className="text-sm text-[#52525B]">
            Сравнение качества сохранённых материалов и их применимости для локальной P2P-версии.
          </p>
        </div>

        <div className="bg-white border border-[#E4E2DC] rounded-xl divide-y divide-[#ECEAE4]">
          {STAGE_AUDITS.map((stage) => (
            <div
              key={stage.stage}
              className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              <div className="lg:col-span-4 space-y-2">
                <div className="flex items-center gap-2 text-xs text-[#52525B]">
                  <span className="font-mono font-semibold text-[#18181B] tabular-nums">
                    Этап {stage.stage}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{stage.repoCount} репозиториев</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      stage.detailQuality === 'Уровень исходного кода'
                        ? 'text-[#14532D] font-semibold'
                        : 'text-[#92400E] font-medium'
                    }
                  >
                    {stage.detailQuality}
                  </span>
                </div>

                <h3 className="text-lg font-semibold text-[#18181B]">{stage.title}</h3>
                <p className="text-xs text-[#52525B] font-mono">{stage.detailNote}</p>

                <button
                  type="button"
                  onClick={() => onOpenDoc(stage.docId)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline pt-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Открыть исходный отчёт</span>
                </button>
              </div>

              <div className="lg:col-span-4 space-y-2">
                <h4 className="text-xs font-semibold text-[#18181B]">Сильные наработки</h4>
                <ul className="space-y-1.5 text-sm text-[#3F3F46]">
                  {stage.strengths.map((item, idx) => (
                    <li key={idx} className="leading-relaxed">
                      • {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-4 space-y-2">
                <h4 className="text-xs font-semibold text-[#18181B]">Пробелы и оговорки</h4>
                <ul className="space-y-1.5 text-sm text-[#52525B]">
                  {stage.gaps.map((item, idx) => (
                    <li key={idx} className="leading-relaxed">
                      • {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>

      <hr className="border-[#E4E2DC]" />

      {/* Actionable Checklist */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
            03. План ближайших шагов перед кодом
          </h2>
          <p className="text-sm text-[#52525B]">
            Интерактивный чеклист закрытия рисков до начала реализации локальной multi-PC версии.
          </p>
        </div>

        <div className="bg-white border border-[#E4E2DC] rounded-xl divide-y divide-[#ECEAE4]">
          {NEXT_ACTIONS.map((act) => {
            const done = !!completedActions[act.id];
            return (
              <div
                key={act.id}
                className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() => toggleAction(act.id)}
                    aria-label={`Отметить задачу ${act.title}`}
                    className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      done
                        ? 'bg-[#14532D] border-[#14532D] text-white'
                        : 'bg-white border-[#D4D4D8] text-transparent hover:border-[#14532D]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </button>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
                      <span className="font-mono font-semibold text-[#18181B]">
                        {act.priority}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{act.ownerArea}</span>
                    </div>
                    <h3
                      className={`text-sm font-semibold ${
                        done ? 'line-through text-[#71717A]' : 'text-[#18181B]'
                      }`}
                    >
                      {act.title}
                    </h3>
                    <p className="text-sm text-[#52525B] leading-relaxed">
                      {act.description}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0 pl-8 sm:pl-0">
                  {act.relatedDocs.map((docId) => (
                    <button
                      key={docId}
                      type="button"
                      onClick={() => onOpenDoc(docId)}
                      className="text-xs font-mono text-[#14532D] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      {docId}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
