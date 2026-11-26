# DESIGN DIRECTION - KINETIC SUBTITLE STUDIO

## Design Read
Reading this as: real-time livestream kinetic subtitle controller and broadcast overlay studio for OBS, Streamlabs, and TikTok LIVE Studio creators, in a dark-room studio hardware-console style, dial ENERGY 2 / RHYTHM 2 / MOTION 2.

## Three Dials
- **ENERGY: 2 (Balanced)**: Focused studio console with a single bright ember-orange accent for primary live triggers (`START/STOP MIC`, active alignment, `TikTok Hijau`).
- **RHYTHM: 2 (Balanced)**: Two-row modular workstation layout: wide live alpha-grid preview paired with mic controls on top, three balanced control modules below.
- **MOTION: 2 (Balanced)**: Smooth real-time kinetic word animations inside the subtitle preview and overlay canvas, keeping surrounding studio controls calm and steady.

## Palette System (WCAG AA Verified)
- **Studio Base**: `#111216` (deep neutral dark studio backdrop)
- **Card Surface**: `#17181D` (main module panels)
- **Inset Control Surface**: `#21232B` (dropdowns, inputs, nested control wells)
- **Borders**: `#2D303B` (subtle crisp 1px separators, >= 3:1 with active states)
- **Primary Text**: `#F4F4F5` (ratio 16.13:1 on `#17181D`)
- **Secondary Text**: `#A1A1AA` (ratio 6.92:1 on `#17181D`, 6.11:1 on `#21232B`)
- **Primary Accent (Buttons with White Text)**: `#C94309` to `#D94E07` (white `#FFFFFF` on `#C94309` = 4.89:1 AA PASS)
- **Primary Accent (Text/Highlights on Dark)**: `#FB923C` (ratio 7.83:1 on `#17181D`, 6.92:1 on `#21232B`)
- **Semantic Status**:
  - Emerald `#34D399` (9.22:1 on `#17181D`) for `Owner Admin`, `Anti-Sleep`, `Streamlabs`
  - Rose/Red `#FCA5A5` / `#EF4444` (9.34:1 on `#17181D`) for `REC`, `On-Air`, language badge
- **Subtitle Canvas Preview Presets**: User-selectable output themes (`Cyber Lime` `#A3E635` with `#09090B` text = 13.19:1, etc.)

## Typography
- **Studio UI Font**: `Plus Jakarta Sans`, `Inter`, system sans-serif for crisp control legibility at compact density.
- **Subtitle Canvas Fonts (12 Built-in + Local System Fonts)**: `Rubik`, `Montserrat`, `Anton`, `Bangers`, `Bebas Neue`, `Poppins`, `Fredoka`, `Oswald`, `Space Grotesk`, `Plus Jakarta Sans`, `Inter`, `JetBrains Mono`.

## R-31 Design Decision Reasons
- **Color**: Dark studio charcoal minimizes screen glare during live streams and matches the alpha transparency preview checkerboard.
- **Layout**: 2-row studio grid (8+4 top row for Preview + Mic Engine; 4+4+4 bottom row for Style/Animation, Typography, Color/Output) fits all live controls on one screen without scrolling.
- **Typography**: Clean geometric sans UI paired with 12 expressive display fonts lets streamers match viral short-form aesthetics while keeping controls readable.
- **Spacing**: Compact 14px-16px card padding groups related controls tightly without visual clutter, collapsing cleanly to 2-col tablet and 1-col mobile breakpoints.
- **Motion**: Kinetic word springs are isolated inside the subtitle preview and overlay route so controls remain rock-solid during live operation.
