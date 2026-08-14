import {
  useGetDashboardSummary,
  useGetStudyStats,
  useGetUpcomingAssignments,
  useListStudySessions,
  useListAssignments,
  getGetDashboardSummaryQueryKey,
  getGetUpcomingAssignmentsQueryKey,
  getGetStudyStatsQueryKey,
  getListStudySessionsQueryKey,
  getListAssignmentsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, BookOpen, CheckSquare, Clock, BrainCircuit, TrendingUp, Flame, Timer, Zap, LineChart as LineChartIcon, Hourglass, Target } from "lucide-react";
import { Link } from "wouter";
import { Area, AreaChart, Bar, BarChart, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from "recharts";
import { format, parseISO, isPast, startOfDay, subDays, isSameDay, addDays } from "date-fns";
import { cn } from "@/lib/utils";
import { useMemo } from "react";
import { useBackground } from "@/components/background-context";
import { useSettings } from "@/components/settings-context";
import { CountUp, Stagger, StaggerItem } from "@/components/motion-utils";

const QUOTES = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "Success is the sum of small efforts repeated day in and day out.", author: "Robert Collier" },
  { text: "The expert in anything was once a beginner.", author: "Helen Hayes" },
  { text: "Push yourself, because no one else is going to do it for you.", author: "Unknown" },
  { text: "Dream big and dare to fail.", author: "Norman Vaughan" },
  { text: "Little by little, one travels far.", author: "J.R.R. Tolkien" },
  { text: "Study hard what interests you the most in the most undisciplined, irreverent and original manner possible.", author: "Richard Feynman" },
  { text: "Education is the most powerful weapon which you can use to change the world.", author: "Nelson Mandela" },
  { text: "Do something today that your future self will thank you for.", author: "Sean Patrick Flanery" },
  { text: "The beautiful thing about learning is that nobody can take it away from you.", author: "B.B. King" },
];

function todayQuote() {
  const day = new Date().getDate() + new Date().getMonth() * 31;
  return QUOTES[day % QUOTES.length];
}

function useStreak(sessions: Array<{ createdAt: string }> | undefined) {
  return useMemo(() => {
    if (!sessions || sessions.length === 0) return 0;
    const uniqueDays = new Set(
      sessions.map((s) => startOfDay(parseISO(s.createdAt)).toISOString())
    );
    const sortedDays = Array.from(uniqueDays)
      .map((d) => new Date(d))
      .sort((a, b) => b.getTime() - a.getTime());

    const today = startOfDay(new Date());
    const yesterday = subDays(today, 1);

    if (!isSameDay(sortedDays[0], today) && !isSameDay(sortedDays[0], yesterday)) {
      return 0;
    }

    let streak = 1;
    for (let i = 1; i < sortedDays.length; i++) {
      const expected = subDays(sortedDays[i - 1], 1);
      if (isSameDay(sortedDays[i], expected)) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  }, [sessions]);
}

function StatCard({
  title, value, sub, icon: Icon, variant = "default",
}: {
  title: string; value: string | number; sub: string;
  icon: React.ElementType; variant?: "default" | "danger" | "success" | "primary" | "fire";
}) {
  const styles = {
    default: "bg-card border-border",
    danger: "bg-destructive/10 border-destructive/30",
    success: "bg-green-500/8 border-green-500/20",
    primary: "bg-primary/8 border-primary/20",
    fire: "bg-orange-500/8 border-orange-500/20",
  };
  const iconStyles = {
    default: "text-muted-foreground bg-muted",
    danger: "text-destructive bg-destructive/15",
    success: "text-green-400 bg-green-500/15",
    primary: "text-primary bg-primary/15",
    fire: "text-orange-400 bg-orange-500/15",
  };
  return (
    <Card className={cn("relative overflow-hidden card-hover", styles[variant])}>
      <div className="absolute right-4 top-4">
        <div className={cn("p-2 rounded-lg", iconStyles[variant])}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <CardHeader className="pb-1 pt-5 pl-5">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</CardTitle>
      </CardHeader>
      <CardContent className="pl-5 pb-5">
        <div className="text-3xl font-bold tracking-tight text-foreground">
          {typeof value === "number" ? <CountUp value={value} /> : value}
        </div>
        <p className="text-xs text-muted-foreground mt-1">{sub}</p>
      </CardContent>
    </Card>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-lg border border-border bg-popover px-3 py-2 shadow-xl text-sm">
        <p className="font-medium text-foreground">{label}</p>
        <p className="text-muted-foreground">{payload[0].value} min studied</p>
      </div>
    );
  }
  return null;
};

