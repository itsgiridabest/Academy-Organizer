import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListStudySessions,
  useListSubjects,
  useCreateStudySession,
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
import { Plus, History, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";
import { Bar, BarChart, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from "recharts";
import {
  useGetStudyStats,
  getGetStudyStatsQueryKey as getStudyStatsKey,
} from "@workspace/api-client-react";

export default function StudySessions() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [duration, setDuration] = useState([30]);
  const [notes, setNotes] = useState("");

  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: sessions, isLoading } = useListStudySessions({ query: { queryKey: getListStudySessionsQueryKey() } });
  const { data: stats } = useGetStudyStats({ query: { queryKey: getStudyStatsKey() } });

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
        toast({ title: "Study session logged" });
      },
    },
  });

  const subjectList = subjects ?? [];
  const sessionList = sessions ?? [];

  const totalWeekMinutes = stats?.reduce((acc, s) => acc + s.totalMinutes, 0) ?? 0;
  const statsWithData = (stats ?? []).filter((s) => s.totalMinutes > 0);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Study Log</h2>
          <p className="text-muted-foreground">Track your study time and build consistency.</p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button disabled={subjectList.length === 0}><Plus className="w-4 h-4 mr-2" /> Log Session</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Log Study Session</DialogTitle></DialogHeader>
            <div className="space-y-5">
              <div className="space-y-2">
                <Label>Subject</Label>
                <Select value={subjectId} onValueChange={setSubjectId}>
                  <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                  <SelectContent>
                    {subjectList.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-3">
                <Label>Duration: {duration[0]} minutes</Label>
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
                  <span>3 hours</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notes (optional)</Label>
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
                {isCreating ? "Logging..." : "Log Session"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {stats && stats.length > 0 && (
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="col-span-2">
            <CardHeader>
              <CardTitle className="text-base">This Week by Subject</CardTitle>
            </CardHeader>
            <CardContent>
              {statsWithData.length > 0 ? (
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statsWithData}>
                      <XAxis dataKey="subjectName" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}m`} />
                      <RechartsTooltip
                        cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                        contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                        formatter={(value: number) => [`${value} min`, "Study Time"]}
                      />
                      <Bar dataKey="totalMinutes" radius={[4, 4, 0, 0]}>
                        {statsWithData.map((entry, index) => (
                          <cell key={`cell-${index}`} fill={entry.color || 'hsl(var(--primary))'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">
                  No study sessions this week yet.
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Weekly Total</CardTitle></CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">{Math.floor(totalWeekMinutes / 60)}h {totalWeekMinutes % 60}m</div>
              <p className="text-sm text-muted-foreground mt-1">studied this week</p>
              <div className="mt-4 space-y-2">
                {statsWithData.map((s) => (
                  <div key={s.subjectId} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                      <span className="text-muted-foreground truncate max-w-[100px]">{s.subjectName}</span>
                    </div>
                    <span className="font-mono text-xs">{s.totalMinutes}m</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div>
        <h3 className="text-lg font-semibold mb-4">Session History</h3>
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
          </div>
        ) : sessionList.length > 0 ? (
          <div className="space-y-3">
            {[...sessionList].reverse().map((session) => (
              <Card key={session.id}>
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {session.subject && <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: session.subject.color }} />}
                      <span className="font-medium">{session.subject?.name}</span>
                    </div>
                    {session.notes && <p className="text-sm text-muted-foreground mt-0.5 truncate">{session.notes}</p>}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-mono font-medium">{session.durationMinutes} min</p>
                    <p className="text-xs text-muted-foreground">{format(parseISO(session.createdAt), "MMM d, h:mm a")}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-xl text-muted-foreground">
            <History className="h-16 w-16 mb-4 opacity-20" />
            <h3 className="text-lg font-medium">No sessions logged yet</h3>
            <p className="mt-1 text-sm">Start tracking your study time to see progress over time.</p>
          </div>
        )}
      </div>
    </div>
  );
}
