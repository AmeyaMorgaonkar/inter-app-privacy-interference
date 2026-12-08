# Design System Specification (`DESIGN.md`)

This document is the authoritative design reference for the **Inter-App Privacy Interference Engine** app. All UI components and screens must consume tokens from `src/theme/tokens.ts` and compose using the core components defined here.

---

## 1. Aesthetic Direction

- **Style**: Vercel/Next.js monochrome, high-contrast, Geist-typeset interface with dual-theme (Dark & Light) support and low-cost static glassmorphism.
- **Dark Theme**: Pure OLED canvas (`#000000`) layered under static ambient radial glows (`AmbientBackground`), translucent glass cards (`rgba(255, 255, 255, 0.045)`) with a diagonal sheen and lit top/left edges, and deep emerald/mint accents.
- **Light Theme**: Soft cool grey canvas (`#E9E9EB`) layered under full-bleed light radial header gradients and ambient glows (`AmbientBackground`), translucent frosted white glass cards (`rgba(255, 255, 255, 0.56)`) with white diagonal sheen and static soft shadow (`elevation: 3`), plus dark primary buttons (`#0A0A0A`) and a dark frosted pill tab bar.
- **Primary CTA Rule (Inverse Primary)**: Primary buttons ("Scan Now") use inverse high-contrast monochrome with ZERO mint:
  - Dark Theme: White background (`#FFFFFF`) with pure black text (`#000000`, `Geist_600SemiBold`, 15px).
  - Light Theme: Black background (`#0A0A0A`) with pure white text (`#FFFFFF`, `Geist_600SemiBold`, 15px).
  - Hero Mode: Always white background (`heroForeground`) with dark text (`heroBackground`).
- **Accent Budget Rule**: Mint green is strictly reserved for safe status badges, low-risk gauge stroke, and progress fills. Zero mint on CTA buttons or the bottom tab bar.

---

## 2. Cheap Glassmorphism Architecture (`Full` vs `Lite`)

### Why Cards Use Static Layers Instead of Real Blur
Blurring a backdrop only changes visual output when sharp, high-frequency content sits behind the glass. Because dashboard and screen cards sit above a smooth, low-frequency static gradient (`AmbientBackground`), a translucent card fill paired with a diagonal `LinearGradient` sheen and lit top/left borders looks perceptually identical to real blur at near-zero GPU/CPU cost.

Real blur (`expo-blur` `BlurView` + `BlurTargetView`) is reserved strictly for the **one** element where sharp scrolling content actually passes underneath: the floating bottom tab bar.

### Glass Effects Toggle (`Settings > Appearance`)
Users can switch **Glass effects** between `Full` (default) and `Lite`, persisted in SQLite (`settings_glass_effects`) and subscribed via narrow Zustand selectors in `Card`, `AmbientBackground`, and `FloatingTabBar` only:
- **Full**: Renders `AmbientBackground` glows, translucent `Card` fills with SVG diagonal sheen and lit edges, Light-mode static card shadows, and floating tab bar `BlurView` (`intensity={40}`, `blurMethod="dimezisBlurView"`).
- **Lite (Flat Fallback)**: Disables `AmbientBackground` (plain `colors.background` canvas), switches `Card` to opaque `colors.surface1` with hairline `colors.border`, disables Light-mode elevation shadows, and renders an opaque floating tab bar without `BlurView`.

### WCAG Contrast Guarantee
Captions and body text are verified against the **lightest possible card composite** (glow peak + translucent fill + top-left sheen corner) in both themes:
- **Dark Theme**: Brightest card composite ~`#26322E` (`L ≈ 0.029`). Primary body (`#FFFFFF`, `~13.3:1`) and muted (`#a1a1a1`, `~5.1:1`) exceed 4.5:1. Captions (`foregroundSubtle: #858585`) achieve `~3.6:1` (> 3:1).
- **Light Theme**: Brightest card composite ~`#FFFFFF` (`L = 1.0`). Primary body (`#0A0A0A`, `~19.8:1`) and muted (`#5A5A62`, `~6.8:1`) exceed 4.5:1. Captions (`foregroundSubtle: #7D7D87`) achieve `~4.0:1` (> 3:1).

