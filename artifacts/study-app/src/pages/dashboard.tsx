import {
  useGetDashboardSummary,
  useGetStudyStats,
  useGetUpcomingAssignments,
  getGetDashboardSummaryQueryKey,
  getGetUpcomingAssignmentsQueryKey,
  getGetStudyStatsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, BookOpen, CheckSquare, Clock, BrainCircuit, TrendingUp, Flame } from "lucide-react";
import { Link } from "wouter";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from "recharts";
import { format, parseISO, isPast } from "date-fns";
import { cn } from "@/lib/utils";

function StatCard({
  title,
  value,
  sub,
  icon: Icon,
  variant = "default",
}: {
  title: string;
  value: string | number;
  sub: string;
  icon: React.ElementType;
  variant?: "default" | "danger" | "success" | "primary";
}) {
  const styles = {
    default: "bg-card border-border",
    danger: "bg-destructive/10 border-destructive/30",
    success: "bg-green-500/8 border-green-500/20",
    primary: "bg-primary/8 border-primary/20",
  };
  const iconStyles = {
    default: "text-muted-foreground bg-muted",
    danger: "text-destructive bg-destructive/15",
    success: "text-green-400 bg-green-500/15",
    primary: "text-primary bg-primary/15",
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
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() },
  });
  const { data: upcoming, isLoading: isLoadingUpcoming } = useGetUpcomingAssignments({
    query: { queryKey: getGetUpcomingAssignmentsQueryKey() },
  });
  const { data: stats, isLoading: isLoadingStats } = useGetStudyStats({
    query: { queryKey: getGetStudyStatsQueryKey() },
  });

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
        {summary && summary.overdueCount > 0 && (
          <div className="flex items-center gap-2 bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-2.5 text-sm">
            <Flame className="h-4 w-4 text-destructive animate-pulse" />
            <span className="text-destructive font-medium">{summary.overdueCount} overdue assignment{summary.overdueCount !== 1 ? "s" : ""}</span>
          </div>
        )}
      </div>

      {/* Stat Cards */}
      {isLoadingSummary ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}
        </div>
      ) : summary ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
            sub={summary.overdueCount > 0 ? "Need immediate attention" : "All on track"}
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
            title="Knowledge Base"
            value={summary.totalNotes + summary.totalFlashcards}
            sub={`${summary.totalNotes} notes · ${summary.totalFlashcards} cards`}
            icon={BrainCircuit}
            variant="default"
          />
        </div>
      ) : null}

      {/* Charts Row */}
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
                    <XAxis
                      dataKey="subjectName"
                      stroke="hsl(215 16% 40%)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      dy={8}
                    />
                    <YAxis
                      stroke="hsl(215 16% 40%)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${v}m`}
                      width={36}
                    />
                    <RechartsTooltip content={<CustomTooltip />} cursor={{ fill: "hsl(220 28% 18% / 0.5)", radius: 6 }} />
                    <Bar dataKey="totalMinutes" radius={[6, 6, 0, 0]}>
                      {stats.filter(s => s.totalMinutes > 0).map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color || "hsl(239 84% 67%)"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[260px] flex flex-col items-center justify-center text-center p-8 text-muted-foreground border-2 border-dashed border-border/50 rounded-xl">
                <Clock className="h-10 w-10 mb-3 opacity-20" />
                <p className="font-medium">No sessions logged yet</p>
                <Link href="/study-sessions" className="text-primary hover:underline mt-1 text-sm">
                  Log a study session
                </Link>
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
                    <div
                      key={a.id}
                      className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-muted/50 transition-colors group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: a.subject?.color || "#6366f1" }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate leading-tight">{a.title}</p>
                          <p className="text-xs text-muted-foreground">{a.subject?.name}</p>
                        </div>
                      </div>
                      <div className={cn(
                        "text-xs font-mono px-2 py-1 rounded-md flex-shrink-0 ml-2",
                        isOverdue
                          ? "bg-destructive/15 text-destructive"
                          : "bg-muted text-muted-foreground"
                      )}>
                        {a.dueDate ? format(parseISO(a.dueDate), "MMM d") : "—"}
                      </div>
                    </div>
                  );
                })}
                <Link
                  href="/assignments"
                  className="block text-center text-xs text-primary hover:underline pt-3 border-t border-border/50 mt-2"
                >
                  View all assignments
                </Link>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-muted-foreground border-2 border-dashed border-border/50 rounded-xl">
                <CheckSquare className="h-8 w-8 mb-3 opacity-20" />
                <p className="font-medium text-sm">All clear!</p>
                <Link href="/assignments" className="text-primary hover:underline mt-1 text-xs">
                  Add an assignment
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { href: "/notes", label: "Write a note", icon: "📝", sub: `${summary?.totalNotes ?? 0} notes` },
          { href: "/flashcards", label: "Study flashcards", icon: "🃏", sub: `${summary?.totalFlashcards ?? 0} cards` },
          { href: "/ai-tutor", label: "Ask the AI Tutor", icon: "🤖", sub: "Always ready" },
          { href: "/study-sessions", label: "Log study time", icon: "⏱", sub: studyLabel + " this week" },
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
