import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  BookOpen, CheckSquare, BrainCircuit, LayoutDashboard,
  Library, FileText, History, Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface LayoutProps {
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/subjects", label: "Subjects", icon: Library },
  { href: "/assignments", label: "Assignments", icon: CheckSquare },
  { href: "/notes", label: "Notes", icon: FileText },
  { href: "/flashcards", label: "Flashcards", icon: BookOpen },
  { href: "/ai-tutor", label: "AI Tutor", icon: BrainCircuit },
  { href: "/study-sessions", label: "Study Log", icon: History },
];

const NAV_SECTIONS = [
  { label: "Overview", items: [NAV_ITEMS[0]] },
  { label: "Academics", items: [NAV_ITEMS[1], NAV_ITEMS[2], NAV_ITEMS[3], NAV_ITEMS[4]] },
  { label: "Tools", items: [NAV_ITEMS[5], NAV_ITEMS[6]] },
];

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  const isActive = (href: string) =>
    href === "/" ? location === "/" : location.startsWith(href);

  return (
    <div className="flex min-h-[100dvh] w-full bg-background dark">
      <aside className="w-60 border-r border-sidebar-border bg-sidebar flex flex-col flex-shrink-0 relative overflow-hidden">
        {/* Subtle dot grid on sidebar */}
        <div className="absolute inset-0 dot-grid opacity-40 pointer-events-none" />

        {/* Logo */}
        <div className="relative px-5 py-5 border-b border-sidebar-border/60">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/30 blur-md rounded-lg" />
              <div className="relative bg-primary text-primary-foreground p-2 rounded-lg glow-primary">
                <Zap className="w-4 h-4" />
              </div>
            </div>
            <div>
              <h1 className="font-bold text-sm tracking-tight leading-none text-foreground">Mass Academy</h1>
              <p className="text-[10px] text-primary/70 font-mono mt-0.5 tracking-widest uppercase">Study Hub</p>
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
                          ? "bg-primary/15 text-primary"
                          : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                      )}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-r-full" />
                      )}
                      <item.icon className={cn("w-4 h-4 flex-shrink-0 transition-colors", active ? "text-primary" : "")} />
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
        <div className="relative px-4 py-3 border-t border-sidebar-border/60">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/8">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs text-muted-foreground">AI Tutor online</span>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Radial gradient background */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/4 rounded-full blur-3xl" />
          <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-violet-500/3 rounded-full blur-3xl" />
        </div>

        <div className="flex-1 overflow-auto relative z-10 p-8">
          <div className="max-w-6xl mx-auto page-enter">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
