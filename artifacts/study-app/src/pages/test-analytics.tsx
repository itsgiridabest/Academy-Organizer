import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Link } from "wouter";
import { AlertCircle, ClipboardCheck, ExternalLink, GraduationCap, RefreshCw } from "lucide-react";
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

type DetailRecord = Record<string, unknown>;
interface TestDetails {
  assignment: DetailRecord | null;
  submission: DetailRecord | null;
  quiz: DetailRecord | null;
  quizSubmission: DetailRecord | null;
  unavailable: string[];
}

const QUERY_KEY = ["/api/canvas/test-analytics"] as const;

function formatDate(value: string | null) {
  if (!value) return "Not available";
  try {
    return format(parseISO(value), "MMM d, yyyy, h:mm a");
  } catch {
    return value;
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Canvas data could not be loaded.";
}

function DetailValue({ value }: { value: unknown }) {
  if (value == null) return <span className="text-muted-foreground">Not available</span>;
  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-muted-foreground">None</span>;
    return <ol className="space-y-2">{value.map((item, index) => <li key={index} className="border-l-2 border-border pl-3"><DetailValue value={item} /></li>)}</ol>;
  }
  if (typeof value === "object") return <DetailFields data={value as DetailRecord} />;
  if (typeof value === "boolean") return <>{value ? "Yes" : "No"}</>;
  return <span className="whitespace-pre-wrap break-words">{String(value)}</span>;
}

function DetailFields({ data }: { data: DetailRecord }) {
  const entries = Object.entries(data);
  if (!entries.length) return <span className="text-muted-foreground">No details available</span>;
  return (
    <dl className="space-y-3">
      {entries.map(([key, value]) => (
        <div key={key} className="min-w-0">
          <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{key.replace(/_/g, " ")}</dt>
          <dd className="mt-1 text-sm"><DetailValue value={value} /></dd>
        </div>
      ))}
    </dl>
  );
}

function DetailCard({ title, data }: { title: string; data: DetailRecord | null }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>{data ? <DetailFields data={data} /> : <p className="text-sm text-muted-foreground">Not available from Canvas.</p>}</CardContent>
    </Card>
  );
}

export default function TestAnalytics() {
  const [selectedTestId, setSelectedTestId] = useState("");
  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: ({ signal }) => customFetch<TestAnalyticsResponse>("/api/canvas/test-analytics", { signal }),
    staleTime: 5 * 60 * 1000,
  });
  const tests = data?.tests ?? [];
  const selectedTest = tests.find((test) => test.id === selectedTestId) ?? tests[0] ?? null;
  const detailPath = selectedTest ? `/api/canvas/test-analytics/${selectedTest.id.split("-").join("/")}` : null;
  const details = useQuery({
    queryKey: [detailPath],
    queryFn: ({ signal }) => customFetch<TestDetails>(detailPath!, { signal }),
    enabled: !!detailPath,
    staleTime: 5 * 60 * 1000,
  });

  function refresh() {
    refetch();
    if (detailPath) details.refetch();
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Canvas intelligence</p>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl">Test Analytics</h2>
          <p className="mt-1 text-muted-foreground">Inspect one graded assignment or quiz at a time.</p>
        </div>
        <Button variant="outline" onClick={refresh} disabled={isFetching || details.isFetching} className="gap-2"><RefreshCw className={cn("h-4 w-4", (isFetching || details.isFetching) && "animate-spin")} /> Refresh data</Button>
      </div>

      {isLoading ? <Skeleton className="h-48 rounded-xl" /> : error ? (
        <Card className="border-destructive/30"><CardContent className="flex flex-col items-center gap-3 py-16 text-center"><AlertCircle className="h-8 w-8 text-destructive" /><h3 className="font-semibold">Could not load Canvas test data</h3><p className="text-sm text-muted-foreground">{errorMessage(error)}</p><Button variant="outline" onClick={() => refetch()}>Try again</Button></CardContent></Card>
      ) : !data?.configured ? (
        <Card><CardContent className="flex flex-col items-center gap-4 py-20 text-center"><GraduationCap className="h-10 w-10 text-primary" /><h3 className="font-semibold">Connect Canvas to see your tests</h3><p className="text-sm text-muted-foreground">Save your Canvas URL and API token in Settings to retrieve graded results.</p><Link href="/settings"><Button className="gap-2">Open Canvas settings <ExternalLink className="h-4 w-4" /></Button></Link></CardContent></Card>
      ) : tests.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center gap-3 py-20 text-center"><ClipboardCheck className="h-12 w-12 text-muted-foreground/25" /><h3 className="font-semibold">No graded tests found yet</h3><p className="max-w-md text-sm text-muted-foreground">Check that your Canvas token can read quiz and submission data. Ungraded results are not included.</p></CardContent></Card>
      ) : (
        <>
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle>Inspect a test</CardTitle>
              <CardDescription>Choose one result to see its available Canvas assignment and submission details.</CardDescription>
              <div className="w-full pt-2 sm:max-w-md">
                <Select value={selectedTest?.id ?? ""} onValueChange={setSelectedTestId}>
                  <SelectTrigger aria-label="Choose a test"><SelectValue placeholder="Choose a test" /></SelectTrigger>
                  <SelectContent>{tests.map((test) => <SelectItem key={test.id} value={test.id}>{test.title} · {test.courseName} · {formatDate(test.submittedAt)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </CardHeader>
            {selectedTest && <CardContent><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs uppercase text-muted-foreground">Result</p><p className="mt-1 text-3xl font-bold">{selectedTest.percentage}%</p><p className="text-xs text-muted-foreground">{selectedTest.score} of {selectedTest.pointsPossible} points</p></div>
              <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs uppercase text-muted-foreground">Test</p><p className="mt-2 font-semibold">{selectedTest.title}</p><p className="text-xs text-muted-foreground">{selectedTest.courseName} · {selectedTest.source}</p></div>
              <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs uppercase text-muted-foreground">Submitted</p><p className="mt-2 font-semibold">{formatDate(selectedTest.submittedAt)}</p><p className="text-xs text-muted-foreground">Due {formatDate(selectedTest.dueAt)}</p></div>
              <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs uppercase text-muted-foreground">Attempts</p><p className="mt-2 font-semibold">{selectedTest.attempts}</p><p className="text-xs text-muted-foreground">{selectedTest.source === "quiz" ? "See submission details for timing" : selectedTest.late ? "Submitted late" : "Not marked late"}</p></div>
            </div></CardContent>}
          </Card>
          {details.isLoading ? <Skeleton className="h-48 rounded-xl" /> : details.error ? (
            <Card className="border-destructive/30"><CardContent className="py-6"><p className="font-semibold">Could not load this result's details</p><p className="mt-1 text-sm text-muted-foreground">{errorMessage(details.error)}</p><Button variant="outline" className="mt-4" onClick={() => details.refetch()}>Try again</Button></CardContent></Card>
          ) : details.data && <>
            {details.data.unavailable.length > 0 && <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">{details.data.unavailable.map((message) => <p key={message}>{message}</p>)}</div>}
            <p className="text-sm text-muted-foreground">These fields are returned by Canvas for this result. Feedback and submission history depend on your course permissions.</p>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              {selectedTest?.source === "quiz" && <><DetailCard title="Quiz details" data={details.data.quiz} /><DetailCard title="Quiz submission" data={details.data.quizSubmission} /></>}
              <DetailCard title="Assignment details" data={details.data.assignment} />
              <DetailCard title="Submission, feedback and history" data={details.data.submission} />
            </div>
          </>}
        </>
      )}
    </div>
  );
}
