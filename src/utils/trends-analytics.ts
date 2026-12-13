import {
  format,
  isAfter,
  isSameMonth,
  isValid,
  parseISO,
  startOfDay,
  startOfMonth,
  subMonths,
} from "date-fns";

import type { FuelLog, Powertrain, VehicleWithLogs } from "@/types/database";
import {
  calculateSmartNextRefillFromHistory,
  type SmartRefillPrediction,
} from "@/utils/cadence-predictions";
import {
  getVehicleLifetimeDistanceSummary,
  type DistanceCoverage,
} from "@/utils/distance-analytics";
import {
  buildVehicleDistanceTrends,
  type DistanceTrendMonth,
  type VehicleDistanceTrends,
} from "@/utils/distance-trends";
import {
  convertEvEfficiency,
  convertFuelEfficiency,
  type EvEfficiencyUnit,
  type FuelEfficiencyUnit,
  type FuelVolumeUnit,
} from "@/utils/efficiency-units";
import { canChooseEnergyType } from "@/utils/energy-type";
import {
  buildChargeSegments,
  summarizeChargeEfficiency,
  type ChargeEfficiencyBasis,
} from "@/utils/ev-energy-analytics";
import { roundTo } from "@/utils/formatting";
import {
  buildFuelAnalytics,
  type FuelAnalyticsMode,
} from "@/utils/fuel-analytics";
import {
  getOwnershipCostSummary,
  type OwnershipCostCategory,
  type OwnershipCostSummary,
} from "@/utils/ownership-analytics";
import { median } from "@/utils/statistics";
import { getUnitPriceSummary, type UnitPriceSummary } from "@/utils/unit-price";

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type TrendsRangeMonths = 6 | 12 | 24;
export const TRENDS_RANGE_OPTIONS: readonly TrendsRangeMonths[] = [6, 12, 24];

export type TrendsMetricMode =
  | "spending"
  | "costPerDistance"
  | "efficiency"
  | "consumption"
  | "distance";

export type TrendsGranularity = "monthly" | "segment";

export interface MonthlyTrendPoint {
  key: string;
  label: string;
  fullLabel: string;
  fuelCost: number;
  maintenanceCost: number;
  otherCost: number;
  totalCost: number;
  distance: number | null;
  rollingDistanceAverage: number | null;
  coverage: DistanceCoverage;
  coverageRatio: number;
  coveredDays: number;
  totalDays: number;
  readingCount: number;
  fuelCostPerDistance: number | null;
  maintenanceCostPerDistance: number | null;
  otherCostPerDistance: number | null;
  totalCostPerDistance: number | null;
  consumptionVolume: number;
  unitPrice: number | null;
  refillCount: number;
  efficiency: number | null;
  segmentCostPerDistance: number | null;
  segmentCount: number;
}

export interface SegmentTrendPoint {
  id: string;
  dateKey: string;
  label: string;
  fullLabel: string;
  distance: number;
  volume: number;
  cost: number;
  efficiency: number | null;
  costPerDistance: number | null;
  unitPrice: number | null;
}

export interface PeakCostMonthSummary {
  key: string;
  fullLabel: string;
  total: number;
  topDriver: OwnershipCostCategory;
}

export interface BuildVehicleTrendsOptions {
  monthCount?: TrendsRangeMonths;
  endDate?: Date;
  preferredAnalysisMode?: FuelAnalyticsMode;
  distanceUnit: "km" | "miles";
  volumeUnit: FuelVolumeUnit;
  fuelEfficiencyUnit: FuelEfficiencyUnit;
  evEfficiencyUnit: EvEfficiencyUnit;
  selectedMonthKey?: string;
}

export interface VehicleTrendsDashboard {
  monthCount: TrendsRangeMonths;
  asOfDate: Date;
  canToggleAnalysisMode: boolean;
  activeAnalysisMode: FuelAnalyticsMode;
  hasFuelLogs: boolean;
  hasChargeLogs: boolean;
  monthlyPoints: MonthlyTrendPoint[];
  segmentPoints: SegmentTrendPoint[];
  ownership: OwnershipCostSummary;
  rangeSpend: {
    fuel: number;
    maintenance: number;
    other: number;
    total: number;
  };
  trackedMonthsInRange: number;
  averageMonthlySpend: number;
  peakCostMonth: PeakCostMonthSummary | null;
  distanceTrends: VehicleDistanceTrends;
  trailingDistance: number | null;
  typicalMonthDistance: number | null;
  peakDistanceMonth: DistanceTrendMonth | null;
  coveredDays: number;
  availableDays: number;
  overallCoverage: number;
  rangeAllInCostPerDistance: number | null;
  lifetimeAllInCostPerDistance: number | null;
  energyCostPerDistance: number | null;
  energyCostSegmentCount: number;
  energyCostBasis: ChargeEfficiencyBasis | "fuel-segments" | "none";
  averageEfficiency: number | null;
  efficiencySegmentCount: number;
  efficiencyBasis: ChargeEfficiencyBasis | "fuel-segments" | "none";
  efficiencyUnitLabel: string;
  totalConsumptionVolume: number;
  unitPriceSummary: UnitPriceSummary;
  cadence: SmartRefillPrediction;
}

