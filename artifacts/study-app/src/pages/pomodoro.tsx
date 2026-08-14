import { useState, useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListSubjects,
  useCreateStudySession,
  getListSubjectsQueryKey,
  getListStudySessionsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetStudyStatsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Play, Pause, RotateCcw, Coffee, Brain, SkipForward } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ConfettiBurst } from "@/components/motion-utils";

type Mode = "focus" | "short" | "long";

const MODE_CONFIG: Record<Mode, { label: string; minutes: number; color: string; icon: React.ElementType }> = {
  focus: { label: "Focus", minutes: 25, color: "#C15F3C", icon: Brain },
  short: { label: "Short Break", minutes: 5, color: "#1C6BBB", icon: Coffee },
  long: { label: "Long Break", minutes: 15, color: "#D97706", icon: Coffee },
};

const RADIUS = 100;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function CircleTimer({
  progress, color, timeLeft, isRunning,
}: {
  progress: number; color: string; timeLeft: number; isRunning: boolean;
}) {
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const dashOffset = CIRCUMFERENCE * (1 - progress);

  return (
    <div className="relative flex items-center justify-center" style={{ width: 260, height: 260 }}>
      <svg width="260" height="260" className="-rotate-90">
        <circle cx="130" cy="130" r={RADIUS} strokeWidth="8" stroke="var(--muted)" fill="none" />
        <circle
          cx="130" cy="130" r={RADIUS}
          strokeWidth="8"
          stroke={color}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 0.5s ease, stroke 0.5s ease", filter: `drop-shadow(0 0 8px ${color}60)` }}
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span
          className={cn(
            "font-mono font-bold tabular-nums transition-all duration-300",
            isRunning ? "text-6xl" : "text-5xl text-muted-foreground"
          )}
          style={{ color: isRunning ? color : undefined }}
        >
          {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
}

const TIPS = [
  "Silence your phone and close unnecessary tabs.",
  "One task at a time — depth beats breadth.",
  "Every minute of focus is a minute of growth.",
  "The goal is progress, not perfection.",
  "Stay hydrated — drink water during breaks.",
  "Deep work compounds. Keep going.",
  "Review what you learned in the last session.",
];

export default function Pomodoro() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [mode, setMode] = useState<Mode>("focus");
  const [timeLeft, setTimeLeft] = useState(MODE_CONFIG.focus.minutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [subjectId, setSubjectId] = useState("none");
  const [sessionsCompleted, setSessionsCompleted] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [tipIndex] = useState(() => Math.floor(Math.random() * TIPS.length));
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });

  const { mutate: logSession } = useCreateStudySession({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListStudySessionsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetStudyStatsQueryKey() });
      },
    },
  });

  const total = MODE_CONFIG[mode].minutes * 60;
  const progress = 1 - timeLeft / total;
  const color = MODE_CONFIG[mode].color;
  const Icon = MODE_CONFIG[mode].icon;

  const switchMode = useCallback((m: Mode) => {
    setMode(m);
    setTimeLeft(MODE_CONFIG[m].minutes * 60);
    setIsRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
  }, []);

  const handleComplete = useCallback(() => {
    setIsRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);

    if (mode === "focus") {
      const newCount = sessionsCompleted + 1;
      setSessionsCompleted(newCount);
      setCelebrateKey((k) => k + 1);

      if (subjectId && subjectId !== "none") {
        logSession({
          data: {
            subjectId: Number(subjectId),
            durationMinutes: MODE_CONFIG.focus.minutes,
            notes: `Pomodoro session #${newCount}`,
          },
        });
      }

      toast({
        title: `Session complete! 🎉`,
        description: newCount % 4 === 0
          ? "4 sessions done — take a long break!"
          : "Nice work — take a short break.",
      });

      switchMode(newCount % 4 === 0 ? "long" : "short");
    } else {
      toast({ title: "Break over!", description: "Ready for another focus session?" });
      switchMode("focus");
    }
  }, [mode, sessionsCompleted, subjectId, logSession, switchMode, toast]);

  useEffect(() => {
    if (!isRunning) return;
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning]);

  // Complete the session once the countdown hits zero. This lives in its own
  // effect so completion side effects (logging, toasts, mode switch) never run
  // inside a setState updater, which React may invoke more than once.
  useEffect(() => {
    if (isRunning && timeLeft === 0) {
      handleComplete();
    }
  }, [isRunning, timeLeft, handleComplete]);

  const toggle = () => setIsRunning((r) => !r);
  const reset = () => {
    setIsRunning(false);
    setTimeLeft(MODE_CONFIG[mode].minutes * 60);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  return (
    <div className="space-y-8 max-w-xl mx-auto">
      <ConfettiBurst fireKey={celebrateKey} />
      <div className="text-center">
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">Pomodoro Timer</h2>
        <p className="text-muted-foreground mt-1">Stay in the zone. 25 minutes of deep focus.</p>
      </div>

      {/* Mode tabs */}
      <div className="flex justify-center gap-2">
        {(["focus", "short", "long"] as Mode[]).map((m) => (
          <button
            key={m}
            onClick={() => switchMode(m)}
            className={cn(
              "px-4 py-1.5 rounded-full text-sm font-medium transition-all",
              mode === m
                ? "text-white"
                : "text-muted-foreground hover:text-foreground"
            )}
            style={mode === m ? { backgroundColor: MODE_CONFIG[m].color } : {}}
          >
            {MODE_CONFIG[m].label}
          </button>
        ))}
      </div>

      {/* Main timer */}
      <Card className="overflow-hidden">
        <CardContent className="flex flex-col items-center gap-8 py-10">
          <CircleTimer progress={progress} color={color} timeLeft={timeLeft} isRunning={isRunning} />

          {/* Controls */}
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="h-11 w-11" onClick={reset} title="Reset">
              <RotateCcw className="h-4 w-4" />
            </Button>
            <button
              onClick={toggle}
              className="relative w-16 h-16 rounded-full text-white font-bold text-lg shadow-lg transition-all hover:scale-105 active:scale-95 flex items-center justify-center"
              style={{
                backgroundColor: color,
                boxShadow: `0 0 24px -4px ${color}80`,
              }}
            >
              {isRunning ? <Pause className="h-7 w-7 fill-white" /> : <Play className="h-7 w-7 fill-white ml-1" />}
            </button>
            <Button variant="ghost" size="icon" className="h-11 w-11" onClick={handleComplete} title="Skip">
              <SkipForward className="h-4 w-4" />
            </Button>
          </div>

          {/* Subject selector */}
          <div className="w-full max-w-xs space-y-2">
            <p className="text-xs text-center text-muted-foreground">Log sessions to subject</p>
            <Select value={subjectId} onValueChange={setSubjectId}>
              <SelectTrigger>
                <SelectValue placeholder="No subject" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No subject (don't log)</SelectItem>
                {(subjects ?? []).map((s) => (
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
        </CardContent>
      </Card>

      {/* Session counter */}
      {sessionsCompleted > 0 && (
        <div className="flex justify-center gap-2">
          {Array.from({ length: Math.max(sessionsCompleted, 4) }).map((_, i) => (
            <div
              key={i}
              className="w-3 h-3 rounded-full transition-all"
              style={{
                backgroundColor: i < sessionsCompleted ? color : "var(--muted)",
                boxShadow: i < sessionsCompleted ? `0 0 8px ${color}80` : "none",
              }}
            />
          ))}
          <span className="text-xs text-muted-foreground ml-2 self-center">
            {sessionsCompleted} session{sessionsCompleted !== 1 ? "s" : ""} today
          </span>
        </div>
      )}

      {/* Tip of the session */}
      <Card className="border-dashed border-border/40 bg-transparent">
        <CardContent className="py-4 flex items-start gap-3">
          <Icon className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color }} />
          <p className="text-sm text-muted-foreground italic">{TIPS[tipIndex]}</p>
        </CardContent>
      </Card>

      {/* How Pomodoro works */}
      <div className="grid grid-cols-4 gap-3 text-center">
        {[
          { n: "1", label: "Focus 25m", desc: "Deep work" },
          { n: "2", label: "Break 5m", desc: "Recharge" },
          { n: "3–4", label: "Repeat", desc: "Build flow" },
          { n: "4×", label: "Long break", desc: "15 minutes" },
        ].map((step) => (
          <div key={step.n} className="rounded-xl border border-border/40 bg-card/40 p-3">
            <div className="text-lg font-bold font-mono" style={{ color }}>{step.n}</div>
            <div className="text-xs font-medium mt-1">{step.label}</div>
            <div className="text-[11px] text-muted-foreground">{step.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
