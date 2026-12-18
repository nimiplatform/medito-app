import type { NimiAppScope, NimiShellElement } from '@nimiplatform/app-shell';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { MEDITO_STORAGE_KEY } from '../../medito/storage';
import {
  getActiveNimiOperationCount,
  registerActiveNimiOperation,
  setRequireRuntimeOverride,
  startPassiveNimiLifecycleObserver,
} from '../runtime';

describe('Medito Nimi App journeys & transient disconnect safety', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    setRequireRuntimeOverride(null);
    vi.restoreAllMocks();
  });

  it('renders Studio cleanly with ZERO permanent Nimi model pills or chrome outside AI Guide drawer', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId('medito-studio-view')).toBeInTheDocument();
    expect(document.querySelectorAll('nimi-model-pill')).toHaveLength(0);

    // All 6 curated packs are rendered
    for (const packId of [
      'beginner-mindfulness',
      'stress-anxiety',
      'focus-reset',
      'walking',
      'gratitude',
      'sleep-wind-down',
    ]) {
      expect(screen.getByTestId(`medito-pack-card-${packId}`)).toBeInTheDocument();
    }

    // Open on-demand AI Guide drawer -> now <nimi-model-pill> appears ONLY inside drawer
    await user.click(screen.getByTestId('medito-open-ai-guide-btn'));
    const drawer = screen.getByTestId('medito-ai-drawer');
    expect(drawer).toBeInTheDocument();
    expect(drawer.querySelectorAll('nimi-model-pill').length).toBeGreaterThanOrEqual(1);
    expect(document.querySelectorAll('nimi-model-pill')).toHaveLength(
      drawer.querySelectorAll('nimi-model-pill').length,
    );

    // Closing drawer removes all <nimi-model-pill> elements again
    await user.click(screen.getByTestId('medito-ai-close-btn'));
    expect(document.querySelectorAll('nimi-model-pill')).toHaveLength(0);
  });

  it('runs Meditation Session Timer, completes Calm Check-In, and updates Journal stats', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Select Sleep Wind-Down pack and start a session
    await user.click(screen.getByTestId('medito-pack-card-sleep-wind-down'));
    await user.click(screen.getByTestId('medito-session-start-sleep-rainy-night'));

    expect(screen.getByTestId('medito-session-timer-modal')).toBeInTheDocument();
    expect(screen.getByTestId('medito-timer-display')).toHaveTextContent('15:00');

    // Switch duration preset to 5 min before starting
    await user.click(screen.getByTestId('medito-timer-duration-5'));
    expect(screen.getByTestId('medito-timer-display')).toHaveTextContent('05:00');

    // Start -> Pause -> Finish -> Check-in -> Save to Journal
    await user.click(screen.getByTestId('medito-timer-toggle'));
    expect(screen.getByTestId('medito-timer-toggle')).toHaveTextContent('Pause');
    await user.click(screen.getByTestId('medito-timer-toggle'));
    expect(screen.getByTestId('medito-timer-toggle')).toHaveTextContent('Resume');

    await user.click(screen.getByTestId('medito-timer-finish'));
    expect(screen.getByTestId('medito-checkin-panel')).toBeInTheDocument();

    await user.click(screen.getByTestId('medito-checkin-rating-5'));
    await user.type(screen.getByTestId('medito-checkin-note'), 'Felt deeply rested.');
    await user.click(screen.getByTestId('medito-checkin-save'));

    // Navigate to Journal and confirm the newly logged entry is visible
    await user.click(screen.getByTestId('medito-tab-journal'));
    expect(screen.getByTestId('medito-stat-total-sessions')).toHaveTextContent('7');
    expect(screen.getByText('Felt deeply rested.')).toBeInTheDocument();
  });

  it('switches Breathing Pacer patterns and logs practice to Mindfulness Journal', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByTestId('medito-tab-breathe'));
    expect(screen.getByTestId('medito-breathe-view')).toBeInTheDocument();
    expect(screen.getByTestId('medito-breath-phase-label')).toHaveTextContent('Inhale');

    await user.click(screen.getByTestId('medito-breath-pattern-calm-4-7-8'));
    await user.click(screen.getByTestId('medito-breath-pattern-coherent-5-5'));
    expect(screen.getByTestId('medito-breath-phase-countdown')).toHaveTextContent('5.5s');

    await user.click(screen.getByTestId('medito-breath-log'));
    expect(screen.getByTestId('medito-breath-status')).toHaveTextContent('Coherent Breathing');

    await user.click(screen.getByTestId('medito-tab-journal'));
    expect(screen.getByTestId('medito-stat-total-sessions')).toHaveTextContent('7');
  });

  it('generates AI meditation script on demand, saves it to Studio, and synthesizes WAV read-aloud', async () => {
    const user = userEvent.setup();
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:medito-wav-test');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    const mockScope = {
      viewKey: 'medito-test',
      signal: new AbortController().signal,
      client: {
        ai: {
          text: {
            streamTurn: vi.fn().mockResolvedValue({
              cancel: vi.fn().mockResolvedValue(undefined),
              async *[Symbol.asyncIterator]() {
                yield {
                  type: 'delta',
                  text: JSON.stringify({
                    title: 'Evening Shoulder Release',
                    intention: 'Unwind tension after long meetings.',
                    openingCue: 'Settle comfortably and breathe out slowly.',
                    stages: [
                      {
                        heading: 'Soften the Shoulders',
                        minutes: 5,
                        cue: 'Let both shoulders drop away from your ears.',
                      },
                    ],
                    closingCue: 'Carry this warmth into your evening.',
                  }),
                };
                yield { type: 'completed' };
              },
            }),
          },
          scenarioJobs: {
            submit: vi.fn().mockResolvedValue({
              job: {
                jobId: 'voice-job-1',
                scenarioType: 'speech-synthesize',
                status: 'completed',
                artifacts: [
                  {
                    artifactRole: 'primary',
                    artifactId: 'wav-art-1',
                    mimeType: 'audio/wav',
                    bytes: new Uint8Array([82, 73, 70, 70]),
                  },
                ],
              },
            }),
          },
          artifacts: { read: vi.fn() },
        },
      },
    } as unknown as NimiAppScope;

    setRequireRuntimeOverride(async () => ({ ok: true, scope: mockScope }));

    render(<App />);
    await user.click(screen.getByTestId('medito-open-ai-guide-btn'));
    await user.click(screen.getByTestId('medito-ai-load-example'));
    await user.click(screen.getByTestId('medito-ai-generate-btn'));

    expect(await screen.findByTestId('medito-ai-script-card')).toBeInTheDocument();
    expect(screen.getByText('Evening Shoulder Release')).toBeInTheDocument();

    // Synthesize WAV read-aloud
    await user.click(screen.getByTestId('medito-ai-speak-btn'));
    expect(await screen.findByTestId('medito-ai-audio-player')).toBeInTheDocument();
    expect(createObjectUrlSpy).toHaveBeenCalled();

    // Save as session -> shows up in Studio
    await user.click(screen.getByTestId('medito-ai-save-session-btn'));
    await user.click(screen.getByTestId('medito-ai-close-btn'));
    expect(screen.getByTestId('medito-saved-scripts-section')).toBeInTheDocument();
    expect(screen.getByText('Evening Shoulder Release')).toBeInTheDocument();
  });

  it('never clears local sessions or journal on transient nimi:scope-change({ scope: null, retained: true })', async () => {
    const user = userEvent.setup();
    const fakeShell = document.createElement('div') as unknown as NimiShellElement;
    const cancelSpy = vi.fn();
    const onTransient = vi.fn();
    const onRevoked = vi.fn();

    const stopObserver = startPassiveNimiLifecycleObserver({
      resolveShell: async () => fakeShell,
      onTransientDisconnect: onTransient,
      onRevokedOrDisconnected: onRevoked,
    });

    render(<App />);

    // Add a custom journal entry first
    await user.click(screen.getByTestId('medito-tab-journal'));
    await user.click(screen.getByTestId('medito-journal-add-btn'));
    await user.type(screen.getByTestId('medito-journal-note-input'), 'Calm persists across reconnects');
    await user.click(screen.getByTestId('medito-journal-submit-btn'));
    expect(screen.getByText('Calm persists across reconnects')).toBeInTheDocument();

    const beforeStorage = window.localStorage.getItem(MEDITO_STORAGE_KEY);
    expect(beforeStorage).toContain('Calm persists across reconnects');

    // Register an active in-flight Nimi operation and wait for observer attachment
    const unregister = registerActiveNimiOperation(cancelSpy);
    await waitFor(() => {
      // Allow microtask resolveShell to attach listener
      expect(getActiveNimiOperationCount()).toBe(1);
    });

    // Fire transient disconnect event: scope: null, retained: true
    act(() => {
      fireEvent(
        fakeShell,
        new CustomEvent('nimi:scope-change', {
          detail: { scope: null, retained: true, reason: 'transient-disconnect' },
        }),
      );
    });

    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(onTransient).toHaveBeenCalledTimes(1);
    expect(onRevoked).not.toHaveBeenCalled();

    // Local journal & localStorage MUST remain 100% intact
    expect(screen.getByText('Calm persists across reconnects')).toBeInTheDocument();
    expect(screen.getByTestId('medito-stat-total-sessions')).toHaveTextContent('7');
    expect(window.localStorage.getItem(MEDITO_STORAGE_KEY)).toBe(beforeStorage);

    unregister();
    stopObserver();
  });
});
