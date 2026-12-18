import type { NimiAppScope } from '@nimiplatform/app-shell';
import type {
  NimiLocalAppScenarioJob,
  NimiLocalAppScenarioJobSpec,
  NimiLocalAppTextMessage,
  NimiLocalAppTextTurnEvent,
  NimiLocalAppTextTurnInput,
} from '@nimiplatform/sdk/app';
import { createId } from '../medito/journalStats';
import type {
  GuidedStage,
  MeditationDurationMinutes,
  SavedAiScript,
} from '../medito/types';
import {
  getNimiSlotStateSafe,
  guardNimiRuntime,
  isNimiConnectionRequiredResult,
  NIMI_SLOTS,
  registerActiveNimiOperation,
  type NimiRequireRuntimeBlockedResult,
} from './runtime';

export const GUIDE_SLOT_ID = NIMI_SLOTS.guide;
export const VOICE_SLOT_ID = NIMI_SLOTS.voice;
export const TTS_PORTABLE_AUDIO_FORMAT = 'wav' as const;
export const TTS_MAX_TEXT_BYTES = 8192;

export type GuideSessionMode = 'meditation' | 'sleep-wind-down';

export interface GuidePromptInput {
  readonly mode: GuideSessionMode;
  readonly mood: string;
  readonly trigger: string;
  readonly durationMinutes: MeditationDurationMinutes;
}

export interface GeneratedMeditationScript {
  readonly id: string;
  readonly title: string;
  readonly mode: GuideSessionMode;
  readonly mood: string;
  readonly trigger: string;
  readonly durationMinutes: MeditationDurationMinutes;
  readonly intention: string;
  readonly openingCue: string;
  readonly stages: readonly GuidedStage[];
  readonly closingCue: string;
  readonly fullSpokenText: string;
}

export type GenerateScriptOutcome =
  | {
      readonly status: 'completed';
      readonly script: GeneratedMeditationScript;
      readonly rawText: string;
    }
  | { readonly status: 'cancelled'; readonly partialText: string }
  | {
      readonly status: 'connection-required';
      readonly blocked: NimiRequireRuntimeBlockedResult;
    }
  | {
      readonly status: 'failed';
      readonly message: string;
      readonly partialText: string;
    };

export type SynthesizeVoiceOutcome =
  | {
      readonly status: 'completed';
      readonly bytes: Uint8Array;
      readonly mimeType: string;
      readonly audioFormat: typeof TTS_PORTABLE_AUDIO_FORMAT;
    }
  | { readonly status: 'cancelled' }
  | {
      readonly status: 'connection-required';
      readonly blocked: NimiRequireRuntimeBlockedResult;
    }
  | { readonly status: 'failed'; readonly message: string };

