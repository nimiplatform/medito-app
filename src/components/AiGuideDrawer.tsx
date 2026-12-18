import {
  BookmarkPlus,
  Check,
  Moon,
  Play,
  Sparkles,
  Square,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DURATION_PRESETS } from '../medito/curatedPacks';
import type { MeditationDurationMinutes, SavedAiScript } from '../medito/types';
import {
  streamGenerateMeditationScript,
  synthesizeMeditationVoice,
  toSavedAiScript,
  type GeneratedMeditationScript,
  type GuideSessionMode,
} from '../nimi/guide';

export interface AiGuideDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onSaveScript: (script: SavedAiScript) => void;
  readonly onStartTimedScript: (script: GeneratedMeditationScript) => void;
}

const MOOD_PRESETS = [
  'Stressed',
  'Anxious',
  'Scattered',
  'Tired',
  'Restless',
  'Grateful',
] as const;

const EXAMPLE_TRIGGER =
  'Long afternoon of back-to-back deadlines; shoulders feel tight and thoughts keep replaying my to-do list.';

export function AiGuideDrawer({
  open,
  onClose,
  onSaveScript,
  onStartTimedScript,
}: AiGuideDrawerProps) {
  const [mode, setMode] = useState<GuideSessionMode>('meditation');
  const [mood, setMood] = useState<string>('Stressed');
  const [trigger, setTrigger] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<MeditationDurationMinutes>(10);

  const [generating, setGenerating] = useState<boolean>(false);
  const [streamPreview, setStreamPreview] = useState<string>('');
  const [script, setScript] = useState<GeneratedMeditationScript | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Optional Nimi TTS WAV voice state
  const [speaking, setSpeaking] = useState<boolean>(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string>('');

  const textAbortRef = useRef<AbortController | null>(null);
  const voiceAbortRef = useRef<AbortController | null>(null);

  const revokeAudioUrl = (url: string | null) => {
    if (url && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
  };

  useEffect(() => {
    return () => {
      textAbortRef.current?.abort();
      voiceAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    return () => {
      revokeAudioUrl(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (document.activeElement?.tagName.toUpperCase() === 'NIMI-SHELL') return;
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const stopAll = () => {
    textAbortRef.current?.abort();
    textAbortRef.current = null;
    voiceAbortRef.current?.abort();
    voiceAbortRef.current = null;
  };

  if (!open) return null;

  const handleGenerate = async () => {
    stopAll();
    const controller = new AbortController();
    textAbortRef.current = controller;

    setGenerating(true);
    setErrorMessage('');
    setVoiceNotice('');
    setStreamPreview('');
    setScript(null);
    setSavedId(null);
    setAudioUrl((prev) => {
      revokeAudioUrl(prev);
      return null;
    });

    const outcome = await streamGenerateMeditationScript({
      prompt: {
        mode,
        mood,
        trigger,
        durationMinutes,
      },
      signal: controller.signal,
      onDelta: (_d, acc) => setStreamPreview(acc),
    });

    if (textAbortRef.current === controller) {
      textAbortRef.current = null;
    }
    setGenerating(false);

    if (outcome.status === 'connection-required' || outcome.status === 'cancelled') {
      return;
    }
    if (outcome.status === 'failed') {
      setErrorMessage(outcome.message);
      return;
    }
    setScript(outcome.script);
  };

  const handleSave = () => {
    if (!script) return;
    onSaveScript(toSavedAiScript(script));
    setSavedId(script.id);
  };

  const handleStartTimed = () => {
    if (!script) return;
    onStartTimedScript(script);
    onClose();
  };

  const handleSpeakWav = async () => {
    if (!script) return;
    voiceAbortRef.current?.abort();
    const controller = new AbortController();
    voiceAbortRef.current = controller;

    setSpeaking(true);
    setVoiceNotice('');
    setErrorMessage('');

    const outcome = await synthesizeMeditationVoice({
      text: script.fullSpokenText,
      language: 'en-US',
      speed: 0.9,
      signal: controller.signal,
    });

    if (voiceAbortRef.current === controller) {
      voiceAbortRef.current = null;
    }
    setSpeaking(false);

    if (outcome.status === 'connection-required' || outcome.status === 'cancelled') {
      return;
    }
    if (outcome.status === 'failed') {
      setVoiceNotice(outcome.message);
      return;
    }

    const bytesCopy = new Uint8Array(outcome.bytes.byteLength);
    bytesCopy.set(outcome.bytes);
    const blob = new Blob([bytesCopy], { type: outcome.mimeType || 'audio/wav' });
    const nextUrl = URL.createObjectURL(blob);
    setAudioUrl((prev) => {
      revokeAudioUrl(prev);
      return nextUrl;
    });
    setVoiceNotice('WAV narration ready — press play below to listen.');
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="medito-ai-drawer-title"
        data-testid="medito-ai-drawer"
        className="flex h-full w-full max-w-xl flex-col border-l border-[var(--medito-border)] bg-[var(--medito-surface)] shadow-2xl"
      >
        {/* Drawer Header: ONLY place where <nimi-model-pill> is mounted */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--medito-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[var(--medito-accent)]" aria-hidden="true" />
            <h2
              id="medito-ai-drawer-title"
              className="text-base font-bold text-[var(--medito-text)]"
            >
              AI Meditation Guide
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <nimi-model-pill slot-id="guide" />
            <button
              type="button"
              data-testid="medito-ai-close-btn"
              onClick={() => {
                stopAll();
                onClose();
              }}
              aria-label="Close AI Meditation Guide"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--medito-muted)] hover:bg-[var(--medito-surface-muted)] hover:text-[var(--medito-text)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <p className="rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--medito-muted)]">
            AI-generated meditation scripts and optional voice narration run on demand through Nimi
            Runtime for everyday mindfulness and relaxation — not medical or clinical therapy.
          </p>

          {errorMessage && (
            <div
              role="alert"
              data-testid="medito-ai-error"
              className="rounded-2xl border border-red-400/50 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800 dark:bg-red-950/60 dark:text-red-200"
            >
              {errorMessage}
            </div>
          )}

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="medito-ai-mode-meditation"
              onClick={() => setMode('meditation')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                mode === 'meditation'
                  ? 'border-[var(--medito-accent)] bg-[var(--medito-accent-soft)] text-[var(--medito-accent)]'
                  : 'border-[var(--medito-border)] bg-[var(--medito-canvas)] text-[var(--medito-muted)]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Guided Meditation</span>
            </button>

            <button
              type="button"
              data-testid="medito-ai-mode-sleep"
              onClick={() => setMode('sleep-wind-down')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                mode === 'sleep-wind-down'
                  ? 'border-[var(--medito-sleep)] bg-[var(--medito-sleep-soft)] text-[var(--medito-sleep)]'
                  : 'border-[var(--medito-border)] bg-[var(--medito-canvas)] text-[var(--medito-muted)]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sleep Wind-Down</span>
            </button>
          </div>

          {/* Mood Selector */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-[var(--medito-muted)]">
              How are you arriving right now?
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MOOD_PRESETS.map((preset) => {
                const selected = mood === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    data-testid={`medito-ai-mood-${preset.toLowerCase()}`}
                    onClick={() => setMood(preset)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? 'bg-[var(--medito-accent)] text-[var(--medito-on-accent)]'
                        : 'border border-[var(--medito-border)] bg-[var(--medito-canvas)] text-[var(--medito-text)]'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stress Trigger / Intention */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="medito-ai-trigger"
                className="text-xs font-semibold text-[var(--medito-muted)]"
              >
                What&apos;s on your mind or stressing you? (optional)
              </label>
              <button
                type="button"
                data-testid="medito-ai-load-example"
                onClick={() => setTrigger(EXAMPLE_TRIGGER)}
                className="text-xs font-semibold text-[var(--medito-accent)] underline"
              >
                Load example
              </button>
            </div>
            <textarea
              id="medito-ai-trigger"
              data-testid="medito-ai-trigger-input"
              rows={3}
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              placeholder="e.g., Racing thoughts before bed, tight shoulders after meetings, wanting gentle focus..."
              className="w-full rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] p-3 text-sm text-[var(--medito-text)]"
            />
          </div>

          {/* Length & Generate Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {DURATION_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  data-testid={`medito-ai-duration-${mins}`}
                  onClick={() => setDurationMinutes(mins)}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
                    durationMinutes === mins
                      ? 'bg-[var(--medito-accent)] text-[var(--medito-on-accent)]'
                      : 'border border-[var(--medito-border)] bg-[var(--medito-canvas)] text-[var(--medito-text)]'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="medito-ai-generate-btn"
                disabled={generating}
                onClick={handleGenerate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--medito-accent)] px-4 py-2 text-xs font-semibold text-[var(--medito-on-accent)] hover:bg-[var(--medito-accent-hover)] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{generating ? 'Crafting script...' : 'Generate Script'}</span>
              </button>

              {generating && (
                <button
                  type="button"
                  data-testid="medito-ai-stop-btn"
                  onClick={stopAll}
                  className="inline-flex items-center gap-1 rounded-xl bg-[var(--medito-danger)] px-3 py-2 text-xs font-semibold text-white"
                >
                  <Square className="h-3 w-3" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              )}
            </div>
          </div>

          {generating && streamPreview && (
            <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] p-3 font-mono text-xs text-[var(--medito-muted)]">
              {streamPreview}
            </pre>
          )}

          {/* Generated Script Output Card */}
          {script && (
            <article
              data-testid="medito-ai-script-card"
              className="space-y-4 rounded-3xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] p-5"
            >
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--medito-accent)]">
                  AI Generated · {script.durationMinutes} min · {script.mood}
                </div>
                <h3 className="text-base font-bold text-[var(--medito-text)]">
                  {script.title}
                </h3>
                <p className="text-xs italic text-[var(--medito-muted)]">
                  {script.intention}
                </p>
              </div>

              {/* 1-Click Save & Start Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="medito-ai-start-session-btn"
                  onClick={handleStartTimed}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--medito-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--medito-on-accent)] hover:bg-[var(--medito-accent-hover)]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Start Timed Session</span>
                </button>

                <button
                  type="button"
                  data-testid="medito-ai-save-session-btn"
                  disabled={savedId === script.id}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--medito-border)] bg-[var(--medito-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--medito-text)] hover:border-[var(--medito-accent)] disabled:opacity-60"
                >
                  {savedId === script.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--medito-sage)]" aria-hidden="true" />
                      <span>Saved to Studio</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save as Session</span>
                    </>
                  )}
                </button>
              </div>

              {/* Guided Script Stages */}
              <div className="space-y-2.5 text-xs leading-relaxed text-[var(--medito-text)]">
                <div className="rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-3">
                  <div className="font-bold text-[var(--medito-muted)]">Opening</div>
                  <p className="mt-1">{script.openingCue}</p>
                </div>

                {script.stages.map((stage, idx) => (
                  <div
                    key={`${stage.heading}-${idx}`}
                    className="rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--medito-text)]">
                        {stage.heading}
                      </span>
                      <span className="text-[11px] font-medium text-[var(--medito-muted)]">
                        ~{stage.minutes} min
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--medito-text)]/90">{stage.cue}</p>
                  </div>
                ))}

                <div className="rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-3">
                  <div className="font-bold text-[var(--medito-muted)]">Closing</div>
                  <p className="mt-1">{script.closingCue}</p>
                </div>
              </div>

              {/* Optional Nimi TTS Voice Read-Aloud (audioFormat: 'wav') */}
              <div className="space-y-2.5 rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--medito-text)]">
                    <Volume2 className="h-3.5 w-3.5 text-[var(--medito-sage)]" aria-hidden="true" />
                    <span>Optional Voice Read-Aloud (WAV)</span>
                  </div>
                  <nimi-model-pill slot-id="voice" />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="medito-ai-speak-btn"
                    disabled={speaking}
                    onClick={handleSpeakWav}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--medito-sage)] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{speaking ? 'Synthesizing WAV voice...' : 'Read Aloud with Nimi Voice'}</span>
                  </button>

                  {speaking && (
                    <button
                      type="button"
                      onClick={() => voiceAbortRef.current?.abort()}
                      className="rounded-xl border border-[var(--medito-border)] px-3 py-1.5 text-xs font-semibold text-[var(--medito-muted)]"
                    >
                      Cancel Voice
                    </button>
                  )}
                </div>

                {voiceNotice && (
                  <p
                    role="status"
                    data-testid="medito-ai-voice-status"
                    className="text-xs text-[var(--medito-muted)]"
                  >
                    {voiceNotice}
                  </p>
                )}

                {audioUrl && (
                  <audio
                    controls
                    src={audioUrl}
                    data-testid="medito-ai-audio-player"
                    className="w-full"
                  />
                )}
              </div>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
