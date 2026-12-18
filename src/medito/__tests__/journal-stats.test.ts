import { describe, expect, it } from 'vitest';
import {
  computeMeditationStats,
  createStarterMeditoState,
  shiftDateIso,
} from '../journalStats';
import { parseMeditoBackup, serializeMeditoBackup } from '../storage';
import type { JournalEntry } from '../types';

function makeEntry(overrides: Partial<JournalEntry> & { id: string; dateIso: string }): JournalEntry {
  return {
    title: 'Mindful Sit',
    packId: 'beginner-mindfulness',
    kind: 'guided',
    durationMinutes: 10,
    completedAt: `${overrides.dateIso}T09:00:00.000Z`,
    calmRating: 4,
    ambientSound: 'silence',
    note: '',
    ...overrides,
  };
}

describe('journalStats and storage backup', () => {
  it('calculates current streak, longest streak, mindful minutes, and calm rating accurately', () => {
    const today = '2026-12-18';
    const sessions: JournalEntry[] = [
      // Duplicate sits on today count as one streak day
      makeEntry({ id: 's1', dateIso: today, durationMinutes: 5, calmRating: 5 }),
      makeEntry({ id: 's2', dateIso: today, durationMinutes: 10, calmRating: 4 }),
      makeEntry({ id: 's3', dateIso: shiftDateIso(today, -1), durationMinutes: 15, calmRating: 5 }),
      makeEntry({ id: 's4', dateIso: shiftDateIso(today, -2), durationMinutes: 10, calmRating: 3 }),
      // Gap at -3, then historical 5-day streak (-4 .. -8)
      makeEntry({ id: 's5', dateIso: shiftDateIso(today, -4), durationMinutes: 10, calmRating: 4 }),
      makeEntry({ id: 's6', dateIso: shiftDateIso(today, -5), durationMinutes: 5, calmRating: 4 }),
      makeEntry({ id: 's7', dateIso: shiftDateIso(today, -6), durationMinutes: 10, calmRating: 4 }),
      makeEntry({ id: 's8', dateIso: shiftDateIso(today, -7), durationMinutes: 10, calmRating: 5 }),
      makeEntry({ id: 's9', dateIso: shiftDateIso(today, -8), durationMinutes: 5, calmRating: 2 }),
    ];

    const stats = computeMeditationStats(sessions, today);
    expect(stats.currentStreakDays).toBe(3);
    expect(stats.longestStreakDays).toBe(5);
    expect(stats.totalMinutes).toBe(80);
    expect(stats.totalSessions).toBe(9);
    expect(stats.sessionsToday).toBe(2);
    expect(stats.averageCalmRating).toBe(4);
    expect(stats.minutesLast7Days).toBe(65);
    expect(stats.dailyHistory14Days).toHaveLength(14);
    expect(stats.dailyHistory14Days[13]?.minutes).toBe(15);
  });

  it('preserves active streak when the last sit was yesterday and resets after a 2-day gap', () => {
    const today = '2026-12-18';
    const yesterdaySessions = [
      makeEntry({ id: 'y1', dateIso: '2026-12-17', durationMinutes: 10 }),
      makeEntry({ id: 'y2', dateIso: '2026-12-16', durationMinutes: 10 }),
    ];
    expect(computeMeditationStats(yesterdaySessions, today).currentStreakDays).toBe(2);

    const staleSessions = [
      makeEntry({ id: 'o1', dateIso: '2026-12-15', durationMinutes: 10 }),
    ];
    expect(computeMeditationStats(staleSessions, today).currentStreakDays).toBe(0);
    expect(computeMeditationStats(staleSessions, today).longestStreakDays).toBe(1);
  });

  it('creates realistic starter meditation history with a multi-day streak', () => {
    const refDate = new Date(2026, 11, 18, 10, 0, 0);
    const starter = createStarterMeditoState(refDate);
    const stats = computeMeditationStats(starter.sessions, '2026-12-18');
    expect(starter.sessions.length).toBeGreaterThanOrEqual(5);
    expect(stats.currentStreakDays).toBe(4);
    expect(stats.totalMinutes).toBe(48);
  });

  it('round-trips JSON backups cleanly and fails closed on invalid input', () => {
    const starter = createStarterMeditoState(new Date(2026, 11, 18, 10, 0, 0));
    const json = serializeMeditoBackup(starter);
    const parsed = parseMeditoBackup(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state.sessions).toHaveLength(starter.sessions.length);
      expect(parsed.state.preferences.defaultAmbientSound).toBe(
        starter.preferences.defaultAmbientSound,
      );
    }

    expect(parseMeditoBackup('').ok).toBe(false);
    expect(parseMeditoBackup('{broken').ok).toBe(false);
    expect(parseMeditoBackup(JSON.stringify({ schemaVersion: 99, sessions: [] })).ok).toBe(false);
    expect(parseMeditoBackup(JSON.stringify({ schemaVersion: 1, sessions: 'bad' })).ok).toBe(false);
    expect(
      parseMeditoBackup(JSON.stringify({ schemaVersion: 1, sessions: [{ broken: true }] })).ok,
    ).toBe(false);
  });
});
