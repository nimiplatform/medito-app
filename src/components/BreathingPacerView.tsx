import { Bell, CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  BREATHING_PATTERNS,
  computeBreathingPhaseAt,
  computeTotalBreathingSeconds,
  getBreathingPattern,
} from '../medito/breathingMath';
import { playBreathCueChime, playSingingBowlChime } from '../medito/soundEngine';
import type { BreathingPatternId } from '../medito/types';

export interface BreathingPacerViewProps {
  readonly breathChimesEnabled: boolean;
  readonly chimeVolume: number;
  readonly onToggleBreathChimes: (enabled: boolean) => void;
  readonly onLogBreathingSession: (input: {
    readonly patternName: string;
    readonly ratioLabel: string;
    readonly durationMinutes: number;
    readonly cyclesCompleted: number;
  }) => void;
}

const CYCLE_CHOICES = [4, 6, 8, 12] as const;

export function BreathingPacerView({
  breathChimesEnabled,
  chimeVolume,
  onToggleBreathChimes,
  onLogBreathingSession,
}: BreathingPacerViewProps) {
  const [patternId, setPatternId] = useState<BreathingPatternId>('box-4-4-4-4');
  const pattern = getBreathingPattern(patternId);
  const [targetCycles, setTargetCycles] = useState<number>(pattern.defaultCycles);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const [completedBanner, setCompletedBanner] = useState<string>('');

  const lastPhaseKeyRef = useRef<string>('');
  const totalSec = computeTotalBreathingSeconds(pattern, targetCycles);
  const snapshot = computeBreathingPhaseAt(pattern, elapsedSec);

  const handleSelectPattern = (id: BreathingPatternId) => {
    const next = getBreathingPattern(id);
    setPatternId(id);
    setTargetCycles(next.defaultCycles);
    setRunning(false);
    setElapsedSec(0);
    setCompletedBanner('');
    lastPhaseKeyRef.current = '';
  };

  useEffect(() => {
    if (!running) return;
    let lastTimestamp = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.25, Math.max(0, (now - lastTimestamp) / 1000));
      lastTimestamp = now;
      setElapsedSec((prev) => {
        const next = prev + dt;
        if (next >= totalSec) {
          setRunning(false);
          if (breathChimesEnabled) {
            playSingingBowlChime({ variant: 'end', volume: chimeVolume });
          }
          setCompletedBanner(
            `Completed ${targetCycles} cycles of ${pattern.name}. Tap "Log to Journal" to record this practice.`,
          );
          return totalSec;
        }
        return next;
      });
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [running, totalSec, targetCycles, pattern.name, breathChimesEnabled, chimeVolume]);

  // Trigger optional chime cues on phase transitions
  useEffect(() => {
    if (!running || !breathChimesEnabled) return;
    const key = `${snapshot.cycleIndex}:${snapshot.phaseIndex}`;
    if (key !== lastPhaseKeyRef.current) {
      lastPhaseKeyRef.current = key;
      playBreathCueChime(snapshot.phaseKind, chimeVolume);
    }
  }, [
    running,
    breathChimesEnabled,
    chimeVolume,
    snapshot.cycleIndex,
    snapshot.phaseIndex,
    snapshot.phaseKind,
  ]);

  const handleToggle = () => {
    if (running) {
      setRunning(false);
      return;
    }
    setCompletedBanner('');
    if (elapsedSec >= totalSec) {
      setElapsedSec(0);
      lastPhaseKeyRef.current = '';
    }
    setRunning(true);
  };

  const handleReset = () => {
    setRunning(false);
    setElapsedSec(0);
    setCompletedBanner('');
    lastPhaseKeyRef.current = '';
  };

  const handleLog = () => {
    const practicedSec = Math.max(60, elapsedSec > 10 ? elapsedSec : totalSec);
    const completedCycles = Math.max(1, Math.min(targetCycles, snapshot.cycleIndex + 1));
    onLogBreathingSession({
      patternName: pattern.name,
      ratioLabel: pattern.ratioLabel,
      durationMinutes: Math.max(1, Math.round(practicedSec / 60)),
      cyclesCompleted: completedCycles,
    });
    setCompletedBanner(`Logged ${pattern.name} (${completedCycles} cycles) to your Mindfulness Journal.`);
  };

  const displayCycle = Math.min(targetCycles, snapshot.cycleIndex + 1);
  const outerRadius = 112;
  const outerCircumference = 2 * Math.PI * outerRadius;
  const phaseDashOffset = outerCircumference * (1 - snapshot.phaseProgress);
  const circleRadius = 42 + (snapshot.breathScale - 0.46) / (1 - 0.46) * 48;

  const phaseAccentColor =
    snapshot.phaseKind === 'inhale'
      ? 'var(--medito-sage)'
      : snapshot.phaseKind === 'exhale'
        ? 'var(--medito-accent)'
        : 'var(--medito-sand)';

  return (
    <div className="space-y-6" data-testid="medito-breathe-view">
      <div>
        <h1 className="text-lg font-bold tracking-tight text-[var(--medito-text)]">
          Interactive Breathing Pacer
        </h1>
        <p className="text-xs text-[var(--medito-muted)]">
          Follow the expanding breath circle with optional phase-transition chimes.
        </p>
      </div>

      {/* Pattern Selector */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {BREATHING_PATTERNS.map((item) => {
          const selected = item.id === pattern.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`medito-breath-pattern-${item.id}`}
              aria-pressed={selected}
              onClick={() => handleSelectPattern(item.id)}
              className={`rounded-2xl border p-4 text-left transition-all ${
                selected
                  ? 'border-[var(--medito-sage)] bg-[var(--medito-surface)] ring-2 ring-[var(--medito-sage)]/20'
                  : 'border-[var(--medito-border)] bg-[var(--medito-surface)] hover:border-[var(--medito-sage)]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[var(--medito-text)]">
                  {item.name}
                </span>
                <span className="rounded-lg bg-[var(--medito-sage-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--medito-sage)]">
                  {item.ratioLabel}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[var(--medito-muted)]">{item.tagline}</p>
            </button>
          );
        })}
      </div>

      {/* Main Animated SVG Breath Circle Card */}
      <div className="grid gap-6 rounded-3xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-6 lg:grid-cols-5">
        <div className="flex flex-col items-center justify-center lg:col-span-3">
          <div className="relative flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
            <svg
              viewBox="0 0 260 260"
              className="h-full w-full"
              role="img"
              aria-label={`${pattern.name} breath animation: ${snapshot.label}`}
            >
              {/* Track circle */}
              <circle
                cx="130"
                cy="130"
                r={outerRadius}
                fill="none"
                stroke="var(--medito-ring-track)"
                strokeWidth="4"
              />
              {/* Phase progress arc */}
              <circle
                cx="130"
                cy="130"
                r={outerRadius}
                fill="none"
                stroke={phaseAccentColor}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={outerCircumference}
                strokeDashoffset={phaseDashOffset}
                transform="rotate(-90 130 130)"
              />
              {/* Soft outer halo */}
              <circle
                cx="130"
                cy="130"
                r={Math.min(104, circleRadius + 14)}
                fill={phaseAccentColor}
                fillOpacity="0.12"
              />
              {/* Core animated breath circle */}
              <circle
                cx="130"
                cy="130"
                r={circleRadius}
                fill={phaseAccentColor}
                fillOpacity="0.26"
                stroke={phaseAccentColor}
                strokeWidth="2.5"
              />
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <div
                data-testid="medito-breath-phase-label"
                className="text-xl font-bold tracking-tight text-[var(--medito-text)]"
              >
                {snapshot.label}
              </div>
              <div
                data-testid="medito-breath-phase-countdown"
                className="mt-1 font-mono text-2xl font-semibold text-[var(--medito-text)]"
              >
                {snapshot.phaseRemainingSec.toFixed(1)}s
              </div>
              <div className="mt-1 text-[11px] font-medium text-[var(--medito-muted)]">
                Cycle {displayCycle} of {targetCycles}
              </div>
            </div>
          </div>

          <p className="mt-2 max-w-sm text-center text-xs text-[var(--medito-muted)]">
            {snapshot.guidance}
          </p>

          {/* Controls */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              data-testid="medito-breath-toggle"
              onClick={handleToggle}
              className="inline-flex min-w-36 items-center justify-center gap-2 rounded-2xl bg-[var(--medito-sage)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              {running ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>{elapsedSec > 0 && elapsedSec < totalSec ? 'Resume' : 'Start Breathing'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="medito-breath-reset"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-surface-muted)] px-4 py-2.5 text-xs font-semibold text-[var(--medito-text)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              data-testid="medito-breath-log"
              onClick={handleLog}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--medito-accent)]/40 bg-[var(--medito-accent-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--medito-accent)]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Log to Journal</span>
            </button>
          </div>

          {completedBanner && (
            <div
              role="status"
              data-testid="medito-breath-status"
              className="mt-4 rounded-2xl border border-[var(--medito-sage)]/35 bg-[var(--medito-sage-soft)] px-4 py-2.5 text-center text-xs font-medium text-[var(--medito-sage)]"
            >
              {completedBanner}
            </div>
          )}
        </div>

        {/* Pattern Rhythm Details & Settings */}
        <div className="flex flex-col justify-between space-y-5 rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] p-5 lg:col-span-2">
          <div className="space-y-4">
            <div>
              <h2 className="text-sm font-bold text-[var(--medito-text)]">
                {pattern.name} ({pattern.ratioLabel})
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--medito-muted)]">
                {pattern.description}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--medito-muted)]">
                Cycle Phases
              </div>
              {pattern.phases.map((phase, idx) => {
                const isCurrent = snapshot.phaseIndex === idx && running;
                return (
                  <div
                    key={`${phase.kind}-${idx}`}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                      isCurrent
                        ? 'border-[var(--medito-sage)] bg-[var(--medito-sage-soft)] font-semibold text-[var(--medito-text)]'
                        : 'border-[var(--medito-border)] bg-[var(--medito-surface)] text-[var(--medito-muted)]'
                    }`}
                  >
                    <span>{phase.label}</span>
                    <span className="font-mono font-semibold text-[var(--medito-text)]">
                      {phase.durationSec}s
                    </span>
                  </div>
                );
              })}
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--medito-muted)]">
                Target Cycles (~{Math.max(1, Math.round(totalSec / 60))} min)
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {CYCLE_CHOICES.map((count) => (
                  <button
                    key={count}
                    type="button"
                    data-testid={`medito-breath-cycles-${count}`}
                    onClick={() => {
                      setTargetCycles(count);
                      setRunning(false);
                      setElapsedSec(0);
                    }}
                    className={`rounded-xl py-1.5 text-xs font-semibold ${
                      targetCycles === count
                        ? 'bg-[var(--medito-sage)] text-white'
                        : 'border border-[var(--medito-border)] bg-[var(--medito-surface)] text-[var(--medito-text)]'
                    }`}
                  >
                    {count}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--medito-border)] bg-[var(--medito-surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--medito-text)]">
            <span className="inline-flex items-center gap-2">
              <Bell className="h-3.5 w-3.5 text-[var(--medito-sage)]" aria-hidden="true" />
              <span>Phase transition chime cues</span>
            </span>
            <input
              type="checkbox"
              data-testid="medito-breath-chime-toggle"
              checked={breathChimesEnabled}
              onChange={(e) => onToggleBreathChimes(e.target.checked)}
              className="accent-[var(--medito-sage)]"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
