import { createStarterMeditoState, DEFAULT_PREFERENCES } from './journalStats';
import type {
  AmbientSoundId,
  CalmRating,
  GuidedStage,
  JournalEntry,
  MeditationDurationMinutes,
  MeditoPreferences,
  MeditoState,
  SavedAiScript,
  SessionKind,
  ThemePreference,
} from './types';

export const MEDITO_STORAGE_KEY = 'medito.nimi.v1';

const VALID_AMBIENTS: readonly AmbientSoundId[] = [
  'silence',
  'warm-rain',
  'soft-ocean',
  'forest-wind',
  'pink-hum',
];
const VALID_DURATIONS: readonly MeditationDurationMinutes[] = [3, 5, 10, 15, 20];
const VALID_THEMES: readonly ThemePreference[] = ['auto', 'light', 'dark'];
const VALID_KINDS: readonly SessionKind[] = ['guided', 'timer', 'breathing', 'ai-guide'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizeAmbient(value: unknown, fallback: AmbientSoundId): AmbientSoundId {
  return typeof value === 'string' && (VALID_AMBIENTS as readonly string[]).includes(value)
    ? (value as AmbientSoundId)
    : fallback;
}

function normalizeDuration(
  value: unknown,
  fallback: MeditationDurationMinutes,
): MeditationDurationMinutes {
  if (typeof value === 'number' && (VALID_DURATIONS as readonly number[]).includes(value)) {
    return value as MeditationDurationMinutes;
  }
  return fallback;
}

function normalizeCalmRating(value: unknown): CalmRating {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const rounded = Math.max(1, Math.min(5, Math.round(value)));
    return rounded as CalmRating;
  }
  return 3;
}

function sanitizePreferences(raw: unknown): MeditoPreferences {
  if (!isRecord(raw)) return { ...DEFAULT_PREFERENCES };
  const theme =
    typeof raw.theme === 'string' && (VALID_THEMES as readonly string[]).includes(raw.theme)
      ? (raw.theme as ThemePreference)
      : DEFAULT_PREFERENCES.theme;

  const ambientVolume =
    typeof raw.ambientVolume === 'number' && Number.isFinite(raw.ambientVolume)
      ? Math.max(0, Math.min(1, raw.ambientVolume))
      : DEFAULT_PREFERENCES.ambientVolume;

  const chimeVolume =
    typeof raw.chimeVolume === 'number' && Number.isFinite(raw.chimeVolume)
      ? Math.max(0, Math.min(1, raw.chimeVolume))
      : DEFAULT_PREFERENCES.chimeVolume;

  return {
    theme,
    defaultDurationMinutes: normalizeDuration(
      raw.defaultDurationMinutes,
      DEFAULT_PREFERENCES.defaultDurationMinutes,
    ),
    defaultAmbientSound: normalizeAmbient(
      raw.defaultAmbientSound,
      DEFAULT_PREFERENCES.defaultAmbientSound,
    ),
    ambientVolume,
    chimeVolume,
    intervalChime:
      typeof raw.intervalChime === 'boolean'
        ? raw.intervalChime
        : DEFAULT_PREFERENCES.intervalChime,
    breathChimesEnabled:
      typeof raw.breathChimesEnabled === 'boolean'
        ? raw.breathChimesEnabled
        : DEFAULT_PREFERENCES.breathChimesEnabled,
  };
}

function sanitizeSession(raw: unknown): JournalEntry | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : '';
  const dateIso =
    typeof raw.dateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dateIso)
      ? raw.dateIso
      : '';
  const durationMinutes =
    typeof raw.durationMinutes === 'number' &&
    Number.isFinite(raw.durationMinutes) &&
    raw.durationMinutes > 0
      ? Math.min(240, Math.round(raw.durationMinutes))
      : 0;
  if (!id || !title || !dateIso || durationMinutes <= 0) return null;

  const kind: SessionKind =
    typeof raw.kind === 'string' && (VALID_KINDS as readonly string[]).includes(raw.kind)
      ? (raw.kind as SessionKind)
      : 'timer';

  const packId =
    typeof raw.packId === 'string' && raw.packId.trim()
      ? (raw.packId.trim() as JournalEntry['packId'])
      : 'timer';

  const completedAt =
    typeof raw.completedAt === 'string' && raw.completedAt.trim()
      ? raw.completedAt.trim()
      : `${dateIso}T12:00:00.000Z`;

  const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 1000) : '';

  return {
    id,
    title: title.slice(0, 140),
    packId,
    kind,
    durationMinutes,
    completedAt,
    dateIso,
    calmRating: normalizeCalmRating(raw.calmRating),
    ambientSound: normalizeAmbient(raw.ambientSound, 'silence'),
    note,
  };
}

