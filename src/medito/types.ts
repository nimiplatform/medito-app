export type MainTab = 'studio' | 'breathe' | 'journal';

export type ThemePreference = 'auto' | 'light' | 'dark';

export type PackId =
  | 'beginner-mindfulness'
  | 'stress-anxiety'
  | 'focus-reset'
  | 'walking'
  | 'gratitude'
  | 'sleep-wind-down';

export type AmbientSoundId =
  | 'silence'
  | 'warm-rain'
  | 'soft-ocean'
  | 'forest-wind'
  | 'pink-hum';

export type MeditationDurationMinutes = 3 | 5 | 10 | 15 | 20;

export type CalmRating = 1 | 2 | 3 | 4 | 5;

export type SessionKind = 'guided' | 'timer' | 'breathing' | 'ai-guide';

export interface GuidedStage {
  readonly heading: string;
  readonly minutes: number;
  readonly cue: string;
}

export interface MeditationSessionTemplate {
  readonly id: string;
  readonly packId: PackId | 'custom';
  readonly title: string;
  readonly subtitle: string;
  readonly defaultMinutes: MeditationDurationMinutes;
  readonly recommendedAmbient: AmbientSoundId;
  readonly kind: SessionKind;
  readonly intention: string;
  readonly openingCue: string;
  readonly stages: readonly GuidedStage[];
  readonly closingCue: string;
  readonly fullSpokenText: string;
}

export interface MeditationPack {
  readonly id: PackId;
  readonly title: string;
  readonly tagline: string;
  readonly description: string;
  readonly accentToken: 'accent' | 'sage' | 'sand' | 'sleep';
  readonly sessions: readonly MeditationSessionTemplate[];
}

export interface SavedAiScript {
  readonly id: string;
  readonly title: string;
  readonly mode: 'meditation' | 'sleep-wind-down';
  readonly mood: string;
  readonly trigger: string;
  readonly durationMinutes: MeditationDurationMinutes;
  readonly intention: string;
  readonly openingCue: string;
  readonly stages: readonly GuidedStage[];
  readonly closingCue: string;
  readonly fullSpokenText: string;
  readonly createdAt: string;
  readonly source: 'nimi-ai-guide';
}

export interface JournalEntry {
  readonly id: string;
  readonly title: string;
  readonly packId: PackId | 'custom' | 'breathing' | 'timer';
  readonly kind: SessionKind;
  readonly durationMinutes: number;
  readonly completedAt: string;
  readonly dateIso: string;
  readonly calmRating: CalmRating;
  readonly ambientSound: AmbientSoundId;
  readonly note: string;
}

export type BreathingPatternId =
  | 'box-4-4-4-4'
  | 'calm-4-7-8'
  | 'coherent-5-5'
  | 'energizing-4-2';

export type BreathingPhaseKind = 'inhale' | 'hold-in' | 'exhale' | 'hold-out';

export interface BreathingPhaseDef {
  readonly kind: BreathingPhaseKind;
  readonly label: 'Inhale' | 'Hold' | 'Exhale';
  readonly durationSec: number;
  readonly guidance: string;
}

export interface BreathingPattern {
  readonly id: BreathingPatternId;
  readonly name: string;
  readonly ratioLabel: string;
  readonly tagline: string;
  readonly description: string;
  readonly defaultCycles: number;
  readonly phases: readonly BreathingPhaseDef[];
}

export interface BreathingPhaseSnapshot {
  readonly cycleIndex: number;
  readonly phaseIndex: number;
  readonly phaseKind: BreathingPhaseKind;
  readonly label: 'Inhale' | 'Hold' | 'Exhale';
  readonly guidance: string;
  readonly phaseElapsedSec: number;
  readonly phaseRemainingSec: number;
  readonly phaseDurationSec: number;
  readonly phaseProgress: number;
  readonly breathScale: number;
  readonly totalCycleSec: number;
}

export interface MeditoPreferences {
  readonly theme: ThemePreference;
  readonly defaultDurationMinutes: MeditationDurationMinutes;
  readonly defaultAmbientSound: AmbientSoundId;
  readonly ambientVolume: number;
  readonly chimeVolume: number;
  readonly intervalChime: boolean;
  readonly breathChimesEnabled: boolean;
}

export interface MeditoState {
  readonly schemaVersion: 1;
  readonly sessions: readonly JournalEntry[];
  readonly savedScripts: readonly SavedAiScript[];
  readonly preferences: MeditoPreferences;
}

export interface DailyMindfulPoint {
  readonly dateIso: string;
  readonly shortLabel: string;
  readonly minutes: number;
  readonly sessionCount: number;
}

export interface MeditationStats {
  readonly currentStreakDays: number;
  readonly longestStreakDays: number;
  readonly totalMinutes: number;
  readonly totalSessions: number;
  readonly averageCalmRating: number;
  readonly minutesLast7Days: number;
  readonly sessionsToday: number;
  readonly dailyHistory14Days: readonly DailyMindfulPoint[];
}

export interface ActiveTimerSession {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly packId: PackId | 'custom' | 'timer';
  readonly kind: SessionKind;
  readonly initialMinutes: MeditationDurationMinutes;
  readonly recommendedAmbient: AmbientSoundId;
  readonly intention: string;
  readonly openingCue: string;
  readonly stages: readonly GuidedStage[];
  readonly closingCue: string;
  readonly fullSpokenText?: string;
}
