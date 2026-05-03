import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListNotes,
  useListSubjects,
  useCreateNote,
  useUpdateNote,
  useDeleteNote,
  useSummarizeNote,
  getListNotesQueryKey,
  getListSubjectsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, FileText, Sparkles, ChevronDown, ChevronUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";

function NoteForm({
  subjects,
  initial,
  onSubmit,
  isPending,
}: {
  subjects: Array<{ id: number; name: string }>;
  initial?: { subjectId: number; title: string; content: string };
  onSubmit: (data: { subjectId: number; title: string; content: string }) => void;
  isPending: boolean;
}) {
  const [subjectId, setSubjectId] = useState(String(initial?.subjectId ?? (subjects[0]?.id ?? "")));
  const [title, setTitle] = useState(initial?.title ?? "");
  const [content, setContent] = useState(initial?.content ?? "");

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Subject</Label>
        <Select value={subjectId} onValueChange={setSubjectId}>
          <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
          <SelectContent>
            {subjects.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Title</Label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Note title" />
      </div>
      <div className="space-y-2">
        <Label>Content</Label>
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write your notes here..."
          rows={8}
          className="font-mono text-sm resize-none"
        />
      </div>
      <Button
        className="w-full"
        disabled={!title || !subjectId || !content || isPending}
        onClick={() => onSubmit({ subjectId: Number(subjectId), title, content })}
      >
        {isPending ? "Saving..." : initial ? "Update Note" : "Save Note"}
      </Button>
    </div>
  );
}

export default function Notes() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [editNote, setEditNote] = useState<null | { id: number; subjectId: number; title: string; content: string }>(null);
  const [viewNote, setViewNote] = useState<null | number>(null);
  const [filterSubject, setFilterSubject] = useState("all");
  const [expandedSummary, setExpandedSummary] = useState<Record<number, boolean>>({});

  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: notes, isLoading } = useListNotes({
    params: { subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined },
    query: { queryKey: getListNotesQueryKey({ subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined }) },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListNotesQueryKey() });

  const { mutate: createNote, isPending: isCreating } = useCreateNote({
    mutation: { onSuccess: () => { invalidate(); setAddOpen(false); toast({ title: "Note saved" }); } },
  });
  const { mutate: updateNote, isPending: isUpdating } = useUpdateNote({
    mutation: { onSuccess: () => { invalidate(); setEditNote(null); toast({ title: "Note updated" }); } },
  });
  const { mutate: deleteNote } = useDeleteNote({
    mutation: { onSuccess: () => { invalidate(); toast({ title: "Note deleted" }); } },
  });
  const { mutate: summarizeNote, isPending: isSummarizing } = useSummarizeNote({
    mutation: {
      onSuccess: (data, variables) => {
        invalidate();
        setExpandedSummary((prev) => ({ ...prev, [variables.id]: true }));
        toast({ title: "Summary generated" });
      },
    },
  });

  const subjectList = subjects ?? [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Notes</h2>
          <p className="text-muted-foreground">Your study notes, organized by subject.</p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button disabled={subjectList.length === 0}><Plus className="w-4 h-4 mr-2" /> New Note</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>New Note</DialogTitle></DialogHeader>
            <NoteForm
              subjects={subjectList}
              onSubmit={(data) => createNote({ data })}
              isPending={isCreating}
            />
          </DialogContent>
        </Dialog>
      </div>

      <Select value={filterSubject} onValueChange={setFilterSubject}>
        <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Subjects</SelectItem>
          {subjectList.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
        </SelectContent>
      </Select>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
        </div>
      ) : notes && notes.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {notes.map((note) => (
            <Card key={note.id} className="group flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {note.subject && (
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: note.subject.color }} />
                      )}
                      <span className="text-xs text-muted-foreground">{note.subject?.name}</span>
                    </div>
                    <CardTitle className="text-base leading-tight">{note.title}</CardTitle>
                    <CardDescription className="text-xs mt-1">{format(parseISO(note.updatedAt), "MMM d, yyyy")}</CardDescription>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditNote(note)}>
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
                          <AlertDialogTitle>Delete Note?</AlertDialogTitle>
                          <AlertDialogDescription>This will permanently delete "{note.title}".</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteNote({ id: note.id })}>Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col gap-3">
                <p className="text-sm text-muted-foreground line-clamp-3 font-mono">{note.content}</p>
                {note.summary ? (
                  <div className="mt-auto">
                    <button
                      className="w-full flex items-center justify-between text-xs text-primary/70 hover:text-primary transition-colors"
                      onClick={() => setExpandedSummary((prev) => ({ ...prev, [note.id]: !prev[note.id] }))}
                    >
                      <span className="flex items-center gap-1"><Sparkles className="w-3 h-3" /> AI Summary</span>
                      {expandedSummary[note.id] ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                    {expandedSummary[note.id] && (
                      <div className="mt-2 p-3 bg-primary/5 rounded-lg text-xs text-muted-foreground whitespace-pre-wrap border border-primary/10">
                        {note.summary}
                      </div>
                    )}
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-auto text-xs text-primary/60 hover:text-primary w-fit"
                    disabled={isSummarizing}
                    onClick={() => summarizeNote({ id: note.id })}
                  >
                    <Sparkles className="w-3 h-3 mr-1" />
                    {isSummarizing ? "Summarizing..." : "AI Summarize"}
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-xl text-muted-foreground">
          <FileText className="h-16 w-16 mb-4 opacity-20" />
          <h3 className="text-lg font-medium">No notes yet</h3>
          <p className="mt-1 text-sm">Start capturing your class notes.</p>
        </div>
      )}

      <Dialog open={!!editNote} onOpenChange={(o) => !o && setEditNote(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Edit Note</DialogTitle></DialogHeader>
          {editNote && (
            <NoteForm
              subjects={subjectList}
              initial={editNote}
              onSubmit={(data) => updateNote({ id: editNote.id, data })}
              isPending={isUpdating}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
