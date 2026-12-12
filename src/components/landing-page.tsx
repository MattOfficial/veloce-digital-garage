"use client";

import Link from "next/link";
import { Button } from "@mattofficial/veloce-ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { ArrowRight, Car, Fuel, Wrench, Activity, ShieldCheck, BarChart3 } from "lucide-react";
import { brand } from "@/content/en/brand";
import { ui } from "@/content/en/ui";

const features = [
  {
    title: ui.landing.features[0].title,
    description: ui.landing.features[0].description,
    icon: Car,
  },
  {
    title: ui.landing.features[1].title,
    description: ui.landing.features[1].description,
    icon: Fuel,
  },
  {
    title: ui.landing.features[2].title,
    description: ui.landing.features[2].description,
    icon: Wrench,
  },
  {
    title: ui.landing.features[3].title,
    description: ui.landing.features[3].description,
    icon: Activity,
  },
  {
    title: ui.landing.features[4].title,
    description: ui.landing.features[4].description,
    icon: BarChart3,
  },
  {
    title: ui.landing.features[5].title,
    description: ui.landing.features[5].description,
    icon: ShieldCheck,
  },
];

export function LandingPage() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
      <header className="w-full border-b-2 border-border bg-secondary-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow-sm">
              <Car className="h-5 w-5" />
            </div>
            <span className="text-lg font-heading tracking-tight">
              {brand.app.compactName}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle variant="compact" />
            <Button asChild variant="neutral" size="sm">
              <Link href="/login">{ui.landing.secondaryCta}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-16 sm:px-6 lg:px-8">
        {/* Hero Section */}
        <div className="mx-auto mb-16 max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-base border-2 border-border bg-main px-4 py-1.5 text-sm font-heading text-main-foreground shadow-shadow-sm">
            <Car className="h-4 w-4" />
            <span>{ui.landing.eyebrow}</span>
          </div>

          <h1 className="mb-6 text-5xl font-heading tracking-tight text-foreground md:text-7xl">
            {brand.app.fullName}
          </h1>

          <p className="mb-10 text-lg font-base leading-relaxed text-muted-foreground md:text-xl">
            {ui.landing.description}
          </p>

          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button asChild size="lg" className="h-12 w-full px-8 text-base font-heading sm:w-auto">
              <Link href="/login?tab=signup">
                {ui.landing.primaryCta}
                <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="neutral"
              className="h-12 w-full px-8 text-base font-heading sm:w-auto"
            >
              <Link href="/login">{ui.landing.secondaryCta}</Link>
            </Button>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="rounded-base border-2 border-border bg-secondary-background p-6 shadow-shadow"
            >
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow-sm">
                <feature.icon className="h-6 w-6" />
              </div>
              <h2 className="mb-2 text-xl font-heading text-foreground">
                {feature.title}
              </h2>
              <p className="font-base leading-relaxed text-muted-foreground">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </main>

      <footer className="mt-auto w-full border-t-2 border-border bg-secondary-background py-6 text-center text-sm text-muted-foreground">
        <div className="mb-1 flex items-center justify-center gap-2 font-heading text-foreground">
          <Car className="h-4 w-4" />
          <span>{brand.app.compactName}</span>
        </div>
        <p>
          &copy; {new Date().getFullYear()} {ui.landing.footerTagline}
        </p>
      </footer>
    </div>
  );
}
