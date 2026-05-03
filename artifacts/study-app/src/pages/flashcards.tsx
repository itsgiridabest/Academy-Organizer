import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListFlashcards,
  useListSubjects,
  useCreateFlashcard,
  useUpdateFlashcard,
  useDeleteFlashcard,
  useGenerateFlashcards,
  getListFlashcardsQueryKey,
  getListSubjectsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, BookOpen, Sparkles, RotateCcw, ChevronLeft, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const DIFFICULTY_COLORS: Record<string, string> = {
  easy: "bg-green-500/20 text-green-400 border-green-500/30",
  medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  hard: "bg-red-500/20 text-red-400 border-red-500/30",
};

function FlipCard({ front, back, difficulty, onDifficultyChange, onDelete }: {
  front: string;
  back: string;
  difficulty: string;
  onDifficultyChange: (d: string) => void;
  onDelete: () => void;
}) {
  const [flipped, setFlipped] = useState(false);

  return (
    <div className="relative" style={{ perspective: "1000px" }}>
      <div
        className="relative w-full cursor-pointer transition-transform duration-500"
        style={{
          transformStyle: "preserve-3d",
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
          minHeight: "200px",
        }}
        onClick={() => setFlipped(!flipped)}
      >
        <div
          className="absolute inset-0 rounded-xl border bg-card p-6 flex flex-col items-center justify-center text-center"
          style={{ backfaceVisibility: "hidden" }}
        >
          <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">Question</p>
          <p className="font-medium text-lg leading-snug">{front}</p>
          <p className="text-xs text-muted-foreground mt-4">Click to reveal</p>
        </div>
        <div
          className="absolute inset-0 rounded-xl border bg-primary/5 border-primary/20 p-6 flex flex-col items-center justify-center text-center"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
          <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">Answer</p>
          <p className="leading-snug">{back}</p>
        </div>
      </div>
      <div className="flex items-center justify-between mt-3">
        <div className="flex gap-1">
          {["easy", "medium", "hard"].map((d) => (
            <button
              key={d}
              onClick={() => onDifficultyChange(d)}
              className={`text-xs px-2 py-0.5 rounded border transition-all ${difficulty === d ? DIFFICULTY_COLORS[d] : "text-muted-foreground border-transparent hover:border-border"}`}
            >
              {d}
            </button>
          ))}
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Flashcard?</AlertDialogTitle>
              <AlertDialogDescription>This card will be permanently deleted.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={onDelete}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}

function StudyMode({ cards }: { cards: Array<{ id: number; front: string; back: string }> }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  if (cards.length === 0) return null;
  const card = cards[index];
  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <p className="text-sm text-muted-foreground">{index + 1} / {cards.length}</p>
      <div
        className="w-full max-w-lg cursor-pointer"
        style={{ perspective: "1000px" }}
        onClick={() => setFlipped(!flipped)}
      >
        <div
          className="relative w-full transition-transform duration-500"
          style={{ transformStyle: "preserve-3d", transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)", minHeight: "260px" }}
        >
          <div
            className="absolute inset-0 rounded-2xl border-2 bg-card p-10 flex flex-col items-center justify-center text-center"
            style={{ backfaceVisibility: "hidden" }}
          >
            <p className="text-xs text-muted-foreground mb-3 uppercase tracking-wider">Question</p>
            <p className="text-xl font-medium leading-snug">{card.front}</p>
            <p className="text-xs text-muted-foreground mt-6">Click to reveal answer</p>
          </div>
          <div
            className="absolute inset-0 rounded-2xl border-2 border-primary/30 bg-primary/5 p-10 flex flex-col items-center justify-center text-center"
            style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
          >
            <p className="text-xs text-muted-foreground mb-3 uppercase tracking-wider">Answer</p>
            <p className="text-xl leading-snug">{card.back}</p>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" disabled={index === 0} onClick={() => { setIndex(index - 1); setFlipped(false); }}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="icon" onClick={() => { setFlipped(false); }}>
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="icon" disabled={index === cards.length - 1} onClick={() => { setIndex(index + 1); setFlipped(false); }}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export default function Flashcards() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [filterSubject, setFilterSubject] = useState("all");

  const [newFront, setNewFront] = useState("");
  const [newBack, setNewBack] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [newDifficulty, setNewDifficulty] = useState("medium");

  const [genSubject, setGenSubject] = useState("");
  const [genContent, setGenContent] = useState("");
  const [genCount, setGenCount] = useState("5");

  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: flashcards, isLoading } = useListFlashcards({
    params: { subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined },
    query: { queryKey: getListFlashcardsQueryKey({ subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined }) },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListFlashcardsQueryKey() });

  const { mutate: createFlashcard, isPending: isCreating } = useCreateFlashcard({
    mutation: {
      onSuccess: () => {
        invalidate();
        setAddOpen(false);
        setNewFront(""); setNewBack(""); setNewSubject(""); setNewDifficulty("medium");
        toast({ title: "Flashcard added" });
      },
    },
  });
  const { mutate: updateFlashcard } = useUpdateFlashcard({
    mutation: { onSuccess: () => invalidate() },
  });
  const { mutate: deleteFlashcard } = useDeleteFlashcard({
    mutation: { onSuccess: () => { invalidate(); toast({ title: "Flashcard deleted" }); } },
  });
  const { mutate: generateFlashcards, isPending: isGenerating } = useGenerateFlashcards({
    mutation: {
      onSuccess: (data) => {
        invalidate();
        setGenerateOpen(false);
        setGenContent(""); setGenSubject(""); setGenCount("5");
        toast({ title: `Generated ${data.length} flashcards` });
      },
    },
  });

  const subjectList = subjects ?? [];
  const cards = flashcards ?? [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Flashcards</h2>
          <p className="text-muted-foreground">Study smarter with active recall.</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={generateOpen} onOpenChange={setGenerateOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" disabled={subjectList.length === 0}>
                <Sparkles className="w-4 h-4 mr-2" /> AI Generate
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>AI Generate Flashcards</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Subject</Label>
                  <Select value={genSubject} onValueChange={setGenSubject}>
                    <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                    <SelectContent>
                      {subjectList.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Paste your notes or content</Label>
                  <Textarea value={genContent} onChange={(e) => setGenContent(e.target.value)} rows={6} placeholder="Paste chapter notes, definitions, formulas..." className="font-mono text-sm" />
                </div>
                <div className="space-y-2">
                  <Label>Number of cards</Label>
                  <Select value={genCount} onValueChange={setGenCount}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[3, 5, 8, 10, 15].map((n) => <SelectItem key={n} value={String(n)}>{n} cards</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  className="w-full"
                  disabled={!genSubject || !genContent || isGenerating}
                  onClick={() => generateFlashcards({ data: { subjectId: Number(genSubject), content: genContent, count: Number(genCount) } })}
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  {isGenerating ? "Generating..." : "Generate Cards"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button disabled={subjectList.length === 0}><Plus className="w-4 h-4 mr-2" /> Add Card</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Flashcard</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Subject</Label>
                  <Select value={newSubject} onValueChange={setNewSubject}>
                    <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                    <SelectContent>
                      {subjectList.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Question (Front)</Label>
                  <Textarea value={newFront} onChange={(e) => setNewFront(e.target.value)} rows={3} placeholder="What is..." />
                </div>
                <div className="space-y-2">
                  <Label>Answer (Back)</Label>
                  <Textarea value={newBack} onChange={(e) => setNewBack(e.target.value)} rows={3} placeholder="The answer is..." />
                </div>
                <div className="space-y-2">
                  <Label>Difficulty</Label>
                  <Select value={newDifficulty} onValueChange={setNewDifficulty}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="easy">Easy</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="hard">Hard</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  className="w-full"
                  disabled={!newFront || !newBack || !newSubject || isCreating}
                  onClick={() => createFlashcard({ data: { subjectId: Number(newSubject), front: newFront, back: newBack, difficulty: newDifficulty as "easy" | "medium" | "hard" } })}
                >
                  {isCreating ? "Adding..." : "Add Card"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs defaultValue="grid">
        <div className="flex items-center gap-4">
          <Select value={filterSubject} onValueChange={setFilterSubject}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjectList.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <TabsList>
            <TabsTrigger value="grid">Grid</TabsTrigger>
            <TabsTrigger value="study">Study Mode</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="grid" className="mt-6">
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
            </div>
          ) : cards.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {cards.map((card) => (
                <div key={card.id}>
                  <div className="flex items-center gap-2 mb-2">
                    {card.subject && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: card.subject.color }} />}
                    <span className="text-xs text-muted-foreground">{card.subject?.name}</span>
                    <Badge variant="outline" className={`ml-auto text-xs ${DIFFICULTY_COLORS[card.difficulty]}`}>{card.difficulty}</Badge>
                  </div>
                  <FlipCard
                    front={card.front}
                    back={card.back}
                    difficulty={card.difficulty}
                    onDifficultyChange={(d) => updateFlashcard({ id: card.id, data: { difficulty: d as "easy" | "medium" | "hard" } })}
                    onDelete={() => deleteFlashcard({ id: card.id })}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-xl text-muted-foreground">
              <BookOpen className="h-16 w-16 mb-4 opacity-20" />
              <h3 className="text-lg font-medium">No flashcards yet</h3>
              <p className="mt-1 text-sm">Add cards manually or use AI to generate them from your notes.</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="study" className="mt-6">
          {cards.length > 0 ? (
            <StudyMode cards={cards} />
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-xl text-muted-foreground">
              <BookOpen className="h-16 w-16 mb-4 opacity-20" />
              <h3 className="text-lg font-medium">No flashcards to study</h3>
              <p className="mt-1 text-sm">Add some cards first to enter study mode.</p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
