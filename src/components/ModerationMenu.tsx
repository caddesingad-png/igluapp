import { useState } from "react";
import { Ban, Flag, MoreVertical } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import ConfirmDialog from "@/components/ConfirmDialog";
import ReportDialog from "@/components/ReportDialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage } from "@/lib/api";
import { t } from "@/lib/i18n";

interface Props {
  /** Pessoa que publicou o conteúdo. */
  authorId: string;
  setId?: string;
  onBlocked: () => void;
}

/** Denunciar e bloquear: obrigatório na Apple (1.2) e no Google Play para conteúdo de usuárias. */
const ModerationMenu = ({ authorId, setId, onBlocked }: Props) => {
  const { user } = useAuth();
  const [reporting, setReporting] = useState(false);
  const [blocking, setBlocking] = useState(false);
  if (!user || user.id === authorId) return null;

  const block = async () => {
    const { error } = await (supabase.from("user_blocks" as any) as any).insert({ blocker_id: user.id, blocked_id: authorId });
    if (error && error.code !== "23505") { toast.error(errorMessage(error)); return; }
    toast.success(t("Pessoa bloqueada."));
    onBlocked();
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button aria-label={t("Mais opções")} className="w-11 h-11 -mr-2 flex items-center justify-center text-foreground">
            <MoreVertical className="w-[18px] h-[18px]" strokeWidth={1.5} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem className="py-3 gap-2" onSelect={() => setReporting(true)}>
            <Flag className="w-4 h-4" /> {setId ? t("Denunciar SET") : t("Denunciar perfil")}
          </DropdownMenuItem>
          <DropdownMenuItem className="py-3 gap-2 text-destructive" onSelect={() => setBlocking(true)}>
            <Ban className="w-4 h-4" /> {t("Bloquear pessoa")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ReportDialog open={reporting} onOpenChange={setReporting} targetType={setId ? "set" : "user"} targetId={setId ?? authorId} />
      <ConfirmDialog
        open={blocking} onOpenChange={setBlocking} destructive
        title={t("Bloquear esta pessoa?")}
        description={t("Vocês deixam de ver os perfis e SETs uma da outra. Você pode desfazer em Configurações.")}
        confirmLabel={t("Bloquear")} onConfirm={block}
      />
    </>
  );
};

export default ModerationMenu;
