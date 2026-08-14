import { useState, useRef, type ChangeEvent } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Upload, Link2, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { customFetch, type Assignment } from "@workspace/api-client-react";

export function parseSubmissionTypes(submissionTypes?: string): string[] {
  if (!submissionTypes) return [];
  try {
    const parsed = JSON.parse(submissionTypes);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const SUBMITTABLE_TYPES = ["online_upload", "online_text_entry", "online_url"];

export function canSubmitToCanvas(assignment: Assignment | null | undefined): boolean {
  if (!assignment?.canvasCourseId || !assignment?.canvasAssignmentId) return false;
  const types = parseSubmissionTypes(assignment.submissionTypes);
  return SUBMITTABLE_TYPES.some((t) => types.includes(t));
}

function readFileAsBase64(file: File): Promise<{ dataBase64: string; contentType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const comma = result.indexOf(",");
      const dataBase64 = comma >= 0 ? result.slice(comma + 1) : result;
      resolve({ dataBase64, contentType: file.type || "application/octet-stream" });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function TurnInDialog({
  assignment,
  open,
  onOpenChange,
  onComplete,
}: {
  assignment: Assignment;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: () => void;
}) {
  const types = parseSubmissionTypes(assignment.submissionTypes);
  const needsUpload = types.includes("online_upload");
  const needsText = !needsUpload && types.includes("online_text_entry");
  const needsUrl = !needsUpload && !needsText && types.includes("online_url");

  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setFile(null);
    setText("");
    setUrl("");
    setError(null);
  };

  const handleTurnIn = async () => {
    if (!assignment.id) return;
    setSubmitting(true);
    setError(null);
    try {
      if (needsUpload) {
        if (!file) throw new Error("Choose a file to turn in.");
        const { dataBase64, contentType } = await readFileAsBase64(file);
        const uploadRes = await customFetch<{ fileId: number }>("/api/canvas/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assignmentId: assignment.id,
            fileName: file.name,
            contentType,
            dataBase64,
          }),
        });
        await customFetch("/api/canvas/turn-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assignmentId: assignment.id,
            submissionType: "online_upload",
            fileIds: [uploadRes.fileId],
          }),
        });
      } else if (needsText) {
        await customFetch("/api/canvas/turn-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assignmentId: assignment.id,
            submissionType: "online_text_entry",
            body: text,
          }),
        });
      } else if (needsUrl) {
        if (!url.trim()) throw new Error("Enter a URL to turn in.");
        await customFetch("/api/canvas/turn-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assignmentId: assignment.id,
            submissionType: "online_url",
            url: url.trim(),
          }),
        });
      }
      reset();
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not turn in on Canvas");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Turn in on Canvas</DialogTitle>
          <DialogDescription className="truncate max-w-full">
            {assignment.title}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {needsUpload && (
            <div className="space-y-2">
              <Label>File</Label>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  setFile(e.target.files?.[0] ?? null);
                  setError(null);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-lg border-2 border-dashed border-border/60 hover:border-primary/50 bg-muted/30 px-4 py-6 flex flex-col items-center justify-center gap-2 text-muted-foreground transition-colors cursor-pointer"
              >
                <Upload className="h-5 w-5" />
                <span className="text-sm font-medium max-w-full truncate px-2">
                  {file ? file.name : "Choose a file to upload"}
                </span>
                {!file && <span className="text-xs text-muted-foreground/60">PDF, DOC, images, etc.</span>}
              </button>
            </div>
          )}

          {needsText && (
            <div className="space-y-2">
              <Label>Your answer</Label>
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={5}
                placeholder="Type your submission..."
                className="resize-none"
              />
            </div>
          )}

          {needsUrl && (
            <div className="space-y-2">
              <Label>URL</Label>
              <div className="relative">
                <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="pl-9 font-mono text-sm"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-sm text-red-400">
              <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button className="w-full gap-2" disabled={submitting} onClick={handleTurnIn}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {submitting ? "Turning in..." : "Turn In"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
