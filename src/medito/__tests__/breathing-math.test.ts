import { describe, expect, it } from 'vitest';
import {
  BREATH_MAX_SCALE,
  BREATH_MIN_SCALE,
  BREATHING_PATTERNS,
  computeBreathingPhaseAt,
  computeTotalBreathingSeconds,
  getBreathingPattern,
  getCycleDurationSec,
} from '../breathingMath';

describe('breathingMath', () => {
  it('defines all four required breathing patterns with accurate cycle totals', () => {
    expect(BREATHING_PATTERNS.map((p) => p.id)).toEqual([
      'box-4-4-4-4',
      'calm-4-7-8',
      'coherent-5-5',
      'energizing-4-2',
    ]);
    expect(getCycleDurationSec(getBreathingPattern('box-4-4-4-4'))).toBe(16);
    expect(getCycleDurationSec(getBreathingPattern('calm-4-7-8'))).toBe(19);
    expect(getCycleDurationSec(getBreathingPattern('coherent-5-5'))).toBe(11);
    expect(getCycleDurationSec(getBreathingPattern('energizing-4-2'))).toBe(6);
  });

  it('computes Box Breathing (4-4-4-4) phase transitions, labels, and breath scales accurately', () => {
    const box = getBreathingPattern('box-4-4-4-4');

    const start = computeBreathingPhaseAt(box, 0);
    expect(start.cycleIndex).toBe(0);
    expect(start.phaseKind).toBe('inhale');
    expect(start.label).toBe('Inhale');
    expect(start.phaseRemainingSec).toBe(4);
    expect(start.breathScale).toBeCloseTo(BREATH_MIN_SCALE, 3);

    const midInhale = computeBreathingPhaseAt(box, 2);
    expect(midInhale.phaseKind).toBe('inhale');
    expect(midInhale.breathScale).toBeGreaterThan(BREATH_MIN_SCALE);
    expect(midInhale.breathScale).toBeLessThan(BREATH_MAX_SCALE);

    const holdIn = computeBreathingPhaseAt(box, 5.5);
    expect(holdIn.phaseKind).toBe('hold-in');
    expect(holdIn.label).toBe('Hold');
    expect(holdIn.phaseRemainingSec).toBeCloseTo(2.5, 2);
    expect(holdIn.breathScale).toBe(BREATH_MAX_SCALE);

    const exhale = computeBreathingPhaseAt(box, 10);
    expect(exhale.phaseKind).toBe('exhale');
    expect(exhale.label).toBe('Exhale');
    expect(exhale.phaseProgress).toBeCloseTo(0.5, 3);

    const holdOut = computeBreathingPhaseAt(box, 14);
    expect(holdOut.phaseKind).toBe('hold-out');
    expect(holdOut.label).toBe('Hold');
    expect(holdOut.breathScale).toBe(BREATH_MIN_SCALE);

    // Cycle wrap-around at exact 16.0s boundary
    const nextCycle = computeBreathingPhaseAt(box, 16);
    expect(nextCycle.cycleIndex).toBe(1);
    expect(nextCycle.phaseIndex).toBe(0);
    expect(nextCycle.phaseKind).toBe('inhale');
  });

  it('handles 4-7-8 Calm asymmetric hold and exhale timing', () => {
    const calm = getBreathingPattern('calm-4-7-8');
    expect(computeBreathingPhaseAt(calm, 3.9).phaseKind).toBe('inhale');
    expect(computeBreathingPhaseAt(calm, 4.0).phaseKind).toBe('hold-in');
    expect(computeBreathingPhaseAt(calm, 10.9).phaseKind).toBe('hold-in');
    expect(computeBreathingPhaseAt(calm, 11.0).phaseKind).toBe('exhale');
    expect(computeBreathingPhaseAt(calm, 18.5).phaseRemainingSec).toBeCloseTo(0.5, 2);
    expect(computeBreathingPhaseAt(calm, 19.0).cycleIndex).toBe(1);
  });

  it('handles fractional Coherent Breathing (5.5-5.5) cleanly across cycles', () => {
    const coherent = getBreathingPattern('coherent-5-5');
    const inhaleEnd = computeBreathingPhaseAt(coherent, 5.4);
    expect(inhaleEnd.phaseKind).toBe('inhale');

    const exhaleStart = computeBreathingPhaseAt(coherent, 5.5);
    expect(exhaleStart.phaseKind).toBe('exhale');
    expect(exhaleStart.phaseRemainingSec).toBeCloseTo(5.5, 2);

    const thirdCycleExhale = computeBreathingPhaseAt(coherent, 22 + 8.25);
    expect(thirdCycleExhale.cycleIndex).toBe(2);
    expect(thirdCycleExhale.phaseKind).toBe('exhale');
    expect(thirdCycleExhale.phaseProgress).toBeCloseTo(0.5, 3);
  });

  it('clamps negative or NaN elapsed times and computes total session length', () => {
    const energizing = getBreathingPattern('energizing-4-2');
    expect(computeBreathingPhaseAt(energizing, -10).cycleIndex).toBe(0);
    expect(computeBreathingPhaseAt(energizing, Number.NaN).phaseKind).toBe('inhale');
    expect(computeTotalBreathingSeconds(energizing, 10)).toBe(60);
    expect(computeTotalBreathingSeconds(energizing, 0)).toBe(6);
  });
});
