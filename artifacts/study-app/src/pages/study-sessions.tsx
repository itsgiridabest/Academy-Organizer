import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListStudySessions,
  useListSubjects,
  useCreateStudySession,
  useGetStudyStats,
  getListStudySessionsQueryKey,
  getListSubjectsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetStudyStatsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { Plus, History, Clock, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";
import {
  Bar, BarChart, Cell, ResponsiveContainer,
  Tooltip as RechartsTooltip, XAxis, YAxis,
} from "recharts";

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

export default function StudySessions() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [duration, setDuration] = useState([30]);
  const [notes, setNotes] = useState("");

  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: sessions, isLoading } = useListStudySessions(undefined, { query: { queryKey: getListStudySessionsQueryKey() } });
  const { data: stats } = useGetStudyStats({ query: { queryKey: getGetStudyStatsQueryKey() } });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListStudySessionsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetStudyStatsQueryKey() });
  };

  const { mutate: createSession, isPending: isCreating } = useCreateStudySession({
    mutation: {
      onSuccess: () => {
        invalidate();
        setAddOpen(false);
        setSubjectId(""); setDuration([30]); setNotes("");
        toast({ title: "Session logged", description: `${duration[0]} minutes recorded.` });
      },
    },
  });

  const subjectList = subjects ?? [];
  const sessionList = sessions ?? [];
  const statsData = (stats ?? []).filter((s) => s.totalMinutes > 0);
  const totalWeekMinutes = statsData.reduce((acc, s) => acc + s.totalMinutes, 0);
  const hours = Math.floor(totalWeekMinutes / 60);
  const mins = totalWeekMinutes % 60;

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">Study Log</h2>
          <p className="text-muted-foreground mt-1">Track your time, build consistency.</p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button disabled={subjectList.length === 0} className="gap-2">
              <Plus className="w-4 h-4" /> Log Session
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Log Study Session</DialogTitle></DialogHeader>
            <div className="space-y-5 pt-1">
              <div className="space-y-2">
                <Label>Subject</Label>
                <Select value={subjectId} onValueChange={setSubjectId}>
                  <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                  <SelectContent>
                    {subjectList.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                          {s.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Label>Duration</Label>
                  <span className="text-sm font-mono font-medium text-primary">
                    {duration[0] >= 60 ? `${Math.floor(duration[0] / 60)}h ${duration[0] % 60}m` : `${duration[0]} min`}
                  </span>
                </div>
                <Slider
                  value={duration}
                  onValueChange={setDuration}
                  min={5}
                  max={180}
                  step={5}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>5 min</span>
                  <span>1 hour</span>
                  <span>3 hours</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notes <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="What did you work on?"
                  rows={3}
                />
              </div>
              <Button
                className="w-full"
                disabled={!subjectId || isCreating}
                onClick={() => createSession({
                  data: { subjectId: Number(subjectId), durationMinutes: duration[0], notes },
                })}
              >
                {isCreating ? "Logging..." : "Save Session"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats area */}
      {statsData.length > 0 && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="col-span-2">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">This Week by Subject</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="pl-1 pr-4">
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statsData} barCategoryGap="30%">
                    <XAxis
                      dataKey="subjectName"
                      stroke="var(--muted-foreground)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      dy={8}
                    />
                    <YAxis
                      stroke="var(--muted-foreground)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${v}m`}
                      width={36}
                    />
                    <RechartsTooltip content={<CustomTooltip />} cursor={{ fill: "color-mix(in srgb, var(--muted) 70%, transparent)", radius: 6 }} />
                    <Bar dataKey="totalMinutes" radius={[6, 6, 0, 0]}>
                      {statsData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color || "var(--primary)"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Weekly Total</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold tracking-tight">
                {hours > 0 ? `${hours}h ${mins}m` : `${mins}m`}
              </div>
              <p className="text-sm text-muted-foreground mt-1 mb-5">studied this week</p>
              <div className="space-y-2.5">
                {statsData.map((s) => (
                  <div key={s.subjectId}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                        <span className="text-muted-foreground truncate max-w-[100px]">{s.subjectName}</span>
                      </div>
                      <span className="font-mono">{s.totalMinutes}m</span>
                    </div>
                    <div className="h-1 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.round((s.totalMinutes / totalWeekMinutes) * 100)}%`,
                          backgroundColor: s.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* History */}
      <div>
        <h3 className="text-lg font-semibold mb-4">Session History</h3>
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
          </div>
        ) : sessionList.length > 0 ? (
          <div className="space-y-2">
            {[...sessionList].reverse().map((session) => (
              <Card key={session.id} className="card-hover">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{
                      backgroundColor: session.subject?.color
                        ? session.subject.color + "22"
                        : "color-mix(in srgb, var(--primary) 12%, transparent)",
                    }}>
                    <Clock className="w-5 h-5" style={{ color: session.subject?.color || "var(--primary)" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: session.subject?.color || "#6366f1" }}
                      />
                      <span className="font-medium">{session.subject?.name}</span>
                    </div>
                    {session.notes && (
                      <p className="text-sm text-muted-foreground mt-0.5 truncate">{session.notes}</p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-mono font-semibold text-primary">{session.durationMinutes}m</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{format(parseISO(session.createdAt), "MMM d · h:mm a")}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed border-border/50 rounded-2xl text-muted-foreground">
            <History className="h-16 w-16 mb-4 opacity-15" />
            <h3 className="text-lg font-medium">No sessions yet</h3>
            <p className="mt-1 text-sm max-w-xs">Start logging your study time to build a habit and see your progress.</p>
          </div>
        )}
      </div>
    </div>
  );
}
