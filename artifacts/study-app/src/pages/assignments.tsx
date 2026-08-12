import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListAssignments,
  useListSubjects,
  useCreateAssignment,
  useUpdateAssignment,
  useDeleteAssignment,
  getListAssignmentsQueryKey,
  getListSubjectsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetUpcomingAssignmentsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, CheckSquare, Circle, Clock, AlertTriangle, Flame, ChevronRight } from "lucide-react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO, isPast, isToday, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";

type Priority = "low" | "medium" | "high";
type Status = "pending" | "in_progress" | "completed";

export const PRIORITY_CONFIG: Record<Priority, { label: string; class: string }> = {
  low: { label: "Low", class: "text-slate-400 border-slate-500/30 bg-slate-500/10" },
  medium: { label: "Medium", class: "text-yellow-400 border-yellow-500/30 bg-yellow-500/10" },
  high: { label: "High", class: "text-orange-400 border-orange-500/30 bg-orange-500/10" },
};

export function AssignmentForm({
  subjects, initial, onSubmit, isPending,
}: {
  subjects: Array<{ id: number; name: string; color: string }>;
  initial?: { subjectId: number; title: string; description?: string | null; dueDate?: string | null; priority: string; status: string };
  onSubmit: (data: { subjectId: number; title: string; description: string; dueDate: string; priority: Priority; status: Status }) => void;
  isPending: boolean;
}) {
  const [subjectId, setSubjectId] = useState(String(initial?.subjectId ?? (subjects[0]?.id ?? "")));
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [dueDate, setDueDate] = useState(
    initial?.dueDate ? format(parseISO(initial.dueDate), "yyyy-MM-dd") : ""
  );
  const [priority, setPriority] = useState<Priority>((initial?.priority as Priority) ?? "medium");
  const [status, setStatus] = useState<Status>((initial?.status as Status) ?? "pending");

  return (
    <div className="space-y-4 pt-1">
      <div className="space-y-2">
        <Label>Subject</Label>
        <Select value={subjectId} onValueChange={setSubjectId}>
          <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
          <SelectContent>
            {subjects.map((s) => (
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
      <div className="space-y-2">
        <Label>Title</Label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Assignment title" />
      </div>
      <div className="space-y-2">
        <Label>Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Details..." rows={2} className="resize-none" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Due Date</Label>
          <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Priority</Label>
          <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Status</Label>
        <Select value={status} onValueChange={(v) => setStatus(v as Status)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button
        className="w-full"
        disabled={!title || !subjectId || isPending}
        onClick={() => onSubmit({ subjectId: Number(subjectId), title, description, dueDate: dueDate ? new Date(dueDate).toISOString() : "", priority, status })}
      >
        {isPending ? "Saving..." : initial ? "Update Assignment" : "Add Assignment"}
      </Button>
    </div>
  );
}

export function DueDateLabel({ dueDate, status }: { dueDate?: string | null; status: string }) {
  if (!dueDate) return null;
  const date = parseISO(dueDate);
  const overdue = isPast(date) && status !== "completed";
  const today = isToday(date);
  const daysLeft = differenceInDays(date, new Date());

  return (
    <div className={cn(
      "text-xs font-mono px-2 py-1 rounded-md flex-shrink-0",
      overdue ? "bg-destructive/15 text-destructive" :
      today ? "bg-yellow-500/15 text-yellow-400" :
      daysLeft <= 2 ? "bg-orange-500/10 text-orange-400" :
      "bg-muted text-muted-foreground"
    )}>
      {overdue ? "Overdue" : today ? "Today" : format(date, "MMM d")}
    </div>
  );
}

export default function Assignments() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [editItem, setEditItem] = useState<null | {
    id: number; subjectId: number; title: string; description?: string | null;
    dueDate?: string | null; priority: string; status: string;
  }>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterSubject, setFilterSubject] = useState<string>("all");

  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: assignments, isLoading } = useListAssignments(
    {
      subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined,
      status: filterStatus !== "all" ? (filterStatus as Status) : undefined,
    },
    {
      query: {
        queryKey: getListAssignmentsQueryKey({
          subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined,
          status: filterStatus !== "all" ? filterStatus as Status : undefined,
        }),
      },
    }
  );

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListAssignmentsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetUpcomingAssignmentsQueryKey() });
  };

  const { mutate: createAssignment, isPending: isCreating } = useCreateAssignment({
    mutation: { onSuccess: () => { invalidate(); setAddOpen(false); toast({ title: "Assignment added" }); } },
  });
  const { mutate: updateAssignment, isPending: isUpdating } = useUpdateAssignment({
    mutation: { onSuccess: () => { invalidate(); setEditItem(null); toast({ title: "Assignment updated" }); } },
  });
  const { mutate: deleteAssignment } = useDeleteAssignment({
    mutation: { onSuccess: () => { invalidate(); toast({ title: "Assignment deleted" }); } },
  });

  const subjectList = subjects ?? [];
  const overdueCount = assignments?.filter(a =>
    a.dueDate && isPast(parseISO(a.dueDate)) && a.status !== "completed"
  ).length ?? 0;

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">Assignments</h2>
          <p className="text-muted-foreground mt-1">Track your work, never miss a deadline.</p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button disabled={subjectList.length === 0} className="gap-2">
              <Plus className="w-4 h-4" /> New Assignment
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New Assignment</DialogTitle></DialogHeader>
            <AssignmentForm subjects={subjectList} onSubmit={(data) => createAssignment({ data })} isPending={isCreating} />
          </DialogContent>
        </Dialog>
      </div>

      {/* Overdue alert */}
      {overdueCount > 0 && filterStatus === "all" && (
        <div className="flex items-center gap-3 bg-destructive/8 border border-destructive/20 rounded-xl px-4 py-3 text-sm">
          <Flame className="h-4 w-4 text-destructive flex-shrink-0" />
          <span className="text-destructive font-medium">
            {overdueCount} assignment{overdueCount !== 1 ? "s are" : " is"} overdue
          </span>
          <button
            className="ml-auto text-destructive/70 hover:text-destructive underline text-xs transition-colors"
            onClick={() => setFilterStatus("pending")}
          >
            Show pending
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterSubject} onValueChange={setFilterSubject}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subjects</SelectItem>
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
        {assignments && (
          <span className="text-sm text-muted-foreground self-center">
            {assignments.length} assignment{assignments.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      ) : assignments && assignments.length > 0 ? (
        <div className="space-y-2">
          {assignments.map((a) => {
            const isOverdue = a.dueDate && isPast(parseISO(a.dueDate)) && a.status !== "completed";
            const completed = a.status === "completed";
            return (
              <Card
                key={a.id}
                onClick={() => navigate(`/assignments/${a.id}`)}
                className={cn(
                  "group transition-all card-hover cursor-pointer",
                  completed && "opacity-55",
                  isOverdue && "border-destructive/30 bg-destructive/3"
                )}
              >
                <CardContent className="p-4 flex items-center gap-4">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      updateAssignment({
                        id: a.id,
                        data: { status: completed ? "pending" : "completed" },
                      });
                    }}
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
                      <span className={cn("font-medium", completed && "line-through text-muted-foreground")}>
                        {a.title}
                      </span>
                      <Badge variant="outline" className={cn("text-xs", PRIORITY_CONFIG[a.priority as Priority]?.class ?? "")}>
                        {a.priority}
                      </Badge>
                      {isOverdue && (
                        <span className="flex items-center gap-1 text-xs text-destructive">
                          <AlertTriangle className="w-3 h-3" /> Overdue
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 text-sm text-muted-foreground">
                      {a.subject && (
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: a.subject.color }} />
                          {a.subject.name}
                        </span>
                      )}
                      {a.description && <span className="truncate max-w-xs hidden md:block">{a.description}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <DueDateLabel dueDate={a.dueDate} status={a.status} />
                    <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary transition-colors" />
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={(e) => { e.stopPropagation(); setEditItem(a); }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Assignment?</AlertDialogTitle>
                            <AlertDialogDescription>"{a.title}" will be permanently deleted.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => deleteAssignment({ id: a.id })}>Delete</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed border-border/50 rounded-2xl text-muted-foreground">
          <CheckSquare className="h-16 w-16 mb-4 opacity-15" />
          <h3 className="text-lg font-medium">
            {filterStatus !== "all" || filterSubject !== "all" ? "No assignments match your filters" : "No assignments yet"}
          </h3>
          <p className="mt-1 text-sm">
            {filterStatus !== "all" || filterSubject !== "all"
              ? "Try adjusting the filters above."
              : "Add your first assignment to stay on top of deadlines."}
          </p>
        </div>
      )}

      <Dialog open={!!editItem} onOpenChange={(o) => !o && setEditItem(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Assignment</DialogTitle></DialogHeader>
          {editItem && (
            <AssignmentForm
              subjects={subjectList}
              initial={editItem}
              onSubmit={(data) => updateAssignment({ id: editItem.id, data })}
              isPending={isUpdating}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
