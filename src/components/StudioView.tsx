import {
  Bell,
  Clock,
  Footprints,
  Heart,
  Moon,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import {
  AMBIENT_SOUNDS,
  CURATED_PACKS,
  DURATION_PRESETS,
  getDailyQuote,
} from '../medito/curatedPacks';
import type {
  ActiveTimerSession,
  AmbientSoundId,
  MeditationDurationMinutes,
  MeditationPack,
  MeditoPreferences,
  PackId,
  SavedAiScript,
} from '../medito/types';

export interface StudioViewProps {
  readonly preferences: MeditoPreferences;
  readonly savedScripts: readonly SavedAiScript[];
  readonly currentStreakDays: number;
  readonly totalMinutes: number;
  readonly onUpdatePreferences: (patch: Partial<MeditoPreferences>) => void;
  readonly onStartSession: (session: ActiveTimerSession) => void;
  readonly onDeleteSavedScript: (scriptId: string) => void;
  readonly onOpenAiGuide: () => void;
}

const PACK_ICONS: Record<PackId, typeof Sun> = {
  'beginner-mindfulness': Sun,
  'stress-anxiety': ShieldCheck,
  'focus-reset': Target,
  walking: Footprints,
  gratitude: Heart,
  'sleep-wind-down': Moon,
};

function packBadgeClass(token: MeditationPack['accentToken']): string {
  switch (token) {
    case 'sage':
      return 'bg-[var(--medito-sage-soft)] text-[var(--medito-sage)]';
    case 'sand':
      return 'bg-[var(--medito-sand-soft)] text-[var(--medito-sand)]';
    case 'sleep':
      return 'bg-[var(--medito-sleep-soft)] text-[var(--medito-sleep)]';
    default:
      return 'bg-[var(--medito-accent-soft)] text-[var(--medito-accent)]';
  }
}

export function StudioView({
  preferences,
  savedScripts,
  currentStreakDays,
  totalMinutes,
  onUpdatePreferences,
  onStartSession,
  onDeleteSavedScript,
  onOpenAiGuide,
}: StudioViewProps) {
  const [selectedPackId, setSelectedPackId] = useState<PackId>('beginner-mindfulness');
  const [quickMinutes, setQuickMinutes] = useState<MeditationDurationMinutes>(
    preferences.defaultDurationMinutes,
  );
  const [quickAmbient, setQuickAmbient] = useState<AmbientSoundId>(
    preferences.defaultAmbientSound,
  );
  const [intervalChime, setIntervalChime] = useState<boolean>(preferences.intervalChime);

  const dailyQuote = getDailyQuote();
  const selectedPack =
    CURATED_PACKS.find((p) => p.id === selectedPackId) ?? CURATED_PACKS[0]!;

  const handleBeginQuickSit = () => {
    onUpdatePreferences({
      defaultDurationMinutes: quickMinutes,
      defaultAmbientSound: quickAmbient,
      intervalChime,
    });
    onStartSession({
      id: `quick-timer-${Date.now()}`,
      title: 'Quiet Meditation Timer',
      subtitle: `${quickMinutes}-minute unguided sit`,
      packId: 'timer',
      kind: 'timer',
      initialMinutes: quickMinutes,
      recommendedAmbient: quickAmbient,
      intention: 'Sit quietly with natural breathing and open awareness.',
      openingCue:
        'Settle comfortably, let your shoulders relax, and follow the natural rhythm of your breath.',
      stages: [
        {
          heading: 'Open Presence',
          minutes: quickMinutes,
          cue: 'Rest in quiet awareness. Whenever thoughts wander, gently return to your next breath.',
        },
      ],
      closingCue: 'Listen as the closing singing bowl fades, then return gently.',
    });
  };

  const handleStartSavedScript = (script: SavedAiScript) => {
    onStartSession({
      id: script.id,
      title: script.title,
      subtitle: `${script.durationMinutes} min · Custom AI Script (${script.mood})`,
      packId: 'custom',
      kind: 'ai-guide',
      initialMinutes: script.durationMinutes,
      recommendedAmbient:
        script.mode === 'sleep-wind-down' ? 'warm-rain' : preferences.defaultAmbientSound,
      intention: script.intention,
      openingCue: script.openingCue,
      stages: script.stages,
      closingCue: script.closingCue,
      fullSpokenText: script.fullSpokenText,
    });
  };

  return (
    <div className="space-y-8" data-testid="medito-studio-view">
      {/* Calm Welcome & Daily Quote */}
      <section className="grid gap-4 lg:grid-cols-5">
        <div className="flex flex-col justify-between rounded-3xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-6 lg:col-span-3">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-[var(--medito-accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--medito-accent)]">
              <span>Today&apos;s Reflection</span>
              {currentStreakDays > 0 && (
                <span>· {currentStreakDays}-day streak</span>
              )}
            </div>
            <blockquote className="text-lg leading-relaxed font-medium text-[var(--medito-text)]">
              &ldquo;{dailyQuote.text}&rdquo;
            </blockquote>
            <p className="text-xs font-medium text-[var(--medito-muted)]">
              — {dailyQuote.author}
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--medito-border)] pt-4 text-xs text-[var(--medito-muted)]">
            <span>
              <strong className="font-semibold text-[var(--medito-text)]">
                {totalMinutes} min
              </strong>{' '}
              practiced locally · Free &amp; ad-free forever
            </span>
            <button
              type="button"
              data-testid="medito-studio-ai-banner-btn"
              onClick={onOpenAiGuide}
              className="inline-flex items-center gap-1.5 font-semibold text-[var(--medito-accent)] hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Craft a tailored AI script</span>
            </button>
          </div>
        </div>

        {/* Quick Meditation Session Timer Launcher */}
        <div
          data-testid="medito-quick-timer-card"
          className="flex flex-col justify-between rounded-3xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-6 lg:col-span-2"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[var(--medito-text)]">
                  Meditation Timer
                </h2>
                <p className="text-xs text-[var(--medito-muted)]">
                  Singing-bowl chimes &amp; ambient blend
                </p>
              </div>
              <Clock className="h-4 w-4 text-[var(--medito-muted)]" aria-hidden="true" />
            </div>

            {/* Duration presets: 3 / 5 / 10 / 15 / 20 min */}
            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-[var(--medito-muted)]">
                Duration
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {DURATION_PRESETS.map((mins) => {
                  const selected = quickMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      data-testid={`medito-quick-duration-${mins}`}
                      onClick={() => setQuickMinutes(mins)}
                      className={`rounded-xl py-2 text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-[var(--medito-accent)] text-[var(--medito-on-accent)]'
                          : 'border border-[var(--medito-border)] bg-[var(--medito-surface-muted)] text-[var(--medito-text)] hover:border-[var(--medito-accent)]'
                      }`}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ambient Sound & Interval Chime */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="medito-quick-ambient"
                  className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[var(--medito-muted)]"
                >
                  <Volume2 className="h-3 w-3" aria-hidden="true" />
                  <span>Ambient</span>
                </label>
                <select
                  id="medito-quick-ambient"
                  data-testid="medito-quick-ambient-select"
                  value={quickAmbient}
                  onChange={(e) => setQuickAmbient(e.target.value as AmbientSoundId)}
                  className="w-full rounded-xl border border-[var(--medito-border)] bg-[var(--medito-surface-muted)] px-2.5 py-2 text-xs font-medium text-[var(--medito-text)]"
                >
                  {AMBIENT_SOUNDS.map((sound) => (
                    <option key={sound.id} value={sound.id}>
                      {sound.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col justify-end">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--medito-border)] bg-[var(--medito-surface-muted)] px-3 py-2 text-xs font-medium text-[var(--medito-text)]">
                  <input
                    type="checkbox"
                    data-testid="medito-quick-interval-chime"
                    checked={intervalChime}
                    onChange={(e) => setIntervalChime(e.target.checked)}
                    className="accent-[var(--medito-accent)]"
                  />
                  <Bell className="h-3 w-3 text-[var(--medito-muted)]" aria-hidden="true" />
                  <span>Halfway bell</span>
                </label>
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="medito-quick-timer-start"
            onClick={handleBeginQuickSit}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--medito-accent)] px-4 py-2.5 text-xs font-bold text-[var(--medito-on-accent)] transition-colors hover:bg-[var(--medito-accent-hover)]"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Begin {quickMinutes}-Minute Quiet Sit</span>
          </button>
        </div>
      </section>

      {/* Curated Meditation Packs */}
      <section className="space-y-4">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[var(--medito-text)]">
            Guided Meditation Packs
          </h1>
          <p className="text-xs text-[var(--medito-muted)]">
            Six curated local-first paths — select any pack to explore its guided sessions.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CURATED_PACKS.map((pack) => {
            const Icon = PACK_ICONS[pack.id];
            const selected = pack.id === selectedPack.id;
            return (
              <button
                key={pack.id}
                type="button"
                data-testid={`medito-pack-card-${pack.id}`}
                aria-pressed={selected}
                onClick={() => setSelectedPackId(pack.id)}
                className={`group flex flex-col items-start rounded-2xl border p-4 text-left transition-all ${
                  selected
                    ? 'border-[var(--medito-accent)] bg-[var(--medito-surface)] ring-2 ring-[var(--medito-accent)]/20'
                    : 'border-[var(--medito-border)] bg-[var(--medito-surface)] hover:border-[var(--medito-accent)]/50'
                }`}
              >
                <div className="mb-3 flex w-full items-center justify-between gap-2">
                  <span
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${packBadgeClass(pack.accentToken)}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-[var(--medito-surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--medito-muted)]">
                    {pack.sessions.length} sessions
                  </span>
                </div>
                <div className="text-sm font-bold text-[var(--medito-text)]">
                  {pack.title}
                </div>
                <div className="mt-1 text-xs leading-relaxed text-[var(--medito-muted)]">
                  {pack.tagline}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Pack Sessions Panel */}
        <div
          data-testid="medito-selected-pack-panel"
          className="rounded-3xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-5 sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-[var(--medito-border)] pb-4">
            <div>
              <h2 className="text-base font-bold text-[var(--medito-text)]">
                {selectedPack.title}
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--medito-muted)]">
                {selectedPack.description}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {selectedPack.sessions.map((session) => (
              <article
                key={session.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-[var(--medito-text)]">
                      {session.title}
                    </h3>
                    <span className="rounded-lg bg-[var(--medito-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--medito-muted)]">
                      {session.defaultMinutes} min
                    </span>
                    <span className="rounded-lg bg-[var(--medito-surface)] px-2 py-0.5 text-[11px] text-[var(--medito-muted)]">
                      {AMBIENT_SOUNDS.find((a) => a.id === session.recommendedAmbient)?.label}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--medito-muted)]">{session.subtitle}</p>
                  <p className="text-[11px] text-[var(--medito-muted)]/90 italic">
                    Intention: {session.intention}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid={`medito-session-start-${session.id}`}
                  onClick={() =>
                    onStartSession({
                      id: session.id,
                      title: session.title,
                      subtitle: session.subtitle,
                      packId: selectedPack.id,
                      kind: 'guided',
                      initialMinutes: session.defaultMinutes,
                      recommendedAmbient: session.recommendedAmbient,
                      intention: session.intention,
                      openingCue: session.openingCue,
                      stages: session.stages,
                      closingCue: session.closingCue,
                      fullSpokenText: session.fullSpokenText,
                    })
                  }
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--medito-accent)] px-4 py-2 text-xs font-semibold text-[var(--medito-on-accent)] transition-colors hover:bg-[var(--medito-accent-hover)]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Start Session</span>
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Saved AI Scripts Section */}
      {savedScripts.length > 0 && (
        <section
          data-testid="medito-saved-scripts-section"
          className="space-y-3 rounded-3xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--medito-text)]">
                Saved Custom &amp; AI Guided Scripts
              </h2>
              <p className="text-xs text-[var(--medito-muted)]">
                Stored locally in your browser for offline timed sits anytime.
              </p>
            </div>
            <span className="rounded-full bg-[var(--medito-accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--medito-accent)]">
              {savedScripts.length} saved
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {savedScripts.map((script) => (
              <article
                key={script.id}
                data-testid={`medito-saved-script-${script.id}`}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] p-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[var(--medito-accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--medito-accent)]">
                      {script.mode === 'sleep-wind-down' ? 'AI Sleep' : 'AI Guide'}
                    </span>
                    <span className="text-[11px] font-medium text-[var(--medito-muted)]">
                      {script.durationMinutes} min · {script.mood}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[var(--medito-text)]">
                    {script.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--medito-muted)]">
                    {script.intention}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    data-testid={`medito-saved-script-start-${script.id}`}
                    onClick={() => handleStartSavedScript(script)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--medito-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--medito-on-accent)] hover:bg-[var(--medito-accent-hover)]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>Start Timed Session</span>
                  </button>
                  <button
                    type="button"
                    data-testid={`medito-saved-script-delete-${script.id}`}
                    onClick={() => onDeleteSavedScript(script.id)}
                    aria-label={`Remove ${script.title}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--medito-muted)] hover:bg-[var(--medito-surface-muted)] hover:text-[var(--medito-danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
