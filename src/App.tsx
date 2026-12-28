import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { t } from "@/lib/i18n";
import ErrorBoundary from "@/components/ErrorBoundary";
import UpdateGate from "@/components/UpdateGate";
import BottomNav from "@/components/BottomNav";
import InstallPrompt from "@/components/InstallPrompt";
import OfflineIndicator from "@/components/OfflineIndicator";
import igluLogo from "@/assets/iglu-logo.svg";
import Library from "./pages/Library";

const Onboarding = lazy(() => import("@/components/Onboarding"));
const Auth = lazy(() => import("./pages/Auth"));
const Sets = lazy(() => import("./pages/Sets"));
const History = lazy(() => import("./pages/History"));
const AddProduct = lazy(() => import("./pages/AddProduct"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const SetForm = lazy(() => import("./pages/SetForm"));
const SetDetail = lazy(() => import("./pages/SetDetail"));
const PublicSetView = lazy(() => import("./pages/PublicSetView"));
const UserProfile = lazy(() => import("./pages/UserProfile"));
const ProductReview = lazy(() => import("./pages/ProductReview"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const DeleteAccountInfo = lazy(() => import("./pages/DeleteAccountInfo"));

const LOGO_FILTER = "brightness(0) saturate(100%) invert(10%) sepia(8%) saturate(800%) hue-rotate(340deg) brightness(90%) contrast(90%)";
const WELCOME_SEEN = "iglu-welcome-seen";

const Splash = () => (
  <div className="min-h-dvh flex flex-col items-center justify-center gap-4">
    <div className="w-20 h-20 rounded-full glass-panel shadow-soft flex items-center justify-center animate-breathe">
      <img src={igluLogo} alt="IGLU" className="h-6 opacity-80" style={{ filter: LOGO_FILTER }} />
    </div>
  </div>
);

const Page = ({ children }: { children: React.ReactNode }) => {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <Suspense fallback={<Splash />}>{children}</Suspense>;
};

/** Páginas que as lojas exigem abertas ao público, sem login. */
const legalRoutes = [
  ...["/termos", "/terms"].map((p) => <Route key={p} path={p} element={<Terms />} />),
  ...["/privacidade", "/privacy"].map((p) => <Route key={p} path={p} element={<Privacy />} />),
  ...["/excluir-conta", "/delete-account"].map((p) => <Route key={p} path={p} element={<DeleteAccountInfo />} />),
];

const PUBLIC_PATH = /^\/(termos|terms|privacidade|privacy|excluir-conta|delete-account|forgot-password|reset-password|auth(\/callback)?|sets\/[^/]+\/public)\/?$/;

const AppRoutes = () => {
  const { user, loading, isRecoveryFlow, connectionError } = useAuth();
  // useLocation (e não window.location) faz esta decisão ser refeita a cada navegação.
  const { pathname } = useLocation();
  const [welcomeSeen, setWelcomeSeen] = useState(() => !!localStorage.getItem(WELCOME_SEEN));

  useEffect(() => {
    // A apresentação é mostrada antes do cadastro; aqui só registramos que já passou por ela.
    if (user) {
      void supabase.from("profiles").update({ onboarding_completed: true } as any)
        .eq("user_id", user.id).eq("onboarding_completed", false).then(() => {});
    }
  }, [user]);

  if (connectionError && !user && !PUBLIC_PATH.test(pathname)) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-5 px-8 text-center">
        <div className="w-16 h-16 rounded-full glass-panel shadow-soft flex items-center justify-center">
          <img src={igluLogo} alt="IGLU" className="h-5 opacity-70" style={{ filter: LOGO_FILTER }} />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-[20px] text-foreground">{t("Não foi possível conectar")}</h1>
          <p className="font-body font-light text-[14px] text-muted-foreground max-w-xs">
            {t("O serviço está temporariamente indisponível. Verifique sua conexão e tente novamente.")}
          </p>
        </div>
        <button
          onClick={() => window.location.reload()}
          className="min-h-[44px] px-6 rounded-full bg-primary text-primary-foreground font-body text-[14px] active:scale-[0.98] transition-transform"
        >
          {t("Tentar novamente")}
        </button>
      </div>
    );
  }

  if (loading) return <Splash />;

  if (!user) {
    if (!welcomeSeen && !PUBLIC_PATH.test(pathname)) {
      return (
        <Page>
          <Onboarding onComplete={() => { localStorage.setItem(WELCOME_SEEN, "1"); setWelcomeSeen(true); }} />
        </Page>
      );
    }
    return (
      <Page>
        <Routes>
          {legalRoutes}
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/sets/:id/public" element={<PublicSetView />} />
          <Route path="*" element={<Auth />} />
        </Routes>
      </Page>
    );
  }

  if (isRecoveryFlow || pathname === "/reset-password") return <Page><ResetPassword /></Page>;
  if (pathname === "/auth/callback") return <Page><AuthCallback /></Page>;

  return (
    <>
      <OfflineIndicator />
      <Page>
        <Routes>
          {legalRoutes}
          <Route path="/library" element={<Library />} />
          <Route path="/sets" element={<Sets />} />
          <Route path="/sets/new" element={<SetForm key="new" />} />
          <Route path="/sets/:id/public" element={<PublicSetView />} />
          <Route path="/sets/:id/edit" element={<SetForm key="edit" />} />
          <Route path="/sets/:id" element={<SetDetail />} />
          <Route path="/history" element={<History />} />
          <Route path="/profile" element={<Navigate to={`/user/${user.id}`} replace />} />
          <Route path="/user/:userId" element={<UserProfile />} />
          <Route path="/add-product" element={<AddProduct key="new" />} />
          <Route path="/edit-product/:id" element={<AddProduct key="edit" />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/review" element={<ProductReview />} />
          <Route path="*" element={<Navigate to="/library" replace />} />
        </Routes>
      </Page>
      <BottomNav />
      <InstallPrompt />
    </>
  );
};

const App = () => (
  <ErrorBoundary>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <UpdateGate />
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </ErrorBoundary>
);

export default App;
