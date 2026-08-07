import {
  useGetDashboardSummary,
  useGetStudyStats,
  useGetUpcomingAssignments,
  useListStudySessions,
  getGetDashboardSummaryQueryKey,
  getGetUpcomingAssignmentsQueryKey,
  getGetStudyStatsQueryKey,
  getListStudySessionsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, BookOpen, CheckSquare, Clock, BrainCircuit, TrendingUp, Flame, Timer, Zap, Image, Palette } from "lucide-react";
import { Link } from "wouter";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from "recharts";
import { format, parseISO, isPast, startOfDay, subDays, isSameDay } from "date-fns";
import { cn } from "@/lib/utils";
import { useMemo, useState } from "react";
import { useBackground, PRESETS, type BackgroundPreset } from "@/components/background-context";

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
        <div className="text-3xl font-bold tracking-tight count-up">{value}</div>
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

export default function Dashboard() {
  const { background, setBackground } = useBackground();
  const [showPicker, setShowPicker] = useState(false);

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
          <p className="text-xs font-mono text-primary/60 uppercase tracking-widest mb-1">
            {format(new Date(), "EEEE, MMMM d")}
          </p>
          <h2 className="text-4xl font-bold tracking-tight">Dashboard</h2>
          <p className="text-muted-foreground mt-1">Your command center for Mass Academy.</p>
        </div>
        <div className="flex items-center gap-3">
          {streak > 0 && (
            <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 dark:bg-orange-950/40 dark:border-orange-800/50 rounded-xl px-4 py-2.5 shadow-sm">
              <span className="text-xl">🔥</span>
              <div>
                <p className="text-sm font-bold text-orange-600 dark:text-orange-400 leading-none">{streak} day streak</p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">Keep it going!</p>
              </div>
            </div>
          )}
          {summary && summary.overdueCount > 0 && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 dark:bg-red-950/40 dark:border-red-800/50 rounded-xl px-4 py-2.5 text-sm shadow-sm">
              <Flame className="h-4 w-4 text-red-500 dark:text-red-400 animate-pulse" />
              <span className="text-red-600 dark:text-red-400 font-medium">{summary.overdueCount} overdue</span>
            </div>
          )}
        </div>
      </div>

      {/* Background Picker */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setShowPicker(!showPicker)}
          className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all",
            "bg-white/90 border border-gray-200 text-gray-700 hover:bg-white hover:border-gray-300 shadow-sm",
            "dark:bg-gray-800/90 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          )}
        >
          <Palette className="h-4 w-4" />
          Background: {background.label}
        </button>
      </div>

      {showPicker && (
        <div className={cn(
          "rounded-xl border p-4",
          "bg-white/95 border-gray-200 shadow-lg",
          "dark:bg-gray-800/95 dark:border-gray-700"
        )}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">Choose a background</p>
            <button
              onClick={() => setShowPicker(false)}
              className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => { setBackground(preset); }}
                className={cn(
                  "relative aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all group",
                  background.id === preset.id
                    ? "border-primary ring-2 ring-primary/30"
                    : "border-gray-200 hover:border-gray-400 dark:border-gray-700 dark:hover:border-gray-500"
                )}
              >
                {preset.url ? (
                  <>
                    <img
                      src={preset.url}
                      alt={preset.label}
                      className="absolute inset-0 w-full h-full object-cover"
                      loading="lazy"
                    />
                    <div className={cn(
                      "absolute inset-0",
                      preset.overlay === "dark" && "bg-black/40",
                      preset.overlay === "medium" && "bg-black/25",
                      preset.overlay === "light" && "bg-white/30",
                    )} />
                  </>
                ) : (
                  <div className="absolute inset-0 bg-[#FAF9F5] dark:bg-[#191919] flex items-center justify-center">
                    <Image className="h-5 w-5 text-gray-300 dark:text-gray-600" />
                  </div>
                )}
                <span className={cn(
                  "absolute bottom-0 left-0 right-0 text-[9px] font-medium text-center py-0.5 truncate px-1",
                  preset.overlay === "dark" ? "text-white/90 bg-black/30" :
                  preset.overlay === "medium" ? "text-white/90 bg-black/25" :
                  preset.id === "none" ? "text-gray-500 bg-transparent" :
                  "text-gray-700 bg-white/60"
                )}>
                  {preset.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Motivational quote */}
      <div className="relative overflow-hidden rounded-xl border border-primary/20 bg-white dark:bg-gray-800 px-6 py-4 shadow-sm">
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <StatCard
            title="Pending"
            value={summary.pendingAssignments}
            sub={`of ${summary.totalAssignments} assignments`}
            icon={CheckSquare}
            variant="primary"
          />
          <StatCard
            title="Overdue"
            value={summary.overdueCount}
            sub={summary.overdueCount > 0 ? "Needs attention" : "All on track"}
            icon={AlertTriangle}
            variant={summary.overdueCount > 0 ? "danger" : "success"}
          />
          <StatCard
            title="Study Time"
            value={studyLabel}
            sub="Logged this week"
            icon={Clock}
            variant="default"
          />
          <StatCard
            title="Streak"
            value={streak > 0 ? `${streak}d` : "—"}
            sub={streak > 0 ? "Days in a row" : "Start today!"}
            icon={Flame}
            variant={streak >= 3 ? "fire" : "default"}
          />
          <StatCard
            title="Knowledge"
            value={summary.totalNotes + summary.totalFlashcards}
            sub={`${summary.totalNotes} notes · ${summary.totalFlashcards} cards`}
            icon={BrainCircuit}
            variant="default"
          />
        </div>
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
                    <div key={a.id} className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: a.subject?.color || "#6366f1" }} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate leading-tight">{a.title}</p>
                          <p className="text-xs text-muted-foreground">{a.subject?.name}</p>
                        </div>
                      </div>
                      <div className={cn(
                        "text-xs font-mono px-2 py-1 rounded-md flex-shrink-0 ml-2",
                        isOverdue ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground"
                      )}>
                        {a.dueDate ? format(parseISO(a.dueDate), "MMM d") : "—"}
                      </div>
                    </div>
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
