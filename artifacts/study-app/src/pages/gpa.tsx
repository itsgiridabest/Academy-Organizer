import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListSubjects,
  useListAssignments,
  useListGpaCourses,
  useCreateGpaCourse,
  useUpdateGpaCourse,
  useDeleteGpaCourse,
  getListGpaCoursesQueryKey,
  type GpaCourse,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, Calculator, TrendingUp, Award, BookMarked, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Grade scale ─────────────────────────────────────────────────────────────
const LETTER_GRADES: Record<string, number> = {
  "A+": 4.0, "A": 4.0, "A-": 3.7,
  "B+": 3.3, "B": 3.0, "B-": 2.7,
  "C+": 2.3, "C": 2.0, "C-": 1.7,
  "D+": 1.3, "D": 1.0, "D-": 0.7,
  "F": 0.0,
};

const GRADE_LETTERS = Object.keys(LETTER_GRADES);

const COURSE_TYPES = [
  { value: "regular", label: "Regular", bonus: 0 },
  { value: "honors", label: "Honors", bonus: 0.5 },
  { value: "ap", label: "AP / IB", bonus: 1.0 },
];

type Semester = { id: string; label: string };

const DEFAULT_SEMESTERS: Semester[] = [
  { id: "s1", label: "Semester 1" },
  { id: "s2", label: "Semester 2" },
];

function gradeColor(letter: string) {
  const pts = LETTER_GRADES[letter] ?? 0;
  if (pts >= 3.7) return { text: "text-green-400", bg: "bg-green-500", pill: "bg-green-500/15 text-green-400 border-green-500/30" };
  if (pts >= 3.0) return { text: "text-blue-400", bg: "bg-blue-500", pill: "bg-blue-500/15 text-blue-400 border-blue-500/30" };
  if (pts >= 2.0) return { text: "text-yellow-400", bg: "bg-yellow-500", pill: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30" };
  if (pts >= 1.0) return { text: "text-orange-400", bg: "bg-orange-500", pill: "bg-orange-500/15 text-orange-400 border-orange-500/30" };
  return { text: "text-red-400", bg: "bg-red-500", pill: "bg-red-500/15 text-red-400 border-red-500/30" };
}

function gpaColor(gpa: number) {
  if (gpa >= 3.7) return "text-green-400";
  if (gpa >= 3.0) return "text-blue-400";
  if (gpa >= 2.0) return "text-yellow-400";
  if (gpa >= 1.0) return "text-orange-400";
  return "text-red-400";
}

function calcGPA(courses: GpaCourse[]) {
  const valid = courses.filter((c) => c.grade && c.credits > 0 && LETTER_GRADES[c.grade] !== undefined);
  if (!valid.length) return { weighted: null, unweighted: null };

  const totalCredits = valid.reduce((s, c) => s + c.credits, 0);
  const bonus = (type: string) => COURSE_TYPES.find((t) => t.value === type)?.bonus ?? 0;

  const weightedSum = valid.reduce((s, c) => s + (LETTER_GRADES[c.grade] + bonus(c.type)) * c.credits, 0);
  const unweightedSum = valid.reduce((s, c) => s + LETTER_GRADES[c.grade] * c.credits, 0);

  return {
    weighted: Math.min(5.0, weightedSum / totalCredits),
    unweighted: unweightedSum / totalCredits,
  };
}

// ─── GPA Ring ────────────────────────────────────────────────────────────────
function GPARing({ gpa, max, label }: { gpa: number | null; max: number; label: string }) {
  const r = 44;
  const circ = 2 * Math.PI * r;
  const pct = gpa !== null ? Math.min(1, gpa / max) : 0;
  const color = gpa !== null ? (gpa >= max * 0.925 ? "#4ade80" : gpa >= max * 0.75 ? "#60a5fa" : gpa >= max * 0.5 ? "#facc15" : "#f87171") : "#3f3f46";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: 108, height: 108 }}>
        <svg width={108} height={108} className="-rotate-90">
          <circle cx={54} cy={54} r={r} fill="none" stroke="var(--muted)" strokeWidth={10} />
          <circle
            cx={54} cy={54} r={r} fill="none"
            stroke={color} strokeWidth={10}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - pct)}
            style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(0.4,0,0.2,1), stroke 0.5s" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn("text-2xl font-bold tabular-nums", gpa !== null ? gpaColor(gpa) : "text-muted-foreground")}>
            {gpa !== null ? gpa.toFixed(2) : "—"}
          </span>
        </div>
      </div>
      <span className="text-xs text-muted-foreground font-medium">{label}</span>
    </div>
  );
}

