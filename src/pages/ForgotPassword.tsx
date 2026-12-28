import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowLeft, MailCheck } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { appOrigin } from "@/lib/native";
import igluLogo from "@/assets/iglu-logo.svg";
import { t } from "@/lib/i18n";

const translateError = (err: unknown): string => {
  const m = String((err as Error)?.message ?? "").toLowerCase();
  if (m.includes("rate limit")) return t("Muitas tentativas. Aguarde um momento.");
  if (m.includes("invalid")) return t("E-mail inválido.");
  return errorMessage(err);
};

const ForgotPassword = () => {
  const [email, setEmail] = useState(() => sessionStorage.getItem("iglu-email") ?? "");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${appOrigin()}/reset-password`,
      });
      if (error) throw error;
      setSent(true);
    } catch (err: any) {
      toast.error(translateError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center bg-background screen-pad">
      <div className="w-full max-w-sm animate-fade-in">
        <div className="text-center mb-10">
          <img
            src={igluLogo}
            alt="IGLU"
            className="h-10 mx-auto mb-6"
            style={{ filter: "brightness(0) saturate(100%) invert(10%) sepia(8%) saturate(800%) hue-rotate(340deg) brightness(90%) contrast(90%)" }}
          />
          <h1 className="font-display text-[22px] text-foreground mb-2">
            {sent ? t("Confira seu e-mail") : t("Redefinir senha")}
          </h1>
          <p className="font-body font-light text-[14px] text-muted-foreground">
            {sent
              ? t("Enviamos um link de redefinição. Verifique sua caixa de entrada e spam.")
              : t("Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.")}
          </p>
        </div>

        {sent ? (
          <div className="flex flex-col items-center gap-6">
            <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center">
              <MailCheck className="w-6 h-6 text-primary" />
            </div>
            <Link to="/auth" className="font-body text-[13px] text-foreground hover:underline inline-flex items-center gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" />
              {t("Voltar para o login")}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="label-overline block">{t("E-mail")}</label>
              <Input
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t("Enviando...") : t("Enviar link de redefinição")}
            </Button>
            <p className="text-center pt-2">
              <Link to="/auth" className="font-body text-[13px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5">
                <ArrowLeft className="w-3.5 h-3.5" />
                {t("Voltar para o login")}
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
};

export default ForgotPassword;