---

## 3. Token Definitions (`src/theme/tokens.ts`)

### Color System Tokens
Both `darkColors` and `lightColors` expose identical keys:

| Token Key | Dark Value | Light Value | Semantic Description |
| :--- | :--- | :--- | :--- |
| `background` | `#000000` | `#E9E9EB` | Screen root background canvas |
| `surface1` | `#121212` | `#FFFFFF` | Flat fallback (`Lite`) card surface |
| `surface2` | `#1a1a1a` | `#EAEAEF` | Nested containers, chips, icon wells |
| `surface3` | `#242424` | `#DCDCE2` | Pressed states, inner borders & dividers |
| `surfaceHover` | `#262626` | `#EAEAEC` | Interactive hover/pressed state |
| `surfaceBackdrop` | `rgba(18, 18, 18, 0.85)` | `rgba(255, 255, 255, 0.85)` | Floating graph HUD overlay |
| `border` | `rgba(255, 255, 255, 0.08)` | `#E2E2E8` | Default hairline border & row divider |
| `borderStrong` | `rgba(255, 255, 255, 0.14)` | `rgba(0, 0, 0, 0.14)` | Highlighted / active border |
| `foreground` | `#ffffff` | `#0A0A0A` | Primary typography & high-emphasis headings |
| `foregroundMuted` | `#a1a1a1` | `#5A5A62` | Action links, secondary labels, eyebrow greetings |
| `foregroundSubtle` | `#858585` | `#6E6E78` | Captions, subtitles, timestamps (WCAG >= 3:1) |
| `accent` | `#00e599` | `#00A870` | Low-risk & safe accent highlight |
| `accentDim` | `rgba(0, 229, 153, 0.12)` | `rgba(0, 168, 112, 0.12)` | Safe badge / active chip fill |
| `accentBorder` | `rgba(0, 229, 153, 0.35)` | `rgba(0, 168, 112, 0.35)` | Safe badge border |
| `danger` / `warning` | `#ff4d4f` / `#f5a623` | `#D92D30` / `#B86E00` | High / Moderate risk indicators |
| `cardGlassFill` | `rgba(255, 255, 255, 0.045)` | `rgba(255, 255, 255, 0.56)` | Glass card base fill |
| `cardGlassBorder` | `rgba(255, 255, 255, 0.08)` | `rgba(0, 0, 0, 0.07)` | Glass card bottom/right border |
| `cardGlassBorderTop` | `rgba(255, 255, 255, 0.20)` | `rgba(255, 255, 255, 0.92)` | Lit top edge |
| `cardGlassBorderLeft` | `rgba(255, 255, 255, 0.12)` | `rgba(255, 255, 255, 0.70)` | Lit left edge |
| `glassSheenTokens` | `#ffffff` (`0.08` -> `0.01`) | `#ffffff` (`0.36` -> `0.06`) | Diagonal SVG sheen (`stopColor` + numeric `stopOpacity`) |
| `tabBarBackground` | `#121212` | `#111111` | Floating tab bar pill (`Lite` opaque fill) |
| `tabBarGlassTint` | `rgba(18, 18, 18, 0.65)` | `rgba(17, 17, 17, 0.58)` | Floating tab bar glass tint overlay |
| `tabBarFallbackBg` | `rgba(18, 18, 18, 0.88)` | `rgba(17, 17, 17, 0.92)` | Translucent fallback if blur dropped |
| `tabBarBorder` | `rgba(255, 255, 255, 0.08)` | `rgba(255, 255, 255, 0.14)` | Tab bar hairline border |
| `tabBarBorderTop` | `rgba(255, 255, 255, 0.20)` | `rgba(255, 255, 255, 0.28)` | Tab bar lit top edge |
| `tabBarActive` | `#ffffff` | `#ffffff` | Active tab icon & label |
| `tabBarInactive` | `rgba(255, 255, 255, 0.50)` | `rgba(255, 255, 255, 0.65)` | Inactive tab icon & label (>= 5.4:1 on pill) |
| `heroForeground` | `#ffffff` | `#ffffff` | Fixed light text inside hero panel |
| `heroMuted` | `rgba(255, 255, 255, 0.70)` | `rgba(255, 255, 255, 0.70)` | Fixed muted text inside hero panel |
| `heroSubtle` | `rgba(255, 255, 255, 0.45)` | `rgba(255, 255, 255, 0.45)` | Fixed subtle metadata inside hero panel |
| `heroBackground` | `#111111` | `#111111` | Dark background for light-mode hero panel |
| `primaryButton` | `#ffffff` | `#0A0A0A` | Primary CTA background |
| `primaryButtonText` | `#000000` | `#FFFFFF` | Primary CTA text |
| `overlayBackdrop` | `rgba(0, 0, 0, 0.80)` | `rgba(0, 0, 0, 0.50)` | Fullscreen modal overlay scrim |

