import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { BookOpen, CheckSquare, BrainCircuit, LayoutDashboard, Library, FileText, History } from "lucide-react";
import { cn } from "@/lib/utils";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/subjects", label: "Subjects", icon: Library },
    { href: "/assignments", label: "Assignments", icon: CheckSquare },
    { href: "/notes", label: "Notes", icon: FileText },
    { href: "/flashcards", label: "Flashcards", icon: BookOpen },
    { href: "/ai-tutor", label: "AI Tutor", icon: BrainCircuit },
    { href: "/study-sessions", label: "Study Log", icon: History },
  ];

  return (
    <div className="flex min-h-[100dvh] w-full bg-background dark">
      <aside className="w-64 border-r border-border bg-card/50 flex flex-col backdrop-blur-xl">
        <div className="p-6">
          <div className="flex items-center gap-3">
            <div className="bg-primary text-primary-foreground p-2 rounded-lg">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold font-sans tracking-tight leading-none">Mass Academy</h1>
              <p className="text-xs text-muted-foreground font-mono mt-1">STUDY HUB</p>
            </div>
          </div>
        </div>
        
        <nav className="flex-1 px-4 space-y-1">
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link 
                key={item.href} 
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                  isActive 
                    ? "bg-primary/10 text-primary" 
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-background to-background pointer-events-none" />
        <div className="flex-1 overflow-auto relative z-10 p-8">
          <div className="max-w-6xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
