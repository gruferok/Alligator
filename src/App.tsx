import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { DiscordClientShell } from './components/DiscordClientShell';
import { UserSettingsModal } from './components/UserSettingsModal';
import { ServerGovernanceModal } from './components/ServerGovernanceModal';
import { ScreenShareStudio } from './components/ScreenShareStudio';
import { NetworkNatInspector } from './components/NetworkNatInspector';
import { OverviewReview } from './components/OverviewReview';
import { RepoCatalog } from './components/RepoCatalog';
import { ArchitectureBlueprint } from './components/ArchitectureBlueprint';
import { DocsViewer } from './components/DocsViewer';
import { SearchModal } from './components/SearchModal';
import { useP2PMesh } from './hooks/useP2PMesh';
import { GRADIENT_THEME_SWATCHES } from './core/customizationCatalog';
import { isCreatorAccount } from './core/rbac';

type ActiveModule = 'chat' | 'studio' | 'network' | 'knowledge';
type KnowledgeSubTab = 'overview' | 'catalog' | 'architecture' | 'docs';

const STAGE_TO_DOC_ID: Record<number, string> = {
  1: 'stage-1',
  2: 'stage-2',
  3: 'stage-3',
  4: 'stage-4',
  5: 'stage-5',
  6: 'stage-6',
};

