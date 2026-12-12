"use client";

import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@mattofficial/veloce-ui";

const METRIC_TONES = {
  emerald: {
    bar: "bg-emerald-300 dark:bg-emerald-700",
    chip: "bg-emerald-200 text-black dark:bg-emerald-900 dark:text-emerald-100",
    value: "text-emerald-700 dark:text-emerald-300",
  },
  rose: {
    bar: "bg-rose-300 dark:bg-rose-700",
    chip: "bg-rose-200 text-black dark:bg-rose-900 dark:text-rose-100",
    value: "text-rose-700 dark:text-rose-300",
  },
  blue: {
    bar: "bg-sky-300 dark:bg-sky-700",
    chip: "bg-sky-200 text-black dark:bg-sky-900 dark:text-sky-100",
    value: "text-sky-700 dark:text-sky-300",
  },
  amber: {
    bar: "bg-amber-300 dark:bg-amber-700",
    chip: "bg-amber-200 text-black dark:bg-amber-900 dark:text-amber-100",
    value: "text-amber-800 dark:text-amber-300",
  },
  violet: {
    bar: "bg-violet-300 dark:bg-violet-700",
    chip: "bg-violet-200 text-black dark:bg-violet-900 dark:text-violet-100",
    value: "text-violet-700 dark:text-violet-300",
  },
  teal: {
    bar: "bg-teal-300 dark:bg-teal-700",
    chip: "bg-teal-200 text-black dark:bg-teal-900 dark:text-teal-100",
    value: "text-teal-700 dark:text-teal-300",
  },
  sky: {
    bar: "bg-cyan-300 dark:bg-cyan-700",
    chip: "bg-cyan-200 text-black dark:bg-cyan-900 dark:text-cyan-100",
    value: "text-cyan-700 dark:text-cyan-300",
  },
} as const;

export type MetricTone = keyof typeof METRIC_TONES;

export function MetricCard({
  label,
  value,
  hint,
  tone,
  icon,
  action,
}: {
  label: string;
  value: string;
  /** Plain text, or nodes when a caller needs to colour part of it. */
  hint?: React.ReactNode;
  tone: MetricTone;
  icon: React.ReactNode;
  /** Sits beside the icon — the unit picker on the fuel page uses it. */
  action?: React.ReactNode;
}) {
  const tones = METRIC_TONES[tone];

  return (
    <Card className="relative h-full gap-4 overflow-hidden pt-0 pb-5">
      <div
        aria-hidden="true"
        className={cn("h-2 w-full border-b-2 border-border", tones.bar)}
      />
      <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 px-5 pb-0">
        <CardTitle className="text-sm font-heading text-muted-foreground">
          {label}
        </CardTitle>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-base border-2 border-border shadow-shadow-sm",
              tones.chip,
            )}
          >
            {icon}
          </span>
          {action}
        </div>
      </CardHeader>
      <CardContent className="relative z-10 px-5">
        <div
          className={cn(
            "break-words text-3xl font-heading tracking-tight tabular-nums",
            tones.value,
          )}
        >
          {value}
        </div>
        {hint ? (
          <div className="mt-1 flex flex-wrap items-center gap-x-1 text-xs font-base text-muted-foreground">
            {hint}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