### Ambient Background Tokens & Gradient Intensity (`ambientBackgroundTokens`, `gradientIntensityMultipliers`)
Static 4-stop eased radial glows rendered once behind screen content:
- **Primary Glow**: Emerald `rgb(16, 150, 105)` centered at `cx="85%"`, `cy="55%"`, `rx="70%"`.
- **Secondary Glow**: Cool steel `rgb(122, 147, 181)` centered at `cx="10%"`, `cy="85%"`, `rx="70%"`.
- **Gradient Intensity Presets (`Settings > Appearance` & `tokens.ts`)**: `Subtle`, `Balanced`, `Vivid` (default), and `Intense` scale header and ambient stop opacities via `gradientIntensityMultipliers` in `src/theme/tokens.ts` and persist in SQLite (`settings_gradient_intensity`).

### Layout, Spacing, Radii & Typography
- **Tab Bar Layout Tokens**: `tabBarHeight: 64`, `tabBarRadius: 32`, `tabBarMarginHorizontal: 16`, `screenHeaderTopOffset: 8`.
- **Spacing (8pt Grid)**: `xs: 4`, `sm: 8`, `md: 12`, `cardPadding: 16`, `screenHorizontal: 20`, `sectionGap: 24`.
- **Bottom Scroll Clearance**: `layout.tabBarHeight + insets.bottom + spacing.sectionGap` across all scrollable screens.
- **Radii**: `control: 8`, `avatar: 10`, `button: 14`, `iconContainer: 14`, `card: 20`, `heroPanel: 28`, `pill: 32`, `full: 9999`.
- **Typography Hierarchy**:
  - **Hero Score**: 72px `GeistMono_700Bold` (`letterSpacing: -2`) with baseline `/100` in 20px `GeistMono_500Medium`.
  - **Eyebrow Greeting Exception (Home)**: 15px `Geist_500Medium` (`foregroundMuted`), deliberately NOT a 28px page title so the hero score commands the top hierarchy.
  - **Section Titles Inside Cards**: 17px `Geist_600SemiBold` inside `CardGroup`.
  - **Standard Screen Titles (`ScreenHeader`)**: 28px `Geist_700Bold`.

---

## 4. Core Component Library APIs (`src/components/ui/`)

### 1. `AmbientBackground` (`src/components/ui/AmbientBackground.tsx`)
Memoized static SVG background layer with dual radial glows. Mounted inside `ScreenContainer` only for the currently active visible screen; returns `null` when `glassEffects === "lite"`.

### 2. `Card` (`src/components/ui/Card.tsx`)
Shared glassmorphism surface. In `Full` mode renders translucent fill, static SVG `LinearGradient` sheen overlay (`pointerEvents="none"`), 1px border with lit top/left edges, radius 20, and Light-theme static shadow (`isStatic={true}`, `elevation: 3`, `shadowOpacity: 0.08`, `shadowRadius: 12`, `shadowOffset: { width: 0, height: 4 }`). In `Lite` mode renders opaque `surface1` with hairline `border` and zero shadows.

