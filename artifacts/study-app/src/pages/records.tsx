import {
  useListAssignments,
  useListStudySessions,
  getListAssignmentsQueryKey,
  getListStudySessionsQueryKey,
  type Assignment,
  type StudySession,
} from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Trophy, Zap, Hourglass, GraduationCap, Flame, Timer, CalendarDays,
  CheckSquare, BookOpen, Crown, Clock,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { format, parseISO, startOfDay, isSameDay, subDays, differenceInMinutes, differenceInCalendarDays } from "date-fns";
import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { Stagger, StaggerItem } from "@/components/motion-utils";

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

function formatMinutes(minutes: number): string {
  if (minutes < 1) return "<1m";
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatGrade(score: number, raw: string): string {
  // Show the original grade label, falling back to a percentage
  if (LETTER_GRADES[raw] !== undefined) return raw;
  return `${Math.round(score)}%`;
}

interface RecordsData {
  totalMinutes: number;
  totalSessions: number;
  completedCount: number;
  daysStudied: number;
  currentStreak: number;
  fastest: { assignment: Assignment; minutes: number } | null;
  earliest: { assignment: Assignment; daysAhead: number } | null;
  best: { assignment: Assignment; score: number } | null;
  longestStreak: { days: number; start: Date; end: Date } | null;
  productiveDay: { date: Date; minutes: number } | null;
  mostInDay: { date: Date; count: number } | null;
  longestSession: StudySession | null;
  topSubject: { name: string; color: string; minutes: number } | null;
}

function useRecords(
  assignments: Assignment[] | undefined,
  sessions: StudySession[] | undefined,
): RecordsData {
  return useMemo(() => {
    const all = assignments ?? [];
    const completed = all.filter((a) => a.status === "completed");
    const sess = sessions ?? [];

    // Total volume
    const totalMinutes = sess.reduce((s, x) => s + x.durationMinutes, 0);
    const completedCount = completed.length;

    // Fastest completion (created → completed)
    let fastest: RecordsData["fastest"] = null;
    for (const a of completed) {
      if (!a.completedAt || !a.createdAt) continue;
      const minutes = differenceInMinutes(new Date(a.completedAt), new Date(a.createdAt));
      if (minutes < 0) continue;
      if (!fastest || minutes < fastest.minutes) fastest = { assignment: a, minutes };
    }

    // Earliest submission (most time ahead of deadline)
    let earliest: RecordsData["earliest"] = null;
    for (const a of completed) {
      if (!a.completedAt || !a.dueDate) continue;
      const daysAhead = differenceInCalendarDays(new Date(a.dueDate), new Date(a.completedAt));
      if (!earliest || daysAhead > earliest.daysAhead) earliest = { assignment: a, daysAhead };
    }

    // Best grade
    let best: RecordsData["best"] = null;
    for (const a of all) {
      if (!a.grade) continue;
      const score = gradeScore(a.grade);
      if (score === null) continue;
      if (!best || score > best.score) best = { assignment: a, score };
    }

    // Study-day streaks (longest ever + current)
    const uniqueDays = new Set(
      sess.map((s) => startOfDay(parseISO(s.createdAt)).getTime()),
    );
    const sortedDays = Array.from(uniqueDays).sort((a, b) => a - b);

    let longestStreak: RecordsData["longestStreak"] = null;
    let currentStreak = 0;
    if (sortedDays.length > 0) {
      let runStart = sortedDays[0];
      let runLen = 1;
      let bestStart = sortedDays[0];
      let bestLen = 1;
      for (let i = 1; i < sortedDays.length; i++) {
        const prev = new Date(sortedDays[i - 1]);
        const cur = new Date(sortedDays[i]);
        if (differenceInCalendarDays(cur, prev) === 1) {
          runLen++;
          if (runLen > bestLen) {
            bestLen = runLen;
            bestStart = runStart;
          }
        } else {
          runStart = sortedDays[i];
          runLen = 1;
        }
      }
      longestStreak = {
        days: bestLen,
        start: new Date(bestStart),
        end: new Date(bestStart + (bestLen - 1) * 86_400_000),
      };

      // Current streak (same rules as the dashboard)
      const today = startOfDay(new Date()).getTime();
      const yesterday = startOfDay(subDays(new Date(), 1)).getTime();
      if (sortedDays[sortedDays.length - 1] === today || sortedDays[sortedDays.length - 1] === yesterday) {
        currentStreak = 1;
        for (let i = sortedDays.length - 2; i >= 0; i--) {
          const expected = sortedDays[i + 1] - 86_400_000;
          if (sortedDays[i] === expected) currentStreak++;
          else break;
        }
      }
    }

    // Most productive day (by study minutes)
    const minutesByDay = new Map<number, number>();
    for (const s of sess) {
      const key = startOfDay(parseISO(s.createdAt)).getTime();
      minutesByDay.set(key, (minutesByDay.get(key) ?? 0) + s.durationMinutes);
    }
    let productiveDay: RecordsData["productiveDay"] = null;
    for (const [date, minutes] of minutesByDay) {
      if (!productiveDay || minutes > productiveDay.minutes) {
        productiveDay = { date: new Date(date), minutes };
      }
    }

    // Most assignments completed in a single day
    const completedByDay = new Map<number, number>();
    for (const a of completed) {
      if (!a.completedAt) continue;
      const key = startOfDay(parseISO(a.completedAt)).getTime();
      completedByDay.set(key, (completedByDay.get(key) ?? 0) + 1);
    }
    let mostInDay: RecordsData["mostInDay"] = null;
    for (const [date, count] of completedByDay) {
      if (!mostInDay || count > mostInDay.count) {
        mostInDay = { date: new Date(date), count };
      }
    }

    // Longest single session
    let longestSession: RecordsData["longestSession"] = null;
    for (const s of sess) {
      if (!longestSession || s.durationMinutes > longestSession.durationMinutes) {
        longestSession = s;
      }
    }

    // Most studied subject
    const minutesBySubject = new Map<number, { name: string; color: string; minutes: number }>();
    for (const s of sess) {
      const entry = minutesBySubject.get(s.subjectId) ?? {
        name: s.subject?.name ?? `Subject ${s.subjectId}`,
        color: s.subject?.color ?? "#6366f1",
        minutes: 0,
      };
      entry.minutes += s.durationMinutes;
      minutesBySubject.set(s.subjectId, entry);
    }
    let topSubject: RecordsData["topSubject"] = null;
    for (const entry of minutesBySubject.values()) {
      if (!topSubject || entry.minutes > topSubject.minutes) {
        topSubject = { name: entry.name, color: entry.color, minutes: entry.minutes };
      }
    }

    return {
      totalMinutes,
      totalSessions: sess.length,
      completedCount,
      daysStudied: sortedDays.length,
      currentStreak,
      fastest,
      earliest,
      best,
      longestStreak,
      productiveDay,
      mostInDay,
      longestSession,
      topSubject,
    };
  }, [assignments, sessions]);
}

// ─── Summary stat ────────────────────────────────────────────────────────────
function SummaryCard({
  title, value, sub, icon: Icon, iconClass,
}: {
  title: string; value: string; sub: string;
  icon: LucideIcon; iconClass: string;
}) {
  return (
    <Card className="relative overflow-hidden card-hover">
      <div className="absolute right-4 top-4">
        <div className={cn("p-2 rounded-lg", iconClass)}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <CardHeader className="pb-1 pt-5 pl-5">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</CardTitle>
      </CardHeader>
      <CardContent className="pl-5 pb-5">
        <div className="text-3xl font-bold tracking-tight count-up text-foreground">{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{sub}</p>
      </CardContent>
    </Card>
  );
}

// ─── Record card ─────────────────────────────────────────────────────────────
interface RecordCardProps {
  rank: number;
  label: string;
  icon: LucideIcon;
  iconClass: string;
  value: string;
  detail: React.ReactNode;
  hasRecord: boolean;
  emptyHint: string;
}

function RecordCard({ rank, label, icon: Icon, iconClass, value, detail, hasRecord, emptyHint }: RecordCardProps) {
  return (
    <Card className={cn("relative overflow-hidden card-hover", hasRecord && "border-primary/25")}>
      <span className="absolute top-4 right-4 font-mono text-[10px] text-muted-foreground/50 font-semibold tracking-widest">
        #{String(rank).padStart(2, "0")}
      </span>
      <CardHeader className="pb-1 pt-5 pl-5 pr-16">
        <div className="flex items-center gap-3">
          <div className={cn("p-2 rounded-lg flex-shrink-0", iconClass)}>
            <Icon className="h-4 w-4" />
          </div>
          <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="pl-5 pb-5 pr-4">
        {hasRecord ? (
          <>
            <div className="text-2xl font-bold tracking-tight count-up text-foreground">{value}</div>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{detail}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground/70 leading-relaxed pt-1">{emptyHint}</p>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────
export default function RecordsPage() {
  const { data: assignments, isLoading: loadingAssignments } = useListAssignments(undefined, {
    query: { queryKey: getListAssignmentsQueryKey() },
  });
  const { data: sessions, isLoading: loadingSessions } = useListStudySessions(undefined, {
    query: { queryKey: getListStudySessionsQueryKey() },
  });

  const r = useRecords(assignments, sessions);
  const isLoading = loadingAssignments || loadingSessions;

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">Personal Records</h2>
          <p className="text-muted-foreground mt-1">Your all-time bests.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}
        </div>
      </div>
    );
  }

  const cards: RecordCardProps[] = [
    {
      rank: 1,
      label: "Fastest Completion",
      icon: Zap,
      iconClass: "bg-amber-500/10 text-amber-500",
      value: r.fastest ? formatMinutes(r.fastest.minutes) : "—",
      detail: r.fastest
        ? `${r.fastest.assignment.title} · ${r.fastest.assignment.subject?.name ?? "Assignment"}`
        : "",
      hasRecord: !!r.fastest,
      emptyHint: "Mark an assignment complete — your quickest turnaround will show up here.",
    },
    {
      rank: 2,
      label: "Most Ahead of Deadline",
      icon: Hourglass,
      iconClass: "bg-blue-500/10 text-blue-500",
      value: r.earliest ? `${r.earliest.daysAhead}d early` : "—",
      detail: r.earliest
        ? `${r.earliest.assignment.title} · submitted ${format(parseISO(r.earliest.assignment.completedAt!), "MMM d")}`
        : "",
      hasRecord: !!r.earliest,
      emptyHint: "Finish an assignment well before its due date to set this record.",
    },
    {
      rank: 3,
      label: "Best Grade",
      icon: GraduationCap,
      iconClass: "bg-green-500/10 text-green-500",
      value: r.best ? formatGrade(r.best.score, r.best.assignment.grade!) : "—",
      detail: r.best
        ? `${r.best.assignment.title} · ${r.best.assignment.subject?.name ?? "Assignment"}`
        : "",
      hasRecord: !!r.best,
      emptyHint: "Add a grade to any assignment to start tracking your best.",
    },
    {
      rank: 4,
      label: "Longest Streak",
      icon: Flame,
      iconClass: "bg-orange-500/10 text-orange-500",
      value: r.longestStreak ? `${r.longestStreak.days} days` : "—",
      detail: r.longestStreak
        ? `${format(r.longestStreak.start, "MMM d")} – ${format(r.longestStreak.end, "MMM d")}${
            r.currentStreak > 0 ? ` · current: ${r.currentStreak}d` : ""
          }`
        : "",
      hasRecord: !!r.longestStreak,
      emptyHint: "Log study sessions on consecutive days to start a streak.",
    },
    {
      rank: 5,
      label: "Most Productive Day",
      icon: Trophy,
      iconClass: "bg-purple-500/10 text-purple-500",
      value: r.productiveDay ? formatMinutes(r.productiveDay.minutes) : "—",
      detail: r.productiveDay
        ? `${format(r.productiveDay.date, "EEEE, MMM d")} · most minutes studied in one day`
        : "",
      hasRecord: !!r.productiveDay,
      emptyHint: "Log study sessions and your biggest day will appear here.",
    },
    {
      rank: 6,
      label: "Most in One Day",
      icon: Crown,
      iconClass: "bg-amber-600/10 text-amber-600",
      value: r.mostInDay ? `${r.mostInDay.count} assignment${r.mostInDay.count !== 1 ? "s" : ""}` : "—",
      detail: r.mostInDay
        ? `Completed on ${format(r.mostInDay.date, "EEEE, MMM d")}`
        : "",
      hasRecord: !!r.mostInDay,
      emptyHint: "Knock out several assignments in a single day to claim this one.",
    },
    {
      rank: 7,
      label: "Longest Session",
      icon: Timer,
      iconClass: "bg-teal-500/10 text-teal-500",
      value: r.longestSession ? formatMinutes(r.longestSession.durationMinutes) : "—",
      detail: r.longestSession
        ? `${r.longestSession.subject?.name ?? "Study session"} · ${format(parseISO(r.longestSession.createdAt), "MMM d, yyyy")}`
        : "",
      hasRecord: !!r.longestSession,
      emptyHint: "Log a study session to track your longest single focus block.",
    },
    {
      rank: 8,
      label: "Most Studied Subject",
      icon: BookOpen,
      iconClass: "bg-indigo-500/10 text-indigo-500",
      value: r.topSubject ? formatMinutes(r.topSubject.minutes) : "—",
      detail: r.topSubject ? (
        <>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: r.topSubject.color }} />
            {r.topSubject.name}
          </span>{" "}
          · all-time study time
        </>
      ) : "",
      hasRecord: !!r.topSubject,
      emptyHint: "Study time by subject is tallied from your logged sessions.",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <p className="text-[10px] sm:text-xs font-mono text-muted-foreground uppercase tracking-widest mb-1">
            Hall of Fame
          </p>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">Personal Records</h2>
          <p className="text-muted-foreground mt-1">Your all-time bests — beat them to set new ones.</p>
        </div>
        <div className="flex items-center gap-2 bg-primary/8 border border-primary/20 rounded-xl px-4 py-2.5 shadow-sm">
          <Trophy className="h-4 w-4 text-primary" />
          <p className="text-sm font-medium text-foreground">
            {r.daysStudied > 0 ? `${r.daysStudied} day${r.daysStudied !== 1 ? "s" : ""} studied` : "No study logged yet"}
          </p>
        </div>
      </div>

      {/* Summary stats */}
      <Stagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StaggerItem>
          <SummaryCard
            title="Total Study Time"
            value={formatMinutes(r.totalMinutes)}
            sub="All time, across all subjects"
            icon={Clock}
            iconClass="text-primary bg-primary/15"
          />
        </StaggerItem>
        <StaggerItem>
          <SummaryCard
            title="Sessions Logged"
            value={String(r.totalSessions)}
            sub={r.totalSessions > 0 ? "Study sessions" : "Start with a Pomodoro"}
            icon={Timer}
            iconClass="text-muted-foreground bg-muted"
          />
        </StaggerItem>
        <StaggerItem>
          <SummaryCard
            title="Assignments Done"
            value={String(r.completedCount)}
            sub={r.completedCount > 0 ? "Marked complete" : "Mark one complete"}
            icon={CheckSquare}
            iconClass="text-green-400 bg-green-500/15"
          />
        </StaggerItem>
        <StaggerItem>
          <SummaryCard
            title="Current Streak"
            value={r.currentStreak > 0 ? `${r.currentStreak}d` : "—"}
            sub={r.currentStreak > 0 ? "Days in a row" : "Study today to start"}
            icon={CalendarDays}
            iconClass={r.currentStreak > 0 ? "text-orange-400 bg-orange-500/15" : "text-muted-foreground bg-muted"}
          />
        </StaggerItem>
      </Stagger>

      {/* Records */}
      <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <StaggerItem key={card.label}>
            <RecordCard {...card} />
          </StaggerItem>
        ))}
      </Stagger>
    </div>
  );
}
