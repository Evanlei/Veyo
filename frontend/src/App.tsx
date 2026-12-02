import { useEffect } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { Header } from "./components/Header";
import { ToastProvider } from "./components/Toast";
import { Empty, Button } from "./components/ui";
import { Library } from "./pages/Library";
import { Campaign } from "./pages/Campaign";
import { Compare } from "./pages/Compare";
import { Method } from "./pages/Method";
import { Settings } from "./pages/Settings";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 10_000, retry: 1, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});

function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <ToastProvider>
            <ScrollReset />
            <Header />
            <Routes>
              <Route path="/" element={<Library />} />
              <Route path="/campaign/:projectId" element={<Campaign />} />
              <Route path="/campaign/:projectId/compare" element={<Compare />} />
              <Route path="/method" element={<Method />} />
              <Route path="/settings" element={<Settings />} />
              <Route
                path="*"
                element={
                  <main className="mx-auto max-w-md pt-24">
                    <Empty title="This view wandered off." action={<Link to="/"><Button>Back to campaigns</Button></Link>} />
                  </main>
                }
              />
            </Routes>
          </ToastProvider>
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  );
}
