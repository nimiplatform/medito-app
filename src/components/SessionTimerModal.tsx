import {
  Bell,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AMBIENT_SOUNDS,
  CALM_RATING_LABELS,
  DURATION_PRESETS,
} from '../medito/curatedPacks';
import { AmbientSoundController, playSingingBowlChime } from '../medito/soundEngine';
import type {
  ActiveTimerSession,
  AmbientSoundId,
  CalmRating,
  MeditationDurationMinutes,
  MeditoPreferences,
} from '../medito/types';

export interface SessionTimerModalProps {
  readonly session: ActiveTimerSession;
  readonly preferences: MeditoPreferences;
  readonly onClose: () => void;
  readonly onCompleteAndLog: (entry: {
    readonly title: string;
    readonly packId: ActiveTimerSession['packId'];
    readonly kind: ActiveTimerSession['kind'];
    readonly durationMinutes: number;
    readonly calmRating: CalmRating;
    readonly ambientSound: AmbientSoundId;
    readonly note: string;
  }) => void;
}

function formatTimerClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function SessionTimerModal({
  session,
  preferences,
  onClose,
  onCompleteAndLog,
}: SessionTimerModalProps) {
  const [durationMinutes, setDurationMinutes] = useState<MeditationDurationMinutes>(
    session.initialMinutes,
  );
  const totalSeconds = durationMinutes * 60;
  const [remainingSeconds, setRemainingSeconds] = useState<number>(totalSeconds);
  const [running, setRunning] = useState<boolean>(false);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [ambientSound, setAmbientSound] = useState<AmbientSoundId>(
    session.recommendedAmbient,
  );
  const [ambientVolume, setAmbientVolume] = useState<number>(preferences.ambientVolume);
  const [muted, setMuted] = useState<boolean>(false);
  const [intervalChime, setIntervalChime] = useState<boolean>(preferences.intervalChime);
  const [showCheckIn, setShowCheckIn] = useState<boolean>(false);
  const [calmRating, setCalmRating] = useState<CalmRating>(4);
  const [note, setNote] = useState<string>('');

  const ambientCtrlRef = useRef<AmbientSoundController | null>(null);
  const intervalPlayedRef = useRef<boolean>(false);

  useEffect(() => {
    const ctrl = new AmbientSoundController();
    ambientCtrlRef.current = ctrl;
    return () => {
      ctrl.stop();
      ambientCtrlRef.current = null;
    };
  }, []);

  // Sync ambient playback with running state & sound selection
  useEffect(() => {
    const ctrl = ambientCtrlRef.current;
    if (!ctrl) return;
    if (running && !muted && ambientSound !== 'silence') {
      ctrl.start(ambientSound, ambientVolume);
    } else {
      ctrl.stop();
    }
  }, [running, muted, ambientSound, ambientVolume]);

  // Countdown tick
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        const next = Math.max(0, prev - 1);
        const halfway = Math.floor(totalSeconds / 2);
        if (
          intervalChime &&
          !muted &&
          !intervalPlayedRef.current &&
          totalSeconds >= 120 &&
          next === halfway
        ) {
          intervalPlayedRef.current = true;
          playSingingBowlChime({ variant: 'interval', volume: preferences.chimeVolume });
        }
        if (next === 0) {
          setRunning(false);
          if (!muted) {
            playSingingBowlChime({ variant: 'end', volume: preferences.chimeVolume });
          }
          setShowCheckIn(true);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, totalSeconds, intervalChime, muted, preferences.chimeVolume]);

  const elapsedSeconds = Math.max(0, totalSeconds - remainingSeconds);
  const progress = totalSeconds > 0 ? Math.min(1, elapsedSeconds / totalSeconds) : 0;

  // Determine active guided stage cue based on elapsed progress
  const activeStage = useMemo(() => {
    if (session.stages.length === 0) return null;
    if (!hasStarted) {
      return { heading: 'Opening', cue: session.openingCue };
    }
    if (remainingSeconds === 0) {
      return { heading: 'Closing', cue: session.closingCue };
    }
    const totalStageWeight = session.stages.reduce(
      (sum, s) => sum + Math.max(1, s.minutes),
      0,
    );
    let cursor = 0;
    for (const stage of session.stages) {
      cursor += Math.max(1, stage.minutes) / totalStageWeight;
      if (progress <= cursor + 1e-6) {
        return { heading: stage.heading, cue: stage.cue };
      }
    }
    const last = session.stages[session.stages.length - 1]!;
    return { heading: last.heading, cue: last.cue };
  }, [session, hasStarted, remainingSeconds, progress]);

  const handleSelectDuration = (mins: MeditationDurationMinutes) => {
    setRunning(false);
    setHasStarted(false);
    setShowCheckIn(false);
    intervalPlayedRef.current = false;
    setDurationMinutes(mins);
    setRemainingSeconds(mins * 60);
  };

  const handleToggleRunning = () => {
    if (running) {
      setRunning(false);
      return;
    }
    if (!hasStarted) {
      setHasStarted(true);
      if (!muted) {
        playSingingBowlChime({ variant: 'start', volume: preferences.chimeVolume });
      }
    }
    if (remainingSeconds === 0) {
      setRemainingSeconds(totalSeconds);
      intervalPlayedRef.current = false;
    }
    setShowCheckIn(false);
    setRunning(true);
  };

  const handleReset = () => {
    setRunning(false);
    setHasStarted(false);
    setShowCheckIn(false);
    intervalPlayedRef.current = false;
    setRemainingSeconds(totalSeconds);
  };

  const handleFinishEarly = () => {
    setRunning(false);
    ambientCtrlRef.current?.stop();
    if (!muted) {
      playSingingBowlChime({ variant: 'end', volume: preferences.chimeVolume });
    }
    setShowCheckIn(true);
  };

  const handleSaveCheckIn = () => {
    const practicedMinutes = Math.max(
      1,
      Math.round(elapsedSeconds >= 45 ? elapsedSeconds / 60 : durationMinutes),
    );
    onCompleteAndLog({
      title: session.title,
      packId: session.packId,
      kind: session.kind,
      durationMinutes: practicedMinutes,
      calmRating,
      ambientSound,
      note: note.trim(),
    });
    onClose();
  };

  const ringRadius = 96;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progress);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="medito-session-modal-title"
        data-testid="medito-session-timer-modal"
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[var(--medito-border)] bg-[var(--medito-surface)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--medito-border)] px-6 py-4">
          <div>
            <h2
              id="medito-session-modal-title"
              className="text-base font-bold text-[var(--medito-text)]"
            >
              {session.title}
            </h2>
            <p className="text-xs text-[var(--medito-muted)]">{session.subtitle}</p>
          </div>
          <button
            type="button"
            data-testid="medito-timer-close"
            onClick={() => {
              ambientCtrlRef.current?.stop();
              onClose();
            }}
            aria-label="Close session timer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--medito-muted)] hover:bg-[var(--medito-surface-muted)] hover:text-[var(--medito-text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {!showCheckIn ? (
            <>
              {/* SVG Progress Ring */}
              <div className="flex flex-col items-center">
                <div className="relative flex h-56 w-56 items-center justify-center">
                  <svg
                    viewBox="0 0 220 220"
                    className="h-full w-full -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="110"
                      cy="110"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--medito-ring-track)"
                      strokeWidth="8"
                    />
                    <circle
                      cx="110"
                      cy="110"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--medito-accent)"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-[stroke-dashoffset] duration-700 ease-linear"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <div
                      data-testid="medito-timer-display"
                      className="font-mono text-4xl font-bold tracking-tight text-[var(--medito-text)]"
                    >
                      {formatTimerClock(remainingSeconds)}
                    </div>
                    <div className="mt-1 text-xs font-medium text-[var(--medito-muted)]">
                      {running
                        ? 'In stillness'
                        : hasStarted
                          ? 'Paused'
                          : `${durationMinutes} min sit`}
                    </div>
                  </div>
                </div>

                {/* Duration selector before starting */}
                {!hasStarted && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                    {DURATION_PRESETS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        data-testid={`medito-timer-duration-${mins}`}
                        onClick={() => handleSelectDuration(mins)}
                        className={`rounded-xl px-3 py-1 text-xs font-semibold transition-colors ${
                          durationMinutes === mins
                            ? 'bg-[var(--medito-accent)] text-[var(--medito-on-accent)]'
                            : 'border border-[var(--medito-border)] bg-[var(--medito-surface-muted)] text-[var(--medito-text)]'
                        }`}
                      >
                        {mins} min
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Active Guided Cue */}
              {activeStage && (
                <div
                  data-testid="medito-timer-stage-cue"
                  className="rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] p-4 text-center"
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--medito-accent)]">
                    {activeStage.heading}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--medito-text)]">
                    {activeStage.cue}
                  </p>
                </div>
              )}

              {/* Primary Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  data-testid="medito-timer-toggle"
                  onClick={handleToggleRunning}
                  className="inline-flex min-w-36 items-center justify-center gap-2 rounded-2xl bg-[var(--medito-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--medito-on-accent)] hover:bg-[var(--medito-accent-hover)]"
                >
                  {running ? (
                    <>
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>{hasStarted ? 'Resume' : 'Start'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="medito-timer-reset"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-surface-muted)] px-4 py-2.5 text-xs font-semibold text-[var(--medito-text)] hover:border-[var(--medito-accent)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>

                <button
                  type="button"
                  data-testid="medito-timer-finish"
                  onClick={handleFinishEarly}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-[var(--medito-sage)]/40 bg-[var(--medito-sage-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--medito-sage)]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Finish</span>
                </button>
              </div>

              {/* Soundscape & Singing-Bowl Controls */}
              <div className="space-y-3 rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="medito-timer-mute-toggle"
                      onClick={() => setMuted((prev) => !prev)}
                      aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--medito-border)] bg-[var(--medito-surface)] text-[var(--medito-text)]"
                    >
                      {muted ? (
                        <VolumeX className="h-4 w-4 text-[var(--medito-muted)]" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-[var(--medito-accent)]" aria-hidden="true" />
                      )}
                    </button>
                    <select
                      aria-label="Ambient soundscape"
                      data-testid="medito-timer-ambient-select"
                      value={ambientSound}
                      onChange={(e) => setAmbientSound(e.target.value as AmbientSoundId)}
                      className="rounded-xl border border-[var(--medito-border)] bg-[var(--medito-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--medito-text)]"
                    >
                      {AMBIENT_SOUNDS.map((sound) => (
                        <option key={sound.id} value={sound.id}>
                          {sound.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="medito-timer-test-chime"
                      onClick={() =>
                        playSingingBowlChime({
                          variant: 'start',
                          volume: preferences.chimeVolume,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--medito-border)] bg-[var(--medito-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--medito-text)] hover:border-[var(--medito-accent)]"
                    >
                      <Bell className="h-3.5 w-3.5 text-[var(--medito-accent)]" aria-hidden="true" />
                      <span>Bowl Chime</span>
                    </button>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--medito-muted)]">
                      <input
                        type="checkbox"
                        data-testid="medito-timer-interval-toggle"
                        checked={intervalChime}
                        onChange={(e) => setIntervalChime(e.target.checked)}
                        className="accent-[var(--medito-accent)]"
                      />
                      <span>Midpoint bell</span>
                    </label>
                  </div>
                </div>

                {ambientSound !== 'silence' && (
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-medium text-[var(--medito-muted)]">
                      Ambient level
                    </span>
                    <input
                      type="range"
                      aria-label="Ambient noise volume"
                      data-testid="medito-timer-ambient-volume"
                      min={0}
                      max={100}
                      value={Math.round(ambientVolume * 100)}
                      onChange={(e) => setAmbientVolume(Number(e.target.value) / 100)}
                      className="flex-1 accent-[var(--medito-accent)]"
                    />
                    <span className="w-8 text-right font-mono text-[11px] text-[var(--medito-muted)]">
                      {Math.round(ambientVolume * 100)}%
                    </span>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Post-Session Calm Check-In */
            <div data-testid="medito-checkin-panel" className="space-y-4">
              <div className="text-center">
                <div className="mx-auto mb-2 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--medito-sage-soft)] text-[var(--medito-sage)]">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-[var(--medito-text)]">
                  Session Complete — Calm Check-In
                </h3>
                <p className="mt-1 text-xs text-[var(--medito-muted)]">
                  How settled do you feel right now?
                </p>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {([1, 2, 3, 4, 5] as const).map((rating) => {
                  const selected = calmRating === rating;
                  return (
                    <button
                      key={rating}
                      type="button"
                      data-testid={`medito-checkin-rating-${rating}`}
                      onClick={() => setCalmRating(rating)}
                      className={`flex flex-col items-center rounded-2xl border px-2 py-2.5 text-center transition-colors ${
                        selected
                          ? 'border-[var(--medito-accent)] bg-[var(--medito-accent-soft)] text-[var(--medito-accent)]'
                          : 'border-[var(--medito-border)] bg-[var(--medito-canvas)] text-[var(--medito-text)]'
                      }`}
                    >
                      <span className="text-base font-bold">{rating}</span>
                      <span className="mt-0.5 text-[10px] font-medium">
                        {CALM_RATING_LABELS[rating].label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="text-center text-xs text-[var(--medito-muted)]">
                {CALM_RATING_LABELS[calmRating].hint}
              </p>

              <div>
                <label
                  htmlFor="medito-checkin-note"
                  className="mb-1.5 block text-xs font-semibold text-[var(--medito-muted)]"
                >
                  Brief reflection (optional)
                </label>
                <textarea
                  id="medito-checkin-note"
                  data-testid="medito-checkin-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Notice one shift in your breath, body, or mood..."
                  className="w-full rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] p-3 text-sm text-[var(--medito-text)]"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  data-testid="medito-checkin-skip"
                  onClick={onClose}
                  className="rounded-xl border border-[var(--medito-border)] px-4 py-2 text-xs font-semibold text-[var(--medito-muted)] hover:text-[var(--medito-text)]"
                >
                  Close Without Saving
                </button>
                <button
                  type="button"
                  data-testid="medito-checkin-save"
                  onClick={handleSaveCheckIn}
                  className="rounded-xl bg-[var(--medito-accent)] px-5 py-2 text-xs font-semibold text-[var(--medito-on-accent)] hover:bg-[var(--medito-accent-hover)]"
                >
                  Save to Mindfulness Journal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
