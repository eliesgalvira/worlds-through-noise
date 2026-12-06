# Design

## Visual Direction

Academic field notebook meets modern interactive science exhibit.

The page should feel like:

- a clean research notebook,
- a signal-processing lab,
- a high-quality science explainer,
- a calm Brilliant-style interactive lesson.

It should not feel like:

- a corporate dashboard,
- a crypto charting site,
- a generic online course,
- an over-styled AI landing page.

## Color System

Use a warm paper background with precise technical accents.

Suggested tokens:

```txt
--background: #F7F3EA
--foreground: #151515
--muted: #E8E1D3
--muted-foreground: #6B6257
--card: #FFFDF8
--card-foreground: #151515
--border: #D8CDBB

--primary: #1E3A8A
--primary-foreground: #FFFFFF

--accent: #D97706
--accent-foreground: #111111

--success: #047857
--danger: #B91C1C
--info: #0F766E
```

## Semantic Colors

H0:
Use cool muted blue. Label it as "world H0", "noise only", "normal", or the domain-specific null.

H1:
Use amber or green depending on context. Label it as "world H1", "signal present", "event", or the domain-specific alternative.

False alarm:
Use red shading, never only a red line.

Detection:
Use green shading.

Uncertainty:
Use translucent bands, noisy particle clouds, or density fills.