// ─── Course Row ──────────────────────────────────────────────────────────────
function CourseRow({ course, onUpdate, onDelete }: {
  course: GpaCourse;
  onUpdate: (updates: Partial<GpaCourse>) => void;
  onDelete: () => void;
}) {
  const col = course.grade ? gradeColor(course.grade) : null;
  return (
    <div className="grid gap-2 items-center p-3 rounded-xl border border-border/50 bg-card/50 hover:border-border transition-colors"
      style={{ gridTemplateColumns: "1fr 90px 70px 110px 36px" }}>
      <Input
        value={course.name}
        onChange={(e) => onUpdate({ name: e.target.value })}
        placeholder="Course name"
        className="h-8 text-sm border-0 bg-transparent px-0 focus-visible:ring-0 focus-visible:ring-offset-0"
      />
      <Select value={course.grade} onValueChange={(v) => onUpdate({ grade: v })}>
        <SelectTrigger className={cn("h-8 text-xs font-bold border", col ? col.pill : "border-border")}>
          <SelectValue placeholder="Grade" />
        </SelectTrigger>
        <SelectContent>
          {GRADE_LETTERS.map((g) => (
            <SelectItem key={g} value={g}>
              <span className={gradeColor(g).text}>{g}</span>
              <span className="ml-2 text-muted-foreground text-xs">{LETTER_GRADES[g].toFixed(1)}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        type="number" min={0.5} max={6} step={0.5}
        value={course.credits}
        onChange={(e) => onUpdate({ credits: Math.max(0.5, Number(e.target.value)) })}
        className="h-8 text-sm text-center"
      />
      <Select value={course.type} onValueChange={(v) => onUpdate({ type: v as GpaCourse["type"] })}>
        <SelectTrigger className="h-8 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {COURSE_TYPES.map((t) => (
            <SelectItem key={t.value} value={t.value}>
              {t.label} {t.bonus > 0 && <span className="text-primary">+{t.bonus}</span>}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground/30 hover:text-destructive" onClick={onDelete}>
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

// ─── Assignment Grades view ───────────────────────────────────────────────────
function AssignmentGrades() {
  const { data: subjects } = useListSubjects();
  const { data: assignments } = useListAssignments();

  const graded = (assignments ?? []).filter((a) => a.grade);

  const bySubject = useMemo(() => {
    const map = new Map<number, { name: string; color: string; grades: string[] }>();
    for (const a of graded) {
      if (!a.subject) continue;
      if (!map.has(a.subjectId)) map.set(a.subjectId, { name: a.subject.name, color: a.subject.color, grades: [] });
      map.get(a.subjectId)!.grades.push(a.grade!);
    }
    return Array.from(map.values());
  }, [graded]);

  const parseGrade = (g: string): number | null => {
    if (LETTER_GRADES[g] !== undefined) return (LETTER_GRADES[g] / 4) * 100;
    const n = parseFloat(g);
    return isNaN(n) ? null : n;
  };

  const avg = (grades: string[]) => {
    const nums = grades.map(parseGrade).filter((n): n is number => n !== null);
    if (!nums.length) return null;
    return nums.reduce((s, n) => s + n, 0) / nums.length;
  };

  if (!graded.length) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground text-center border-2 border-dashed border-border/50 rounded-2xl">
        <BookMarked className="h-12 w-12 opacity-15 mb-3" />
        <p className="font-medium">No graded assignments yet</p>
        <p className="text-sm mt-1">Add grades to your assignments to see them here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {bySubject.map((s) => {
        const average = avg(s.grades);
        return (
          <div key={s.name} className="p-4 rounded-xl border border-border/50 bg-card/50">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="font-medium text-sm">{s.name}</span>
                <span className="text-xs text-muted-foreground">{s.grades.length} assignment{s.grades.length !== 1 ? "s" : ""}</span>
              </div>
              {average !== null && (
                <span className={cn("text-sm font-bold tabular-nums", average >= 90 ? "text-green-400" : average >= 80 ? "text-blue-400" : average >= 70 ? "text-yellow-400" : "text-red-400")}>
                  {average.toFixed(1)}%
                </span>
              )}
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${average ?? 0}%`,
                  backgroundColor: s.color,
                  opacity: 0.8,
                }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {s.grades.map((g, i) => (
                <Badge key={i} variant="outline" className={cn("text-[10px] px-1.5 py-0", gradeColor(g).pill)}>
                  {g}
                </Badge>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function GPACalculator() {
  const queryClient = useQueryClient();
  const [semesters] = useState<Semester[]>(DEFAULT_SEMESTERS);
  const [activeSemester, setActiveSemester] = useState("s1");
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newGrade, setNewGrade] = useState("A");
  const [newCredits, setNewCredits] = useState("1");
  const [newType, setNewType] = useState("regular");

  const { data: courses = [] } = useListGpaCourses();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListGpaCoursesQueryKey() });

  const { mutate: createCourse } = useCreateGpaCourse({
    mutation: { onSuccess: () => invalidate() },
  });
  const { mutate: updateCourseMutation } = useUpdateGpaCourse({
    mutation: { onSuccess: () => invalidate() },
  });
  const { mutate: deleteCourseMutation } = useDeleteGpaCourse({
    mutation: { onSuccess: () => invalidate() },
  });

  const semesterCourses = courses.filter((c) => c.semester === activeSemester);
  const allGPA = calcGPA(courses);
  const semGPA = calcGPA(semesterCourses);

  const addCourse = () => {
    if (!newName.trim()) return;
    createCourse({
      data: {
        name: newName.trim(),
        grade: newGrade,
        credits: Number(newCredits),
        type: newType as GpaCourse["type"],
        semester: activeSemester,
      },
    });
    setNewName(""); setNewGrade("A"); setNewCredits("1"); setNewType("regular");
    setAddOpen(false);
  };

  const updateCourse = (id: number, updates: Partial<GpaCourse>) =>
    updateCourseMutation({ id, data: updates });

  const deleteCourse = (id: number) => deleteCourseMutation({ id });

  const honorBadge = (type: string) => {
    if (type === "honors") return <Badge variant="outline" className="text-[9px] px-1 py-0 text-violet-400 border-violet-500/30">H</Badge>;
    if (type === "ap") return <Badge variant="outline" className="text-[9px] px-1 py-0 text-primary border-primary/30">AP</Badge>;
    return null;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">GPA Calculator</h2>
        <p className="text-muted-foreground mt-1">Track weighted and unweighted GPA across semesters.</p>
      </div>

      <Tabs defaultValue="calculator">
        <TabsList>
          <TabsTrigger value="calculator" className="gap-1.5"><Calculator className="w-3.5 h-3.5" /> Calculator</TabsTrigger>
          <TabsTrigger value="grades" className="gap-1.5"><BookMarked className="w-3.5 h-3.5" /> Assignment Grades</TabsTrigger>
        </TabsList>

        <TabsContent value="calculator" className="mt-6 space-y-6">
          {/* GPA Overview */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2 flex gap-8 items-center justify-center p-6 rounded-2xl border border-border/60 bg-card/60">
              <GPARing gpa={allGPA.weighted} max={5.0} label="Cumulative Weighted" />
              <GPARing gpa={allGPA.unweighted} max={4.0} label="Cumulative Unweighted" />
            </div>
            <div className="flex gap-8 items-center justify-center p-6 rounded-2xl border border-border/60 bg-card/60">
              <GPARing gpa={semGPA.weighted} max={5.0} label="Semester Weighted" />
            </div>
            <div className="flex gap-6 flex-col justify-center p-6 rounded-2xl border border-border/60 bg-card/60">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Total Courses</p>
                <p className="text-3xl font-bold">{courses.length}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Total Credits</p>
                <p className="text-3xl font-bold">{courses.reduce((s, c) => s + c.credits, 0)}</p>
              </div>
            </div>
          </div>

          {/* Semester Tabs + Course Table */}
          <div className="rounded-2xl border border-border/60 bg-card/40 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border/40">
              <div className="flex gap-1">
                {semesters.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setActiveSemester(s.id)}
                    className={cn(
                      "px-4 py-1.5 rounded-lg text-sm font-medium transition-all",
                      activeSemester === s.id ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <Dialog open={addOpen} onOpenChange={setAddOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5 h-8"><Plus className="w-3.5 h-3.5" /> Add Course</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Course</DialogTitle></DialogHeader>
                  <div className="space-y-4 pt-1">
                    <div className="space-y-2">
                      <Label>Course Name</Label>
                      <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. AP Physics C" autoFocus onKeyDown={(e) => e.key === "Enter" && addCourse()} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Grade</Label>
                        <Select value={newGrade} onValueChange={setNewGrade}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {GRADE_LETTERS.map((g) => (
                              <SelectItem key={g} value={g}>
                                <span className={gradeColor(g).text}>{g}</span>
                                <span className="ml-2 text-muted-foreground text-xs">{LETTER_GRADES[g].toFixed(1)}</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Credits</Label>
                        <Input type="number" min={0.5} max={6} step={0.5} value={newCredits} onChange={(e) => setNewCredits(e.target.value)} />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Course Type</Label>
                      <Select value={newType} onValueChange={setNewType}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {COURSE_TYPES.map((t) => (
                            <SelectItem key={t.value} value={t.value}>
                              {t.label} {t.bonus > 0 && <span className="text-primary text-xs">+{t.bonus} pts</span>}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button className="w-full" disabled={!newName.trim()} onClick={addCourse}>Add Course</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <div className="p-5 space-y-2">
              {semesterCourses.length > 0 ? (
                <>
                  <div className="grid gap-2 px-3 mb-1" style={{ gridTemplateColumns: "1fr 90px 70px 110px 36px" }}>
                    {["Course", "Grade", "Credits", "Type", ""].map((h) => (
                      <span key={h} className="text-[10px] uppercase tracking-widest text-muted-foreground/50 font-semibold">{h}</span>
                    ))}
                  </div>
                  {semesterCourses.map((course) => (
                    <CourseRow key={course.id} course={course} onUpdate={(u) => updateCourse(course.id, u)} onDelete={() => deleteCourse(course.id)} />
                  ))}

                  {/* Summary bar */}
                  <div className="mt-4 p-3 rounded-xl bg-muted/30 border border-border/30 flex flex-wrap gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground text-xs">Semester Weighted</span>
                      <p className={cn("font-bold text-lg tabular-nums", semGPA.weighted !== null ? gpaColor(semGPA.weighted) : "text-muted-foreground")}>
                        {semGPA.weighted?.toFixed(3) ?? "—"}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground text-xs">Semester Unweighted</span>
                      <p className={cn("font-bold text-lg tabular-nums", semGPA.unweighted !== null ? gpaColor(semGPA.unweighted) : "text-muted-foreground")}>
                        {semGPA.unweighted?.toFixed(3) ?? "—"}
                      </p>
                    </div>
                    <div className="ml-auto flex items-center gap-3">
                      {semesterCourses.map((c) => c.grade && (
                        <div key={c.id} className="flex items-center gap-1.5 text-xs">
                          <span className="text-muted-foreground truncate max-w-[80px]">{c.name}</span>
                          {honorBadge(c.type)}
                          <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", gradeColor(c.grade).pill)}>{c.grade}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-muted-foreground text-center">
                  <GraduationCap className="h-14 w-14 opacity-15 mb-3" />
                  <p className="font-medium">No courses in {semesters.find((s) => s.id === activeSemester)?.label}</p>
                  <p className="text-sm mt-1">Add courses above to calculate your GPA.</p>
                </div>
              )}
            </div>
          </div>

          {/* Grade scale reference */}
          <div className="rounded-xl border border-border/40 bg-card/30 p-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/60 mb-3">Grade Scale Reference</p>
            <div className="flex flex-wrap gap-2">
              {GRADE_LETTERS.map((g) => (
                <div key={g} className={cn("flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs", gradeColor(g).pill)}>
                  <span className="font-bold">{g}</span>
                  <span className="opacity-60">{LETTER_GRADES[g].toFixed(1)}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground/50 mt-3">Honors courses add +0.5 · AP/IB courses add +1.0 to weighted GPA (max 5.0)</p>
          </div>
        </TabsContent>

        <TabsContent value="grades" className="mt-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              <h3 className="font-semibold">Per-Subject Grade Averages</h3>
              <span className="text-xs text-muted-foreground">from graded assignments</span>
            </div>
            <AssignmentGrades />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
