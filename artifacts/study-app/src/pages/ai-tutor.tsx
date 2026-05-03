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
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Send, Trash2, BrainCircuit, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

const SUGGESTED_QUESTIONS = [
  "Explain integration by parts with an example",
  "What is the difference between speed and velocity?",
  "How does Big O notation work?",
  "Help me understand Newton's laws of motion",
];

export default function AITutor() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [message, setMessage] = useState("");
  const [subjectContext, setSubjectContext] = useState("none");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: subjects } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: history, isLoading } = useGetChatHistory({ query: { queryKey: getGetChatHistoryQueryKey() } });

  const { mutate: sendMessage, isPending: isSending } = useAiChat({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetChatHistoryQueryKey() });
        setMessage("");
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
  }, [history]);

  const subjectList = subjects ?? [];
  const messages = history ?? [];

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-6 flex-shrink-0">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">AI Tutor</h2>
          <p className="text-muted-foreground">Ask anything — math, science, history, writing help.</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={subjectContext} onValueChange={setSubjectContext}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Subject context" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No context</SelectItem>
              {subjectList.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {messages.length > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4" /></Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear Conversation?</AlertDialogTitle>
                  <AlertDialogDescription>This will permanently delete all messages in this conversation.</AlertDialogDescription>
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

      <div className="flex-1 overflow-y-auto rounded-xl border bg-card/50 p-4 space-y-4 mb-4">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-3/4" />)}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-12 text-muted-foreground">
            <BrainCircuit className="h-16 w-16 mb-4 opacity-20" />
            <h3 className="text-lg font-medium">Your AI Tutor is ready</h3>
            <p className="mt-1 text-sm mb-8">Ask a question, request an explanation, or get help with a problem.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-md">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => setMessage(q)}
                  className="text-left text-xs px-3 py-2 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground hover:border-border transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300",
                  msg.role === "user" ? "flex-row-reverse" : "flex-row"
                )}
              >
                <div className={cn(
                  "w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-medium",
                  msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-accent"
                )}>
                  {msg.role === "user" ? <User className="w-4 h-4" /> : <BrainCircuit className="w-4 h-4" />}
                </div>
                <div className={cn(
                  "max-w-[75%] rounded-2xl px-4 py-3 text-sm",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-sm"
                    : "bg-accent text-accent-foreground rounded-tl-sm"
                )}>
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  <p className={cn("text-xs mt-1.5 opacity-60", msg.role === "user" ? "text-right" : "")}>
                    {format(parseISO(msg.createdAt), "h:mm a")}
                  </p>
                </div>
              </div>
            ))}
            {isSending && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center flex-shrink-0">
                  <BrainCircuit className="w-4 h-4" />
                </div>
                <div className="bg-accent rounded-2xl rounded-tl-sm px-4 py-3">
                  <div className="flex gap-1 items-center h-5">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce"
                        style={{ animationDelay: `${i * 0.15}s` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      <div className="flex gap-2 flex-shrink-0">
        <Input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Ask your AI tutor anything..."
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
          disabled={isSending}
          className="flex-1"
        />
        <Button onClick={handleSend} disabled={!message.trim() || isSending} size="icon">
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
