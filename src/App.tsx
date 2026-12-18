import { useEffect, useMemo, useState } from 'react';
import { AiGuideDrawer } from './components/AiGuideDrawer';
import { BreathingPacerView } from './components/BreathingPacerView';
import { JournalView } from './components/JournalView';
import { SessionTimerModal } from './components/SessionTimerModal';
import { StudioView } from './components/StudioView';
import { TopNav } from './components/TopNav';
import {
  computeMeditationStats,
  createId,
  toLocalDateIso,
} from './medito/journalStats';
import { loadMeditoState, saveMeditoState } from './medito/storage';
import type {
  ActiveTimerSession,
  AmbientSoundId,
  CalmRating,
  JournalEntry,
  MainTab,
  MeditoPreferences,
  MeditoState,
  SavedAiScript,
  SessionKind,
  ThemePreference,
} from './medito/types';
import type { GeneratedMeditationScript } from './nimi/guide';
import { startPassiveNimiLifecycleObserver } from './nimi/runtime';

const THEME_CYCLE: readonly ThemePreference[] = ['auto', 'light', 'dark'];

export function App() {
  const [state, setState] = useState<MeditoState>(() => loadMeditoState());
  const [activeTab, setActiveTab] = useState<MainTab>('studio');
  const [activeSession, setActiveSession] = useState<ActiveTimerSession | null>(null);
  const [aiDrawerOpen, setAiDrawerOpen] = useState<boolean>(false);

  // Persist local-first state automatically
  useEffect(() => {
    saveMeditoState(state);
  }, [state]);

  // Synchronize light/dark/auto surface tone cleanly
  useEffect(() => {
    const root = document.documentElement;
    if (state.preferences.theme === 'auto') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', state.preferences.theme);
    }
  }, [state.preferences.theme]);

  // Passive Nimi shell observer: aborts in-flight AI operations on disconnect
  // while NEVER clearing local meditation sessions, streaks, or saved scripts.
  useEffect(() => {
    return startPassiveNimiLifecycleObserver();
  }, []);

  const stats = useMemo(
    () => computeMeditationStats(state.sessions),
    [state.sessions],
  );

  const handleUpdatePreferences = (patch: Partial<MeditoPreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  };

  const handleCycleTheme = () => {
    const currentIdx = THEME_CYCLE.indexOf(state.preferences.theme);
    const next = THEME_CYCLE[(currentIdx + 1) % THEME_CYCLE.length]!;
    handleUpdatePreferences({ theme: next });
  };

  const appendJournalEntry = (entry: Omit<JournalEntry, 'id' | 'completedAt' | 'dateIso'>) => {
    const now = new Date();
    const record: JournalEntry = {
      ...entry,
      id: createId('sit'),
      completedAt: now.toISOString(),
      dateIso: toLocalDateIso(now),
    };
    setState((prev) => ({
      ...prev,
      sessions: [record, ...prev.sessions],
    }));
  };

  const handleCompleteTimerSession = (input: {
    readonly title: string;
    readonly packId: ActiveTimerSession['packId'];
    readonly kind: SessionKind;
    readonly durationMinutes: number;
    readonly calmRating: CalmRating;
    readonly ambientSound: AmbientSoundId;
    readonly note: string;
  }) => {
    appendJournalEntry({
      title: input.title,
      packId: input.packId,
      kind: input.kind,
      durationMinutes: input.durationMinutes,
      calmRating: input.calmRating,
      ambientSound: input.ambientSound,
      note: input.note,
    });
  };

  const handleLogBreathing = (input: {
    readonly patternName: string;
    readonly ratioLabel: string;
    readonly durationMinutes: number;
    readonly cyclesCompleted: number;
  }) => {
    appendJournalEntry({
      title: `${input.patternName} (${input.ratioLabel})`,
      packId: 'breathing',
      kind: 'breathing',
      durationMinutes: input.durationMinutes,
      calmRating: 4,
      ambientSound: 'silence',
      note: `Completed ${input.cyclesCompleted} breathing cycles.`,
    });
  };

  const handleAddManualJournalEntry = (input: {
    readonly title: string;
    readonly durationMinutes: number;
    readonly calmRating: CalmRating;
    readonly note: string;
    readonly kind: SessionKind;
  }) => {
    appendJournalEntry({
      title: input.title,
      packId: 'timer',
      kind: input.kind,
      durationMinutes: input.durationMinutes,
      calmRating: input.calmRating,
      ambientSound: 'silence',
      note: input.note,
    });
  };

  const handleDeleteJournalEntry = (entryId: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== entryId),
    }));
  };

  const handleSaveAiScript = (script: SavedAiScript) => {
    setState((prev) => {
      if (prev.savedScripts.some((existing) => existing.id === script.id)) {
        return prev;
      }
      return {
        ...prev,
        savedScripts: [script, ...prev.savedScripts],
      };
    });
  };

  const handleDeleteSavedScript = (scriptId: string) => {
    setState((prev) => ({
      ...prev,
      savedScripts: prev.savedScripts.filter((s) => s.id !== scriptId),
    }));
  };

  const handleStartGeneratedScript = (script: GeneratedMeditationScript) => {
    setActiveSession({
      id: script.id,
      title: script.title,
      subtitle: `${script.durationMinutes} min · AI Meditation Guide (${script.mood})`,
      packId: 'custom',
      kind: 'ai-guide',
      initialMinutes: script.durationMinutes,
      recommendedAmbient:
        script.mode === 'sleep-wind-down'
          ? 'warm-rain'
          : state.preferences.defaultAmbientSound,
      intention: script.intention,
      openingCue: script.openingCue,
      stages: script.stages,
      closingCue: script.closingCue,
      fullSpokenText: script.fullSpokenText,
    });
  };

  const handleImportBackup = (imported: MeditoState) => {
    setState(imported);
  };

  return (
    <div className="min-h-screen bg-[var(--medito-canvas)] text-[var(--medito-text)]">
      <TopNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        theme={state.preferences.theme}
        onCycleTheme={handleCycleTheme}
        onOpenAiGuide={() => setAiDrawerOpen(true)}
      />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'studio' && (
          <StudioView
            preferences={state.preferences}
            savedScripts={state.savedScripts}
            currentStreakDays={stats.currentStreakDays}
            totalMinutes={stats.totalMinutes}
            onUpdatePreferences={handleUpdatePreferences}
            onStartSession={setActiveSession}
            onDeleteSavedScript={handleDeleteSavedScript}
            onOpenAiGuide={() => setAiDrawerOpen(true)}
          />
        )}

        {activeTab === 'breathe' && (
          <BreathingPacerView
            breathChimesEnabled={state.preferences.breathChimesEnabled}
            chimeVolume={state.preferences.chimeVolume}
            onToggleBreathChimes={(enabled) =>
              handleUpdatePreferences({ breathChimesEnabled: enabled })
            }
            onLogBreathingSession={handleLogBreathing}
          />
        )}

        {activeTab === 'journal' && (
          <JournalView
            state={state}
            stats={stats}
            onAddEntry={handleAddManualJournalEntry}
            onDeleteEntry={handleDeleteJournalEntry}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      {activeSession && (
        <SessionTimerModal
          session={activeSession}
          preferences={state.preferences}
          onClose={() => setActiveSession(null)}
          onCompleteAndLog={handleCompleteTimerSession}
        />
      )}

      <AiGuideDrawer
        open={aiDrawerOpen}
        onClose={() => setAiDrawerOpen(false)}
        onSaveScript={handleSaveAiScript}
        onStartTimedScript={handleStartGeneratedScript}
      />
    </div>
  );
}

export default App;
