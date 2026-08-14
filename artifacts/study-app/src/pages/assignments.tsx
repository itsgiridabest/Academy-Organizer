import { useState, useMemo } from "react";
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
  type Assignment,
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
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import {
  Plus, Pencil, Trash2, CheckSquare, Circle, Clock, AlertTriangle,
  ChevronRight, CalendarDays, AlertCircle, CheckCircle2,
} from "lucide-react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO, isBefore, isToday, differenceInDays, startOfDay, startOfWeek, subWeeks, addWeeks } from "date-fns";
import { cn } from "@/lib/utils";
import { Stagger, StaggerItem, ConfettiBurst } from "@/components/motion-utils";
import { TurnInDialog, canSubmitToCanvas } from "@/components/turn-in-dialog";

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
  const overdue = isBefore(date, startOfDay(new Date())) && status !== "completed";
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

type Section = { id: string; label: string; items: Assignment[] };

const WEEK_STARTS_ON = 1; // Monday

function sortByDueDate(list: Assignment[]) {
  return [...list].sort((x, y) => {
    if (!x.dueDate && !y.dueDate) return 0;
    if (!x.dueDate) return 1;
    if (!y.dueDate) return -1;
    return parseISO(x.dueDate).getTime() - parseISO(y.dueDate).getTime();
  });
}

function buildSections(list: Assignment[]): Record<TabKey, Section[]> {
  const today = startOfDay(new Date());
  const thisWeekStart = startOfWeek(today, { weekStartsOn: WEEK_STARTS_ON });
  const lastWeekStart = subWeeks(thisWeekStart, 1);
  const nextWeekStart = addWeeks(thisWeekStart, 1);
  const weekAfterNextStart = addWeeks(thisWeekStart, 2);

  const assigned = {
    noDueDate: [] as Assignment[],
    thisWeek: [] as Assignment[],
    nextWeek: [] as Assignment[],
    later: [] as Assignment[],
  };
  const missing = {
    thisWeek: [] as Assignment[],
    lastWeek: [] as Assignment[],
    earlier: [] as Assignment[],
  };
  const done = {
    noDueDate: [] as Assignment[],
    thisWeek: [] as Assignment[],
    lastWeek: [] as Assignment[],
    earlier: [] as Assignment[],
  };

  for (const a of list) {
    const due = a.dueDate ? parseISO(a.dueDate) : null;

    if (a.status === "completed") {
      if (!due) done.noDueDate.push(a);
      else if (due >= thisWeekStart) done.thisWeek.push(a);
      else if (due >= lastWeekStart) done.lastWeek.push(a);
      else done.earlier.push(a);
    } else if (!due) {
      assigned.noDueDate.push(a);
    } else if (due < today) {
      if (due >= thisWeekStart) missing.thisWeek.push(a);
      else if (due >= lastWeekStart) missing.lastWeek.push(a);
      else missing.earlier.push(a);
    } else {
      if (due < nextWeekStart) assigned.thisWeek.push(a);
      else if (due < weekAfterNextStart) assigned.nextWeek.push(a);
      else assigned.later.push(a);
    }
  }

  return {
    assigned: [
      { id: "no-due-date", label: "No due date", items: sortByDueDate(assigned.noDueDate) },
      { id: "this-week", label: "This week", items: sortByDueDate(assigned.thisWeek) },
      { id: "next-week", label: "Next week", items: sortByDueDate(assigned.nextWeek) },
      { id: "later", label: "Later", items: sortByDueDate(assigned.later) },
    ],
    missing: [
      { id: "this-week", label: "This week", items: sortByDueDate(missing.thisWeek) },
      { id: "last-week", label: "Last week", items: sortByDueDate(missing.lastWeek) },
      { id: "earlier", label: "Earlier", items: sortByDueDate(missing.earlier) },
    ],
    done: [
      { id: "no-due-date", label: "No due date", items: sortByDueDate(done.noDueDate) },
      { id: "this-week", label: "This week", items: sortByDueDate(done.thisWeek) },
      { id: "last-week", label: "Last week", items: sortByDueDate(done.lastWeek) },
      { id: "earlier", label: "Earlier", items: sortByDueDate(done.earlier) },
    ],
  };
}

