"use client";

import { BarChart3 } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { TrendsDashboard } from "@/components/trends/trends-dashboard";
import { ui } from "@/content/en/ui";
import { useUserStore } from "@/store/user-store";
import { useVehicleStore } from "@/store/vehicle-store";
import { getCurrencySymbol } from "@/utils/formatting";

export default function TrendsPage() {
  const { vehicles, selectedVehicleId } = useVehicleStore();
  const { profile } = useUserStore();
  const selectedVehicle = vehicles.find(
    (vehicle) => vehicle.id === selectedVehicleId,
  );

  if (!selectedVehicle) {
    return (
      <div className="grid min-h-[50vh] place-items-center px-6 text-center">
        <div>
          <BarChart3 className="mx-auto h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 text-2xl font-semibold">
            {ui.insights.noVehicleSelectedTitle}
          </h2>
          <p className="mt-2 text-muted-foreground">
            {ui.insights.noVehicleSelectedDescription}
          </p>
        </div>
      </div>
    );
  }

  const vehicleLabel = `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model}`;
  const currencySymbol = getCurrencySymbol(profile.currency);

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0 space-y-6 px-0 pb-12 sm:px-4">
      <PageHeader
        title={ui.insights.pageTitle}
        description={ui.insights.pageDescription(vehicleLabel)}
        icon={BarChart3}
        className="mb-2"
      />

      <TrendsDashboard
        vehicle={selectedVehicle}
        currencySymbol={currencySymbol}
        distanceUnit={profile.distanceUnit}
      />
    </div>
  );
}
