import { describe, expect, it } from "vitest";

import {
  makeChargeLog,
  makeCustomLog,
  makeEvVehicle,
  makeFuelLog,
  makeMaintenanceLog,
  makeVehicle,
} from "@/__tests__/factories";
import {
  buildVehicleTrendsDashboard,
  resolveTrendsAnalysisMode,
  toggleTrendSeries,
} from "@/utils/trends-analytics";

describe("resolveTrendsAnalysisMode", () => {
  it("locks pure EVs to charge and ICE/HEV to fuel", () => {
    expect(resolveTrendsAnalysisMode("ev", "fuel", true, false)).toBe("charge");
    expect(resolveTrendsAnalysisMode("ice", "charge", false, true)).toBe("fuel");
    expect(resolveTrendsAnalysisMode("hev", "charge", true, true)).toBe("fuel");
  });

  it("allows PHEV/REX to choose when the requested stream has logs and falls back otherwise", () => {
    expect(resolveTrendsAnalysisMode("phev", "charge", true, true)).toBe("charge");
    expect(resolveTrendsAnalysisMode("phev", "fuel", true, true)).toBe("fuel");
    expect(resolveTrendsAnalysisMode("phev", "charge", true, false)).toBe("fuel");
    expect(resolveTrendsAnalysisMode("rex", "fuel", false, true)).toBe("charge");
  });
});

