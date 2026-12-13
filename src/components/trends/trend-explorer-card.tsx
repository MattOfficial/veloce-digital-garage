"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  ChevronDown,
  CircleDollarSign,
  Fuel,
  Gauge,
  MousePointerClick,
  ReceiptText,
  Route,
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
import { ui } from "@/content/en/ui";
import { cn } from "@/lib/utils";
import {
  EV_EFFICIENCY_UNITS,
  FUEL_EFFICIENCY_UNITS,
  getEvEfficiencyPrecision,
  isEvEfficiencyUnit,
  isFuelEfficiencyUnit,
  type EvEfficiencyUnit,
  type FuelEfficiencyUnit,
} from "@/utils/efficiency-units";
import {
  formatDistance,
  formatMoneyCompact,
  formatMoneyExact,
  formatNumber,
} from "@/utils/formatting";
import {
  toggleTrendSeries,
  type TrendsGranularity,
  type TrendsMetricMode,
  type VehicleTrendsDashboard,
} from "@/utils/trends-analytics";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@mattofficial/veloce-ui";

type SpendingSeriesKey =
  | "fuelCost"
  | "maintenanceCost"
  | "otherCost"
  | "totalCost";
type CostPerDistanceSeriesKey =
  | "fuelCostPerDistance"
  | "maintenanceCostPerDistance"
  | "otherCostPerDistance"
  | "totalCostPerDistance";
type EfficiencySeriesKey = "efficiency" | "unitPrice";
type ConsumptionSeriesKey = "consumptionVolume" | "unitPrice";
type DistanceSeriesKey = "distance" | "rollingDistanceAverage";

const ALL_SPENDING_KEYS: readonly SpendingSeriesKey[] = [
  "fuelCost",
  "maintenanceCost",
  "otherCost",
  "totalCost",
];
const ALL_COST_PER_DISTANCE_KEYS: readonly CostPerDistanceSeriesKey[] = [
  "fuelCostPerDistance",
  "maintenanceCostPerDistance",
  "otherCostPerDistance",
  "totalCostPerDistance",
];
const ALL_EFFICIENCY_KEYS: readonly EfficiencySeriesKey[] = [
  "efficiency",
  "unitPrice",
];
const ALL_CONSUMPTION_KEYS: readonly ConsumptionSeriesKey[] = [
  "consumptionVolume",
  "unitPrice",
];
const ALL_DISTANCE_KEYS: readonly DistanceSeriesKey[] = [
  "distance",
  "rollingDistanceAverage",
];

type TrendExplorerCardProps = {
  dashboard: VehicleTrendsDashboard;
  currencySymbol: string;
  distanceUnit: "km" | "miles";
  consumptionUnitShort: string;
  unitPriceUnit: string;
  fuelEfficiencyUnit: FuelEfficiencyUnit;
  evEfficiencyUnit: EvEfficiencyUnit;
  onFuelEfficiencyUnitChange: (unit: FuelEfficiencyUnit) => void;
  onEvEfficiencyUnitChange: (unit: EvEfficiencyUnit) => void;
  selectedMonthKey: string | null;
  onOpenMonth: (monthKey: string) => void;
};

