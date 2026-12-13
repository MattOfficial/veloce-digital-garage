"use client";

import { format, parseISO } from "date-fns";
import { ArrowLeft, ArrowRight, CalendarDays, Sparkles } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ui } from "@/content/en/ui";
import type {
  DistanceTrendMonth,
  VehicleDistanceTrends,
} from "@/utils/distance-trends";
import { formatDistance, formatNumber } from "@/utils/formatting";
import { Button } from "@mattofficial/veloce-ui";

type DistanceDrilldownDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trends: VehicleDistanceTrends;
  selectedIndex: number;
  distanceUnit: string;
  onMoveMonth: (offset: -1 | 1) => void;
};

function CoverageBadge({
  coverage,
  coverageRatio,
}: Pick<DistanceTrendMonth, "coverage" | "coverageRatio">) {
  const styles =
    coverage === "full"
      ? "border-border bg-emerald-300 text-black dark:bg-emerald-900 dark:text-emerald-100"
      : coverage === "partial"
        ? "border-border bg-amber-300 text-black dark:bg-amber-900 dark:text-amber-100"
        : "border-border bg-muted text-muted-foreground";
  const label =
    coverage === "full"
      ? ui.insights.distanceTrends.coverage.full
      : coverage === "partial"
        ? ui.insights.distanceTrends.coverage.partial(
            Math.round(coverageRatio * 100),
          )
        : ui.insights.distanceTrends.coverage.none;

  return (
    <span
      className={`inline-flex w-fit items-center rounded-base border-2 px-2.5 py-0.5 text-[11px] font-heading shadow-shadow-sm ${styles}`}
    >
      {label}
    </span>
  );
}

