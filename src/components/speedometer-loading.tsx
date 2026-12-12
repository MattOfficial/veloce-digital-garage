"use client";

import { Gauge } from "lucide-react";
import { brand } from "@/content/en/brand";

export function SpeedometerLoading() {
  return (
    <div className="flex min-h-[50vh] w-full items-center justify-center p-6">
      <div className="rounded-base border-2 border-border bg-secondary-background p-8 text-center shadow-shadow max-w-sm w-full">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground">
          <Gauge className="h-6 w-6" />
        </div>
        <p className="text-sm font-heading uppercase tracking-wider text-foreground">
          {brand.app.fullName}
        </p>
        <p className="mt-1 text-xs font-base text-muted-foreground">
          Loading garage telemetry...
        </p>
      </div>
    </div>
  );
}
