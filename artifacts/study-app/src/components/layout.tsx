import { ReactNode, useEffect, useState, useCallback } from "react";
import { Link, useLocation } from "wouter";
import {
  BookOpen, CheckSquare, BrainCircuit, LayoutDashboard,
  Library, FileText, History, Timer, Calculator, Feather,
  Moon, Sun, Settings, Menu, X, Trophy, ClipboardCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { useBackground } from "@/components/background-context";
import { useSettings, textColorStyleVars } from "@/components/settings-context";
import { backgroundStyle } from "@/lib/background";

interface LayoutProps {
  children: ReactNode;
}

const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/records", label: "Personal Records", icon: Trophy },
      { href: "/test-analytics", label: "Test Analytics", icon: ClipboardCheck },
    ],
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

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const [location] = useLocation();

  const isActive = (href: string) =>
    href === "/" ? location === "/" : location.startsWith(href);

  return (
    <div className="flex flex-col h-full">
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
                    onClick={onNavigate}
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
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/8 border border-primary/10">
          <div className="w-2 h-2 rounded-full bg-primary" />
          <span className="text-xs text-muted-foreground">AI Tutor online</span>
        </div>
      </div>
    </div>
  );
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const { background } = useBackground();
  const { settings, setTheme } = useSettings();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const theme = settings.theme;

  // Close sidebar on route change (mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [location]);

  // Close sidebar on window resize to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) setSidebarOpen(false);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Lock body scroll when sidebar is open on mobile
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [sidebarOpen]);

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  return (
    <div
      className={cn("flex min-h-[100dvh] w-full bg-background text-foreground", theme === "dark" && "dark")}
      style={textColorStyleVars(settings.textColor, theme)}
    >
      {/* Mobile overlay backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden transition-opacity"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Sidebar — desktop: always visible, mobile: slide-in overlay */}
      <aside
        className={cn(
          "w-60 border-r border-sidebar-border bg-sidebar flex-shrink-0 relative overflow-hidden",
          // Desktop: always visible in flow
          "hidden md:flex md:flex-col",
          // Mobile: fixed overlay, slide in/out
          "fixed inset-y-0 left-0 z-50 flex flex-col transition-transform duration-300 ease-in-out",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
          "md:static md:translate-x-0 md:z-auto"
        )}
      >
        <div className="absolute inset-0 dot-grid opacity-30 pointer-events-none" />

        {/* Mobile close button */}
        <div className="absolute top-4 right-4 z-10 md:hidden">
          <button
            onClick={closeSidebar}
            className="p-1.5 rounded-lg bg-sidebar-accent border border-sidebar-accent-border text-sidebar-foreground/70 hover:text-sidebar-foreground transition-colors"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <SidebarContent onNavigate={closeSidebar} />
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden relative min-w-0">
        {/* Mobile top bar */}
        <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-border bg-background z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-1.5 -ml-1 rounded-lg hover:bg-muted transition-colors"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5 text-foreground" />
            </button>
            <div className="flex items-center gap-2">
              <div className="bg-primary text-primary-foreground p-1.5 rounded-md">
                <Feather className="w-3.5 h-3.5" />
              </div>
              <span className="font-serif font-semibold text-sm text-foreground">StudyForGiri</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun className="w-4 h-4 text-foreground" /> : <Moon className="w-4 h-4 text-foreground" />}
          </button>
        </div>

        {/* Background image layer — scoped to the content area (not the sidebar) */}
        {background.url && (
          <div
            className="absolute inset-0 z-0"
            style={{
              backgroundImage: `url(${background.url})`,
              ...backgroundStyle(settings.backgroundFit, settings.backgroundPosition),
            }}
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
          settings.dashboardStyle === "compact" && "p-3 sm:p-4",
          settings.dashboardStyle !== "compact" && "p-4 sm:p-6 md:p-8",
          background.url ? "z-[2]" : "z-10",
          !background.url && "editorial-canvas"
        )}>
          <motion.div
            key={location}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className={cn(
              settings.dashboardStyle === "wide" && "max-w-full px-2 sm:px-4",
              settings.dashboardStyle === "focus" && "max-w-4xl mx-auto",
              settings.dashboardStyle !== "wide" && settings.dashboardStyle !== "focus" && "max-w-6xl mx-auto"
            )}
          >
            {children}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
