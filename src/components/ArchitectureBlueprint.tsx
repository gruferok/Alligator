import React, { useState } from 'react';
import { Monitor, Network, Shield, Mic, HardDrive, Package } from 'lucide-react';
import {
  ARCHITECTURE_BLUEPRINT,
  LOCAL_TOPOLOGY_SCENARIOS,
} from '../data/reviewData';

const LAYER_ICONS: Record<string, React.ReactNode> = {
  'p2p-discovery-transport': <Network className="w-4 h-4 text-[#14532D]" />,
  'local-sync-storage': <HardDrive className="w-4 h-4 text-[#14532D]" />,
  'local-auth-permissions': <Shield className="w-4 h-4 text-[#14532D]" />,
  'local-voice-video': <Mic className="w-4 h-4 text-[#14532D]" />,
  'local-files-search': <Monitor className="w-4 h-4 text-[#14532D]" />,
  'desktop-packaging': <Package className="w-4 h-4 text-[#14532D]" />,
};

export const ArchitectureBlueprint: React.FC = () => {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    LOCAL_TOPOLOGY_SCENARIOS[0].id
  );

  const activeScenario =
    LOCAL_TOPOLOGY_SCENARIOS.find((s) => s.id === selectedScenarioId) ??
    LOCAL_TOPOLOGY_SCENARIOS[0];

  return (
    <div className="space-y-12">
      {/* Header */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B] font-medium">
          <span>Синтез этапов 1–6</span>
          <span aria-hidden="true">·</span>
          <span>Без единого центрального сервера</span>
          <span aria-hidden="true">·</span>
          <span>Несколько ПК</span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#18181B]">
          Архитектура локальной multi-PC версии без сервера связи
        </h1>

        <p className="text-base text-[#3F3F46] leading-relaxed max-w-3xl">
          Развёртывание на нескольких ПК без выделенного сервера требует перестройки
          классической серверной схемы (Centrifugo + NATS + Postgres + LiveKit). Опора на
          изученные в Alligator проекты — в первую очередь Quiet, Tuwunel, OpenMLS,
          pion/webrtc, Meilisearch (milli), Cinny и Tauri — позволяет собрать удобное
          desktop-приложение с нулевой настройкой.
        </p>
      </section>

      {/* Interactive Scenario Selector */}
      <section className="bg-white border border-[#E4E2DC] rounded-xl p-6 space-y-6">
        <div className="space-y-1">
          <h2 className="font-serif text-xl font-semibold text-[#18181B]">
            Выбор топологии под сценарий использования
          </h2>
          <p className="text-sm text-[#52525B]">
            Выберите, как именно расположены ПК — архитектура адаптирует транспорт и
            голосовой канал автоматически.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {LOCAL_TOPOLOGY_SCENARIOS.map((sc) => {
            const active = sc.id === activeScenario.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => setSelectedScenarioId(sc.id)}
                className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors text-left cursor-pointer ${
                  active
                    ? 'bg-[#14532D] text-white border-[#14532D]'
                    : 'bg-[#FAFAF8] text-[#18181B] border-[#E4E2DC] hover:bg-[#F3F2EE]'
                }`}
              >
                {sc.label}
              </button>
            );
          })}
        </div>

        <dl className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2 border-t border-[#ECEAE4] text-sm">
          <div className="space-y-1">
            <dt className="text-xs font-semibold text-[#52525B]">Масштаб и сеть</dt>
            <dd className="text-[#18181B] font-medium tabular-nums">
              {activeScenario.pcCount} — {activeScenario.network}
            </dd>
          </div>
          <div className="space-y-1">
            <dt className="text-xs font-semibold text-[#52525B]">Обнаружение узлов</dt>
            <dd className="text-[#3F3F46]">{activeScenario.discovery}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-xs font-semibold text-[#52525B]">Сообщения и база</dt>
            <dd className="text-[#3F3F46]">{activeScenario.messagingSync}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-xs font-semibold text-[#52525B]">Голос и видео</dt>
            <dd className="text-[#3F3F46]">{activeScenario.voiceStrategy}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-xs font-semibold text-[#52525B]">Если часть ПК выключена</dt>
            <dd className="text-[#3F3F46]">{activeScenario.offlineBehavior}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-xs font-semibold text-[#14532D]">Инженерный вердикт</dt>
            <dd className="text-[#18181B] font-medium">{activeScenario.verdict}</dd>
          </div>
        </dl>
      </section>

      {/* 6 Subsystem Layers */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
            Разбор подсистем: локальный выбор vs серверный аналог
          </h2>
          <p className="text-sm text-[#52525B]">
            Как именно адаптируется каждая подсистема из исследований Alligator, чтобы на ПК
            пользователей не пришлось ставить базы данных и серверы вручную.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {ARCHITECTURE_BLUEPRINT.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-[#E4E2DC] rounded-xl p-6 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#14532D]">
                    {LAYER_ICONS[item.id]}
                    <span>{item.layer}</span>
                  </div>
                  <span className="text-xs font-mono text-[#52525B]">
                    {item.supportingRepos.join(' · ')}
                  </span>
                </div>

                <h3 className="text-lg font-semibold text-[#18181B] leading-snug">
                  {item.localChoice}
                </h3>

                <div className="text-xs text-[#52525B]">
                  Вместо серверного варианта:{' '}
                  <span className="font-mono text-[#3F3F46]">
                    {item.centralizedEquivalent}
                  </span>
                </div>

                <p className="text-sm text-[#3F3F46] leading-relaxed">{item.rationale}</p>
              </div>

              <div className="space-y-3 pt-3 border-t border-[#ECEAE4] text-sm">
                <div>
                  <span className="font-semibold text-[#14532D]">Удобство для ПК: </span>
                  <span className="text-[#3F3F46]">{item.convenienceRule}</span>
                </div>
                {item.openRisks.map((risk, idx) => (
                  <div key={idx} className="text-xs text-[#92400E]">
                    <span className="font-semibold">Риск / нюанс: </span>
                    {risk}
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
