"use client";

import { useState, useTransition } from "react";
import {
  Plus,
  Droplets,
  Wrench,
  Sparkles,
  Receipt,
  Map,
  Zap,
  Battery,
  Car,
  PaintBucket,
  Umbrella,
} from "lucide-react";
import { createTrackerCategory } from "@/app/actions/custom-trackers";
import { useVehicleStore } from "@/store/vehicle-store";
import { useRouter } from "next/navigation";
import { ui } from "@/content/en/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  Button,
  Input,
  Label,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@mattofficial/veloce-ui";

const ICONS = [
  { name: "Sparkles", label: ui.trackers.iconLabels.Sparkles, icon: Sparkles },
  { name: "Droplets", label: ui.trackers.iconLabels.Droplets, icon: Droplets },
  {
    name: "PaintBucket",
    label: ui.trackers.iconLabels.PaintBucket,
    icon: PaintBucket,
  },
  { name: "Receipt", label: ui.trackers.iconLabels.Receipt, icon: Receipt },
  { name: "Wrench", label: ui.trackers.iconLabels.Wrench, icon: Wrench },
  { name: "Map", label: ui.trackers.iconLabels.Map, icon: Map },
  { name: "Zap", label: ui.trackers.iconLabels.Zap, icon: Zap },
  { name: "Battery", label: ui.trackers.iconLabels.Battery, icon: Battery },
  { name: "Car", label: ui.trackers.iconLabels.Car, icon: Car },
  { name: "Umbrella", label: ui.trackers.iconLabels.Umbrella, icon: Umbrella },
];

const COLORS = [
  { name: ui.trackers.colorLabels.blue, value: "blue" },
  { name: ui.trackers.colorLabels.emerald, value: "emerald" },
  { name: ui.trackers.colorLabels.violet, value: "violet" },
  { name: ui.trackers.colorLabels.rose, value: "rose" },
  { name: ui.trackers.colorLabels.amber, value: "amber" },
  { name: ui.trackers.colorLabels.slate, value: "slate" },
];

export function AddTrackerModal({
  onTrackerAdded,
}: {
  onTrackerAdded?: () => void;
}) {
  const { fetchVehicles, selectedVehicleId } = useVehicleStore();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [selectedIcon, setSelectedIcon] = useState(ICONS[0].name);
  const [selectedColor, setSelectedColor] = useState(COLORS[0].value);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);

    const formData = new FormData(e.currentTarget);
    formData.append("icon", selectedIcon);
    formData.append("color_theme", selectedColor);

    startTransition(async () => {
      const result = await createTrackerCategory(formData);

      if (result.error) {
        setMessage({ type: "error", text: result.error });
      } else {
        setOpen(false);
        setMessage(null);
        fetchVehicles();
        router.refresh();
        if (onTrackerAdded) onTrackerAdded();
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen: boolean) => {
        if (!newOpen) setMessage(null);
        setOpen(newOpen);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="border-dashed border-2 border-border bg-muted hover:bg-secondary-background h-full min-h-35 flex flex-col items-center justify-center gap-3 text-foreground w-full group"
        >
          <div className="bg-main text-main-foreground rounded-base border-2 border-border p-3 shadow-shadow-sm">
            <Plus className="h-6 w-6" />
          </div>
          <span className="font-heading tracking-tight">
            {ui.trackers.createTrackerTrigger}
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-106.25">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {ui.trackers.createTrackerTitle}
          </DialogTitle>
          <DialogDescription>
            {ui.trackers.createTrackerDescription}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-6 pt-4">
          <input
            type="hidden"
            name="vehicle_id"
            value={selectedVehicleId || ""}
          />
          <div className="space-y-2">
            <Label htmlFor="name">{ui.trackers.trackerName}</Label>
            <Input
              id="name"
              name="name"
              placeholder={ui.trackers.trackerNamePlaceholder}
              required
            />
          </div>

          <div className="space-y-3">
            <Label>{ui.trackers.selectIcon}</Label>
            <TooltipProvider>
              <div className="flex flex-wrap gap-2">
                {ICONS.map((ico) => {
                  const IconComponent = ico.icon;
                  const isSelected = selectedIcon === ico.name;
                  return (
                    <Tooltip key={ico.name}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => setSelectedIcon(ico.name)}
                          className={`p-3 rounded-base border-2 border-border transition-colors ${
                            isSelected
                              ? "bg-main text-main-foreground shadow-shadow-sm"
                              : "bg-muted hover:bg-secondary-background text-foreground"
                          }`}
                        >
                          <IconComponent className="h-5 w-5" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="bottom"
                        className="px-3 py-1.5 text-xs font-heading"
                      >
                        {ico.label}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </TooltipProvider>
          </div>

          <div className="space-y-3">
            <Label>{ui.trackers.colorTheme}</Label>
            <div className="flex flex-wrap gap-3">
              {COLORS.map((c) => {
                const isSelected = selectedColor === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setSelectedColor(c.value)}
                    className={`w-10 h-10 rounded-base cursor-pointer border-2 border-border flex items-center justify-center ${
                      isSelected
                        ? "shadow-shadow ring-2 ring-main ring-offset-2 ring-offset-background"
                        : "shadow-shadow-sm"
                    }`}
                    style={{
                      backgroundColor: `var(--${c.value}-500, ${getColorHex(c.value)})`,
                    }}
                    title={c.name}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between p-4 bg-muted rounded-base border-2 border-border">
            <div className="space-y-0.5">
              <Label htmlFor="track_cost" className="text-base">
                {ui.trackers.trackCost}
              </Label>
              <p className="text-sm text-muted-foreground">
                {ui.trackers.trackCostDescription}
              </p>
            </div>
            <Switch
              id="track_cost"
              name="track_cost"
              value="true"
              defaultChecked
            />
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

          <Button
            type="submit"
            disabled={isPending}
            className="w-full h-11 text-base"
          >
            {isPending ? ui.trackers.creatingTracker : ui.trackers.buildTracker}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function getColorHex(color: string) {
  const map: Record<string, string> = {
    blue: "#3b82f6",
    emerald: "#10b981",
    violet: "#8b5cf6",
    rose: "#f43f5e",
    amber: "#f59e0b",
    slate: "#64748b",
  };
  return map[color] || "#64748b";
}
