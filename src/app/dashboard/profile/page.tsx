"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  User,
  Save,
  Car,
  Trash2,
  PlusCircle,
  Zap,
  Leaf,
  Truck,
  Lock,
  CheckCircle2,
  Flag,
  Flame,
  Droplet,
  Wrench,
  Fuel,
  Timer,
  ShieldCheck,
  Bot,
  Trophy,
  Route,
  CalendarDays,
  Gauge,
} from "lucide-react";
import { MetricCard } from "@/components/metric-card";
import { getUserBadges } from "@/app/actions/badges";
import { BADGE_REGISTRY } from "@/lib/badges";
import type { BadgeDefinition } from "@/lib/badges";
import { AvatarUpload } from "@/components/avatar-upload";
import { ActivityHeatmap } from "@/components/activity-heatmap";
import { ImageUploadOrLink } from "@/components/image-upload-or-link";
import { updateProfile, deleteLlmKey } from "./actions";
import { addVehicle, deleteVehicle } from "@/app/actions/vehicles";
import { useUserStore } from "@/store/user-store";
import { useVehicleStore } from "@/store/vehicle-store";
import { toast } from "sonner";
import { isProviderPreference, type ProviderPreference } from "@/types/ai";
import {
  createTrailingDayRange,
  createTrailingMonthRange,
  getGarageDistanceSummary,
  getGarageLifetimeDistanceSummary,
} from "@/utils/distance-analytics";
import { ui } from "@/content/en/ui";
import { cn } from "@/lib/utils";
import { FUEL_TYPES, type VehicleWithLogs } from "@/types/database";
import {
  getVehicleEnergySummary,
  type VehicleEnergyKind,
} from "@/utils/vehicle-energy";
import { formatDistance } from "@/utils/formatting";
import {
  EV_EFFICIENCY_UNITS,
  getDefaultEvEfficiencyUnit,
  isEvEfficiencyUnit,
  type EvEfficiencyUnit,
} from "@/utils/efficiency-units";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@mattofficial/veloce-ui";

type ProfileDraft = {
  displayName: string;
  currency: string;
  distanceUnit: "km" | "miles";
  evEfficiencyUnit: EvEfficiencyUnit | null;
  avatarUrl: string | null;
  preferredProvider: ProviderPreference;
  // Kept as strings so an empty field stays distinguishable from zero.
  electricityTariffPerKwh: string;
  petrolPriceReference: string;
  iceReferenceEfficiency: string;
};

function createProfileDraft(
  profile: ReturnType<typeof useUserStore.getState>["profile"],
): ProfileDraft {
  return {
    displayName: profile.displayName || "",
    currency: profile.currency || "₹",
    distanceUnit: profile.distanceUnit || "km",
    evEfficiencyUnit: profile.evEfficiencyUnit,
    avatarUrl: profile.avatarUrl || null,
    preferredProvider: profile.preferredProvider || "gemini",
    electricityTariffPerKwh: profile.electricityTariffPerKwh?.toString() ?? "",
    petrolPriceReference: profile.petrolPriceReference?.toString() ?? "",
    iceReferenceEfficiency: profile.iceReferenceEfficiency?.toString() ?? "",
  };
}

/**
 * Every vehicle now says how it is powered, not just the electric and hybrid
 * ones. A petrol car used to carry no badge at all, which read as missing data
 * next to an EV sitting beside it in the same garage.
 *
 * Each kind gets its own colour, but the badge is always labelled — colour
 * alone never has to carry the meaning.
 */
const ENERGY_BADGE_STYLES: Record<VehicleEnergyKind, string> = {
  ev: "bg-sky-300 text-black",
  hybrid: "bg-emerald-300 text-black",
  petrol: "bg-amber-300 text-black",
  diesel: "bg-orange-300 text-black",
  cng: "bg-cyan-300 text-black",
  lpg: "bg-violet-300 text-black",
  combustion: "bg-zinc-200 text-black",
};

function EnergyBadgeIcon({ kind }: { kind: VehicleEnergyKind }) {
  if (kind === "ev") return <Zap className="h-3 w-3" />;
  if (kind === "hybrid") return <Leaf className="h-3 w-3" />;
  if (kind === "cng" || kind === "lpg") return <Flame className="h-3 w-3" />;
  return <Fuel className="h-3 w-3" />;
}

function EnergyBadge({ vehicle }: { vehicle: VehicleWithLogs }) {
  const energy = getVehicleEnergySummary(vehicle);
  const packSize =
    energy.kind === "ev" && vehicle.battery_capacity_kwh
      ? ` | ${vehicle.battery_capacity_kwh}kWh`
      : "";

  return (
    <div
      className={cn(
        "rounded-base border-2 border-border px-2 py-0.5 text-xs font-heading shadow-shadow-sm flex items-center gap-1",
        ENERGY_BADGE_STYLES[energy.kind],
      )}
    >
      <EnergyBadgeIcon kind={energy.kind} />
      {energy.label}
      {packSize}
    </div>
  );
}