export function extractJsonValue(rawText: string): unknown {
  const fencedMatches = [...rawText.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  for (const match of fencedMatches) {
    const body = match[1]?.trim();
    if (!body) continue;
    try {
      return JSON.parse(body);
    } catch {
      // Try next code fence.
    }
  }

  const trimmed = rawText.trim();
  const objStart = trimmed.indexOf('{');
  const objEnd = trimmed.lastIndexOf('}');
  if (objStart >= 0 && objEnd > objStart) {
    try {
      return JSON.parse(trimmed.slice(objStart, objEnd + 1));
    } catch {
      // Fall back to plain-text parsing.
    }
  }

  return null;
}

function stripMarkdownNoise(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function buildMeditationGuideMessages(
  input: GuidePromptInput,
): NimiLocalAppTextMessage[] {
  const isSleep = input.mode === 'sleep-wind-down';
  const systemPrompt = [
    'You are Medito AI Mindfulness Guide, a gentle, grounded, secular meditation script writer (non-medical wellness support).',
    isSleep
      ? 'Craft a serene sleep wind-down visualization with slow sensory cues, warm safety, and progressive body release.'
      : 'Craft a calm, compassionate guided meditation tailored directly to the user’s current mood and stress trigger.',
    'Keep language natural, unhurried, and easy to read aloud smoothly.',
    'Respond ONLY with a single JSON object matching this exact schema (no prose outside JSON):',
    '{',
    '  "title": "Short serene title (3-6 words)",',
    '  "intention": "One grounded sentence summarizing the session focus",',
    '  "openingCue": "2-3 calm sentences to settle posture and breath",',
    '  "stages": [',
    '    { "heading": "Stage Title", "minutes": 3, "cue": "2-4 unhurried sentences guiding breath, body, or imagery" }',
    '  ],',
    '  "closingCue": "2 gentle sentences returning to awareness or drifting into rest"',
    '}',
  ].join('\n');

  const userPrompt = [
    `Session mode: ${isSleep ? 'Sleep Wind-Down Visualization' : 'Guided Mindfulness Meditation'}`,
    `Target length: ${input.durationMinutes} minutes`,
    `Current mood: ${input.mood.trim() || 'Seeking calm'}`,
    input.trigger.trim()
      ? `Current stress trigger or intention: ${input.trigger.trim()}`
      : 'Current intention: Release everyday tension and reconnect with breath.',
    `Include 3 stages whose minutes sum approximately to ${input.durationMinutes}.`,
  ].join('\n');

  return [
    { role: 'system', text: systemPrompt },
    { role: 'user', text: userPrompt },
  ];
}

function assembleFullSpokenText(
  openingCue: string,
  stages: readonly GuidedStage[],
  closingCue: string,
): string {
  const parts = [
    openingCue.trim(),
    ...stages.map((s) => `${s.heading}. ${s.cue.trim()}`),
    closingCue.trim(),
  ].filter(Boolean);
  return parts.join('\n\n');
}

export function parseMeditationScriptOutput(
  rawText: string,
  defaults: GuidePromptInput,
): GeneratedMeditationScript | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fallbackTitle =
    defaults.mode === 'sleep-wind-down'
      ? `Sleep Wind-Down (${defaults.durationMinutes} min)`
      : `Guided ${defaults.mood.trim() || 'Calm'} Reset`;

  const parsed = extractJsonValue(trimmed);
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const rec = parsed as Record<string, unknown>;
    const title =
      typeof rec.title === 'string' && rec.title.trim()
        ? stripMarkdownNoise(rec.title).slice(0, 120)
        : fallbackTitle;
    const intention =
      typeof rec.intention === 'string' && rec.intention.trim()
        ? stripMarkdownNoise(rec.intention).slice(0, 240)
        : 'Meet this moment with slow breath and quiet presence.';
    const openingCue =
      typeof rec.openingCue === 'string' && rec.openingCue.trim()
        ? stripMarkdownNoise(rec.openingCue)
        : 'Find a supportive position, soften your shoulders, and take a slow breath in.';
    const closingCue =
      typeof rec.closingCue === 'string' && rec.closingCue.trim()
        ? stripMarkdownNoise(rec.closingCue)
        : defaults.mode === 'sleep-wind-down'
          ? 'Let your breath stay slow and soft as you drift gently toward sleep.'
          : 'Take one full breath and carry this steadiness gently into your day.';

    const rawStages = Array.isArray(rec.stages) ? rec.stages : [];
    const stages: GuidedStage[] = [];
    for (const item of rawStages) {
      if (!item || typeof item !== 'object') continue;
      const stageRec = item as Record<string, unknown>;
      const heading =
        typeof stageRec.heading === 'string' && stageRec.heading.trim()
          ? stripMarkdownNoise(stageRec.heading).slice(0, 100)
          : `Part ${stages.length + 1}`;
      const cue =
        typeof stageRec.cue === 'string' && stageRec.cue.trim()
          ? stripMarkdownNoise(stageRec.cue)
          : '';
      if (!cue) continue;
      const rawMins =
        typeof stageRec.minutes === 'number' && Number.isFinite(stageRec.minutes)
          ? stageRec.minutes
          : typeof stageRec.minutes === 'string'
            ? Number.parseFloat(stageRec.minutes)
            : Math.max(1, Math.round(defaults.durationMinutes / 3));
      const minutes = Math.max(1, Math.min(30, Math.round(Number.isFinite(rawMins) ? rawMins : 2)));
      stages.push({ heading, minutes, cue });
    }

    if (stages.length > 0) {
      const spokenFromModel =
        typeof rec.fullSpokenText === 'string' && rec.fullSpokenText.trim()
          ? stripMarkdownNoise(rec.fullSpokenText)
          : assembleFullSpokenText(openingCue, stages, closingCue);

      return {
        id: createId('ai-script'),
        title,
        mode: defaults.mode,
        mood: defaults.mood.trim() || 'Calm',
        trigger: defaults.trigger.trim(),
        durationMinutes: defaults.durationMinutes,
        intention,
        openingCue,
        stages,
        closingCue,
        fullSpokenText: spokenFromModel,
      };
    }
  }

  // Graceful plain-text/markdown fallback when a model replies in prose instead of JSON.
  const cleaned = stripMarkdownNoise(trimmed);
  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  if (paragraphs.length === 0) return null;

  let title = fallbackTitle;
  let bodyParagraphs = paragraphs;
  if (paragraphs.length > 1 && paragraphs[0]!.length <= 80 && !paragraphs[0]!.endsWith('.')) {
    title = paragraphs[0]!;
    bodyParagraphs = paragraphs.slice(1);
  }

  const openingCue = bodyParagraphs[0]!;
  const closingCue =
    bodyParagraphs.length >= 3
      ? bodyParagraphs[bodyParagraphs.length - 1]!
      : defaults.mode === 'sleep-wind-down'
        ? 'Rest quietly and allow sleep to arrive naturally.'
        : 'Take a deep breath and gently return to the room.';

  const middle =
    bodyParagraphs.length >= 3
      ? bodyParagraphs.slice(1, -1)
      : bodyParagraphs.length === 2
        ? [bodyParagraphs[1]!]
        : [bodyParagraphs[0]!];

  const perStageMinutes = Math.max(1, Math.round(defaults.durationMinutes / middle.length));
  const stages: GuidedStage[] = middle.map((paragraph, idx) => ({
    heading: `Step ${idx + 1}`,
    minutes: perStageMinutes,
    cue: paragraph,
  }));

  return {
    id: createId('ai-script'),
    title,
    mode: defaults.mode,
    mood: defaults.mood.trim() || 'Calm',
    trigger: defaults.trigger.trim(),
    durationMinutes: defaults.durationMinutes,
    intention:
      defaults.trigger.trim() || 'Arrive gently in this moment with steady breathing.',
    openingCue,
    stages,
    closingCue,
    fullSpokenText: assembleFullSpokenText(openingCue, stages, closingCue),
  };
}

