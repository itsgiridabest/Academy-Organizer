import { useState } from "react";
import { Settings, Lock, Globe, Palette, Layout, CheckCircle2, Save, Trash2, Eye, EyeOff } from "lucide-react";
import { useBackground, PRESETS } from "@/components/background-context";
import { useSettings, type DashboardStyle } from "@/components/settings-context";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DASHBOARD_STYLES: { id: DashboardStyle; label: string; description: string; icon: string }[] = [
  { id: "default", label: "Default", description: "Centered content with editorial styling", icon: "📐" },
  { id: "compact", label: "Compact", description: "Tighter spacing, more content visible", icon: "🗜️" },
  { id: "focus", label: "Focus", description: "Minimalist, distraction-free layout", icon: "🎯" },
  { id: "wide", label: "Wide", description: "Full-width content for large screens", icon: "📏" },
];

export default function SettingsPage() {
  const { background, setBackground } = useBackground();
  const { settings, setCanvasCredentials, clearCanvasCredentials, setDashboardStyle } = useSettings();
  const { toast } = useToast();

  const [canvasUrl, setCanvasUrl] = useState(settings.canvasUrl);
  const [canvasToken, setCanvasToken] = useState(settings.canvasToken);
  const [showToken, setShowToken] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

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
        </CardContent>
      </Card>
    </div>
  );
}
