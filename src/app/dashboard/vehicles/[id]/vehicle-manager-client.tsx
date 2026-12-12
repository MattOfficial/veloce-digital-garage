"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  burnsFuel,
  FUEL_TYPES,
  isElectricPowertrain,
  VehicleWithLogs,
} from "@/types/database";
import { useUserStore } from "@/store/user-store";
import { updateVehicle } from "@/app/actions/vehicles";
import { upsertVehicleServiceInterval } from "@/app/actions/reminders";
import { useVehicleStore } from "@/store/vehicle-store";
import {
  ArrowLeft,
  Save,
  Car,
  Droplet,
  Wrench,
  Calendar,
  Gauge,
  History,
  Edit3,
  X,
} from "lucide-react";
import { AddMaintenanceModal } from "@/components/add-maintenance-modal";
import { UpdateOdometerModal } from "@/components/update-odometer-modal";
import { ui } from "@/content/en/ui";
import {
  getServiceReminderStatus,
  getVehicleCurrentOdometer,
  getVehicleServiceInterval,
} from "@/utils/vehicle-metrics";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Input,
  Label,
  Button,
  Textarea,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@mattofficial/veloce-ui";

export function VehicleManagerClient({
  vehicle: initialVehicle,
}: {
  vehicle: VehicleWithLogs;
}) {
  const router = useRouter();
  const { profile } = useUserStore();
  const { fetchVehicles, selectedVehicleId, setSelectedVehicleId } =
    useVehicleStore();
  const [vehicle, setVehicle] = useState(initialVehicle);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingServiceInterval, setIsSavingServiceInterval] = useState(false);
  const [isEditingSpecs, setIsEditingSpecs] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [customFields, setCustomFields] = useState<
    { key: string; value: string }[]
  >([]);

  // Sync global selected vehicle to this page's vehicle if it doesn't match
  useEffect(() => {
    if (selectedVehicleId !== initialVehicle.id) {
      setSelectedVehicleId(initialVehicle.id);
    }
  }, [initialVehicle.id, selectedVehicleId, setSelectedVehicleId]);

  // Calculate Vitals
  const totalFuelCost = vehicle.fuel_logs.reduce(
    (sum, log) => sum + log.total_cost,
    0,
  );
  const totalMaintenanceCost = vehicle.maintenance_logs.reduce(
    (sum, log) => sum + log.cost,
    0,
  );
  const latestOdometer = getVehicleCurrentOdometer(vehicle);
  const serviceInterval = getVehicleServiceInterval(vehicle.service_reminders);
  const serviceIntervalStatus = serviceInterval
    ? getServiceReminderStatus(serviceInterval, latestOdometer)
    : null;

  const currencySymbol =
    profile.currency === "USD"
      ? "$"
      : profile.currency === "EUR"
        ? "€"
        : profile.currency === "GBP"
          ? "£"
          : "₹";

  async function handleUpdateSpecs(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);

    const formData = new FormData(e.currentTarget);

    // Convert customFields array back to object and append to formData
    const customFieldsObj = customFields.reduce(
      (acc, curr) => {
        if (curr.key.trim() !== "") {
          acc[curr.key.trim()] = curr.value.trim();
        }
        return acc;
      },
      {} as Record<string, string>,
    );
    formData.append("custom_fields", JSON.stringify(customFieldsObj));

    const result = await updateVehicle(vehicle.id, formData);

    if (result.error) {
      setMessage({ type: "error", text: result.error });
    } else if (result.vehicle) {
      setMessage({ type: "success", text: ui.vehicle.updatedSpecifications });
      setVehicle({ ...vehicle, ...result.vehicle });
      // Re-fetch global vehicles so the profile page is updated too
      fetchVehicles();
      setIsEditingSpecs(false);
    }
    setIsSaving(false);
  }

  async function handleSaveServiceInterval(
    e: React.FormEvent<HTMLFormElement>,
  ) {
    e.preventDefault();
    setIsSavingServiceInterval(true);
    setMessage(null);

    const formData = new FormData(e.currentTarget);
    formData.append("vehicle_id", vehicle.id);

    try {
      const result = await upsertVehicleServiceInterval(formData);
      if (result.reminder) {
        const existing = vehicle.service_reminders.filter(
          (reminder) => reminder.id !== result.reminder.id,
        );
        setVehicle({
          ...vehicle,
          service_reminders: [result.reminder, ...existing],
        });
      }
      await fetchVehicles();
      router.refresh();
      toast.success(ui.vehicle.serviceIntervalSaved);
    } catch (error) {
      const messageText =
        error instanceof Error
          ? error.message
          : "Failed to update service interval.";
      setMessage({ type: "error", text: messageText });
    } finally {
      setIsSavingServiceInterval(false);
    }
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Header / Hero Section */}
      <div className="relative -mt-6 -mx-4 md:-mx-8 px-4 md:px-8 pt-8 pb-16 bg-muted overflow-hidden flex flex-col justify-end min-h-[280px] border-b-2 border-border">
        {vehicle.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={vehicle.image_url}
            alt={ui.vehicle.heroAlt}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-muted text-muted-foreground/30">
            <Car className="h-40 w-40" />
          </div>
        )}

        <div className="relative z-10 space-y-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => router.back()}
            className="w-fit bg-secondary-background"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            {ui.vehicle.back}
          </Button>

          <div className="w-fit max-w-full rounded-base border-2 border-border bg-secondary-background px-5 py-4 shadow-shadow">
            <div className="flex flex-wrap items-center gap-2 text-xs font-heading tracking-wider uppercase mb-2">
              <div className="rounded-base border-2 border-border bg-main text-main-foreground px-2.5 py-0.5 shadow-shadow-sm">
                {vehicle.year}
              </div>
              {vehicle.engine_type && (
                <div className="rounded-base border-2 border-border bg-emerald-300 text-black px-2.5 py-0.5 shadow-shadow-sm">
                  {vehicle.engine_type}
                </div>
              )}
            </div>
            <h1 className="text-3xl md:text-5xl font-heading tracking-tight text-foreground">
              {vehicle.make} {vehicle.model}
            </h1>
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div className="grid gap-6 md:grid-cols-3 md:-mt-8 relative z-20">
        {/* Vitals Sidebar */}
        <div className="space-y-6 md:col-span-1">
          <Card className="overflow-hidden py-0 gap-0">
            <CardHeader className="bg-muted border-b-2 border-border py-4">
              <CardTitle className="text-lg flex items-center">
                <Gauge className="h-5 w-5 mr-2 text-primary" />
                {ui.vehicle.vitalsTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 divide-y-2 divide-border">
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center text-muted-foreground">
                  <Calendar className="h-4 w-4 mr-2" />
                  <span className="text-sm font-medium">
                    {ui.vehicle.added}
                  </span>
                </div>
                <span className="font-semibold">
                  {new Date(vehicle.created_at).toLocaleDateString()}
                </span>
              </div>
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center text-muted-foreground">
                  <Gauge className="h-4 w-4 mr-2" />
                  <span className="text-sm font-medium">
                    {ui.vehicle.odometer}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">
                    {latestOdometer.toLocaleString()}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      {profile.distanceUnit}
                    </span>
                  </span>
                  <UpdateOdometerModal
                    vehicleId={vehicle.id}
                    currentOdometer={latestOdometer}
                    onUpdated={(nextOdometer) =>
                      setVehicle((current) => ({
                        ...current,
                        current_odometer: nextOdometer,
                      }))
                    }
                    trigger={
                      <Button
                        variant="outline"
                        size="sm"
                        className="px-3"
                      >
                        {ui.common.actions.update}
                      </Button>
                    }
                  />
                </div>
              </div>
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center text-muted-foreground">
                  <Droplet className="h-4 w-4 mr-2" />
                  <span className="text-sm font-medium">
                    {ui.vehicle.fuelTotal}
                  </span>
                </div>
                <span className="font-semibold">
                  {currencySymbol}
                  {totalFuelCost.toFixed(2)}
                </span>
              </div>
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center text-muted-foreground">
                  <Wrench className="h-4 w-4 mr-2" />
                  <span className="text-sm font-medium">
                    {ui.vehicle.maintenanceTotal}
                  </span>
                </div>
                <span className="font-semibold">
                  {currencySymbol}
                  {totalMaintenanceCost.toFixed(2)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Specs Form */}
        <div className="md:col-span-2 space-y-6">
          <Card className="overflow-hidden">
            <CardHeader className="flex flex-row items-start justify-between">
              <div>
                <CardTitle>{ui.vehicle.specsTitle}</CardTitle>
                <CardDescription>{ui.vehicle.specsDescription}</CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const nextEditingState = !isEditingSpecs;
                  setIsEditingSpecs(nextEditingState);
                  setMessage(null);
                  if (nextEditingState) {
                    setCustomFields(
                      Object.entries(vehicle.custom_fields || {}).map(
                        ([key, value]) => ({ key, value: value as string }),
                      ),
                    );
                  }
                }}
                className="h-8 px-3"
              >
                {isEditingSpecs ? (
                  <>
                    <X className="h-4 w-4 mr-1.5" />
                    {ui.common.actions.cancel}
                  </>
                ) : (
                  <>
                    <Edit3 className="h-4 w-4 mr-1.5" />
                    {ui.common.actions.edit}
                  </>
                )}
              </Button>
            </CardHeader>
            <CardContent>
              {isEditingSpecs ? (
                <form onSubmit={handleUpdateSpecs} className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="nickname">{ui.vehicle.nickname}</Label>
                      <Input
                        id="nickname"
                        name="nickname"
                        defaultValue={vehicle.nickname || ""}
                        placeholder={ui.vehicle.nicknamePlaceholder}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="vin">{ui.vehicle.vin}</Label>
                      <Input
                        id="vin"
                        name="vin"
                        defaultValue={vehicle.vin || ""}
                        placeholder={ui.vehicle.vinPlaceholder}
                        className="font-mono uppercase"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="license_plate">
                        {ui.vehicle.licensePlate}
                      </Label>
                      <Input
                        id="license_plate"
                        name="license_plate"
                        defaultValue={vehicle.license_plate || ""}
                        placeholder={ui.vehicle.licensePlatePlaceholder}
                        className="uppercase font-mono"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="color">{ui.vehicle.exteriorColor}</Label>
                      <Input
                        id="color"
                        name="color"
                        defaultValue={vehicle.color || ""}
                        placeholder={ui.vehicle.exteriorColorPlaceholder}
                      />
                    </div>
                    {/* Nothing to burn in an electric vehicle. */}
                    {burnsFuel(vehicle.powertrain) && (
                      <div className="space-y-2">
                        <Label htmlFor="fuel_type">{ui.profile.fuelType}</Label>
                        <Select
                          name="fuel_type"
                          defaultValue={vehicle.fuel_type ?? undefined}
                        >
                          <SelectTrigger id="fuel_type" className="w-full">
                            <SelectValue
                              placeholder={ui.profile.fuelTypePlaceholder}
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {FUEL_TYPES.map((fuel) => (
                              <SelectItem key={fuel} value={fuel}>
                                {ui.profile.fuelTypeOptions[fuel]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="engine_type">
                        {ui.vehicle.engineType}
                      </Label>
                      <Input
                        id="engine_type"
                        name="engine_type"
                        defaultValue={vehicle.engine_type || ""}
                        placeholder={ui.vehicle.engineTypePlaceholder}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="transmission">
                        {ui.vehicle.transmission}
                      </Label>
                      <Input
                        id="transmission"
                        name="transmission"
                        defaultValue={vehicle.transmission || ""}
                        placeholder={ui.vehicle.transmissionPlaceholder}
                      />
                    </div>
                    {/* Make/Model/Year/Odometer hidden here if they aren't edited, but let's allow basic edits */}
                    <div className="space-y-2">
                      <Label htmlFor="year">{ui.vehicle.modelYear}</Label>
                      <Input
                        id="year"
                        name="year"
                        type="number"
                        defaultValue={vehicle.year}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="current_odometer">
                        {ui.vehicle.currentOdometer}
                      </Label>
                      <Input
                        id="current_odometer"
                        name="current_odometer"
                        type="number"
                        min="0"
                        step="any"
                        defaultValue={
                          vehicle.current_odometer ?? latestOdometer
                        }
                        placeholder={ui.vehicle.currentOdometerPlaceholder}
                      />
                    </div>
                  </div>

                  {/* Battery attributes drive every EV metric: usable capacity
                      is the denominator for Wh/km, and the baseline range is
                      the denominator for state of health. */}
                  {isElectricPowertrain(vehicle.powertrain) && (
                    <div className="space-y-4 pt-4 border-t-2 border-border">
                      <Label className="text-base font-heading">
                        {ui.vehicle.batterySectionTitle}
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {ui.vehicle.batterySectionDescription}
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="battery_capacity_kwh">
                            {ui.vehicle.batteryCapacity}
                          </Label>
                          <Input
                            id="battery_capacity_kwh"
                            name="battery_capacity_kwh"
                            type="number"
                            min="0"
                            step="0.01"
                            defaultValue={vehicle.battery_capacity_kwh ?? ""}
                            placeholder={ui.vehicle.batteryCapacityPlaceholder}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="usable_battery_kwh">
                            {ui.vehicle.usableBattery}
                          </Label>
                          <Input
                            id="usable_battery_kwh"
                            name="usable_battery_kwh"
                            type="number"
                            min="0"
                            step="0.01"
                            defaultValue={vehicle.usable_battery_kwh ?? ""}
                            placeholder={ui.vehicle.usableBatteryPlaceholder}
                          />
                          <p className="text-xs text-muted-foreground">
                            {ui.vehicle.usableBatteryHelper}
                          </p>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="rated_range_km">
                            {ui.vehicle.ratedRange(profile.distanceUnit)}
                          </Label>
                          <Input
                            id="rated_range_km"
                            name="rated_range_km"
                            type="number"
                            min="0"
                            step="1"
                            defaultValue={vehicle.rated_range_km ?? ""}
                            placeholder={ui.vehicle.ratedRangePlaceholder}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="baseline_range_km">
                            {ui.vehicle.baselineRange(profile.distanceUnit)}
                          </Label>
                          <Input
                            id="baseline_range_km"
                            name="baseline_range_km"
                            type="number"
                            min="0"
                            step="1"
                            defaultValue={vehicle.baseline_range_km ?? ""}
                            placeholder={ui.vehicle.baselineRangePlaceholder}
                          />
                          <p className="text-xs text-muted-foreground">
                            {ui.vehicle.baselineRangeHelper}
                          </p>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="battery_warranty_years">
                            {ui.vehicle.batteryWarrantyYears}
                          </Label>
                          <Input
                            id="battery_warranty_years"
                            name="battery_warranty_years"
                            type="number"
                            min="0"
                            step="1"
                            defaultValue={vehicle.battery_warranty_years ?? ""}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="battery_warranty_km">
                            {ui.vehicle.batteryWarrantyDistance(profile.distanceUnit)}
                          </Label>
                          <Input
                            id="battery_warranty_km"
                            name="battery_warranty_km"
                            type="number"
                            min="0"
                            step="1"
                            defaultValue={vehicle.battery_warranty_km ?? ""}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="notes">{ui.vehicle.importantNotes}</Label>
                    <Textarea
                      id="notes"
                      name="notes"
                      defaultValue={vehicle.notes || ""}
                      placeholder={ui.vehicle.notesPlaceholder}
                      className="min-h-[120px]"
                    />
                  </div>

                  {/* Custom Fields Section */}
                  <div className="space-y-4 pt-4 border-t-2 border-border">
                    <div className="flex items-center justify-between">
                      <Label className="text-base font-heading">
                        {ui.vehicle.customSpecifications}
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 px-3"
                        onClick={() =>
                          setCustomFields([
                            ...customFields,
                            { key: "", value: "" },
                          ])
                        }
                      >
                        + {ui.vehicle.addField}
                      </Button>
                    </div>
                    <div className="space-y-3">
                      {customFields.map((field, index) => (
                        <div key={index} className="flex items-center gap-3">
                          <Input
                            placeholder={ui.vehicle.customFieldKeyPlaceholder}
                            className="flex-1"
                            value={field.key}
                            onChange={(e) => {
                              const newFields = [...customFields];
                              newFields[index].key = e.target.value;
                              setCustomFields(newFields);
                            }}
                          />
                          <Input
                            placeholder={ui.vehicle.customFieldValuePlaceholder}
                            className="flex-1"
                            value={field.value}
                            onChange={(e) => {
                              const newFields = [...customFields];
                              newFields[index].value = e.target.value;
                              setCustomFields(newFields);
                            }}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-10 w-10 text-destructive shrink-0 hover:bg-destructive hover:text-white"
                            onClick={() => {
                              const newFields = [...customFields];
                              newFields.splice(index, 1);
                              setCustomFields(newFields);
                            }}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                      {customFields.length === 0 && (
                        <p className="text-sm text-muted-foreground italic bg-muted p-4 rounded-base text-center border-2 border-dashed border-border">
                          {ui.vehicle.noCustomSpecifications}
                        </p>
                      )}
                    </div>
                  </div>

                  {message && (
                    <div
                      className={`p-4 rounded-base border-2 border-border text-sm font-heading shadow-shadow-sm ${
                        message.type === "error"
                          ? "bg-rose-300 text-black dark:bg-rose-900 dark:text-rose-100"
                          : "bg-emerald-300 text-black dark:bg-emerald-900 dark:text-emerald-100"
                      }`}
                    >
                      {message.text}
                    </div>
                  )}

                  <div className="flex justify-end pt-4">
                    <Button
                      type="submit"
                      disabled={isSaving}
                      className="px-8"
                    >
                      <Save className="h-4 w-4 mr-2" />
                      {isSaving
                        ? ui.vehicle.savingSpecifications
                        : ui.vehicle.saveSpecifications}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="space-y-6">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">
                        {ui.vehicle.nickname}
                      </p>
                      <p className="font-medium text-foreground tracking-wide">
                        {vehicle.nickname || ui.vehicle.emptyValue}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">
                        {ui.vehicle.vin}
                      </p>
                      <p className="font-medium text-foreground uppercase tracking-wide">
                        {vehicle.vin || ui.vehicle.emptyValue}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">
                        {ui.vehicle.licensePlate}
                      </p>
                      <p className="font-medium text-foreground uppercase tracking-wide">
                        {vehicle.license_plate || ui.vehicle.emptyValue}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">
                        {ui.vehicle.exteriorColor}
                      </p>
                      <p className="font-medium text-foreground">
                        {vehicle.color || ui.vehicle.emptyValue}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">
                        {ui.vehicle.engineType}
                      </p>
                      <p className="font-medium text-foreground">
                        {vehicle.engine_type || ui.vehicle.emptyValue}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">
                        {ui.vehicle.transmission}
                      </p>
                      <p className="font-medium text-foreground">
                        {vehicle.transmission || ui.vehicle.emptyValue}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">
                        {ui.vehicle.modelYear}
                      </p>
                      <p className="font-medium text-foreground">
                        {vehicle.year}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">
                        {ui.vehicle.currentOdometer}
                      </p>
                      <p className="font-medium text-foreground">
                        {latestOdometer.toLocaleString()} {profile.distanceUnit}
                      </p>
                    </div>
                    {/* Render Custom Fields in Read-Only Mode */}
                    {Object.entries(vehicle.custom_fields || {}).map(
                      ([key, value]) => (
                        <div key={key} className="space-y-1">
                          <p className="text-sm font-medium text-muted-foreground">
                            {key}
                          </p>
                          <p className="font-medium text-foreground">
                            {value as string}
                          </p>
                        </div>
                      ),
                    )}
                  </div>
                  {vehicle.notes && (
                    <div className="space-y-2 pt-4 border-t-2 border-border">
                      <p className="text-sm font-heading text-muted-foreground">
                        {ui.vehicle.importantNotes}
                      </p>
                      <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed bg-muted p-4 rounded-base border-2 border-border">
                        {vehicle.notes}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>{ui.vehicle.serviceIntervalTitle}</CardTitle>
              <CardDescription>
                {ui.vehicle.serviceIntervalDescription}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveServiceInterval} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="recurring_months">
                      {ui.vehicle.serviceIntervalMonths}
                    </Label>
                    <Input
                      id="recurring_months"
                      name="recurring_months"
                      type="number"
                      min="1"
                      placeholder="12"
                      defaultValue={serviceInterval?.recurring_months ?? ""}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="recurring_distance">
                      {ui.vehicle.serviceIntervalDistance(profile.distanceUnit)}
                    </Label>
                    <Input
                      id="recurring_distance"
                      name="recurring_distance"
                      type="number"
                      min="1"
                      step="any"
                      placeholder="10000"
                      defaultValue={serviceInterval?.recurring_distance ?? ""}
                    />
                  </div>
                </div>

                {serviceInterval && serviceIntervalStatus ? (
                  <div className="rounded-base border-2 border-border bg-muted p-4 text-sm">
                    <p className="font-heading text-foreground">
                      {serviceIntervalStatus.status === "overdue"
                        ? ui.maintenance.reminders.statusOverdue
                        : serviceIntervalStatus.status === "due-soon"
                          ? ui.maintenance.reminders.statusDueSoon
                          : serviceIntervalStatus.status === "needs-baseline"
                            ? ui.maintenance.reminders.statusNeedsBaseline
                            : ui.maintenance.reminders.statusHealthy}
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      {serviceInterval.last_completed_date
                        ? `${ui.vehicle.serviceIntervalLastService}: ${new Date(serviceInterval.last_completed_date).toLocaleDateString()}${serviceInterval.last_completed_odometer != null ? ` • ${serviceInterval.last_completed_odometer.toLocaleString()} ${profile.distanceUnit}` : ""}`
                        : ui.vehicle.serviceIntervalNeedsServiceLog}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {ui.vehicle.serviceIntervalEmpty}
                  </p>
                )}

                {message && message.type === "error" ? (
                  <div className="rounded-base border-2 border-border bg-rose-300 text-black dark:bg-rose-900 dark:text-rose-100 p-4 text-sm font-heading">
                    {message.text}
                  </div>
                ) : null}

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={isSavingServiceInterval}
                    className="px-6"
                  >
                    {isSavingServiceInterval
                      ? ui.common.actions.saving
                      : ui.vehicle.serviceIntervalSave}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Service History Table Section */}
      <div className="relative z-20 mb-8">
        <Card className="overflow-hidden py-0 gap-0">
          <CardHeader className="flex flex-row items-center justify-between py-4 bg-muted border-b-2 border-border">
            <div className="space-y-1">
              <CardTitle className="text-xl flex items-center">
                <History className="h-5 w-5 mr-2 text-primary" />
                {ui.vehicle.serviceHistoryTitle}
              </CardTitle>
              <CardDescription>
                {ui.vehicle.serviceHistoryDescription}
              </CardDescription>
            </div>
            <AddMaintenanceModal vehicleId={vehicle.id} />
          </CardHeader>
          <CardContent className="p-0">
            {vehicle.maintenance_logs && vehicle.maintenance_logs.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-[120px] font-heading text-foreground pl-6">
                        {ui.vehicle.columns.date}
                      </TableHead>
                      <TableHead className="font-heading text-foreground">
                        {ui.vehicle.columns.serviceType}
                      </TableHead>
                      <TableHead className="font-heading text-foreground">
                        {ui.vehicle.columns.odometer}
                      </TableHead>
                      <TableHead className="font-heading text-foreground w-1/3">
                        {ui.vehicle.columns.notes}
                      </TableHead>
                      <TableHead className="text-right font-heading text-foreground pr-6">
                        {ui.vehicle.columns.cost}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vehicle.maintenance_logs
                      .sort(
                        (a, b) =>
                          new Date(b.date).getTime() -
                          new Date(a.date).getTime(),
                      )
                      .map((log) => (
                        <TableRow
                          key={log.id}
                          className="group hover:bg-main/15"
                        >
                          <TableCell className="font-medium pl-6 text-foreground">
                            {new Date(log.date).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="rounded-base border-2 border-border bg-main text-main-foreground p-1.5 shadow-shadow-sm">
                                <Wrench className="h-3.5 w-3.5" />
                              </div>
                              <span className="font-heading text-foreground">
                                {log.service_type}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {log.odometer != null
                              ? `${log.odometer.toLocaleString()} ${profile.distanceUnit}`
                              : ui.vehicle.emptyValue}
                          </TableCell>
                          <TableCell className="text-muted-foreground italic text-sm">
                            {log.notes || ui.vehicle.emptyValue}
                          </TableCell>
                          <TableCell className="text-right font-heading pr-6 text-foreground">
                            {currencySymbol}
                            {log.cost.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-12 text-center bg-muted/30 min-h-[250px]">
                <div className="bg-main p-4 rounded-base mb-4 shadow-shadow-sm border-2 border-border text-main-foreground">
                  <Wrench className="h-8 w-8" />
                </div>
                <h3 className="text-lg font-heading tracking-tight text-foreground">
                  {ui.vehicle.serviceHistoryEmptyTitle}
                </h3>
                <p className="text-muted-foreground text-sm max-w-sm mt-1 mb-6">
                  {ui.vehicle.serviceHistoryEmptyDescription}
                </p>
                <AddMaintenanceModal vehicleId={vehicle.id} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
