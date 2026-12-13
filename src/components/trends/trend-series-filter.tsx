"use client";

import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { ui } from "@/content/en/ui";

export type TrendSeriesOption<T extends string> = {
  key: T;
  label: string;
  color: string;
  dashed?: boolean;
};

type TrendSeriesFilterProps<T extends string> = {
  options: readonly TrendSeriesOption<T>[];
  selected: readonly T[];
  onToggle: (key: T) => void;
  onSelectAll: () => void;
  className?: string;
};

export function TrendSeriesFilter<T extends string>({
  options,
  selected,
  onToggle,
  onSelectAll,
  className,
}: TrendSeriesFilterProps<T>) {
  const allSelected = selected.length === options.length;

  return (
    <div
      className={cn("flex flex-wrap items-center gap-2", className)}
      role="group"
      aria-label={ui.insights.explorer.filterLabel}
    >
      {options.length > 1 && (
        <button
          type="button"
          aria-pressed={allSelected}
          onClick={onSelectAll}
          className={cn(
            "inline-flex min-h-8 items-center gap-1.5 rounded-base border-2 px-2.5 py-1 text-xs font-heading transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            allSelected
              ? "border-border bg-main text-main-foreground shadow-shadow-sm"
              : "border-border bg-secondary-background text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {ui.insights.explorer.allSeries}
        </button>
      )}

      {options.map((option) => {
        const isActive = selected.includes(option.key);
        return (
          <button
            key={option.key}
            type="button"
            aria-pressed={isActive}
            onClick={() => onToggle(option.key)}
            className={cn(
              "inline-flex min-h-8 items-center gap-2 rounded-base border-2 px-2.5 py-1 text-xs font-heading transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isActive
                ? "border-border bg-secondary-background text-foreground shadow-shadow-sm"
                : "border-dashed border-border/50 bg-muted/50 text-muted-foreground opacity-65 hover:opacity-100",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "h-2.5 w-2.5 shrink-0 rounded-[2px] border border-border",
                option.dashed && "border-dashed",
              )}
              style={{ backgroundColor: option.color }}
            />
            <span>{option.label}</span>
            {isActive && <Check aria-hidden="true" className="h-3 w-3 opacity-80" />}
          </button>
        );
      })}
    </div>
  );
}
