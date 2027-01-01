---
name: "The Third Prescription"
description: "Clinical intelligence design system pairing crisp white and cool light-grey surfaces with deep navy typography, restrained teal accents, and accessible medication risk indicators."
---

## Overview

The Third Prescription is a clinical medication-safety intelligence platform designed for patients, caregivers, and clinicians preparing for medication reviews. Its visual language is **Corporate / Modern** with **Minimalist** restraint: high-clarity white and cool light-grey surfaces, authoritative deep navy typography, and a restrained clinical teal accent that signals active analysis without alarmism.

Every surface, type scale, and risk indicator is engineered for rapid clinical scanning and transparent uncertainty communication. The platform is strictly informational—never prescriptive—and uses calm, structured hierarchy, tabular numbers for dosages and thresholds, and unmistakable semantic risk badges paired with icons and labels.

## Colors

The palette anchors on **Deep Navy** (`#0F2342`) for primary actions and authoritative clinical typography, paired with **Clinical Teal** (`#00696D`) for active navigation, timeline highlights, and verification states. Surfaces step cleanly from pure white (`#FFFFFF`) to cool slate-tinted greys (`#F5F3F6`, `#EFEDF0`) so dense medication tables and risk timelines separate through tonal layering and subtle hairline borders rather than heavy shadows.

Semantic risk indicators are mode-agnostic and always paired with icons and text labels:
- **High / Cumulative Risk (`risk-high`):** `#BA1A1A` on `#FFEDEA` container for duplicate active ingredients or threshold exceedances.
- **Moderate / Timing Risk (`risk-moderate`):** `#9A4D00` on `#FFF3E0` container for multi-agent interactions or uncertain OCR extractions requiring verification.
- **Low / Informational (`risk-low`):** `#00696D` on `#E6F4F4` container for minor overlaps or informational notes.
- **Verified / Clear (`verified`):** `#146C2E` on `#E8F5E9` container for confirmed extractions and safe exposure windows.

```yaml
colors:
  risk-high: "#BA1A1A"
  on-risk-high: "#FFFFFF"
  risk-high-container: "#FFDAD6"
  on-risk-high-container: "#93000A"
  risk-moderate: "#9A4D00"
  on-risk-moderate: "#FFFFFF"
  risk-moderate-container: "#FFE8CC"
  on-risk-moderate-container: "#6B3400"
  risk-low: "#00696D"
  on-risk-low: "#FFFFFF"
  risk-low-container: "#E0F4F5"
  on-risk-low-container: "#004F52"
  verified: "#146C2E"
  on-verified: "#FFFFFF"
  verified-container: "#E6F4EA"
  on-verified-container: "#0D4E20"
  light:
    primary: "#0F2342"
    on-primary: "#FFFFFF"
    primary-container: "#D7E3FF"
    on-primary-container: "#061B3A"
    secondary: "#00696D"
    on-secondary: "#FFFFFF"
    secondary-container: "#E0F4F5"
    on-secondary-container: "#004F52"
    tertiary: "#4D5F81"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#ECF0FF"
    on-tertiary-container: "#1E3050"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F7F8FA"
    on-background: "#0F2342"
    surface: "#F7F8FA"
    surface-dim: "#E4E2E5"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F2F4F7"
    surface-container: "#ECEFF3"
    surface-container-high: "#E4E8EE"
    surface-container-highest: "#DCE1E8"
    on-surface: "#0F2342"
    surface-variant: "#E1E5EC"
    on-surface-variant: "#444B59"
    outline: "#747B89"
    outline-variant: "#D0D5DF"
    inverse-surface: "#1E3050"
    inverse-on-surface: "#F2F4F7"
    inverse-primary: "#B4C7EE"
  dark:
    primary: "#B4C7EE"
    on-primary: "#1E3050"
    primary-container: "#0F2342"
    on-primary-container: "#D7E3FF"
    secondary: "#81D4D8"
    on-secondary: "#003739"
    secondary-container: "#004F52"
    on-secondary-container: "#9DF0F4"
    tertiary: "#99ACD2"
    on-tertiary: "#061B3A"
    tertiary-container: "#354768"
    on-tertiary-container: "#D7E3FF"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#0D131F"
    on-background: "#E4E8EE"
    surface: "#0D131F"
    surface-dim: "#0D131F"
    surface-bright: "#263145"
    surface-container-lowest: "#090E17"
    surface-container-low: "#131B2B"
    surface-container: "#182235"
    surface-container-high: "#202C42"
    surface-container-highest: "#293750"
    on-surface: "#E4E8EE"
    surface-variant: "#333D52"
    on-surface-variant: "#C5C9D4"
    outline: "#8E95A5"
    outline-variant: "#333D52"
    inverse-surface: "#E4E8EE"
    inverse-on-surface: "#0F2342"
    inverse-primary: "#4D5F81"
```

