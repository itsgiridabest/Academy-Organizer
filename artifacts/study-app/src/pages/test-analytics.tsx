import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Link } from "wouter";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { LucideIcon } from "lucide-react";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  ExternalLink,
  GraduationCap,
  Hash,
  RefreshCw,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface TestResult {
  id: string;
  title: string;
  courseId: number;
  courseName: string;
  courseColor: string;
  source: "quiz" | "assignment";
  score: number;
  pointsPossible: number;
  percentage: number;
  submittedAt: string | null;
  dueAt: string | null;
  late: boolean;
  attempts: number;
}

interface TestAnalyticsResponse {
  configured: boolean;
  syncedAt: string | null;
  courses: Array<{ id: number; name: string; color: string; testCount: number }>;
  tests: TestResult[];
}

const QUERY_KEY = ["/api/canvas/test-analytics"] as const;
const DISTRIBUTION_COLORS = ["#B42318", "#D97706", "#CA8A04", "#1C6BBB", "#557A46"];

function formatPercentage(value: number) {
  return `${Math.round(value)}%`;
}

function formatDate(value: string | null) {
  if (!value) return "Not submitted";
  try {
    return format(parseISO(value), "MMM d, yyyy");
  } catch {
    return "Unknown date";
  }
}

function getScoreTone(score: number) {
  if (score >= 90) return "text-green-500";
  if (score >= 80) return "text-primary";
  if (score >= 70) return "text-amber-500";
  return "text-destructive";
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Canvas analytics could not be loaded.";
}

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
  tone = "default",
}: {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  tone?: "default" | "success" | "primary" | "warning";
}) {
  const iconStyles = {
    default: "bg-muted text-muted-foreground",
    success: "bg-green-500/10 text-green-500",
    primary: "bg-primary/10 text-primary",
    warning: "bg-amber-500/10 text-amber-500",
  };

  return (
    <Card className="card-hover">
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {title}
        </CardTitle>
        <div className={cn("rounded-lg p-2", iconStyles[tone])}>
          <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold tracking-tight tabular-nums">{value}</div>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-sm shadow-xl">
      <p className="font-medium text-foreground">{label}</p>
      {payload.map((item: any) => (
        <p key={item.dataKey} className="text-muted-foreground">
          {item.name || item.dataKey}: {item.value}{item.dataKey === "percentage" || item.dataKey === "average" ? "%" : ""}
        </p>
      ))}
    </div>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-[260px] items-center justify-center rounded-xl border-2 border-dashed border-border/50 p-6 text-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}

export default function TestAnalytics() {
  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: ({ signal }) => customFetch<TestAnalyticsResponse>("/api/canvas/test-analytics", { signal }),
    staleTime: 5 * 60 * 1000,
  });
  const [selectedTestId, setSelectedTestId] = useState("");
  const tests = data?.tests ?? [];
  const gradedTests = useMemo(
    () => tests.filter((test) => Number.isFinite(test.percentage)),
    [tests],
  );
  const selectedTest = useMemo(
    () => gradedTests.find((test) => test.id === selectedTestId) ?? gradedTests[0] ?? null,
    [gradedTests, selectedTestId],
  );
  const metrics = useMemo(() => {
    if (!gradedTests.length) {
      return { average: 0, median: 0, best: 0, passRate: 0, lateRate: 0, attempts: 0 };
    }
    const scores = gradedTests.map((test) => test.percentage).sort((a, b) => a - b);
    const median = scores.length % 2 === 0
      ? (scores[scores.length / 2 - 1] + scores[scores.length / 2]) / 2
      : scores[Math.floor(scores.length / 2)];
    return {
      average: scores.reduce((sum, score) => sum + score, 0) / scores.length,
      median,
      best: Math.max(...scores),
      passRate: (scores.filter((score) => score >= 70).length / scores.length) * 100,
      lateRate: (gradedTests.filter((test) => test.late).length / gradedTests.length) * 100,
      attempts: gradedTests.reduce((sum, test) => sum + test.attempts, 0),
    };
  }, [gradedTests]);

  const trendData = useMemo(
    () => [...gradedTests]
      .filter((test) => test.submittedAt)
      .sort((a, b) => new Date(a.submittedAt!).getTime() - new Date(b.submittedAt!).getTime())
      .map((test) => ({
        label: formatDate(test.submittedAt).replace(/, \d{4}/, ""),
        percentage: test.percentage,
        title: test.title,
        courseName: test.courseName,
      })),
    [gradedTests],
  );

  const distributionData = useMemo(() => {
    const buckets = [
      { label: "Below 60", min: 0, max: 59 },
      { label: "60–69", min: 60, max: 69 },
      { label: "70–79", min: 70, max: 79 },
      { label: "80–89", min: 80, max: 89 },
      { label: "90–100", min: 90, max: 100 },
    ];
    return buckets.map((bucket) => ({
      range: bucket.label,
      count: gradedTests.filter((test) => test.percentage >= bucket.min && test.percentage <= bucket.max).length,
    }));
  }, [gradedTests]);

  const courseData = useMemo(() => {
    const grouped = new Map<number, { courseName: string; color: string; total: number; count: number }>();
    for (const test of gradedTests) {
      const entry = grouped.get(test.courseId) ?? {
        courseName: test.courseName,
        color: test.courseColor,
        total: 0,
        count: 0,
      };
      entry.total += test.percentage;
      entry.count++;
      grouped.set(test.courseId, entry);
    }
    return Array.from(grouped.values())
      .map((entry) => ({
        ...entry,
        average: Math.round(entry.total / entry.count),
      }))
      .sort((a, b) => b.average - a.average);
  }, [gradedTests]);

  const sourceData = useMemo(() => {
    const quizCount = gradedTests.filter((test) => test.source === "quiz").length;
    const assignmentCount = gradedTests.length - quizCount;
    return [
      { name: "Canvas quizzes", value: quizCount, color: "var(--chart-2)" },
      { name: "Graded assignments", value: assignmentCount, color: "var(--chart-1)" },
    ].filter((entry) => entry.value > 0);
  }, [gradedTests]);

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div>
          <Skeleton className="h-10 w-64" />
          <Skeleton className="mt-3 h-5 w-96 max-w-full" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-32 rounded-xl" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-80 rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-8">
        <PageHeading isFetching={isFetching} onRefresh={() => refetch()} />
        <Card className="border-destructive/30">
          <CardContent className="flex flex-col items-center justify-center gap-4 py-16 text-center">
            <div className="rounded-2xl bg-destructive/10 p-4 text-destructive"><AlertCircle className="h-8 w-8" /></div>
            <div>
              <h3 className="font-semibold">Could not load Canvas test data</h3>
              <p className="mt-1 max-w-lg text-sm text-muted-foreground">{getErrorMessage(error)}</p>
            </div>
            <Button variant="outline" onClick={() => refetch()} className="gap-2"><RefreshCw className="h-4 w-4" /> Try again</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!data?.configured) {
    return (
      <div className="space-y-8">
        <PageHeading isFetching={isFetching} onRefresh={() => refetch()} />
        <Card className="border-primary/20">
          <CardContent className="flex flex-col items-center justify-center gap-4 py-20 text-center">
            <div className="rounded-2xl bg-primary/10 p-4 text-primary"><GraduationCap className="h-10 w-10" /></div>
            <div>
              <h3 className="text-lg font-semibold">Connect Canvas to see your tests</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Save your Canvas URL and API token in Settings. The token stays on the server while this dashboard retrieves graded quizzes and assignments for your active courses.
              </p>
            </div>
            <Link href="/settings"><Button className="gap-2">Open Canvas settings <ExternalLink className="h-4 w-4" /></Button></Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeading isFetching={isFetching} onRefresh={() => refetch()} syncedAt={data.syncedAt} />

      <div className="rounded-xl border border-primary/15 bg-primary/5 px-4 py-3 text-sm text-muted-foreground">
        Showing {gradedTests.length} graded result{gradedTests.length === 1 ? "" : "s"} from {data.courses.length} active Canvas course{data.courses.length === 1 ? "" : "s"}. Canvas quizzes and graded assignments are included when your token has permission to read them.
      </div>

      <Card className="border-primary/20">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>Inspect a test</CardTitle>
              <CardDescription>Choose an individual result to see all of its available Canvas details.</CardDescription>
            </div>
            <div className="w-full sm:w-80">
              <Select value={selectedTest?.id ?? ""} onValueChange={setSelectedTestId}>
                <SelectTrigger aria-label="Choose a test">
                  <SelectValue placeholder="Choose a test" />
                </SelectTrigger>
                <SelectContent>
                  {gradedTests.map((test) => (
                    <SelectItem key={test.id} value={test.id}>
                      <span className="flex max-w-[280px] items-center gap-2">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: test.courseColor }} />
                        <span className="truncate">{test.title} · {test.courseName}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        {selectedTest && (
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl bg-muted/50 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Result</p>
                <p className={cn("mt-1 text-3xl font-bold tabular-nums", getScoreTone(selectedTest.percentage))}>{formatPercentage(selectedTest.percentage)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{selectedTest.score} of {selectedTest.pointsPossible} points</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Test</p>
                <p className="mt-2 truncate font-semibold" title={selectedTest.title}>{selectedTest.title}</p>
                <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: selectedTest.courseColor }} />{selectedTest.courseName}</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Submission</p>
                <p className="mt-2 font-semibold capitalize">{selectedTest.source}</p>
                <p className="mt-1 text-xs text-muted-foreground">{formatDate(selectedTest.submittedAt)}</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Attempts & timing</p>
                <p className="mt-2 font-semibold">{selectedTest.attempts} attempt{selectedTest.attempts === 1 ? "" : "s"}</p>
                <p className={cn("mt-1 text-xs", selectedTest.late ? "text-amber-500" : "text-muted-foreground")}>
                  {selectedTest.late ? "Submitted late" : selectedTest.dueAt ? `Due ${formatDate(selectedTest.dueAt)}` : "No due date available"}
                </p>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Average score" value={formatPercentage(metrics.average)} description="Across every graded result" icon={Target} tone="primary" />
        <MetricCard title="Median score" value={formatPercentage(metrics.median)} description="The middle result" icon={BarChart3} />
        <MetricCard title="Best score" value={formatPercentage(metrics.best)} description="Your highest graded result" icon={Trophy} tone="success" />
        <MetricCard title="Pass rate" value={formatPercentage(metrics.passRate)} description="Results at or above 70%" icon={CheckCircle2} tone="success" />
      </div>

      {gradedTests.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-20 text-center">
            <ClipboardCheck className="h-12 w-12 text-muted-foreground/25" />
            <h3 className="font-semibold">No graded tests found yet</h3>
            <p className="max-w-md text-sm text-muted-foreground">Sync your courses in Subjects, or check that your Canvas token can read quiz and submission data. Ungraded and upcoming tests are not included in score charts.</p>
            <Link href="/subjects"><Button variant="outline" className="mt-2">Sync Canvas courses</Button></Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-7">
            <Card className="lg:col-span-4">
              <CardHeader>
                <div className="flex items-center justify-between gap-4">
                  <div><CardTitle>Score trend</CardTitle><CardDescription>Every graded result in submission order</CardDescription></div>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent className="pl-1 pr-4">
                {trendData.length > 0 ? (
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trendData} margin={{ top: 8, right: 12, left: -8, bottom: 4 }}>
                        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} tick={{ fill: "var(--muted-foreground)" }} interval="preserveStartEnd" />
                        <YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} tickLine={false} axisLine={false} fontSize={10} width={42} tick={{ fill: "var(--muted-foreground)" }} />
                        <RechartsTooltip content={<ChartTooltip />} />
                        <Line type="monotone" dataKey="percentage" name="Score" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }} activeDot={{ r: 5 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : <EmptyChart message="Submitted dates are not available for the current results." />}
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader>
                <div className="flex items-center justify-between gap-4">
                  <div><CardTitle>Score distribution</CardTitle><CardDescription>How your results are spread</CardDescription></div>
                  <Hash className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent className="pl-1 pr-4">
                <div className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={distributionData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                      <XAxis dataKey="range" tickLine={false} axisLine={false} fontSize={10} tick={{ fill: "var(--muted-foreground)" }} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={10} width={28} tick={{ fill: "var(--muted-foreground)" }} />
                      <RechartsTooltip content={<ChartTooltip />} />
                      <Bar dataKey="count" name="Results" radius={[6, 6, 0, 0]}>
                        {distributionData.map((_, index) => <Cell key={index} fill={DISTRIBUTION_COLORS[index]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-7">
            <Card className="lg:col-span-4">
              <CardHeader>
                <div className="flex items-center justify-between gap-4">
                  <div><CardTitle>Performance by course</CardTitle><CardDescription>Average score and number of graded results</CardDescription></div>
                  <GraduationCap className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent className="pl-1 pr-4">
                {courseData.length > 0 ? (
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={courseData} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 4 }} barCategoryGap="22%">
                        <XAxis type="number" domain={[0, 100]} tickFormatter={(value) => `${value}%`} tickLine={false} axisLine={false} fontSize={10} tick={{ fill: "var(--muted-foreground)" }} />
                        <YAxis type="category" dataKey="courseName" width={90} tickLine={false} axisLine={false} fontSize={10} tick={{ fill: "var(--muted-foreground)" }} />
                        <RechartsTooltip content={<ChartTooltip />} />
                        <Bar dataKey="average" name="Average" radius={[0, 6, 6, 0]}>
                          {courseData.map((entry) => <Cell key={entry.courseName} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : <EmptyChart message="No course-level results are available." />}
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader>
                <div className="flex items-center justify-between gap-4">
                  <div><CardTitle>Test sources</CardTitle><CardDescription>Where the results came from</CardDescription></div>
                  <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="relative h-[190px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={sourceData} dataKey="value" nameKey="name" innerRadius={56} outerRadius={78} paddingAngle={4} cornerRadius={4} strokeWidth={0}>
                        {sourceData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                      </Pie>
                      <RechartsTooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold tabular-nums">{gradedTests.length}</span>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">results</span>
                  </div>
                </div>
                <div className="space-y-2">
                  {sourceData.map((entry) => <div key={entry.name} className="flex items-center gap-2 text-xs"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} /><span className="text-muted-foreground">{entry.name}</span><span className="ml-auto font-mono font-medium">{entry.value}</span></div>)}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <MetricCard title="Late submission rate" value={formatPercentage(metrics.lateRate)} description={`${gradedTests.filter((test) => test.late).length} late result${gradedTests.filter((test) => test.late).length === 1 ? "" : "s"}`} icon={Clock3} tone={metrics.lateRate > 0 ? "warning" : "success"} />
            <MetricCard title="Total attempts" value={String(metrics.attempts)} description={`${gradedTests.length} graded test${gradedTests.length === 1 ? "" : "s"}`} icon={RefreshCw} />
            <MetricCard title="Courses tested" value={String(courseData.length)} description="Courses with graded results" icon={GraduationCap} tone="primary" />
          </div>

          <Card>
            <CardHeader><CardTitle>Recent results</CardTitle><CardDescription>Latest graded quizzes and assignments from Canvas</CardDescription></CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead><tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground"><th className="pb-3 font-medium">Test</th><th className="pb-3 font-medium">Course</th><th className="pb-3 font-medium">Source</th><th className="pb-3 text-right font-medium">Score</th><th className="pb-3 text-right font-medium">Submitted</th></tr></thead>
                  <tbody>{gradedTests.slice(0, 12).map((test) => <tr key={test.id} className="border-b border-border/50 last:border-0"><td className="max-w-[240px] py-3 pr-4"><div className="truncate font-medium">{test.title}</div>{test.late && <span className="text-[10px] uppercase tracking-wider text-amber-500">Late</span>}</td><td className="py-3 pr-4"><span className="flex items-center gap-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: test.courseColor }} />{test.courseName}</span></td><td className="py-3 capitalize text-muted-foreground">{test.source}</td><td className={cn("py-3 text-right font-mono font-semibold", getScoreTone(test.percentage))}>{formatPercentage(test.percentage)}<span className="ml-1 text-xs font-normal text-muted-foreground">({test.score}/{test.pointsPossible})</span></td><td className="py-3 text-right text-muted-foreground">{formatDate(test.submittedAt)}</td></tr>)}</tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function PageHeading({ isFetching, onRefresh, syncedAt }: { isFetching: boolean; onRefresh: () => void; syncedAt?: string | null }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-1 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Canvas intelligence</p>
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl">Test Analytics</h2>
        <p className="mt-1 text-muted-foreground">Understand every score, trend, and test result in one place.</p>
      </div>
      <div className="flex items-center gap-3">
        {syncedAt && <span className="hidden text-xs text-muted-foreground sm:inline">Fetched {formatDate(syncedAt)}</span>}
        <Button variant="outline" onClick={onRefresh} disabled={isFetching} className="gap-2"><RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} /> Refresh data</Button>
      </div>
    </div>
  );
}
