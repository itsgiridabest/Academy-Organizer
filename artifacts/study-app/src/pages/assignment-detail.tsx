import { useState } from "react";
import { Link, useParams, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetAssignment,
  useListSubjects,
  useUpdateAssignment,
  useDeleteAssignment,
  getGetAssignmentQueryKey,
  getListAssignmentsQueryKey,
  getListSubjectsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetUpcomingAssignmentsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  ArrowLeft, CheckSquare, Circle, Clock, CalendarDays, CalendarCheck,
  Pencil, Trash2, GraduationCap, FileText, ClipboardList, Award,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO, isPast, isToday, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { AssignmentForm, PRIORITY_CONFIG } from "./assignments";
import { TurnInDialog, canSubmitToCanvas } from "@/components/turn-in-dialog";

export default function AssignmentDetailPage() {
  const { id } = useParams();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const assignmentId = Number(id);
  const [editOpen, setEditOpen] = useState(false);
  const [turnInOpen, setTurnInOpen] = useState(false);

  const { data: assignment, isLoading, error } = useGetAssignment(assignmentId, {
    query: { queryKey: getGetAssignmentQueryKey(assignmentId) },
  });
  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetAssignmentQueryKey(assignmentId) });
    queryClient.invalidateQueries({ queryKey: getListAssignmentsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetUpcomingAssignmentsQueryKey() });
  };

  const { mutate: updateAssignment, isPending: isUpdating } = useUpdateAssignment({
    mutation: { onSuccess: () => { invalidate(); setEditOpen(false); toast({ title: "Assignment updated" }); } },
  });
  const { mutate: deleteAssignment, isPending: isDeleting } = useDeleteAssignment({
    mutation: {
      onSuccess: () => {
        invalidate();
        toast({ title: "Assignment deleted" });
        navigate("/assignments");
      },
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !assignment) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center text-muted-foreground">
        <ClipboardList className="h-16 w-16 mb-4 opacity-15" />
        <h2 className="text-xl font-semibold">Assignment not found</h2>
        <p className="mt-1 text-sm">It may have been deleted.</p>
        <Link href="/assignments" className="text-primary hover:underline mt-4 text-sm">← Back to Assignments</Link>
      </div>
    );
  }

  const completed = assignment.status === "completed";
  const inProgress = assignment.status === "in_progress";
  const isOverdue = assignment.dueDate && isPast(parseISO(assignment.dueDate)) && !completed;
  const dueDate = assignment.dueDate ? parseISO(assignment.dueDate) : null;
  const daysLeft = dueDate ? differenceInDays(dueDate, new Date()) : null;

  const statusChip = completed ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-green-500/10 text-green-400 border border-green-500/25">
      <CheckSquare className="w-3.5 h-3.5" /> Completed
    </span>
  ) : inProgress ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/25">
      <Clock className="w-3.5 h-3.5" /> In Progress
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-muted text-muted-foreground border border-border">
      <Circle className="w-3.5 h-3.5" /> Pending
    </span>
  );

  const markComplete = () =>
    updateAssignment({ id: assignment.id, data: { status: "completed" } });

  const handleToggleComplete = () => {
    if (completed) {
      updateAssignment({ id: assignment.id, data: { status: "pending" } });
    } else if (canSubmitToCanvas(assignment)) {
      setTurnInOpen(true);
    } else {
      markComplete();
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <Link href="/assignments" className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors">
          <ArrowLeft className="w-4 h-4" /> Assignments
        </Link>
        <span className="text-muted-foreground/40">/</span>
        {assignment.subject ? (
          <Link
            href={`/subjects/${assignment.subject.id}`}
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors"
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: assignment.subject.color }} />
            {assignment.subject.name}
          </Link>
        ) : (
          <span className="text-muted-foreground">Subject</span>
        )}
      </div>

      {/* Header */}
      <Card className="relative overflow-hidden border-border/60">
        <div
          className="absolute top-0 left-0 right-0 h-1.5"
          style={{ backgroundColor: assignment.subject?.color ?? "#6366f1" }}
        />
        <CardContent className="pt-8 pb-6 px-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                {statusChip}
                <span className={cn(
                  "text-[10px] px-2 py-0.5 rounded-full border",
                  PRIORITY_CONFIG[assignment.priority]?.class ?? ""
                )}>
                  {assignment.priority} priority
                </span>
                {isOverdue && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-destructive/10 text-destructive border border-destructive/25">
                    Overdue
                  </span>
                )}
              </div>
              <h2 className={cn(
                "text-2xl sm:text-3xl font-bold tracking-tight",
                completed && "line-through text-muted-foreground"
              )}>
                {assignment.title}
              </h2>
              <p className="text-sm text-muted-foreground mt-2 flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5" />
                {dueDate
                  ? `Due ${format(dueDate, "EEEE, MMMM d, yyyy")}${daysLeft !== null && !completed ? ` · ${isOverdue ? "overdue" : isToday(dueDate) ? "due today" : `${daysLeft} day${daysLeft !== 1 ? "s" : ""} left`}` : ""}`
                  : "No due date"}
              </p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Button
                variant={completed ? "outline" : "default"}
                className="gap-2"
                onClick={handleToggleComplete}
              >
                {completed ? (
                  <><Circle className="w-4 h-4" /> Mark Pending</>
                ) : (
                  <><CheckSquare className="w-4 h-4" /> Mark Complete</>
                )}
              </Button>
              <Button variant="outline" size="icon" onClick={() => setEditOpen(true)} aria-label="Edit assignment">
                <Pencil className="w-4 h-4" />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="icon" className="text-muted-foreground hover:text-destructive" aria-label="Delete assignment">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete Assignment?</AlertDialogTitle>
                    <AlertDialogDescription>"{assignment.title}" will be permanently deleted.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      disabled={isDeleting}
                      onClick={() => deleteAssignment({ id: assignment.id })}
                    >
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Description */}
      <Card className="border-border/60">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <CardTitle className="text-sm font-medium">Description</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {assignment.description ? (
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/85">{assignment.description}</p>
          ) : (
            <p className="text-sm text-muted-foreground/60 italic">No description provided.</p>
          )}
        </CardContent>
      </Card>

      {/* Details */}
      <Card className="border-border/60">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
            <CardTitle className="text-sm font-medium">Details</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-primary/10 text-primary flex-shrink-0">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Subject</p>
                {assignment.subject ? (
                  <Link
                    href={`/subjects/${assignment.subject.id}`}
                    className="text-sm font-medium hover:text-primary transition-colors inline-flex items-center gap-1.5 mt-0.5"
                  >
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: assignment.subject.color }} />
                    {assignment.subject.name}
                  </Link>
                ) : (
                  <p className="text-sm text-muted-foreground mt-0.5">—</p>
                )}
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-yellow-500/10 text-yellow-400 flex-shrink-0">
                <CalendarDays className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Due Date</p>
                <p className="text-sm font-medium mt-0.5">
                  {dueDate ? format(dueDate, "MMM d, yyyy") : "No due date"}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500 flex-shrink-0">
                <CalendarCheck className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Created</p>
                <p className="text-sm font-medium mt-0.5">{format(parseISO(assignment.createdAt), "MMM d, yyyy")}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-green-500/10 text-green-400 flex-shrink-0">
                <CheckSquare className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Completed</p>
                <p className="text-sm font-medium mt-0.5">
                  {assignment.completedAt ? format(parseISO(assignment.completedAt), "MMM d, yyyy") : "Not yet"}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500 flex-shrink-0">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Grade</p>
                <p className="text-sm font-medium mt-0.5">
                  {assignment.grade ? (
                    <Badge variant="outline" className="font-mono">{assignment.grade}</Badge>
                  ) : (
                    "Not graded"
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-muted text-muted-foreground flex-shrink-0">
                <ClipboardList className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Priority</p>
                <p className="text-sm font-medium capitalize mt-0.5">{assignment.priority}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Assignment</DialogTitle></DialogHeader>
          <AssignmentForm
            subjects={subjects ?? []}
            initial={assignment}
            onSubmit={(data) => updateAssignment({ id: assignment.id, data })}
            isPending={isUpdating}
          />
        </DialogContent>
      </Dialog>

      <TurnInDialog
        assignment={assignment}
        open={turnInOpen}
        onOpenChange={setTurnInOpen}
        onComplete={() => {
          setTurnInOpen(false);
          markComplete();
          toast({ title: "Turned in on Canvas ✓" });
        }}
      />
    </div>
  );
}