## Typography

**Wix Madefor Display** establishes crisp geometric authority for page titles and key clinical metrics. **Instrument Sans** handles all clinical tables, evidence summaries, and navigation with high x-height legibility. **Spline Sans Mono** renders dosages, NDC/RxNorm identifiers, milligram calculations, and timestamps with strict `tabular-nums` alignment.

```yaml
typography:
  display-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The application uses a desktop-first **Fixed-Sidebar + Fluid Content Grid** shell (`max-w-[1440px]`, 240px persistent left navigation on `lg:` viewports, collapsing to a top bar + drawer on mobile/tablet). Inside `<main>`, content aligns to a 12-column grid with `24px` gutters and `32px` outer page padding on desktop (`16px` on mobile). All spacing adheres to a `4px` base unit (`8px` primary rhythm).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy relies on **tonal surface layering** and **1px hairline borders** (`outline-variant`) rather than heavy drop shadows. Primary cards sit on `surface-container-lowest` (`#FFFFFF`) over a `surface` (`#F7F8FA`) canvas with a `1px` `outline-variant` border. Modals, popovers, and the active third-prescription timeline callout use subtle, cool-navy tinted elevation (`0 4px 16px rgba(15, 35, 66, 0.06)`). Glassmorphism and backdrop blurs are omitted to preserve clinical legibility.

## Shapes

Corners are crisp and structured—rounded enough to feel modern and approachable for patients, tight enough to maintain clinical precision. Cards and panels use `12px` (`md`), interactive inputs and buttons use `8px` (`DEFAULT`), and status/risk badges use `6px` (`sm`) or `9999px` (`full`) for compact pill tags.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, deterministic, and restrained. Interactive controls respond in `120ms`, timeline state transitions (such as toggling the third prescription on/off to inspect compound risk changes) animate smoothly over `220ms`, and `prefers-reduced-motion` is respected across all views.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  timeline-transition:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Calm, transparent, evidence-grounded, and non-alarmist. Never use imperative medical commands ("Stop taking X", "Reduce dose to Y"). Always frame findings for discussion with a prescribing clinician or pharmacist ("Flagged for clinician review", "Exceeds typical daily adult threshold").
- **Capitalisation:** Sentence case for headings, buttons, table headers, and status labels. Proper clinical names and brand names follow standard capitalization.
- **Terminology:** Use *Active ingredient* (not "chemical"), *Prescription source* (for prescriber/pharmacy/OTC/leftover attribution), *Cumulative exposure* (for summed daily load), and *Extraction confidence* (for OCR/text certainty).
- **Numbers & Units:** Always use `tabular-nums` and `Spline Sans Mono` for dosages (`500 mg`), daily totals (`3,900 mg/day`), and confidence percentages (`68%`).

## Components

> **Note:** Standalone `components/*.html` sticker sheet files are not included in this repository. Use the six exported Stitch screen prototypes (`dashboard/code.html`, `prescription_intake/code.html`, `medication_stack/code.html`, `compound_risk_analysis/code.html`, `evidence_explorer/code.html`, `clinician_review_report/code.html`) as the concrete HTML visual reference for these component patterns.

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Alert** → `@components/alert.html` — `alert-info`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
