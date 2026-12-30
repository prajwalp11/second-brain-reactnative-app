import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { CirclePlay, Flame, Sparkles, ThumbsDown, ThumbsUp } from 'lucide-react-native';
import { getDashboard } from '@/services/dashboard';
import { getProfile } from '@/services/user';
import { deleteTask, sendVideoFeedback } from '@/services/tasks';
import { hasVotedForTask, markVotedForTask } from '@/services/videoFeedbackStore';
import {
  AiNudgeResponse,
  DashboardResponse,
  StreakResponse,
  TaskResponse,
  WeeklyStatResponse,
} from '@/types/dashboard';
import { AppText, GlassButton, GlassPanel, SectionHeader, StateView, TabScreen } from '@/components/glass';
import { PressScale, Rise } from '@/components/motion';
import { colors, icon, radii, space, touch } from '@/theme/tokens';

/** Local YYYY-MM-DD, matching how task due dates are compared. */
const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

/**
 * Read the calendar day from a server date ('YYYY-MM-DD' or a LocalDateTime 'YYYY-MM-DDTHH:mm:ss...')
 * as that day in local time. Plain new Date('YYYY-MM-DD') would read it as UTC midnight.
 */
const parseLocalDay = (value: string) => new Date(`${value.slice(0, 10)}T00:00:00`);

interface DomainGroup {
  key: string;
  name?: string;
  tasks: TaskResponse[];
}

/** Group tasks by area, keeping the order in which each area first appears (so date order holds). */
function groupByDomain(tasks: TaskResponse[], nameFor: (t: TaskResponse) => string | undefined): DomainGroup[] {
  const groups = new Map<string, DomainGroup>();
  for (const task of tasks) {
    const key = task.domainId ?? 'none';
    if (!groups.has(key)) groups.set(key, { key, name: nameFor(task), tasks: [] });
    groups.get(key)!.tasks.push(task);
  }
  return [...groups.values()];
}

const formatNumber = (n: number) => (n % 1 === 0 ? n.toString() : n.toFixed(1));