export function toSavedAiScript(script: GeneratedMeditationScript): SavedAiScript {
  return {
    ...script,
    createdAt: new Date().toISOString(),
    source: 'nimi-ai-guide',
  };
}

export async function streamGenerateMeditationScript(input: {
  readonly prompt: GuidePromptInput;
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string, accumulated: string) => void;
}): Promise<GenerateScriptOutcome> {
  const guard = await guardNimiRuntime({
    feature: 'AI Meditation Guide',
    action: 'ai',
    slotId: GUIDE_SLOT_ID,
  });
  if (!guard.ok) {
    return { status: 'connection-required', blocked: guard };
  }

  const scope = guard.scope;
  if (scope.signal.aborted || input.signal?.aborted) {
    return { status: 'cancelled', partialText: '' };
  }

  let cancelled = false;
  let streamCancel: (() => Promise<void>) | null = null;
  const triggerCancel = () => {
    if (cancelled) return;
    cancelled = true;
    void streamCancel?.().catch(() => undefined);
  };

  const unregister = registerActiveNimiOperation(triggerCancel);
  const onCallerAbort = () => triggerCancel();
  const onScopeAbort = () => triggerCancel();
  input.signal?.addEventListener('abort', onCallerAbort, { once: true });
  scope.signal.addEventListener('abort', onScopeAbort, { once: true });

  let accumulated = '';
  let sawTerminal = false;

  try {
    const turnInput: NimiLocalAppTextTurnInput = {
      selection: { slotId: GUIDE_SLOT_ID },
      messages: buildMeditationGuideMessages(input.prompt),
      temperature: 0.7,
      maxTokens: 1600,
    };

    const stream = await scope.client.ai.text.streamTurn(turnInput);
    streamCancel = () => stream.cancel();

    if (cancelled || scope.signal.aborted || input.signal?.aborted) {
      await stream.cancel().catch(() => undefined);
      return { status: 'cancelled', partialText: accumulated };
    }

    for await (const event of stream as AsyncIterable<NimiLocalAppTextTurnEvent>) {
      if (cancelled || scope.signal.aborted || input.signal?.aborted) {
        await stream.cancel().catch(() => undefined);
        return { status: 'cancelled', partialText: accumulated };
      }
      if (event.type === 'delta') {
        accumulated += event.text;
        input.onDelta?.(event.text, accumulated);
      } else if (event.type === 'completed') {
        sawTerminal = true;
        break;
      } else if (event.type === 'failed') {
        sawTerminal = true;
        const message = event.actionHint
          ? `${event.reasonCode}: ${event.actionHint}`
          : `AI meditation guide failed (${event.reasonCode})`;
        return { status: 'failed', message, partialText: accumulated };
      }
    }

    if (!sawTerminal && cancelled) {
      return { status: 'cancelled', partialText: accumulated };
    }

    const script = parseMeditationScriptOutput(accumulated, input.prompt);
    if (!script) {
      return {
        status: 'failed',
        message: 'Could not build a guided meditation script from the model response.',
        partialText: accumulated,
      };
    }

    return {
      status: 'completed',
      script,
      rawText: accumulated,
    };
  } catch (error) {
    if (cancelled || scope.signal.aborted || input.signal?.aborted) {
      return { status: 'cancelled', partialText: accumulated };
    }
    if (isNimiConnectionRequiredResult(error)) {
      return { status: 'connection-required', blocked: error };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      partialText: accumulated,
    };
  } finally {
    unregister();
    input.signal?.removeEventListener('abort', onCallerAbort);
    scope.signal.removeEventListener('abort', onScopeAbort);
  }
}

