import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListSubjects,
  useCreateSubject,
  useUpdateSubject,
  useDeleteSubject,
  getListSubjectsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, Library } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const COLORS = [
  "#6366f1", "#f59e0b", "#10b981", "#ec4899", "#8b5cf6",
  "#ef4444", "#3b82f6", "#f97316", "#14b8a6", "#84cc16",
];

function SubjectForm({
  initial,
  onSubmit,
  isPending,
}: {
  initial?: { name: string; color: string; teacher?: string | null; period?: string | null };
  onSubmit: (data: { name: string; color: string; teacher: string; period: string }) => void;
  isPending: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState(initial?.color ?? COLORS[0]);
  const [teacher, setTeacher] = useState(initial?.teacher ?? "");
  const [period, setPeriod] = useState(initial?.period ?? "");

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Subject Name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Calculus" />
      </div>
      <div className="space-y-2">
        <Label>Color</Label>
        <div className="flex gap-2 flex-wrap">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`w-8 h-8 rounded-full transition-all ${color === c ? "ring-2 ring-offset-2 ring-offset-background ring-white scale-110" : ""}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Teacher</Label>
          <Input value={teacher} onChange={(e) => setTeacher(e.target.value)} placeholder="e.g. Mr. Smith" />
        </div>
        <div className="space-y-2">
          <Label>Period</Label>
          <Input value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="e.g. Period 1" />
        </div>
      </div>
      <Button
        className="w-full"
        disabled={!name || isPending}
        onClick={() => onSubmit({ name, color, teacher, period })}
      >
        {isPending ? "Saving..." : initial ? "Update Subject" : "Add Subject"}
      </Button>
    </div>
  );
}

export default function Subjects() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [editSubject, setEditSubject] = useState<null | { id: number; name: string; color: string; teacher?: string | null; period?: string | null }>(null);

  const { data: subjects, isLoading } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });

  const { mutate: createSubject, isPending: isCreating } = useCreateSubject({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSubjectsQueryKey() });
        setAddOpen(false);
        toast({ title: "Subject added" });
      },
    },
  });

  const { mutate: updateSubject, isPending: isUpdating } = useUpdateSubject({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSubjectsQueryKey() });
        setEditSubject(null);
        toast({ title: "Subject updated" });
      },
    },
  });

  const { mutate: deleteSubject } = useDeleteSubject({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSubjectsQueryKey() });
        toast({ title: "Subject deleted" });
      },
    },
  });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Subjects</h2>
          <p className="text-muted-foreground">Manage your courses and classes.</p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="w-4 h-4 mr-2" /> Add Subject</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Subject</DialogTitle></DialogHeader>
            <SubjectForm
              onSubmit={(data) => createSubject({ data })}
              isPending={isCreating}
            />
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
        </div>
      ) : subjects && subjects.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => (
            <Card key={subject.id} className="group relative overflow-hidden border transition-all hover:border-border/80">
              <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: subject.color }} />
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: subject.color }} />
                    <CardTitle className="text-base">{subject.name}</CardTitle>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setEditSubject(subject)}
                    >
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
                          <AlertDialogTitle>Delete Subject?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will permanently delete "{subject.name}" and all associated assignments, notes, and flashcards.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteSubject({ id: subject.id })}>Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-1 text-sm text-muted-foreground">
                  {subject.teacher && <p>Teacher: {subject.teacher}</p>}
                  {subject.period && <p>Period: {subject.period}</p>}
                  {!subject.teacher && !subject.period && <p className="italic">No details added</p>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-xl text-muted-foreground">
          <Library className="h-16 w-16 mb-4 opacity-20" />
          <h3 className="text-lg font-medium">No subjects yet</h3>
          <p className="mt-1 text-sm">Add your first course to get started.</p>
        </div>
      )}

      <Dialog open={!!editSubject} onOpenChange={(o) => !o && setEditSubject(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Subject</DialogTitle></DialogHeader>
          {editSubject && (
            <SubjectForm
              initial={editSubject}
              onSubmit={(data) => updateSubject({ id: editSubject.id, data })}
              isPending={isUpdating}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
