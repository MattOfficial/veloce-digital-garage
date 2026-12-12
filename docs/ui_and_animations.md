# Veloce UI Design System

## Overview

Veloce Digital Garage uses a **Neobrutalism** design system inspired by [neobrutalism.dev](https://www.neobrutalism.dev/docs). It replaces glassmorphism, translucent overlays, and heavy physics/motion wrappers with crisp high-contrast surfaces, thick `2px` borders, hard offset shadows, and predictable static loading states.

The app consolidates a unified **Light** and **Dark** mode (`light` / `dark` class on `<html>`) paired with vehicle fuel-type themes driven by `data-energy-theme` (`ice`, `ev`, `petrol`, `diesel`, `hybrid`), resolved in `src/utils/energy-theme.ts` (`getEnergyTheme`) and applied by `src/components/theme-provider.tsx`.

## CSS Styling Guidelines (Tailwind CSS v4)

Do NOT hardcode `bg-white/5`, `border-white/10`, `backdrop-blur-*`, translucent `bg-black/*` panels, or mesh gradients. Always use semantic Neobrutalism CSS tokens defined in `src/app/globals.css`:

1. **Core Neobrutalism Tokens (`@theme inline`):**
   - **Surfaces & Ink:** `--background`, `--secondary-background` (elevated card/modal surfaces), `--foreground`, `--muted`, `--muted-foreground`, `--overlay`.
   - **Brand Accent:** `--main` and high-contrast `--main-foreground` (`#000000` on bright accents in both Light and Dark modes).
   - **Structure & Depth:** `--border` (`#000000`), `--ring`, `--radius-base: 5px`, `--shadow: 4px 4px 0px 0px var(--border)`, `--shadow-sm: 2px 2px 0px 0px var(--border)`.
   - **Typography:** `--font-weight-base: 500` on `body` (`font-base`) and `--font-weight-heading: 700` on headings (`font-heading`).

2. **Consolidated Light & Dark + Vehicle Fuel-Type Themes:**
   - **Color Mode (`:root` / `:root.dark`):** Managed via `.light` and `.dark` classes toggled by `useThemeStore` (`veloce-theme` in `localStorage`) and initialized pre-paint in `src/app/layout.tsx`. Dark surfaces remain elevated above `#000000` (e.g. `#272933` background / `#1e2028` card) so `#000000` `2px` borders and hard shadows retain clear definition.
   - **Fuel / Powertrain Palette (`[data-energy-theme]`):** Automatically switches `--background`, `--secondary-background`, `--muted`, `--main`, and `--chart-1..5` based on the active vehicle:
     - `ice` (Default / Neutral Cobalt `#5294ff`)
     - `ev` (Electric Mint `#34d399`)
     - `petrol` (Redline Coral `#ff6b6b`)
     - `diesel` (Torque Amber `#facc15`)
     - `hybrid` (Synergy Cyan `#22d3ee`)

3. **Borders, Shadows, and Tactile Interaction:**
   - Cards, dialogs, popovers, and inputs use `rounded-base` (`5px`) and `border-2 border-border`.
   - Interactive controls (buttons, navigation pills, cards) pair `shadow-shadow` or `shadow-shadow-sm` with crisp tactile press motion (`hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none`) rather than scale bounces or glow blurs.
   - Colored badges and status pills use `Pill` (`src/components/ui/pill.tsx`) with opaque high-contrast pastel/deep tones plus `border-2 border-border`.

## Loading & Transitions

Heavy runtime animation libraries (`framer-motion`, canvas particle/nature engines, and `tw-animate-css`) have been stripped out.

- **Next.js Route Transitions:** `NextTopLoader` (`nextjs-toploader`) is configured in `src/app/layout.tsx` with `color="var(--main)"`, `easing="linear"`, and `shadow="none"`.
- **Suspense Fallbacks:** Route Suspense boundaries render the static `<SpeedometerLoading />` card (`src/components/speedometer-loading.tsx`). Do NOT introduce heavy animation wrappers or custom route-loading booleans.

## Form & UI Primitives (`@mattofficial/veloce-ui`)

Canonical primitives live in `packages/veloce-ui/src/components/` (`Button`, `Card`, `Dialog`, `Input`, `Select`, `Tabs`, `Sidebar`, `Table`, `Tooltip`, etc.). Use `noShadow` / `neutral` / `reverse` variants on `Button` where appropriate instead of overriding corner radii (`rounded-full`, `rounded-[2rem]`) on forms and dialogs.

## Dashboard Layout Patterns

- Prefer tabbed layouts when a dashboard surface separates distinct analytic modes, such as:
  - `src/app/dashboard/maintenance/maintenance-client.tsx`
  - `src/app/dashboard/insights/page.tsx`
- Style tab lists with the shared `@mattofficial/veloce-ui` `TabsList` and `TabsTrigger` (`rounded-base border-2 border-border bg-secondary-background`) rather than floating pill bars.
- Style Recharts tooltips cleanly with solid `var(--secondary-background)` backgrounds, `2px solid var(--border)` borders, `borderRadius: "5px"`, and hard offset shadows.

## AI Assistant Paradigms (`VeloceCopilot`)

- **Floating Action Button & Window:** Rendered in crisp Neobrutalism containers (`border-2 border-border`, `rounded-base`, `shadow-shadow`, no backdrop blur).
- **Rich Text Rendering:** All AI-generated output MUST render via `react-markdown` + `remark-gfm` inside `prose prose-sm dark:prose-invert`. Never render raw LLM strings directly.
- **Source-aware assistant visuals:** Assistant iconography reflects the resolved route (browser-local, local NLP, analytics, server provider, or guardrail refusal).
