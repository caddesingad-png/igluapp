import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  // Identificador já usado no projeto original. Não mude: as lojas tratariam como outro app.
  appId: "com.iglu.app",
  appName: "IGLU",
  webDir: "dist",
  backgroundColor: "#F7F3EF",
  ios: { contentInset: "never" },
  plugins: {
    SplashScreen: { launchShowDuration: 4000, launchAutoHide: true, backgroundColor: "#F7F3EF", showSpinner: false },
    SystemBars: { style: "LIGHT", insetsHandling: "css", initialViewportFitValue: "cover" },
  },
};

export default config;