export function App() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('chat');
  const [knowledgeSubTab, setKnowledgeSubTab] =
    useState<KnowledgeSubTab>('overview');
  const [activeDocId, setActiveDocId] = useState<string>('docs-readme');
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [govModal, setGovModal] = useState<{
    open: boolean;
    tab: 'roles' | 'channels' | 'rules' | 'bots' | 'media';
    channelId?: string;
  }>({ open: false, tab: 'roles' });

  const mesh = useP2PMesh();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        if (govModal.open) {
          setGovModal((p) => ({ ...p, open: false }));
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (activeModule !== 'chat' && !searchOpen) {
          setActiveModule('chat');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, govModal.open, activeModule, searchOpen]);

  const handleOpenDoc = (docId: string) => {
    setActiveDocId(docId);
    setActiveModule('knowledge');
    setKnowledgeSubTab('docs');
  };

  const handleOpenStageDoc = (stage: number) => {
    handleOpenDoc(STAGE_TO_DOC_ID[stage] ?? 'docs-readme');
  };

  const handleNavigateFromOverview = (
    tab: 'overview' | 'catalog' | 'architecture' | 'docs'
  ) => {
    setActiveModule('knowledge');
    setKnowledgeSubTab(tab);
  };

  const activeGradient = GRADIENT_THEME_SWATCHES.find(
    (g) => g.id === mesh.uiConfig.gradientThemeId
  );
  const isCreator = isCreatorAccount(mesh.governance, mesh.identity?.peerId);

  const { crdtAuthoredMessages, crdtAuthoredChars } = useMemo(() => {
    if (!mesh.identity) return { crdtAuthoredMessages: 0, crdtAuthoredChars: 0 };
    let msgs = 0;
    let chars = 0;
    for (const m of mesh.materializedMessages) {
      if (m.authorPeerId === mesh.identity.peerId && !m.deleted) {
        msgs += 1;
        chars += m.body.length;
      }
    }
    return { crdtAuthoredMessages: msgs, crdtAuthoredChars: chars };
  }, [mesh.materializedMessages, mesh.identity]);

  return (
    <div
      className={`theme-${mesh.uiConfig.theme} h-screen w-screen overflow-hidden relative`}
      style={{
        '--accent': mesh.uiConfig.accentHex,
        filter: `saturate(${mesh.uiConfig.saturationPct}%)${
          mesh.uiConfig.highContrast ? ' contrast(1.12)' : ''
        }`,
      } as CSSProperties}
    >
      {/* Subtle Gradient Color Theme Backdrop */}
      {mesh.uiConfig.gradientBackdropEnabled &&
        activeGradient &&
        activeGradient.clientOverlay !== 'none' && (
          <div
            className="pointer-events-none fixed inset-0 z-20"
            style={{ background: activeGradient.clientOverlay }}
          />
        )}

      <DiscordClientShell
        identity={mesh.identity}
        localRecord={mesh.localRecord}
        wsStatus={mesh.wsStatus}
        spaceId={mesh.spaceId}
        spaceName={mesh.spaceName}
        channels={mesh.channels}
        activeChannelId={mesh.activeChannelId}
        onSelectChannel={(id) => {
          mesh.setActiveChannelId(id);
          setActiveModule('chat');
        }}
        messages={mesh.materializedMessages}
        crdtEntryCount={mesh.crdtEntries.length}
        snapshotEpoch={mesh.snapshot?.epochSeq}
        presence={mesh.presence}
        typingPeers={mesh.typingPeers}
        voiceChannelId={mesh.voiceChannelId}
        micMuted={mesh.micMuted}
        serverMuted={mesh.serverMuted}
        deafened={mesh.deafened}
        isSpeaking={mesh.isSpeaking}
        dspTelemetry={mesh.dspTelemetry}
        onCycleNoiseMode={mesh.cycleNoiseSuppressionMode}
        governance={mesh.governance}
        onUpdateGovernance={mesh.updateGovernance}
        onAcceptRules={mesh.acceptServerRules}
        lastSentAtByChannel={mesh.lastSentAtByChannel}
        adminNotice={mesh.adminNotice}
        onClearAdminNotice={mesh.clearAdminNotice}
        onRunBotCommand={mesh.runBotCommand}
        onAdminVoiceAction={mesh.adminVoiceAction}
        onAdminBlockPeer={mesh.adminBlockPeer}
        onOpenServerSettings={(tab = 'roles', channelId) =>
          setGovModal({ open: true, tab, channelId })
        }
        voiceStatuses={mesh.voiceStatuses}
        onSetVoiceStatus={mesh.setVoiceChannelStatus}
        localVoiceJoinedAtMs={mesh.localVoiceJoinedAtMs}
        acceptedRoomRules={mesh.acceptedRoomRules}
        onAcceptRoomRules={mesh.acceptRoomRules}
        onTriggerSoundboard={mesh.triggerSoundboard}
        onAddCustomEmoji={mesh.addCustomEmoji}
        onRemoveCustomEmoji={mesh.removeCustomEmoji}
        onUpdateUiStatus={(statusKind, customStatus) =>
          mesh.setUiConfig((prev) => ({
            ...prev,
            statusKind,
            ...(customStatus !== undefined ? { customStatus } : {}),
          }))
        }
        streamProfile={mesh.streamProfile}
        localScreenStream={mesh.localScreenStream}
        remoteStreams={mesh.remoteStreams}
        rtcStats={mesh.rtcStats}
        uiConfig={mesh.uiConfig}
        onSendMessage={mesh.sendMessage}
        onEmitTyping={mesh.emitTyping}
        onUploadFile={mesh.uploadFileAttachment}
        onCreateChannel={mesh.createChannel}
        onToggleMute={mesh.toggleMute}
        onToggleDeafen={mesh.toggleDeafen}
        onJoinVoice={mesh.joinVoiceChannel}
        onLeaveVoice={mesh.leaveVoiceChannel}
        onStartScreenShare={() => mesh.startScreenShare()}
        onStopScreenShare={mesh.stopScreenShare}
        onCompactCrdt={mesh.runCompaction}
        onSwitchSpace={(id, name) => {
          mesh.switchSpace(id, name);
          setActiveModule('chat');
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenStreamStudio={() =>
          setActiveModule((m) => (m === 'studio' ? 'chat' : 'studio'))
        }
        onOpenNetworkInspector={() =>
          setActiveModule((m) => (m === 'network' ? 'chat' : 'network'))
        }
        onOpenKnowledgeBase={() =>
          setActiveModule((m) => (m === 'knowledge' ? 'chat' : 'knowledge'))
        }
        activeModule={activeModule}
        onReturnToChat={() => setActiveModule('chat')}
      />

      {/* Full-height Docked Tool Panel (keeps left Server Rail visible on desktop) */}
      {activeModule !== 'chat' && (
        <div
          className="fixed top-0 right-0 bottom-0 left-0 md:left-[70px] z-30 flex flex-col overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-main)',
            color: 'var(--text-primary)',
          }}
        >
          {/* Module Top Header */}
          <header
            className="h-12 px-5 border-b flex items-center justify-between gap-4 shrink-0"
            style={{
              backgroundColor: 'var(--bg-sidebar)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveModule('chat')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--text-primary)',
                }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Назад в чат</span>
              </button>

              <div className="flex items-center gap-1 text-xs">
                {(
                  [
                    { id: 'studio', label: 'Студия экрана' },
                    { id: 'network', label: 'Сеть и NAT' },
                    { id: 'knowledge', label: 'База знаний и ревью' },
                  ] as const
                ).map((item) => {
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveModule(item.id)}
                      className="px-3 py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent)'
                          : 'transparent',
                        color: active ? '#ffffff' : 'var(--text-secondary)',
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Поиск по базе (Ctrl+K)</span>
            </button>
          </header>

          {/* Scrollable Module Body */}
          <div className="flex-1 overflow-y-auto p-6 lg:p-8">
            <div className="max-w-[1280px] mx-auto">
              {activeModule === 'studio' && (
                <ScreenShareStudio
                  profile={mesh.streamProfile}
                  onChangeProfile={mesh.setStreamProfile}
                  localStream={mesh.localScreenStream}
                  remoteStreams={mesh.remoteStreams}
                  rtcStats={mesh.rtcStats}
                  onStartShare={mesh.startScreenShare}
                  onStopShare={mesh.stopScreenShare}
                />
              )}

              {activeModule === 'network' && (
                <NetworkNatInspector
                  localRecord={mesh.localRecord}
                  networkConfig={mesh.networkConfig}
                  onUpdateNetworkConfig={mesh.setNetworkConfig}
                />
              )}

              {activeModule === 'knowledge' && (
                <div className="space-y-5">
                  <div
                    className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg border"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    {(
                      [
                        { id: 'overview', label: 'Ревью (Этапы 1–7)' },
                        { id: 'catalog', label: 'Каталог 30 проектов' },
                        { id: 'architecture', label: 'Схема локальной сети' },
                        { id: 'docs', label: 'Исходные отчёты' },
                      ] as const
                    ).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setKnowledgeSubTab(sub.id)}
                        className="px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer"
                        style={{
                          backgroundColor:
                            knowledgeSubTab === sub.id
                              ? 'var(--accent)'
                              : 'transparent',
                          color:
                            knowledgeSubTab === sub.id
                              ? '#ffffff'
                              : 'var(--text-secondary)',
                        }}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>

                  <div className="bg-[#FAFAF8] text-[#18181B] rounded-2xl p-6 lg:p-8 shadow-2xl border border-black/15">
                    {knowledgeSubTab === 'overview' && (
                      <OverviewReview
                        onOpenDoc={handleOpenDoc}
                        onNavigateTab={handleNavigateFromOverview}
                      />
                    )}
                    {knowledgeSubTab === 'catalog' && (
                      <RepoCatalog onOpenStageDoc={handleOpenStageDoc} />
                    )}
                    {knowledgeSubTab === 'architecture' && (
                      <ArchitectureBlueprint />
                    )}
                    {knowledgeSubTab === 'docs' && (
                      <DocsViewer
                        activeDocId={activeDocId}
                        onSelectDoc={setActiveDocId}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <UserSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        identity={mesh.identity}
        isCreator={isCreator}
        onUpdateDisplayName={mesh.updateDisplayName}
        onExportAccountBackup={mesh.exportAccountBackup}
        onImportAccountBackup={mesh.importAccountBackup}
        uiConfig={mesh.uiConfig}
        onUpdateUiConfig={mesh.setUiConfig}
        localMicLevel={mesh.localMicLevel}
        dspTelemetry={mesh.dspTelemetry}
        onOpenStreamStudio={() => {
          setSettingsOpen(false);
          setActiveModule('studio');
        }}
        usageStats={mesh.usageStats}
        crdtAuthoredMessages={crdtAuthoredMessages}
        crdtAuthoredChars={crdtAuthoredChars}
        onShareStatsToChat={(text) => {
          mesh.sendMessage(text);
          setActiveModule('chat');
          setSettingsOpen(false);
        }}
        onResetUsageStats={mesh.resetUsageStats}
      />

      <ServerGovernanceModal
        isOpen={govModal.open}
        initialTab={govModal.tab}
        initialChannelId={govModal.channelId}
        onClose={() => setGovModal((p) => ({ ...p, open: false }))}
        spaceId={mesh.spaceId}
        spaceName={mesh.spaceName}
        identityPeerId={mesh.identity?.peerId}
        governance={mesh.governance}
        onUpdateGovernance={mesh.updateGovernance}
        channels={mesh.channels}
        onSyncChannels={mesh.syncChannels}
        presence={mesh.presence}
        onAdminBlockPeer={mesh.adminBlockPeer}
        onAddCustomEmoji={mesh.addCustomEmoji}
        onRemoveCustomEmoji={mesh.removeCustomEmoji}
        onAddCustomSound={mesh.addCustomSound}
        onRemoveCustomSound={mesh.removeCustomSound}
      />

      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectDoc={handleOpenDoc}
        onSelectRepoStage={handleOpenStageDoc}
      />
    </div>
  );
}

export default App;
