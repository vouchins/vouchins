---
name: vouchins-ui-standards
description: Enforces Vouchins typography, font weight hierarchy, brand colors, and custom icon standards across dialogs, cards, sidebars, and forms so UI components never ship with sub-12px copy, inconsistent font-black/extrabold weights, or generic icons.
---

# Vouchins UI & Typography Standards

Follow these rules whenever building or editing any UI component, dialog, card, sidebar, or form in Vouchins.

## 1. Font Size Scale (No Sub-12px Copy)

- **Never** use arbitrary micro-sizes (`text-[7.5px]`, `text-[8px]`, `text-[9px]`, `text-[10px]`, `text-[11px]`) for readable prose, descriptions, form labels, or helper text.
- **Modal / Dialog Title (`DialogTitle`)**: `text-base font-semibold tracking-tight text-neutral-950`
- **Section / Step Headings (`h2` / `h3` inside cards & modals)**:
  - Modal step heading: `text-xl font-bold tracking-tight text-neutral-950`
  - Sidebar / card heading: `text-base font-semibold leading-snug text-neutral-950` (or `text-sm font-semibold` for compact cards)
- **Body Copy & Subtitles**: `text-sm leading-6 text-neutral-600` (14px)
- **Secondary Descriptions, Callouts & Helper Copy**: `text-xs leading-5 text-neutral-600` (12px minimum)
- **Form Labels**: `text-xs font-semibold text-neutral-700` (avoid tiny uppercase `text-[10px] text-neutral-400`)
- **Inputs**: `text-sm font-normal` (use `font-medium` only for monospace OTP / code inputs)
- **Pills / Status Badges**: `text-[11px] font-semibold` minimum (never `7.5px` or `8px`)

## 2. Font Weight Discipline

- **Avoid `font-black` (900) and `font-extrabold` (800)** on standard UI headings, option titles, buttons, and small labels.
- Use a clean 3-weight hierarchy:
  - `font-bold` (700) for primary modal/hero step headings (`h3`)
  - `font-semibold` (600) for dialog titles, card headings, option titles, form labels, badges, and buttons
  - `font-normal` (400) / `font-medium` (500) for body text and form inputs

## 3. Brand Colors & Buttons

- **Primary Brand Color**: `#0A1B5C` (buttons, primary highlights, custom icons). Never use generic `blue-600`, `green-500`, or `red-500` for primary brand actions.
- **Accent Color**: `#4FD1C5` (accents, highlights).
- **Success / Verified State**: `emerald-50` / `emerald-600`.
- **Copy Rule**: Never use `--` or em-dashes in UI copy; use a single `-` surrounded by spaces where needed.

## 4. Icons & Dialog Alignment

- Prefer custom Vouchins brand SVGs (such as `VouchinsVerificationCrest` with `#0A1B5C` fill and `#FFFFFF` inner details, with no grey/tinted square backdrop) over generic pulsing Lucide icons in verification/brand surfaces.
- On rounded dialogs (`rounded-[2rem]` / `rounded-[2.5rem]`), align `DialogContent`'s close button (`closeButtonClassName`) with the header row padding (e.g. `right-5 top-6 sm:right-6 sm:top-8`) so it never sits awkwardly in the corner radius.

## 5. Pre-Completion Check

Before finishing any UI edit, inspect the file for:
1. Any `text-[7` through `text-[11` classes on body/label/helper text.
2. Any `font-black` or `font-extrabold` classes.
3. Any generic `bg-blue-*` / `text-blue-*` where `#0A1B5C` should be used.
