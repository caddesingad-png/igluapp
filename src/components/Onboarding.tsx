import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ChevronRight, BookOpen, TrendingUp, Layers, Plus } from "lucide-react";
import igluLogo from "@/assets/iglu-logo.svg";
import welcomeImg from "@/assets/onboarding-welcome.png";
import libraryImg from "@/assets/onboarding-library.png";
import spendingImg from "@/assets/onboarding-spending.png";
import setsImg from "@/assets/onboarding-sets.png";
import addImg from "@/assets/onboarding-add.png";
import { t } from "@/lib/i18n";

interface OnboardingProps {
  onComplete: () => void;
}

interface SlideData {
  image: string;
  icon: React.ReactNode;
  tag: string;
  title: string;
  description: string;
  bgColor: string;
}

const slides: SlideData[] = [
  {
    image: welcomeImg,
    icon: null,
    tag: t("Bem-vinda"),
    title: t("Sua coleção de maquiagem,\norganizada"),
    description:
      t("O IGLU te ajuda a organizar sua coleção, acompanhar gastos e montar looks incríveis — tudo em um só lugar."),
    bgColor: "hsl(30 25% 93%)",
  },
  {
    image: libraryImg,
    icon: <BookOpen className="w-3.5 h-3.5" />,
    tag: t("Biblioteca"),
    title: t("Seu catálogo\nde maquiagens"),
    description:
      t("Escaneie códigos de barras ou adicione produtos manualmente. Nunca esqueça o que você tem — e nunca compre duplicado."),
    bgColor: "hsl(30 30% 90%)",
  },
  {
    image: spendingImg,
    icon: <TrendingUp className="w-3.5 h-3.5" />,
    tag: t("Finanças"),
    title: t("Saiba onde\nseu dinheiro vai"),
    description:
      t("Defina um orçamento mensal de beleza, acompanhe suas compras e veja para quais categorias vai a maior parte dos gastos."),
    bgColor: "hsl(30 25% 92%)",
  },
  {
    image: setsImg,
    icon: <Layers className="w-3.5 h-3.5" />,
    tag: t("SETs"),
    title: t("Monte o seu\nlook perfeito"),
    description:
      t("Agrupe produtos em SETs para cada ocasião — brilho do dia, balada, trabalho. Compartilhe seus favoritos com o mundo."),
    bgColor: "hsl(38 30% 90%)",
  },
  {
    image: addImg,
    icon: <Plus className="w-3.5 h-3.5" />,
    tag: t("Começar"),
    title: t("Adicione seu\nprimeiro produto"),
    description:
      t("Sua coleção está esperando para ser construída. Escaneie um código de barras ou preencha os dados — leva menos de um minuto."),
    bgColor: "hsl(30 25% 93%)",
  },
];

const Onboarding = ({ onComplete }: OnboardingProps) => {
  const [current, setCurrent] = useState(0);
  const navigate = useNavigate();

  const isLast = current === slides.length - 1;

  const go = (to: string) => { onComplete(); navigate(to); };
  const handleSkip = () => go("/auth");
  const handleNext = () => (isLast ? go("/auth?signup=1") : setCurrent((c) => c + 1));

  const slide = slides[current];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background overflow-hidden safe-top safe-bottom safe-x">
      {/* Skip / Já tenho conta */}
      <div className="absolute right-5 z-10" style={{ top: "calc(1.25rem + var(--sat))" }}>
        <button
          onClick={handleSkip}
          className="flex items-center gap-1 min-h-[44px] font-body text-[13px] text-foreground/70 px-3 py-1.5 rounded-md hover:bg-muted transition-colors"
        >
          {t("Já tenho conta")}
        </button>
      </div>

      {/* Slide */}
      <div key={current} className="flex flex-col flex-1 animate-fade-in">
        {/* Image area */}
        <div
          className="relative flex-1 flex items-center justify-center px-8 pt-16 pb-4"
          style={{ backgroundColor: slide.bgColor }}
        >
          {current === 0 && (
            <img
              src={igluLogo}
              alt="IGLU"
              className="absolute top-6 left-6 h-6 opacity-70"
              style={{ filter: "brightness(0) saturate(100%) invert(10%) sepia(8%) saturate(800%) hue-rotate(340deg) brightness(90%) contrast(90%)" }}
            />
          )}
          <img
            src={slide.image}
            alt={slide.tag}
            className="w-full max-w-xs object-contain drop-shadow-xl"
            style={{ maxHeight: "52vh" }}
          />
        </div>

        {/* Text + actions */}
        <div className="flex flex-col px-6 pt-7 pb-10 gap-4 bg-background">
          {/* Tag */}
          <div className="flex items-center gap-1.5 text-primary uppercase tracking-[0.12em]" style={{ fontSize: "11px", fontWeight: 600 }}>
            {slide.icon}
            {slide.tag}
          </div>

          {/* Title */}
          <h2 className="font-display text-[26px] font-normal text-foreground leading-tight whitespace-pre-line">
            {slide.title}
          </h2>

          {/* Description */}
          <p className="font-body font-light text-[14px] text-muted-foreground leading-relaxed">
            {slide.description}
          </p>

          {/* Progress dots */}
          <div className="flex items-center gap-1.5">
            {slides.map((_, i) => (
              <button key={i} onClick={() => setCurrent(i)} aria-label={t("Tela {n}", { n: i + 1 })} className="py-3">
                <div
                  className="h-[3px] rounded-full transition-all duration-300"
                  style={{
                    width: i === current ? "24px" : "6px",
                    backgroundColor: i === current
                      ? "hsl(var(--foreground))"
                      : i < current
                      ? "hsl(var(--foreground)/0.3)"
                      : "hsl(var(--border))",
                  }}
                />
              </button>
            ))}
          </div>

          {/* CTA */}
          <Button onClick={handleNext} className="w-full gap-2">
            {isLast ? t("Criar minha conta") : t("Próximo")}
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