function parseDateKey(value: string | null | undefined): { key: string; date: Date } | null {
  if (!value) return null;
  const key = value.slice(0, 10);
  if (!DATE_KEY_PATTERN.test(key)) return null;
  const date = parseISO(key);
  if (!isValid(date) || format(date, "yyyy-MM-dd") !== key) return null;
  return { key, date };
}

function normalizeEnergyType(energyType?: string | null): FuelAnalyticsMode {
  return energyType === "charge" ? "charge" : "fuel";
}

function sortFuelLogsChronological(logs: readonly FuelLog[]): FuelLog[] {
  return [...logs].sort((left, right) => {
    const byDate = left.date.slice(0, 10).localeCompare(right.date.slice(0, 10));
    if (byDate !== 0) return byDate;

    const byOdometer = left.odometer - right.odometer;
    if (byOdometer !== 0) return byOdometer;

    const byCreatedAt = (left.created_at ?? "").localeCompare(right.created_at ?? "");
    if (byCreatedAt !== 0) return byCreatedAt;

    return left.id.localeCompare(right.id);
  });
}

function getValidNonFutureFuelLogs(
  logs: readonly FuelLog[],
  endDateKey: string,
): FuelLog[] {
  return logs.filter((log) => {
    const parsed = parseDateKey(log.date);
    return parsed != null && parsed.key <= endDateKey;
  });
}

/**
 * Resolves the active fuel-vs-charge analysis mode for the Trends dashboard
 * based on powertrain capabilities and logged history.
 */
export function resolveTrendsAnalysisMode(
  powertrain: Powertrain | null | undefined,
  preferredMode: FuelAnalyticsMode,
  hasFuelLogs: boolean,
  hasChargeLogs: boolean,
): FuelAnalyticsMode {
  const canToggle = canChooseEnergyType(powertrain);
  const defaultMode: FuelAnalyticsMode = powertrain === "ev" ? "charge" : "fuel";

  if (!canToggle) {
    return defaultMode;
  }

  if (preferredMode === "charge") {
    return hasChargeLogs || !hasFuelLogs ? "charge" : "fuel";
  }

  return hasFuelLogs || !hasChargeLogs ? "fuel" : "charge";
}

function getTrackedMonthCountInRange(
  vehicle: VehicleWithLogs,
  endDate: Date,
  maxMonths: TrendsRangeMonths,
): number {
  const endDay = startOfDay(endDate);
  const candidateDates = [
    vehicle.created_at,
    ...(vehicle.fuel_logs ?? []).map((log) => log.date),
    ...(vehicle.maintenance_logs ?? []).map((log) => log.date),
    ...(vehicle.custom_logs ?? []).map((log) => log.date),
    ...(vehicle.vehicle_snapshots ?? []).map((snapshot) => snapshot.date),
  ]
    .map((raw) => parseDateKey(raw))
    .filter((parsed): parsed is { key: string; date: Date } =>
      parsed != null && !isAfter(parsed.date, endDay),
    )
    .sort((left, right) => left.key.localeCompare(right.key));

  const first = candidateDates[0]?.date;
  if (!first) return 1;

  const spanMonths =
    (endDay.getFullYear() - first.getFullYear()) * 12 +
    endDay.getMonth() -
    first.getMonth() +
    1;

  return Math.min(maxMonths, Math.max(1, spanMonths));
}

function getTopCostDriver(month: {
  fuelCost: number;
  maintenanceCost: number;
  otherCost: number;
}): OwnershipCostCategory {
  const candidates: Array<{ category: OwnershipCostCategory; value: number }> = [
    { category: "fuel", value: month.fuelCost },
    { category: "maintenance", value: month.maintenanceCost },
    { category: "other", value: month.otherCost },
  ];
  candidates.sort((left, right) => right.value - left.value);
  return candidates[0].category;
}

