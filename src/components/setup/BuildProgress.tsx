import { memo, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { CircleAlert, CircleCheck } from 'lucide-react-native';
import { AppText, GlassButton } from '@/components/glass';
import { ProgressRing } from '@/components/motion';
import { colors, icon, space } from '@/theme/tokens';

export type BuildRowState = 'done' | 'active' | 'pending' | 'failed';

export interface BuildRow {
  id: string;
  name: string;
  state: BuildRowState;
}

interface BuildProgressProps {
  rows: BuildRow[];
  onRetry: (id: string) => void;
  onSkip: (id: string) => void;
  /** Ids with a retry/skip request in flight (buttons disabled). */
  busyIds: ReadonlySet<string>;
}

// The server reports nothing until an area is fully built, so the ring creeps toward the end of the
// current area's share and never reaches it on its own; it jumps forward when the area really finishes.

/** Share of one area's slice the ring creeps to while waiting (never 100%: only real completion fills it). */
const CREEP_MAX = 0.9;
/** Time constant (s) of the ease-out creep: ~63% of CREEP_MAX after this long, ~90% after 2.3x. */
const CREEP_TAU_S = 35;
/** After this long on one area, add a reassuring note. */
const SLOW_AFTER_S = 45;
/** Never show an empty ring. */
const MIN_PROGRESS = 0.04;

function ringProgress(finished: number, total: number, elapsedS: number, creeping: boolean): number {
  if (finished >= total) return 1;
  const creep = creeping ? CREEP_MAX * (1 - Math.exp(-elapsedS / CREEP_TAU_S)) : 0;
  return Math.max((finished + creep) / total, MIN_PROGRESS);
}

/**
 * Seconds since `key` last changed, ticking once a second. Wall-clock based, so it stays correct
 * when the app is backgrounded and timers pause. Restarts in the same render the key changes, so a
 * new count is never combined with the previous area's elapsed time.
 */
function useElapsedSince(key: number): number {
  const [start, setStart] = useState(() => ({ key, at: Date.now() }));
  const [now, setNow] = useState(() => Date.now());
  const restarted = start.key !== key;
  if (restarted) {
    const t = Date.now();
    setStart({ key, at: t });
    setNow(t);
  }
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return restarted ? 0 : Math.max(0, (now - start.at) / 1000);
}

function ringLabel(finished: number, total: number, failed: number): string {
  if (failed > 0) return failed === 1 ? '1 needs a retry' : `${failed} need a retry`;
  if (finished >= total) return 'Done';
  if (total === 1) return 'Building your plan';
  if (finished === total - 1) return 'Almost there';
  return `${finished} of ${total} ready`;
}

/** Ring + one row per area. Purely presentational: state comes from the caller. */
export const BuildProgress = memo(function BuildProgress({ rows, onRetry, onSkip, busyIds }: BuildProgressProps) {
  const total = Math.max(rows.length, 1);
  const finished = rows.filter((r) => r.state === 'done').length;
  const failed = rows.filter((r) => r.state === 'failed').length;
  const creeping = rows.some((r) => r.state === 'active');
  const elapsed = useElapsedSince(finished);

  // The ring only ever moves forward, whatever the timing of polls and re-renders.
  const shown = useRef(0);
  shown.current = Math.max(shown.current, ringProgress(finished, total, elapsed, creeping));

  return (
    <View>
      <View style={styles.ringWrap}>
        <ProgressRing progress={shown.current}>
          <AppText tone="secondary">{ringLabel(finished, total, failed)}</AppText>
        </ProgressRing>
      </View>

      <View style={styles.rows}>
        {rows.map((row) => (
          <View key={row.id} style={styles.row}>
            <View style={styles.rowHead}>
              <View style={styles.rowIcon}>
                <RowIcon state={row.state} />
              </View>
              <AppText tone={row.state === 'done' ? 'primary' : 'secondary'} style={styles.flex}>
                {`${row.name}: plan, metrics and goals`}
              </AppText>
            </View>
            {row.state === 'failed' ? (
              <View style={styles.failedActions}>
                <GlassButton label="Retry" compact onPress={() => onRetry(row.id)} disabled={busyIds.has(row.id)} />
                <GlassButton label="Skip" variant="text" compact onPress={() => onSkip(row.id)} disabled={busyIds.has(row.id)} />
              </View>
            ) : null}
          </View>
        ))}
      </View>

      <View style={styles.note}>
        {creeping && elapsed >= SLOW_AFTER_S ? (
          <AppText variant="caption" tone="secondary" style={styles.noteLine}>
            Still working. Each area takes a minute or two.
          </AppText>
        ) : null}
        <AppText variant="caption" tone="secondary" style={styles.noteLine}>
          {failed > 0
            ? 'We could not set one up. Retry it, or skip it and add it later.'
            : 'You can leave the app. We will keep going and it will be ready when you are back.'}
        </AppText>
      </View>
    </View>
  );
});

function RowIcon({ state }: { state: BuildRowState }) {
  switch (state) {
    case 'done':
      return <CircleCheck size={22} color={colors.accent} strokeWidth={icon.stroke} />;
    case 'active':
      return <ActivityIndicator size="small" color={colors.accent} />;
    case 'failed':
      return <CircleAlert size={22} color={colors.danger} strokeWidth={icon.stroke} />;
    default:
      return <View style={styles.pendingDot} />;
  }
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  ringWrap: {
    alignItems: 'center',
    marginVertical: space.huge,
  },
  rows: {
    gap: space.xxl,
  },
  row: {
    gap: space.sm,
  },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  rowIcon: {
    width: 24,
    alignItems: 'center',
  },
  failedActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: 24 + space.md,
  },
  pendingDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.glassBorder,
  },
  note: {
    marginTop: space.huge,
    gap: space.sm,
  },
  // A little more air than the 18pt caption default.
  noteLine: {
    lineHeight: 22,
  },
});
