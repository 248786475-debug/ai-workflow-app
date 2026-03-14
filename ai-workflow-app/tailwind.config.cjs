/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        dashboard: {
          50: "#effaff",
          100: "#d7f4ff",
          200: "#b6ebff",
          300: "#7ddfff",
          400: "#37cbff",
          500: "#12b5f3",
          600: "#0894cf",
          700: "#0d75a7",
          800: "#145f87",
          900: "#164f6f",
          950: "#0c324a"
        }
      },
      boxShadow: {
        dashboard: "0 24px 80px -32px rgba(14, 116, 144, 0.35)",
        card: "0 12px 40px -24px rgba(15, 23, 42, 0.28)"
      },
      borderRadius: {
        "4xl": "2rem"
      },
      keyframes: {
        "toast-in": {
          "0%": { opacity: "0", transform: "translateY(-14px) scale(0.98)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" }
        },
        "tab-in": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        },
        shine: {
          "0%": { transform: "translateX(-120%) skewX(-18deg)" },
          "100%": { transform: "translateX(220%) skewX(-18deg)" }
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.78" }
        }
      },
      animation: {
        "toast-in": "toast-in 220ms cubic-bezier(.22,1,.36,1)",
        "tab-in": "tab-in 280ms cubic-bezier(.22,1,.36,1)",
        shine: "shine 1.2s linear infinite",
        "pulse-soft": "pulseSoft 1.1s ease-in-out infinite"
      }
    }
  },
  plugins: []
};