function CatEmptyState() {
  return (
    <svg width="220" height="170" viewBox="0 0 240 180" fill="none" aria-hidden="true" className="opacity-90">
      {/* floor shadow */}
      <ellipse cx="140" cy="170" rx="80" ry="6" fill="currentColor" opacity="0.06" />

      {/* vase */}
      <path d="M56 112 C54 132 51 152 61 160 C71 166 86 165 92 158 C99 151 97 132 95 112 Z" fill="#2f2f35" />
      <rect x="54" y="102" width="43" height="11" rx="4.5" fill="#3a3a41" />

      {/* stems */}
      <path d="M66 102 C64 86 57 72 48 58" stroke="#4b5563" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M76 102 C78 84 82 68 90 54" stroke="#4b5563" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M70 102 C70 82 68 66 62 52" stroke="#4b5563" strokeWidth="2.5" strokeLinecap="round" />

      {/* leaves */}
      <path d="M60 78 C54 74 49 76 48 80 C53 80 56 80 60 78 Z" fill="#3f4a3f" />
      <path d="M79 72 C85 68 90 71 91 75 C86 75 82 74 79 72 Z" fill="#3f4a3f" />

      {/* flowers */}
      <circle cx="48" cy="56" r="8" fill="#7dd3fc" />
      <circle cx="90" cy="52" r="8" fill="#7dd3fc" />
      <circle cx="62" cy="50" r="8" fill="#93c5fd" />
      <circle cx="48" cy="56" r="3" fill="#0ea5e9" />
      <circle cx="90" cy="52" r="3" fill="#0ea5e9" />
      <circle cx="62" cy="50" r="3" fill="#3b82f6" />

      {/* cat tail */}
      <path d="M196 156 C213 151 220 129 207 115" stroke="#4a4a52" strokeWidth="11" strokeLinecap="round" />

      {/* cat body */}
      <path d="M124 170 C124 130 133 106 158 106 C183 106 192 130 192 170 Z" fill="#4a4a52" />

      {/* paws */}
      <path d="M138 170 C138 162 147 160 155 160 C163 160 172 162 172 170 Z" fill="#50505a" />

      {/* ears */}
      <path d="M137 82 L129 53 L155 68 Z" fill="#50505a" />
      <path d="M177 82 L185 53 L159 68 Z" fill="#50505a" />
      <path d="M139 78 L135 60 L152 70 Z" fill="#6b6b76" />
      <path d="M175 78 L179 60 L162 70 Z" fill="#6b6b76" />

      {/* head */}
      <circle cx="157" cy="97" r="28" fill="#50505a" />

      {/* eyes (happy/closed) */}
      <path d="M145 93 Q150 89 155 93" stroke="#1f1f24" strokeWidth="2" strokeLinecap="round" />
      <path d="M159 93 Q164 89 169 93" stroke="#1f1f24" strokeWidth="2" strokeLinecap="round" />

      {/* nose + mouth */}
      <path d="M157 101 L155 105 L159 105 Z" fill="#1f1f24" />
      <path d="M157 105 Q157 109 151 109 M157 105 Q157 109 163 109" stroke="#1f1f24" strokeWidth="1.5" strokeLinecap="round" />

      {/* whiskers */}
      <path d="M141 100 L124 98 M141 105 L126 106" stroke="#2a2a30" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M173 100 L190 98 M173 105 L188 106" stroke="#2a2a30" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function EmptyToDo({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
      <CatEmptyState />
      <h3 className="mt-4 text-lg font-medium text-foreground">{title}</h3>
      <p className="mt-1 text-sm">{description}</p>
    </div>
  );
}

