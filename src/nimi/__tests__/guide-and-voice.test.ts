import type { NimiAppScope } from '@nimiplatform/app-shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildSpeechSynthesizeSpec,
  GUIDE_SLOT_ID,
  parseMeditationScriptOutput,
  prepareTtsNarrationText,
  streamGenerateMeditationScript,
  synthesizeMeditationVoice,
  TTS_PORTABLE_AUDIO_FORMAT,
  VOICE_SLOT_ID,
} from '../guide';
import {
  abortAllActiveNimiOperations,
  NIMI_CONNECTION_REQUIRED_REASON_CODE,
  setRequireRuntimeOverride,
} from '../runtime';

function makeMockScope(overrides?: {
  streamTurn?: ReturnType<typeof vi.fn>;
  submitJob?: ReturnType<typeof vi.fn>;
  subscribeJob?: ReturnType<typeof vi.fn>;
  getJob?: ReturnType<typeof vi.fn>;
  cancelJob?: ReturnType<typeof vi.fn>;
  readArtifact?: ReturnType<typeof vi.fn>;
  controller?: AbortController;
}): NimiAppScope {
  const controller = overrides?.controller ?? new AbortController();
  return {
    viewKey: 'test-view',
    signal: controller.signal,
    client: {
      ai: {
        text: {
          streamTurn: overrides?.streamTurn ?? vi.fn(),
        },
        scenarioJobs: {
          submit: overrides?.submitJob ?? vi.fn(),
          subscribe: overrides?.subscribeJob ?? vi.fn(),
          get: overrides?.getJob ?? vi.fn(),
          cancel: overrides?.cancelJob ?? vi.fn().mockResolvedValue({ job: { status: 'canceled' } }),
        },
        artifacts: {
          read: overrides?.readArtifact ?? vi.fn(),
        },
      },
    },
  } as unknown as NimiAppScope;
}

