import {
  Calendar,
  Clock,
  Download,
  Flame,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { CALM_RATING_LABELS, DURATION_PRESETS } from '../medito/curatedPacks';
import { parseMeditoBackup, serializeMeditoBackup } from '../medito/storage';
import type {
  CalmRating,
  JournalEntry,
  MeditationDurationMinutes,
  MeditationStats,
  MeditoState,
  SessionKind,
} from '../medito/types';

export interface JournalViewProps {
  readonly state: MeditoState;
  readonly stats: MeditationStats;
  readonly onAddEntry: (entry: {
    readonly title: string;
    readonly durationMinutes: number;
    readonly calmRating: CalmRating;
    readonly note: string;
    readonly kind: SessionKind;
  }) => void;
  readonly onDeleteEntry: (entryId: string) => void;
  readonly onImportBackup: (imported: MeditoState) => void;
}

const KIND_LABELS: Record<SessionKind, string> = {
  guided: 'Guided',
  timer: 'Timer',
  breathing: 'Breathing',
  'ai-guide': 'AI Script',
};

export function JournalView({
  state,
  stats,
  onAddEntry,
  onDeleteEntry,
  onImportBackup,
}: JournalViewProps) {
  const [filterKind, setFilterKind] = useState<'all' | SessionKind>('all');
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [title, setTitle] = useState<string>('Quiet Mindful Sit');
  const [durationMinutes, setDurationMinutes] = useState<MeditationDurationMinutes>(10);
  const [calmRating, setCalmRating] = useState<CalmRating>(4);
  const [note, setNote] = useState<string>('');
  const [backupNotice, setBackupNotice] = useState<{
    readonly kind: 'ok' | 'error';
    readonly text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredSessions = state.sessions.filter((entry) =>
    filterKind === 'all' ? true : entry.kind === filterKind,
  );

  const maxDailyMinutes = Math.max(
    15,
    ...stats.dailyHistory14Days.map((d) => d.minutes),
  );

  const handleSubmitQuickEntry = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanTitle = title.trim() || 'Mindful Check-In';
    onAddEntry({
      title: cleanTitle,
      durationMinutes,
      calmRating,
      note: note.trim(),
      kind: 'timer',
    });
    setNote('');
    setShowAddForm(false);
  };

  const handleExportJson = () => {
    const json = serializeMeditoBackup(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `medito-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setBackupNotice({
      kind: 'ok',
      text: `Exported ${state.sessions.length} sessions and ${state.savedScripts.length} saved scripts to local JSON backup.`,
    });
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseMeditoBackup(text);
      if (!result.ok) {
        setBackupNotice({ kind: 'error', text: result.error });
        return;
      }
      onImportBackup(result.state);
      setBackupNotice({
        kind: 'ok',
        text: `Imported ${result.state.sessions.length} sessions and ${result.state.savedScripts.length} saved scripts.`,
      });
    } catch {
      setBackupNotice({ kind: 'error', text: 'Unable to read the selected backup file.' });
    }
  };

  return (
    <div className="space-y-6" data-testid="medito-journal-view">
      {/* Header & Backup Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[var(--medito-text)]">
            Mindfulness Journal &amp; Streaks
          </h1>
          <p className="text-xs text-[var(--medito-muted)]">
            Stored privately in your browser — export or restore JSON backups anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="medito-journal-add-btn"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--medito-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--medito-on-accent)] hover:bg-[var(--medito-accent-hover)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Check-In</span>
          </button>

          <button
            type="button"
            data-testid="medito-export-json-btn"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--medito-border)] bg-[var(--medito-surface)] px-3 py-2 text-xs font-semibold text-[var(--medito-text)] hover:border-[var(--medito-accent)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            data-testid="medito-import-json-btn"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--medito-border)] bg-[var(--medito-surface)] px-3 py-2 text-xs font-semibold text-[var(--medito-text)] hover:border-[var(--medito-accent)]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            data-testid="medito-import-json-input"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {backupNotice && (
        <div
          role={backupNotice.kind === 'error' ? 'alert' : 'status'}
          data-testid="medito-backup-notice"
          className={`rounded-2xl border px-4 py-2.5 text-xs font-medium ${
            backupNotice.kind === 'error'
              ? 'border-red-400/50 bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-200'
              : 'border-[var(--medito-sage)]/40 bg-[var(--medito-sage-soft)] text-[var(--medito-sage)]'
          }`}
        >
          {backupNotice.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--medito-muted)]">
            <Flame className="h-3.5 w-3.5 text-[var(--medito-sand)]" aria-hidden="true" />
            <span>Current Streak</span>
          </div>
          <div
            data-testid="medito-stat-current-streak"
            className="mt-1.5 text-2xl font-bold text-[var(--medito-text)]"
          >
            {stats.currentStreakDays} {stats.currentStreakDays === 1 ? 'day' : 'days'}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--medito-muted)]">
            Longest: <span data-testid="medito-stat-longest-streak">{stats.longestStreakDays}d</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--medito-muted)]">
            <Clock className="h-3.5 w-3.5 text-[var(--medito-accent)]" aria-hidden="true" />
            <span>Total Mindful</span>
          </div>
          <div
            data-testid="medito-stat-total-minutes"
            className="mt-1.5 text-2xl font-bold text-[var(--medito-text)]"
          >
            {stats.totalMinutes} min
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--medito-muted)]">
            Last 7 days: {stats.minutesLast7Days} min
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--medito-muted)]">
            <Calendar className="h-3.5 w-3.5 text-[var(--medito-sage)]" aria-hidden="true" />
            <span>Sessions</span>
          </div>
          <div
            data-testid="medito-stat-total-sessions"
            className="mt-1.5 text-2xl font-bold text-[var(--medito-text)]"
          >
            {stats.totalSessions}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--medito-muted)]">
            Today: {stats.sessionsToday}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--medito-muted)]">
            <Trophy className="h-3.5 w-3.5 text-[var(--medito-sleep)]" aria-hidden="true" />
            <span>Avg Calm</span>
          </div>
          <div
            data-testid="medito-stat-avg-calm"
            className="mt-1.5 text-2xl font-bold text-[var(--medito-text)]"
          >
            {stats.averageCalmRating > 0 ? `${stats.averageCalmRating} / 5` : '—'}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--medito-muted)]">
            Post-session rating
          </div>
        </div>
      </div>

      {/* Quick Manual Check-In Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmitQuickEntry}
          data-testid="medito-journal-add-form"
          className="space-y-4 rounded-3xl border border-[var(--medito-accent)]/40 bg-[var(--medito-surface)] p-5"
        >
          <div className="text-sm font-bold text-[var(--medito-text)]">
            Record a Mindfulness Session or Check-In
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="medito-entry-title"
                className="mb-1 block text-xs font-semibold text-[var(--medito-muted)]"
              >
                Session title
              </label>
              <input
                id="medito-entry-title"
                type="text"
                data-testid="medito-journal-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] px-3 py-2 text-sm text-[var(--medito-text)]"
              />
            </div>

            <div>
              <label
                htmlFor="medito-entry-mins"
                className="mb-1 block text-xs font-semibold text-[var(--medito-muted)]"
              >
                Duration
              </label>
              <select
                id="medito-entry-mins"
                data-testid="medito-journal-duration-select"
                value={durationMinutes}
                onChange={(e) =>
                  setDurationMinutes(Number(e.target.value) as MeditationDurationMinutes)
                }
                className="w-full rounded-xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] px-3 py-2 text-sm text-[var(--medito-text)]"
              >
                {DURATION_PRESETS.map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold text-[var(--medito-muted)]">
              Post-session calm rating
            </div>
            <div className="grid grid-cols-5 gap-2">
              {([1, 2, 3, 4, 5] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  data-testid={`medito-journal-rating-${r}`}
                  onClick={() => setCalmRating(r)}
                  className={`rounded-xl border py-2 text-xs font-semibold ${
                    calmRating === r
                      ? 'border-[var(--medito-accent)] bg-[var(--medito-accent-soft)] text-[var(--medito-accent)]'
                      : 'border-[var(--medito-border)] bg-[var(--medito-canvas)] text-[var(--medito-text)]'
                  }`}
                >
                  {r} · {CALM_RATING_LABELS[r].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="medito-entry-note"
              className="mb-1 block text-xs font-semibold text-[var(--medito-muted)]"
            >
              Reflection note
            </label>
            <textarea
              id="medito-entry-note"
              data-testid="medito-journal-note-input"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What did you notice during this sit?"
              className="w-full rounded-xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] p-3 text-sm text-[var(--medito-text)]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-[var(--medito-border)] px-4 py-2 text-xs font-semibold text-[var(--medito-muted)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="medito-journal-submit-btn"
              className="rounded-xl bg-[var(--medito-accent)] px-4 py-2 text-xs font-semibold text-[var(--medito-on-accent)] hover:bg-[var(--medito-accent-hover)]"
            >
              Save Reflection
            </button>
          </div>
        </form>
      )}

      {/* 14-Day Mindful Rhythm */}
      <section className="rounded-3xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--medito-text)]">
            14-Day Practice Rhythm
          </h2>
          <span className="text-[11px] text-[var(--medito-muted)]">
            Daily mindful minutes
          </span>
        </div>

        <div className="grid grid-cols-14 items-end gap-1.5" style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}>
          {stats.dailyHistory14Days.map((day) => {
            const pct = day.minutes > 0 ? Math.max(14, Math.round((day.minutes / maxDailyMinutes) * 100)) : 6;
            return (
              <div key={day.dateIso} className="flex flex-col items-center gap-1.5">
                <div className="flex h-20 w-full items-end justify-center">
                  <div
                    title={`${day.shortLabel}: ${day.minutes} min (${day.sessionCount} sessions)`}
                    style={{ height: `${pct}%` }}
                    className={`w-full max-w-5 rounded-t-lg transition-all ${
                      day.minutes > 0
                        ? 'bg-[var(--medito-accent)]'
                        : 'bg-[var(--medito-surface-muted)]'
                    }`}
                  />
                </div>
                <span className="text-[9px] text-[var(--medito-muted)]">
                  {day.dateIso.slice(8)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Session Log */}
      <section className="space-y-3 rounded-3xl border border-[var(--medito-border)] bg-[var(--medito-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--medito-text)]">
            Session History ({filteredSessions.length})
          </h2>

          <div className="flex flex-wrap items-center gap-1">
            {(['all', 'guided', 'timer', 'breathing', 'ai-guide'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                data-testid={`medito-journal-filter-${kind}`}
                onClick={() => setFilterKind(kind)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                  filterKind === kind
                    ? 'bg-[var(--medito-accent)] text-[var(--medito-on-accent)]'
                    : 'bg-[var(--medito-surface-muted)] text-[var(--medito-muted)] hover:text-[var(--medito-text)]'
                }`}
              >
                {kind === 'all' ? 'All' : KIND_LABELS[kind]}
              </button>
            ))}
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--medito-border)] p-6 text-center text-xs text-[var(--medito-muted)]">
            No sessions recorded in this filter yet.
          </div>
        ) : (
          <ul className="space-y-2.5" data-testid="medito-journal-session-list">
            {filteredSessions.map((entry: JournalEntry) => (
              <li
                key={entry.id}
                data-testid={`medito-journal-entry-${entry.id}`}
                className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--medito-border)] bg-[var(--medito-canvas)] p-3.5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[var(--medito-text)]">
                      {entry.title}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--medito-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--medito-muted)]">
                      {entry.kind === 'ai-guide' && (
                        <Sparkles className="h-2.5 w-2.5 text-[var(--medito-accent)]" aria-hidden="true" />
                      )}
                      {KIND_LABELS[entry.kind]}
                    </span>
                    <span className="rounded-md bg-[var(--medito-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--medito-accent)]">
                      {entry.durationMinutes} min
                    </span>
                    <span className="rounded-md bg-[var(--medito-sage-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--medito-sage)]">
                      Calm {entry.calmRating}/5 · {CALM_RATING_LABELS[entry.calmRating].label}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--medito-muted)]">{entry.dateIso}</div>
                  {entry.note && (
                    <p className="pt-0.5 text-xs leading-relaxed text-[var(--medito-text)]/90">
                      {entry.note}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  data-testid={`medito-journal-delete-${entry.id}`}
                  onClick={() => onDeleteEntry(entry.id)}
                  aria-label={`Delete ${entry.title}`}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--medito-muted)] hover:bg-[var(--medito-surface-muted)] hover:text-[var(--medito-danger)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
