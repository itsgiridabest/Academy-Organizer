import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  BookOpen, CheckSquare, BrainCircuit, LayoutDashboard,
  Library, FileText, History, Timer, Calculator, Feather,
  Moon, Sun, Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useBackground } from "@/components/background-context";
import { useSettings } from "@/components/settings-context";

interface LayoutProps {
  children: ReactNode;
}

const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Academics",
    items: [
      { href: "/subjects", label: "Subjects", icon: Library },
      { href: "/assignments", label: "Assignments", icon: CheckSquare },
      { href: "/notes", label: "Notes", icon: FileText },
      { href: "/flashcards", label: "Flashcards", icon: BookOpen },
      { href: "/gpa", label: "GPA Calc", icon: Calculator },
    ],
  },
  {
    label: "Focus",
    items: [
      { href: "/pomodoro", label: "Pomodoro", icon: Timer },
      { href: "/ai-tutor", label: "AI Tutor", icon: BrainCircuit },
      { href: "/study-sessions", label: "Study Log", icon: History },
    ],
  },
  {
    label: "More",
    items: [
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const { background } = useBackground();
  const { settings } = useSettings();
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") return "light";
    const saved = window.localStorage.getItem("theme");
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    window.localStorage.setItem("theme", theme);
  }, [theme]);

  const isActive = (href: string) =>
    href === "/" ? location === "/" : location.startsWith(href);

  return (
    <div className={cn("flex min-h-[100dvh] w-full bg-background text-foreground", theme === "dark" && "dark")}>
      <aside className="w-60 border-r border-sidebar-border bg-sidebar flex flex-col flex-shrink-0 relative overflow-hidden">
        <div className="absolute inset-0 dot-grid opacity-30 pointer-events-none" />

        {/* Logo */}
        <div className="relative px-5 py-5 border-b border-sidebar-border/60">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="relative bg-primary text-primary-foreground p-2 rounded-lg shadow-sm">
                <Feather className="w-4 h-4" />
              </div>
            </div>
            <div>
              <h1 className="font-serif font-semibold text-base leading-none text-sidebar-foreground">StudyForGiri</h1>
              <p className="text-[10px] text-muted-foreground font-mono mt-1 tracking-widest uppercase">Mass Academy</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="relative flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label}>
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                {section.label}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "group relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150",
                        active
                          ? "bg-primary/10 text-primary"
                          : "text-sidebar-foreground/65 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                      )}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-r-full" />
                      )}
                      <item.icon className={cn("w-4 h-4 flex-shrink-0", active ? "text-primary" : "")} />
                      <span>{item.label}</span>
                      {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary/60" />}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom badge */}
        <div className="relative px-4 py-3 border-t border-sidebar-border/60 space-y-2">
          <button
            type="button"
            onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-sidebar-accent text-xs text-sidebar-foreground/80 border border-sidebar-accent-border transition-colors hover:text-sidebar-foreground"
          >
            <span>{theme === "dark" ? "Dark mode" : "Light mode"}</span>
            {theme === "dark" ? <Moon className="w-3.5 h-3.5 text-primary" /> : <Sun className="w-3.5 h-3.5 text-primary" />}
          </button>
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/8 border border-primary/10">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <span className="text-xs text-muted-foreground">AI Tutor online</span>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Background image layer */}
        {background.url && (
          <div
            className="absolute inset-0 z-0 bg-cover bg-center bg-fixed"
            style={{ backgroundImage: `url(${background.url})` }}
          />
        )}
        {/* Overlay for readability */}
        {background.url && (
          <div
            className={cn(
              "absolute inset-0 z-[1]",
              background.overlay === "dark" && "bg-black/55",
              background.overlay === "medium" && "bg-black/35",
              background.overlay === "light" && "bg-white/40",
            )}
          />
        )}
        <div className={cn(
          "flex-1 overflow-auto relative",
          settings.dashboardStyle === "compact" && "p-4",
          settings.dashboardStyle !== "compact" && "p-8",
          background.url ? "z-[2]" : "z-10",
          !background.url && "editorial-canvas"
        )}>
          <div className={cn(
            "page-enter",
            settings.dashboardStyle === "wide" && "max-w-full px-4",
            settings.dashboardStyle === "focus" && "max-w-4xl mx-auto",
            settings.dashboardStyle !== "wide" && settings.dashboardStyle !== "focus" && "max-w-6xl mx-auto"
          )}>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
