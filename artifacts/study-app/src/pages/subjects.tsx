import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListSubjects,
  useCreateSubject,
  useUpdateSubject,
  useDeleteSubject,
  getListSubjectsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, Library, GraduationCap, RefreshCw, CheckCircle2, AlertCircle, ChevronRight, Clock } from "lucide-react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useSettings } from "@/components/settings-context";
import { customFetch } from "@workspace/api-client-react";
import { formatDistanceToNow, parseISO } from "date-fns";
import { Stagger, StaggerItem } from "@/components/motion-utils";

const COLORS = [
  "#C15F3C", "#D97706", "#1C6BBB", "#557A46",
  "#8B5A44", "#A15C38", "#4F6F52", "#9A3412",
  "#6F6F78", "#B45309",
];

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Please try again.";
}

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
    <div className="space-y-5 pt-1">
      <div className="space-y-2">
        <Label>Subject Name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Calculus" />
      </div>
      <div className="space-y-2">
        <Label>Color</Label>
        <div className="flex gap-2 flex-wrap p-3 rounded-lg bg-muted/50">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className="relative w-8 h-8 rounded-full transition-all duration-150 hover:scale-110"
              style={{ backgroundColor: c }}
            >
              {color === c && (
                <span className="absolute inset-0 rounded-full ring-2 ring-white ring-offset-2 ring-offset-background" />
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Teacher</Label>
          <Input value={teacher} onChange={(e) => setTeacher(e.target.value)} placeholder="Mr. Smith" />
        </div>
        <div className="space-y-2">
          <Label>Period</Label>
          <Input value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="Period 1" />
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
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { settings, setCanvasCredentials, setLastSyncAt } = useSettings();
  const [addOpen, setAddOpen] = useState(false);
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [canvasUrl, setCanvasUrl] = useState(settings.canvasUrl);
  const [canvasToken, setCanvasToken] = useState(settings.canvasToken);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<null | {
    coursesFound: number;
    subjectsCreated: number;
    subjectsUpdated: number;
    assignmentsCreated: number;
    assignmentsSkipped: number;
  }>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [editSubject, setEditSubject] = useState<null | {
    id: number; name: string; color: string; teacher?: string | null; period?: string | null;
  }>(null);
  const autoSynced = useRef(false);

  // Auto-sync on page refresh when credentials are saved and toggle is on
  useEffect(() => {
    if (autoSynced.current) return;
    if (!settings.canvasUrl || !settings.canvasToken) return;
    if (!settings.autoSyncEnabled) return;
    autoSynced.current = true;

    const doAutoSync = async () => {
      setSyncing(true);
      try {
        const res = await customFetch<{
          coursesFound: number;
          subjectsCreated: number;
          subjectsUpdated: number;
          assignmentsCreated: number;
          assignmentsSkipped: number;
        }>("/api/canvas/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ canvasUrl: settings.canvasUrl, canvasToken: settings.canvasToken }),
        });
        setLastSyncAt(new Date().toISOString());
        queryClient.invalidateQueries({ queryKey: getListSubjectsQueryKey() });
        toast({ title: `Auto-synced ${res.coursesFound} courses, ${res.assignmentsCreated} assignments` });
      } catch {
        // Silently fail — user can manually sync if needed
      } finally {
        setSyncing(false);
      }
    };

    doAutoSync();
  }, [settings.canvasUrl, settings.canvasToken, settings.autoSyncEnabled]);

  const handleCanvasSync = async () => {
    setSyncing(true);
    setSyncError(null);
    setSyncResult(null);
    try {
      const res = await customFetch<{
        coursesFound: number;
        subjectsCreated: number;
        subjectsUpdated: number;
        assignmentsCreated: number;
        assignmentsSkipped: number;
      }>("/api/canvas/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ canvasUrl, canvasToken }),
      });
      setSyncResult(res);
      // Save credentials and timestamp on successful sync
      setCanvasCredentials(canvasUrl, canvasToken);
      setLastSyncAt(new Date().toISOString());
      queryClient.invalidateQueries({ queryKey: getListSubjectsQueryKey() });
      toast({ title: `Synced ${res.coursesFound} courses, ${res.assignmentsCreated} assignments` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sync failed";
      setSyncError(msg);
      toast({ title: "Canvas sync failed", description: msg, variant: "destructive" });
    } finally {
      setSyncing(false);
    }
  };

  const { data: subjects, isLoading } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });

  const { mutate: createSubject, isPending: isCreating } = useCreateSubject({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSubjectsQueryKey() });
        setAddOpen(false);
        toast({ title: "Subject added" });
      },
      onError: (error) => {
        toast({
          title: "Could not add subject",
          description: getErrorMessage(error),
          variant: "destructive",
        });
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
      onError: (error) => {
        toast({
          title: "Could not update subject",
          description: getErrorMessage(error),
          variant: "destructive",
        });
      },
    },
  });
  const { mutate: deleteSubject } = useDeleteSubject({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSubjectsQueryKey() });
        toast({ title: "Subject deleted" });
      },
      onError: (error) => {
        toast({
          title: "Could not delete subject",
          description: getErrorMessage(error),
          variant: "destructive",
        });
      },
    },
  });

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">Subjects</h2>
          <p className="text-muted-foreground mt-1">Manage your courses and classes.</p>
        </div>
        <div className="flex items-center gap-2">
          {settings.lastSyncAt && (
            <span className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 rounded-lg px-2.5 py-1.5">
              <Clock className="h-3 w-3" />
              <span className="font-mono">
                {formatDistanceToNow(parseISO(settings.lastSyncAt), { addSuffix: true })}
              </span>
            </span>
          )}
          <Dialog open={canvasOpen} onOpenChange={(open) => { setCanvasOpen(open); if (!open) { setSyncResult(null); setSyncError(null); } else { setCanvasUrl(settings.canvasUrl); setCanvasToken(settings.canvasToken); } }}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2">
                <RefreshCw className="w-4 h-4" /> Sync from Canvas
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Sync from Canvas LMS</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-1">
                <p className="text-sm text-muted-foreground">
                  Enter your Canvas URL and API token to automatically import all your courses and assignments.
                </p>
                <div className="space-y-2">
                  <Label>Canvas URL</Label>
                  <Input
                    value={canvasUrl}
                    onChange={(e) => setCanvasUrl(e.target.value)}
                    placeholder="https://your-school.instructure.com"
                  />
                  <p className="text-xs text-muted-foreground">
                    Find this in your browser when you log into Canvas (e.g. https://canvas.massacademy.org)
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>API Access Token</Label>
                  <Input
                    type="password"
                    value={canvasToken}
                    onChange={(e) => setCanvasToken(e.target.value)}
                    placeholder="Paste your Canvas token here"
                  />
                  <p className="text-xs text-muted-foreground">
                    In Canvas: Account → Settings → Approved Integrations → New Access Token
                  </p>
                </div>

                {syncResult && (
                  <div className="rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 p-4 space-y-1">
                    <div className="flex items-center gap-2 text-green-700 dark:text-green-400 font-medium text-sm">
                      <CheckCircle2 className="w-4 h-4" />
                      Sync complete!
                    </div>
                    <p className="text-xs text-green-600 dark:text-green-500">
                      {syncResult.coursesFound} courses found · {syncResult.subjectsCreated} new, {syncResult.subjectsUpdated} updated
                    </p>
                    <p className="text-xs text-green-600 dark:text-green-500">
                      {syncResult.assignmentsCreated} assignments imported · {syncResult.assignmentsSkipped} already existed
                    </p>
                  </div>
                )}

                {syncError && (
                  <div className="rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 p-3 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-red-600 dark:text-red-400">{syncError}</p>
                  </div>
                )}

                <Button
                  className="w-full"
                  disabled={!canvasUrl || !canvasToken || syncing}
                  onClick={handleCanvasSync}
                >
                  {syncing ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Syncing...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Sync Now
                    </>
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2"><Plus className="w-4 h-4" /> Add Subject</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Subject</DialogTitle></DialogHeader>
              <SubjectForm onSubmit={(data) => createSubject({ data })} isPending={isCreating} />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}
        </div>
      ) : subjects && subjects.length > 0 ? (
        <Stagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => (
            <StaggerItem key={subject.id}>
            <Card
              onClick={() => navigate(`/subjects/${subject.id}`)}
              className="group relative overflow-hidden card-hover border-border/60 hover:border-border cursor-pointer"
            >
              {/* Color bar top */}
              <div
                className="absolute top-0 left-0 right-0 h-1"
                style={{ backgroundColor: subject.color }}
              />
              {/* Subtle glow */}
              <div
                className="absolute top-0 left-0 right-0 h-24 opacity-10 pointer-events-none"
                style={{ background: `linear-gradient(to bottom, ${subject.color}, transparent)` }}
              />

              <CardHeader className="pt-5 pb-0">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                      style={{ backgroundColor: subject.color }}
                    >
                      {subject.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-semibold leading-tight">{subject.name}</h3>
                      <div className="flex items-center gap-1 mt-0.5">
                        <span
                          className="text-xs px-1.5 py-0.5 rounded font-mono"
                          style={{ backgroundColor: subject.color + "22", color: subject.color }}
                        >
                          {subject.period || "No period"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={(e) => { e.stopPropagation(); setEditSubject(subject); }}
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
                          <AlertDialogTitle>Delete "{subject.name}"?</AlertDialogTitle>
                          <AlertDialogDescription>
                            All assignments, notes, and flashcards for this subject will also be deleted permanently.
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
              <CardContent className="pt-4 pb-4">
                {subject.teacher ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>{subject.teacher}</span>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground/50 italic">No teacher set</p>
                )}
                <div className="flex items-center gap-1 text-xs font-medium text-primary mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  View assignments <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </CardContent>
            </Card>
            </StaggerItem>
          ))}

          {/* Add new card */}
          <StaggerItem>
          <button onClick={() => setAddOpen(true)} className="rounded-2xl border-2 border-dashed border-border/50 hover:border-primary/40 hover:bg-primary/3 transition-all flex flex-col items-center justify-center gap-2 py-10 text-muted-foreground group">
            <div className="w-10 h-10 rounded-xl border-2 border-dashed border-muted-foreground/30 group-hover:border-primary/40 flex items-center justify-center transition-colors">
              <Plus className="w-5 h-5 group-hover:text-primary transition-colors" />
            </div>
            <span className="text-sm font-medium group-hover:text-primary transition-colors">Add subject</span>
          </button>
          </StaggerItem>
        </Stagger>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed border-border/50 rounded-2xl text-muted-foreground">
          <Library className="h-16 w-16 mb-4 opacity-15" />
          <h3 className="text-lg font-medium">No subjects yet</h3>
          <p className="mt-1 text-sm">Add your first course to get started.</p>
          <Button className="mt-4" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4 mr-2" /> Add Subject
          </Button>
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