describe('AI Meditation Guide parser & WAV TTS guard', () => {
  afterEach(() => {
    setRequireRuntimeOverride(null);
    abortAllActiveNimiOperations();
  });

  it('parses fenced JSON meditation scripts cleanly', () => {
    const raw = [
      '```json',
      JSON.stringify({
        title: 'Quiet Harbor Reset',
        intention: 'Release shoulder tightness after a demanding afternoon.',
        openingCue: 'Rest your hands lightly and let your exhale lengthen.',
        stages: [
          { heading: 'Soften the Jaw', minutes: 3, cue: 'Unclench the jaw and let the tongue rest.' },
          { heading: 'Steady Breath', minutes: 4, cue: 'Follow each quiet rise and fall of the chest.' },
          { heading: 'Open Stillness', minutes: 3, cue: 'Sense the quiet space around your thoughts.' },
        ],
        closingCue: 'Take one full breath and open your eyes gently.',
      }),
      '```',
    ].join('\n');

    const parsed = parseMeditationScriptOutput(raw, {
      mode: 'meditation',
      mood: 'Stressed',
      trigger: 'Back-to-back deadlines',
      durationMinutes: 10,
    });

    expect(parsed).not.toBeNull();
    expect(parsed!.title).toBe('Quiet Harbor Reset');
    expect(parsed!.stages).toHaveLength(3);
    expect(parsed!.fullSpokenText).toContain('Soften the Jaw.');
    expect(parsed!.fullSpokenText).toContain('Take one full breath');
  });

  it('falls back gracefully for plain-text/markdown responses and rejects blank text', () => {
    const prose = [
      '# Twilight Cabin Rest',
      '',
      'Let your shoulders drop heavily into the mattress and soften your gaze.',
      '',
      'Picture warm rain tapping lightly against wooden windowpanes while every muscle unwinds.',
      '',
      'Drift easily into quiet, restorative sleep.',
    ].join('\n');

    const parsed = parseMeditationScriptOutput(prose, {
      mode: 'sleep-wind-down',
      mood: 'Tired',
      trigger: 'Late evening restlessness',
      durationMinutes: 15,
    });

    expect(parsed).not.toBeNull();
    expect(parsed!.title).toBe('Twilight Cabin Rest');
    expect(parsed!.openingCue).toContain('mattress');
    expect(parsed!.stages).toHaveLength(1);
    expect(parsed!.closingCue).toContain('restorative sleep');

    expect(
      parseMeditationScriptOutput('   ', {
        mode: 'meditation',
        mood: 'Calm',
        trigger: '',
        durationMinutes: 5,
      }),
    ).toBeNull();
  });

  it('streams guide slot text turns and handles connection-required cleanly', async () => {
    setRequireRuntimeOverride(async () => ({
      ok: false,
      reason: 'disconnected',
      reasonCode: NIMI_CONNECTION_REQUIRED_REASON_CODE,
      prompted: true,
    }));

    const blocked = await streamGenerateMeditationScript({
      prompt: { mode: 'meditation', mood: 'Anxious', trigger: 'Busy morning', durationMinutes: 5 },
    });
    expect(blocked.status).toBe('connection-required');

    const chunks = [
      {
        type: 'delta',
        text: JSON.stringify({
          title: 'Five-Minute Calm',
          intention: 'Steady your breath.',
          openingCue: 'Sit comfortably.',
          stages: [{ heading: 'Anchor Breath', minutes: 5, cue: 'Breathe slowly in and out.' }],
          closingCue: 'Return gently.',
        }),
      },
      { type: 'completed' },
    ];

    const streamTurn = vi.fn().mockResolvedValue({
      cancel: vi.fn().mockResolvedValue(undefined),
      async *[Symbol.asyncIterator]() {
        for (const ev of chunks) yield ev;
      },
    });
    const scope = makeMockScope({ streamTurn });

    setRequireRuntimeOverride(async (opts) => {
      expect(opts?.slotId).toBe(GUIDE_SLOT_ID);
      return { ok: true, scope };
    });

    const outcome = await streamGenerateMeditationScript({
      prompt: { mode: 'meditation', mood: 'Anxious', trigger: 'Busy morning', durationMinutes: 5 },
    });
    expect(outcome.status).toBe('completed');
    if (outcome.status === 'completed') {
      expect(outcome.script.title).toBe('Five-Minute Calm');
    }
    expect(streamTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        selection: { slotId: GUIDE_SLOT_ID },
      }),
    );
  });

  it('guards WAV TTS spec: rejects blank text, enforces audioFormat wav, clamps speed and byte size', () => {
    expect(buildSpeechSynthesizeSpec({ text: '   ' })).toBeNull();

    const spec = buildSpeechSynthesizeSpec({
      text: '**Breathe in** slowly, and let your shoulders soften.',
      speed: 2.5,
      voiceId: 'calm-en-1',
    });
    expect(spec).not.toBeNull();
    expect(spec!.type).toBe('speech-synthesize');
    expect(spec!.audioFormat).toBe(TTS_PORTABLE_AUDIO_FORMAT);
    expect(spec!.audioFormat).toBe('wav');
    expect(spec!.speed).toBe(1.35);
    expect(spec!.text).toBe('Breathe in slowly, and let your shoulders soften.');
    expect(spec!.voiceRef).toEqual({ type: 'preset', id: 'calm-en-1' });

    const longSentence = 'Breathe calmly and soften your shoulders. '.repeat(400);
    const bounded = prepareTtsNarrationText(longSentence, 512);
    expect(new TextEncoder().encode(bounded).byteLength).toBeLessThanOrEqual(512);
    expect(bounded.endsWith('.')).toBe(true);
  });

  it('synthesizes WAV audio via voice slot and reads artifact bytes when not inline', async () => {
    const wavHeader = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00]); // "RIFF..."
    const submitJob = vi.fn().mockResolvedValue({
      job: {
        jobId: 'tts-job-1',
        scenarioType: 'speech-synthesize',
        status: 'running',
        artifacts: [],
      },
    });
    const subscribeJob = vi.fn().mockResolvedValue({
      cancel: vi.fn().mockResolvedValue(undefined),
      async *[Symbol.asyncIterator]() {
        yield {
          eventType: 'completed',
          job: {
            jobId: 'tts-job-1',
            scenarioType: 'speech-synthesize',
            status: 'completed',
            artifacts: [
              {
                artifactRole: 'primary',
                artifactId: 'art-wav-1',
                mimeType: 'audio/wav',
                bytes: new Uint8Array(0),
              },
            ],
          },
        };
      },
    });
    const readArtifact = vi.fn().mockResolvedValue({
      bytes: wavHeader,
      mimeType: 'audio/wav',
      sizeBytes: wavHeader.byteLength,
    });

    const scope = makeMockScope({ submitJob, subscribeJob, readArtifact });
    setRequireRuntimeOverride(async (opts) => {
      expect(opts?.slotId).toBe(VOICE_SLOT_ID);
      return { ok: true, scope };
    });

    const outcome = await synthesizeMeditationVoice({
      text: 'Close your eyes and take one slow, steady breath.',
    });

    expect(outcome.status).toBe('completed');
    if (outcome.status === 'completed') {
      expect(outcome.audioFormat).toBe('wav');
      expect(outcome.mimeType).toBe('audio/wav');
      expect(outcome.bytes.byteLength).toBe(wavHeader.byteLength);
    }
    expect(submitJob).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'speech-synthesize',
        audioFormat: 'wav',
      }),
      { selection: { slotId: VOICE_SLOT_ID } },
    );
    expect(readArtifact).toHaveBeenCalledWith('art-wav-1');
  });

  it('rejects empty narration without prompting Nimi Runtime', async () => {
    const spy = vi.fn();
    setRequireRuntimeOverride(spy);
    const result = await synthesizeMeditationVoice({ text: '   ' });
    expect(result.status).toBe('failed');
    expect(spy).not.toHaveBeenCalled();
  });
});
