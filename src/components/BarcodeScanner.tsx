import { useEffect, useRef, useState, useCallback } from "react";
import { BrowserMultiFormatReader, IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { X, Loader2 } from "lucide-react";
import { t } from "@/lib/i18n";

interface BarcodeScannerProps {
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

const BarcodeScanner = ({ onDetected, onClose }: BarcodeScannerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const detectedRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const handleDetected = useCallback(
    (barcode: string) => {
      if (detectedRef.current) return;
      detectedRef.current = true;
      controlsRef.current?.stop();
      onDetectedRef.current(barcode);
    },
    []
  );

  useEffect(() => {
    // Só códigos de produto: um QR code qualquer não deve virar busca.
    const reader = new BrowserMultiFormatReader(new Map([[DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E,
    ]]]));
    let cancelled = false;

    const start = async () => {
      try {
        if (!videoRef.current) return;

        // facingMode funciona em qualquer idioma; procurar "back" no nome da câmera falhava em português.
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } } },
          videoRef.current,
          (result) => { if (result) handleDetected(result.getText()); }
        );

        // Fechou antes da câmera abrir: desliga agora, senão ela ficaria ligada em segundo plano.
        if (cancelled) { controls.stop(); return; }
        controlsRef.current = controls;
        setReady(true);
      } catch (e: any) {
        if (cancelled) return;
        setError(e?.name === "NotAllowedError"
          ? t("Permita o acesso à câmera nos ajustes do aparelho para escanear.")
          : t("Não foi possível acessar a câmera"));
      }
    };

    start();

    return () => {
      cancelled = true;
      controlsRef.current?.stop();
    };
  }, [handleDetected]);

  const handleClose = () => {
    controlsRef.current?.stop();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black flex flex-col items-center justify-center safe-top safe-bottom safe-x">
      {/* Close */}
      <button
        onClick={handleClose}
        data-overlay
        aria-label={t("Fechar")} style={{ top: "calc(1.25rem + var(--sat))" }}
        className="absolute right-5 z-10 w-11 h-11 rounded-full bg-white/20 flex items-center justify-center"
      >
        <X className="w-5 h-5 text-white" />
      </button>

      <p style={{ top: "calc(2rem + var(--sat))" }} className="absolute left-1/2 -translate-x-1/2 text-white text-sm font-medium z-10 whitespace-nowrap">
        {t("Aponte para o código de barras")}
      </p>

      {/* Video */}
      <div className="relative w-full max-w-sm aspect-[3/4] overflow-hidden">
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          muted
          playsInline
        />

        {/* Scanning overlay */}
        {ready && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-56 h-36 relative">
              <span className="absolute top-0 left-0 w-8 h-8 border-t-[3px] border-l-[3px] border-primary rounded-tl-lg" />
              <span className="absolute top-0 right-0 w-8 h-8 border-t-[3px] border-r-[3px] border-primary rounded-tr-lg" />
              <span className="absolute bottom-0 left-0 w-8 h-8 border-b-[3px] border-l-[3px] border-primary rounded-bl-lg" />
              <span className="absolute bottom-0 right-0 w-8 h-8 border-b-[3px] border-r-[3px] border-primary rounded-br-lg" />
              <div className="absolute inset-x-2 top-1/2 h-0.5 bg-primary/80 animate-pulse" />
            </div>
          </div>
        )}

        {/* Loading */}
        {!ready && !error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-white animate-spin" />
            <p className="text-white text-sm">{t("Iniciando câmera…")}</p>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-6 px-6 text-center">
          <p className="text-white/80 text-sm mb-4">{error}</p>
          <button
            onClick={handleClose}
            className="px-6 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-medium"
          >
            {t("Fechar")}
          </button>
        </div>
      )}

      <p className="absolute bottom-10 text-white/60 text-xs">
        {t("Toque em X para preencher manualmente")}
      </p>
    </div>
  );
};

export default BarcodeScanner;
