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
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, BookOpen, Sparkles, RotateCcw, ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const DIFFICULTY_CONFIG = {
  easy: { label: "Easy", class: "text-green-400 border-green-500/30 bg-green-500/10" },
  medium: { label: "Medium", class: "text-yellow-400 border-yellow-500/30 bg-yellow-500/10" },
  hard: { label: "Hard", class: "text-red-400 border-red-500/30 bg-red-500/10" },
};

function FlipCard({
  front, back, difficulty, subjectColor, onDifficultyChange, onDelete,
}: {
  front: string; back: string; difficulty: string; subjectColor?: string;
  onDifficultyChange: (d: string) => void; onDelete: () => void;
}) {
  const [flipped, setFlipped] = useState(false);

  return (
    <div className="flip-card select-none">
      <div
        className={cn("flip-card-inner cursor-pointer", flipped && "flipped")}
        onClick={() => setFlipped(!flipped)}
        style={{ minHeight: "160px" }}
      >
        {/* Front */}
        <div className="flip-card-front absolute inset-0 rounded-xl border border-border bg-card flex flex-col items-center justify-center p-5 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 mb-3">Question</p>
          <p className="font-medium leading-snug">{front}</p>
          <p className="text-[10px] text-muted-foreground/40 mt-4">Tap to flip</p>
        </div>
        {/* Back */}
        <div
          className="flip-card-back absolute inset-0 rounded-xl border flex flex-col items-center justify-center p-5 text-center"
          style={{
            backgroundColor: subjectColor ? subjectColor + "0f" : "hsl(239 84% 67% / 0.06)",
            borderColor: subjectColor ? subjectColor + "33" : "hsl(239 84% 67% / 0.2)",
          }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 mb-3">Answer</p>
          <p className="leading-snug">{back}</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between mt-2 px-1" style={{ marginTop: "168px" }}>
        <div className="flex gap-1">
          {(["easy", "medium", "hard"] as const).map((d) => (
            <button
              key={d}
              onClick={() => onDifficultyChange(d)}
              className={cn(
                "text-[10px] px-2 py-0.5 rounded-md border transition-all",
                difficulty === d
                  ? DIFFICULTY_CONFIG[d].class
                  : "text-muted-foreground/40 border-transparent hover:border-border hover:text-muted-foreground"
              )}
            >
              {DIFFICULTY_CONFIG[d].label}
            </button>
          ))}
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground/30 hover:text-destructive">
              <Trash2 className="h-3 w-3" />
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

function StudyMode({ cards }: { cards: Array<{ id: number; front: string; back: string; subject?: { color: string } | null }> }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  if (cards.length === 0) return null;
  const card = cards[index];
  const color = card.subject?.color;

  const go = (dir: -1 | 1) => {
    setIndex((i) => i + dir);
    setFlipped(false);
  };

  return (
    <div className="flex flex-col items-center gap-8 py-8">
      {/* Progress bar */}
      <div className="w-full max-w-lg">
        <div className="flex justify-between text-xs text-muted-foreground mb-2">
          <span>Card {index + 1} of {cards.length}</span>
          <span>{Math.round(((index + 1) / cards.length) * 100)}%</span>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-300"
            style={{ width: `${((index + 1) / cards.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Card */}
      <div
        className="flip-card w-full max-w-lg cursor-pointer select-none"
        style={{ perspective: "1000px" }}
        onClick={() => setFlipped(!flipped)}
      >
        <div
          className={cn("flip-card-inner transition-transform duration-500", flipped && "flipped")}
          style={{ minHeight: "280px", transformStyle: "preserve-3d" }}
        >
          <div
            className="flip-card-front absolute inset-0 rounded-2xl border-2 border-border bg-card flex flex-col items-center justify-center p-10 text-center"
            style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/50 mb-4">Question</p>
            <p className="text-xl font-medium leading-snug">{card.front}</p>
            <p className="text-xs text-muted-foreground/40 mt-6">Tap to reveal</p>
          </div>
          <div
            className="flip-card-back absolute inset-0 rounded-2xl flex flex-col items-center justify-center p-10 text-center border-2"
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
              backgroundColor: color ? color + "10" : "hsl(239 84% 67% / 0.08)",
              borderColor: color ? color + "40" : "hsl(239 84% 67% / 0.3)",
            }}
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/50 mb-4">Answer</p>
            <p className="text-xl leading-snug">{card.back}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center gap-3">
        <Button variant="outline" size="lg" disabled={index === 0} onClick={() => go(-1)} className="gap-2">
          <ChevronLeft className="h-4 w-4" /> Prev
        </Button>
        <Button variant="ghost" size="icon" className="h-10 w-10" onClick={() => setFlipped(false)}>
          <RotateCcw className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="lg" disabled={index === cards.length - 1} onClick={() => go(1)} className="gap-2">
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {index === cards.length - 1 && (
        <div className="text-center animate-in fade-in duration-500">
          <p className="text-sm font-medium text-primary">You've reviewed all cards!</p>
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => { setIndex(0); setFlipped(false); }}>
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Start over
          </Button>
        </div>
      )}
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
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-4xl font-bold tracking-tight">Flashcards</h2>
          <p className="text-muted-foreground mt-1">Study smarter with active recall.</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={generateOpen} onOpenChange={setGenerateOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" disabled={subjectList.length === 0} className="gap-2">
                <Sparkles className="w-4 h-4" /> AI Generate
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>AI Generate Flashcards</DialogTitle></DialogHeader>
              <div className="space-y-4 pt-1">
                <div className="space-y-2">
                  <Label>Subject</Label>
                  <Select value={genSubject} onValueChange={setGenSubject}>
                    <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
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
                <div className="space-y-2">
                  <Label>Paste your notes or content</Label>
                  <Textarea
                    value={genContent}
                    onChange={(e) => setGenContent(e.target.value)}
                    rows={7}
                    placeholder="Paste chapter notes, definitions, formulas, or anything you want to study..."
                    className="font-mono text-sm resize-none"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Number of cards</Label>
                  <Select value={genCount} onValueChange={setGenCount}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[3, 5, 8, 10, 15].map((n) => (
                        <SelectItem key={n} value={String(n)}>{n} cards</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  className="w-full gap-2"
                  disabled={!genSubject || !genContent || isGenerating}
                  onClick={() => generateFlashcards({ data: { subjectId: Number(genSubject), content: genContent, count: Number(genCount) } })}
                >
                  <Sparkles className="w-4 h-4" />
                  {isGenerating ? "Generating..." : "Generate Cards"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button disabled={subjectList.length === 0} className="gap-2">
                <Plus className="w-4 h-4" /> Add Card
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Flashcard</DialogTitle></DialogHeader>
              <div className="space-y-4 pt-1">
                <div className="space-y-2">
                  <Label>Subject</Label>
                  <Select value={newSubject} onValueChange={setNewSubject}>
                    <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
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
                <div className="space-y-2">
                  <Label>Question (Front)</Label>
                  <Textarea value={newFront} onChange={(e) => setNewFront(e.target.value)} rows={3} placeholder="What is..." className="resize-none" />
                </div>
                <div className="space-y-2">
                  <Label>Answer (Back)</Label>
                  <Textarea value={newBack} onChange={(e) => setNewBack(e.target.value)} rows={3} placeholder="The answer is..." className="resize-none" />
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
        <div className="flex items-center gap-4 flex-wrap">
          <Select value={filterSubject} onValueChange={setFilterSubject}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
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
          <TabsList>
            <TabsTrigger value="grid" className="gap-1.5"><Layers className="w-3.5 h-3.5" /> Grid</TabsTrigger>
            <TabsTrigger value="study" className="gap-1.5"><BookOpen className="w-3.5 h-3.5" /> Study Mode</TabsTrigger>
          </TabsList>
          {cards.length > 0 && (
            <span className="text-sm text-muted-foreground">{cards.length} card{cards.length !== 1 ? "s" : ""}</span>
          )}
        </div>

        <TabsContent value="grid" className="mt-6">
          {isLoading ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-52 rounded-xl" />)}
            </div>
          ) : cards.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {cards.map((card) => (
                <div key={card.id} className="relative" style={{ minHeight: "220px" }}>
                  <div className="flex items-center gap-2 mb-2">
                    {card.subject && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: card.subject.color }} />}
                    <span className="text-xs text-muted-foreground truncate">{card.subject?.name}</span>
                    <Badge variant="outline" className={cn("ml-auto text-[10px]", DIFFICULTY_CONFIG[card.difficulty as keyof typeof DIFFICULTY_CONFIG]?.class ?? "")}>
                      {card.difficulty}
                    </Badge>
                  </div>
                  <div className="absolute top-6 left-0 right-0 bottom-0">
                    <FlipCard
                      front={card.front}
                      back={card.back}
                      difficulty={card.difficulty}
                      subjectColor={card.subject?.color}
                      onDifficultyChange={(d) => updateFlashcard({ id: card.id, data: { difficulty: d as "easy" | "medium" | "hard" } })}
                      onDelete={() => deleteFlashcard({ id: card.id })}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed border-border/50 rounded-2xl text-muted-foreground">
              <BookOpen className="h-16 w-16 mb-4 opacity-15" />
              <h3 className="text-lg font-medium">No flashcards yet</h3>
              <p className="mt-1 text-sm max-w-xs">Add cards manually or paste notes and let AI generate them for you.</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="study" className="mt-6">
          {cards.length > 0 ? (
            <StudyMode cards={cards} />
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed border-border/50 rounded-2xl text-muted-foreground">
              <BookOpen className="h-16 w-16 mb-4 opacity-15" />
              <h3 className="text-lg font-medium">No cards to study</h3>
              <p className="mt-1 text-sm">Add some flashcards first to enter study mode.</p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
