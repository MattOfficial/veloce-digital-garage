"use client";

import { useThemeStore } from "@/store/theme-store";
import { Switch } from "@mattofficial/veloce-ui";
import { Sun, Moon } from "lucide-react";

interface ThemeToggleProps {
  variant?: "default" | "compact";
}

export function ThemeToggle({ variant = "default" }: ThemeToggleProps) {
  const { theme, toggleTheme } = useThemeStore();
  const isDark = theme === "dark";

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-base border-2 border-border bg-secondary-background text-foreground shadow-shadow-sm transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Toggle theme"
      >
        {isDark ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4 text-foreground" />
        )}
      </button>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        {isDark ? (
          <Moon className="h-4 w-4 text-foreground" />
        ) : (
          <Sun className="h-4 w-4 text-amber-500" />
        )}
        <span className="text-sm font-heading">
          {isDark ? "Dark Mode" : "Light Mode"}
        </span>
      </div>
      <Switch
        checked={isDark}
        onCheckedChange={toggleTheme}
        aria-label="Toggle dark mode"
      />
    </div>
  );
}
