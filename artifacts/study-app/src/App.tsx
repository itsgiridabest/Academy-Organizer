import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import { QuickCapture } from "@/components/quick-capture";
import { BackgroundProvider } from "@/components/background-context";
import { SettingsProvider } from "@/components/settings-context";
import NotFound from "@/pages/not-found";

import Dashboard from "@/pages/dashboard";
import Subjects from "@/pages/subjects";
import SubjectPage from "@/pages/subject-page";
import Assignments from "@/pages/assignments";
import AssignmentDetailPage from "@/pages/assignment-detail";
import Notes from "@/pages/notes";
import Flashcards from "@/pages/flashcards";
import AITutor from "@/pages/ai-tutor";
import StudySessions from "@/pages/study-sessions";
import Pomodoro from "@/pages/pomodoro";
import GPACalculator from "@/pages/gpa";
import RecordsPage from "@/pages/records";
import TestAnalytics from "@/pages/test-analytics";
import SettingsPage from "@/pages/settings";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/subjects" component={Subjects} />
        <Route path="/subjects/:id" component={SubjectPage} />
        <Route path="/assignments" component={Assignments} />
        <Route path="/assignments/:id" component={AssignmentDetailPage} />
        <Route path="/notes" component={Notes} />
        <Route path="/flashcards" component={Flashcards} />
        <Route path="/ai-tutor" component={AITutor} />
        <Route path="/study-sessions" component={StudySessions} />
        <Route path="/pomodoro" component={Pomodoro} />
        <Route path="/gpa" component={GPACalculator} />
        <Route path="/records" component={RecordsPage} />
        <Route path="/test-analytics" component={TestAnalytics} />
        <Route path="/settings" component={SettingsPage} />
        <Route component={NotFound} />
      </Switch>
      <QuickCapture />
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        <BackgroundProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}>
              <Router />
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </BackgroundProvider>
      </SettingsProvider>
    </QueryClientProvider>
  );
}

export default App;