function convertEfficiencyValue(
  mode: FuelAnalyticsMode,
  distance: number,
  volume: number,
  options: Pick<
    BuildVehicleTrendsOptions,
    "distanceUnit" | "volumeUnit" | "fuelEfficiencyUnit" | "evEfficiencyUnit"
  >,
): number | null {
  if (mode === "charge") {
    return convertEvEfficiency(
      distance,
      volume,
      options.evEfficiencyUnit,
      options.distanceUnit,
    );
  }

  return convertFuelEfficiency(
    distance,
    volume,
    options.fuelEfficiencyUnit,
    options.distanceUnit,
    options.volumeUnit,
  );
}

/**
 * Builds the consolidated dataset powering the unified Trends dashboard:
 * aligned monthly spend, odometer-derived distance, cost per distance,
 * fuel/energy consumption, unit prices, fuel/charge economy, segment series,
 * and cadence predictions.
 */
export function buildVehicleTrendsDashboard(
  vehicle: VehicleWithLogs,
  options: BuildVehicleTrendsOptions,
): VehicleTrendsDashboard {
  const monthCount: TrendsRangeMonths = options.monthCount ?? 12;
  const endDate =
    options.endDate && isValid(options.endDate)
      ? startOfDay(options.endDate)
      : startOfDay(new Date());
  const endDateKey = format(endDate, "yyyy-MM-dd");
  const endMonthStart = startOfMonth(endDate);
  const rangeStartMonth = subMonths(endMonthStart, monthCount - 1);
  const rangeStartKey = format(rangeStartMonth, "yyyy-MM-dd");

  const validFuelLogs = getValidNonFutureFuelLogs(
    vehicle.fuel_logs ?? [],
    endDateKey,
  );
  const fuelAnalytics = buildFuelAnalytics(
    validFuelLogs,
    vehicle.baseline_odometer,
  );

  const hasFuelLogs = fuelAnalytics.fuel.logs.length > 0;
  const hasChargeLogs = fuelAnalytics.charge.logs.length > 0;
  const canToggleAnalysisMode = canChooseEnergyType(vehicle.powertrain);
  const activeAnalysisMode = resolveTrendsAnalysisMode(
    vehicle.powertrain,
    options.preferredAnalysisMode ?? "fuel",
    hasFuelLogs,
    hasChargeLogs,
  );

  const activeLogs = sortFuelLogsChronological(
    validFuelLogs.filter(
      (log) => normalizeEnergyType(log.energy_type) === activeAnalysisMode,
    ),
  );

  const rawClosedSegments =
    activeAnalysisMode === "fuel"
      ? fuelAnalytics.fuel.closed_segments.map((segment) => ({
          id: segment.closing_log_id,
          dateKey: segment.closing_log_date.slice(0, 10),
          distance: segment.distance,
          volume: segment.volume,
          cost: segment.cost,
        }))
      : buildChargeSegments(activeLogs)
          .filter((segment) => segment.usable)
          .map((segment) => ({
            id: segment.endLogId,
            dateKey: segment.endDate.slice(0, 10),
            distance: segment.distance,
            volume: segment.energyKwh,
            cost: segment.cost,
          }));

  const segmentsInRange = rawClosedSegments.filter(
    (segment) =>
      segment.dateKey >= rangeStartKey && segment.dateKey <= endDateKey,
  );

  const ownership = getOwnershipCostSummary(vehicle, endDate, monthCount);
  const distanceTrends = buildVehicleDistanceTrends(vehicle, {
    monthCount,
    endDate,
    selectedMonthKey: options.selectedMonthKey,
  });

  const costByMonthKey = new Map(
    ownership.monthlyCosts.map((month) => [month.key, month]),
  );

  const logsByMonthKey = new Map<
    string,
    {
      consumptionVolume: number;
      pricedVolume: number;
      pricedCost: number;
      refillCount: number;
    }
  >();

  for (const log of activeLogs) {
    const parsed = parseDateKey(log.date);
    if (!parsed || parsed.key < rangeStartKey || parsed.key > endDateKey) {
      continue;
    }

    const monthKey = parsed.key.slice(0, 7);
    const bucket = logsByMonthKey.get(monthKey) ?? {
      consumptionVolume: 0,
      pricedVolume: 0,
      pricedCost: 0,
      refillCount: 0,
    };

    bucket.refillCount += 1;

    if (Number.isFinite(log.fuel_volume) && log.fuel_volume > 0) {
      bucket.consumptionVolume += log.fuel_volume;

      if (Number.isFinite(log.total_cost) && log.total_cost >= 0) {
        bucket.pricedVolume += log.fuel_volume;
        bucket.pricedCost += log.total_cost;
      }
    }

    logsByMonthKey.set(monthKey, bucket);
  }

  const segmentsByMonthKey = new Map<
    string,
    { distance: number; volume: number; cost: number; count: number }
  >();

  for (const segment of segmentsInRange) {
    const monthKey = segment.dateKey.slice(0, 7);
    const bucket = segmentsByMonthKey.get(monthKey) ?? {
      distance: 0,
      volume: 0,
      cost: 0,
      count: 0,
    };

    bucket.distance += segment.distance;
    bucket.volume += segment.volume;
    bucket.cost += segment.cost;
    bucket.count += 1;

    segmentsByMonthKey.set(monthKey, bucket);
  }

  const monthlyPoints: MonthlyTrendPoint[] = distanceTrends.months.map(
    (distanceMonth, index, allMonths) => {
      const monthDate = parseISO(`${distanceMonth.key}-01`);
      const axisLabel =
        monthCount > 12
          ? format(monthDate, "MMM yy")
          : format(monthDate, "MMM");
      const fullLabel = format(monthDate, "MMM yyyy");

      const costMonth = costByMonthKey.get(distanceMonth.key);
      const fuelCost = costMonth?.fuel ?? 0;
      const maintenanceCost = costMonth?.maintenance ?? 0;
      const otherCost = costMonth?.other ?? 0;
      const totalCost = costMonth?.total ?? 0;

      const isCurrentMonth = isSameMonth(monthDate, endDate);
      const rollingWindow = allMonths
        .slice(Math.max(0, index - 2), index + 1)
        .filter(
          (candidate) =>
            candidate.hasData &&
            !isSameMonth(parseISO(`${candidate.key}-01`), endDate),
        );
      const rollingDistanceAverage =
        !isCurrentMonth && rollingWindow.length >= 2
          ? rollingWindow.reduce(
              (sum, candidate) => sum + (candidate.totalDistance ?? 0),
              0,
            ) / rollingWindow.length
          : null;

      const distance = distanceMonth.totalDistance;
      const hasPositiveDistance = distance != null && distance > 0;

      const logBucket = logsByMonthKey.get(distanceMonth.key);
      const segmentBucket = segmentsByMonthKey.get(distanceMonth.key);

      const efficiency =
        segmentBucket && segmentBucket.distance > 0 && segmentBucket.volume > 0
          ? convertEfficiencyValue(
              activeAnalysisMode,
              segmentBucket.distance,
              segmentBucket.volume,
              options,
            )
          : null;

      return {
        key: distanceMonth.key,
        label: axisLabel,
        fullLabel,
        fuelCost: roundTo(fuelCost, 2),
        maintenanceCost: roundTo(maintenanceCost, 2),
        otherCost: roundTo(otherCost, 2),
        totalCost: roundTo(totalCost, 2),
        distance: distance != null ? roundTo(distance, 2) : null,
        rollingDistanceAverage:
          rollingDistanceAverage != null
            ? roundTo(rollingDistanceAverage, 2)
            : null,
        coverage: distanceMonth.coverage,
        coverageRatio: distanceMonth.coverageRatio,
        coveredDays: distanceMonth.coveredDays,
        totalDays: distanceMonth.totalDays,
        readingCount: distanceMonth.readingCount,
        fuelCostPerDistance: hasPositiveDistance
          ? roundTo(fuelCost / distance, 4)
          : null,
        maintenanceCostPerDistance: hasPositiveDistance
          ? roundTo(maintenanceCost / distance, 4)
          : null,
        otherCostPerDistance: hasPositiveDistance
          ? roundTo(otherCost / distance, 4)
          : null,
        totalCostPerDistance: hasPositiveDistance
          ? roundTo(totalCost / distance, 4)
          : null,
        consumptionVolume: roundTo(logBucket?.consumptionVolume ?? 0, 2),
        unitPrice:
          logBucket && logBucket.pricedVolume > 0
            ? roundTo(logBucket.pricedCost / logBucket.pricedVolume, 4)
            : null,
        refillCount: logBucket?.refillCount ?? 0,
        efficiency: efficiency != null ? roundTo(efficiency, 4) : null,
        segmentCostPerDistance:
          segmentBucket && segmentBucket.distance > 0
            ? roundTo(segmentBucket.cost / segmentBucket.distance, 4)
            : null,
        segmentCount: segmentBucket?.count ?? 0,
      };
    },
  );

  const segmentPoints: SegmentTrendPoint[] = segmentsInRange.map((segment) => {
    const parsedDate = parseISO(segment.dateKey);
    const efficiency = convertEfficiencyValue(
      activeAnalysisMode,
      segment.distance,
      segment.volume,
      options,
    );

    return {
      id: segment.id,
      dateKey: segment.dateKey,
      label: format(parsedDate, monthCount > 12 ? "d MMM yy" : "d MMM"),
      fullLabel: format(parsedDate, "d MMM yyyy"),
      distance: roundTo(segment.distance, 2),
      volume: roundTo(segment.volume, 2),
      cost: roundTo(segment.cost, 2),
      efficiency: efficiency != null ? roundTo(efficiency, 4) : null,
      costPerDistance:
        segment.distance > 0 ? roundTo(segment.cost / segment.distance, 4) : null,
      unitPrice:
        segment.volume > 0 && segment.cost >= 0
          ? roundTo(segment.cost / segment.volume, 4)
          : null,
    };
  });

  const rangeSpend = monthlyPoints.reduce(
    (acc, point) => ({
      fuel: acc.fuel + point.fuelCost,
      maintenance: acc.maintenance + point.maintenanceCost,
      other: acc.other + point.otherCost,
      total: acc.total + point.totalCost,
    }),
    { fuel: 0, maintenance: 0, other: 0, total: 0 },
  );

  const trackedMonthsInRange = getTrackedMonthCountInRange(
    vehicle,
    endDate,
    monthCount,
  );
  const averageMonthlySpend = rangeSpend.total / trackedMonthsInRange;

  const peakCostCandidate = [...monthlyPoints]
    .filter((month) => month.totalCost > 0)
    .sort((left, right) => right.totalCost - left.totalCost)[0];
  const peakCostMonth: PeakCostMonthSummary | null = peakCostCandidate
    ? {
        key: peakCostCandidate.key,
        fullLabel: peakCostCandidate.fullLabel,
        total: peakCostCandidate.totalCost,
        topDriver: getTopCostDriver(peakCostCandidate),
      }
    : null;

  const currentMonthKey = format(endDate, "yyyy-MM");
  const monthsWithDistance = distanceTrends.months.filter((month) => month.hasData);
  const completedDistanceMonths = monthsWithDistance.filter(
    (month) => month.key !== currentMonthKey,
  );
  const typicalMonthDistance = median(
    completedDistanceMonths.map((month) => month.totalDistance ?? 0),
  );
  const trailingDistance =
    monthsWithDistance.length > 0
      ? monthsWithDistance.reduce(
          (sum, month) => sum + (month.totalDistance ?? 0),
          0,
        )
      : null;
  const peakDistanceMonth =
    [...monthsWithDistance].sort(
      (left, right) => (right.totalDistance ?? 0) - (left.totalDistance ?? 0),
    )[0] ?? null;

  const coveredDays = distanceTrends.months.reduce(
    (sum, month) => sum + month.coveredDays,
    0,
  );
  const availableDays = distanceTrends.months.reduce(
    (sum, month) => sum + month.totalDays,
    0,
  );
  const overallCoverage = availableDays > 0 ? coveredDays / availableDays : 0;

  const rangeAllInCostPerDistance =
    trailingDistance != null && trailingDistance > 0
      ? rangeSpend.total / trailingDistance
      : null;

  const segDistanceInRange = segmentsInRange.reduce(
    (sum, segment) => sum + segment.distance,
    0,
  );
  const segVolumeInRange = segmentsInRange.reduce(
    (sum, segment) => sum + segment.volume,
    0,
  );
  const segCostInRange = segmentsInRange.reduce(
    (sum, segment) => sum + segment.cost,
    0,
  );

  let energyCostPerDistance: number | null = null;
  let energyCostSegmentCount = segmentsInRange.length;
  let energyCostBasis: VehicleTrendsDashboard["energyCostBasis"] = "none";

  let averageEfficiency: number | null = null;
  let efficiencySegmentCount = segmentsInRange.length;
  let efficiencyBasis: VehicleTrendsDashboard["efficiencyBasis"] = "none";

  if (activeAnalysisMode === "charge") {
    const chargeSummary = summarizeChargeEfficiency(activeLogs, {
      lifetimeDistance: getVehicleLifetimeDistanceSummary(vehicle).value,
    });

    if (segmentsInRange.length >= 2 && segDistanceInRange > 0 && segVolumeInRange > 0) {
      energyCostPerDistance = segCostInRange / segDistanceInRange;
      energyCostBasis = "segments";
      averageEfficiency = convertEvEfficiency(
        segDistanceInRange,
        segVolumeInRange,
        options.evEfficiencyUnit,
        options.distanceUnit,
      );
      efficiencyBasis = "segments";
    } else {
      energyCostPerDistance = chargeSummary.costPerDistance;
      energyCostSegmentCount = chargeSummary.usableSegmentCount;
      energyCostBasis = chargeSummary.basis;

      averageEfficiency =
        chargeSummary.distancePerKwh != null
          ? convertEvEfficiency(
              chargeSummary.distancePerKwh,
              1,
              options.evEfficiencyUnit,
              options.distanceUnit,
            )
          : null;
      efficiencySegmentCount = chargeSummary.usableSegmentCount;
      efficiencyBasis = chargeSummary.basis;
    }
  } else {
    if (segDistanceInRange > 0 && segVolumeInRange > 0) {
      energyCostPerDistance = segCostInRange / segDistanceInRange;
      energyCostBasis = "fuel-segments";
      averageEfficiency = convertFuelEfficiency(
        segDistanceInRange,
        segVolumeInRange,
        options.fuelEfficiencyUnit,
        options.distanceUnit,
        options.volumeUnit,
      );
      efficiencyBasis = "fuel-segments";
    }
  }

  const totalConsumptionVolume = monthlyPoints.reduce(
    (sum, point) => sum + point.consumptionVolume,
    0,
  );

  const unitPriceSummary = getUnitPriceSummary(activeLogs);
  const cadence = calculateSmartNextRefillFromHistory(
    activeLogs.map((log) => log.date.slice(0, 10)),
    endDate,
  );

  return {
    monthCount,
    asOfDate: endDate,
    canToggleAnalysisMode,
    activeAnalysisMode,
    hasFuelLogs,
    hasChargeLogs,
    monthlyPoints,
    segmentPoints,
    ownership,
    rangeSpend: {
      fuel: roundTo(rangeSpend.fuel, 2),
      maintenance: roundTo(rangeSpend.maintenance, 2),
      other: roundTo(rangeSpend.other, 2),
      total: roundTo(rangeSpend.total, 2),
    },
    trackedMonthsInRange,
    averageMonthlySpend: roundTo(averageMonthlySpend, 2),
    peakCostMonth,
    distanceTrends,
    trailingDistance: trailingDistance != null ? roundTo(trailingDistance, 2) : null,
    typicalMonthDistance:
      typicalMonthDistance != null ? roundTo(typicalMonthDistance, 2) : null,
    peakDistanceMonth,
    coveredDays,
    availableDays,
    overallCoverage,
    rangeAllInCostPerDistance:
      rangeAllInCostPerDistance != null
        ? roundTo(rangeAllInCostPerDistance, 4)
        : null,
    lifetimeAllInCostPerDistance:
      ownership.costPerDistance != null
        ? roundTo(ownership.costPerDistance, 4)
        : null,
    energyCostPerDistance:
      energyCostPerDistance != null ? roundTo(energyCostPerDistance, 4) : null,
    energyCostSegmentCount,
    energyCostBasis,
    averageEfficiency:
      averageEfficiency != null ? roundTo(averageEfficiency, 4) : null,
    efficiencySegmentCount,
    efficiencyBasis,
    efficiencyUnitLabel:
      activeAnalysisMode === "charge"
        ? options.evEfficiencyUnit
        : options.fuelEfficiencyUnit,
    totalConsumptionVolume: roundTo(totalConsumptionVolume, 2),
    unitPriceSummary,
    cadence,
  };
}

/**
 * Toggles a series key inside a multi-select filter while preserving canonical
 * series order and ensuring at least one series stays active.
 */
export function toggleTrendSeries<T extends string>(
  current: readonly T[],
  target: T,
  allKeys: readonly T[],
): T[] {
  const validCurrent = allKeys.filter((key) => current.includes(key));
  if (validCurrent.includes(target)) {
    if (validCurrent.length <= 1) {
      return validCurrent;
    }
    return validCurrent.filter((key) => key !== target);
  }

  return allKeys.filter((key) => key === target || validCurrent.includes(key));
}
