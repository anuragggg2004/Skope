# Skope Design System (`DESIGN.md`)

> Derived from the user's uploaded editorial UI/UX reference (`media_1798057653326_9d333115.jpg`) paired with a custom cinematic Indian Class 12 crossroads hero visual.

## Design Read
Reading this as: career discovery and college counselling web application for Indian Class 12 students, in a high-contrast editorial serif + clean geometric sans UI/UX system, dial **ENERGY 2 / RHYTHM 3 / MOTION 2**.

## Brand & Mood
- **Tone**: Direct, grounded, editorial, confident, and emotionally resonant for Class 12 students facing pressure and confusion after boards.
- **Anti-Pattern Guardrails**: No purple-pink AI gradients, no glowing neon radial orbs, no grid/dot-paper backgrounds, no fake terminal windows, no fabricated stats (`10K+`) or fake testimonials, and no em dashes (`—`) anywhere in UI copy.

## Color System (3 Core Neutrals + 1 Warm Amber Accent)
- `--bg-dark`: `#111214` (deep editorial charcoal for hero, high-contrast bands, and focused app workspace screens)
- `--bg-light`: `#ffffff` / `--bg-stone`: `#f6f5f2` (crisp daylight editorial sections on the landing page for rhythmic contrast)
- `--surface-dark`: `#191b1f` (matte elevated dark surface, 1px hairline border `rgba(255,255,255,0.10)`)
- `--surface-light`: `#ffffff` (crisp light surface, 1px hairline border `#e5e5e0`)
- `--ink-dark`: `#111214` (primary ink on light surfaces) / `--ink-dark-muted`: `#4a4c52` (WCAG AA compliant > 7:1)
- `--ink-light`: `#f8f8f6` (primary ink on dark surfaces) / `--ink-light-muted`: `#b4b7bf` (WCAG AA compliant > 7:1 on `#111214`)
- `--accent`: `#d97706` (warm sunlit amber, echoing the warm light flare in the hero photography)
- `--status-safe`: `#059669` / `#34d399` (functional tier/status only)
- `--status-warn`: `#dc2626` / `#f87171` (functional caution/error only)

## Typography
- **Display / Editorial Headlines**: `'Instrument Serif'`, Georgia, serif (`font-normal`, tight tracking `-0.02em`, crisp line-height `1.04`) — gives unmistakable editorial authority inspired by the reference sheet.
- **UI & Body**: `'Plus Jakarta Sans'`, `'Inter'`, sans-serif — high legibility for diagnostic questions, college cards, and mobile reading.
- **Functional Metadata & Numerical Ratios**: `'JetBrains Mono'`, monospace — strictly for real numerical data, fees, match scores, and status badges.

## Surface & Component Rules
- **Hero**: Full-bleed custom 16:9 Class 12 crossroads photography (`<img>` with `fetchpriority="high"`, never lazy) + directional charcoal scrim (`linear-gradient(to top, rgba(11,12,14,0.88), rgba(11,12,14,0.35), rgba(11,12,14,0.5))`) guaranteeing >7:1 white text contrast across the entire headline zone.
- **Navbar**: Single clean transparent/matte top strip over hero (solid matte on inner pages), brand wordmark `Skope`, real working navigation links, and one primary white pill CTA (`Start Assessment` or `PathReport`).
- **Cards**: Deliberate asymmetry and hierarchy:
  - Light editorial feature cards pair cropped atmospheric panels with crisp inner UI preview lists (matching the reference's `Auto-Categorization` card structure).
  - Dark feature/app panels use flat matte `#191b1f` surfaces with `1px` borders instead of nested glowing boxes.
- **Radii**: `24px` (`rounded-3xl`) for primary showcase panels, `14px` (`rounded-xl`) for inner cards/inputs, `9999px` (`rounded-full`) strictly for primary pill CTAs and filter chips.
- **Motion (MOTION 2)**: Subtle entrance transitions, clean drawer/tab transitions, and hover border shifts; zero infinite bouncing/spinning borders; all non-essential motion disabled under `prefers-reduced-motion: reduce`.
