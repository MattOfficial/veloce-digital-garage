import { cn } from "@/lib/utils";

/**
 * A Neobrutalism status badge for tables and metric summaries.
 *
 * Uses solid high-contrast pastel fills in light mode and deep high-contrast
 * fills in dark mode, framed by the shared `border-2 border-border` stroke.
 */
export const PILL_TONES = {
  neutral: "bg-muted text-foreground",
  blue: "bg-sky-200 text-black dark:bg-sky-900 dark:text-sky-100",
  emerald: "bg-emerald-200 text-black dark:bg-emerald-900 dark:text-emerald-100",
  amber: "bg-amber-200 text-black dark:bg-amber-900 dark:text-amber-100",
  rose: "bg-rose-200 text-black dark:bg-rose-900 dark:text-rose-100",
  violet: "bg-violet-200 text-black dark:bg-violet-900 dark:text-violet-100",
  cyan: "bg-cyan-200 text-black dark:bg-cyan-900 dark:text-cyan-100",
  orange: "bg-orange-200 text-black dark:bg-orange-900 dark:text-orange-100",
} as const;

export type PillTone = keyof typeof PILL_TONES;

export function Pill({
  tone = "neutral",
  className,
  children,
}: {
  tone?: PillTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-base border-2 border-border px-2.5 py-0.5 text-xs font-heading shadow-shadow-sm",
        PILL_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A filled square/dot indicator in the pill's own colour. */
export function PillDot({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("h-1.5 w-1.5 shrink-0 rounded-full bg-current", className)}
    />
  );
}
