import { useState } from "react";
import { Link, useParams, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetSubject,
  useListAssignments,
  useUpdateAssignment,
  useCreateAssignment,
  getGetSubjectQueryKey,
  getListAssignmentsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetUpcomingAssignmentsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowLeft, Plus, CheckSquare, Circle, Clock, GraduationCap, CheckCircle2, AlertTriangle, Library } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO, isPast } from "date-fns";
import { cn } from "@/lib/utils";
import { AssignmentForm, DueDateLabel, PRIORITY_CONFIG } from "./assignments";
import type { Assignment } from "@workspace/api-client-react";
import { TurnInDialog, canSubmitToCanvas } from "@/components/turn-in-dialog";

export default function SubjectPage() {
  const { id } = useParams();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const subjectId = Number(id);
  const [addOpen, setAddOpen] = useState(false);
  const [turnInAssignment, setTurnInAssignment] = useState<Assignment | null>(null);

  const { data: subject, isLoading: loadingSubject, error: subjectError } = useGetSubject(subjectId, {
    query: { queryKey: getGetSubjectQueryKey(subjectId) },
  });
  const { data: assignments, isLoading: loadingAssignments } = useListAssignments(
    { subjectId },
    { query: { queryKey: getListAssignmentsQueryKey({ subjectId }) } },
  );

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListAssignmentsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetUpcomingAssignmentsQueryKey() });
  };

  const { mutate: createAssignment, isPending: isCreating } = useCreateAssignment({
    mutation: { onSuccess: () => { invalidate(); setAddOpen(false); toast({ title: "Assignment added" }); } },
  });
  const { mutate: updateAssignment } = useUpdateAssignment({
    mutation: { onSuccess: () => { invalidate(); toast({ title: "Assignment updated" }); } },
  });

  if (subjectError) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center text-muted-foreground">
        <Library className="h-16 w-16 mb-4 opacity-15" />
        <h2 className="text-xl font-semibold">Subject not found</h2>
        <p className="mt-1 text-sm">It may have been deleted.</p>
        <Link href="/subjects" className="text-primary hover:underline mt-4 text-sm">← Back to Subjects</Link>
      </div>
    );
  }

  const list = assignments ?? [];
  const pendingCount = list.filter((a) => a.status !== "completed").length;
  const completedCount = list.filter((a) => a.status === "completed").length;
  const overdueCount = list.filter((a) => a.dueDate && isPast(parseISO(a.dueDate)) && a.status !== "completed").length;

  const toggleComplete = (a: Assignment) => {
    if (a.status === "completed") {
      updateAssignment({ id: a.id, data: { status: "pending" } });
    } else if (canSubmitToCanvas(a)) {
      setTurnInAssignment(a);
    } else {
      updateAssignment({ id: a.id, data: { status: "completed" } });
    }
  };

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link href="/subjects" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Subjects
      </Link>

      {loadingSubject ? (
        <Skeleton className="h-36 w-full rounded-2xl" />
      ) : subject ? (
        <>
          {/* Header */}
          <Card className="relative overflow-hidden border-border/60">
            <div className="absolute top-0 left-0 right-0 h-1.5" style={{ backgroundColor: subject.color }} />
            <div
              className="absolute top-0 left-0 right-0 h-28 opacity-10 pointer-events-none"
              style={{ background: `linear-gradient(to bottom, ${subject.color}, transparent)` }}
            />
            <CardContent className="relative p-6 flex flex-col sm:flex-row sm:items-center gap-5">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-white font-bold text-2xl flex-shrink-0 shadow-sm"
                style={{ backgroundColor: subject.color }}
              >
                {subject.name.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight truncate">{subject.name}</h2>
                <div className="flex items-center gap-3 mt-1.5 text-sm text-muted-foreground flex-wrap">
                  <span
                    className="text-xs px-2 py-0.5 rounded font-mono"
                    style={{ backgroundColor: subject.color + "22", color: subject.color }}
                  >
                    {subject.period || "No period"}
                  </span>
                  {subject.teacher && (
                    <span className="flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5" />
                      {subject.teacher}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <Dialog open={addOpen} onOpenChange={setAddOpen}>
                  <DialogTrigger asChild>
                    <Button className="gap-2"><Plus className="w-4 h-4" /> New Assignment</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>New Assignment</DialogTitle></DialogHeader>
                    <AssignmentForm
                      subjects={[{ id: subject.id, name: subject.name, color: subject.color }]}
                      initial={{ subjectId: subject.id, title: "", priority: "medium", status: "pending" }}
                      onSubmit={(data) => createAssignment({ data })}
                      isPending={isCreating}
                    />
                  </DialogContent>
                </Dialog>
              </div>
            </CardContent>
          </Card>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Total", value: list.length, icon: CheckSquare, class: "text-primary bg-primary/10" },
              { label: "Pending", value: pendingCount, icon: Circle, class: "text-yellow-400 bg-yellow-500/10" },
              { label: "Completed", value: completedCount, icon: CheckCircle2, class: "text-green-400 bg-green-500/10" },
              { label: "Overdue", value: overdueCount, icon: AlertTriangle, class: "text-destructive bg-destructive/10" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-border/60 bg-card p-4 flex items-center gap-3 card-hover">
                <div className={cn("p-2 rounded-lg", s.class)}>
                  <s.icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-lg font-bold leading-none text-foreground">{s.value}</p>
                  <p className="text-[11px] text-muted-foreground mt-1 uppercase tracking-wider">{s.label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Assignment feed */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">
                Assignments {list.length > 0 && <span className="text-muted-foreground/60">· {list.length}</span>}
              </h3>
            </div>

            {loadingAssignments ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[68px] w-full rounded-xl" />)}
              </div>
            ) : list.length > 0 ? (
              list.map((a) => {
                const completed = a.status === "completed";
                const isOverdue = a.dueDate && isPast(parseISO(a.dueDate)) && !completed;
                return (
                  <Card
                    key={a.id}
                    className={cn(
                      "group transition-all card-hover cursor-pointer border-border/60",
                      completed && "opacity-55",
                      isOverdue && "border-destructive/30"
                    )}
                  >
                    <CardContent
                      className="p-4 flex items-center gap-4"
                      onClick={() => navigate(`/assignments/${a.id}`)}
                    >
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleComplete(a); }}
                        className="flex-shrink-0 transition-transform hover:scale-110 active:scale-95"
                        title={completed ? "Mark as pending" : "Mark as complete"}
                      >
                        {completed
                          ? <CheckSquare className="w-5 h-5 text-green-400" />
                          : a.status === "in_progress"
                            ? <Clock className="w-5 h-5 text-yellow-400" />
                            : <Circle className="w-5 h-5 text-muted-foreground/40 hover:text-primary transition-colors" />
                        }
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={cn("font-medium truncate", completed && "line-through text-muted-foreground")}>
                            {a.title}
                          </span>
                          <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full border", PRIORITY_CONFIG[a.priority]?.class ?? "")}>
                            {a.priority}
                          </span>
                        </div>
                        {a.description && (
                          <p className="text-sm text-muted-foreground truncate mt-0.5">{a.description}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <DueDateLabel dueDate={a.dueDate} status={a.status} />
                        <span className="text-[11px] text-muted-foreground/60 group-hover:text-primary transition-colors font-medium">
                          {completed
                            ? format(a.completedAt ? parseISO(a.completedAt) : new Date(), "MMM d")
                            : "View →"}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-border/50 rounded-2xl text-muted-foreground">
                <Library className="h-14 w-14 mb-4 opacity-15" />
                <h3 className="text-lg font-medium">No assignments yet</h3>
                <p className="mt-1 text-sm">Add your first assignment for {subject.name}.</p>
                <Button className="mt-4" onClick={() => setAddOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" /> New Assignment
                </Button>
              </div>
            )}
          </div>
        </>
      ) : null}

      {turnInAssignment && (
        <TurnInDialog
          assignment={turnInAssignment}
          open
          onOpenChange={(o) => !o && setTurnInAssignment(null)}
          onComplete={() => {
            const a = turnInAssignment;
            setTurnInAssignment(null);
            if (a) {
              updateAssignment({ id: a.id, data: { status: "completed" } });
              toast({ title: "Turned in on Canvas ✓" });
            }
          }}
        />
      )}
    </div>
  );
}