Threshold:
Use a dashed stone-ink vertical rule (`threshold`, #44403C) with a draggable handle. Amber already means H1 in the same view.

What the student moves:
A direction, a candidate frequency, a filter, a slice or a balance point the student drags is `cursor` (rose #BE185D), drawn solid.

Estimator output:
Use a blue marker.

True parameter:
Use a black or dark ink marker.

Prior:
Use a dashed purple or indigo line only if needed, and keep it subdued.

## Typography

Headings:
Elegant serif or high-quality humanist sans. Use generous line height and no negative letter spacing.

Body:
Highly readable sans. Use 17 to 19px on lesson pages.

Math:
Use KaTeX or MathJax. Equations should sit in calm bordered blocks. Never let equations dominate the first screen of a module.

Monospace:
Use for variables, small code-like annotations, and model summaries.

## Layout

Use a two-layer layout:

1. Narrative column
   - width: 640 to 760px
   - contains story, explanation, prompts, equations

2. Interactive lab panel
   - sticky on desktop
   - full-width between text blocks on mobile
   - contains simulation, sliders, live metrics

Desktop:
Left explanation, right interactive panel.

Mobile:
Stack explanation, interaction, explanation. Keep controls immediately below the visual they affect.

## Spacing

Use generous spacing. Lessons should breathe.

Section spacing:
`py-20` or `py-24`

Module cards:
`p-6` to `p-8`

Interactive panels:
`p-4` to `p-6`, `rounded-lg`, subtle border, and very light shadow only when needed.

## Motion

Motion must be explanatory.

Allowed:

- wave crests moving toward or away from observer,
- packet dots entering queues,
- sample dots falling onto a histogram,
- threshold sweeping across densities,
- ROC point moving as threshold changes,
- likelihood curve morphing as theta changes,
- estimate cloud tightening as sample count grows.

Avoid:

- decorative floating shapes,
- bouncing icons,
- excessive easing,
- looping animations that compete with reading.

Use `prefers-reduced-motion`.

## Component Style

Cards:
Soft paper-white background, visible quiet border, `rounded-lg`, no heavy shadows.

Buttons:
The default button is solid ink (`foreground`) with paper text, for continue or run simulation; controls stay ink so that, inside a figure, color only ever means data. Ghost or outline for secondary reveal actions. Destructive only for explicit error or reset actions. Amber text uses `accent-ink` (#92400E); #D97706 is for strokes, fills and the wordmark.

Sliders:
Always label with variable, value, and plain-English meaning.

Badges:
Use for concept tags: Neyman-Pearson, MAP, ML, CRB, ROC, Bias, Variance, MSE.

Equations:
Place inside an `EquationReveal` component. First show the sentence meaning, then reveal the symbolic form.

## Visual Motifs

Detection:
Competing worlds, split panels, balance scales, thresholds, shaded tails, ROC paths, signal templates.

Estimation:
Hidden dials, likelihood landscapes, repeated-sample clouds, estimator machines, bias arrows, variance ellipses, CRB floors, prior elastic bands.

Filtering, future:
Time axis, evolving hidden state, prediction-correction loop.

## Accessibility

All charts must have:

- text labels,
- keyboard-controllable sliders,
- non-color encodings,
- aria labels for controls,
- reduced-motion fallback.

Never communicate H0/H1 only by color. Use labels and shapes.

## Copy Style

Use short, vivid sentences.

Good:
"A threshold is a promise about which mistake you are willing to control."

Bad:
"The detector is derived by applying the likelihood-ratio test pursuant to the Neyman-Pearson lemma."

Good:
"The estimator is a machine: data goes in, one number comes out."

Bad:
"Let g(X) be an arbitrary statistic..."

## Lesson Rule

Every module must contain:

1. A question.
2. A manipulable visual.
3. A prediction prompt.
4. The minimum equation.
5. A transfer check.

If a module lacks one of these, it is not ready.

---

# Implementation Reference

This section records committed engineering decisions so future work matches the existing build instead of reinventing it. Everything above is intent; everything below is how the code currently realizes it.

## Stack and conventions

- React 19, Vite, TypeScript, Tailwind CSS v4 (CSS-first, configured through `@theme inline` in `src/index.css`, not a JS config), shadcn primitives in the new-york style, `react-router-dom` v7.
- Fonts are self-hosted in `public/fonts` (Fontsource, OFL) and declared in `src/index.css`: Inter (`--font-sans`), Spectral (`--font-serif`), IBM Plex Mono (`--font-mono`). The serif is the brand voice for headings; the mono is for eyebrows, variables, and model summaries. Each face uses `font-display: block` and the Latin faces are preloaded in `index.html`, so the fallback face never paints and the wordmark never shifts.
- The page background is warm paper plus a faint blue 24px grid (see `body` in `src/index.css`). Treat it as part of the field-notebook identity; do not paint full-bleed opaque backgrounds over it without reason.

### Lint rules that shape the code

ESLint is strict and CI-blocking. Write code that already complies:

- Local imports need explicit extensions: `@/components/Logo.tsx`, `@/lib/routes.ts`.
- No `as` type assertions. No non-null `!`. Use type-only imports (`import { type Foo }`).
- Files that export components must export components only (react-refresh): keep `cva` variant objects in their own `*-variants.ts` files (see `button-variants.ts`, `badge-variants.ts`).
- Do not call `setState` synchronously inside a `useEffect` body (`react-hooks/set-state-in-effect`). Prefer event handlers. Example: the mobile menu closes via `onClick` on each link, not via a `useLocation` pathname effect.

## Color tokens in code

Base tokens live in `:root` and are exposed as Tailwind utilities through `@theme inline`. Use the utility, not a raw hex.

- Surfaces and UI: `background`, `foreground`, `card`, `muted`, `secondary`, `accent`, `border`, `ring`, `primary` (deep blue), `destructive`.
- Semantic inference roles (utilities like `bg-h0`, `text-estimate`, `bg-truth`): `h0` blue, `h1` amber (`h1-ink` for text), `detection` green, `false-alarm` red, `threshold` dashed stone ink, `cursor` rose (what the student moves), `estimate` blue, `truth` ink, `prior` indigo. SVG text uses the `plot-text-xs`, `plot-text-sm` and `plot-text` utilities, which keep one apparent size (10, 11 and 12 px) whatever the viewBox.
- One color, one role per view. `truth` (hidden cause / true parameter) and `estimate` (inference output) are both blue-adjacent in spirit but are distinct tokens; never let a single color stand for two meanings in the same figure. When two roles sit close, separate them further with a ring or a shape, as the patient marks of the detection lesson do with a diamond and a disc.
- `--radius` is `0.5rem`; use `rounded-md` / `rounded-lg`, not ad hoc radii.

## Wordmark (`src/components/Logo.tsx`)

Two exports: `Logo` (full wordmark) and `LogoMark` (compact globe-with-noise icon, also the favicon in `public/favicon.svg`).

The wordmark is one signal traveling left to right: a wireframe globe replaces the O in WORLDS, then a single line crosses THROUGH clean and ramps into noise across NOISE.

`Logo` is an SVG graphic, not live text. The letters are Spectral SemiBold outlines committed as path data, and the orange strike is drawn in the same viewBox as the letters. This is intentional: the H crossbar alignment must not depend on webfont timing, fallback metrics, line boxes, tracking utilities, or browser font synthesis.

When changing the wordmark, edit it as a graphic:

1. Keep the root SVG viewBox and intrinsic aspect ratio stable unless the full mark is being redesigned.
2. Regenerate the letter paths by setting the wordmark text in Spectral 600, converting the text to outlines in a vector editor or font-outline tool, and exporting SVG path data into the existing groups.
3. Align the strike path directly to the outlined H crossbar in SVG coordinates.
4. Keep the globe optical overshoot relative to the solid letter outlines, not to CSS `em` metrics.
5. Verify the result visually at both header and hero sizes; the path data itself is not meaningfully reviewable by reading the code.

## Navigation and responsive behavior

- Breakpoint contract: Tailwind `md` (768px) is the divide between mobile and desktop chrome.
- `SiteHeader`: inline nav on `md` and up (`hidden md:flex`); below `md` a hamburger button (lucide `Menu` / `X`, `md:hidden`) toggles a stacked panel rendered under the bar. The panel lists each route as label + tagline, with the `Soon` tag for coming-soon routes. It carries `aria-expanded` / `aria-controls`, closes on `Escape`, and closes on link click.
- Lesson pages (`src/pages/LessonPage.tsx`) use a narrative column with a sticky table-of-contents (`StickyLessonNav`) on desktop and a collapsible variant on mobile. Figure controls sit beside the visual on desktop and stack under it on mobile (`FigureShell`).

## Component inventory (reuse, do not recreate)

- UI primitives (`src/components/ui/`): `Button` + `button-variants`, `Card` set, `Badge` + `badge-variants`, `Slider`, `Separator`, `Label`.
- Domain components (`src/components/`): `SliderControl` (label + variable + plain-English meaning), `EquationReveal` (sentence first, symbols on reveal), `PredictionPrompt`, `LessonModule` (trap/object/action/payoff + figure dispatch), `StickyLessonNav`, plus `Logo` / `LogoMark`.
- Figures (`src/components/figures/`): `FigureShell`, `Plot`, `ReadoutRow`, `Legend` in `shared.tsx`; one figure component per lesson module, dispatched by module id in `src/course/CourseFigure.tsx`. All readouts must be genuinely computed.
- Scenes (`scene.tsx`, `use-scene.ts`): step tabs, the prediction staged over the drawing, the Compare and Try again control, and the measured outcome. A figure with two panels pairs them from `sm` up and stacks them on a phone, each panel its own `Plot` with a compact layout for small plots, so the drawing and its main control share one screen from 390 × 844 up. See "Scenes" in `AGENTS.md`.
- Cover (`src/components/cover/`): `ScanPlate`, the one drawing of the home page, with its geometry in `scan-plate-layout.ts` and its numbers in `src/domain/math/scan-lines.ts`. See "The cover" below.
- Frame: `SiteLayout`, `SiteHeader`, `SiteFooter` (carries the "Made by Elies" credit).
- Routes are declared once in `src/lib/routes.ts` as `siteRoutes`, each with `path`, `label`, `tagline`, and `status` (`available` | `coming-soon`). Drive nav and indexes from this list.

## Anti-slop notes specific to this site

- The home page deliberately avoids identical card grids and nested cards. The idea of the site is carried by one purpose-built drawing plus a typographic index of the five topics. Hold that line: prefer a purpose-built figure or a typographic index over a row of look-alike cards.

## The cover

The home page is a cover, not a lesson. It reads from top to bottom as a title page does: the eyebrow, the wordmark as the title across the full width, the slogan, one paragraph, one drawing, and the index of the five topics. It holds no exercise, prediction, quiz or control. A lesson is one link away, and every lesson starts with its own figure.

The drawing (`ScanPlate`) is a plate in the old sense: one picture that says what the subject is.

- It shows scan lines across one hidden sphere. Each line is flat where nothing lies under it and lifted where the sphere does, plus noise of its own. The noise is zero up to the left edge of the sphere and grows steadily to the right end, so the page runs from order to noise as the wordmark does.
- Every line is computed from the seeded model, never traced. The introduction and the caption speak of what is drawn (a count of scans, a clean left, a noisy right, one amber line that is a scan like the others), and tests hold the model to each of those claims.
- It is drawn as a pen plotter would draw it, straight onto the graph paper of the page: ink strokes, no fill and no box. Lines hidden behind nearer ones are left out by geometry (`visibleRuns`), not painted over, so the grid of the page shows between them.
- Strokes use `vectorEffect="non-scaling-stroke"` and keep one visual width at any size. A plate drawn small has its own layout with fewer lines, so that they keep their distance.
- One scan is amber, the color the wordmark gives to its own line. Nothing else on the plate is colored and no text is set inside it.
- The left ends of the lines fade in through a mask. The right ends stop at the edge of the page, as the line of the wordmark does.

Layout: below `lg` the plate comes first and takes the width of the page, with the slogan and the paragraph under it. From `lg` up the text stands to the left of the plate. A phone on its side (`squat` in `src/index.css`) pairs them too, with the small plate. The slogan breaks between its two clauses and nowhere else when the column allows it.

The index is a list, one row per topic: its number, its name, the question it asks of the drawing, and what it holds. Each row is one link.
