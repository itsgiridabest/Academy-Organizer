import { useState, useRef, useEffect, type ChangeEvent } from "react";
import { Lock, Globe, Palette, Layout, CheckCircle2, Save, Trash2, Eye, EyeOff, Sun, Moon, Type, ImagePlus, RefreshCw } from "lucide-react";
import { useBackground, PRESETS } from "@/components/background-context";
import { useSettings, TEXT_COLOR_PRESETS, type DashboardStyle, type ThemeMode } from "@/components/settings-context";
import { BackgroundCropDialog } from "@/components/background-crop-dialog";
import { BACKGROUND_FIT_OPTIONS, BACKGROUND_POSITION_OPTIONS, backgroundStyle, type BackgroundPosition } from "@/lib/background";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { formatDistanceToNow, parseISO } from "date-fns";

const DASHBOARD_STYLES: { id: DashboardStyle; label: string; description: string; icon: string }[] = [
  { id: "default", label: "Default", description: "Centered content with editorial styling", icon: "📐" },
  { id: "compact", label: "Compact", description: "Tighter spacing, more content visible", icon: "🗜️" },
  { id: "focus", label: "Focus", description: "Minimalist, distraction-free layout", icon: "🎯" },
  { id: "wide", label: "Wide", description: "Full-width content for large screens", icon: "📏" },
];

const THEME_MODES: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
];

// Maps each position id to the flex alignment of a small dot inside its grid cell.
const POSITION_DOT_ALIGN: Record<BackgroundPosition, string> = {
  "top-left": "justify-start items-start",
  top: "justify-center items-start",
  "top-right": "justify-end items-start",
  left: "justify-start items-center",
  center: "justify-center items-center",
  right: "justify-end items-center",
  "bottom-left": "justify-start items-end",
  bottom: "justify-center items-end",
  "bottom-right": "justify-end items-end",
};