export default function HomeScreen() {
  const router = useRouter();
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [weeklyExpanded, setWeeklyExpanded] = useState(false);
  const [upcomingExpanded, setUpcomingExpanded] = useState<boolean | null>(null);
  const [firstName, setFirstName] = useState('');

  // Stable identity (uses only state setters) so memoized rows below don't re-render needlessly.
  const loadDashboard = useCallback(async () => {
    try {
      const [data, profile] = await Promise.all([getDashboard(), getProfile()]);
      setDashboard(data);
      setFirstName(profile.firstName ?? '');
    } catch (error) {
      console.log('Dashboard error:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, []),
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadDashboard();
  }, []);

  // Derived lists, recomputed only when the data changes (not on every expand/collapse).
  const weeklyByDomain = useMemo(
    () =>
      Object.entries(
        (dashboard?.weeklyStats ?? []).reduce((acc, stat) => {
          const name = stat.domainName;
          if (!acc[name]) acc[name] = [];
          acc[name].push(stat);
          return acc;
        }, {} as Record<string, WeeklyStatResponse[]>),
      ),
    [dashboard],
  );
  const upcoming = useMemo(() => {
    const today = localToday();
    return [...(dashboard?.upcomingTasks ?? []).filter((t) => (t.dueDate || '') !== today)].sort((a, b) =>
      (a.dueDate || '').localeCompare(b.dueDate || ''),
    );
  }, [dashboard]);

  if (isLoading) {
    return <StateView loading />;
  }

  if (!dashboard) {
    return <StateView message="We could not load your day. Check your connection." actionLabel="Try again" onAction={loadDashboard} />;
  }

  const streaks = Object.values(dashboard.streaks);
  const targeted = dashboard.weeklyStats.filter((s) => s.target);
  const todayDate = parseLocalDay(dashboard.date).toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const plannedCount = dashboard.todayFocus.length;
  const upcomingOpen = upcomingExpanded ?? dashboard.todayFocus.length === 0;
  const domainNameFor = (task: TaskResponse) => (task.domainId ? dashboard.streaks[task.domainId]?.domainName : undefined);

  return (
    <TabScreen refreshing={refreshing} onRefresh={onRefresh}>
      <Rise>
        {/* Greeting */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="display">{dashboard.greeting}</AppText>
            <AppText tone="secondary">
              {plannedCount === 0 ? todayDate : `${todayDate}. ${plannedCount} planned today.`}
            </AppText>
          </View>
          <PressScale
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            style={styles.avatar}
          >
            <AppText variant="bodyMedium">{firstName ? firstName.charAt(0).toUpperCase() : '?'}</AppText>
          </PressScale>
        </View>

        {/* Today: the one hero panel */}
        <GlassPanel strong padded={false} style={styles.today}>
          <View style={styles.todayHead}>
            <AppText variant="heading">Today</AppText>
          </View>
          {dashboard.todayFocus.length > 0 ? (
            <GroupedTasks tasks={dashboard.todayFocus} nameFor={domainNameFor} onUpdate={loadDashboard} showDate={false} />
          ) : (
            <AppText tone="secondary" style={styles.todayEmpty}>
              Nothing planned today. Rest is part of the plan.
            </AppText>
          )}
        </GlassPanel>

        {/* Streaks */}
        {streaks.length > 0 && (
          <View style={styles.tiles}>
            {streaks.map((streak) => (
              <StreakTile key={streak.domainId} streak={streak} />
            ))}
          </View>
        )}

        {/* AI nudge */}
        {dashboard.aiNudge && <NudgePanel nudge={dashboard.aiNudge} />}

        {/* Weekly snapshot (collapsible) */}
        {dashboard.weeklyStats.length > 0 && (
          <View style={styles.section}>
            <SectionHeader
              title="This week"
              expanded={weeklyExpanded}
              onToggle={() => setWeeklyExpanded(!weeklyExpanded)}
            />
            {weeklyExpanded && (
              <GlassPanel padded={false}>
                {weeklyByDomain.map(([domainName, stats], gi) => (
                  <View key={domainName} style={[styles.weekGroup, gi > 0 && styles.divider]}>
                    <View style={styles.weekHead}>
                      <View style={styles.groupDot} />
                      <AppText variant="captionMedium" tone="secondary" numberOfLines={1}>
                        {domainName}
                      </AppText>
                    </View>
                    {stats.map((stat, index) => (
                      <StatLine key={index} stat={stat} />
                    ))}
                  </View>
                ))}
              </GlassPanel>
            )}
          </View>
        )}

        {/* Progress against weekly targets */}
        {targeted.length > 0 && (
          <View style={styles.section}>
            <SectionHeader title="Against your targets" />
            {targeted.map((stat, index) => (
              <TargetBar key={index} stat={stat} />
            ))}
          </View>
        )}

        {/* Upcoming tasks (not due today). Auto-expanded only when there's nothing due today. */}
        {upcoming.length > 0 && (
          <View style={styles.section}>
            <SectionHeader
              title={`Coming up (${upcoming.length})`}
              expanded={upcomingOpen}
              onToggle={() => setUpcomingExpanded(!upcomingOpen)}
            />
            {upcomingOpen && (
              <GlassPanel padded={false}>
                <GroupedTasks tasks={upcoming} nameFor={domainNameFor} onUpdate={loadDashboard} showDate />
              </GlassPanel>
            )}
          </View>
        )}
      </Rise>
    </TabScreen>
  );
}

// --- Sub-components ---

/**
 * Task rows for a panel. With more than one area, rows are grouped under a small area header so
 * areas read apart at a glance; with a single area the name stays in each row's caption.
 */
function GroupedTasks({
  tasks,
  nameFor,
  onUpdate,
  showDate,
}: {
  tasks: TaskResponse[];
  nameFor: (t: TaskResponse) => string | undefined;
  onUpdate: () => void;
  showDate: boolean;
}) {
  const groups = groupByDomain(tasks, nameFor);
  const grouped = groups.length > 1;
  return (
    <>
      {groups.map((group, gi) => (
        <View key={group.key}>
          {grouped && (
            <View style={[styles.groupHead, gi > 0 && styles.divider]}>
              <View style={styles.groupDot} />
              <AppText variant="captionMedium" tone="secondary" numberOfLines={1}>
                {group.name ?? 'Other'}
              </AppText>
            </View>
          )}
          {group.tasks.map((task, i) => (
            <TaskRow
              key={task.id}
              task={task}
              domainName={grouped ? undefined : group.name}
              showDate={showDate}
              onUpdate={onUpdate}
              divider={grouped ? i > 0 : gi > 0 || i > 0}
              inset={grouped}
            />
          ))}
        </View>
      ))}
    </>
  );
}

const TaskRow = memo(function TaskRow({
  task,
  domainName,
  showDate = true,
  onUpdate,
  divider,
  inset,
}: {
  task: TaskResponse;
  domainName?: string;
  showDate?: boolean;
  onUpdate: () => void;
  divider?: boolean;
  /** Indented under an area header. */
  inset?: boolean;
}) {
  const router = useRouter();
  const [isFlipped, setIsFlipped] = useState(false);
  const [isActioning, setIsActioning] = useState(false);
  const [videoVote, setVideoVote] = useState<boolean | null>(null);

  // Restore prior vote so the "Helpful?" prompt is shown only once per task (survives re-renders,
  // screen focus, and app restarts).
  useEffect(() => {
    let active = true;
    hasVotedForTask(task.id).then((voted) => {
      if (active && voted) setVideoVote(true);
    });
    return () => {
      active = false;
    };
  }, [task.id]);

  // Determine display status based on due date
  const today = localToday();
  const dueDate = task.dueDate || '';
  let status: { label: string; tone: 'success' | 'warning' | 'secondary' | 'accent' };
  if (task.status === 'DONE') {
    status = { label: 'Done', tone: 'success' };
  } else if (dueDate < today) {
    status = { label: 'Overdue', tone: 'warning' };
  } else if (dueDate === today) {
    status = { label: 'Today', tone: 'accent' };
  } else {
    status = { label: 'Upcoming', tone: 'secondary' };
  }

  const handleRemove = () => {
    Alert.alert('Delete this task?', 'It will be removed for good.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setIsActioning(true);
          try {
            await deleteTask(task.id);
            onUpdate();
          } catch (error) {
            console.log('Failed to remove task:', error);
          } finally {
            setIsActioning(false);
          }
        },
      },
    ]);
  };

  const handleLog = () => {
    router.push({
      pathname: '/log-modal',
      params: { domainId: task.domainId || '', sessionType: task.title || '', domainName: domainName || '', taskId: task.id },
    });
  };

  const isPending = task.status === 'TODO' || task.status === 'IN_PROGRESS';

  if (isFlipped && isPending) {
    // Actions for this task
    return (
      <View style={[styles.row, inset && styles.rowInset, divider && styles.divider]}>
        <View style={styles.actions}>
          <GlassButton label="Log session" compact onPress={handleLog} style={styles.actionMain} />
          <GlassButton label="Delete" variant="danger" compact onPress={handleRemove} disabled={isActioning} />
          <GlassButton label="Back" variant="text" compact onPress={() => setIsFlipped(false)} />
        </View>
      </View>
    );
  }

  return (
    <PressScale
      onPress={() => isPending && setIsFlipped(true)}
      disabled={!isPending}
      haptic={isPending}
      accessibilityRole="button"
      accessibilityLabel={`${task.title}. ${status.label}`}
      accessibilityHint={isPending ? 'Shows log and delete' : undefined}
      style={[styles.row, inset && styles.rowInset, divider && styles.divider]}
    >
      <View style={styles.rowTop}>
        <View style={styles.rowText}>
          <AppText variant="row" numberOfLines={2}>
            {task.title}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {[domainName, showDate && task.dueDate && parseLocalDay(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })]
              .filter(Boolean)
              .join(', ')}
          </AppText>
        </View>
        <AppText variant="captionMedium" tone={status.tone}>
          {status.label}
        </AppText>
      </View>

      {task.linkedResourceUrl && (
        <PressScale
          onPress={() => WebBrowser.openBrowserAsync(task.linkedResourceUrl!)}
          accessibilityRole="link"
          accessibilityLabel={task.linkedResourceTitle || 'Watch video'}
          style={styles.video}
        >
          <CirclePlay size={icon.small} color={colors.accent} strokeWidth={icon.stroke} />
          <AppText variant="caption" tone="secondary" numberOfLines={1} style={styles.videoText}>
            {task.linkedResourceTitle || 'Watch video'}
          </AppText>
        </PressScale>
      )}

      {/* "Was this video helpful?" — only for a real video (not a search-link fallback). */}
      {task.linkedResourceUrl?.includes('/watch') && (
        <View style={styles.feedback}>
          {videoVote === null ? (
            <>
              <AppText variant="caption" tone="muted">
                Was the video helpful?
              </AppText>
              <PressScale
                onPress={() => {
                  setVideoVote(true);
                  markVotedForTask(task.id);
                  sendVideoFeedback(task.id, true).catch(() => {});
                }}
                accessibilityRole="button"
                accessibilityLabel="Helpful"
                hitSlop={8}
                style={styles.vote}
              >
                <ThumbsUp size={icon.small - 2} color={colors.textSecondary} strokeWidth={icon.stroke} />
              </PressScale>
              <PressScale
                onPress={() => {
                  setVideoVote(false);
                  markVotedForTask(task.id);
                  sendVideoFeedback(task.id, false).catch(() => {});
                }}
                accessibilityRole="button"
                accessibilityLabel="Not helpful"
                hitSlop={8}
                style={styles.vote}
              >
                <ThumbsDown size={icon.small - 2} color={colors.textSecondary} strokeWidth={icon.stroke} />
              </PressScale>
            </>
          ) : (
            <AppText variant="caption" tone="muted">
              Thanks, noted.
            </AppText>
          )}
        </View>
      )}
    </PressScale>
  );
});