/**
 * Prepares clean narration text safely within Nimi SDK TTS bounds (<= 8192 UTF-8 bytes).
 */
export function prepareTtsNarrationText(
  rawText: string,
  maxBytes: number = TTS_MAX_TEXT_BYTES,
): string {
  const cleaned = stripMarkdownNoise(rawText)
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';

  const encoder = new TextEncoder();
  if (encoder.encode(cleaned).byteLength <= maxBytes) {
    return cleaned;
  }

  // Truncate cleanly at sentence or word boundary without splitting multi-byte UTF-8 characters.
  let end = cleaned.length;
  while (end > 0 && encoder.encode(cleaned.slice(0, end)).byteLength > maxBytes) {
    end = Math.floor(end * 0.9);
  }
  const slice = cleaned.slice(0, end);
  const lastSentence = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
  if (lastSentence > slice.length * 0.5) {
    return slice.slice(0, lastSentence + 1).trim();
  }
  return slice.trim();
}

export type SpeechSynthesizeSpec = Extract<
  NimiLocalAppScenarioJobSpec,
  { readonly type: 'speech-synthesize' }
>;

/**
 * Builds a validated portable WAV speech synthesis spec for Nimi Runtime (`audio.synthesize`).
 */
export function buildSpeechSynthesizeSpec(input: {
  readonly text: string;
  readonly language?: string;
  readonly speed?: number;
  readonly voiceId?: string;
}): SpeechSynthesizeSpec | null {
  const text = prepareTtsNarrationText(input.text);
  if (!text) return null;

  const language = (input.language || 'en-US').trim().slice(0, 64) || 'en-US';
  const rawSpeed =
    typeof input.speed === 'number' && Number.isFinite(input.speed)
      ? input.speed
      : 0.9;
  const speed = Math.round(Math.max(0.65, Math.min(1.35, rawSpeed)) * 100) / 100;
  const trimmedVoice = input.voiceId?.trim() || '';

  return {
    type: 'speech-synthesize',
    text,
    language,
    audioFormat: TTS_PORTABLE_AUDIO_FORMAT,
    speed,
    emotion: '',
    voiceRef: trimmedVoice ? { type: 'preset', id: trimmedVoice } : null,
    timingMode: 'none',
    voiceRenderHints: null,
  };
}

function isTerminalJobStatus(status: NimiLocalAppScenarioJob['status']): boolean {
  return (
    status === 'completed' ||
    status === 'failed' ||
    status === 'canceled' ||
    status === 'timeout'
  );
}

