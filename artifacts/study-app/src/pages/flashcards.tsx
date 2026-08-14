import { useState, useRef, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListFlashcards,
  useListSubjects,
  useCreateFlashcard,
  useUpdateFlashcard,
  useDeleteFlashcard,
  useGenerateFlashcards,
  useExamPrep,
  getListFlashcardsQueryKey,
  getListSubjectsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus, Trash2, BookOpen, Sparkles, RotateCcw, ChevronLeft,
  ChevronRight, Layers, GraduationCap, Trophy, Send, CheckCircle2, XCircle, Info,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Stagger, StaggerItem } from "@/components/motion-utils";
import { motion } from "framer-motion";

const DIFFICULTY_CONFIG = {
  easy: { label: "Easy", class: "text-green-400 border-green-500/30 bg-green-500/10" },
  medium: { label: "Medium", class: "text-yellow-400 border-yellow-500/30 bg-yellow-500/10" },
  hard: { label: "Hard", class: "text-red-400 border-red-500/30 bg-red-500/10" },
};

// ─── Flip Card ───────────────────────────────────────────────────────────────
function FlipCard({ front, back, difficulty, subjectColor, onDifficultyChange, onDelete }: {
  front: string; back: string; difficulty: string; subjectColor?: string;
  onDifficultyChange: (d: string) => void; onDelete: () => void;
}) {
  const [flipped, setFlipped] = useState(false);
  return (
    <div className="select-none" style={{ minHeight: 220 }}>
      {/* Card area */}
      <div
        className="cursor-pointer relative rounded-xl border border-border bg-card overflow-hidden"
        style={{ height: 160, perspective: "1000px" }}
        onClick={() => setFlipped(!flipped)}
      >
        <div
          className="absolute inset-0 transition-transform duration-500"
          style={{ transformStyle: "preserve-3d", transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
        >
          {/* Front */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center"
            style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
          >
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 mb-2">Question</p>
            <p className="font-medium text-sm leading-snug">{front}</p>
            <p className="text-[10px] text-muted-foreground/40 mt-3">Tap to flip</p>
          </div>
          {/* Back */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center"
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
              backgroundColor: subjectColor
                ? subjectColor + "12"
                : "color-mix(in srgb, var(--primary) 7%, transparent)",
              borderRadius: "inherit",
            }}
          >
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 mb-2">Answer</p>
            <p className="text-sm leading-snug">{back}</p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between mt-2 px-0.5">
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

// ─── Study Mode (Spaced Repetition) ──────────────────────────────────────────
type StudyCard = { id: number; front: string; back: string; difficulty: string; subject?: { color: string } | null };

function StudyMode({ cards, onUpdateCard }: {
  cards: StudyCard[];
  onUpdateCard: (id: number, data: { difficulty: "easy" | "medium" | "hard"; lastReviewed: string }) => void;
}) {
  // Sort: hard first, then medium, then easy; break ties by least recently reviewed
  const sortedInitial = [...cards].sort((a, b) => {
    const order = { hard: 0, medium: 1, easy: 2 };
    const da = order[a.difficulty as keyof typeof order] ?? 1;
    const db = order[b.difficulty as keyof typeof order] ?? 1;
    return da !== db ? da - db : 0;
  });

  const [queue, setQueue] = useState<StudyCard[]>(sortedInitial);
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionStats, setSessionStats] = useState({ got: 0, missed: 0 });
  const [done, setDone] = useState(false);
  const [animDir, setAnimDir] = useState<"got" | "missed" | null>(null);

  const card = queue[pos];
  const color = card?.subject?.color;
  const total = queue.length;
  const reviewed = pos;

  const advance = (result: "got" | "missed") => {
    if (!card || animDir) return;
    setAnimDir(result);

    const easeUp: Record<string, "easy" | "medium" | "hard"> = { hard: "medium", medium: "easy", easy: "easy" };
    const easeDown: Record<string, "easy" | "medium" | "hard"> = { easy: "medium", medium: "hard", hard: "hard" };
    const newDifficulty = result === "got" ? easeUp[card.difficulty] : easeDown[card.difficulty];

    onUpdateCard(card.id, { difficulty: newDifficulty, lastReviewed: new Date().toISOString() });

    setSessionStats((s) => result === "got" ? { ...s, got: s.got + 1 } : { ...s, missed: s.missed + 1 });

    setTimeout(() => {
      setAnimDir(null);
      setFlipped(false);
      if (result === "missed") {
        // Re-queue the missed card at the end. The index stays put so the next
        // card slides in; if the last card was missed it is reviewed again.
        setQueue((q) => {
          const next = [...q];
          const [missed] = next.splice(pos, 1);
          next.push({ ...missed, difficulty: newDifficulty });
          return next;
        });
      } else if (pos + 1 >= queue.length) {
        setDone(true);
      } else {
        setPos((p) => p + 1);
      }
    }, 300);
  };

  const restart = () => {
    setQueue(sortedInitial);
    setPos(0);
    setFlipped(false);
    setSessionStats({ got: 0, missed: 0 });
    setDone(false);
    setAnimDir(null);
  };

  if (done) {
    const total2 = sessionStats.got + sessionStats.missed;
    const pct = total2 > 0 ? Math.round((sessionStats.got / total2) * 100) : 0;
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="flex flex-col items-center justify-center py-16 gap-6 text-center"
      >
        <div className="w-24 h-24 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-4xl">
          {pct >= 80 ? "🏆" : pct >= 60 ? "💪" : "📚"}
        </div>
        <div>
          <h3 className="text-2xl font-bold">Session Complete!</h3>
          <p className="text-muted-foreground mt-1">{pct >= 80 ? "Great work — you've got this!" : pct >= 60 ? "Good progress! Keep reviewing the harder ones." : "Keep going — repetition is the key!"}</p>
        </div>
        <div className="flex gap-6">
          <div className="text-center">
            <p className="text-3xl font-bold text-green-400">{sessionStats.got}</p>
            <p className="text-xs text-muted-foreground mt-1">Got it</p>
          </div>
          <div className="text-center">
            <p className="text-3xl font-bold text-red-400">{sessionStats.missed}</p>
            <p className="text-xs text-muted-foreground mt-1">Missed</p>
          </div>
          <div className="text-center">
            <p className="text-3xl font-bold text-primary">{pct}%</p>
            <p className="text-xs text-muted-foreground mt-1">Accuracy</p>
          </div>
        </div>
        <Button size="lg" onClick={restart} className="gap-2"><RotateCcw className="w-4 h-4" /> Study Again</Button>
      </motion.div>
    );
  }

  if (!card) return null;

  return (
    <div className="flex flex-col items-center gap-6 py-8">
      {/* Progress + stats */}
      <div className="w-full max-w-lg space-y-2">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Card {Math.min(pos + 1, total)} of {total}</span>
          <div className="flex gap-3">
            <span className="text-green-400">✓ {sessionStats.got}</span>
            <span className="text-red-400">✗ {sessionStats.missed}</span>
          </div>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${(reviewed / total) * 100}%` }} />
        </div>
        <div className="flex gap-1 flex-wrap">
          {queue.map((c, i) => (
            <div key={`${c.id}-${i}`} className={cn(
              "h-1 flex-1 rounded-full transition-all",
              i < pos ? "bg-green-500/50" : i === pos ? "bg-primary" :
              c.difficulty === "hard" ? "bg-red-500/30" : c.difficulty === "medium" ? "bg-yellow-500/20" : "bg-muted/50"
            )} />
          ))}
        </div>
      </div>

      {/* Card */}
      <div
        className={cn(
          "w-full max-w-lg cursor-pointer select-none transition-all duration-300",
          animDir === "got" ? "opacity-0 translate-x-8" : animDir === "missed" ? "opacity-0 -translate-x-8" : "opacity-100 translate-x-0"
        )}
        style={{ perspective: "1000px" }}
        onClick={() => !flipped && setFlipped(true)}
      >
        <div
          className="relative transition-transform duration-500"
          style={{ transformStyle: "preserve-3d", transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)", minHeight: 260 }}
        >
          <div
            className="absolute inset-0 rounded-2xl border-2 border-border bg-card flex flex-col items-center justify-center p-10 text-center"
            style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
          >
            <div className="flex items-center gap-2 mb-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/50">Question</p>
              <span className={cn("text-[9px] px-1.5 py-0.5 rounded font-semibold uppercase",
                card.difficulty === "hard" ? "bg-red-500/15 text-red-400" :
                card.difficulty === "medium" ? "bg-yellow-500/15 text-yellow-400" : "bg-green-500/15 text-green-400"
              )}>{card.difficulty}</span>
            </div>
            <p className="text-xl font-medium leading-snug">{card.front}</p>
            <p className="text-xs text-muted-foreground/40 mt-6">Tap to reveal answer</p>
          </div>
          <div
            className="absolute inset-0 rounded-2xl flex flex-col items-center justify-center p-10 text-center border-2"
            style={{
              backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
              backgroundColor: color
                ? color + "10"
                : "color-mix(in srgb, var(--primary) 8%, transparent)",
              borderColor: color
                ? color + "40"
                : "color-mix(in srgb, var(--primary) 30%, transparent)",
            }}
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/50 mb-4">Answer</p>
            <p className="text-xl leading-snug">{card.back}</p>
          </div>
        </div>
      </div>

      {/* Spaced repetition buttons */}
      {flipped ? (
        <div className="flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <p className="text-xs text-muted-foreground mr-1">How did you do?</p>
          <Button
            variant="outline"
            size="lg"
            className="gap-2 border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300"
            onClick={() => advance("missed")}
          >
            <XCircle className="h-4 w-4" /> Missed
          </Button>
          <Button
            size="lg"
            className="gap-2 bg-green-600 hover:bg-green-500 text-white"
            onClick={() => advance("got")}
          >
            <CheckCircle2 className="h-4 w-4" /> Got it!
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="h-10 w-10" onClick={restart}>
            <RotateCcw className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="lg" onClick={() => setFlipped(true)}>
            Reveal Answer
          </Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground/50">
        {card.difficulty === "hard" ? "🔴 Hard cards come back around if missed" : card.difficulty === "medium" ? "🟡 Medium difficulty" : "🟢 You've got this one down!"}
      </p>
    </div>
  );
}

// ─── Exam Mode ───────────────────────────────────────────────────────────────
type ExamMessage = {
  role: "user" | "assistant";
  content: string;
  isCorrect?: boolean | null;
  feedback?: string | null;
};

function ExamMode({
  subjects,
}: {
  subjects: Array<{ id: number; name: string; color: string }>;
}) {
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [started, setStarted] = useState(false);
  const [messages, setMessages] = useState<ExamMessage[]>([]);
  const [input, setInput] = useState("");
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { mutate: sendExam, isPending } = useExamPrep({
    mutation: {
      onSuccess: (data, variables) => {
        const userMsg: ExamMessage = { role: "user", content: variables.data.message };
        const aiMsg: ExamMessage = {
          role: "assistant",
          content: data.reply,
          isCorrect: data.isCorrect ?? null,
          feedback: data.feedback ?? null,
        };
        setMessages((prev) => {
          const next = [...prev, userMsg, aiMsg];
          return next;
        });
        if (data.isCorrect === true) setScore((s) => ({ correct: s.correct + 1, total: s.total + 1 }));
        else if (data.isCorrect === false) setScore((s) => ({ ...s, total: s.total + 1 }));
        setInput("");
        setTimeout(() => inputRef.current?.focus(), 100);
      },
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isPending]);

  const startExam = () => {
    if (!selectedSubject) return;
    setStarted(true);
    setMessages([]);
    setScore({ correct: 0, total: 0 });
    sendExam({
      data: { subjectId: Number(selectedSubject), message: "Start the quiz. Ask me the first question.", history: [] },
    });
  };

  const handleSend = () => {
    if (!input.trim() || isPending || !selectedSubject) return;
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    sendExam({ data: { subjectId: Number(selectedSubject), message: input.trim(), history } });
  };

  const reset = () => {
    setStarted(false);
    setMessages([]);
    setScore({ correct: 0, total: 0 });
    setInput("");
  };

  const pct = score.total > 0 ? Math.round((score.correct / score.total) * 100) : null;
  const selectedSubjectObj = subjects.find((s) => String(s.id) === selectedSubject);

  if (!started) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center max-w-md mx-auto gap-6">
        <div className="relative">
          <div className="relative w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center shadow-sm">
            <GraduationCap className="h-10 w-10 text-primary/70" />
          </div>
        </div>
        <div>
          <h3 className="text-2xl font-bold">AI Exam Prep</h3>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed max-w-sm">
            The AI will quiz you on your flashcards one by one, evaluate your answers, and focus on your weak spots. Pick a subject to begin.
          </p>
        </div>
        <div className="w-full max-w-xs space-y-3">
          <Select value={selectedSubject} onValueChange={setSelectedSubject}>
            <SelectTrigger className="h-11">
              <SelectValue placeholder="Choose a subject to be tested on" />
            </SelectTrigger>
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
          <Button className="w-full h-11 gap-2" disabled={!selectedSubject} onClick={startExam}>
            <GraduationCap className="w-4 h-4" /> Start Exam
          </Button>
        </div>
        <div className="flex gap-4 text-xs text-muted-foreground">
          {[
            { icon: "🧠", text: "Adapts to your weaknesses" },
            { icon: "✓", text: "Instant AI feedback" },
            { icon: "📊", text: "Live score tracking" },
          ].map((item) => (
            <div key={item.text} className="flex flex-col items-center gap-1">
              <span className="text-base">{item.icon}</span>
              <span>{item.text}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4" style={{ height: "calc(100vh - 280px)", minHeight: 400 }}>
      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          {selectedSubjectObj && (
            <span className="flex items-center gap-2 text-sm font-medium">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: selectedSubjectObj.color }} />
              {selectedSubjectObj.name} Exam
            </span>
          )}
          {score.total > 0 && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-green-500/10 border border-green-500/20 rounded-lg px-2.5 py-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                <span className="text-xs font-mono font-semibold text-green-400">{score.correct}</span>
              </div>
              <div className="flex items-center gap-1.5 bg-red-500/10 border border-red-500/20 rounded-lg px-2.5 py-1">
                <XCircle className="w-3.5 h-3.5 text-red-400" />
                <span className="text-xs font-mono font-semibold text-red-400">{score.total - score.correct}</span>
              </div>
              {pct !== null && (
                <span className="text-xs font-mono font-bold text-primary">{pct}%</span>
              )}
            </div>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={reset} className="gap-1.5 text-muted-foreground">
          <RotateCcw className="w-3.5 h-3.5" /> New Session
        </Button>
      </div>

      {/* Score bar */}
      {score.total > 0 && (
        <div className="h-1.5 bg-muted rounded-full overflow-hidden flex-shrink-0">
          <div
            className="h-full bg-green-500 rounded-full transition-all duration-500"
            style={{ width: `${(score.correct / score.total) * 100}%` }}
          />
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto rounded-2xl border border-border/60 bg-card/40 p-4 space-y-4 min-h-0">
        {messages.map((msg, i) => (
          <div key={i} className={cn("flex gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300", msg.role === "user" ? "flex-row-reverse" : "flex-row")}>
            <div className={cn(
              "w-7 h-7 rounded-xl flex-shrink-0 flex items-center justify-center text-xs font-bold",
              msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-primary/10 border border-primary/20 text-primary"
            )}>
              {msg.role === "user" ? "U" : "AI"}
            </div>
            <div className="max-w-[78%] space-y-1">
              <div className={cn(
                "rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                msg.role === "user"
                  ? "bg-primary text-primary-foreground rounded-tr-sm"
                  : "bg-muted/80 border border-border/40 rounded-tl-sm"
              )}>
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
              {/* Correctness badge on AI messages */}
              {msg.role === "assistant" && msg.isCorrect !== null && msg.isCorrect !== undefined && i > 0 && (
                <div className={cn(
                  "flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg w-fit",
                  msg.isCorrect
                    ? "bg-green-500/10 text-green-400 border border-green-500/20"
                    : "bg-red-500/10 text-red-400 border border-red-500/20"
                )}>
                  {msg.isCorrect
                    ? <><CheckCircle2 className="w-3 h-3" /> Correct!</>
                    : <><XCircle className="w-3 h-3" /> Incorrect</>}
                </div>
              )}
            </div>
          </div>
        ))}

        {isPending && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">AI</div>
            <div className="bg-muted/80 border border-border/40 rounded-2xl rounded-tl-sm px-4 py-3">
              <div className="flex gap-1.5 items-center">
                {[0, 1, 2].map((j) => (
                  <div key={j} className="w-1.5 h-1.5 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: `${j * 0.18}s`, animationDuration: "0.8s" }} />
                ))}
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="flex gap-2 items-end flex-shrink-0">
        <Textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your answer..."
          rows={1}
          disabled={isPending}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
          className="resize-none min-h-[42px] max-h-24 py-2.5 overflow-y-auto"
          style={{ fieldSizing: "content" } as React.CSSProperties}
        />
        <Button size="icon" className="h-10 w-10 flex-shrink-0" disabled={!input.trim() || isPending} onClick={handleSend}>
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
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
  const { data: flashcards, isLoading } = useListFlashcards(
    { subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined },
    { query: { queryKey: getListFlashcardsQueryKey({ subjectId: filterSubject !== "all" ? Number(filterSubject) : undefined }) } }
  );

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListFlashcardsQueryKey() });

  const { mutate: createFlashcard, isPending: isCreating } = useCreateFlashcard({
    mutation: { onSuccess: () => { invalidate(); setAddOpen(false); setNewFront(""); setNewBack(""); setNewSubject(""); setNewDifficulty("medium"); toast({ title: "Flashcard added" }); } },
  });
  const { mutate: updateFlashcard } = useUpdateFlashcard({ mutation: { onSuccess: () => invalidate() } });
  const { mutate: deleteFlashcard } = useDeleteFlashcard({ mutation: { onSuccess: () => { invalidate(); toast({ title: "Flashcard deleted" }); } } });
  const { mutate: generateFlashcards, isPending: isGenerating } = useGenerateFlashcards({
    mutation: { onSuccess: (data) => { invalidate(); setGenerateOpen(false); setGenContent(""); setGenSubject(""); setGenCount("5"); toast({ title: `Generated ${data.length} flashcards` }); } },
  });

  const subjectList = subjects ?? [];
  const cards = flashcards ?? [];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">Flashcards</h2>
          <p className="text-muted-foreground mt-1">Study smarter with active recall and AI quizzing.</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={generateOpen} onOpenChange={setGenerateOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" disabled={!subjectList.length} className="gap-2">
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
                  <Textarea value={genContent} onChange={(e) => setGenContent(e.target.value)} rows={7} placeholder="Paste chapter notes, definitions, formulas..." className="font-mono text-sm resize-none" />
                </div>
                <div className="space-y-2">
                  <Label>Number of cards</Label>
                  <Select value={genCount} onValueChange={setGenCount}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[3, 5, 8, 10, 15].map((n) => (<SelectItem key={n} value={String(n)}>{n} cards</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <Button className="w-full gap-2" disabled={!genSubject || !genContent || isGenerating} onClick={() => generateFlashcards({ data: { subjectId: Number(genSubject), content: genContent, count: Number(genCount) } })}>
                  <Sparkles className="w-4 h-4" />
                  {isGenerating ? "Generating..." : "Generate Cards"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button disabled={!subjectList.length} className="gap-2"><Plus className="w-4 h-4" /> Add Card</Button>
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
                  <Textarea value={newFront} onChange={(e) => setNewFront(e.target.value)} rows={2} placeholder="What is..." className="resize-none" />
                </div>
                <div className="space-y-2">
                  <Label>Answer (Back)</Label>
                  <Textarea value={newBack} onChange={(e) => setNewBack(e.target.value)} rows={2} placeholder="The answer is..." className="resize-none" />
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
                <Button className="w-full" disabled={!newFront || !newBack || !newSubject || isCreating} onClick={() => createFlashcard({ data: { subjectId: Number(newSubject), front: newFront, back: newBack, difficulty: newDifficulty as "easy" | "medium" | "hard" } })}>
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
            <TabsTrigger value="exam" className="gap-1.5">
              <GraduationCap className="w-3.5 h-3.5" /> Exam Mode
              <span className="ml-1 text-[9px] bg-primary/20 text-primary px-1.5 py-0.5 rounded-full font-semibold">AI</span>
            </TabsTrigger>
          </TabsList>
          {cards.length > 0 && <span className="text-sm text-muted-foreground">{cards.length} card{cards.length !== 1 ? "s" : ""}</span>}
        </div>

        {/* Grid Tab */}
        <TabsContent value="grid" className="mt-6">
          {isLoading ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)}
            </div>
          ) : cards.length > 0 ? (
            <Stagger className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {cards.map((card) => (
                <StaggerItem key={card.id}>
                  <div className="flex items-center gap-2 mb-2">
                    {card.subject && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: card.subject.color }} />}
                    <span className="text-xs text-muted-foreground truncate">{card.subject?.name}</span>
                    <Badge variant="outline" className={cn("ml-auto text-[10px]", DIFFICULTY_CONFIG[card.difficulty as keyof typeof DIFFICULTY_CONFIG]?.class ?? "")}>
                      {card.difficulty}
                    </Badge>
                  </div>
                  <FlipCard
                    front={card.front}
                    back={card.back}
                    difficulty={card.difficulty}
                    subjectColor={card.subject?.color}
                    onDifficultyChange={(d) => updateFlashcard({ id: card.id, data: { difficulty: d as "easy" | "medium" | "hard" } })}
                    onDelete={() => deleteFlashcard({ id: card.id })}
                  />
                </StaggerItem>
              ))}
            </Stagger>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed border-border/50 rounded-2xl text-muted-foreground">
              <BookOpen className="h-16 w-16 mb-4 opacity-15" />
              <h3 className="text-lg font-medium">No flashcards yet</h3>
              <p className="mt-1 text-sm max-w-xs">Add cards manually or paste notes and let AI generate them for you.</p>
            </div>
          )}
        </TabsContent>

        {/* Study Mode Tab */}
        <TabsContent value="study" className="mt-6">
          {cards.length > 0 ? <StudyMode cards={cards} onUpdateCard={(id, data) => updateFlashcard({ id, data })} /> : (
            <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed border-border/50 rounded-2xl text-muted-foreground">
              <BookOpen className="h-16 w-16 mb-4 opacity-15" />
              <h3 className="text-lg font-medium">No cards to study</h3>
            </div>
          )}
        </TabsContent>

        {/* Exam Mode Tab */}
        <TabsContent value="exam" className="mt-6">
          {subjectList.length > 0 ? (
            <ExamMode subjects={subjectList} />
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed border-border/50 rounded-2xl text-muted-foreground">
              <GraduationCap className="h-16 w-16 mb-4 opacity-15" />
              <h3 className="text-lg font-medium">Add subjects first</h3>
              <p className="mt-1 text-sm">You need at least one subject with flashcards to use Exam Mode.</p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
