import type {
  BreathingPattern,
  BreathingPatternId,
  BreathingPhaseSnapshot,
} from './types';

export const BREATHING_PATTERNS: readonly BreathingPattern[] = [
  {
    id: 'box-4-4-4-4',
    name: 'Box Breathing',
    ratioLabel: '4 · 4 · 4 · 4',
    tagline: 'Balanced focus & calm stability',
    description:
      'Equal four-second intervals for inhale, full hold, exhale, and empty hold to steady heart rate and mental clarity.',
    defaultCycles: 6,
    phases: [
      { kind: 'inhale', label: 'Inhale', durationSec: 4, guidance: 'Breathe in gently through your nose' },
      { kind: 'hold-in', label: 'Hold', durationSec: 4, guidance: 'Pause softly with full lungs' },
      { kind: 'exhale', label: 'Exhale', durationSec: 4, guidance: 'Release slowly and evenly' },
      { kind: 'hold-out', label: 'Hold', durationSec: 4, guidance: 'Rest quietly at the bottom' },
    ],
  },
  {
    id: 'calm-4-7-8',
    name: '4-7-8 Calm',
    ratioLabel: '4 · 7 · 8',
    tagline: 'Deep relaxation & sleep preparation',
    description:
      'Extended exhale cadence that gently activates the parasympathetic nervous system before sleep or after stress.',
    defaultCycles: 4,
    phases: [
      { kind: 'inhale', label: 'Inhale', durationSec: 4, guidance: 'Draw a quiet breath through your nose' },
      { kind: 'hold-in', label: 'Hold', durationSec: 7, guidance: 'Hold without straining your shoulders' },
      { kind: 'exhale', label: 'Exhale', durationSec: 8, guidance: 'Exhale smoothly with a soft whoosh' },
    ],
  },
  {
    id: 'coherent-5-5',
    name: 'Coherent Breathing',
    ratioLabel: '5.5 · 5.5',
    tagline: 'Smooth resonant rhythm (~5.5 breaths/min)',
    description:
      'Continuous, unhurried 5.5-second inhales and exhales with no holds to harmonize heart-rate variability.',
    defaultCycles: 8,
    phases: [
      { kind: 'inhale', label: 'Inhale', durationSec: 5.5, guidance: 'Slow, seamless breath rising into the ribs' },
      { kind: 'exhale', label: 'Exhale', durationSec: 5.5, guidance: 'Smooth, continuous release without pausing' },
    ],
  },
  {
    id: 'energizing-4-2',
    name: 'Energizing Breath',
    ratioLabel: '4 · 2',
    tagline: 'Crisp wakeful lift for sluggish afternoons',
    description:
      'A brighter four-second inhale paired with a clean two-second exhale to gently refresh alertness.',
    defaultCycles: 10,
    phases: [
      { kind: 'inhale', label: 'Inhale', durationSec: 4, guidance: 'Lift the chest with a bright full inhale' },
      { kind: 'exhale', label: 'Exhale', durationSec: 2, guidance: 'Crisp, clean release through nose or mouth' },
    ],
  },
];

export const BREATH_MIN_SCALE = 0.46;
export const BREATH_MAX_SCALE = 1.0;

export function getBreathingPattern(id: BreathingPatternId): BreathingPattern {
  return BREATHING_PATTERNS.find((pattern) => pattern.id === id) ?? BREATHING_PATTERNS[0]!;
}

export function getCycleDurationSec(pattern: BreathingPattern): number {
  const total = pattern.phases.reduce((sum, p) => sum + Math.max(0, p.durationSec), 0);
  return Math.round(total * 1000) / 1000;
}

export function computeTotalBreathingSeconds(
  pattern: BreathingPattern,
  targetCycles: number,
): number {
  const safeCycles = Math.max(1, Math.round(targetCycles));
  return Math.round(getCycleDurationSec(pattern) * safeCycles * 1000) / 1000;
}

function easeInOutSine(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return -(Math.cos(Math.PI * clamped) - 1) / 2;
}

/**
 * Pure deterministic phase calculator for any breathing pattern at `elapsedSec`.
 * Smoothly handles fractional durations (e.g. Coherent 5.5-5.5) and cycle wrap-around.
 */
export function computeBreathingPhaseAt(
  pattern: BreathingPattern,
  elapsedSec: number,
): BreathingPhaseSnapshot {
  const activePhases = pattern.phases.filter((p) => p.durationSec > 0);
  const totalCycleSec = getCycleDurationSec(pattern);
  if (activePhases.length === 0 || totalCycleSec <= 0) {
    return {
      cycleIndex: 0,
      phaseIndex: 0,
      phaseKind: 'inhale',
      label: 'Inhale',
      guidance: 'Breathe gently',
      phaseElapsedSec: 0,
      phaseRemainingSec: 0,
      phaseDurationSec: 0,
      phaseProgress: 0,
      breathScale: BREATH_MIN_SCALE,
      totalCycleSec: 0,
    };
  }

  const safeElapsed = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  // Tiny epsilon prevents floating-point rounding drift right at phase boundaries (e.g. 11.0 / 5.5).
  const cycleIndex = Math.floor((safeElapsed + 1e-9) / totalCycleSec);
  const cycleOffset = Math.max(0, safeElapsed - cycleIndex * totalCycleSec);

  let cursor = 0;
  let phaseIndex = activePhases.length - 1;
  let phaseElapsedSec = 0;

  for (let i = 0; i < activePhases.length; i += 1) {
    const phase = activePhases[i]!;
    const end = cursor + phase.durationSec;
    if (cycleOffset + 1e-9 < end || i === activePhases.length - 1) {
      phaseIndex = i;
      phaseElapsedSec = Math.max(0, Math.min(phase.durationSec, cycleOffset - cursor));
      break;
    }
    cursor = end;
  }

  const phase = activePhases[phaseIndex]!;
  const phaseProgress = Math.max(0, Math.min(1, phaseElapsedSec / phase.durationSec));
  const phaseRemainingSec = Math.max(0, phase.durationSec - phaseElapsedSec);

  let breathScale: number;
  if (phase.kind === 'inhale') {
    breathScale =
      BREATH_MIN_SCALE + (BREATH_MAX_SCALE - BREATH_MIN_SCALE) * easeInOutSine(phaseProgress);
  } else if (phase.kind === 'hold-in') {
    breathScale = BREATH_MAX_SCALE;
  } else if (phase.kind === 'exhale') {
    breathScale =
      BREATH_MAX_SCALE - (BREATH_MAX_SCALE - BREATH_MIN_SCALE) * easeInOutSine(phaseProgress);
  } else {
    breathScale = BREATH_MIN_SCALE;
  }

  return {
    cycleIndex,
    phaseIndex,
    phaseKind: phase.kind,
    label: phase.label,
    guidance: phase.guidance,
    phaseElapsedSec: Math.round(phaseElapsedSec * 1000) / 1000,
    phaseRemainingSec: Math.round(phaseRemainingSec * 1000) / 1000,
    phaseDurationSec: phase.durationSec,
    phaseProgress,
    breathScale,
    totalCycleSec,
  };
}