const StreakTile = memo(function StreakTile({ streak }: { streak: StreakResponse }) {
  return (
    <GlassPanel radius={radii.tile} style={styles.tile}>
      <View style={styles.tileHead}>
        <Flame size={icon.small} color={colors.accent} strokeWidth={icon.stroke} />
        <AppText variant="captionMedium" tone="secondary" numberOfLines={1} style={styles.flex}>
          {streak.domainName}
        </AppText>
      </View>
      <View style={styles.tileValue}>
        <AppText variant="metric">{streak.currentStreak}</AppText>
        <AppText variant="caption" tone="secondary">
          day streak
        </AppText>
      </View>
      <AppText variant="micro" tone="muted">{`Best ${streak.longestStreak}`}</AppText>
    </GlassPanel>
  );
});

function NudgePanel({ nudge }: { nudge: AiNudgeResponse }) {
  return (
    <GlassPanel style={styles.section}>
      <View style={styles.nudgeHead}>
        <Sparkles size={icon.small} color={colors.accent} strokeWidth={icon.stroke} />
        <AppText variant="captionMedium" tone="secondary">
          A thought for today
        </AppText>
      </View>
      <AppText>{nudge.message}</AppText>
    </GlassPanel>
  );
}

const StatLine = memo(function StatLine({ stat }: { stat: WeeklyStatResponse }) {
  return (
    <View style={styles.statLine}>
      <AppText tone="secondary" style={styles.statLabel} numberOfLines={1}>
        {stat.label}
      </AppText>
      <AppText variant="bodyMedium">{`${formatNumber(stat.value)} ${stat.unit}`.trim()}</AppText>
    </View>
  );
});

