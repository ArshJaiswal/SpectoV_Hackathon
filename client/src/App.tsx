import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, ClipboardCheck, LayoutDashboard, Shield } from 'lucide-react';
import { DashboardWidget, OperationalState, StateCategory, WorkflowStage } from '@shared/types';
import { StateSyncClient, SyncStoreSnapshot } from './engine/syncClient';
import { TopBar } from './components/TopBar';
import { WorkflowStepper } from './components/WorkflowStepper';
import { DashboardCanvas } from './components/DashboardCanvas';
import { CalculationsLab } from './components/CalculationsLab';
import { PermissionsPanel } from './components/PermissionsPanel';
import { ReviewPublishPanel } from './components/ReviewPublishPanel';
import { WidgetWizardModal } from './components/WidgetWizardModal';
import { RecoveryBannerModal } from './components/RecoveryBannerModal';
import { HandoffModal } from './components/HandoffModal';
import { ConflictResolverModal } from './components/ConflictResolverModal';
import { TelemetryDrawer } from './components/TelemetryDrawer';

function getInitialSessionId(): string {
  const params = new URLSearchParams(window.location.search);
  return params.get('session') || 'revops-q4-studio';
}

const STAGE_TO_VIEW: Record<number, OperationalState['navigation']['activeView']> = {
  1: 'canvas',
  2: 'canvas',
  3: 'calculations',
  4: 'permissions',
  5: 'review',
};

