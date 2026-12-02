import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ivory: "#FBF7F1",
        cream: "#F4ECE2",
        beige: "#EADFD1",
        sand: "#D9C8B4",
        champagne: { DEFAULT: "#B8955A", light: "#D9BF8C", soft: "#EFE2C8", deep: "#8E6F3C" },
        blush: { DEFAULT: "#E7C3BD", soft: "#F5E3DF", deep: "#C98F88" },
        espresso: { DEFAULT: "#2A1C16", soft: "#4A3830", muted: "#7B6A60" },
        line: "#E8DDD0"
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', "Georgia", "serif"],
        sans: ["Manrope", "system-ui", "sans-serif"]
      },
      boxShadow: {
        soft: "0 10px 30px -12px rgba(42,28,22,0.18)",
        card: "0 2px 10px -2px rgba(42,28,22,0.06), 0 12px 32px -18px rgba(42,28,22,0.22)",
        glow: "0 8px 30px -6px rgba(184,149,90,0.55)"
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