export function TrendExplorerCard({
  dashboard,
  currencySymbol,
  distanceUnit,
  consumptionUnitShort,
  unitPriceUnit,
  fuelEfficiencyUnit,
  evEfficiencyUnit,
  onFuelEfficiencyUnitChange,
  onEvEfficiencyUnitChange,
  selectedMonthKey,
  onOpenMonth,
}: TrendExplorerCardProps) {
  const [metric, setMetric] = useState<TrendsMetricMode>("spending");
  const [granularity, setGranularity] = useState<TrendsGranularity>("monthly");

  const [spendingSeries, setSpendingSeries] = useState<SpendingSeriesKey[]>([
    ...ALL_SPENDING_KEYS,
  ]);
  const [costPerDistanceSeries, setCostPerDistanceSeries] = useState<
    CostPerDistanceSeriesKey[]
  >(["fuelCostPerDistance", "maintenanceCostPerDistance", "totalCostPerDistance"]);
  const [efficiencySeries, setEfficiencySeries] = useState<
    EfficiencySeriesKey[]
  >([...ALL_EFFICIENCY_KEYS]);
  const [consumptionSeries, setConsumptionSeries] = useState<
    ConsumptionSeriesKey[]
  >([...ALL_CONSUMPTION_KEYS]);
  const [distanceSeries, setDistanceSeries] = useState<DistanceSeriesKey[]>([
    ...ALL_DISTANCE_KEYS,
  ]);

  const mode = dashboard.activeAnalysisMode;
  const activeEfficiencyUnit =
    mode === "charge" ? evEfficiencyUnit : fuelEfficiencyUnit;
  const efficiencyPrecision =
    mode === "charge" ? getEvEfficiencyPrecision(evEfficiencyUnit) : 2;

  const metricTabs: Array<{
    key: TrendsMetricMode;
    label: string;
    icon: typeof CircleDollarSign;
  }> = [
    {
      key: "spending",
      label: ui.insights.explorer.metrics.spending.tab,
      icon: CircleDollarSign,
    },
    {
      key: "costPerDistance",
      label: ui.insights.explorer.metrics.costPerDistance.tab(distanceUnit),
      icon: Activity,
    },
    {
      key: "efficiency",
      label: ui.insights.explorer.metrics.efficiency.tab(mode),
      icon: Gauge,
    },
    {
      key: "consumption",
      label: ui.insights.explorer.metrics.consumption.tab(mode),
      icon: Fuel,
    },
    {
      key: "distance",
      label: ui.insights.explorer.metrics.distance.tab,
      icon: Route,
    },
  ];

  const chartConfig = useMemo(
    () =>
      ({
        fuelCost: { label: ui.insights.costMix.fuel, color: "#f59e0b" },
        maintenanceCost: {
          label: ui.insights.costMix.maintenance,
          color: "#38bdf8",
        },
        otherCost: { label: ui.insights.costMix.other, color: "#8b5cf6" },
        totalCost: {
          label: ui.insights.costMix.total,
          color: "var(--foreground)",
        },
        fuelCostPerDistance: {
          label: ui.insights.explorer.series.fuelCostPerDistance(distanceUnit),
          color: "#f59e0b",
        },
        maintenanceCostPerDistance: {
          label:
            ui.insights.explorer.series.maintenanceCostPerDistance(
              distanceUnit,
            ),
          color: "#38bdf8",
        },
        otherCostPerDistance: {
          label: ui.insights.explorer.series.otherCostPerDistance(distanceUnit),
          color: "#8b5cf6",
        },
        totalCostPerDistance: {
          label: ui.insights.explorer.series.totalCostPerDistance(distanceUnit),
          color: "var(--foreground)",
        },
        segmentCostPerDistance: {
          label:
            ui.insights.explorer.series.segmentCostPerDistance(distanceUnit),
          color: "#f59e0b",
        },
        efficiency: {
          label: ui.insights.explorer.series.economy(
            mode,
            activeEfficiencyUnit,
          ),
          color: "#10b981",
        },
        unitPrice: {
          label: ui.insights.explorer.series.unitPrice(mode, unitPriceUnit),
          color: "#f59e0b",
        },
        consumptionVolume: {
          label: ui.insights.explorer.series.consumption(
            mode,
            consumptionUnitShort,
          ),
          color: "#0ea5e9",
        },
        distance: {
          label: ui.insights.distanceTrends.estimatedDistance,
          color: "#14b8a6",
        },
        rollingDistanceAverage: {
          label: ui.insights.distanceTrends.rollingAverage,
          color: "#a78bfa",
        },
      }) satisfies ChartConfig,
    [
      activeEfficiencyUnit,
      consumptionUnitShort,
      distanceUnit,
      mode,
      unitPriceUnit,
    ],
  );

  const spendingOptions: readonly TrendSeriesOption<SpendingSeriesKey>[] = [
    { key: "fuelCost", label: ui.insights.costMix.fuel, color: "#f59e0b" },
    {
      key: "maintenanceCost",
      label: ui.insights.costMix.maintenance,
      color: "#38bdf8",
    },
    {
      key: "otherCost",
      label: ui.insights.costMix.other,
      color: "#8b5cf6",
      dashed: true,
    },
    {
      key: "totalCost",
      label: ui.insights.costMix.total,
      color: "var(--foreground)",
    },
  ];

  const costPerDistanceOptions: readonly TrendSeriesOption<CostPerDistanceSeriesKey>[] =
    [
      {
        key: "fuelCostPerDistance",
        label: ui.insights.explorer.series.fuelCostPerDistance(distanceUnit),
        color: "#f59e0b",
      },
      {
        key: "maintenanceCostPerDistance",
        label:
          ui.insights.explorer.series.maintenanceCostPerDistance(distanceUnit),
        color: "#38bdf8",
      },
      {
        key: "otherCostPerDistance",
        label: ui.insights.explorer.series.otherCostPerDistance(distanceUnit),
        color: "#8b5cf6",
        dashed: true,
      },
      {
        key: "totalCostPerDistance",
        label: ui.insights.explorer.series.totalCostPerDistance(distanceUnit),
        color: "var(--foreground)",
      },
    ];

  const efficiencyOptions: readonly TrendSeriesOption<EfficiencySeriesKey>[] = [
    {
      key: "efficiency",
      label: ui.insights.explorer.series.economy(mode, activeEfficiencyUnit),
      color: "#10b981",
    },
    {
      key: "unitPrice",
      label: ui.insights.explorer.series.unitPrice(mode, unitPriceUnit),
      color: "#f59e0b",
      dashed: true,
    },
  ];

  const consumptionOptions: readonly TrendSeriesOption<ConsumptionSeriesKey>[] =
    [
      {
        key: "consumptionVolume",
        label: ui.insights.explorer.series.consumption(
          mode,
          consumptionUnitShort,
        ),
        color: "#0ea5e9",
      },
      {
        key: "unitPrice",
        label: ui.insights.explorer.series.unitPrice(mode, unitPriceUnit),
        color: "#f59e0b",
        dashed: true,
      },
    ];

  const distanceOptions: readonly TrendSeriesOption<DistanceSeriesKey>[] = [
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

  const supportsGranularity =
    metric === "efficiency" || metric === "costPerDistance";
  const effectiveGranularity: TrendsGranularity = supportsGranularity
    ? granularity
    : "monthly";

  const chartData =
    effectiveGranularity === "segment"
      ? dashboard.segmentPoints.map((segment) => ({
          ...segment,
          segmentCostPerDistance: segment.costPerDistance,
        }))
      : dashboard.monthlyPoints;

  const hasData = (() => {
    switch (metric) {
      case "spending":
        return dashboard.monthlyPoints.some((point) => point.totalCost > 0);
      case "costPerDistance":
        if (effectiveGranularity === "segment") {
          return dashboard.segmentPoints.some(
            (segment) => segment.costPerDistance != null,
          );
        }
        return dashboard.monthlyPoints.some(
          (point) => point.totalCostPerDistance != null,
        );
      case "efficiency": {
        const showEff = efficiencySeries.includes("efficiency");
        const showPrice = efficiencySeries.includes("unitPrice");
        const points =
          effectiveGranularity === "segment"
            ? dashboard.segmentPoints
            : dashboard.monthlyPoints;
        return points.some(
          (point) =>
            (showEff && point.efficiency != null) ||
            (showPrice && point.unitPrice != null),
        );
      }
      case "consumption": {
        const showVol = consumptionSeries.includes("consumptionVolume");
        const showPrice = consumptionSeries.includes("unitPrice");
        return dashboard.monthlyPoints.some(
          (point) =>
            (showVol && point.consumptionVolume > 0) ||
            (showPrice && point.unitPrice != null),
        );
      }
      case "distance":
        return dashboard.monthlyPoints.some((point) => point.distance != null);
    }
  })();

  const headerMeta = (() => {
    switch (metric) {
      case "spending":
        return {
          title: ui.insights.explorer.metrics.spending.title,
          description: ui.insights.explorer.metrics.spending.description,
          emptyMessage: ui.insights.noCostDataDescription,
        };
      case "costPerDistance":
        return {
          title: ui.insights.explorer.metrics.costPerDistance.title(distanceUnit),
          description:
            ui.insights.explorer.metrics.costPerDistance.description(
              distanceUnit,
            ),
          emptyMessage: ui.insights.explorer.empty.costPerDistance,
        };
      case "efficiency":
        return {
          title: ui.insights.explorer.metrics.efficiency.title(mode),
          description:
            ui.insights.explorer.metrics.efficiency.description(mode),
          emptyMessage: ui.insights.explorer.empty.efficiency(mode),
        };
      case "consumption":
        return {
          title: ui.insights.explorer.metrics.consumption.title(mode),
          description:
            ui.insights.explorer.metrics.consumption.description(mode),
          emptyMessage: ui.insights.explorer.empty.consumption(mode),
        };
      case "distance":
        return {
          title: ui.insights.explorer.metrics.distance.title,
          description: ui.insights.explorer.metrics.distance.description,
          emptyMessage: ui.insights.distanceTrends.noChartDescription,
        };
    }
  })();

  const formatTooltipValue = (value: unknown, name: string) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return ui.common.emptyValue;

    switch (name) {
      case "fuelCost":
      case "maintenanceCost":
      case "otherCost":
      case "totalCost":
        return formatMoneyExact(numeric, currencySymbol);
      case "fuelCostPerDistance":
      case "maintenanceCostPerDistance":
      case "otherCostPerDistance":
      case "totalCostPerDistance":
      case "segmentCostPerDistance":
        return `${formatMoneyExact(numeric, currencySymbol)} / ${distanceUnit}`;
      case "efficiency":
        return `${numeric.toFixed(efficiencyPrecision)} ${activeEfficiencyUnit}`;
      case "unitPrice":
        return `${formatMoneyExact(numeric, currencySymbol)} / ${unitPriceUnit}`;
      case "consumptionVolume":
        return `${formatNumber(numeric, { maximumFractionDigits: 1 })} ${consumptionUnitShort}`;
      case "distance":
      case "rollingDistanceAverage":
        return formatDistance(numeric, distanceUnit);
      default:
        return String(value);
    }
  };

  const renderDualAxes = (
    primaryActive: boolean,
    secondaryActive: boolean,
    formatPrimaryTick: (value: number) => string,
  ) => {
    if (primaryActive && secondaryActive) {
      return (
        <>
          <YAxis
            yAxisId="primary"
            orientation="left"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            width={52}
            fontSize={11}
            tickFormatter={(value) => formatPrimaryTick(Number(value))}
          />
          <YAxis
            yAxisId="secondary"
            orientation="right"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            width={56}
            fontSize={11}
            tickFormatter={(value) =>
              formatMoneyCompact(Number(value), currencySymbol)
            }
          />
        </>
      );
    }

    if (secondaryActive) {
      return (
        <YAxis
          yAxisId="secondary"
          orientation="left"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={56}
          fontSize={11}
          tickFormatter={(value) =>
            formatMoneyCompact(Number(value), currencySymbol)
          }
        />
      );
    }

    return (
      <YAxis
        yAxisId="primary"
        orientation="left"
        tickLine={false}
        axisLine={false}
        tickMargin={8}
        width={52}
        fontSize={11}
        tickFormatter={(value) => formatPrimaryTick(Number(value))}
      />
    );
  };

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="gap-4 border-b-2 border-border pb-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <CardTitle>{headerMeta.title}</CardTitle>
            <CardDescription className="mt-1">
              {headerMeta.description}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {supportsGranularity && (
              <div
                className="inline-flex rounded-base border-2 border-border bg-secondary-background p-0.5 shadow-shadow-sm"
                role="group"
                aria-label={ui.insights.explorer.granularityLabel}
              >
                {(["monthly", "segment"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={granularity === option}
                    onClick={() => setGranularity(option)}
                    className={cn(
                      "rounded-base border-2 px-2.5 py-1 text-xs font-heading transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      granularity === option
                        ? "border-border bg-main text-main-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {option === "monthly"
                      ? ui.insights.explorer.granularityMonthly
                      : ui.insights.explorer.granularitySegment(mode)}
                  </button>
                ))}
              </div>
            )}

            {metric === "efficiency" && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs font-heading shadow-shadow-sm"
                    aria-label={ui.fuel.changeEfficiencyUnit(
                      activeEfficiencyUnit,
                    )}
                  >
                    {activeEfficiencyUnit}
                    <ChevronDown
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-muted-foreground"
                    />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuRadioGroup
                    value={activeEfficiencyUnit}
                    onValueChange={(value) => {
                      if (mode === "charge" && isEvEfficiencyUnit(value)) {
                        onEvEfficiencyUnitChange(value);
                      } else if (
                        mode === "fuel" &&
                        isFuelEfficiencyUnit(value)
                      ) {
                        onFuelEfficiencyUnitChange(value);
                      }
                    }}
                  >
                    {(mode === "charge"
                      ? EV_EFFICIENCY_UNITS
                      : FUEL_EFFICIENCY_UNITS
                    ).map((unit) => (
                      <DropdownMenuRadioItem
                        key={unit}
                        value={unit}
                        className="cursor-pointer focus:bg-accent focus:text-accent-foreground"
                      >
                        {unit}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        <div
          className="flex w-full flex-wrap gap-1.5 rounded-base border-2 border-border bg-muted p-1"
          role="tablist"
          aria-label={ui.insights.explorer.title}
        >
          {metricTabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = metric === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setMetric(tab.key)}
                className={cn(
                  "inline-flex flex-1 min-w-[110px] items-center justify-center gap-1.5 rounded-base border-2 px-3 py-1.5 text-xs font-heading transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "border-border bg-main text-main-foreground shadow-shadow-sm"
                    : "border-transparent text-muted-foreground hover:bg-secondary-background/70 hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="min-w-0 space-y-4 overflow-hidden px-3 pb-4 pt-5 sm:px-6">
        {metric === "spending" && (
          <TrendSeriesFilter
            options={spendingOptions}
            selected={spendingSeries}
            onToggle={(key) =>
              setSpendingSeries((prev) =>
                toggleTrendSeries(prev, key, ALL_SPENDING_KEYS),
              )
            }
            onSelectAll={() => setSpendingSeries([...ALL_SPENDING_KEYS])}
          />
        )}

        {metric === "costPerDistance" && effectiveGranularity === "monthly" && (
          <TrendSeriesFilter
            options={costPerDistanceOptions}
            selected={costPerDistanceSeries}
            onToggle={(key) =>
              setCostPerDistanceSeries((prev) =>
                toggleTrendSeries(prev, key, ALL_COST_PER_DISTANCE_KEYS),
              )
            }
            onSelectAll={() =>
              setCostPerDistanceSeries([...ALL_COST_PER_DISTANCE_KEYS])
            }
          />
        )}

        {metric === "efficiency" && (
          <TrendSeriesFilter
            options={efficiencyOptions}
            selected={efficiencySeries}
            onToggle={(key) =>
              setEfficiencySeries((prev) =>
                toggleTrendSeries(prev, key, ALL_EFFICIENCY_KEYS),
              )
            }
            onSelectAll={() => setEfficiencySeries([...ALL_EFFICIENCY_KEYS])}
          />
        )}

        {metric === "consumption" && (
          <TrendSeriesFilter
            options={consumptionOptions}
            selected={consumptionSeries}
            onToggle={(key) =>
              setConsumptionSeries((prev) =>
                toggleTrendSeries(prev, key, ALL_CONSUMPTION_KEYS),
              )
            }
            onSelectAll={() =>
              setConsumptionSeries([...ALL_CONSUMPTION_KEYS])
            }
          />
        )}

        {metric === "distance" && (
          <TrendSeriesFilter
            options={distanceOptions}
            selected={distanceSeries}
            onToggle={(key) =>
              setDistanceSeries((prev) =>
                toggleTrendSeries(prev, key, ALL_DISTANCE_KEYS),
              )
            }
            onSelectAll={() => setDistanceSeries([...ALL_DISTANCE_KEYS])}
          />
        )}

        {hasData ? (
          <>
            <div className="w-full max-w-full min-w-0 overflow-x-auto overscroll-x-contain pb-1">
              <ChartContainer
                config={chartConfig}
                className={cn(
                  "aspect-auto h-[290px] w-full max-w-full sm:h-[340px]",
                  dashboard.monthCount === 24 &&
                    effectiveGranularity === "monthly"
                    ? "min-w-[740px] lg:min-w-0"
                    : "min-w-0",
                )}
              >
                <ComposedChart
                  data={chartData}
                  margin={{ top: 14, right: 14, left: -8, bottom: 0 }}
                  className={metric === "distance" ? "cursor-pointer" : undefined}
                  onClick={
                    metric === "distance"
                      ? (state) => {
                          const point = state?.activePayload?.[0]?.payload as
                            | { key?: string }
                            | undefined;
                          if (point?.key) onOpenMonth(point.key);
                        }
                      : undefined
                  }
                >
                  <defs>
                    <linearGradient
                      id="explorer-distance-fill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="var(--color-distance)"
                        stopOpacity={0.34}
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
                    tickMargin={10}
                    minTickGap={18}
                    fontSize={11}
                  />

                  {metric === "spending" && (
                    <YAxis
                      yAxisId="primary"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      width={56}
                      fontSize={11}
                      tickFormatter={(value) =>
                        formatMoneyCompact(Number(value), currencySymbol)
                      }
                    />
                  )}

                  {metric === "costPerDistance" && (
                    <YAxis
                      yAxisId="primary"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      width={56}
                      fontSize={11}
                      tickFormatter={(value) =>
                        `${currencySymbol}${Number(value).toFixed(1)}`
                      }
                    />
                  )}

                  {metric === "efficiency" &&
                    renderDualAxes(
                      efficiencySeries.includes("efficiency"),
                      efficiencySeries.includes("unitPrice"),
                      (value) =>
                        formatNumber(value, { maximumFractionDigits: 1 }),
                    )}

                  {metric === "consumption" &&
                    renderDualAxes(
                      consumptionSeries.includes("consumptionVolume"),
                      consumptionSeries.includes("unitPrice"),
                      (value) =>
                        formatNumber(value, { maximumFractionDigits: 1 }),
                    )}

                  {metric === "distance" && (
                    <YAxis
                      yAxisId="primary"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      width={54}
                      fontSize={11}
                      tickFormatter={(value) =>
                        formatNumber(Number(value), {
                          notation: "compact",
                          maximumFractionDigits: 1,
                        })
                      }
                    />
                  )}

                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        className="min-w-48"
                        labelFormatter={(_, payload) => {
                          const point = payload?.[0]?.payload as
                            | { fullLabel?: string }
                            | undefined;
                          return point?.fullLabel ?? "";
                        }}
                        valueFormatter={formatTooltipValue}
                      />
                    }
                  />

                  {metric === "spending" && (
                    <>
                      {spendingSeries.includes("fuelCost") && (
                        <Line
                          yAxisId="primary"
                          type="linear"
                          dataKey="fuelCost"
                          name="fuelCost"
                          stroke="var(--color-fuelCost)"
                          strokeWidth={2.5}
                          dot={{
                            r: 3,
                            strokeWidth: 0,
                            fill: "var(--color-fuelCost)",
                          }}
                          activeDot={{ r: 5 }}
                        />
                      )}
                      {spendingSeries.includes("maintenanceCost") && (
                        <Line
                          yAxisId="primary"
                          type="linear"
                          dataKey="maintenanceCost"
                          name="maintenanceCost"
                          stroke="var(--color-maintenanceCost)"
                          strokeWidth={2.5}
                          dot={{
                            r: 3,
                            strokeWidth: 0,
                            fill: "var(--color-maintenanceCost)",
                          }}
                          activeDot={{ r: 5 }}
                        />
                      )}
                      {spendingSeries.includes("otherCost") && (
                        <Line
                          yAxisId="primary"
                          type="linear"
                          dataKey="otherCost"
                          name="otherCost"
                          stroke="var(--color-otherCost)"
                          strokeWidth={2}
                          strokeDasharray="4 4"
                          dot={{
                            r: 2.5,
                            strokeWidth: 0,
                            fill: "var(--color-otherCost)",
                          }}
                          activeDot={{ r: 4.5 }}
                        />
                      )}
                      {spendingSeries.includes("totalCost") && (
                        <Line
                          yAxisId="primary"
                          type="linear"
                          dataKey="totalCost"
                          name="totalCost"
                          stroke="var(--color-totalCost)"
                          strokeWidth={3}
                          dot={{
                            r: 3.5,
                            strokeWidth: 1.5,
                            fill: "var(--background)",
                            stroke: "var(--color-totalCost)",
                          }}
                          activeDot={{ r: 6 }}
                        />
                      )}
                    </>
                  )}

                  {metric === "costPerDistance" &&
                    effectiveGranularity === "monthly" && (
                      <>
                        {costPerDistanceSeries.includes(
                          "fuelCostPerDistance",
                        ) && (
                          <Line
                            yAxisId="primary"
                            type="monotone"
                            dataKey="fuelCostPerDistance"
                            name="fuelCostPerDistance"
                            stroke="var(--color-fuelCostPerDistance)"
                            strokeWidth={2.5}
                            connectNulls={false}
                            dot={{
                              r: 3,
                              strokeWidth: 0,
                              fill: "var(--color-fuelCostPerDistance)",
                            }}
                            activeDot={{ r: 5 }}
                          />
                        )}
                        {costPerDistanceSeries.includes(
                          "maintenanceCostPerDistance",
                        ) && (
                          <Line
                            yAxisId="primary"
                            type="monotone"
                            dataKey="maintenanceCostPerDistance"
                            name="maintenanceCostPerDistance"
                            stroke="var(--color-maintenanceCostPerDistance)"
                            strokeWidth={2.5}
                            connectNulls={false}
                            dot={{
                              r: 3,
                              strokeWidth: 0,
                              fill: "var(--color-maintenanceCostPerDistance)",
                            }}
                            activeDot={{ r: 5 }}
                          />
                        )}
                        {costPerDistanceSeries.includes(
                          "otherCostPerDistance",
                        ) && (
                          <Line
                            yAxisId="primary"
                            type="monotone"
                            dataKey="otherCostPerDistance"
                            name="otherCostPerDistance"
                            stroke="var(--color-otherCostPerDistance)"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            connectNulls={false}
                            dot={{
                              r: 2.5,
                              strokeWidth: 0,
                              fill: "var(--color-otherCostPerDistance)",
                            }}
                            activeDot={{ r: 4.5 }}
                          />
                        )}
                        {costPerDistanceSeries.includes(
                          "totalCostPerDistance",
                        ) && (
                          <Line
                            yAxisId="primary"
                            type="monotone"
                            dataKey="totalCostPerDistance"
                            name="totalCostPerDistance"
                            stroke="var(--color-totalCostPerDistance)"
                            strokeWidth={3}
                            connectNulls={false}
                            dot={{
                              r: 3.5,
                              strokeWidth: 1.5,
                              fill: "var(--background)",
                              stroke: "var(--color-totalCostPerDistance)",
                            }}
                            activeDot={{ r: 6 }}
                          />
                        )}
                      </>
                    )}

                  {metric === "costPerDistance" &&
                    effectiveGranularity === "segment" && (
                      <Line
                        yAxisId="primary"
                        type="monotone"
                        dataKey="segmentCostPerDistance"
                        name="segmentCostPerDistance"
                        stroke="var(--color-segmentCostPerDistance)"
                        strokeWidth={2.5}
                        connectNulls={false}
                        dot={{
                          r: 3.5,
                          fill: "var(--color-segmentCostPerDistance)",
                          strokeWidth: 0,
                        }}
                        activeDot={{ r: 5.5 }}
                      />
                    )}

                  {metric === "efficiency" && (
                    <>
                      {efficiencySeries.includes("efficiency") && (
                        <Line
                          yAxisId="primary"
                          type="monotone"
                          dataKey="efficiency"
                          name="efficiency"
                          stroke="var(--color-efficiency)"
                          strokeWidth={3}
                          connectNulls={false}
                          dot={{
                            r: 3.5,
                            strokeWidth: 1.5,
                            fill: "var(--background)",
                            stroke: "var(--color-efficiency)",
                          }}
                          activeDot={{ r: 6 }}
                        />
                      )}
                      {efficiencySeries.includes("unitPrice") && (
                        <Line
                          yAxisId="secondary"
                          type="monotone"
                          dataKey="unitPrice"
                          name="unitPrice"
                          stroke="var(--color-unitPrice)"
                          strokeWidth={2}
                          strokeDasharray="5 4"
                          connectNulls={false}
                          dot={{
                            r: 3,
                            strokeWidth: 0,
                            fill: "var(--color-unitPrice)",
                          }}
                          activeDot={{ r: 5 }}
                        />
                      )}
                    </>
                  )}

                  {metric === "consumption" && (
                    <>
                      {consumptionSeries.includes("consumptionVolume") && (
                        <Line
                          yAxisId="primary"
                          type="monotone"
                          dataKey="consumptionVolume"
                          name="consumptionVolume"
                          stroke="var(--color-consumptionVolume)"
                          strokeWidth={3}
                          dot={{
                            r: 3.5,
                            strokeWidth: 1.5,
                            fill: "var(--background)",
                            stroke: "var(--color-consumptionVolume)",
                          }}
                          activeDot={{ r: 6 }}
                        />
                      )}
                      {consumptionSeries.includes("unitPrice") && (
                        <Line
                          yAxisId="secondary"
                          type="monotone"
                          dataKey="unitPrice"
                          name="unitPrice"
                          stroke="var(--color-unitPrice)"
                          strokeWidth={2}
                          strokeDasharray="5 4"
                          connectNulls={false}
                          dot={{
                            r: 3,
                            strokeWidth: 0,
                            fill: "var(--color-unitPrice)",
                          }}
                          activeDot={{ r: 5 }}
                        />
                      )}
                    </>
                  )}

                  {metric === "distance" && (
                    <>
                      <ReferenceLine
                        yAxisId="primary"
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
                      {distanceSeries.includes("distance") && (
                        <Area
                          yAxisId="primary"
                          type="monotone"
                          dataKey="distance"
                          name="distance"
                          stroke="var(--color-distance)"
                          strokeWidth={3}
                          fill="url(#explorer-distance-fill)"
                          connectNulls={false}
                          dot={{
                            r: 3.5,
                            fill: "var(--background)",
                            stroke: "var(--color-distance)",
                            strokeWidth: 2,
                          }}
                          activeDot={{ r: 6, strokeWidth: 2 }}
                        />
                      )}
                      {distanceSeries.includes("rollingDistanceAverage") && (
                        <Line
                          yAxisId="primary"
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
                    </>
                  )}
                </ComposedChart>
              </ChartContainer>
            </div>

            {metric === "distance" && (
              <p className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
                <MousePointerClick className="h-3.5 w-3.5 text-teal-500" />
                {ui.insights.distanceTrends.clickHint}
              </p>
            )}
          </>
        ) : (
          <div className="grid min-h-[290px] place-items-center px-6 text-center">
            <div>
              <ReceiptText className="mx-auto h-7 w-7 text-muted-foreground" />
              <p className="mt-3 font-medium">
                {ui.insights.insufficientDataTitle}
              </p>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {headerMeta.emptyMessage}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