export function DistanceDrilldownDialog({
  open,
  onOpenChange,
  trends,
  selectedIndex,
  distanceUnit,
  onMoveMonth,
}: DistanceDrilldownDialogProps) {
  const selected = trends.selectedMonth;
  const formatDistanceValue = (value: number | null, decimals = false) =>
    value == null
      ? ui.common.emptyValue
      : formatDistance(value, distanceUnit, { decimals: decimals ? 1 : 0 });

  const dailyChartConfig = {
    distance: {
      label: ui.insights.distanceTrends.estimatedDailyDistance,
      color: "#14b8a6",
    },
  } satisfies ChartConfig;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-0 gap-5 sm:max-w-4xl">
        <DialogHeader className="pr-10">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-xl sm:text-2xl">
              {ui.insights.distanceTrends.detailTitle(
                format(parseISO(`${selected.key}-01`), "MMMM yyyy"),
              )}
            </DialogTitle>
            <CoverageBadge
              coverage={selected.coverage}
              coverageRatio={selected.coverageRatio}
            />
          </div>
          <DialogDescription className="max-w-2xl leading-relaxed">
            {ui.insights.distanceTrends.detailDescription}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={ui.insights.distanceTrends.previousMonth}
            disabled={selectedIndex <= 0}
            onClick={() => onMoveMonth(-1)}
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">
              {ui.insights.distanceTrends.previousMonth}
            </span>
          </Button>
          <p className="text-xs font-medium text-muted-foreground">
            {selected.label}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={ui.insights.distanceTrends.nextMonth}
            disabled={
              selectedIndex < 0 || selectedIndex >= trends.months.length - 1
            }
            onClick={() => onMoveMonth(1)}
          >
            <span className="hidden sm:inline">
              {ui.insights.distanceTrends.nextMonth}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-base border-2 border-border bg-muted p-4 shadow-shadow-sm">
            <p className="text-xs text-muted-foreground">
              {ui.insights.distanceTrends.totalDistance}
            </p>
            <p className="mt-1 text-lg font-heading tabular-nums">
              {formatDistanceValue(selected.totalDistance)}
            </p>
          </div>
          <div className="rounded-base border-2 border-border bg-muted p-4 shadow-shadow-sm">
            <p className="text-xs text-muted-foreground">
              {ui.insights.distanceTrends.previousPeriod(
                trends.comparison.basis,
              )}
            </p>
            <p className="mt-1 text-lg font-heading tabular-nums">
              {formatDistanceValue(trends.comparison.previousDistance)}
            </p>
          </div>
          <div className="rounded-base border-2 border-border bg-muted p-4 shadow-shadow-sm">
            <p className="text-xs text-muted-foreground">
              {ui.insights.distanceTrends.dailyAverage}
            </p>
            <p className="mt-1 text-lg font-heading tabular-nums">
              {formatDistanceValue(
                selected.kpis.averageCoveredDayDistance,
                true,
              )}
            </p>
          </div>
          <div className="rounded-base border-2 border-border bg-muted p-4 shadow-shadow-sm">
            <p className="text-xs text-muted-foreground">
              {ui.insights.distanceTrends.evidenceCoverage}
            </p>
            <p className="mt-1 text-lg font-heading tabular-nums">
              {Math.round(selected.coverageRatio * 100)}%
            </p>
          </div>
        </div>

        <div className="min-w-0 overflow-hidden rounded-base border-2 border-border bg-secondary-background p-3 shadow-shadow-sm sm:p-5">
          <div className="mb-4">
            <p className="font-semibold">
              {ui.insights.distanceTrends.dailyTitle}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {ui.insights.distanceTrends.dailyDescription}
            </p>
          </div>
          {selected.hasData ? (
            <ChartContainer
              config={dailyChartConfig}
              className="aspect-auto h-[260px] w-full min-w-0 sm:h-[300px]"
            >
              <AreaChart
                data={selected.dailyPoints}
                margin={{ top: 12, right: 10, left: -14, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="daily-distance-fill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor="var(--color-distance)"
                      stopOpacity={0.4}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--color-distance)"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--border)"
                  strokeDasharray="3 5"
                  opacity={0.35}
                />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={18}
                  fontSize={11}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={46}
                  fontSize={11}
                  tickFormatter={(value) =>
                    formatNumber(Number(value), { maximumFractionDigits: 1 })
                  }
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(_, payload) => {
                        const point = payload?.[0]?.payload as
                          | { label?: string }
                          | undefined;
                        return point?.label ?? "";
                      }}
                      valueFormatter={(value) =>
                        formatDistanceValue(Number(value), true)
                      }
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="distance"
                  stroke="var(--color-distance)"
                  strokeWidth={2.5}
                  fill="url(#daily-distance-fill)"
                  connectNulls={false}
                  dot={false}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ChartContainer>
          ) : (
            <div className="grid min-h-[260px] place-items-center px-5 text-center">
              <div>
                <CalendarDays className="mx-auto h-7 w-7 text-muted-foreground" />
                <p className="mt-3 font-medium">
                  {ui.insights.distanceTrends.noDailyTitle}
                </p>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  {ui.insights.distanceTrends.noDailyDescription}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-base border-2 border-border bg-secondary-background p-4 shadow-shadow-sm">
            <p className="text-xs text-muted-foreground">
              {ui.insights.distanceTrends.peakEstimatedDay}
            </p>
            <p className="mt-1 text-sm font-heading">
              {selected.kpis.peakDay
                ? `${selected.kpis.peakDay.label} · ${formatDistanceValue(selected.kpis.peakDay.distance, true)}`
                : ui.common.emptyValue}
            </p>
          </div>
          <div className="rounded-base border-2 border-border bg-secondary-background p-4 shadow-shadow-sm">
            <p className="text-xs text-muted-foreground">
              {ui.insights.distanceTrends.readingDays}
            </p>
            <p className="mt-1 text-sm font-heading">{selected.readingCount}</p>
          </div>
          <div className="rounded-base border-2 border-border bg-secondary-background p-4 shadow-shadow-sm">
            <p className="text-xs text-muted-foreground">
              {ui.insights.distanceTrends.interpolationSpan}
            </p>
            <p className="mt-1 text-sm font-heading">
              {selected.kpis.largestInterpolationSpanDays == null
                ? ui.common.emptyValue
                : ui.insights.distanceTrends.days(
                    selected.kpis.largestInterpolationSpanDays,
                  )}
            </p>
          </div>
        </div>

        <div className="rounded-base border-2 border-border bg-muted p-4 shadow-shadow-sm">
          <p className="flex items-center gap-2 text-sm font-heading">
            <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            {ui.insights.distanceTrends.methodTitle}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {ui.insights.distanceTrends.methodDescription}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
