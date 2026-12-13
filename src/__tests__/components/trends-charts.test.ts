import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { format, subMonths } from "date-fns";
import { describe, expect, it, vi } from "vitest";

vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({
      children,
    }: {
      children: React.ReactElement<Record<string, unknown>>;
    }) => {
      if (!React.isValidElement(children)) {
        return null;
      }
      return React.cloneElement(children, {
        width: 720,
        height: 320,
      });
    },
  };
});

import {
  makeCustomLog,
  makeFuelLog,
  makeMaintenanceLog,
  makeVehicle,
} from "@/__tests__/factories";
import { TrendExplorerCard } from "@/components/trends/trend-explorer-card";
import { TrendsDashboard } from "@/components/trends/trends-dashboard";
import { buildVehicleTrendsDashboard } from "@/utils/trends-analytics";

function countOccurrences(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

function makeRichRecentVehicle() {
  const now = new Date();
  const m3 = format(subMonths(now, 3), "yyyy-MM");
  const m2 = format(subMonths(now, 2), "yyyy-MM");
  const m1 = format(subMonths(now, 1), "yyyy-MM");

  return makeVehicle({
    baseline_odometer: 10_000,
    created_at: `${m3}-01T00:00:00Z`,
    fuel_logs: [
      makeFuelLog({
        id: "f1",
        date: `${m3}-05`,
        odometer: 10_000,
        fuel_volume: 20,
        total_cost: 2_000,
        fill_type: "full",
      }),
      makeFuelLog({
        id: "f2",
        date: `${m3}-25`,
        odometer: 10_400,
        fuel_volume: 25,
        total_cost: 2_500,
        fill_type: "full",
      }),
      makeFuelLog({
        id: "f3",
        date: `${m2}-20`,
        odometer: 10_950,
        fuel_volume: 30,
        total_cost: 3_150,
        fill_type: "full",
      }),
      makeFuelLog({
        id: "f4",
        date: `${m1}-18`,
        odometer: 11_450,
        fuel_volume: 28,
        total_cost: 2_940,
        fill_type: "full",
      }),
    ],
    maintenance_logs: [
      makeMaintenanceLog({
        id: "m1",
        date: `${m2}-12`,
        cost: 3_200,
        odometer: 10_750,
      }),
    ],
    custom_logs: [
      makeCustomLog({
        id: "c1",
        date: `${m1}-10`,
        cost: 750,
      }),
    ],
  });
}

describe("Trends charts rendering under React 19", () => {
  const vehicle = makeRichRecentVehicle();
  const dashboard = buildVehicleTrendsDashboard(vehicle, {
    monthCount: 12,
    endDate: new Date(),
    distanceUnit: "km",
    volumeUnit: "Liters",
    fuelEfficiencyUnit: "km/L",
    evEfficiencyUnit: "km/kWh",
  });

  const sharedExplorerProps = {
    dashboard,
    currencySymbol: "$",
    distanceUnit: "km" as const,
    consumptionUnitShort: "L",
    unitPriceUnit: "L",
    fuelEfficiencyUnit: "km/L" as const,
    evEfficiencyUnit: "km/kWh" as const,
    onFuelEfficiencyUnitChange: () => {},
    onEvEfficiencyUnitChange: () => {},
    selectedMonthKey: null,
    onOpenMonth: () => {},
  };

  it("renders spending lines and Y-axis ticks without dropping children inside Recharts", () => {
    const html = renderToStaticMarkup(
      React.createElement(TrendExplorerCard, {
        ...sharedExplorerProps,
        defaultMetric: "spending",
      }),
    );

    expect(countOccurrences(html, "recharts-line-curve")).toBe(4);
    expect(html).toContain("recharts-yAxis");
    expect(countOccurrences(html, "recharts-cartesian-axis-tick-value")).toBeGreaterThan(
      12,
    );
  });

  it("renders cost-per-distance lines in both monthly and segment granularities", () => {
    const monthlyHtml = renderToStaticMarkup(
      React.createElement(TrendExplorerCard, {
        ...sharedExplorerProps,
        defaultMetric: "costPerDistance",
        defaultGranularity: "monthly",
      }),
    );
    expect(countOccurrences(monthlyHtml, "recharts-line-curve")).toBe(3);
    expect(monthlyHtml).toContain("recharts-yAxis");

    const segmentHtml = renderToStaticMarkup(
      React.createElement(TrendExplorerCard, {
        ...sharedExplorerProps,
        defaultMetric: "costPerDistance",
        defaultGranularity: "segment",
      }),
    );
    expect(countOccurrences(segmentHtml, "recharts-line-curve")).toBe(1);
    expect(segmentHtml).toContain("recharts-yAxis");
  });

  it("renders dual Y-axes and lines for efficiency and consumption tabs", () => {
    const efficiencyHtml = renderToStaticMarkup(
      React.createElement(TrendExplorerCard, {
        ...sharedExplorerProps,
        defaultMetric: "efficiency",
      }),
    );
    expect(countOccurrences(efficiencyHtml, "recharts-line-curve")).toBe(2);
    expect(countOccurrences(efficiencyHtml, "recharts-yAxis")).toBe(2);

    const consumptionHtml = renderToStaticMarkup(
      React.createElement(TrendExplorerCard, {
        ...sharedExplorerProps,
        defaultMetric: "consumption",
      }),
    );
    expect(countOccurrences(consumptionHtml, "recharts-line-curve")).toBe(2);
    expect(countOccurrences(consumptionHtml, "recharts-yAxis")).toBe(2);
  });

  it("renders the distance area and rolling average line", () => {
    const distanceHtml = renderToStaticMarkup(
      React.createElement(TrendExplorerCard, {
        ...sharedExplorerProps,
        defaultMetric: "distance",
      }),
    );
    expect(distanceHtml).toContain("recharts-area-curve");
    expect(distanceHtml).toContain("recharts-line-curve");
    expect(distanceHtml).toContain("recharts-yAxis");
  });

  it("renders all three charts in TrendsDashboard including dual Y-axes on recent segments", () => {
    const html = renderToStaticMarkup(
      React.createElement(TrendsDashboard, {
        vehicle,
        currencySymbol: "$",
        distanceUnit: "km",
      }),
    );

    // 4 spending lines in hero explorer + 2 lines in recent segments + 1 rolling average line in monthly distance
    expect(countOccurrences(html, "recharts-line-curve")).toBe(7);
    expect(html).toContain("recharts-area-curve");
    // 1 Y-axis (hero spending) + 2 Y-axes (recent segments) + 1 Y-axis (monthly distance)
    expect(countOccurrences(html, "recharts-yAxis")).toBe(4);
  });
});
