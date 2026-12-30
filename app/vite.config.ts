import { defineConfig, createLogger, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { brandDefaults } from "./src/config/branding";

// De standaard-assetsval uit de hologramkit. Het assetpad wordt
// altijd expliciet meegegeven, dus deze melding zegt niets.
function isHoloAssetFallback(msg: string): boolean {
  return msg.includes("../assets/") && msg.includes("import.meta.url");
}

// index.html staat statisch in de repo, dus de merknaam en de publieke URL
// komen er bij de build in via deze tokens. Zonder env-vars is dat de
// standaardnaam; een fork zet de VITE_-vars en krijgt meteen de eigen naam.
function brandHtmlPlugin(env: Record<string, string | undefined>) {
  const naam = env.VITE_BRAND_NAME || brandDefaults.name;
  const publicUrl = (env.VITE_BRAND_PUBLIC_URL || brandDefaults.publicUrl).replace(/\/$/, "");
  const twitter = env.VITE_BRAND_TWITTER ?? brandDefaults.twitter;
  return {
    name: "brand-html",
    transformIndexHtml(html: string) {
      return html
        .replace(/__BRAND_NAME__/g, () => naam)
        .replace(/__BRAND_PUBLIC_URL__/g, () => publicUrl)
        .replace(/__BRAND_TWITTER__/g, () => twitter);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env };
  return {
    server: {
      host: "::",
      port: 8080,
    },
    plugins: [
      brandHtmlPlugin(env),
      react(),
      mode === 'development' &&
      componentTagger(),
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    // De hologramkit heeft een standaardpad voor runtime-assets
    // (new URL("../assets/", import.meta.url)). Het assetpad wordt altijd
    // expliciet meegegeven, dus die fallback wordt nooit gebruikt. Vite meldt
    // dat bij elke build, dus die ene melding filteren we weg. Alle andere
    // waarschuwingen blijven zichtbaar.
    customLogger: {
      ...createLogger(),
      warn(msg, options) {
        if (isHoloAssetFallback(msg)) return;
        createLogger().warn(msg, options);
      },
      warnOnce(msg, options) {
        if (isHoloAssetFallback(msg)) return;
        createLogger().warnOnce(msg, options);
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom'],
            ui: ['@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu', '@radix-ui/react-toast'],
            // xlsx is groot en wordt alleen door de bulk-upload gebruikt.
            // Zonder eigen chunk trok het de hele Admin-chunk omhoog.
            xlsx: ['xlsx'],
          },
        },
      },
      cssCodeSplit: true,
      cssMinify: true,
    },
  };
});