export default function ProfilePage() {
  const { profile, fetchProfile } = useUserStore();

  // We keep local state for formatting edits before save, initialized from the store
  const [profileDraft, setProfileDraft] = useState<ProfileDraft | null>(null);
  const [llmKey, setLlmKey] = useState<string>("");
  const [openAiKey, setOpenAiKey] = useState<string>("");
  const [deepseekKey, setDeepseekKey] = useState<string>("");

  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Vehicle state
  const {
    vehicles,
    fetchVehicles,
    isLoading: isVehiclesLoading,
  } = useVehicleStore();
  const [isAddingVehicle, setIsAddingVehicle] = useState(false);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [vehicleMessage, setVehicleMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newVehicleImageUrl, setNewVehicleImageUrl] = useState<string>("");
  const [selectedPowertrain, setSelectedPowertrain] = useState<string>("ice");
  const addFormRef = useRef<HTMLFormElement>(null);

  // Badges State
  const [earnedBadges, setEarnedBadges] = useState<
    { badge_id: string; earned_at: string }[]
  >([]);

  // Initial fetch to sync store if not already loaded, and set local state
  useEffect(() => {
    const initialize = async () => {
      await Promise.all([fetchProfile(), fetchVehicles()]);
      const badges = await getUserBadges();
      setEarnedBadges(badges);
    };
    initialize();
  }, [fetchProfile, fetchVehicles]);

  const resolvedProfile = profileDraft ?? createProfileDraft(profile);
  const garageDistanceMetrics = useMemo(
    () => ({
      last30Days: getGarageDistanceSummary(
        vehicles,
        createTrailingDayRange(30),
      ),
      last12Months: getGarageDistanceSummary(
        vehicles,
        createTrailingMonthRange(12),
      ),
      lifetime: getGarageLifetimeDistanceSummary(vehicles),
    }),
    [vehicles],
  );

  const updateProfileDraft = <K extends keyof ProfileDraft>(
    field: K,
    value: ProfileDraft[K],
  ) => {
    setProfileDraft((currentDraft) => ({
      ...(currentDraft ?? createProfileDraft(profile)),
      [field]: value,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);

    const formData = new FormData();
    formData.append("display_name", resolvedProfile.displayName);
    formData.append("currency", resolvedProfile.currency);
    formData.append("distance_unit", resolvedProfile.distanceUnit);
    if (resolvedProfile.evEfficiencyUnit) {
      formData.append("ev_efficiency_unit", resolvedProfile.evEfficiencyUnit);
    }
    if (resolvedProfile.avatarUrl) {
      formData.append("avatar_url", resolvedProfile.avatarUrl);
    }
    if (llmKey) {
      formData.append("llm_key", llmKey);
    }
    if (openAiKey) {
      formData.append("openai_key", openAiKey);
    }
    if (deepseekKey) {
      formData.append("deepseek_key", deepseekKey);
    }
    formData.append("preferred_provider", resolvedProfile.preferredProvider);
    formData.append(
      "electricity_tariff_per_kwh",
      resolvedProfile.electricityTariffPerKwh,
    );
    formData.append("petrol_price_reference", resolvedProfile.petrolPriceReference);
    formData.append(
      "ice_reference_efficiency",
      resolvedProfile.iceReferenceEfficiency,
    );

    const result = await updateProfile(formData);

    if (result?.error) {
      setMessage({ type: "error", text: result.error });
    } else {
      setMessage({ type: "success", text: ui.profile.saveSuccess });
      setProfileDraft(null);
      setLlmKey("");
      setOpenAiKey("");
      setDeepseekKey("");
      await fetchProfile();
    }
    setIsSaving(false);
  };

  const handleAvatarUpload = (url: string) => {
    updateProfileDraft("avatarUrl", url);
    // We don't auto-save here, user must click Save Profile
    setMessage({ type: "success", text: ui.profile.avatarUploaded });
  };

  const handleClearStorage = () => {
    if (!confirm(ui.profile.clearStorageConfirm)) return;
    localStorage.clear();
    sessionStorage.clear();
    toast.success(ui.profile.clearStorageSuccess);
  };

  const handleDeleteKey = async (
    provider: "gemini" | "openai" | "deepseek",
  ) => {
    const providerLabel =
      provider === "gemini"
        ? ui.profile.providerOptions.gemini
        : provider === "openai"
          ? ui.profile.providerOptions.openai
          : ui.profile.providerOptions.deepseek;
    if (!confirm(ui.profile.deleteKeyConfirm(providerLabel))) return;

    setIsSaving(true);
    const result = await deleteLlmKey(provider);
    if (result?.error) {
      setMessage({ type: "error", text: result.error });
    } else {
      setMessage({ type: "success", text: ui.profile.keyDeleteSuccess });
      if (provider === "gemini") setLlmKey("");
      if (provider === "openai") setOpenAiKey("");
      if (provider === "deepseek") setDeepseekKey("");
      await fetchProfile();
    }
    setIsSaving(false);
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addFormRef.current) return;

    setIsAddingVehicle(true);
    setVehicleMessage(null);

    const formData = new FormData(addFormRef.current);
    const result = await addVehicle(formData);

    if (result?.error) {
      setVehicleMessage({ type: "error", text: result.error });
    } else {
      setVehicleMessage({ type: "success", text: ui.profile.vehicleAdded });
      if (result.newBadges?.length) {
        result.newBadges.forEach((badge: BadgeDefinition) =>
          setTimeout(
            () =>
              toast.success(`🏆 Unlocked: ${badge.name}!`, {
                description: badge.description,
              }),
            500,
          ),
        );
      }
      setDialogOpen(false);
      setNewVehicleImageUrl(""); // Reset local image state
      setSelectedPowertrain("ice");
      fetchVehicles(); // Refresh global store
    }
    setIsAddingVehicle(false);
  };

  const handleDeleteVehicle = async (id: string) => {
    setIsDeletingId(id);
    setVehicleMessage(null);

    const result = await deleteVehicle(id);

    if (result?.error) {
      setVehicleMessage({ type: "error", text: result.error });
    } else {
      setVehicleMessage({ type: "success", text: ui.profile.vehicleDeleted });
      fetchVehicles(); // Refresh
    }
    setIsDeletingId(null);
  };

  const handlePreferredProviderChange = (value: string) => {
    if (isProviderPreference(value)) {
      updateProfileDraft("preferredProvider", value);
    }
  };

  const handleDistanceUnitChange = (value: string) => {
    if (value === "km" || value === "miles") {
      updateProfileDraft("distanceUnit", value);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-10 px-4">
      <div className="flex flex-col gap-2 rounded-base border-2 border-border bg-secondary-background p-6 sm:p-8 shadow-shadow mb-8">
        <h1 className="text-3xl sm:text-4xl font-heading tracking-tight flex items-center gap-3 text-foreground">
          <span className="flex h-12 w-12 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow-sm">
            <User className="h-6 w-6" />
          </span>
          {ui.profile.headerTitle}
        </h1>
        <p className="text-muted-foreground text-base sm:text-lg">
          {ui.profile.rewardsDescription}
        </p>
      </div>

      {/* Trophy Cabinet */}
      <Card className="mb-8">
        <CardHeader className="border-b-2 border-border pb-5">
          <CardTitle className="text-2xl flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-base border-2 border-border bg-amber-300 text-black shadow-shadow-sm">
              <Trophy className="h-5 w-5" />
            </span>
            {ui.profile.achievementsTitle}
          </CardTitle>
          <CardDescription className="text-base">
            {ui.profile.achievementsDescription}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {Object.values(BADGE_REGISTRY).map((badge) => {
              const earned = earnedBadges.find((b) => b.badge_id === badge.id);
              const isEarned = !!earned;

              // Map string icon to lucide component dynamically
              const renderIcon = () => {
                const props = { className: "h-8 w-8 mb-2" };
                switch (badge.icon) {
                  case "Flag":
                    return <Flag {...props} />;
                  case "Droplet":
                    return <Droplet {...props} />;
                  case "Wrench":
                    return <Wrench {...props} />;
                  case "Fuel":
                    return <Fuel {...props} />;
                  case "Timer":
                    return <Timer {...props} />;
                  case "ShieldCheck":
                    return <ShieldCheck {...props} />;
                  case "Car":
                    return <Car {...props} />;
                  case "Bot":
                    return <Bot {...props} />;
                  default:
                    return <Trophy {...props} />;
                }
              };

              const getTierStyles = () => {
                if (!isEarned)
                  return "opacity-50 grayscale border-border bg-muted text-muted-foreground";
                switch (badge.tier) {
                  case "bronze":
                    return "border-border bg-orange-200 text-black dark:bg-orange-900 dark:text-orange-100 shadow-shadow-sm";
                  case "silver":
                    return "border-border bg-zinc-200 text-black dark:bg-zinc-700 dark:text-zinc-100 shadow-shadow-sm";
                  case "gold":
                    return "border-border bg-amber-300 text-black dark:bg-amber-800 dark:text-amber-100 shadow-shadow-sm";
                  case "platinum":
                    return "border-border bg-cyan-300 text-black dark:bg-cyan-800 dark:text-cyan-100 shadow-shadow-sm";
                  default:
                    return "border-border bg-main text-main-foreground shadow-shadow-sm";
                }
              };

              return (
                <div
                  key={badge.id}
                  title={badge.description}
                  className={`relative flex flex-col items-center justify-center p-4 rounded-base border-2 ${getTierStyles()}`}
                >
                  {!isEarned && (
                    <div className="absolute top-2 right-2 opacity-60">
                      <Lock className="h-3 w-3" />
                    </div>
                  )}
                  {renderIcon()}
                  <span className="text-xs font-heading text-center leading-tight">
                    {badge.name}
                  </span>
                  {isEarned && earned?.earned_at && (
                    <span className="text-[10px] opacity-80 mt-1">
                      {new Date(earned.earned_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-2xl flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-base border-2 border-border bg-cyan-300 text-black shadow-shadow-sm">
              <Route className="h-5 w-5" />
            </span>
            {ui.profile.distanceAnalyticsTitle}
          </CardTitle>
          <CardDescription className="text-base">
            {ui.profile.distanceAnalyticsDescription}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            {(
              [
                {
                  key: "last30Days",
                  label: ui.profile.distanceLastThirtyDays,
                  tone: "teal",
                  icon: <CalendarDays className="h-4 w-4" />,
                },
                {
                  key: "last12Months",
                  label: ui.profile.distanceLastTwelveMonths,
                  tone: "emerald",
                  icon: <Route className="h-4 w-4" />,
                },
                {
                  key: "lifetime",
                  label: ui.profile.lifetimeDistance,
                  tone: "blue",
                  icon: <Gauge className="h-4 w-4" />,
                },
              ] as const
            ).map(({ key, label, tone, icon }) => {
              const summary = garageDistanceMetrics[key];
              const helperText = summary.hasSufficientData
                ? summary.coverage === "partial"
                  ? ui.profile.distancePartialCoverage(
                      summary.contributingVehicles,
                      summary.totalVehicles,
                    )
                  : ui.profile.distanceFullCoverageDescription
                : ui.profile.distanceUnavailableDescription;
              const isWaitingOnGarage =
                isVehiclesLoading && vehicles.length === 0;

              return (
                <MetricCard
                  key={key}
                  tone={tone}
                  icon={icon}
                  label={label}
                  value={
                    isWaitingOnGarage
                      ? ui.common.emptyValue
                      : summary.hasSufficientData && summary.value != null
                        ? formatDistance(
                            summary.value,
                            resolvedProfile.distanceUnit,
                          )
                        : ui.profile.distanceUnavailable
                  }
                  hint={isWaitingOnGarage ? ui.dashboard.loading : helperText}
                />
              );
            })}
          </div>
        </CardContent>
      </Card>

      <ActivityHeatmap
        vehicles={vehicles}
        title={ui.profile.activityTitle}
        description={ui.profile.activityDescription}
        isLoading={isVehiclesLoading}
      />

      <Card>
        <CardHeader className="border-b-2 border-border pb-5">
          <CardTitle className="text-xl">{ui.profile.detailsTitle}</CardTitle>
          <CardDescription className="text-base">
            {ui.profile.detailsDescription}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-8">
            <div className="flex flex-col sm:flex-row gap-8 items-start">
              {/* Avatar Section */}
              <div className="shrink-0 flex flex-col gap-2 items-center">
                <Label className="text-muted-foreground uppercase text-xs tracking-wider font-semibold">
                  {ui.profile.avatarLabel}
                </Label>
                <AvatarUpload
                  currentUrl={resolvedProfile.avatarUrl}
                  onUploadSuccess={handleAvatarUpload}
                  fallbackText={
                    resolvedProfile.displayName
                      ? resolvedProfile.displayName.charAt(0).toUpperCase()
                      : "U"
                  }
                />
              </div>

              {/* Info Section */}
              <div className="flex-1 space-y-4 w-full">
                <div className="space-y-2">
                  <Label
                    htmlFor="display_name"
                    className="text-muted-foreground uppercase text-xs tracking-wider font-semibold"
                  >
                    {ui.profile.displayName}
                  </Label>
                  <Input
                    id="display_name"
                    placeholder={ui.profile.displayNamePlaceholder}
                    value={resolvedProfile.displayName}
                    onChange={(e) =>
                      updateProfileDraft("displayName", e.target.value)
                    }
                    className="max-w-md h-12"
                  />
                  <p className="text-sm text-muted-foreground">
                    {ui.profile.displayNameDescription}
                  </p>
                </div>
                <div className="space-y-2 pt-4">
                  <Label
                    htmlFor="currency"
                    className="text-muted-foreground uppercase text-xs tracking-wider font-semibold"
                  >
                    {ui.profile.preferredCurrency}
                  </Label>
                  <Select
                    value={resolvedProfile.currency}
                    onValueChange={(value: string) =>
                      updateProfileDraft("currency", value)
                    }
                  >
                    <SelectTrigger
                      id="currency"
                      className="max-w-md h-12"
                    >
                      <SelectValue
                        placeholder={ui.profile.currencyPlaceholder}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {ui.profile.currencies.map((curr) => (
                        <SelectItem
                          key={curr.value}
                          value={curr.value}
                          className="cursor-pointer"
                        >
                          {curr.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">
                    {ui.profile.currencyDescription}
                  </p>
                </div>
                <div className="space-y-2 pt-4">
                  <Label
                    htmlFor="distance_unit"
                    className="text-muted-foreground uppercase text-xs tracking-wider font-semibold"
                  >
                    {ui.profile.distanceUnit}
                  </Label>
                  <Select
                    value={resolvedProfile.distanceUnit}
                    onValueChange={handleDistanceUnitChange}
                  >
                    <SelectTrigger
                      id="distance_unit"
                      className="max-w-md h-12"
                    >
                      <SelectValue
                        placeholder={ui.profile.distanceUnitPlaceholder}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="km" className="cursor-pointer">
                        {ui.profile.distanceOptions.kilometers}
                      </SelectItem>
                      <SelectItem value="miles" className="cursor-pointer">
                        {ui.profile.distanceOptions.miles}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">
                    {ui.profile.distanceUnitDescription}
                  </p>
                </div>

                <div className="space-y-2 pt-4">
                  <Label
                    htmlFor="ev_efficiency_unit"
                    className="text-muted-foreground uppercase text-xs tracking-wider font-semibold"
                  >
                    {ui.profile.evEfficiencyUnit}
                  </Label>
                  <Select
                    value={
                      resolvedProfile.evEfficiencyUnit ||
                      getDefaultEvEfficiencyUnit(resolvedProfile.distanceUnit)
                    }
                    onValueChange={(value: string) => {
                      if (isEvEfficiencyUnit(value)) {
                        updateProfileDraft("evEfficiencyUnit", value);
                      }
                    }}
                  >
                    <SelectTrigger
                      id="ev_efficiency_unit"
                      className="max-w-md h-12"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EV_EFFICIENCY_UNITS.map((unit) => (
                        <SelectItem
                          key={unit}
                          value={unit}
                          className="cursor-pointer"
                        >
                          {unit}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">
                    {ui.profile.evEfficiencyUnitDescription}
                  </p>
                </div>

                {/* The tariff prefills the charge form and stands in for periods
                    with nothing logged; the petrol pair drives the savings
                    comparison. */}
                <div className="space-y-2 pt-4">
                  <Label
                    htmlFor="electricity_tariff_per_kwh"
                    className="text-muted-foreground uppercase text-xs tracking-wider font-semibold"
                  >
                    {ui.profile.electricityTariff(resolvedProfile.currency)}
                  </Label>
                  <Input
                    id="electricity_tariff_per_kwh"
                    type="number"
                    step="0.01"
                    min="0"
                    className="max-w-md h-12"
                    placeholder={ui.profile.electricityTariffPlaceholder}
                    value={resolvedProfile.electricityTariffPerKwh}
                    onChange={(event) =>
                      updateProfileDraft(
                        "electricityTariffPerKwh",
                        event.target.value,
                      )
                    }
                  />
                  <p className="text-sm text-muted-foreground">
                    {ui.profile.electricityTariffDescription}
                  </p>
                </div>

                <div className="space-y-2 pt-4">
                  <Label
                    htmlFor="petrol_price_reference"
                    className="text-muted-foreground uppercase text-xs tracking-wider font-semibold"
                  >
                    {ui.profile.petrolPriceReference(resolvedProfile.currency)}
                  </Label>
                  <Input
                    id="petrol_price_reference"
                    type="number"
                    step="0.01"
                    min="0"
                    className="max-w-md h-12"
                    placeholder={ui.profile.petrolPriceReferencePlaceholder}
                    value={resolvedProfile.petrolPriceReference}
                    onChange={(event) =>
                      updateProfileDraft(
                        "petrolPriceReference",
                        event.target.value,
                      )
                    }
                  />
                  <p className="text-sm text-muted-foreground">
                    {ui.profile.petrolPriceReferenceDescription}
                  </p>
                </div>

                <div className="space-y-2 pt-4">
                  <Label
                    htmlFor="ice_reference_efficiency"
                    className="text-muted-foreground uppercase text-xs tracking-wider font-semibold"
                  >
                    {ui.profile.iceReferenceEfficiency(
                      resolvedProfile.distanceUnit,
                    )}
                  </Label>
                  <Input
                    id="ice_reference_efficiency"
                    type="number"
                    step="0.1"
                    min="0"
                    className="max-w-md h-12"
                    placeholder={ui.profile.iceReferenceEfficiencyPlaceholder}
                    value={resolvedProfile.iceReferenceEfficiency}
                    onChange={(event) =>
                      updateProfileDraft(
                        "iceReferenceEfficiency",
                        event.target.value,
                      )
                    }
                  />
                  <p className="text-sm text-muted-foreground">
                    {ui.profile.iceReferenceEfficiencyDescription}
                  </p>
                </div>
              </div>
            </div>

            {message && (
              <div
                className={`p-4 rounded-base border-2 border-border text-sm font-heading shadow-shadow-sm ${
                  message.type === "success"
                    ? "bg-emerald-300 text-black dark:bg-emerald-900 dark:text-emerald-100"
                    : "bg-rose-300 text-black dark:bg-rose-900 dark:text-rose-100"
                }`}
              >
                {message.text}
              </div>
            )}

            <div className="pt-6 mt-6 border-t-2 border-border">
              <h3 className="text-lg font-heading flex items-center gap-2 mb-4">
                <Lock className="h-5 w-5 text-primary" />
                {ui.profile.copilotSettings}
              </h3>
              <div className="space-y-4 max-w-md">
                <div className="space-y-2">
                  <Label
                    htmlFor="preferred_provider"
                    className="text-muted-foreground uppercase text-xs tracking-wider font-semibold"
                  >
                    {ui.profile.preferredProvider}
                  </Label>
                  <Select
                    value={resolvedProfile.preferredProvider}
                    onValueChange={handlePreferredProviderChange}
                  >
                    <SelectTrigger
                      id="preferred_provider"
                      className="h-12"
                    >
                      <SelectValue
                        placeholder={ui.profile.providerPlaceholder}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gemini">
                        {ui.profile.providerOptions.gemini}
                      </SelectItem>
                      <SelectItem value="openai">
                        {ui.profile.providerOptions.openai}
                      </SelectItem>
                      <SelectItem value="deepseek">
                        {ui.profile.providerOptions.deepseek}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Gemini Key */}
                {resolvedProfile.preferredProvider === "gemini" && (
                <div className="space-y-2">
                  <Label
                    htmlFor="llm_key"
                    className="text-muted-foreground uppercase text-xs tracking-wider font-semibold"
                  >
                    {ui.profile.geminiKey}
                  </Label>
                  <div className="relative">
                    <Input
                      id="llm_key"
                      type="password"
                      placeholder={
                        profile.hasLlmKey
                          ? ui.profile.maskedKey
                          : ui.profile.geminiKeyPlaceholder
                      }
                      value={llmKey}
                      onChange={(e) => setLlmKey(e.target.value)}
                      className="h-12 pr-10"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                      {profile.hasLlmKey && !llmKey && (
                        <>
                          <div
                            className="text-emerald-500"
                            title={ui.profile.secureKeyStored}
                          >
                            <CheckCircle2 className="h-5 w-5" />
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-muted-foreground hover:text-destructive transition-colors shrink-0"
                            onClick={() => handleDeleteKey("gemini")}
                            title={ui.profile.deleteKey}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                )}

                {/* OpenAI Key */}
                {resolvedProfile.preferredProvider === "openai" && (
                <div className="space-y-2">
                  <Label
                    htmlFor="openai_key"
                    className="text-muted-foreground uppercase text-xs tracking-wider font-semibold"
                  >
                    {ui.profile.openaiKey}
                  </Label>
                  <div className="relative">
                    <Input
                      id="openai_key"
                      type="password"
                      placeholder={
                        profile.hasOpenAiKey
                          ? ui.profile.maskedKey
                          : ui.profile.openaiLikeKeyPlaceholder
                      }
                      value={openAiKey}
                      onChange={(e) => setOpenAiKey(e.target.value)}
                      className="h-12 pr-10"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                      {profile.hasOpenAiKey && !openAiKey && (
                        <>
                          <div
                            className="text-emerald-500"
                            title={ui.profile.secureKeyStored}
                          >
                            <CheckCircle2 className="h-5 w-5" />
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-muted-foreground hover:text-destructive transition-colors shrink-0"
                            onClick={() => handleDeleteKey("openai")}
                            title={ui.profile.deleteKey}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                )}

                {/* Deepseek Key */}
                {resolvedProfile.preferredProvider === "deepseek" && (
                <div className="space-y-2">
                  <Label
                    htmlFor="deepseek_key"
                    className="text-muted-foreground uppercase text-xs tracking-wider font-semibold"
                  >
                    {ui.profile.deepseekKey}
                  </Label>
                  <div className="relative">
                    <Input
                      id="deepseek_key"
                      type="password"
                      placeholder={
                        profile.hasDeepseekKey
                          ? ui.profile.maskedKey
                          : ui.profile.openaiLikeKeyPlaceholder
                      }
                      value={deepseekKey}
                      onChange={(e) => setDeepseekKey(e.target.value)}
                      className="h-12 pr-10"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                      {profile.hasDeepseekKey && !deepseekKey && (
                        <>
                          <div
                            className="text-emerald-500"
                            title={ui.profile.secureKeyStored}
                          >
                            <CheckCircle2 className="h-5 w-5" />
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-muted-foreground hover:text-destructive transition-colors shrink-0"
                            onClick={() => handleDeleteKey("deepseek")}
                            title={ui.profile.deleteKey}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                )}

                <p className="text-sm text-muted-foreground pt-2">
                  {ui.profile.bringYourOwnKeys}{" "}
                  {ui.profile.copilotProviderDescription}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t-2 border-border flex flex-wrap gap-4">
              <Button
                type="submit"
                disabled={isSaving}
                size="lg"
                className="w-full sm:w-auto mt-2 gap-2"
              >
                <Save className="h-4 w-4" />
                {isSaving ? ui.common.actions.saving : ui.profile.saveProfile}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full sm:w-auto mt-2 gap-2 text-destructive hover:bg-destructive hover:text-white"
                onClick={handleClearStorage}
              >
                <Trash2 className="h-4 w-4" />
                {ui.profile.clearBrowserStorage}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Garage Card */}
      <Card className="mt-8">
        <CardHeader className="border-b-2 border-border pb-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl font-heading">
                {ui.profile.garageTitle}
              </CardTitle>
              <CardDescription className="text-base">
                {ui.profile.garageDescription}
              </CardDescription>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-2">
                  <PlusCircle className="h-4 w-4" />
                  {ui.profile.addVehicle}
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                  <DialogTitle>{ui.profile.addVehicleTitle}</DialogTitle>
                  <DialogDescription>
                    {ui.profile.addVehicleDescription}
                  </DialogDescription>
                </DialogHeader>
                <form
                  ref={addFormRef}
                  onSubmit={handleAddVehicle}
                  className="space-y-4 pt-4"
                >
                  <input
                    type="hidden"
                    name="image_url"
                    value={newVehicleImageUrl}
                  />

                  <div className="space-y-2">
                    <Label>{ui.profile.vehicleImage}</Label>
                    <ImageUploadOrLink
                      onImageSelected={setNewVehicleImageUrl}
                      currentUrl={newVehicleImageUrl}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="make">{ui.profile.make}</Label>
                    <Input
                      id="make"
                      name="make"
                      placeholder={ui.profile.makePlaceholder}
                      required
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="model">{ui.profile.model}</Label>
                    <Input
                      id="model"
                      name="model"
                      placeholder={ui.profile.modelPlaceholder}
                      required
                      className="h-11"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="vehicle_type">
                        {ui.profile.vehicleType}
                      </Label>
                      <Select name="vehicle_type" defaultValue="car">
                        <SelectTrigger className="h-11 w-full">
                          <SelectValue
                            placeholder={ui.profile.vehicleTypePlaceholder}
                          />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="car">
                            {ui.profile.vehicleTypeOptions.car}
                          </SelectItem>
                          <SelectItem value="motorcycle">
                            {ui.profile.vehicleTypeOptions.motorcycle}
                          </SelectItem>
                          <SelectItem value="truck">
                            {ui.profile.vehicleTypeOptions.truck}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="powertrain">
                        {ui.profile.powertrain}
                      </Label>
                      <Select
                        name="powertrain"
                        value={selectedPowertrain}
                        onValueChange={setSelectedPowertrain}
                      >
                        <SelectTrigger className="h-11 w-full">
                          <SelectValue
                            placeholder={ui.profile.powertrainPlaceholder}
                          />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ice">
                            {ui.profile.powertrainOptions.ice}
                          </SelectItem>
                          <SelectItem value="ev">
                            {ui.profile.powertrainOptions.ev}
                          </SelectItem>
                          <SelectItem value="phev">
                            {ui.profile.powertrainOptions.phev}
                          </SelectItem>
                          <SelectItem value="hev">
                            {ui.profile.powertrainOptions.hev}
                          </SelectItem>
                          <SelectItem value="rex">
                            {ui.profile.powertrainOptions.rex}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {/* An electric vehicle burns nothing, so it is never asked. */}
                  {selectedPowertrain !== "ev" && (
                    <div className="space-y-2">
                      <Label htmlFor="fuel_type">{ui.profile.fuelType}</Label>
                      <Select name="fuel_type" defaultValue="petrol">
                        <SelectTrigger className="h-11 w-full">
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
                      <p className="text-xs text-muted-foreground">
                        {ui.profile.fuelTypeDescription}
                      </p>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="year">{ui.profile.year}</Label>
                      <Input
                        id="year"
                        name="year"
                        type="number"
                        min="1900"
                        max={new Date().getFullYear() + 1}
                        placeholder="2020"
                        required
                        className="h-11 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="baseline_odometer">
                        {ui.profile.baselineDistance(
                          resolvedProfile.distanceUnit,
                        )}
                      </Label>
                      <Input
                        id="baseline_odometer"
                        name="baseline_odometer"
                        type="number"
                        min="0"
                        step="any"
                        placeholder="0"
                        required
                        className="h-11 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    </div>
                  </div>
                  {(selectedPowertrain === "ev" ||
                    selectedPowertrain === "phev" ||
                    selectedPowertrain === "rex") && (
                    <div className="space-y-2">
                      <Label htmlFor="battery_capacity_kwh">
                        {ui.profile.batteryCapacity}{" "}
                        <span className="text-muted-foreground text-xs font-normal">
                          {ui.profile.optional}
                        </span>
                      </Label>
                      <Input
                        id="battery_capacity_kwh"
                        name="battery_capacity_kwh"
                        type="number"
                        min="0"
                        step="any"
                        placeholder={ui.profile.batteryCapacityPlaceholder}
                        className="h-11 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    </div>
                  )}
                  <div className="pt-4 flex justify-end">
                    <Button
                      type="submit"
                      disabled={isAddingVehicle}
                      className="h-11 w-full"
                    >
                      {isAddingVehicle
                        ? ui.profile.addingVehicle
                        : ui.profile.addVehicle}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {vehicleMessage && (
            <div
              className={`p-4 mb-6 rounded-base border-2 border-border text-sm font-heading shadow-shadow-sm ${
                vehicleMessage.type === "success"
                  ? "bg-emerald-300 text-black dark:bg-emerald-900 dark:text-emerald-100"
                  : "bg-rose-300 text-black dark:bg-rose-900 dark:text-rose-100"
              }`}
            >
              {vehicleMessage.text}
            </div>
          )}

          {isVehiclesLoading ? (
            <div className="flex justify-center p-8">
              <p className="text-muted-foreground font-heading">
                {ui.profile.loadingGarage}
              </p>
            </div>
          ) : vehicles.length === 0 ? (
            <div className="text-center p-8 border-2 border-dashed border-border rounded-base bg-muted">
              <Car className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-heading">
                {ui.profile.emptyGarageTitle}
              </h3>
              <p className="text-muted-foreground mt-1">
                {ui.profile.emptyGarageDescription}
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {vehicles.map((vehicle) => (
                <Link
                  href={`/dashboard/vehicles/${vehicle.id}`}
                  key={vehicle.id}
                  className="relative flex flex-col rounded-base border-2 border-border bg-secondary-background shadow-shadow overflow-hidden transition-transform hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-shadow-sm group"
                >
                  {/* Delete Button (Absolute Top Right) */}
                  <Button
                    variant="destructive"
                    size="icon"
                    className="absolute top-3 right-3 z-10 h-8 w-8"
                    onClick={(e) => {
                      e.preventDefault(); // Prevent navigating to the vehicle link when clicking delete
                      handleDeleteVehicle(vehicle.id);
                    }}
                    disabled={isDeletingId === vehicle.id}
                  >
                    {isDeletingId === vehicle.id ? (
                      <span className="text-xs font-heading">...</span>
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                    <span className="sr-only">{ui.profile.deleteVehicle}</span>
                  </Button>

                  {/* Image Section (Top half of the card) */}
                  <div className="w-full h-48 bg-muted relative overflow-hidden border-b-2 border-border">
                    {vehicle.image_url ? (
                      <div className="w-full h-full">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={vehicle.image_url}
                          alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground">
                        {vehicle.vehicle_type === "truck" ? (
                          <Truck className="h-20 w-20" />
                        ) : (
                          <Car className="h-20 w-20" />
                        )}
                      </div>
                    )}
                    <div className="absolute bottom-3 left-3 flex flex-wrap gap-2">
                      <div className="rounded-base border-2 border-border bg-main text-main-foreground text-xs font-heading px-2 py-0.5 shadow-shadow-sm">
                        {vehicle.year}
                      </div>
                      <EnergyBadge vehicle={vehicle} />
                    </div>
                  </div>

                  {/* Details Section (Bottom half of the card) */}
                  <div className="p-5 flex flex-col gap-1 bg-secondary-background">
                    <h4 className="font-heading text-xl leading-tight text-foreground truncate">
                      {vehicle.make} {vehicle.model}
                    </h4>
                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1 font-medium">
                      <div className="w-2.5 h-2.5 rounded-base border border-border bg-emerald-400" />
                      {ui.profile.active}
                      <span className="mx-1 opacity-50">•</span>
                      {vehicle.baseline_odometer.toLocaleString()}{" "}
                      {resolvedProfile.distanceUnit}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
