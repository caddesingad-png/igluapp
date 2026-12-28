import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false, // registrado em src/main.tsx, só no site
      includeAssets: ["favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"],
      workbox: {
        // Pre-cache all built assets (CSS, JS, HTML, fonts, icons)
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2,woff,webp}"],
        // Ensure old caches are cleaned up on new deployments
        cleanupOutdatedCaches: true,
        // Skip waiting so new SW activates immediately
        skipWaiting: true,
        clientsClaim: true,
        // Offline fallback
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/~oauth/],
        runtimeCaching: [
          // Product images — cache-first
          {
            urlPattern: /^https:\/\/hsjwzymmyfmjexwdezoa\.supabase\.co\/storage\/v1\/object\/public\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "product-images",
              expiration: { maxEntries: 300, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // API: sempre a versão nova quando há internet; a cópia local é só para uso offline.
          // (Antes a cópia antiga vinha primeiro e um produto recém-editado aparecia com os dados velhos.)
          {
            urlPattern: /^https:\/\/hsjwzymmyfmjexwdezoa\.supabase\.co\/rest\/v1\/.*/i,
            handler: "NetworkFirst",
            options: {
              cacheName: "supabase-api",
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [200] },
            },
          },
          // Supabase Auth — network-only (never cache)
          {
            urlPattern: /^https:\/\/hsjwzymmyfmjexwdezoa\.supabase\.co\/auth\/.*/i,
            handler: "NetworkOnly",
          },
        ],
      },
      manifest: {
        name: "Iglu",
        short_name: "Iglu",
        description: "Seu cantinho de maquiagem, organizado",
        id: "/",
        lang: "pt-BR",
        categories: ["lifestyle", "shopping"],
        theme_color: "#F7F3EF",
        background_color: "#F7F3EF",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        icons: [
          {
            src: "/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom"],
  },
}));