export const App: React.FC = () => {
  const [sessionId, setSessionId] = useState<string>(getInitialSessionId);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [conflictOpen, setConflictOpen] = useState(false);

  const client = useMemo(() => new StateSyncClient(sessionId), [sessionId]);
  const [snap, setSnap] = useState<SyncStoreSnapshot>(() => client.getSnapshot());

  useEffect(() => {
    const unsub = client.subscribe(setSnap);
    void client.init().then(() => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('persona') === 'tablet') {
        client.switchDevicePersona('Tablet B (Cross-Device)', 'tablet');
      }
    });
    return () => {
      unsub();
      client.destroy();
    };
  }, [client]);

  const handleMutate = (
    category: StateCategory,
    path: string,
    value: unknown,
    description: string
  ) => {
    void client.mutate(category, path, value, description);
  };

  const handleSelectStage = (stage: WorkflowStage) => {
    void client.mutate(
      'workflow',
      'workflow.currentStage',
      stage.stage,
      `Moved to Stage ${stage.stage}: ${stage.title}`
    );
    const targetView = STAGE_TO_VIEW[stage.stage] || 'canvas';
    void client.mutate(
      'navigation',
      'navigation.activeView',
      targetView,
      `Switched view to ${targetView}`
    );
  };

  const handleToggleStageItem = (stageNum: 1 | 2 | 3 | 4 | 5, itemKey: string) => {
    const nextStages = snap.state.workflow.stages.map((st) => {
      if (st.stage !== stageNum) return st;
      const exists = st.completedItems.includes(itemKey);
      return {
        ...st,
        completedItems: exists
          ? st.completedItems.filter((k) => k !== itemKey)
          : [...st.completedItems, itemKey],
      };
    });
    void client.mutate(
      'workflow',
      'workflow.stages',
      nextStages,
      `Toggled Stage ${stageNum} task (${itemKey})`
    );
  };

  const handleOpenWizard = () => {
    const existing = snap.state.partialActions.widgetWizard;
    if (existing && existing.active) {
      // Already active; ensure canvas view & modal visible
      void client.mutate('navigation', 'navigation.activeView', 'canvas', 'Resumed Widget Wizard');
      return;
    }
    void client.mutate(
      'partialActions',
      'partialActions.widgetWizard',
      {
        active: true,
        step: 1,
        draftTitle: '',
        draftType: 'kpi',
        draftMetric: '',
        draftAggregation: 'sum',
        draftTarget: '150000',
        draftFormula: 'mrr * (1 + growth / 100)',
      },
      'Started Add Widget Wizard (Step 1/3)'
    );
  };

  const handleCompleteWizard = (newWidget: DashboardWidget) => {
    void client.mutate(
      'unsavedWork',
      `unsavedWork.widgets.${newWidget.id}`,
      newWidget,
      `Created widget "${newWidget.title}"`
    );
    void client.mutate(
      'selection',
      'selection.selectedWidgetId',
      newWidget.id,
      `Selected new widget "${newWidget.title}"`
    );
    void client.mutate(
      'partialActions',
      'partialActions.widgetWizard',
      null,
      'Completed Add Widget Wizard'
    );
  };

  const handleSimulateCrash = async () => {
    await client.persistLocalSnapshot();
    window.location.reload();
  };

  const handleSwitchSession = (nextSessionId: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('session', nextSessionId);
    url.searchParams.delete('persona');
    window.history.replaceState({}, '', url.toString());
    setSessionId(nextSessionId);
  };

  const handleResumeExact = () => {
    client.dismissRecoveryBanner();
    const view = snap.state.navigation.activeView;
    void client.mutate(
      'navigation',
      'navigation.activeView',
      view,
      'Resumed exact recovered context'
    );
  };

  const activeView = snap.state.navigation.activeView;

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <TopBar
        snap={snap}
        onTitleChange={(t) =>
          handleMutate('unsavedWork', 'unsavedWork.dashboardTitle', t, `Renamed dashboard to "${t}"`)
        }
        onToggleOffline={() => client.setSimulatedOffline(!snap.simulatedOffline)}
        onSimulateCrash={() => void handleSimulateCrash()}
        onSimulateConflict={() => {
          void client.simulateConcurrentConflict().then(() => setConflictOpen(true));
        }}
        onCommitCheckpoint={() => void client.commitCheckpoint()}
        onResetWorkspace={() => void client.resetWorkspace()}
        onOpenHandoff={() => setHandoffOpen(true)}
        onOpenConflictModal={() => setConflictOpen(true)}
        onToggleTelemetry={() =>
          handleMutate(
            'navigation',
            'navigation.telemetryOpen',
            !snap.state.navigation.telemetryOpen,
            'Toggled telemetry drawer'
          )
        }
        onSwitchDevicePersona={(label, type) => client.switchDevicePersona(label, type)}
      />

      <WorkflowStepper
        state={snap.state}
        onSelectStage={handleSelectStage}
        onToggleStageItem={handleToggleStageItem}
      />

      {/* Sub-navigation Tabs */}
      <div className="h-10 border-b border-slate-800/80 bg-slate-950 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          {[
            { id: 'canvas', label: 'Canvas Studio', icon: LayoutDashboard },
            { id: 'calculations', label: 'Temp Calculations', icon: Calculator },
            { id: 'permissions', label: 'Permissions', icon: Shield },
            { id: 'review', label: 'Review & Publish', icon: ClipboardCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() =>
                  handleMutate(
                    'navigation',
                    'navigation.activeView',
                    tab.id,
                    `Navigated to ${tab.label}`
                  )
                }
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600/20 text-indigo-200 border border-indigo-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden md:flex items-center gap-2 text-[11px] text-slate-400">
          <span className="font-mono">Session: {snap.sessionId}</span>
          <span>·</span>
          <span>{snap.lastSyncMessage}</span>
        </div>
      </div>

      {/* Main View Body */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {activeView === 'canvas' && (
          <DashboardCanvas
            state={snap.state}
            onMutate={handleMutate}
            onOpenWizard={handleOpenWizard}
          />
        )}
        {activeView === 'calculations' && (
          <CalculationsLab state={snap.state} onMutate={handleMutate} />
        )}
        {activeView === 'permissions' && (
          <PermissionsPanel state={snap.state} onMutate={handleMutate} />
        )}
        {activeView === 'review' && (
          <ReviewPublishPanel
            state={snap.state}
            onMutate={handleMutate}
            onCommitCheckpoint={() => void client.commitCheckpoint()}
          />
        )}
      </main>

      <TelemetryDrawer
        snap={snap}
        onClose={() =>
          handleMutate('navigation', 'navigation.telemetryOpen', false, 'Closed telemetry drawer')
        }
        onReopenRecoveryBrief={() => client.openRecoveryBrief()}
      />

      {/* Partially Completed Action Wizard */}
      {snap.state.partialActions.widgetWizard?.active && (
        <WidgetWizardModal
          wizard={snap.state.partialActions.widgetWizard}
          deviceLabel={snap.device.deviceLabel}
          onMutate={handleMutate}
          onComplete={handleCompleteWizard}
          onClose={() =>
            handleMutate(
              'partialActions',
              'partialActions.widgetWizard.active',
              false,
              'Paused Widget Wizard (draft preserved)'
            )
          }
        />
      )}

      {/* Contextual Reconstruction Brief Modal */}
      <RecoveryBannerModal
        brief={snap.recoveryBrief}
        visible={snap.showRecoveryBanner}
        onResumeExact={handleResumeExact}
        onDismiss={() => client.dismissRecoveryBanner()}
      />

      {/* Cross-Device QR & Handoff Modal */}
      <HandoffModal
        open={handoffOpen}
        sessionId={snap.sessionId}
        handoffCode={snap.handoffCode}
        onClose={() => setHandoffOpen(false)}
        onSwitchSession={handleSwitchSession}
      />

      {/* Conflict Resolver Modal */}
      <ConflictResolverModal
        open={conflictOpen}
        conflicts={snap.conflicts}
        onResolve={(id, choice, val) => void client.resolveConflict(id, choice, val)}
        onClose={() => setConflictOpen(false)}
      />
    </div>
  );
};

export default App;
