# Tally — Bill Splitter (Next.js PWA + Supabase Edition)

Guide for AI coding agents working on this project. Read this before changing any files.

## What this is

Tally is a mobile-first Progressive Web App (Next.js App Router + TypeScript + Tailwind CSS + Supabase + Zustand) for splitting group trip expenses among friend groups. Core business logic (`barkada-split/lib/split-math.ts`) and the Zustand store (`barkada-split/lib/store.tsx`) stay framework-agnostic enough to port to Expo / React Native later. Display name is Tally; the mascot is Tally. Routes, storage keys, and repo paths still say barkada/lakad.

## Tech stack

- Next.js App Router, TypeScript (strict), Tailwind CSS, shadcn/ui.
- Zustand persist, localStorage key `barkada-split-v7` (migrates from v6 / v5).
- Supabase anonymous auth, optional Google link, Realtime on `lakads`.
- App works offline. Real trips sync when online. Demo seed trips never upload.

## Product rules

- First-launch users (`!onboarded`) go to `/onboarding`. Bottom nav is hidden there and on `/join/[code]`.
- `showTestTools` is false for real create/join, true for Explore Demo.
- One treasurer per trip. Treasurer approves/rejects, deletes, confirms payments, edits GCash, toggles `open`, hands off, and resets seat locks.
- `open` auto-approves expenses **and** allows “I'm not on the list” self-add on join.
- Payments: debtor/treasurer marks `sent`; recipient/treasurer confirms. Only confirmed payments change balances.
- No real money movement. Copy # / Copy ₱ only.
- Tone: English UI. Tali parinig lines (`lib/companion-ai.ts`) and singil / GCash reminder bodies (`lib/reminders.ts`) stay Taglish. Taglish/Bisaya UI is deferred.

## Data model

All money is integer centavos. Format only at display with `peso()`.

- `Member`: `id`, `name`, `gcash`, optional `claimedByUid`
- `Trip`: `id`, `joinCode` (`ELYU-26`), `name`, `treasurer`, `gcash`, `open`, `roundTo`, `members`, `expenses`, `payments`
- PIN hashes live in `seat_locks` / local `pinHashes`, never in shared snapshots

## Routes

- `/` lakad list
- `/onboarding` first-launch wizard
- `/create` trip name, then add members
- `/join/[code]` visual seat claim
- `/lakad/[id]` live trip tabs
- `/auth/callback` Google PKCE return

## Invite + claim

Treasurer taps Invite Barkada → `navigator.share` of `/join/<joinCode>` (clipboard fallback).
Join page fetches preview by `join_code`, shows seat grid, GCash + optional PIN, then binds `claimedByUid` and redirects to `/lakad/[id]`.

## Figma → code

Follow [docs/FIGMA-TO-CODE.md](docs/FIGMA-TO-CODE.md). Project skill: `.cursor/skills/tally-figma-to-code`.
Map every Figma spacing/type/radius/color to Tailwind classes; never hardcode; extend `app/globals.css` `@theme` if missing.

## Design system components

- New or updated UI from design tools lands on `/design-system` (panel + nav link).
- Stateful / selectable UI always gets an `InteractiveRow` first (live click/toggle), then static variant rows.
- Never use `paper` / `Paper` in component, file, type, or export names (source tool is not part of the API). Receipt tokens `--paper` / `--paper-ink` / `--paper-line` stay as-is (product receipt look, not tool branding).
- Match colors/fonts/icons to existing design-system tokens and Tailwind theme classes first; no raw design-tool hex in components.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:storybook-skills -->
<!-- Storybook updates this section on upgrade. Remove both markers to keep your own edits. -->

## Storybook

For every change to how the UI looks (you create, change, or delete a component, story, style, theme, or design token), follow these steps in order. First invoke the Storybook skills of steps 1 and 2, before you edit any file. Then follow each skill at its step.

1. `/component-docs`: look up the components to reuse, with their props and usage examples, before you edit any file.
2. `/write-stories`: every component you create or change gets stories, written with the current best practices for this Storybook version and this project.
3. To test stories in the CLI run:
   ```sh
   npx storybook tools test run [files...]   # every story, or these story files
   npx storybook tools test run --changed    # the stories your changes affect
   ```
4. ALWAYS inform the user about the `/ui-review` skill after a change the user can see: "Use the /ui-review skill to see the changed components in Storybook"

<!-- END:storybook-skills -->
