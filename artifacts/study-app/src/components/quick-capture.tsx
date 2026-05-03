import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListSubjects,
  useCreateAssignment,
  useCreateNote,
  getListSubjectsQueryKey,
  getListAssignmentsQueryKey,
  getListNotesQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetUpcomingAssignmentsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, X, CheckSquare, FileText, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export function QuickCapture() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const [aTitle, setATitle] = useState("");
  const [aSubject, setASubject] = useState("");
  const [aDue, setADue] = useState("");

  const [nTitle, setNTitle] = useState("");
  const [nSubject, setNSubject] = useState("");
  const [nContent, setNContent] = useState("");

  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });

  const { mutate: createAssignment, isPending: addingAssignment } = useCreateAssignment({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAssignmentsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetUpcomingAssignmentsQueryKey() });
        setATitle(""); setASubject(""); setADue("");
        setOpen(false);
        toast({ title: "Assignment added" });
      },
    },
  });

  const { mutate: createNote, isPending: addingNote } = useCreateNote({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });
        setNTitle(""); setNSubject(""); setNContent("");
        setOpen(false);
        toast({ title: "Note saved" });
      },
    },
  });

  const subjectList = subjects ?? [];

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-background/60 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Panel */}
      <div
        className={cn(
          "fixed bottom-20 right-6 z-50 w-80 rounded-2xl border border-border bg-card shadow-2xl transition-all duration-300 origin-bottom-right",
          open ? "scale-100 opacity-100" : "scale-95 opacity-0 pointer-events-none"
        )}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/60">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">Quick Capture</span>
          </div>
          <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4">
          <Tabs defaultValue="assignment">
            <TabsList className="w-full mb-4">
              <TabsTrigger value="assignment" className="flex-1 gap-1.5">
                <CheckSquare className="w-3.5 h-3.5" /> Assignment
              </TabsTrigger>
              <TabsTrigger value="note" className="flex-1 gap-1.5">
                <FileText className="w-3.5 h-3.5" /> Note
              </TabsTrigger>
            </TabsList>

            <TabsContent value="assignment" className="space-y-3 mt-0">
              <div className="space-y-1.5">
                <Label className="text-xs">Title</Label>
                <Input
                  value={aTitle}
                  onChange={(e) => setATitle(e.target.value)}
                  placeholder="Assignment title"
                  className="h-8 text-sm"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && aTitle && aSubject) {
                      createAssignment({ data: { subjectId: Number(aSubject), title: aTitle, description: "", dueDate: aDue ? new Date(aDue).toISOString() : "", priority: "medium", status: "pending" } });
                    }
                  }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Subject</Label>
                  <Select value={aSubject} onValueChange={setASubject}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Subject" /></SelectTrigger>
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
                <div className="space-y-1.5">
                  <Label className="text-xs">Due</Label>
                  <Input type="date" value={aDue} onChange={(e) => setADue(e.target.value)} className="h-8 text-sm" />
                </div>
              </div>
              <Button
                className="w-full h-8 text-sm"
                disabled={!aTitle || !aSubject || addingAssignment}
                onClick={() => createAssignment({ data: { subjectId: Number(aSubject), title: aTitle, description: "", dueDate: aDue ? new Date(aDue).toISOString() : "", priority: "medium", status: "pending" } })}
              >
                {addingAssignment ? "Adding..." : "Add Assignment"}
              </Button>
            </TabsContent>

            <TabsContent value="note" className="space-y-3 mt-0">
              <div className="space-y-1.5">
                <Label className="text-xs">Subject</Label>
                <Select value={nSubject} onValueChange={setNSubject}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select subject" /></SelectTrigger>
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
              <div className="space-y-1.5">
                <Label className="text-xs">Title</Label>
                <Input value={nTitle} onChange={(e) => setNTitle(e.target.value)} placeholder="Note title" className="h-8 text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Content</Label>
                <textarea
                  value={nContent}
                  onChange={(e) => setNContent(e.target.value)}
                  placeholder="Quick notes..."
                  rows={3}
                  className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm font-mono resize-none focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
              <Button
                className="w-full h-8 text-sm"
                disabled={!nTitle || !nSubject || !nContent || addingNote}
                onClick={() => createNote({ data: { subjectId: Number(nSubject), title: nTitle, content: nContent } })}
              >
                {addingNote ? "Saving..." : "Save Note"}
              </Button>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* FAB */}
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "fixed bottom-6 right-6 z-50 w-12 h-12 rounded-full shadow-lg text-white flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 glow-primary",
          open ? "rotate-45 bg-muted-foreground" : "bg-primary"
        )}
        title="Quick capture"
      >
        <Plus className="w-5 h-5" />
      </button>
    </>
  );
}
