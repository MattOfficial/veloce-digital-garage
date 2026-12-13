# AGENTS.md

This file provides guidance to Codex (Codex.ai/code) when working with code in this repository.

## Working Agreement

These apply to every session, without being asked.

**Commit at each milestone.** Do not accumulate a session's worth of work into one commit.
A milestone is a coherent, reviewable unit — a migration, an analytics module, a UI surface.
Branch first if on `main`.

**Tests ship with the code, not after it.** Before every commit, the code and its tests must
both be written and `bun run test` must pass. New logic in `src/utils/` needs unit tests in
`src/__tests__/utils/`; coverage threshold is 80%. A commit with failing or missing tests is
not a milestone.

**Update `CHANGELOG.md` in the same commit.** Every commit adds an entry under `## Unreleased`
describing what changed and why — not a restatement of the diff. Newest first.

**Run `bun run lint` before committing.**

## Overview

Veloce Digital Garage is a Next.js 16 vehicle ownership tracker for logging fuel, maintenance, and hybrid AI-assisted garage workflows. It uses a monorepo structure with the main app in `src/` and a shared UI component package in `packages/veloce-ui/`.

## Commands

```bash
bun run dev          # Start development server with Turbopack
bun run build        # Production build
bun run lint         # ESLint validation
bun run test         # Run tests (vitest)
bun run test:coverage # Run tests with coverage (80% threshold)
```

**UI Package** (at `packages/veloce-ui/`):
```bash
cd packages/veloce-ui && bun run build    # Build the UI package
cd packages/veloce-ui && bun run dev       # Dev mode for UI package
cd packages/veloce-ui && bun run test      # Package tests
```

**Supabase**:
```bash
bunx supabase db push   # Push migrations to local Supabase instance
```

## Architecture

### Monorepo Structure

- **`src/`** — Next.js app (App Router pages, components, stores, actions)
- **`packages/veloce-ui/`** — Shared UI component library published to npm as `@mattofficial/veloce-ui`
- **`supabase/migrations/`** — Database schema migrations

### Path Aliases

The root `tsconfig.json` defines these aliases:
- `@/*` → `./src/*`
- `@mattofficial/veloce-ui` → `./packages/veloce-ui/src/index.ts`

### UI Package

The veloce-ui package is the canonical source for all reusable components (Button, Card, Dialog, Sidebar, etc.). Edit components in `packages/veloce-ui/src/components/`. Components are client-ready via the package entry point.

Import from the package:
```tsx
import { Button, Card } from "@mattofficial/veloce-ui";
```

### Theme System (Tailwind CSS v4)

The app uses Tailwind v4 with Neobrutalism CSS variables defined in `src/app/globals.css`, consolidating two color modes with vehicle fuel-type palettes (`data-energy-theme`):

- **Color Modes (`:root` / `:root.dark`):** Light mode and elevated-slate Dark mode (preserving crisp `#000000` borders and offset hard shadows). Dark mode is toggled via `.dark` on `<html>`, initialized pre-paint in `src/app/layout.tsx` from `veloce-theme` in `localStorage`.
- **Fuel / Powertrain Themes (`[data-energy-theme]`):** Resolved from the selected vehicle via `getEnergyTheme` (`src/utils/energy-theme.ts`) and applied in `src/components/theme-provider.tsx` across `ice`, `ev`, `petrol`, `diesel`, and `hybrid`.

Core Neobrutalism tokens include: `--background`, `--secondary-background`, `--foreground`, `--main`, `--main-foreground`, `--muted`, `--muted-foreground`, `--border`, `--ring`, `--overlay`, `--destructive`, `--radius-base` (`5px`), `--shadow`, and `--shadow-sm`.

### Client State (Zustand)

- `src/store/user-store.ts` — User profile, display units, provider keys
- `src/store/vehicle-store.ts` — Vehicles and nested logs (selectedVehicleId persisted in localStorage)
- `src/store/theme-store.ts` — Theme mode state

### Server Actions

