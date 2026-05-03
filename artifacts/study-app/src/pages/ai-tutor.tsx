import { useState, useRef, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetChatHistory,
  useAiChat,
  useClearChatHistory,
  useListSubjects,
  getGetChatHistoryQueryKey,
  getListSubjectsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Send, Trash2, BrainCircuit, User, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

const SUGGESTIONS = [
  { label: "Explain integration by parts", icon: "∫" },
  { label: "What's the difference between speed and velocity?", icon: "v" },
  { label: "How does Big O notation work?", icon: "O" },
  { label: "Help me understand Newton's laws", icon: "F" },
];

export default function AITutor() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [message, setMessage] = useState("");
  const [subjectContext, setSubjectContext] = useState("none");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: history, isLoading } = useGetChatHistory({ query: { queryKey: getGetChatHistoryQueryKey() } });

  const { mutate: sendMessage, isPending: isSending } = useAiChat({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetChatHistoryQueryKey() });
        setMessage("");
        textareaRef.current?.focus();
      },
      onError: () => toast({ title: "Failed to send message", variant: "destructive" }),
    },
  });

  const { mutate: clearHistory } = useClearChatHistory({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetChatHistoryQueryKey() });
        toast({ title: "Conversation cleared" });
      },
    },
  });

  const handleSend = () => {
    if (!message.trim() || isSending) return;
    const selectedSubject = subjects?.find((s) => String(s.id) === subjectContext);
    sendMessage({
      data: {
        message: message.trim(),
        subjectContext: selectedSubject ? selectedSubject.name : undefined,
      },
    });
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, isSending]);

  const messages = history ?? [];
  const subjectList = subjects ?? [];

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 4rem)" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-5 flex-shrink-0">
        <div>
          <h2 className="text-4xl font-bold tracking-tight">AI Tutor</h2>
          <p className="text-muted-foreground mt-1">Ask anything — math, science, writing, history.</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={subjectContext} onValueChange={setSubjectContext}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="No context" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No subject context</SelectItem>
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
          {messages.length > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear Conversation?</AlertDialogTitle>
                  <AlertDialogDescription>All messages will be permanently deleted.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => clearHistory()}>Clear</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto rounded-2xl border border-border/60 bg-card/40 p-5 mb-4 min-h-0">
        {isLoading ? (
          <div className="space-y-4 p-4">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16" />)}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-8 text-muted-foreground">
            <div className="relative mb-6">
              <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full" />
              <div className="relative w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <BrainCircuit className="h-8 w-8 text-primary/60" />
              </div>
            </div>
            <h3 className="text-lg font-semibold text-foreground">Your AI Tutor is ready</h3>
            <p className="mt-1 text-sm mb-8 max-w-sm">
              Ask a question, get an explanation, work through a problem — it's like having a brilliant study partner available 24/7.
            </p>
            <div className="grid grid-cols-2 gap-2 w-full max-w-sm">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.label}
                  onClick={() => setMessage(s.label)}
                  className="text-left px-3 py-2.5 rounded-xl border border-border/60 hover:border-primary/30 hover:bg-primary/5 transition-all group"
                >
                  <span className="font-mono text-primary/50 group-hover:text-primary text-xs block mb-1 transition-colors">{s.icon}</span>
                  <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors leading-tight">{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {messages.map((msg, i) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300",
                  msg.role === "user" ? "flex-row-reverse" : "flex-row"
                )}
              >
                <div className={cn(
                  "w-8 h-8 rounded-xl flex-shrink-0 flex items-center justify-center",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-primary/10 border border-primary/20 text-primary"
                )}>
                  {msg.role === "user" ? <User className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                </div>
                <div className={cn(
                  "max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-sm"
                    : "bg-muted/80 text-foreground rounded-tl-sm border border-border/40"
                )}>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  <p className={cn(
                    "text-[10px] mt-2 opacity-50",
                    msg.role === "user" ? "text-right" : ""
                  )}>
                    {format(parseISO(msg.createdAt), "h:mm a")}
                  </p>
                </div>
              </div>
            ))}
            {isSending && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-primary animate-pulse" />
                </div>
                <div className="bg-muted/80 border border-border/40 rounded-2xl rounded-tl-sm px-4 py-3">
                  <div className="flex gap-1.5 items-center h-4">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="w-1.5 h-1.5 bg-primary/40 rounded-full animate-bounce"
                        style={{ animationDelay: `${i * 0.18}s`, animationDuration: "0.8s" }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="flex gap-2 flex-shrink-0 items-end">
        <div className="flex-1 relative">
          <Textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ask your AI tutor anything..."
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            disabled={isSending}
            rows={1}
            className="resize-none min-h-[44px] max-h-32 py-3 pr-4 overflow-y-auto"
            style={{ fieldSizing: "content" } as React.CSSProperties}
          />
          <p className="absolute right-3 bottom-2 text-[10px] text-muted-foreground/30">Enter to send</p>
        </div>
        <Button
          onClick={handleSend}
          disabled={!message.trim() || isSending}
          size="icon"
          className="h-11 w-11 flex-shrink-0 glow-primary"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
