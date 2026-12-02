import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Ranglar CSS o'zgaruvchilari orqali: mijoz ilovasi — champagne/espresso, admin panel — yashil/oq/qora (globals.css)
        ivory: "rgb(var(--c-ivory) / <alpha-value>)",
        cream: "rgb(var(--c-cream) / <alpha-value>)",
        beige: "rgb(var(--c-beige) / <alpha-value>)",
        sand: "rgb(var(--c-sand) / <alpha-value>)",
        champagne: {
          DEFAULT: "rgb(var(--c-champagne) / <alpha-value>)",
          light: "rgb(var(--c-champagne-light) / <alpha-value>)",
          soft: "rgb(var(--c-champagne-soft) / <alpha-value>)",
          deep: "rgb(var(--c-champagne-deep) / <alpha-value>)"
        },
        blush: {
          DEFAULT: "rgb(var(--c-blush) / <alpha-value>)",
          soft: "rgb(var(--c-blush-soft) / <alpha-value>)",
          deep: "rgb(var(--c-blush-deep) / <alpha-value>)"
        },
        espresso: {
          DEFAULT: "rgb(var(--c-espresso) / <alpha-value>)",
          soft: "rgb(var(--c-espresso-soft) / <alpha-value>)",
          muted: "rgb(var(--c-espresso-muted) / <alpha-value>)"
        },
        line: "rgb(var(--c-line) / <alpha-value>)"
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', "Georgia", "serif"],
        sans: ["Manrope", "system-ui", "sans-serif"]
      },
      boxShadow: {
        soft: "0 10px 30px -12px rgba(42,28,22,0.18)",
        card: "0 2px 10px -2px rgba(42,28,22,0.06), 0 12px 32px -18px rgba(42,28,22,0.22)",
        glow: "0 8px 30px -6px rgb(var(--c-champagne) / 0.55)"
      },
      borderRadius: { "4xl": "2rem" },
      keyframes: {
        fadeUp: { "0%": { opacity: "0", transform: "translateY(10px)" }, "100%": { opacity: "1", transform: "none" } },
        shimmer: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
        pulseRing: { "0%": { transform: "scale(.9)", opacity: ".7" }, "100%": { transform: "scale(1.35)", opacity: "0" } }
      },
      animation: {
        fadeUp: "fadeUp .55s cubic-bezier(.2,.7,.2,1) both",
        shimmer: "shimmer 2.4s linear infinite",
        pulseRing: "pulseRing 2s ease-out infinite"
      }
    }
  },
  plugins: []
};
export default config;
