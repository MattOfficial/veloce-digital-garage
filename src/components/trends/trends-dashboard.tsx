"use client";

import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  CircleDollarSign,
  DatabaseZap,
  Fuel,
  Gauge,
  Minus,
  MousePointerClick,
  ReceiptText,
  Route,
  Sparkles,
} from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";

import { MetricCard } from "@/components/metric-card";
import { DistanceDrilldownDialog } from "@/components/trends/distance-drilldown-dialog";
import { TrendExplorerCard } from "@/components/trends/trend-explorer-card";
import {
  TrendSeriesFilter,
  type TrendSeriesOption,
} from "@/components/trends/trend-series-filter";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ui } from "@/content/en/ui";
import { cn } from "@/lib/utils";
import { useUserStore } from "@/store/user-store";
import type { VehicleWithLogs } from "@/types/database";
import {
  getRefillDisplayString,
  getStatusClassName,
} from "@/utils/cadence-predictions";
import {
  getEvEfficiencyPrecision,
  type EvEfficiencyUnit,
  type FuelEfficiencyUnit,
} from "@/utils/efficiency-units";
import {
  formatDistance,
  formatMoneyExact,
  formatNumber,
} from "@/utils/formatting";
import type { FuelAnalyticsMode } from "@/utils/fuel-analytics";
import {
  TRENDS_RANGE_OPTIONS,
  buildVehicleTrendsDashboard,
  toggleTrendSeries,
  type TrendsRangeMonths,
} from "@/utils/trends-analytics";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@mattofficial/veloce-ui";

type TrendsDashboardProps = {
  vehicle: VehicleWithLogs;
  currencySymbol: string;
  distanceUnit: "km" | "miles";
};

type SegmentChartKey = "costPerDistance" | "efficiency";
type DistanceMiniKey = "distance" | "rollingDistanceAverage";

const SEGMENT_CHART_KEYS: readonly SegmentChartKey[] = [
  "costPerDistance",
  "efficiency",
];
const DISTANCE_MINI_KEYS: readonly DistanceMiniKey[] = [
  "distance",
  "rollingDistanceAverage",
];

function ComparisonDirectionIcon({
  direction,
}: {
  direction: "up" | "down" | "steady" | "unavailable";
}) {
  if (direction === "up") return <ArrowUpRight className="h-4 w-4" />;
  if (direction === "down") return <ArrowDownRight className="h-4 w-4" />;
  return <Minus className="h-4 w-4" />;
}

