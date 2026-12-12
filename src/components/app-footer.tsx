"use client";

import { Car } from "lucide-react";
import { brand } from "@/content/en/brand";

export function AppFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="shrink-0 border-t-2 border-border bg-secondary-background">
      <div className="flex h-12 items-center justify-center gap-2 px-4 text-sm md:px-6">
        <Car className="h-4 w-4 text-foreground" />
        <span className="font-heading">{brand.app.compactName}</span>
        <span>•</span>
        <span className="font-base">&copy; {currentYear}</span>
      </div>
    </footer>
  );
}
