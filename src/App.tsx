import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";

const GuestPhotos = lazy(() => import("./pages/GuestPhotos.tsx"));
const Admin = lazy(() => import("./pages/Admin.tsx"));
const MilestoneDesigns = lazy(() => import("./pages/MilestoneDesigns.tsx"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="grid min-h-[100svh] place-items-center bg-[#eef0f4]">
    <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-slate-400">
      Memuatkan…
    </p>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/photos" element={<GuestPhotos />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/designs/milestone" element={<MilestoneDesigns />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