### 3. `CardGroup` (`src/components/ui/CardGroup.tsx`)
Composes `Card` and renders children separated by hairline dividers.
```ts
interface CardGroupProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  count?: number | string;
  actionLabel?: string;
  onActionPress?: () => void;
  style?: ViewStyle;
}
```
When `title` is set, renders an integrated card header as its first child (`padding: 16`, `paddingBottom: 12`): title row with 17px `Geist_600SemiBold` title + optional mono count + right-aligned `"View all"` chevron link (`13px foregroundMuted`, vertically aligned to the title row with >=44dp hitSlop), followed by `subtitle` (`13px foregroundSubtle`) below.

### 4. `ScreenContainer` & `ScreenHeader` (`src/components/ui/ScreenContainer.tsx`, `ScreenHeader.tsx`)
`ScreenContainer` invokes `useSafeAreaInsets()` once, mounts `AmbientBackground` when active, and applies `paddingTop: insets.top + 8` (unless `noTopPadding` for Home's edge-to-edge gradient) and horizontal padding `20`. Exports `useTabBarBottomPadding()`.

### 5. `StatCard` (`src/components/ui/StatCard.tsx`)
Uses shared `Card` (`isStatic={!isInteractive}`). Content-driven height (`minHeight: 80`), `padding: 14` on all sides, 28dp circular icon container at top-right, stacked 26px `GeistMono_600SemiBold` number + 12px label at bottom-left (`maxFontSizeMultiplier={1.2}`), and UI-thread spring press scale `0.98`.

### 6. `DonutChart` (`src/components/ui/DonutChart.tsx`)
168dp ring, stroke 14, starting at 12 o'clock (`-90°`), single memoized arc computation:
- Normal slices (`sweepDeg >= roundGapDeg + 2`): `gapPx = 4`, round caps with `gapDeg = ((strokeWidth + gapPx) / radius) * (180 / Math.PI)` to prevent round caps from touching.
- Small slices (`sweepDeg < roundGapDeg + 2`): `strokeLinecap="butt"` with `gapPx = 3` so small percentages (e.g. 2%) stay cleanly separated without collapsing.

### 7. `HeaderBackground` (`src/components/ui/HeaderBackground.tsx`)
Full-bleed radial glow + 2 UI-thread animated wave layers (`Animated.timing` + `useNativeDriver: true`). Accepts `wavesHeight` bounded strictly above the first stat card and `isFocused` so waves pause when Home is blurred, backgrounded, reduced-motion, or `headerStyle === "none"`.

### 8. `SectionHeader` (`src/components/ui/SectionHeader.tsx`)
Retained for grouped settings sections (`SettingsScreen`) and `ComponentGallery`. Dashboard sections place their headers directly inside `CardGroup`.

---

## 5. Floating Pill Bottom Tab Bar (`App.tsx`)

- **Geometry**: Floating pill (`bottom: insets.bottom`, `left/right: 16`, `height: 64`, `borderRadius: 32`, `borderWidth: 1` with lit top edge).
- **Icons & Labels**: All 5 tabs display an `Ionicons` icon (outline inactive, filled active) plus an `11px` label (`Geist_600SemiBold` active, `Geist_500Medium` inactive) inside equal fixed-width slots (`flex: 1`):
  1. `Home`: `home-outline` / `home`
  2. `Graph`: `git-network-outline` / `git-network`
  3. `Search`: `search-outline` / `search`
  4. `Insights`: `bar-chart-outline` / `bar-chart`
  5. `Settings`: `settings-outline` / `settings`
- **Colors**: Active `#FFFFFF` (`tabBarActive`), inactive `tabBarInactive` (`rgba(255,255,255,0.50)` / `0.55`). No active white circle, zero mint.
- **Backdrop Blur**: In `Full` mode wraps screen area in `BlurTargetView` and uses `BlurView` (`intensity={40}`, `blurMethod="dimezisBlurView"` on Android) tinted dark for crisp white/muted tab contrast. In `Lite` mode renders an opaque dark pill (`tabBarBackground`) without `BlurView`.
- **Settings Access**: Accessed via the `Settings` tab in the bottom tab bar; no duplicate header gear button on `Home`. Hero score block on `Home` displays the score readout without a side circular gauge.