function sanitizeStages(raw: unknown): GuidedStage[] {
  if (!Array.isArray(raw)) return [];
  const stages: GuidedStage[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const heading = typeof item.heading === 'string' ? item.heading.trim() : '';
    const cue = typeof item.cue === 'string' ? item.cue.trim() : '';
    const minutes =
      typeof item.minutes === 'number' && Number.isFinite(item.minutes) && item.minutes > 0
        ? Math.min(60, Math.round(item.minutes))
        : 2;
    if (heading && cue) {
      stages.push({ heading: heading.slice(0, 100), minutes, cue: cue.slice(0, 1000) });
    }
  }
  return stages;
}

function sanitizeSavedScript(raw: unknown): SavedAiScript | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : '';
  const fullSpokenText =
    typeof raw.fullSpokenText === 'string' && raw.fullSpokenText.trim()
      ? raw.fullSpokenText.trim()
      : '';
  if (!id || !title || !fullSpokenText) return null;

  const stages = sanitizeStages(raw.stages);
  return {
    id,
    title: title.slice(0, 140),
    mode: raw.mode === 'sleep-wind-down' ? 'sleep-wind-down' : 'meditation',
    mood: typeof raw.mood === 'string' ? raw.mood.trim().slice(0, 60) : 'Calm',
    trigger: typeof raw.trigger === 'string' ? raw.trigger.trim().slice(0, 240) : '',
    durationMinutes: normalizeDuration(raw.durationMinutes, 10),
    intention:
      typeof raw.intention === 'string' && raw.intention.trim()
        ? raw.intention.trim().slice(0, 240)
        : 'Arrive gently in the present moment.',
    openingCue:
      typeof raw.openingCue === 'string' && raw.openingCue.trim()
        ? raw.openingCue.trim().slice(0, 800)
        : 'Settle comfortably and soften your breath.',
    stages:
      stages.length > 0
        ? stages
        : [{ heading: 'Guided Practice', minutes: 5, cue: fullSpokenText.slice(0, 800) }],
    closingCue:
      typeof raw.closingCue === 'string' && raw.closingCue.trim()
        ? raw.closingCue.trim().slice(0, 800)
        : 'Return slowly and carry this calm forward.',
    fullSpokenText: fullSpokenText.slice(0, 8000),
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt.trim()
        ? raw.createdAt.trim()
        : new Date().toISOString(),
    source: 'nimi-ai-guide',
  };
}

export function loadMeditoState(): MeditoState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createStarterMeditoState();
  }
  try {
    const raw = window.localStorage.getItem(MEDITO_STORAGE_KEY);
    if (!raw) {
      const starter = createStarterMeditoState();
      saveMeditoState(starter);
      return starter;
    }
    const parsed = parseMeditoBackup(raw);
    if (!parsed.ok) {
      return createStarterMeditoState();
    }
    return parsed.state;
  } catch {
    return createStarterMeditoState();
  }
}

export function saveMeditoState(state: MeditoState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(MEDITO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors gracefully.
  }
}

export interface MeditoBackupEnvelope {
  readonly app: 'io.github.nimiplatform.medito';
  readonly schemaVersion: 1;
  readonly exportedAt: string;
  readonly sessions: readonly JournalEntry[];
  readonly savedScripts: readonly SavedAiScript[];
  readonly preferences: MeditoPreferences;
}

export function serializeMeditoBackup(state: MeditoState): string {
  const envelope: MeditoBackupEnvelope = {
    app: 'io.github.nimiplatform.medito',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    sessions: state.sessions,
    savedScripts: state.savedScripts,
    preferences: state.preferences,
  };
  return JSON.stringify(envelope, null, 2);
}

export type ParseBackupResult =
  | { readonly ok: true; readonly state: MeditoState }
  | { readonly ok: false; readonly error: string };

export function parseMeditoBackup(rawJson: string): ParseBackupResult {
  if (!rawJson || !rawJson.trim()) {
    return { ok: false, error: 'Backup file is empty.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax in backup file.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Backup file must contain a JSON object.' };
  }

  if (parsed.schemaVersion !== 1) {
    return { ok: false, error: 'Unsupported backup schema version (expected 1).' };
  }

  if (!Array.isArray(parsed.sessions)) {
    return { ok: false, error: 'Backup file is missing a valid "sessions" array.' };
  }

  const sessions: JournalEntry[] = [];
  for (const item of parsed.sessions) {
    const clean = sanitizeSession(item);
    if (clean) sessions.push(clean);
  }

  if (parsed.sessions.length > 0 && sessions.length === 0) {
    return { ok: false, error: 'No valid meditation sessions found in backup file.' };
  }

  const rawScripts = Array.isArray(parsed.savedScripts) ? parsed.savedScripts : [];
  const savedScripts: SavedAiScript[] = [];
  for (const item of rawScripts) {
    const clean = sanitizeSavedScript(item);
    if (clean) savedScripts.push(clean);
  }

  return {
    ok: true,
    state: {
      schemaVersion: 1,
      sessions,
      savedScripts,
      preferences: sanitizePreferences(parsed.preferences),
    },
  };
}
