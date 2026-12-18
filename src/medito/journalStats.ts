import type {
  DailyMindfulPoint,
  JournalEntry,
  MeditationStats,
  MeditoPreferences,
  MeditoState,
} from './types';

export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function toLocalDateIso(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftDateIso(dateIso: string, deltaDays: number): string {
  const parts = dateIso.split('-').map((n) => Number.parseInt(n, 10));
  const year = parts[0] ?? 2026;
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  const d = new Date(year, month, day);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateIso(d);
}

function parseIsoDayNumber(dateIso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return null;
  const utcMs = Date.UTC(
    Number.parseInt(match[1]!, 10),
    Number.parseInt(match[2]!, 10) - 1,
    Number.parseInt(match[3]!, 10),
  );
  return Math.floor(utcMs / 86_400_000);
}

function formatShortDayLabel(dateIso: string): string {
  const parts = dateIso.split('-').map((n) => Number.parseInt(n, 10));
  const d = new Date(parts[0] ?? 2026, (parts[1] ?? 1) - 1, parts[2] ?? 1);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function computeMeditationStats(
  sessions: readonly JournalEntry[],
  referenceDateIso: string = toLocalDateIso(),
): MeditationStats {
  const totalSessions = sessions.length;
  const totalMinutes = Math.round(
    sessions.reduce((sum, s) => sum + Math.max(0, s.durationMinutes), 0),
  );
  const averageCalmRating =
    totalSessions > 0
      ? Math.round(
          (sessions.reduce((sum, s) => sum + s.calmRating, 0) / totalSessions) * 10,
        ) / 10
      : 0;

  // Group minutes and counts by dateIso
  const byDate = new Map<string, { minutes: number; count: number }>();
  for (const s of sessions) {
    const existing = byDate.get(s.dateIso) ?? { minutes: 0, count: 0 };
    byDate.set(s.dateIso, {
      minutes: existing.minutes + Math.max(0, s.durationMinutes),
      count: existing.count + 1,
    });
  }

  const sessionsToday = byDate.get(referenceDateIso)?.count ?? 0;

  // Unique sorted day numbers for streak math
  const uniqueDays = [...byDate.keys()]
    .map((iso) => parseIsoDayNumber(iso))
    .filter((n): n is number => n !== null)
    .sort((a, b) => a - b);

  // Longest streak
  let longestStreakDays = 0;
  let running = 0;
  for (let i = 0; i < uniqueDays.length; i += 1) {
    if (i === 0 || uniqueDays[i]! === uniqueDays[i - 1]! + 1) {
      running += 1;
    } else if (uniqueDays[i]! > uniqueDays[i - 1]! + 1) {
      running = 1;
    }
    if (running > longestStreakDays) {
      longestStreakDays = running;
    }
  }

  // Current streak: active if user practiced today OR yesterday
  const refDay = parseIsoDayNumber(referenceDateIso);
  let currentStreakDays = 0;
  if (refDay !== null && uniqueDays.length > 0) {
    const daySet = new Set(uniqueDays);
    let cursor = daySet.has(refDay) ? refDay : daySet.has(refDay - 1) ? refDay - 1 : null;
    while (cursor !== null && daySet.has(cursor)) {
      currentStreakDays += 1;
      cursor -= 1;
    }
  }

  // 14-day history & last-7-days sum
  const dailyHistory14Days: DailyMindfulPoint[] = [];
  let minutesLast7Days = 0;
  for (let offset = -13; offset <= 0; offset += 1) {
    const iso = shiftDateIso(referenceDateIso, offset);
    const bucket = byDate.get(iso);
    const minutes = Math.round(bucket?.minutes ?? 0);
    const sessionCount = bucket?.count ?? 0;
    dailyHistory14Days.push({
      dateIso: iso,
      shortLabel: formatShortDayLabel(iso),
      minutes,
      sessionCount,
    });
    if (offset >= -6) {
      minutesLast7Days += minutes;
    }
  }

  return {
    currentStreakDays,
    longestStreakDays,
    totalMinutes,
    totalSessions,
    averageCalmRating,
    minutesLast7Days,
    sessionsToday,
    dailyHistory14Days,
  };
}

export const DEFAULT_PREFERENCES: MeditoPreferences = {
  theme: 'auto',
  defaultDurationMinutes: 10,
  defaultAmbientSound: 'warm-rain',
  ambientVolume: 0.35,
  chimeVolume: 0.55,
  intervalChime: true,
  breathChimesEnabled: true,
};

export function createStarterMeditoState(referenceDate: Date = new Date()): MeditoState {
  const todayIso = toLocalDateIso(referenceDate);
  const d1 = shiftDateIso(todayIso, -1);
  const d2 = shiftDateIso(todayIso, -2);
  const d3 = shiftDateIso(todayIso, -3);
  const d6 = shiftDateIso(todayIso, -6);

  const sessions: JournalEntry[] = [
    {
      id: 'starter-session-1',
      title: 'Deep Work Arrival',
      packId: 'focus-reset',
      kind: 'guided',
      durationMinutes: 5,
      completedAt: `${todayIso}T08:40:00.000Z`,
      dateIso: todayIso,
      calmRating: 4,
      ambientSound: 'pink-hum',
      note: 'Cleared morning noise before opening email.',
    },
    {
      id: 'starter-session-2',
      title: 'Rainy Night Sanctuary',
      packId: 'sleep-wind-down',
      kind: 'guided',
      durationMinutes: 15,
      completedAt: `${d1}T22:15:00.000Z`,
      dateIso: d1,
      calmRating: 5,
      ambientSound: 'warm-rain',
      note: 'Shoulders melted down quickly once the rain texture started.',
    },
    {
      id: 'starter-session-3',
      title: 'Box Breathing (4 · 4 · 4 · 4)',
      packId: 'breathing',
      kind: 'breathing',
      durationMinutes: 3,
      completedAt: `${d1}T14:20:00.000Z`,
      dateIso: d1,
      calmRating: 4,
      ambientSound: 'silence',
      note: 'Quick afternoon reset between meetings.',
    },
    {
      id: 'starter-session-4',
      title: 'Breath Awareness',
      packId: 'beginner-mindfulness',
      kind: 'guided',
      durationMinutes: 10,
      completedAt: `${d2}T07:55:00.000Z`,
      dateIso: d2,
      calmRating: 4,
      ambientSound: 'silence',
      note: 'Counted ten exhales smoothly twice in a row.',
    },
    {
      id: 'starter-session-5',
      title: 'Mindful Footsteps',
      packId: 'walking',
      kind: 'guided',
      durationMinutes: 10,
      completedAt: `${d3}T17:30:00.000Z`,
      dateIso: d3,
      calmRating: 5,
      ambientSound: 'forest-wind',
      note: 'Left phone in pocket and noticed evening light on the trees.',
    },
    {
      id: 'starter-session-6',
      title: 'Quiet Evening Gratitude',
      packId: 'gratitude',
      kind: 'guided',
      durationMinutes: 5,
      completedAt: `${d6}T21:10:00.000Z`,
      dateIso: d6,
      calmRating: 4,
      ambientSound: 'warm-rain',
      note: 'Grateful for a quiet dinner and a long walk.',
    },
  ];

  return {
    schemaVersion: 1,
    sessions,
    savedScripts: [],
    preferences: { ...DEFAULT_PREFERENCES },
  };
}