// Reads an image file into a data URL so it can be cropped before saving.
async function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default function SettingsPage() {
  const { background, setBackground } = useBackground();
  const { settings, setCanvasCredentials, clearCanvasCredentials, setDashboardStyle, setTheme, setTextColor, setCustomBackground, setBackgroundFit, setBackgroundPosition, setAutoSyncEnabled } = useSettings();
  const { toast } = useToast();

  const [canvasUrl, setCanvasUrl] = useState(settings.canvasUrl);
  const [canvasToken, setCanvasToken] = useState(settings.canvasToken);
  const [showToken, setShowToken] = useState(false);

  // Keep the inputs in sync when settings hydrate from the database.
  useEffect(() => {
    setCanvasUrl(settings.canvasUrl);
    setCanvasToken(settings.canvasToken);
  }, [settings.canvasUrl, settings.canvasToken]);
  const [isSaved, setIsSaved] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCustomUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setCropSrc(dataUrl);
    } catch {
      toast({ title: "Couldn't load image", description: "Try a different file.", variant: "destructive" });
    }
  };

  const handleCropConfirm = (croppedDataUrl: string) => {
    setCustomBackground(croppedDataUrl);
    setCropSrc(null);
    toast({ title: "Background updated", description: "Your cropped image is now your dashboard background." });
  };

  const handleSaveCanvas = () => {
    setCanvasCredentials(canvasUrl, canvasToken);
    setIsSaved(true);
    toast({ title: "Canvas credentials saved", description: "Your API key is stored locally in your browser." });
    setTimeout(() => setIsSaved(false), 2000);
  };

  const handleClearCanvas = () => {
    clearCanvasCredentials();
    setCanvasUrl("");
    setCanvasToken("");
    setIsSaved(false);
    toast({ title: "Canvas credentials cleared" });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">Settings</h2>
        <p className="text-muted-foreground mt-1">Customize your study experience.</p>
      </div>

      {/* Background */}
      <Card className="border-border/60">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Dashboard Background</CardTitle>
              <CardDescription className="mt-0.5">
                Choose a background image for your dashboard and pages.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => setBackground(preset)}
                className={cn(
                  "relative aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all group cursor-pointer",
                  background.id === preset.id
                    ? "border-primary ring-2 ring-primary/30 scale-105"
                    : "border-gray-200 hover:border-gray-400 dark:border-gray-700 dark:hover:border-gray-500 hover:scale-105"
                )}
              >
                {preset.url ? (
                  <>
                    <img
                      src={preset.url}
                      alt={preset.label}
                      className="absolute inset-0 w-full h-full object-cover"
                      loading="lazy"
                    />
                    <div className={cn(
                      "absolute inset-0",
                      preset.overlay === "dark" && "bg-black/40",
                      preset.overlay === "medium" && "bg-black/25",
                      preset.overlay === "light" && "bg-white/30",
                    )} />
                  </>
                ) : (
                  <div className="absolute inset-0 bg-[#FAF9F5] dark:bg-[#191919] flex items-center justify-center">
                    <Palette className="h-5 w-5 text-gray-300 dark:text-gray-600" />
                  </div>
                )}
                <span className={cn(
                  "absolute bottom-0 left-0 right-0 text-[9px] font-medium text-center py-0.5 truncate px-1",
                  preset.overlay === "dark" ? "text-white/90 bg-black/30" :
                  preset.overlay === "medium" ? "text-white/90 bg-black/25" :
                  preset.id === "none" ? "text-gray-500 bg-transparent" :
                  "text-gray-700 bg-white/60"
                )}>
                  {preset.label}
                </span>
                {background.id === preset.id && (
                  <div className="absolute top-1 right-1">
                    <CheckCircle2 className="h-4 w-4 text-primary drop-shadow-sm" />
                  </div>
                )}
              </button>
            ))}

            {/* Custom upload tile */}
            <label
              className={cn(
                "relative aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all group cursor-pointer",
                background.id === "custom"
                  ? "border-primary ring-2 ring-primary/30 scale-105"
                  : "border-dashed border-gray-200 hover:border-gray-400 dark:border-gray-700 dark:hover:border-gray-500 hover:scale-105"
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handleCustomUpload}
              />
              {background.id === "custom" && background.url ? (
                <>
                  <img
                    src={background.url}
                    alt="Custom background"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/25" />
                </>
              ) : (
                <div className="absolute inset-0 bg-[#FAF9F5] dark:bg-[#191919] flex flex-col items-center justify-center gap-1">
                  <ImagePlus className="h-5 w-5 text-gray-300 dark:text-gray-600" />
                  <span className="text-[9px] font-medium text-gray-400 dark:text-gray-500">Upload</span>
                </div>
              )}
              <span className={cn(
                "absolute bottom-0 left-0 right-0 text-[9px] font-medium text-center py-0.5 truncate px-1",
                background.id === "custom" ? "text-white/90 bg-black/30" : "text-gray-500 bg-transparent"
              )}>
                Custom
              </span>
              {background.id === "custom" && (
                <div className="absolute top-1 right-1">
                  <CheckCircle2 className="h-4 w-4 text-primary drop-shadow-sm" />
                </div>
              )}
            </label>
          </div>
          {background.url && (
            <div className="mt-6 space-y-5 border-t border-border/60 pt-5">
              {/* Live preview */}
              <div
                className="relative h-40 rounded-lg overflow-hidden border border-border/60"
                style={{
                  backgroundImage: `url(${background.url})`,
                  ...backgroundStyle(settings.backgroundFit, settings.backgroundPosition),
                }}
              >
                <div className={cn(
                  "absolute inset-0",
                  background.overlay === "dark" && "bg-black/55",
                  background.overlay === "medium" && "bg-black/35",
                  background.overlay === "light" && "bg-white/40",
                )} />
              </div>

              {/* Size */}
              <div>
                <p className="text-sm font-medium mb-2">Size</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {BACKGROUND_FIT_OPTIONS.map((opt) => {
                    const active = settings.backgroundFit === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => setBackgroundFit(opt.id)}
                        className={cn(
                          "rounded-lg border-2 px-3 py-2 text-left transition-all cursor-pointer",
                          active
                            ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                            : "border-border hover:border-primary/40 hover:bg-muted/40"
                        )}
                      >
                        <span className="block text-sm font-medium">{opt.label}</span>
                        <span className="block text-[11px] text-muted-foreground leading-snug mt-0.5">{opt.description}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Position */}
              <div>
                <p className="text-sm font-medium mb-2">Position</p>
                <div className="grid grid-cols-3 gap-1.5 w-28">
                  {BACKGROUND_POSITION_OPTIONS.map((opt) => {
                    const active = settings.backgroundPosition === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => setBackgroundPosition(opt.id)}
                        title={opt.label}
                        aria-label={opt.label}
                        className={cn(
                          "h-8 rounded-md border transition-all cursor-pointer",
                          active
                            ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                            : "border-border bg-muted/40 hover:border-primary/40"
                        )}
                      >
                        <span className={cn("h-full w-full flex p-1", POSITION_DOT_ALIGN[opt.id])}>
                          <span className="h-1.5 w-1.5 rounded-full bg-foreground/70" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
          <p className="text-xs text-muted-foreground mt-2">
            Upload your own image from your files or camera roll (iPad) to crop it, then choose its size and position.
          </p>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card className="border-border/60">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Appearance</CardTitle>
              <CardDescription className="mt-0.5">
                Switch between light and dark mode and pick a text color for the whole app.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Theme mode */}
          <div>
            <p className="text-sm font-medium mb-2.5 flex items-center gap-1.5">
              <Sun className="h-3.5 w-3.5 text-muted-foreground" />
              Color Mode
            </p>
            <div className="grid grid-cols-2 gap-3 max-w-sm">
              {THEME_MODES.map((mode) => {
                const active = settings.theme === mode.id;
                const Icon = mode.icon;
                return (
                  <button
                    key={mode.id}
                    onClick={() => setTheme(mode.id)}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-medium transition-all cursor-pointer",
                      active
                        ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                        : "border-border hover:border-primary/40 hover:bg-muted/40"
                    )}
                  >
                    <Icon className={cn("h-4 w-4", active ? "text-primary" : "text-muted-foreground")} />
                    {mode.label}
                    {active && <CheckCircle2 className="h-4 w-4 text-primary" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Text color */}
          <div>
            <p className="text-sm font-medium mb-2.5 flex items-center gap-1.5">
              <Type className="h-3.5 w-3.5 text-muted-foreground" />
              Font Color
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 max-w-2xl">
              {TEXT_COLOR_PRESETS.map((preset) => {
                const active = settings.textColor === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() => setTextColor(preset.id)}
                    className={cn(
                      "relative flex flex-col items-center gap-2 rounded-xl border-2 px-2 py-3 transition-all cursor-pointer",
                      active
                        ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                        : "border-border hover:border-primary/40 hover:bg-muted/40"
                    )}
                  >
                    <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-border">
                      {/* Light half */}
                      <span
                        className="h-full w-1/2"
                        style={{ backgroundColor: preset.light ?? "#FAF9F5" }}
                        aria-hidden="true"
                      />
                      {/* Dark half */}
                      <span
                        className="h-full w-1/2"
                        style={{ backgroundColor: preset.dark ?? "#191919" }}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="text-xs font-medium">{preset.label}</span>
                    {active && (
                      <CheckCircle2 className="absolute top-1.5 right-1.5 h-3.5 w-3.5 text-primary" />
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Each preset has a light-mode and dark-mode tone so text stays readable in both themes.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Dashboard Style */}
      <Card className="border-border/60">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
              <Layout className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Dashboard Layout</CardTitle>
              <CardDescription className="mt-0.5">
                Choose how your dashboard content is displayed.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DASHBOARD_STYLES.map((style) => (
              <button
                key={style.id}
                onClick={() => setDashboardStyle(style.id)}
                className={cn(
                  "relative rounded-xl border-2 p-4 text-left transition-all cursor-pointer",
                  settings.dashboardStyle === style.id
                    ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                    : "border-border hover:border-primary/40 hover:bg-muted/40"
                )}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xl">{style.icon}</span>
                  <span className="font-semibold text-sm">{style.label}</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{style.description}</p>
                {settings.dashboardStyle === style.id && (
                  <div className="absolute top-2 right-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                  </div>
                )}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Canvas API Key */}
      <Card className="border-border/60">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Canvas LMS Integration</CardTitle>
              <CardDescription className="mt-0.5">
                Save your Canvas API credentials to sync courses and assignments. Stored locally in your browser.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="canvas-url" className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              Canvas URL
            </Label>
            <Input
              id="canvas-url"
              value={canvasUrl}
              onChange={(e) => { setCanvasUrl(e.target.value); setIsSaved(false); }}
              placeholder="https://your-school.instructure.com"
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Find this in your browser when you log into Canvas (e.g. https://canvas.massacademy.org)
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="canvas-token" className="flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-muted-foreground" />
              API Access Token
            </Label>
            <div className="relative">
              <Input
                id="canvas-token"
                type={showToken ? "text" : "password"}
                value={canvasToken}
                onChange={(e) => { setCanvasToken(e.target.value); setIsSaved(false); }}
                placeholder="Paste your Canvas token here"
                className="font-mono text-sm pr-10"
              />
              <button
                type="button"
                onClick={() => setShowToken(!showToken)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground"
              >
                {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              In Canvas: Account → Settings → Approved Integrations → New Access Token
            </p>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button onClick={handleSaveCanvas} disabled={!canvasUrl || !canvasToken} className="gap-2">
              {isSaved ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Saved!
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Credentials
                </>
              )}
            </Button>
            {(settings.canvasUrl || settings.canvasToken) && (
              <Button variant="outline" onClick={handleClearCanvas} className="gap-2 text-muted-foreground">
                <Trash2 className="h-4 w-4" />
                Clear
              </Button>
            )}
          </div>

          {settings.canvasUrl && settings.canvasToken && (
            <div className="rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800/40 p-3 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
              <p className="text-sm text-green-700 dark:text-green-400">
                Canvas credentials are saved. Go to{" "}
                <a href="/subjects" className="underline font-medium hover:text-green-600">
                  Subjects
                </a>{" "}
                to sync your courses.
              </p>
            </div>
          )}

          {/* Auto-sync toggle */}
          <div className="flex items-center justify-between rounded-lg bg-muted/40 border border-border/60 p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10 text-green-500">
                <RefreshCw className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium">Auto-sync on page load</p>
                <p className="text-xs text-muted-foreground">
                  Automatically sync Canvas courses and assignments when you open the Subjects page.
                </p>
              </div>
            </div>
            <Switch checked={settings.autoSyncEnabled} onCheckedChange={setAutoSyncEnabled} />
          </div>

          {/* Last sync timestamp */}
          {settings.lastSyncAt && (
            <p className="text-xs text-muted-foreground text-center">
              Last synced: {formatDistanceToNow(parseISO(settings.lastSyncAt), { addSuffix: true })}
            </p>
          )}
        </CardContent>
      </Card>

      <BackgroundCropDialog
        open={cropSrc !== null}
        imageUrl={cropSrc ?? ""}
        onCancel={() => setCropSrc(null)}
        onConfirm={handleCropConfirm}
      />
    </div>
  );
}
