import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}", "./stories/**/*.{ts,tsx}"],
  darkMode: ["class", ".dark"],
  theme: {
    extend: {
      colors: {
        border: "var(--border)",
        input: "var(--border)",
        ring: "var(--ring)",
        background: "var(--background)",
        "secondary-background": "var(--secondary-background)",
        foreground: "var(--foreground)",
        main: {
          DEFAULT: "var(--main)",
          foreground: "var(--main-foreground)",
        },
        primary: {
          DEFAULT: "var(--main)",
          foreground: "var(--main-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary-background)",
          foreground: "var(--foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--main)",
          foreground: "var(--main-foreground)",
        },
        popover: {
          DEFAULT: "var(--secondary-background)",
          foreground: "var(--foreground)",
        },
        card: {
          DEFAULT: "var(--secondary-background)",
          foreground: "var(--foreground)",
        },
      },
      borderRadius: {
        base: "5px",
        sm: "3px",
        md: "5px",
        lg: "5px",
        xl: "5px",
      },
      fontFamily: {
        sans: "var(--font-geist-sans)",
        mono: "var(--font-geist-mono)",
      },
      boxShadow: {
        shadow: "var(--shadow)",
        "shadow-sm": "var(--shadow-sm)",
      },
    },
  },
  plugins: [],
};

export default config;