const LETTER_GRADES: Record<string, number> = {
  "A+": 4.0, "A": 4.0, "A-": 3.7,
  "B+": 3.3, "B": 3.0, "B-": 2.7,
  "C+": 2.3, "C": 2.0, "C-": 1.7,
  "D+": 1.3, "D": 1.0, "D-": 0.7,
  "F": 0.0,
};

function gradeScore(grade: string): number | null {
  if (LETTER_GRADES[grade] !== undefined) return (LETTER_GRADES[grade] / 4) * 100;
  const n = parseFloat(grade);
  return isNaN(n) ? null : n;
}

// ─── Workload Forecast ───────────────────────────────────────────────────────
function WorkloadForecast({ assignments }: {
  assignments?: Array<{ dueDate?: string | null; status: string }>;
}) {
  const data = useMemo(() => {
    const today = startOfDay(new Date());
    const horizon = addDays(today, 27);
    const counts = new Map<string, number>();

    for (const a of assignments ?? []) {
      if (!a.dueDate || a.status === "completed") continue;
      const due = startOfDay(parseISO(a.dueDate));
      if (due.getTime() < today.getTime() || due.getTime() > horizon.getTime()) continue;
      const key = due.toISOString().slice(0, 10);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    const days = Array.from({ length: 28 }, (_, i) => addDays(today, i));
    const series = days.map((d) => ({
      key: d.toISOString().slice(0, 10),
      label: format(d, "MMM d"),
      count: counts.get(d.toISOString().slice(0, 10)) ?? 0,
      isToday: isSameDay(d, today),
    }));

    const busiest = series.reduce((best, day) => (day.count > best.count ? day : best), series[0]);
    return { series, busiest, todayKey: today.toISOString().slice(0, 10) };
  }, [assignments]);

  const totalUpcoming = data.series.reduce((s, d) => s + d.count, 0);

  return (
    <Card className="col-span-4">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Workload Forecast</CardTitle>
            <CardDescription className="mt-0.5">Assignments due per day, next 4 weeks</CardDescription>
          </div>
          <LineChartIcon className="h-4 w-4 text-muted-foreground" />
        </div>
      </CardHeader>
      <CardContent className="pl-1 pr-4">
        {totalUpcoming === 0 ? (
          <div className="h-[240px] flex flex-col items-center justify-center text-center p-6 text-muted-foreground border-2 border-dashed border-border/50 rounded-xl">
            <LineChartIcon className="h-9 w-9 mb-3 opacity-20" />
            <p className="font-medium text-sm">No upcoming assignments</p>
            <p className="text-xs mt-1">Add assignments with due dates to see your forecast.</p>
          </div>
        ) : (
          <>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.series} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="workloadFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="label"
                    stroke="var(--muted-foreground)"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    dy={6}
                    interval={3}
                    tick={{ fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    tick={{ fill: "var(--muted-foreground)" }}
                  />
                  <ReferenceLine
                    x={data.series.find((d) => d.isToday)?.label}
                    stroke="var(--primary)"
                    strokeDasharray="4 4"
                    label={{
                      value: "Today",
                      position: "top",
                      fontSize: 9,
                      fill: "var(--primary)",
                    }}
                  />
                  <RechartsTooltip
                    content={({ active, payload, label }: any) => {
                      if (!active || !payload?.length) return null;
                      const day = data.series.find((d) => d.label === label);
                      return (
                        <div className="rounded-lg border border-border bg-popover px-3 py-2 shadow-xl text-sm">
                          <p className="font-medium text-foreground">{label}</p>
                          <p className="text-muted-foreground">
                            {payload[0].value} assignment{payload[0].value !== 1 ? "s" : ""} due
                          </p>
                          {day?.isToday && <p className="text-[10px] text-primary mt-0.5">Today</p>}
                        </div>
                      );
                    }}
                    cursor={{ stroke: "var(--primary)", strokeWidth: 1, strokeDasharray: "4 4" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    fill="url(#workloadFill)"
                    dot={false}
                    activeDot={{ r: 4, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground px-2 pt-1">
              <span>{totalUpcoming} upcoming in 4 weeks</span>
              {data.busiest.count > 0 && (
                <span>
                  Busiest: <span className="font-medium text-foreground">{data.busiest.label}</span> · {data.busiest.count} due
                </span>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Time-to-Submission Donut ────────────────────────────────────────────────
function TimeToSubmission({ assignments }: {
  assignments?: Array<{ status: string; completedAt?: string | null; dueDate?: string | null }>;
}) {
  const buckets = useMemo(() => {
    const defs = [
      { name: "Early", value: 0, color: "var(--chart-4)" },
      { name: "On time", value: 0, color: "var(--chart-2)" },
      { name: "At deadline", value: 0, color: "var(--chart-3)" },
      { name: "No due date", value: 0, color: "var(--muted-foreground)" },
    ];

    for (const a of assignments ?? []) {
      if (a.status !== "completed" || !a.completedAt) continue;
      const done = new Date(a.completedAt).getTime();
      if (!a.dueDate) {
        defs[3].value++;
        continue;
      }
      const hoursBefore = (new Date(a.dueDate).getTime() - done) / 3_600_000;
      if (hoursBefore >= 24) defs[0].value++;
      else if (hoursBefore >= 1) defs[1].value++;
      else defs[2].value++;
    }
    return defs;
  }, [assignments]);

  const total = buckets.reduce((s, b) => s + b.value, 0);
  const withData = buckets.filter((b) => b.value > 0);

  return (
    <Card className="col-span-3 flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Time-to-Submission</CardTitle>
            <CardDescription className="mt-0.5">When you turn things in</CardDescription>
          </div>
          <Hourglass className="h-4 w-4 text-muted-foreground" />
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col">
        {total === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-muted-foreground border-2 border-dashed border-border/50 rounded-xl">
            <Hourglass className="h-9 w-9 mb-3 opacity-20" />
            <p className="font-medium text-sm">No completions yet</p>
            <p className="text-xs mt-1">Mark assignments complete to see how early you submit.</p>
          </div>
        ) : (
          <>
            <div className="relative h-[190px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={buckets}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={62}
                    outerRadius={88}
                    paddingAngle={3}
                    cornerRadius={4}
                    strokeWidth={0}
                  >
                    {buckets.map((b, i) => (
                      <Cell key={i} fill={b.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    content={({ active, payload }: any) => {
                      if (!active || !payload?.length) return null;
                      const item = payload[0];
                      return (
                        <div className="rounded-lg border border-border bg-popover px-3 py-2 shadow-xl text-sm">
                          <p className="font-medium text-foreground">{item.name}</p>
                          <p className="text-muted-foreground">
                            {item.value} · {Math.round((item.value / total) * 100)}%
                          </p>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-bold tabular-nums text-foreground">{total}</span>
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">submitted</span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 px-1">
              {withData.map((b) => (
                <div key={b.name} className="flex items-center gap-2 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: b.color }} />
                  <span className="text-muted-foreground">{b.name}</span>
                  <span className="ml-auto font-medium tabular-nums text-foreground">{Math.round((b.value / total) * 100)}%</span>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Focus Analytics ─────────────────────────────────────────────────────────
function FocusAnalytics({ assignments, sessions }: {
  assignments?: Array<{ subjectId: number; grade?: string | null }>;
  sessions?: Array<{ subjectId: number; createdAt: string; durationMinutes: number }>;
}) {
  const data = useMemo(() => {
    const byHour = new Map<number, { sum: number; count: number }>();

    for (const a of assignments ?? []) {
      if (!a.grade) continue;
      const score = gradeScore(a.grade);
      if (score === null) continue;
      for (const s of sessions ?? []) {
        if (s.subjectId !== a.subjectId) continue;
        const hour = new Date(s.createdAt).getHours();
        const entry = byHour.get(hour) ?? { sum: 0, count: 0 };
        entry.sum += score * s.durationMinutes;
        entry.count += s.durationMinutes;
        byHour.set(hour, entry);
      }
    }

    return Array.from(byHour.entries())
      .map(([hour, { sum, count }]) => ({
        hour,
        label:
          hour === 0 ? "12a" : hour < 12 ? `${hour}a` : hour === 12 ? "12p" : `${hour - 12}p`,
        avg: Math.round(sum / count),
        minutes: count,
      }))
      .sort((x, y) => x.hour - y.hour);
  }, [assignments, sessions]);

  const hasGrades = (assignments ?? []).some((a) => a.grade);
  const hasSessions = (sessions ?? []).length > 0;

  return (
    <Card className="lg:col-span-7">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Focus Analytics</CardTitle>
            <CardDescription className="mt-0.5">Average grade by hour studied (minute-weighted)</CardDescription>
          </div>
          <Target className="h-4 w-4 text-muted-foreground" />
        </div>
      </CardHeader>
      <CardContent className="pl-1 pr-4">
        {!hasGrades || !hasSessions || data.length === 0 ? (
          <div className="h-[220px] flex flex-col items-center justify-center text-center p-6 text-muted-foreground border-2 border-dashed border-border/50 rounded-xl">
            <Target className="h-9 w-9 mb-3 opacity-20" />
            <p className="font-medium text-sm">Not enough data yet</p>
            <p className="text-xs mt-1 max-w-xs">
              {!hasSessions
                ? "Log study sessions and add grades to assignments to find your peak focus hours."
                : "Add grades to your assignments to correlate them with study times."}
            </p>
          </div>
        ) : (
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} barCategoryGap="28%">
                <XAxis
                  dataKey="label"
                  stroke="var(--muted-foreground)"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  dy={6}
                  tick={{ fill: "var(--muted-foreground)" }}
                />
                <YAxis
                  domain={[0, 100]}
                  stroke="var(--muted-foreground)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}%`}
                  width={44}
                  tick={{ fill: "var(--muted-foreground)" }}
                />
                <RechartsTooltip
                  content={({ active, payload, label }: any) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0];
                    return (
                      <div className="rounded-lg border border-border bg-popover px-3 py-2 shadow-xl text-sm">
                        <p className="font-medium text-foreground">{label}</p>
                        <p className="text-primary">{item.value}% avg grade</p>
                        <p className="text-xs text-muted-foreground">{item.payload.minutes} min studied</p>
                      </div>
                    );
                  }}
                  cursor={{ fill: "color-mix(in srgb, var(--muted) 70%, transparent)", radius: 6 }}
                />
                <Bar dataKey="avg" radius={[6, 6, 0, 0]}>
                  {data.map((d, i) => (
                    <Cell
                      key={i}
                      fill={d.avg >= 90 ? "var(--chart-4)" : d.avg >= 80 ? "var(--chart-2)" : "var(--chart-3)"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { background } = useBackground();
  const { settings } = useSettings();

  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() },
  });
  const { data: upcoming, isLoading: isLoadingUpcoming } = useGetUpcomingAssignments({
    query: { queryKey: getGetUpcomingAssignmentsQueryKey() },
  });
  const { data: stats, isLoading: isLoadingStats } = useGetStudyStats({
    query: { queryKey: getGetStudyStatsQueryKey() },
  });
  const { data: sessions } = useListStudySessions(undefined, {
    query: { queryKey: getListStudySessionsQueryKey() },
  });
  const { data: allAssignments } = useListAssignments(undefined, {
    query: { queryKey: getListAssignmentsQueryKey() },
  });

  const streak = useStreak(sessions);
  const quote = todayQuote();

  const hours = summary ? Math.floor(summary.weeklyStudyMinutes / 60) : 0;
  const mins = summary ? summary.weeklyStudyMinutes % 60 : 0;
  const studyLabel = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <p className="text-[10px] sm:text-xs font-mono text-muted-foreground uppercase tracking-widest mb-1">
            {format(new Date(), "EEEE, MMMM d")}
          </p>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">Dashboard</h2>
          <p className="text-muted-foreground mt-1">Your command center for Mass Academy.</p>
        </div>
        <div className="flex items-center gap-3">
          {streak > 0 && (
            <div className="flex items-center gap-2 bg-amber-500/8 border border-amber-500/20 rounded-xl px-4 py-2.5 shadow-sm">
              <span className="text-xl">🔥</span>
              <div>
                <p className="text-sm font-bold text-amber-600 dark:text-amber-400 leading-none">{streak} day streak</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">Keep it going!</p>
              </div>
            </div>
          )}
          {summary && summary.overdueCount > 0 && (
            <div className="flex items-center gap-2 bg-destructive/8 border border-destructive/20 rounded-xl px-4 py-2.5 text-sm shadow-sm">
              <Flame className="h-4 w-4 text-destructive animate-pulse" />
              <span className="text-destructive font-medium">{summary.overdueCount} overdue</span>
            </div>
          )}
        </div>
      </div>

      {/* Motivational quote */}
      <div className="relative overflow-hidden rounded-xl border border-primary/20 bg-card px-6 py-4 shadow-sm">
        <div className="absolute -top-4 -left-2 text-7xl text-primary/10 font-serif leading-none select-none pointer-events-none">"</div>
        <p className="relative text-sm italic text-foreground/80 leading-relaxed pl-4">{quote.text}</p>
        <p className="relative text-xs text-muted-foreground mt-1.5 pl-4">— {quote.author}</p>
        <Zap className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 text-primary/20" />
      </div>

      {/* Stat Cards */}
      {isLoadingSummary ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}
        </div>
      ) : summary ? (
        <Stagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <StaggerItem>
            <StatCard
              title="Pending"
              value={summary.pendingAssignments}
              sub={`of ${summary.totalAssignments} assignments`}
              icon={CheckSquare}
              variant="primary"
            />
          </StaggerItem>
          <StaggerItem>
            <StatCard
              title="Overdue"
              value={summary.overdueCount}
              sub={summary.overdueCount > 0 ? "Needs attention" : "All on track"}
              icon={AlertTriangle}
              variant={summary.overdueCount > 0 ? "danger" : "success"}
            />
          </StaggerItem>
          <StaggerItem>
            <StatCard
              title="Study Time"
              value={studyLabel}
              sub="Logged this week"
              icon={Clock}
              variant="default"
            />
          </StaggerItem>
          <StaggerItem>
            <StatCard
              title="Streak"
              value={streak > 0 ? `${streak}d` : "—"}
              sub={streak > 0 ? "Days in a row" : "Start today!"}
              icon={Flame}
              variant={streak >= 3 ? "fire" : "default"}
            />
          </StaggerItem>
          <StaggerItem>
            <StatCard
              title="Knowledge"
              value={summary.totalNotes + summary.totalFlashcards}
              sub={`${summary.totalNotes} notes · ${summary.totalFlashcards} cards`}
              icon={BrainCircuit}
              variant="default"
            />
          </StaggerItem>
        </Stagger>
      ) : null}

      {/* Charts + Upcoming */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Study Time</CardTitle>
                <CardDescription className="mt-0.5">Minutes per subject this week</CardDescription>
              </div>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent className="pl-1 pr-4">
            {isLoadingStats ? (
              <Skeleton className="h-[260px] w-full" />
            ) : stats && stats.filter(s => s.totalMinutes > 0).length > 0 ? (
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.filter(s => s.totalMinutes > 0)} barCategoryGap="30%">
                    <XAxis dataKey="subjectName" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} dy={8} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}m`} width={36} />
                    <RechartsTooltip content={<CustomTooltip />} cursor={{ fill: "color-mix(in srgb, var(--muted) 70%, transparent)", radius: 6 }} />
                    <Bar dataKey="totalMinutes" radius={[6, 6, 0, 0]}>
                      {stats.filter(s => s.totalMinutes > 0).map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color || "var(--primary)"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[260px] flex flex-col items-center justify-center text-center p-8 text-muted-foreground border-2 border-dashed border-border/50 rounded-xl">
                <Clock className="h-10 w-10 mb-3 opacity-20" />
                <p className="font-medium">No sessions logged yet</p>
                <Link href="/pomodoro" className="text-primary hover:underline mt-1 text-sm">Start a Pomodoro session</Link>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3 flex flex-col">
          <CardHeader className="pb-2">
            <CardTitle>Upcoming</CardTitle>
            <CardDescription>What's due soon</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            {isLoadingUpcoming ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
              </div>
            ) : upcoming && upcoming.length > 0 ? (
              <div className="flex-1 space-y-1">
                {upcoming.slice(0, 6).map((a) => {
                  const isOverdue = a.dueDate && isPast(parseISO(a.dueDate)) && a.status !== "completed";
                  return (
                    <Link
                      key={a.id}
                      href={`/assignments/${a.id}`}
                      className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-muted/50 transition-colors group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: a.subject?.color || "#6366f1" }} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate leading-tight group-hover:text-primary transition-colors">{a.title}</p>
                          <p className="text-xs text-muted-foreground">{a.subject?.name}</p>
                        </div>
                      </div>
                      <div className={cn(
                        "text-xs font-mono px-2 py-1 rounded-md flex-shrink-0 ml-2",
                        isOverdue ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground"
                      )}>
                        {a.dueDate ? format(parseISO(a.dueDate), "MMM d") : "—"}
                      </div>
                    </Link>
                  );
                })}
                <Link href="/assignments" className="block text-center text-xs text-primary hover:underline pt-3 border-t border-border/50 mt-2">
                  View all assignments
                </Link>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-muted-foreground border-2 border-dashed border-border/50 rounded-xl">
                <CheckSquare className="h-8 w-8 mb-3 opacity-20" />
                <p className="font-medium text-sm">All clear!</p>
                <Link href="/assignments" className="text-primary hover:underline mt-1 text-xs">Add an assignment</Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Analytics: forecast + submission timing */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <WorkloadForecast assignments={allAssignments} />
        <TimeToSubmission assignments={allAssignments} />
      </div>

      {/* Focus analytics */}
      <div className="grid gap-4 lg:grid-cols-7">
        <FocusAnalytics assignments={allAssignments} sessions={sessions} />
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { href: "/pomodoro", label: "Start a Pomodoro", icon: "⏱", sub: "Focus timer" },
          { href: "/flashcards", label: "Study flashcards", icon: "🃏", sub: `${summary?.totalFlashcards ?? 0} cards ready` },
          { href: "/ai-tutor", label: "Ask AI Tutor", icon: "🤖", sub: "Always ready" },
          { href: "/notes", label: "Write a note", icon: "📝", sub: `${summary?.totalNotes ?? 0} notes` },
        ].map((item) => (
          <Link key={item.href} href={item.href}>
            <div className="rounded-xl border border-border bg-card hover:bg-muted/60 hover:border-primary/20 transition-all p-4 cursor-pointer card-hover group">
              <div className="text-2xl mb-2">{item.icon}</div>
              <p className="text-sm font-medium group-hover:text-primary transition-colors">{item.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{item.sub}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
