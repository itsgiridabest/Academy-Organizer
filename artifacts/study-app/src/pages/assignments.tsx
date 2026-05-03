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
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, CheckSquare, Circle, Clock, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO, isPast, isToday } from "date-fns";

type Priority = "low" | "medium" | "high";
type Status = "pending" | "in_progress" | "completed";

const PRIORITY_COLORS: Record<Priority, string> = {
  low: "bg-green-500/20 text-green-400 border-green-500/30",
  medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  high: "bg-red-500/20 text-red-400 border-red-500/30",
};

const STATUS_ICONS: Record<Status, React.ReactNode> = {
  pending: <Circle className="w-4 h-4 text-muted-foreground" />,
  in_progress: <Clock className="w-4 h-4 text-yellow-400" />,
  completed: <CheckSquare className="w-4 h-4 text-green-400" />,
};

function AssignmentForm({
  subjects,
  initial,
  onSubmit,
  isPending,
}: {
  subjects: Array<{ id: number; name: string; color: string }>;
  initial?: {
    subjectId: number;
    title: string;
    description?: string | null;
    dueDate?: string | null;
    priority: string;
    status: string;
  };
  onSubmit: (data: {
    subjectId: number;
    title: string;
    description: string;
    dueDate: string;
    priority: Priority;
    status: Status;
  }) => void;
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
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Subject</Label>
        <Select value={subjectId} onValueChange={setSubjectId}>
          <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
          <SelectContent>
            {subjects.map((s) => (
              <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Title</Label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Assignment title" />
      </div>
      <div className="space-y-2">
        <Label>Description</Label>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional details..." rows={2} />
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
        onClick={() =>
          onSubmit({
            subjectId: Number(subjectId),
            title,
            description,
            dueDate: dueDate ? new Date(dueDate).toISOString() : "",
            priority,
            status,
          })
        }
      >
        {isPending ? "Saving..." : initial ? "Update Assignment" : "Add Assignment"}
      </Button>
    </div>
  );
}

export default function Assignments() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [editItem, setEditItem] = useState<null | {
    id: number;
    subjectId: number;
    title: string;
    description?: string | null;
    dueDate?: string | null;
    priority: string;
    status: string;
  }>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterSubject, setFilterSubject] = useState<string>("all");

  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: assignments, isLoading } = useListAssignments({
    params: {
      subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined,
      status: filterStatus !== "all" ? (filterStatus as Status) : undefined,
    },
    query: { queryKey: getListAssignmentsQueryKey({ subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined, status: filterStatus !== "all" ? filterStatus as Status : undefined }) },
  });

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

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Assignments</h2>
          <p className="text-muted-foreground">Track your work, never miss a deadline.</p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button disabled={subjectList.length === 0}><Plus className="w-4 h-4 mr-2" /> New Assignment</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New Assignment</DialogTitle></DialogHeader>
            <AssignmentForm
              subjects={subjectList}
              onSubmit={(data) => createAssignment({ data })}
              isPending={isCreating}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-3 flex-wrap">
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterSubject} onValueChange={setFilterSubject}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subjects</SelectItem>
            {subjectList.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      ) : assignments && assignments.length > 0 ? (
        <div className="space-y-3">
          {assignments.map((a) => {
            const isOverdue = a.dueDate && isPast(parseISO(a.dueDate)) && a.status !== "completed";
            const isDueToday = a.dueDate && isToday(parseISO(a.dueDate));
            return (
              <Card key={a.id} className={`group transition-all ${a.status === "completed" ? "opacity-60" : ""} ${isOverdue ? "border-destructive/40" : ""}`}>
                <CardContent className="p-4 flex items-start gap-4">
                  <button
                    onClick={() => updateAssignment({
                      id: a.id,
                      data: { status: a.status === "completed" ? "pending" : "completed" },
                    })}
                    className="mt-0.5 flex-shrink-0 hover:scale-110 transition-transform"
                  >
                    {STATUS_ICONS[a.status as Status]}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className={`font-medium ${a.status === "completed" ? "line-through text-muted-foreground" : ""}`}>
                        {a.title}
                      </p>
                      <Badge variant="outline" className={PRIORITY_COLORS[a.priority as Priority]}>
                        {a.priority}
                      </Badge>
                      {isOverdue && <Badge variant="outline" className="bg-destructive/20 text-destructive border-destructive/30 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Overdue</Badge>}
                      {isDueToday && !isOverdue && <Badge variant="outline" className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Due Today</Badge>}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                      {a.subject && (
                        <span className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: a.subject.color }} />
                          {a.subject.name}
                        </span>
                      )}
                      {a.dueDate && (
                        <span>Due {format(parseISO(a.dueDate), "MMM d, yyyy")}</span>
                      )}
                      {a.grade && <span>Grade: {a.grade}</span>}
                    </div>
                    {a.description && <p className="text-sm text-muted-foreground mt-1 truncate">{a.description}</p>}
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditItem(a)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Assignment?</AlertDialogTitle>
                          <AlertDialogDescription>This will permanently delete "{a.title}".</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteAssignment({ id: a.id })}>Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-xl text-muted-foreground">
          <CheckSquare className="h-16 w-16 mb-4 opacity-20" />
          <h3 className="text-lg font-medium">No assignments found</h3>
          <p className="mt-1 text-sm">Add an assignment or adjust your filters.</p>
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
