import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";
import { clearPrivateData } from "@/lib/apiCache";
import { loadCurrency } from "@/lib/currency";
import { hideSplash } from "@/lib/native";

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isRecoveryFlow: boolean;
  connectionError: boolean;
  finishRecovery: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/**
 * Um único provedor para o app inteiro. Antes cada tela criava o próprio ouvinte de sessão,
 * com verificações, temporizadores e avisos duplicados.
 */
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRecoveryFlow, setIsRecoveryFlow] = useState(false);
  const [connectionError, setConnectionError] = useState(false);
  const userId = useRef<string | null>(null);

  useEffect(() => {
    const applySession = (next: Session | null) => {
      setSession(next);
      setConnectionError(false);
      setLoading(false);
      // O Supabase reenvia a sessão ao renovar o token e ao voltar para o app. Manter o mesmo
      // objeto `user` evita que as telas recarreguem e apaguem o que está sendo digitado.
      setUser((prev) => (prev && next?.user && prev.id === next.user.id && prev.email === next.user.email ? prev : next?.user ?? null));
      const id = next?.user?.id ?? null;
      if (id && id !== userId.current) setTimeout(() => { void loadCurrency(id); }, 0);
      userId.current = id;
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "PASSWORD_RECOVERY") setIsRecoveryFlow(true);
      if (event === "SIGNED_OUT") { setIsRecoveryFlow(false); void clearPrivateData(); }
      // Sessão inicial vazia pode ser só falta de rede ao renovar o token; getSession() abaixo distingue.
      if (event === "INITIAL_SESSION" && !next) return;
      applySession(next);
    });

    const timeoutId = setTimeout(() => { setConnectionError(true); setLoading(false); }, 8000);
    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!data.session && error?.name === "AuthRetryableFetchError") { setConnectionError(true); setLoading(false); }
        else applySession(data.session);
      })
      .catch(() => { setConnectionError(true); setLoading(false); })
      .finally(() => clearTimeout(timeoutId));

    return () => { clearTimeout(timeoutId); subscription.unsubscribe(); };
  }, []);

  useEffect(() => { if (!loading) hideSplash(); }, [loading]);

  const finishRecovery = useCallback(() => setIsRecoveryFlow(false), []);

  const signOut = useCallback(async () => {
    // signOut não lança exceção em falha de rede: devolve { error } e mantém a sessão no aparelho.
    const { error } = await supabase.auth.signOut();
    await clearPrivateData();
    if (error) {
      // Nem scope: "local" remove a sessão sem internet, então apagamos o token diretamente.
      Object.keys(localStorage).filter((k) => /^sb-.*-auth-token/.test(k)).forEach((k) => localStorage.removeItem(k));
      window.location.replace("/auth");
    }
  }, []);

  const value = useMemo(
    () => ({ user, session, loading, isRecoveryFlow, connectionError, finishRecovery, signOut }),
    [user, session, loading, isRecoveryFlow, connectionError, finishRecovery, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthState => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return ctx;
};
