import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import igluLogo from "@/assets/iglu-logo.svg";
import { formatDay } from "@/lib/dates";
import { t } from "@/lib/i18n";

export interface LegalSection { title?: string; body: React.ReactNode }

const LegalPage = ({ title, updatedAt, sections }: { title: string; updatedAt?: string; sections: LegalSection[] }) => {
  const navigate = useNavigate();
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/", { replace: true }));
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-10 glass-header safe-top">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-2">
          <button aria-label={t("Voltar")} onClick={back} className="w-11 h-11 -ml-2 flex items-center justify-center rounded-md hover:bg-muted">
            <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
          </button>
          <img
            src={igluLogo} alt="IGLU" className="h-5"
            style={{ filter: "brightness(0) saturate(100%) invert(10%) sepia(8%) saturate(800%) hue-rotate(340deg) brightness(90%) contrast(90%)" }}
          />
        </div>
      </header>
      <main className="max-w-2xl mx-auto px-5 pt-10 pb-32">
        <h1 className="font-display text-[28px] text-foreground mb-1">{title}</h1>
        {updatedAt && (
          <p className="font-body text-[13px] text-muted-foreground mb-8">
            {t("Atualizado em {date}", { date: formatDay(updatedAt, { day: "numeric", month: "long", year: "numeric" }) })}
          </p>
        )}
        <div className="font-body text-[15px] text-foreground/90 leading-relaxed [&_h2]:text-[18px] [&_h2]:mt-8 [&_h2]:mb-3 [&_p]:mb-4 [&_ul]:mb-4 [&_ul]:pl-5 [&_ul]:list-disc [&_ol]:mb-4 [&_ol]:pl-5 [&_ol]:list-decimal [&_li]:mb-1.5 [&_a]:underline">
          {sections.map((s, i) => (
            <section key={i}>
              {s.title && <h2>{s.title}</h2>}
              {s.body}
            </section>
          ))}
        </div>
      </main>
    </div>
  );
};

export default LegalPage;
