import { useGetDashboardSummary, useGetStudyStats, useGetUpcomingAssignments, getGetDashboardSummaryQueryKey, getGetUpcomingAssignmentsQueryKey, getGetStudyStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, BookOpen, CheckSquare, Clock, FileText, Library } from "lucide-react";
import { Link } from "wouter";
import { Bar, BarChart, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from "recharts";
import { format, parseISO } from "date-fns";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() }
  });

  const { data: upcoming, isLoading: isLoadingUpcoming } = useGetUpcomingAssignments({
    query: { queryKey: getGetUpcomingAssignmentsQueryKey() }
  });

  const { data: stats, isLoading: isLoadingStats } = useGetStudyStats({
    query: { queryKey: getGetStudyStatsQueryKey() }
  });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
          <p className="text-muted-foreground">Your command center for Mass Academy.</p>
        </div>
      </div>

      {isLoadingSummary ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-xl" />
          ))}
        </div>
      ) : summary ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card className="bg-primary/5 border-primary/20">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Assignments</CardTitle>
              <CheckSquare className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.pendingAssignments}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Out of {summary.totalAssignments} total
              </p>
            </CardContent>
          </Card>
          
          <Card className={summary.overdueCount > 0 ? "bg-destructive/10 border-destructive/30" : ""}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Overdue</CardTitle>
              <AlertTriangle className={`h-4 w-4 ${summary.overdueCount > 0 ? "text-destructive" : "text-muted-foreground"}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${summary.overdueCount > 0 ? "text-destructive" : ""}`}>
                {summary.overdueCount}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Assignments needing attention
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Study Time</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Math.round(summary.weeklyStudyMinutes / 60 * 10) / 10}h</div>
              <p className="text-xs text-muted-foreground mt-1">
                Logged this week
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Knowledge Base</CardTitle>
              <BrainCircuitIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.totalNotes + summary.totalFlashcards}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {summary.totalNotes} notes, {summary.totalFlashcards} cards
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Study Time Distribution</CardTitle>
            <CardDescription>Time spent per subject this week</CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            {isLoadingStats ? (
              <div className="h-[300px] flex items-center justify-center">
                <Skeleton className="h-full w-full" />
              </div>
            ) : stats && stats.length > 0 ? (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats}>
                    <XAxis 
                      dataKey="subjectName" 
                      stroke="#888888" 
                      fontSize={12} 
                      tickLine={false} 
                      axisLine={false} 
                    />
                    <YAxis 
                      stroke="#888888" 
                      fontSize={12} 
                      tickLine={false} 
                      axisLine={false} 
                      tickFormatter={(value) => `${value}m`} 
                    />
                    <RechartsTooltip 
                      cursor={{fill: 'rgba(255, 255, 255, 0.05)'}}
                      contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    />
                    <Bar dataKey="totalMinutes" radius={[4, 4, 0, 0]}>
                      {stats.map((entry, index) => (
                        <cell key={`cell-${index}`} fill={entry.color || 'hsl(var(--primary))'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[300px] flex flex-col items-center justify-center text-center p-8 text-muted-foreground border-2 border-dashed rounded-lg">
                <Clock className="h-10 w-10 mb-4 opacity-20" />
                <p>No study sessions logged yet.</p>
                <Link href="/study-sessions" className="text-primary hover:underline mt-2">
                  Log a session
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Upcoming Assignments</CardTitle>
            <CardDescription>What's due soon</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingUpcoming ? (
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : upcoming && upcoming.length > 0 ? (
              <div className="space-y-4">
                {upcoming.map((assignment) => (
                  <div key={assignment.id} className="flex items-start justify-between border-b pb-4 last:border-0 last:pb-0">
                    <div>
                      <p className="font-medium">{assignment.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span 
                          className="w-2 h-2 rounded-full" 
                          style={{ backgroundColor: assignment.subject?.color || 'gray' }}
                        />
                        <span className="text-xs text-muted-foreground">{assignment.subject?.name}</span>
                      </div>
                    </div>
                    {assignment.dueDate && (
                      <div className="text-xs font-mono bg-secondary px-2 py-1 rounded">
                        {format(parseISO(assignment.dueDate), "MMM d")}
                      </div>
                    )}
                  </div>
                ))}
                <Link href="/assignments" className="w-full block text-center text-sm text-primary hover:underline pt-2">
                  View all assignments
                </Link>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-8 text-muted-foreground border-2 border-dashed rounded-lg">
                <CheckSquare className="h-10 w-10 mb-4 opacity-20" />
                <p>No upcoming assignments.</p>
                <Link href="/assignments" className="text-primary hover:underline mt-2">
                  Add an assignment
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function BrainCircuitIcon(props: React.ComponentProps<"svg">) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
      <path d="M9 13a4.5 4.5 0 0 0 3-4" />
      <path d="M6.003 5.125A3 3 0 0 0 6.401 6.5" />
      <path d="M3.477 10.896a4 4 0 0 1 .585-.396" />
      <path d="M6 18a4 4 0 0 1-1.967-.516" />
      <path d="M12 13h4" />
      <path d="M12 18h6a2 2 0 0 1 2 2v1" />
      <path d="M12 8h8" />
      <path d="M16 8V5a2 2 0 0 1 2-2" />
      <circle cx="16" cy="13" r=".5" />
      <circle cx="18" cy="3" r=".5" />
      <circle cx="20" cy="21" r=".5" />
      <circle cx="20" cy="8" r=".5" />
    </svg>
  )
}