async function awaitScenarioJobTerminal(
  scope: NimiAppScope,
  initialJob: NimiLocalAppScenarioJob,
  signal?: AbortSignal,
): Promise<NimiLocalAppScenarioJob> {
  if (isTerminalJobStatus(initialJob.status)) {
    return initialJob;
  }

  let canceled = false;
  let cancelSub: (() => Promise<void>) | null = null;
  const abortJob = () => {
    if (canceled) return;
    canceled = true;
    void cancelSub?.().catch(() => undefined);
    void scope.client.ai.scenarioJobs
      .cancel(initialJob.jobId, 'caller_cancelled')
      .catch(() => undefined);
  };

  const unregister = registerActiveNimiOperation(abortJob);
  const onCallerAbort = () => abortJob();
  const onScopeAbort = () => abortJob();
  signal?.addEventListener('abort', onCallerAbort, { once: true });
  scope.signal.addEventListener('abort', onScopeAbort, { once: true });

  try {
    if (typeof scope.client.ai.scenarioJobs.subscribe === 'function') {
      const sub = await scope.client.ai.scenarioJobs.subscribe(initialJob.jobId);
      cancelSub = () => sub.cancel();
      for await (const event of sub) {
        if (canceled || signal?.aborted || scope.signal.aborted) {
          await sub.cancel().catch(() => undefined);
          return { ...event.job, status: 'canceled' };
        }
        if (isTerminalJobStatus(event.job.status)) {
          return event.job;
        }
      }
    }

    const fetched = await scope.client.ai.scenarioJobs.get(initialJob.jobId);
    return fetched.job;
  } finally {
    unregister();
    signal?.removeEventListener('abort', onCallerAbort);
    scope.signal.removeEventListener('abort', onScopeAbort);
  }
}

async function extractPrimaryWavArtifact(
  scope: NimiAppScope,
  job: NimiLocalAppScenarioJob,
): Promise<{ readonly bytes: Uint8Array; readonly mimeType: string } | null> {
  const artifact =
    job.artifacts.find((entry) => entry.artifactRole === 'primary') ??
    job.artifacts[0];
  if (!artifact) return null;

  if (artifact.bytes && artifact.bytes.byteLength > 0) {
    return {
      bytes: artifact.bytes,
      mimeType: artifact.mimeType || 'audio/wav',
    };
  }
  if (artifact.artifactId) {
    const read = await scope.client.ai.artifacts.read(artifact.artifactId);
    if (read.bytes && read.bytes.byteLength > 0) {
      return {
        bytes: read.bytes,
        mimeType: read.mimeType || artifact.mimeType || 'audio/wav',
      };
    }
  }
  return null;
}

/**
 * Optional Nimi TTS voice read-aloud (`voice` slot, `audio.synthesize`) using portable `audioFormat: 'wav'`.
 */
export async function synthesizeMeditationVoice(input: {
  readonly text: string;
  readonly language?: string;
  readonly speed?: number;
  readonly signal?: AbortSignal;
}): Promise<SynthesizeVoiceOutcome> {
  const slotState = getNimiSlotStateSafe(VOICE_SLOT_ID);
  const spec = buildSpeechSynthesizeSpec({
    text: input.text,
    language: input.language,
    speed: input.speed,
    voiceId: slotState?.voiceId,
  });
  if (!spec) {
    return { status: 'failed', message: 'No meditation narration text available to speak.' };
  }

  const guard = await guardNimiRuntime({
    feature: 'AI Meditation Voice Read-Aloud',
    action: 'ai',
    slotId: VOICE_SLOT_ID,
  });
  if (!guard.ok) {
    return { status: 'connection-required', blocked: guard };
  }

  const scope = guard.scope;
  if (scope.signal.aborted || input.signal?.aborted) {
    return { status: 'cancelled' };
  }

  try {
    const submitted = await scope.client.ai.scenarioJobs.submit(spec, {
      selection: { slotId: VOICE_SLOT_ID },
    });

    const terminal = await awaitScenarioJobTerminal(scope, submitted.job, input.signal);
    if (terminal.status === 'canceled') {
      return { status: 'cancelled' };
    }
    if (terminal.status !== 'completed') {
      const detail = terminal.reasonDetail || terminal.reasonCode || terminal.status;
      return {
        status: 'failed',
        message: `Voice synthesis did not complete (${detail}).`,
      };
    }

    const artifact = await extractPrimaryWavArtifact(scope, terminal);
    if (!artifact || artifact.bytes.byteLength === 0) {
      return {
        status: 'failed',
        message: 'Voice model returned empty audio.',
      };
    }

    return {
      status: 'completed',
      bytes: artifact.bytes,
      mimeType: artifact.mimeType || 'audio/wav',
      audioFormat: TTS_PORTABLE_AUDIO_FORMAT,
    };
  } catch (error) {
    if (input.signal?.aborted || scope.signal.aborted) {
      return { status: 'cancelled' };
    }
    if (isNimiConnectionRequiredResult(error)) {
      return { status: 'connection-required', blocked: error };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