export function TrendsDashboard({
  vehicle,
  currencySymbol,
  distanceUnit,
}: TrendsDashboardProps) {
  const { getVolumeUnit, getFuelEconomyUnit, getEvEfficiencyUnit } =
    useUserStore();

  const volumeUnit = getVolumeUnit();
  const defaultFuelEfficiencyUnit = getFuelEconomyUnit();
  const defaultEvEfficiencyUnit = getEvEfficiencyUnit();

  const [rangeMonths, setRangeMonths] = useState<TrendsRangeMonths>(12);
  const [preferredAnalysisMode, setPreferredAnalysisMode] =
    useState<FuelAnalyticsMode>("fuel");
  const [selectedFuelEfficiencyUnit, setSelectedFuelEfficiencyUnit] =
    useState<FuelEfficiencyUnit | null>(null);
  const [selectedEvEfficiencyUnit, setSelectedEvEfficiencyUnit] =
    useState<EvEfficiencyUnit | null>(null);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const [segmentSeries, setSegmentSeries] = useState<SegmentChartKey[]>([
    "costPerDistance",
    "efficiency",
  ]);
  const [distanceMiniSeries, setDistanceMiniSeries] = useState<
    DistanceMiniKey[]
  >([...DISTANCE_MINI_KEYS]);

  const activeFuelEfficiencyUnit =
    selectedFuelEfficiencyUnit ?? defaultFuelEfficiencyUnit;
  const activeEvEfficiencyUnit =
    selectedEvEfficiencyUnit ?? defaultEvEfficiencyUnit;

  const now = useMemo(() => new Date(), []);

  const overview = useMemo(
    () =>
      buildVehicleTrendsDashboard(vehicle, {
        monthCount: rangeMonths,
        endDate: now,
        preferredAnalysisMode,
        distanceUnit,
        volumeUnit,
        fuelEfficiencyUnit: activeFuelEfficiencyUnit,
        evEfficiencyUnit: activeEvEfficiencyUnit,
      }),
    [
      activeEvEfficiencyUnit,
      activeFuelEfficiencyUnit,
      distanceUnit,
      now,
      preferredAnalysisMode,
      rangeMonths,
      vehicle,
      volumeUnit,
    ],
  );

  const defaultMonthKey =
    [...overview.distanceTrends.months]
      .reverse()
      .find((month) => month.hasData)?.key ??
    overview.distanceTrends.months.at(-1)?.key ??
    format(now, "yyyy-MM");

  const effectiveMonthKey = overview.distanceTrends.months.some(
    (month) => month.key === selectedMonthKey,
  )
    ? (selectedMonthKey as string)
    : defaultMonthKey;

  const dashboard = useMemo(
    () =>
      buildVehicleTrendsDashboard(vehicle, {
        monthCount: rangeMonths,
        endDate: now,
        preferredAnalysisMode,
        distanceUnit,
        volumeUnit,
        fuelEfficiencyUnit: activeFuelEfficiencyUnit,
        evEfficiencyUnit: activeEvEfficiencyUnit,
        selectedMonthKey: effectiveMonthKey,
      }),
    [
      activeEvEfficiencyUnit,
      activeFuelEfficiencyUnit,
      distanceUnit,
      effectiveMonthKey,
      now,
      preferredAnalysisMode,
      rangeMonths,
      vehicle,
      volumeUnit,
    ],
  );

  const mode = dashboard.activeAnalysisMode;
  const consumptionUnitShort =
    mode === "charge"
      ? "kWh"
      : volumeUnit === "Liters"
        ? "L"
        : volumeUnit === "Gallons (UK)"
          ? "UK gal"
          : "US gal";
  const unitPriceUnit = consumptionUnitShort;
  const efficiencyPrecision =
    mode === "charge" ? getEvEfficiencyPrecision(activeEvEfficiencyUnit) : 2;

  const formatCurrency = (value: number) =>
    formatMoneyExact(value, currencySymbol);
  const formatDistanceValue = (value: number | null, decimals = false) =>
    value == null
      ? ui.common.emptyValue
      : formatDistance(value, distanceUnit, { decimals: decimals ? 1 : 0 });

  const openMonth = (monthKey: string) => {
    setSelectedMonthKey(monthKey);
    setDialogOpen(true);
  };

  const handleDialogOpenChange = (open: boolean) => {
    setDialogOpen(open);
    if (!open) setSelectedMonthKey(null);
  };

  const selectedIndex = dashboard.distanceTrends.months.findIndex(
    (month) => month.key === effectiveMonthKey,
  );

  const moveMonth = (offset: -1 | 1) => {
    const next = dashboard.distanceTrends.months[selectedIndex + offset];
    if (next) setSelectedMonthKey(next.key);
  };

  const currentMonthDistance =
    dashboard.distanceTrends.months.at(-1)?.totalDistance ?? null;
  const allInCostPerDistance =
    dashboard.rangeAllInCostPerDistance ??
    dashboard.lifetimeAllInCostPerDistance;

  const recentSegments = dashboard.segmentPoints.slice(-10);
  const segmentChartConfig = {
    costPerDistance: {
      label: ui.insights.explorer.series.segmentCostPerDistance(distanceUnit),
      color: "#f59e0b",
    },
    efficiency: {
      label: ui.insights.explorer.series.economy(
        mode,
        dashboard.efficiencyUnitLabel,
      ),
      color: "#10b981",
    },
  } satisfies ChartConfig;

  const segmentSeriesOptions: readonly TrendSeriesOption<SegmentChartKey>[] = [
    {
      key: "costPerDistance",
      label: ui.insights.explorer.series.segmentCostPerDistance(distanceUnit),
      color: "#f59e0b",
    },
    {
      key: "efficiency",
      label: ui.insights.explorer.series.economy(
        mode,
        dashboard.efficiencyUnitLabel,
      ),
      color: "#10b981",
    },
  ];

  const distanceMiniConfig = {
    distance: {
      label: ui.insights.distanceTrends.estimatedDistance,
      color: "#14b8a6",
    },
    rollingDistanceAverage: {
      label: ui.insights.distanceTrends.rollingAverage,
      color: "#a78bfa",
    },
  } satisfies ChartConfig;

  const distanceMiniOptions: readonly TrendSeriesOption<DistanceMiniKey>[] = [
    {
      key: "distance",
      label: ui.insights.distanceTrends.estimatedDistance,
      color: "#14b8a6",
    },
    {
      key: "rollingDistanceAverage",
      label: ui.insights.distanceTrends.rollingAverage,
      color: "#a78bfa",
      dashed: true,
    },
  ];

  const hasDistanceData = dashboard.monthlyPoints.some(
    (point) => point.distance != null,
  );
  const hasSegmentData = recentSegments.some(
    (segment) =>
      (segmentSeries.includes("costPerDistance") &&
        segment.costPerDistance != null) ||
      (segmentSeries.includes("efficiency") && segment.efficiency != null),
  );

  const comparisonText =
    dashboard.distanceTrends.comparison.percentageChange == null
      ? ui.insights.distanceTrends.comparisonUnavailable
      : ui.insights.distanceTrends.comparison(
          Math.abs(
            Math.round(dashboard.distanceTrends.comparison.percentageChange),
          ),
          dashboard.distanceTrends.comparison.direction,
          dashboard.distanceTrends.comparison.basis,
        );

  const costMixItems = [
    {
      key: "fuel" as const,
      label: ui.insights.costMix.fuel,
      value: dashboard.rangeSpend.fuel,
      colorClass: "bg-amber-500",
    },
    {
      key: "maintenance" as const,
      label: ui.insights.costMix.maintenance,
      value: dashboard.rangeSpend.maintenance,
      colorClass: "bg-sky-500",
    },
    {
      key: "other" as const,
      label: ui.insights.costMix.other,
      value: dashboard.rangeSpend.other,
      colorClass: "bg-violet-500",
    },
  ];

  const peakDriverLabel = dashboard.peakCostMonth
    ? ui.insights.costMix[dashboard.peakCostMonth.topDriver]
    : null;

  const hasCadenceData = dashboard.cadence.status !== "insufficient-data";

  const showSegmentCostAxis = segmentSeries.includes("costPerDistance");
  const showSegmentEfficiencyAxis = segmentSeries.includes("efficiency");

  return (
    <div className="min-w-0 space-y-5">
      {/* Top Toolbar: Hybrid Fuel/Charge Mode + Time Range */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {dashboard.canToggleAnalysisMode ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-heading uppercase tracking-wider text-muted-foreground">
              {ui.insights.analysisModeTitle}
            </span>
            <Tabs
              value={mode}
              onValueChange={(value) =>
                setPreferredAnalysisMode(value === "charge" ? "charge" : "fuel")
              }
            >
              <TabsList className="grid h-9 w-[220px] grid-cols-2">
                <TabsTrigger value="fuel" disabled={!dashboard.hasFuelLogs}>
                  {ui.insights.analysisMode.fuel}
                </TabsTrigger>
                <TabsTrigger value="charge" disabled={!dashboard.hasChargeLogs}>
                  {ui.insights.analysisMode.charge}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        ) : (
          <div />
        )}

        <div
          className="grid w-full grid-cols-3 rounded-base border-2 border-border bg-secondary-background p-1 shadow-shadow-sm sm:w-[230px]"
          role="group"
          aria-label={ui.insights.distanceTrends.rangeLabel}
        >
          {TRENDS_RANGE_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={rangeMonths === option}
              onClick={() => setRangeMonths(option)}
              className={cn(
                "rounded-base border-2 px-3 py-1 text-xs font-heading transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                rangeMonths === option
                  ? "border-border bg-main text-main-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {ui.insights.dashboard.windowLabel(option)}
            </button>
          ))}
        </div>
      </div>

      {/* Row 1: Dense 4-Card KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="min-w-0">
          <MetricCard
            tone="blue"
            icon={<CircleDollarSign className="h-4 w-4" />}
            label={ui.insights.dashboard.windowSpendLabel(rangeMonths)}
            value={formatCurrency(dashboard.rangeSpend.total)}
            hint={ui.insights.dashboard.windowSpendHint(
              formatCurrency(dashboard.averageMonthlySpend),
              formatCurrency(dashboard.ownership.totalCost),
            )}
          />
        </div>

        <div className="min-w-0">
          <MetricCard
            tone="teal"
            icon={<Route className="h-4 w-4" />}
            label={ui.insights.dashboard.distanceCardLabel(rangeMonths)}
            value={formatDistanceValue(dashboard.trailingDistance)}
            hint={ui.insights.dashboard.distanceCardHint(
              formatDistanceValue(currentMonthDistance),
              formatDistanceValue(dashboard.typicalMonthDistance),
            )}
          />
        </div>

        <div className="min-w-0">
          <MetricCard
            tone="rose"
            icon={<Activity className="h-4 w-4" />}
            label={ui.insights.dashboard.runningCostPerDistanceLabel(
              distanceUnit,
            )}
            value={
              allInCostPerDistance != null
                ? formatCurrency(allInCostPerDistance)
                : ui.common.emptyValue
            }
            hint={
              dashboard.energyCostPerDistance != null
                ? ui.insights.dashboard.runningCostPerDistanceHint(
                    formatCurrency(dashboard.energyCostPerDistance),
                    distanceUnit,
                  )
                : dashboard.rangeAllInCostPerDistance == null &&
                    dashboard.lifetimeAllInCostPerDistance != null
                  ? ui.insights.dashboard.runningCostLifetimeFallback
                  : ui.insights.distanceTrends.notEnoughEvidence
            }
          />
        </div>

        <div className="min-w-0">
          <MetricCard
            tone="emerald"
            icon={
              mode === "charge" ? (
                <Sparkles className="h-4 w-4" />
              ) : (
                <Gauge className="h-4 w-4" />
              )
            }
            label={ui.insights.dashboard.efficiencyCardLabel(mode)}
            value={
              dashboard.averageEfficiency != null
                ? `${dashboard.averageEfficiency.toFixed(efficiencyPrecision)} ${dashboard.efficiencyUnitLabel}`
                : ui.common.emptyValue
            }
            hint={
              dashboard.unitPriceSummary.latest != null ? (
                <>
                  <span>
                    {ui.insights.dashboard.efficiencyLatestRateHint(
                      formatCurrency(dashboard.unitPriceSummary.latest),
                      unitPriceUnit,
                    )}
                  </span>
                  {dashboard.unitPriceSummary.changePercent != null && (
                    <span
                      className={
                        dashboard.unitPriceSummary.direction === "up"
                          ? "text-rose-700 dark:text-rose-300"
                          : dashboard.unitPriceSummary.direction === "down"
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-muted-foreground"
                      }
                    >
                      · {dashboard.unitPriceSummary.changePercent > 0 ? "+" : ""}
                      {dashboard.unitPriceSummary.changePercent.toFixed(1)}%
                    </span>
                  )}
                </>
              ) : (
                ui.insights.dashboard.noEfficiencyInWindow(mode)
              )
            }
          />
        </div>
      </div>

      {/* Row 2: Hero Reusable Trend Explorer */}
      <TrendExplorerCard
        dashboard={dashboard}
        currencySymbol={currencySymbol}
        distanceUnit={distanceUnit}
        consumptionUnitShort={consumptionUnitShort}
        unitPriceUnit={unitPriceUnit}
        fuelEfficiencyUnit={activeFuelEfficiencyUnit}
        evEfficiencyUnit={activeEvEfficiencyUnit}
        onFuelEfficiencyUnitChange={setSelectedFuelEfficiencyUnit}
        onEvEfficiencyUnitChange={setSelectedEvEfficiencyUnit}
        selectedMonthKey={selectedMonthKey}
        onOpenMonth={openMonth}
      />

      {/* Row 3: Two Always-Visible Complementary Graphs */}
      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Recent Segments Economy & Cost per Distance */}
        <div className="min-w-0 lg:col-span-6">
          <Card className="flex h-full min-w-0 flex-col overflow-hidden">
            <CardHeader className="border-b-2 border-border pb-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Fuel className="h-4 w-4 text-amber-500" />
                {ui.insights.segmentPulse.title(mode)}
              </CardTitle>
              <CardDescription>
                {ui.insights.segmentPulse.description(mode, distanceUnit)}
              </CardDescription>
            </CardHeader>
            <CardContent className="min-w-0 flex-1 space-y-3 px-3 pb-4 pt-4 sm:px-5">
              <TrendSeriesFilter
                options={segmentSeriesOptions}
                selected={segmentSeries}
                onToggle={(key) =>
                  setSegmentSeries((prev) =>
                    toggleTrendSeries(prev, key, SEGMENT_CHART_KEYS),
                  )
                }
                onSelectAll={() => setSegmentSeries([...SEGMENT_CHART_KEYS])}
              />

              {hasSegmentData ? (
                <ChartContainer
                  config={segmentChartConfig}
                  className="aspect-auto h-[230px] w-full min-w-0 sm:h-[250px]"
                >
                  <ComposedChart
                    data={recentSegments}
                    margin={{ top: 12, right: 10, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      vertical={false}
                      stroke="var(--border)"
                      strokeDasharray="3 5"
                      opacity={0.3}
                    />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      minTickGap={16}
                      fontSize={11}
                    />
                    {showSegmentCostAxis && showSegmentEfficiencyAxis ? (
                      <>
                        <YAxis
                          yAxisId="cost"
                          orientation="left"
                          tickLine={false}
                          axisLine={false}
                          width={50}
                          fontSize={11}
                          tickFormatter={(value) =>
                            `${currencySymbol}${Number(value).toFixed(1)}`
                          }
                        />
                        <YAxis
                          yAxisId="eff"
                          orientation="right"
                          tickLine={false}
                          axisLine={false}
                          width={46}
                          fontSize={11}
                          tickFormatter={(value) =>
                            formatNumber(Number(value), {
                              maximumFractionDigits: 1,
                            })
                          }
                        />
                      </>
                    ) : showSegmentCostAxis ? (
                      <YAxis
                        yAxisId="cost"
                        orientation="left"
                        tickLine={false}
                        axisLine={false}
                        width={50}
                        fontSize={11}
                        tickFormatter={(value) =>
                          `${currencySymbol}${Number(value).toFixed(1)}`
                        }
                      />
                    ) : (
                      <YAxis
                        yAxisId="eff"
                        orientation="left"
                        tickLine={false}
                        axisLine={false}
                        width={46}
                        fontSize={11}
                        tickFormatter={(value) =>
                          formatNumber(Number(value), {
                            maximumFractionDigits: 1,
                          })
                        }
                      />
                    )}
                    <ChartTooltip
                      content={
                        <ChartTooltipContent
                          className="min-w-44"
                          labelFormatter={(_, payload) => {
                            const point = payload?.[0]?.payload as
                              | { fullLabel?: string }
                              | undefined;
                            return point?.fullLabel ?? "";
                          }}
                          valueFormatter={(value, name) => {
                            const numeric = Number(value);
                            if (name === "costPerDistance") {
                              return `${formatCurrency(numeric)} / ${distanceUnit}`;
                            }
                            return `${numeric.toFixed(efficiencyPrecision)} ${dashboard.efficiencyUnitLabel}`;
                          }}
                        />
                      }
                    />
                    {showSegmentCostAxis && (
                      <Line
                        yAxisId="cost"
                        type="monotone"
                        dataKey="costPerDistance"
                        name="costPerDistance"
                        stroke="var(--color-costPerDistance)"
                        strokeWidth={2.5}
                        connectNulls={false}
                        dot={{
                          r: 3,
                          fill: "var(--color-costPerDistance)",
                          strokeWidth: 0,
                        }}
                        activeDot={{ r: 5 }}
                      />
                    )}
                    {showSegmentEfficiencyAxis && (
                      <Line
                        yAxisId="eff"
                        type="monotone"
                        dataKey="efficiency"
                        name="efficiency"
                        stroke="var(--color-efficiency)"
                        strokeWidth={2.5}
                        connectNulls={false}
                        dot={{
                          r: 3,
                          fill: "var(--color-efficiency)",
                          strokeWidth: 0,
                        }}
                        activeDot={{ r: 5 }}
                      />
                    )}
                  </ComposedChart>
                </ChartContainer>
              ) : (
                <div className="grid min-h-[230px] place-items-center px-5 text-center text-sm text-muted-foreground">
                  {ui.insights.segmentPulse.empty(mode)}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Monthly Distance & Daily Drilldown */}
        <div className="min-w-0 lg:col-span-6">
          <Card className="flex h-full min-w-0 flex-col overflow-hidden">
            <CardHeader className="border-b-2 border-border pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Route className="h-4 w-4 text-teal-500" />
                  {ui.insights.distanceTrends.chartTitle}
                </CardTitle>
                <span className="rounded-base border-2 border-border bg-teal-300 px-2 py-0.5 text-[11px] font-heading text-black shadow-shadow-sm dark:bg-teal-900 dark:text-teal-100">
                  {ui.insights.distanceTrends.estimatedBadge}
                </span>
              </div>
              <CardDescription>
                {ui.insights.distanceTrends.chartDescription}
              </CardDescription>
            </CardHeader>
            <CardContent className="min-w-0 flex-1 space-y-3 px-3 pb-4 pt-4 sm:px-5">
              <TrendSeriesFilter
                options={distanceMiniOptions}
                selected={distanceMiniSeries}
                onToggle={(key) =>
                  setDistanceMiniSeries((prev) =>
                    toggleTrendSeries(prev, key, DISTANCE_MINI_KEYS),
                  )
                }
                onSelectAll={() =>
                  setDistanceMiniSeries([...DISTANCE_MINI_KEYS])
                }
              />

              {hasDistanceData ? (
                <>
                  <ChartContainer
                    config={distanceMiniConfig}
                    className="aspect-auto h-[210px] w-full min-w-0 sm:h-[220px]"
                  >
                    <ComposedChart
                      data={dashboard.monthlyPoints}
                      margin={{ top: 10, right: 10, left: -14, bottom: 0 }}
                      className="cursor-pointer"
                      onClick={(state) => {
                        const point = state?.activePayload?.[0]?.payload as
                          | { key?: string }
                          | undefined;
                        if (point?.key) openMonth(point.key);
                      }}
                    >
                      <defs>
                        <linearGradient
                          id="mini-distance-fill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="var(--color-distance)"
                            stopOpacity={0.35}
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
                        opacity={0.25}
                      />
                      <XAxis
                        dataKey="label"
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
                          formatNumber(Number(value), {
                            notation: "compact",
                            maximumFractionDigits: 1,
                          })
                        }
                      />
                      <ChartTooltip
                        content={
                          <ChartTooltipContent
                            className="min-w-44"
                            labelFormatter={(_, payload) => {
                              const point = payload?.[0]?.payload as
                                | { fullLabel?: string }
                                | undefined;
                              return point?.fullLabel ?? "";
                            }}
                            valueFormatter={(value) =>
                              formatDistanceValue(Number(value))
                            }
                          />
                        }
                      />
                      <ReferenceLine
                        x={
                          selectedMonthKey
                            ? dashboard.monthlyPoints.find(
                                (point) => point.key === selectedMonthKey,
                              )?.label
                            : undefined
                        }
                        stroke="var(--foreground)"
                        strokeDasharray="3 4"
                        strokeOpacity={0.28}
                      />
                      {distanceMiniSeries.includes("distance") && (
                        <Area
                          type="monotone"
                          dataKey="distance"
                          name="distance"
                          stroke="var(--color-distance)"
                          strokeWidth={2.5}
                          fill="url(#mini-distance-fill)"
                          connectNulls={false}
                          dot={{
                            r: 3,
                            fill: "var(--background)",
                            stroke: "var(--color-distance)",
                            strokeWidth: 2,
                          }}
                          activeDot={{ r: 5.5, strokeWidth: 2 }}
                        />
                      )}
                      {distanceMiniSeries.includes(
                        "rollingDistanceAverage",
                      ) && (
                        <Line
                          type="monotone"
                          dataKey="rollingDistanceAverage"
                          name="rollingDistanceAverage"
                          stroke="var(--color-rollingDistanceAverage)"
                          strokeWidth={2}
                          strokeDasharray="5 5"
                          dot={false}
                          connectNulls={false}
                        />
                      )}
                    </ComposedChart>
                  </ChartContainer>

                  <div
                    className="flex w-full max-w-full min-w-0 items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-1"
                    aria-label={ui.insights.distanceTrends.monthPickerLabel}
                  >
                    {dashboard.distanceTrends.months.map((month) => (
                      <button
                        key={month.key}
                        type="button"
                        aria-pressed={month.key === selectedMonthKey}
                        className={cn(
                          "min-h-8 shrink-0 rounded-base border-2 px-2.5 text-[11px] font-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          month.key === selectedMonthKey
                            ? "border-border bg-main text-main-foreground shadow-shadow-sm"
                            : "border-border bg-secondary-background text-muted-foreground hover:bg-muted hover:text-foreground",
                        )}
                        onClick={() => openMonth(month.key)}
                      >
                        {month.label}
                      </button>
                    ))}
                  </div>
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <MousePointerClick className="h-3.5 w-3.5 text-teal-500" />
                    {ui.insights.distanceTrends.clickHint}
                  </p>
                </>
              ) : (
                <div className="grid min-h-[230px] place-items-center px-5 text-center">
                  <div>
                    <Route className="mx-auto h-7 w-7 text-muted-foreground" />
                    <p className="mt-2 font-medium">
                      {ui.insights.distanceInsufficientDataTitle}
                    </p>
                    <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                      {ui.insights.distanceTrends.noChartDescription}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Row 4: Dense Diagnostic & Breakdown Info Cards */}
      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Cost Breakdown & Drivers */}
        <div className="min-w-0 lg:col-span-5">
          <Card className="h-full min-w-0">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ReceiptText className="h-4 w-4 text-sky-500" />
                {ui.insights.costBreakdown.title}
              </CardTitle>
              <CardDescription>
                {ui.insights.costBreakdown.description(rangeMonths)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {dashboard.rangeSpend.total > 0 ? (
                <>
                  <div className="flex h-3 w-full overflow-hidden rounded-base border-2 border-border bg-muted">
                    {costMixItems.map((item) => {
                      const pct =
                        (item.value / dashboard.rangeSpend.total) * 100;
                      if (pct <= 0) return null;
                      return (
                        <div
                          key={item.key}
                          className={cn(
                            "h-full border-r border-border last:border-r-0",
                            item.colorClass,
                          )}
                          style={{ width: `${pct}%` }}
                          title={`${item.label}: ${pct.toFixed(1)}%`}
                        />
                      );
                    })}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {costMixItems.map((item) => {
                      const pct =
                        dashboard.rangeSpend.total > 0
                          ? (item.value / dashboard.rangeSpend.total) * 100
                          : 0;
                      return (
                        <div
                          key={item.key}
                          className="rounded-base border-2 border-border bg-muted p-3 shadow-shadow-sm"
                        >
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span
                              aria-hidden="true"
                              className={cn(
                                "h-2.5 w-2.5 shrink-0 rounded-[2px] border border-border",
                                item.colorClass,
                              )}
                            />
                            <span className="truncate">{item.label}</span>
                          </div>
                          <p className="mt-1 text-sm font-heading tabular-nums">
                            {formatCurrency(item.value)}
                          </p>
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            {pct.toFixed(0)}%
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="rounded-base border-2 border-dashed border-border p-4 text-xs text-muted-foreground">
                  {ui.insights.costBreakdown.noSpending}
                </div>
              )}

              <div className="grid gap-2.5 border-t-2 border-border pt-3 sm:grid-cols-2">
                <div className="rounded-base border-2 border-border bg-secondary-background p-3 shadow-shadow-sm">
                  <p className="text-[11px] text-muted-foreground">
                    {ui.insights.peakCostMonth}
                  </p>
                  <p className="mt-0.5 text-sm font-heading tabular-nums">
                    {dashboard.peakCostMonth
                      ? formatCurrency(dashboard.peakCostMonth.total)
                      : ui.common.emptyValue}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {dashboard.peakCostMonth && peakDriverLabel
                      ? `${dashboard.peakCostMonth.fullLabel} · ${peakDriverLabel}`
                      : ui.insights.noCostDataDescription}
                  </p>
                </div>

                <div className="rounded-base border-2 border-border bg-secondary-background p-3 shadow-shadow-sm">
                  <p className="text-[11px] text-muted-foreground">
                    {ui.insights.costLastThirtyDays}
                  </p>
                  <p className="mt-0.5 text-sm font-heading tabular-nums">
                    {formatCurrency(dashboard.ownership.currentPeriodCost)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {dashboard.ownership.periodTrendPercent == null
                      ? ui.insights.noPreviousPeriod
                      : ui.insights.periodTrend(
                          Math.abs(
                            Math.round(dashboard.ownership.periodTrendPercent),
                          ),
                          dashboard.ownership.periodTrendPercent >= 0
                            ? "higher"
                            : "lower",
                        )}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Distance Pace & Odometer Coverage */}
        <div className="min-w-0 lg:col-span-4">
          <Card className="h-full min-w-0">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <DatabaseZap className="h-4 w-4 text-violet-500" />
                {ui.insights.distanceTrends.coverageTitle}
              </CardTitle>
              <CardDescription>
                {ui.insights.distanceTrends.coverageDescription(
                  dashboard.coveredDays,
                  dashboard.availableDays,
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-base border-2 border-border bg-muted p-3.5 shadow-shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    {ui.insights.distanceTrends.paceTitle}
                  </p>
                  <ComparisonDirectionIcon
                    direction={dashboard.distanceTrends.comparison.direction}
                  />
                </div>
                <p className="mt-1 text-base font-heading">
                  {format(
                    parseISO(`${dashboard.distanceTrends.selectedMonth.key}-01`),
                    "MMMM yyyy",
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {comparisonText}{" "}
                  <button
                    type="button"
                    className="font-semibold text-teal-700 hover:underline dark:text-teal-300"
                    onClick={() => openMonth(effectiveMonthKey)}
                  >
                    {ui.insights.distanceTrends.openDailyView} →
                  </button>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-base border-2 border-border bg-secondary-background p-3 shadow-shadow-sm">
                  <p className="text-[11px] text-muted-foreground">
                    {ui.insights.distanceTrends.evidenceCoverage}
                  </p>
                  <p className="mt-1 text-lg font-heading tabular-nums">
                    {Math.round(dashboard.overallCoverage * 100)}%
                  </p>
                </div>
                <div className="rounded-base border-2 border-border bg-secondary-background p-3 shadow-shadow-sm">
                  <p className="text-[11px] text-muted-foreground">
                    {ui.insights.distanceTrends.evidenceTitle}
                  </p>
                  <p className="mt-1 text-lg font-heading tabular-nums">
                    {dashboard.distanceTrends.dataQuality.usableReadingDays}
                  </p>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                {ui.insights.distanceTrends.evidenceDescription(
                  dashboard.distanceTrends.dataQuality.fuelObservations,
                  dashboard.distanceTrends.dataQuality.maintenanceObservations,
                )}
                {dashboard.distanceTrends.dataQuality
                  .discardedDecreasingReadings > 0 && (
                  <span className="mt-1 block text-amber-700 dark:text-amber-300">
                    {ui.insights.distanceTrends.decreasingReadings(
                      dashboard.distanceTrends.dataQuality
                        .discardedDecreasingReadings,
                    )}
                  </span>
                )}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Refueling / Charging Rhythm */}
        <div className="min-w-0 lg:col-span-3">
          <Card className="h-full min-w-0">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarClock className="h-4 w-4 text-amber-500" />
                {ui.insights.cadencePredictionsTitle(mode)}
              </CardTitle>
              <CardDescription>
                {ui.insights.cadencePredictionsDescription(
                  mode,
                  dashboard.cadence.sampleSize,
                  dashboard.cadence.confidence,
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {hasCadenceData ? (
                <>
                  <div className="rounded-base border-2 border-border bg-muted p-3.5 shadow-shadow-sm">
                    <p className="text-xs text-muted-foreground">
                      {ui.insights.refillFrequency(mode)}
                    </p>
                    <p className="mt-1 text-base font-heading tabular-nums">
                      {ui.insights.everyDays(
                        Math.round(dashboard.cadence.intervalDays ?? 0),
                      )}
                    </p>
                  </div>
                  <div className="rounded-base border-2 border-border bg-muted p-3.5 shadow-shadow-sm">
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarClock className="h-3.5 w-3.5" />
                      {ui.insights.estimatedNextRefill(mode)}
                    </p>
                    <p
                      className={cn(
                        "mt-1 text-base font-heading",
                        getStatusClassName(dashboard.cadence.status),
                      )}
                    >
                      {getRefillDisplayString(dashboard.cadence, mode)}
                    </p>
                  </div>
                </>
              ) : (
                <div className="rounded-base border-2 border-dashed border-border p-4 text-xs text-muted-foreground">
                  {ui.insights.insufficientDataDescription(mode)}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        {ui.insights.costMethodNote(format(now, "MMM yyyy"))}
      </p>

      <DistanceDrilldownDialog
        open={dialogOpen}
        onOpenChange={handleDialogOpenChange}
        trends={dashboard.distanceTrends}
        selectedIndex={selectedIndex}
        distanceUnit={distanceUnit}
        onMoveMonth={moveMonth}
      />
    </div>
  );
}