const TargetBar = memo(function TargetBar({ stat }: { stat: WeeklyStatResponse }) {
  const progress = stat.target ? Math.min(stat.value / stat.target, 1) : 0;
  const displayTarget = stat.target ? formatNumber(stat.target) : '';

  return (
    <View style={styles.target}>
      <View style={styles.statLine}>
        <AppText tone="secondary" style={styles.statLabel} numberOfLines={1}>
          {`${stat.domainName}, ${stat.label.toLowerCase()}`}
        </AppText>
        <AppText variant="captionMedium">{`${formatNumber(stat.value)} / ${displayTarget} ${stat.unit}`.trim()}</AppText>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
    </View>
  );
});

// --- Styles ---

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.lg,
    marginBottom: space.xxxl,
  },
  headerText: {
    flex: 1,
    gap: space.xs,
  },
  avatar: {
    width: touch.min,
    height: touch.min,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderTopColor: colors.glassTopEdge,
  },
  today: {
    paddingBottom: space.sm,
  },
  todayHead: {
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: space.sm,
  },
  todayEmpty: {
    paddingHorizontal: space.xl,
    paddingBottom: space.lg,
  },
  row: {
    paddingHorizontal: space.xl,
    paddingVertical: space.lg,
    gap: space.md,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  flex: {
    flex: 1,
  },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.xs,
  },
  groupDot: {
    width: 6,
    height: 6,
    borderRadius: radii.round,
    backgroundColor: colors.accent,
  },
  rowInset: {
    paddingTop: space.md,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
  },
  rowText: {
    flex: 1,
    gap: space.xs,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  actionMain: {
    flex: 1,
  },
  video: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    alignSelf: 'flex-start',
    minHeight: 32,
  },
  videoText: {
    flexShrink: 1,
  },
  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
  },
  vote: {
    width: 36,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
    marginTop: space.xl,
  },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    gap: space.sm,
  },
  tileHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  tileValue: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.sm,
  },
  section: {
    marginTop: space.xxl,
    gap: space.sm,
  },
  nudgeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  weekGroup: {
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingVertical: space.lg,
  },
  weekHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginBottom: space.xs,
  },
  statLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  statLabel: {
    flex: 1,
  },
  target: {
    gap: space.sm,
    paddingVertical: space.sm,
  },
  track: {
    height: 6,
    borderRadius: radii.round,
    backgroundColor: colors.glassFill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.round,
    backgroundColor: colors.accent,
  },
});
