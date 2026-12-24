import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LanguageProvider } from "@/contexts/LanguageContext";
import ScrollToTop from "./components/ScrollToTop.tsx";
import CookieBanner from "./components/CookieBanner.tsx";
import Index from "./pages/Index.tsx";
import SocialResponsibility from "./pages/SocialResponsibility.tsx";
import MissionVision from "./pages/MissionVision.tsx";
import Sustainability from "./pages/Sustainability.tsx";
import Lifestyle from "./pages/Lifestyle.tsx";
import InvestPortugal from "./pages/InvestPortugal.tsx";
import PrivacyPolicy from "./pages/PrivacyPolicy.tsx";
import TermsConditions from "./pages/TermsConditions.tsx";
import Careers from "./pages/Careers.tsx";
import FAQ from "./pages/FAQ.tsx";
import Explore from "./pages/Explore.tsx";

import NotFound from "./pages/NotFound.tsx";

// O ERP carrega à parte: não pesa no site público.
const ErpApp = lazy(() => import("./erp/ErpApp.tsx"));

const queryClient = new QueryClient();

// Na área de utilizador só há armazenamento essencial (sessão); o aviso taparia os botões.
const SiteCookieBanner = () => (useLocation().pathname.startsWith("/area") ? null : <CookieBanner />);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/area/*" element={<Suspense fallback={null}><ErpApp /></Suspense>} />
            <Route path="/responsabilidade-social" element={<SocialResponsibility />} />
            <Route path="/missao-visao" element={<MissionVision />} />
            <Route path="/sustentabilidade" element={<Sustainability />} />
            <Route path="/lifestyle" element={<Lifestyle />} />
            <Route path="/investir" element={<InvestPortugal />} />
            <Route path="/invest" element={<InvestPortugal />} />
            <Route path="/carreiras" element={<Careers />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/explorar/:projectId" element={<Explore />} />
            <Route path="/politica-privacidade" element={<PrivacyPolicy />} />
            <Route path="/termos-condicoes" element={<TermsConditions />} />
            
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          <SiteCookieBanner />
        </BrowserRouter>
      </TooltipProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