function AssignmentCard({
  assignment, onNavigate, onToggleComplete, onEdit, onDelete,
}: {
  assignment: Assignment;
  onNavigate: () => void;
  onToggleComplete: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const completed = assignment.status === "completed";
  const overdue =
    assignment.dueDate &&
    isBefore(parseISO(assignment.dueDate), startOfDay(new Date())) &&
    !completed;

  return (
    <Card
      onClick={onNavigate}
      className={cn(
        "group transition-all card-hover cursor-pointer",
        completed && "opacity-55",
        overdue && "border-destructive/30 bg-destructive/3",
      )}
    >
      <CardContent className="p-4 flex items-center gap-4">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleComplete();
          }}
          className="flex-shrink-0 transition-transform hover:scale-110 active:scale-95"
          title={completed ? "Mark as pending" : "Mark as complete"}
        >
          {completed
            ? <CheckSquare className="w-5 h-5 text-green-400" />
            : assignment.status === "in_progress"
              ? <Clock className="w-5 h-5 text-yellow-400" />
              : <Circle className="w-5 h-5 text-muted-foreground/40 hover:text-primary transition-colors" />
          }
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn("font-medium", completed && "line-through text-muted-foreground")}>
              {assignment.title}
            </span>
            <Badge variant="outline" className={cn("text-xs", PRIORITY_CONFIG[assignment.priority as Priority]?.class ?? "")}>
              {assignment.priority}
            </Badge>
            {overdue && (
              <span className="flex items-center gap-1 text-xs text-destructive">
                <AlertTriangle className="w-3 h-3" /> Overdue
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5 text-sm text-muted-foreground">
            {assignment.subject && (
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: assignment.subject.color }} />
                {assignment.subject.name}
              </span>
            )}
            {assignment.description && <span className="truncate max-w-xs hidden md:block">{assignment.description}</span>}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <DueDateLabel dueDate={assignment.dueDate} status={assignment.status} />
          <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary transition-colors" />
          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={(e) => { e.stopPropagation(); onEdit(); }}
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
                  <AlertDialogDescription>"{assignment.title}" will be permanently deleted.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={onDelete}>Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SectionGroup({
  section, onNavigate, onToggleComplete, onEdit, onDelete,
}: {
  section: Section;
  onNavigate: (a: Assignment) => void;
  onToggleComplete: (a: Assignment) => void;
  onEdit: (a: Assignment) => void;
  onDelete: (a: Assignment) => void;
}) {
  return (
    <Collapsible defaultOpen>
      <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:text-foreground">
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-90" />
        <span className="font-semibold text-foreground">{section.label}</span>
        <span className="text-xs font-medium text-muted-foreground">{section.items.length}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-2 pb-2">
        {section.items.map((a) => (
          <AssignmentCard
            key={a.id}
            assignment={a}
            onNavigate={() => onNavigate(a)}
            onToggleComplete={() => onToggleComplete(a)}
            onEdit={() => onEdit(a)}
            onDelete={() => onDelete(a)}
          />
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}

type TabKey = "assigned" | "missing" | "done";

const EMPTY_COPY: Record<TabKey, { title: string; description: string }> = {
  assigned: { title: "Nothing on your to-do list right now", description: "Check back later for new assignments" },
  missing: { title: "No missing work", description: "You're all caught up." },
  done: { title: "Nothing completed yet", description: "Mark assignments done to see them here." },
};

export default function Assignments() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("assigned");
  const [editItem, setEditItem] = useState<null | {
    id: number; subjectId: number; title: string; description?: string | null;
    dueDate?: string | null; priority: string; status: string;
  }>(null);
  const [filterSubject, setFilterSubject] = useState<string>("all");
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [turnInAssignment, setTurnInAssignment] = useState<Assignment | null>(null);

  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: assignments, isLoading } = useListAssignments(
    { subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined },
    {
      query: {
        queryKey: getListAssignmentsQueryKey({
          subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined,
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

  const sectionsByTab = useMemo(() => buildSections(assignments ?? []), [assignments]);

  const tabs: Array<{ key: TabKey; label: string; icon: typeof CalendarDays }> = [
    { key: "assigned", label: "Assigned", icon: CalendarDays },
    { key: "missing", label: "Missing", icon: AlertCircle },
    { key: "done", label: "Done", icon: CheckCircle2 },
  ];

  const sections = sectionsByTab[activeTab];
  const visibleSections = sections.filter((s) => s.items.length > 0);
  const tabCount = (key: TabKey) =>
    sectionsByTab[key].reduce((total, section) => total + section.items.length, 0);

  const markComplete = (a: Assignment) => {
    setCelebrateKey((k) => k + 1);
    updateAssignment({ id: a.id, data: { status: "completed" } });
  };

  const toggleComplete = (a: Assignment) => {
    if (a.status === "completed") {
      updateAssignment({ id: a.id, data: { status: "pending" } });
    } else if (canSubmitToCanvas(a)) {
      setTurnInAssignment(a);
    } else {
      markComplete(a);
    }
  };

  return (
    <div className="space-y-6">
      <ConfettiBurst fireKey={celebrateKey} />
      {turnInAssignment && (
        <TurnInDialog
          assignment={turnInAssignment}
          open
          onOpenChange={(o) => !o && setTurnInAssignment(null)}
          onComplete={() => {
            const a = turnInAssignment;
            setTurnInAssignment(null);
            if (a) {
              markComplete(a);
              toast({ title: "Turned in on Canvas ✓" });
            }
          }}
        />
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">Assignments</h2>
          <p className="text-muted-foreground mt-1">Track your work, never miss a deadline.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={filterSubject} onValueChange={setFilterSubject}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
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
      </div>

      {/* Tab bar */}
      <div className="border-b border-border">
        <div className="flex -mb-px">
          {tabs.map((tab) => {
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "relative flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium transition-colors border-b-2",
                  selected
                    ? "text-foreground border-sky-400"
                    : "text-muted-foreground border-transparent hover:text-foreground"
                )}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
                {tabCount(tab.key) > 0 && (
                  tab.key === "missing" ? (
                    <span className="ml-0.5 inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-xs font-semibold rounded-full bg-destructive/15 text-destructive">
                      {tabCount(tab.key)}
                    </span>
                  ) : (
                    <span className="ml-0.5 text-xs text-muted-foreground">{tabCount(tab.key)}</span>
                  )
                )}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      ) : visibleSections.length > 0 ? (
        <Stagger className="space-y-3">
          {visibleSections.map((section) => (
            <StaggerItem key={section.id}>
              <SectionGroup
                section={section}
                onNavigate={(a) => navigate(`/assignments/${a.id}`)}
                onToggleComplete={toggleComplete}
                onEdit={(a) => setEditItem(a)}
                onDelete={(a) => deleteAssignment({ id: a.id })}
              />
            </StaggerItem>
          ))}
        </Stagger>
      ) : (
        <EmptyToDo {...EMPTY_COPY[activeTab]} />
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