Data mutations live in `src/app/actions/`:
- `fuel.ts`, `maintenance.ts`, `vehicles.ts` — CRUD operations
- `fuel.ts` also resolves EV charge sessions — pricing, SoC-derived energy, the `charged_to_full`
  anchor — see `docs/ev-charging-redesign.md`
- `snapshots.ts` — battery/odometer check-ins for battery-health tracking
- `ocr.ts` — Gemini-based receipt parsing
- `reminders.ts`, `badges.ts`, `custom-trackers.ts` — Domain-specific actions

### Auth

Supabase Auth with SSR. Middleware at `src/utils/supabase/middleware.ts` refreshes sessions and redirects unauthenticated users. Protected routes are under `/dashboard`.

### Copilot / AI Routing

The copilot (`src/components/veloce-copilot.tsx`) decides its route via
`getCopilotClientRoute` (`src/utils/copilot-routing.ts`), in this precedence:
1. Attachments present → server (`/api/copilot`), attachment-routed
2. Cancelling or continuing an explicit draft → local NLP (`src/utils/nlp-engine.ts` via
   `copilot-draft-intent.ts`) — explicit fuel/maintenance flows
3. Intent classified out-of-scope → a guardrail refusal (no model call)
4. Intent classified as an analytics question → server analytics (`/api/copilot`)
5. Otherwise, browser-local AI (`src/utils/browser-ai.ts`, Edge/Chrome Prompt API) if available
6. Otherwise, server chat (`/api/copilot`) — Gemini, OpenAI, DeepSeek

### Route Structure

- `/` — Public landing page
- `/login` — Auth flow
- `/dashboard` — Overview with sidebar
- `/dashboard/fuel` — Fuel logging and analytics
- `/dashboard/maintenance` — Maintenance, OCR, tire tracking, custom trackers
- `/dashboard/insights` — Running costs and distance analytics (tabbed)
- `/dashboard/profile` — User profile, provider keys, badges, garage management
- `/dashboard/vehicles/[id]` — Vehicle detail editor
- `/dashboard/reports` — Downloadable PDF/Excel/CSV reports (see `docs/reports.md`)

## Design Conventions

### Neobrutalism Components & Surfaces

Follow the Neobrutalism direction across shared `@mattofficial/veloce-ui` primitives and app surfaces:
- Use `rounded-base` (`5px`), `border-2 border-border`, `bg-secondary-background` / `bg-background` / `bg-muted`, and `shadow-shadow` or `shadow-shadow-sm`.
- Use `--main` and `--main-foreground` (`bg-main text-main-foreground`) for primary actions and active highlights.
- Interactive buttons support the tactile offset press transition (`translate-x-boxShadowX` / `translate-y-boxShadowY` or `hover:translate-x-[2px]`). Avoid glassmorphic blur (`backdrop-blur-*`), translucent overlays (`bg-white/5`, `border-white/10`), mesh gradients, and oversized rounded overrides (`rounded-full`, `rounded-[2rem]`, `rounded-3xl`) on cards and form controls.

### Light & Dark Mode Consistency

Do NOT hardcode `bg-white`, `border-white/5`, `bg-black/80`, or raw hex colors where surfaces switch mode. Rely on theme variables or high-contrast opaque tone pairings across both light and dark modes (e.g., `bg-rose-300 text-black dark:bg-rose-900 dark:text-rose-100` or `PILL_TONES` in `src/components/ui/pill.tsx`).

### Route Loading & Motion

Heavy runtime animation libraries (`framer-motion`, canvas particle/nature engines, and `tw-animate-css`) have been removed. Route transitions are handled by `nextjs-toploader` and React Suspense (`<SpeedometerLoading />`) — keep interactive feedback crisp and CSS-only without adding blocking loading spinners or heavy motion wrappers.

### Markdown Rendering

All AI-generated content must be rendered via `react-markdown` + `remark-gfm` inside a `prose prose-sm dark:prose-invert` wrapper. Never render raw text from LLM responses.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