describe("buildVehicleTrendsDashboard", () => {
  const AS_OF = new Date(2026, 7, 20, 12, 0); // 2026-08-20

  it("aligns monthly costs, distance, cost per km, economy, consumption, and unit price for an ICE vehicle", () => {
    const vehicle = makeVehicle({
      baseline_odometer: 10_000,
      created_at: "2026-05-01T00:00:00Z",
      fuel_logs: [
        makeFuelLog({
          id: "f1",
          date: "2026-06-01",
          odometer: 10_000,
          fuel_volume: 10,
          total_cost: 1_000,
          fill_type: "full",
        }),
        // Closed segment in June: 500 km, 25 L -> 20 km/L, 100 INR/L, 2,500 INR
        makeFuelLog({
          id: "f2",
          date: "2026-06-30",
          odometer: 10_500,
          fuel_volume: 25,
          total_cost: 2_500,
          fill_type: "full",
        }),
        // Partial + full closed in July: 600 km (11,100 - 10,500), 40 L (15 + 25) -> 15 km/L
        makeFuelLog({
          id: "f3",
          date: "2026-07-15",
          odometer: 10_800,
          fuel_volume: 15,
          total_cost: 1_500,
          fill_type: "partial",
        }),
        makeFuelLog({
          id: "f4",
          date: "2026-07-31",
          odometer: 11_100,
          fuel_volume: 25,
          total_cost: 2_625,
          fill_type: "full",
        }),
        // Future entry should be excluded completely
        makeFuelLog({
          id: "f-future",
          date: "2026-09-05",
          odometer: 12_000,
          fuel_volume: 30,
          total_cost: 9_999,
          fill_type: "full",
        }),
      ],
      maintenance_logs: [
        makeMaintenanceLog({
          id: "m1",
          date: "2026-07-20",
          cost: 3_000,
          odometer: 10_900,
        }),
      ],
      custom_logs: [
        makeCustomLog({
          id: "c1",
          date: "2026-07-10",
          cost: 600,
        }),
      ],
    });

    const result = buildVehicleTrendsDashboard(vehicle, {
      monthCount: 6,
      endDate: AS_OF,
      distanceUnit: "km",
      volumeUnit: "Liters",
      fuelEfficiencyUnit: "km/L",
      evEfficiencyUnit: "km/kWh",
    });

    expect(result.monthlyPoints).toHaveLength(6);
    expect(result.activeAnalysisMode).toBe("fuel");

    const june = result.monthlyPoints.find((point) => point.key === "2026-06");
    const july = result.monthlyPoints.find((point) => point.key === "2026-07");
    const march = result.monthlyPoints.find((point) => point.key === "2026-03");

    expect(march).toMatchObject({
      totalCost: 0,
      distance: null,
      totalCostPerDistance: null,
      efficiency: null,
      unitPrice: null,
      consumptionVolume: 0,
    });

    expect(june).toMatchObject({
      fuelCost: 3500,
      maintenanceCost: 0,
      otherCost: 0,
      totalCost: 3500,
      consumptionVolume: 35,
      unitPrice: 100,
      refillCount: 2,
      efficiency: 20,
      segmentCostPerDistance: 5,
      segmentCount: 1,
    });

    expect(july).toMatchObject({
      fuelCost: 4125,
      maintenanceCost: 3000,
      otherCost: 600,
      totalCost: 7725,
      consumptionVolume: 40,
      unitPrice: 103.125,
      refillCount: 2,
      efficiency: 15,
      segmentCount: 1,
    });
    expect(july?.distance).toBeCloseTo(600, 1);
    expect(july?.fuelCostPerDistance).toBeCloseTo(4125 / 600, 2);
    expect(july?.maintenanceCostPerDistance).toBeCloseTo(5, 2);
    expect(july?.otherCostPerDistance).toBeCloseTo(1, 2);
    expect(july?.totalCostPerDistance).toBeCloseTo(7725 / 600, 2);

    expect(result.peakCostMonth).toMatchObject({
      key: "2026-07",
      total: 7725,
      topDriver: "fuel",
    });
    expect(result.rangeSpend.total).toBe(11225);
    expect(result.totalConsumptionVolume).toBe(75);
    expect(result.segmentPoints).toHaveLength(2);
    expect(result.unitPriceSummary.latest).toBeCloseTo(105, 4);
    expect(result.unitPriceSummary.changePercent).toBeCloseTo(5, 4);
    expect(result.averageEfficiency).toBeCloseTo(1100 / 65, 2);
    expect(result.energyCostPerDistance).toBeCloseTo(6625 / 1100, 2);
  });

  it("supports L/100km conversion and 24-month year-suffixed labels", () => {
    const vehicle = makeVehicle({
      baseline_odometer: 1_000,
      created_at: "2024-01-01T00:00:00Z",
      fuel_logs: [
        makeFuelLog({
          id: "f1",
          date: "2026-07-10",
          odometer: 1_500,
          fuel_volume: 50,
          total_cost: 5_000,
          fill_type: "full",
        }),
      ],
    });

    const result = buildVehicleTrendsDashboard(vehicle, {
      monthCount: 24,
      endDate: AS_OF,
      distanceUnit: "km",
      volumeUnit: "Liters",
      fuelEfficiencyUnit: "L/100km",
      evEfficiencyUnit: "km/kWh",
    });

    expect(result.monthlyPoints).toHaveLength(24);
    expect(result.monthlyPoints[0].label).toMatch(/^[A-Z][a-z]{2} \d{2}$/);
    const july = result.monthlyPoints.find((point) => point.key === "2026-07");
    expect(july?.efficiency).toBeCloseTo(10, 2); // 50L / 500km = 10 L/100km
    expect(result.efficiencyUnitLabel).toBe("L/100km");
  });

  it("handles EV charge segments and lifetime fallback when fewer than two segments exist", () => {
    const ev = makeEvVehicle({
      baseline_odometer: 1_000,
      created_at: "2026-06-01T00:00:00Z",
      fuel_logs: [
        makeChargeLog({
          id: "c1",
          date: "2026-07-01",
          odometer: 1_100,
          fuel_volume: 2,
          total_cost: 20,
          start_soc: 20,
          end_soc: 80,
        }),
        makeChargeLog({
          id: "c2",
          date: "2026-07-10",
          odometer: 1_200,
          fuel_volume: 2.5,
          total_cost: 25,
          start_soc: 30,
          end_soc: 80,
        }),
        makeChargeLog({
          id: "c3",
          date: "2026-07-20",
          odometer: 1_320,
          fuel_volume: 3,
          total_cost: 30,
          start_soc: 20,
          end_soc: 80,
        }),
      ],
    });

    const result = buildVehicleTrendsDashboard(ev, {
      monthCount: 12,
      endDate: AS_OF,
      distanceUnit: "km",
      volumeUnit: "Liters",
      fuelEfficiencyUnit: "km/L",
      evEfficiencyUnit: "Wh/km",
    });

    expect(result.activeAnalysisMode).toBe("charge");
    expect(result.efficiencyBasis).toBe("segments");
    expect(result.segmentPoints).toHaveLength(2);
    expect(result.averageEfficiency).toBeGreaterThan(0);
    expect(result.energyCostPerDistance).toBeGreaterThan(0);

    // Single-session EV falls back cleanly to lifetime efficiency
    const singleChargeEv = makeEvVehicle({
      baseline_odometer: 1_000,
      created_at: "2026-06-01T00:00:00Z",
      fuel_logs: [
        makeChargeLog({
          id: "c-only",
          date: "2026-07-15",
          odometer: 1_150,
          fuel_volume: 3,
          total_cost: 30,
        }),
      ],
    });

    const singleResult = buildVehicleTrendsDashboard(singleChargeEv, {
      monthCount: 12,
      endDate: AS_OF,
      distanceUnit: "km",
      volumeUnit: "Liters",
      fuelEfficiencyUnit: "km/L",
      evEfficiencyUnit: "km/kWh",
    });

    expect(singleResult.efficiencyBasis).toBe("lifetime");
    expect(singleResult.averageEfficiency).toBeCloseTo(50, 2); // 150km / 3kWh
    expect(singleResult.energyCostPerDistance).toBeCloseTo(0.2, 2); // 30 / 150
  });

  it("handles an empty vehicle without NaN or divide-by-zero errors", () => {
    const emptyVehicle = makeVehicle({
      created_at: "2026-08-01T00:00:00Z",
    });

    const result = buildVehicleTrendsDashboard(emptyVehicle, {
      monthCount: 12,
      endDate: AS_OF,
      distanceUnit: "miles",
      volumeUnit: "Gallons",
      fuelEfficiencyUnit: "MPG (US)",
      evEfficiencyUnit: "mi/kWh",
    });

    expect(result.rangeSpend.total).toBe(0);
    expect(result.trailingDistance).toBeNull();
    expect(result.averageEfficiency).toBeNull();
    expect(result.energyCostPerDistance).toBeNull();
    expect(result.rangeAllInCostPerDistance).toBeNull();
    expect(result.peakCostMonth).toBeNull();
    expect(result.monthlyPoints.every((point) => point.totalCostPerDistance === null)).toBe(true);
  });

  it("supports PHEV fuel vs charge switching and ignores invalid fuel log dates", () => {
    const phev = makeVehicle({
      powertrain: "phev",
      baseline_odometer: 5_000,
      created_at: "2026-04-01T00:00:00Z",
      fuel_logs: [
        makeFuelLog({
          id: "bad-date",
          date: "invalid-date",
          odometer: 9_999,
          fuel_volume: 100,
          total_cost: 9_999,
        }),
        makeFuelLog({
          id: "f1",
          date: "2026-06-15",
          odometer: 5_400,
          fuel_volume: 20,
          total_cost: 2_000,
          fill_type: "full",
        }),
        makeChargeLog({
          id: "c1",
          date: "2026-06-20",
          odometer: 5_450,
          fuel_volume: 5,
          total_cost: 50,
          start_soc: 20,
          end_soc: 80,
        }),
        makeChargeLog({
          id: "c2",
          date: "2026-07-05",
          odometer: 5_550,
          fuel_volume: 8,
          total_cost: 80,
          start_soc: 30,
          end_soc: 80,
        }),
      ],
    });

    const fuelMode = buildVehicleTrendsDashboard(phev, {
      monthCount: 6,
      endDate: AS_OF,
      preferredAnalysisMode: "fuel",
      distanceUnit: "km",
      volumeUnit: "Liters",
      fuelEfficiencyUnit: "km/L",
      evEfficiencyUnit: "km/kWh",
    });

    expect(fuelMode.canToggleAnalysisMode).toBe(true);
    expect(fuelMode.activeAnalysisMode).toBe("fuel");
    expect(fuelMode.totalConsumptionVolume).toBe(20);
    expect(fuelMode.averageEfficiency).toBeCloseTo(20, 2);

    const chargeMode = buildVehicleTrendsDashboard(phev, {
      monthCount: 6,
      endDate: AS_OF,
      preferredAnalysisMode: "charge",
      distanceUnit: "km",
      volumeUnit: "Liters",
      fuelEfficiencyUnit: "km/L",
      evEfficiencyUnit: "km/kWh",
    });

    expect(chargeMode.activeAnalysisMode).toBe("charge");
    expect(chargeMode.totalConsumptionVolume).toBe(13);
    expect(chargeMode.averageEfficiency).toBeGreaterThan(0);
  });
});

describe("toggleTrendSeries", () => {
  const ALL = ["fuel", "maintenance", "other", "total"] as const;

  it("toggles individual series off and back on in canonical order", () => {
    const withoutTotal = toggleTrendSeries(ALL, "total", ALL);
    expect(withoutTotal).toEqual(["fuel", "maintenance", "other"]);

    const onlyFuel = toggleTrendSeries(
      toggleTrendSeries(withoutTotal, "other", ALL),
      "maintenance",
      ALL,
    );
    expect(onlyFuel).toEqual(["fuel"]);

    // Never drops the last remaining active series
    expect(toggleTrendSeries(onlyFuel, "fuel", ALL)).toEqual(["fuel"]);

    // Re-adding preserves canonical key ordering
    expect(toggleTrendSeries(onlyFuel, "total", ALL)).toEqual(["fuel", "total"]);
  });
});
