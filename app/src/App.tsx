import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { HelmetProvider } from 'react-helmet-async';
import { Suspense, lazy } from "react";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import Index from "./pages/Index";
import { queryClient } from "@/lib/queryClient";

// Overige pagina's worden lui geladen. Daarmee blijft de initiële bundle
// klein: alleen de startpagina hoeft meteen mee. Zonder dit werd alles in
// één chunk van ruim 1,5 MB gebundeld.
const Auth = lazy(() => import("./pages/Auth"));
const Profile = lazy(() => import("./pages/Profile"));
const PublicProfile = lazy(() => import("./pages/PublicProfile"));
const Moties = lazy(() => import("./pages/Moties"));
const MotieDetail = lazy(() => import("./pages/MotieDetail"));
const MotieIndienen = lazy(() => import("./pages/MotieIndienen"));
const GemeenteMoties = lazy(() => import("./pages/GemeenteMoties"));
const Admin = lazy(() => import("./pages/Admin"));
const Moderator = lazy(() => import("./pages/Moderator"));
const PrivacyTerms = lazy(() => import("./pages/PrivacyTerms"));
const HelpOndersteuning = lazy(() => import("./pages/HelpOndersteuning"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const EmailBevestigen = lazy(() => import("./pages/EmailBevestigen"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Gemeenten = lazy(() => import("./pages/Gemeenten"));
const GemeenteMotieDetail = lazy(() => import("./pages/GemeenteMotieDetail"));
const Community = lazy(() => import("./pages/Community"));
const CommunityIdeaDetail = lazy(() => import("./pages/CommunityIdeaDetail"));
const CommunityNewIdea = lazy(() => import("./pages/CommunityNewIdea"));
const CommunityHowItWorks = lazy(() => import("./pages/CommunityHowItWorks"));

/** Zichtbaar terwijl een lui geladen pagina binnenkomt. */
function PageFallback() {
  return (
    <div className="flex items-center justify-center py-24 text-muted-foreground">
      Even laden…
    </div>
  );
}

function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <TooltipProvider>
              <Toaster />
              <BrowserRouter>
                <Routes>
                  <Route path="/auth" element={
                    <Suspense fallback={<PageFallback />}>
                      <Auth />
                    </Suspense>
                  } />
                  <Route path="*" element={
                    <div className="min-h-screen flex flex-col">
                      <Navigation />
                      <main className="flex-grow pt-16">
                        <Suspense fallback={<PageFallback />}>
                          <Routes>
                            <Route path="/" element={<Index />} />
                            <Route path="/profiel" element={<Profile />} />
                            <Route path="/profiel/user/:userId" element={<PublicProfile />} />
                            <Route path="/profiel/:slug" element={<PublicProfile />} />
                            <Route path="/moties" element={<Moties />} />
                            {/* Overzicht van alle gemeenten met het motie-archief */}
                            <Route path="/gemeenten" element={<Gemeenten />} />
                            {/* Gemeentelijk archief: /<gemeente>/moties */}
                            <Route path="/:gemeente/moties" element={<GemeenteMoties />} />
                            {/* Detailpagina van een motie uit het gemeentelijke archief */}
                            <Route
                              path="/:gemeente/moties/:notubizId"
                              element={<GemeenteMotieDetail />}
                            />
                            <Route path="/motie/:identifier" element={<MotieDetail />} />
                            <Route path="/motie-indienen" element={<MotieIndienen />} />
                            {/* Community-owned DAO-module */}
                            <Route path="/community" element={<Community />} />
                            <Route path="/community/hoe-het-werkt" element={<CommunityHowItWorks />} />
                            <Route path="/community/nieuw" element={<CommunityNewIdea />} />
                            <Route path="/community/idee/:id" element={<CommunityIdeaDetail />} />
                            <Route path="/admin" element={<Admin />} />
                            <Route path="/moderator" element={<Moderator />} />
                            <Route path="/privacy-voorwaarden" element={<PrivacyTerms />} />
                            <Route path="/help-ondersteuning" element={<HelpOndersteuning />} />
                            <Route path="/wachtwoord-reset" element={<ResetPassword />} />
                            <Route path="/email-bevestigen" element={<EmailBevestigen />} />
                            <Route path="*" element={<NotFound />} />
                          </Routes>
                        </Suspense>
                      </main>
                      <Footer />
                    </div>
                  } />
                </Routes>
              </BrowserRouter>
            </TooltipProvider>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

export default App;
