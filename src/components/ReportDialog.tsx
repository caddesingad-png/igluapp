import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api";
import { t } from "@/lib/i18n";

const REASONS = [
  { value: "offensive", label: t("Conteúdo ofensivo ou discriminatório") },
  { value: "sexual", label: t("Nudez ou conteúdo sexual") },
  { value: "harassment", label: t("Assédio ou bullying") },
  { value: "spam", label: t("Spam ou golpe") },
  { value: "copyright", label: t("Usa conteúdo de outra pessoa") },
  { value: "incorrect", label: t("Informação errada ou perigosa") },
  { value: "other", label: t("Outro motivo") },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: "set" | "user" | "ai";
  targetId?: string;
  /** Texto anexado à denúncia (ex.: a resposta da IA). */
  context?: string;
}

const ReportDialog = ({ open, onOpenChange, targetType, targetId, context }: Props) => {
  const { user } = useAuth();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (!user || !reason) return;
    setSending(true);
    const { error } = await (supabase.from("content_reports" as any) as any).insert({
      reporter_id: user.id,
      target_type: targetType,
      target_id: targetId ?? null,
      reason,
      details: [details.trim(), context].filter(Boolean).join("\n---\n").slice(0, 2000) || null,
    });
    setSending(false);
    // 23505: a pessoa já tinha denunciado este item.
    if (error && error.code !== "23505") { toast.error(errorMessage(error)); return; }
    toast.success(t("Denúncia recebida. Nossa equipe analisa em até 24 horas."));
    setReason(""); setDetails("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md !bg-card max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Denunciar")}</DialogTitle>
          <DialogDescription>{t("Sua denúncia é anônima para a outra pessoa. Qual é o problema?")}</DialogDescription>
        </DialogHeader>
        <div role="radiogroup" className="space-y-1.5">
          {REASONS.map((r) => (
            <button
              key={r.value} type="button" role="radio" aria-checked={reason === r.value} onClick={() => setReason(r.value)}
              className={`w-full min-h-[44px] px-4 rounded-md border text-left font-body text-[14px] transition-colors ${
                reason === r.value ? "border-primary bg-primary/10 text-foreground" : "border-border text-foreground"}`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <Textarea placeholder={t("Detalhes (opcional)")} value={details} maxLength={500} rows={2} onChange={(e) => setDetails(e.target.value)} />
        <Button onClick={submit} disabled={!reason || sending} className="w-full">
          {sending ? t("Enviando...") : t("Enviar denúncia")}
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default ReportDialog;
