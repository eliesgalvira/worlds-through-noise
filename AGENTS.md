# AGENTS

## Project

Worlds Through Noise is a Vite React TypeScript study companion for a course (statistical signal processing: random processes, detection, estimation, Wiener filtering, adaptive filtering). Do not name the course on the website itself.

Non-negotiable tenet: **teach by example**, as defined in `EXAMPLES.md`. Every lesson module names a trap, hands the learner a concrete object, and makes them perform the unseen action in an interactive figure whose readouts are genuinely computed — never fabricated. Prose that merely describes a concept is a regression, and so is a meter that displays an invented number.

Use `PRODUCT.md` for product intent and `DESIGN.md` for visual direction before changing user-facing surfaces. The course source material (theory slides, exercise collections, past exams as Markdown transcriptions) lives in `course/`; lesson content and exam references were derived from it and should stay faithful to it.

**If `HANDOFF.md` exists, read it first** — it carries the current work-in-progress state and punch list.

## Architecture

- `src/content/` — lesson data, one file per tema (`processes`, `detection`, `estimation`, `wiener`, `adaptive`), aggregated in `lessons.ts`. A worked-problem part may name the literal pieces of the statement it relies on (`uses`: a block index, or a sentence copied letter for letter) and the earlier parts it builds on (`after`). `WorkedProblem` keeps them open beside the step being read, with the full statement one press away, and a test refuses any paraphrase. Each module record carries trap/object/payoff copy, KaTeX equations, a prediction with its options, staged inside the figure, an exam transfer prompt, and exam references. No module prints an `action` paragraph: the steps of its figure carry the action. Each lesson also carries `workedProblems`: real problems transcribed from `course/` (recent solved exams and the exercise collections) with faithful step-by-step solutions, rendered by `src/components/WorkedProblem.tsx` as an interactive stepper (statement → parts → steps revealed one at a time → boxed result). Prose fields support inline `$…$` KaTeX via `src/components/MathText.tsx`; keep solutions faithful to the printed resolutions, and escape `'` inside single-quoted LaTeX strings. ALL math in HTML contexts is KaTeX — module prose, equation sentences and captions, figure titles/instructions/slider meanings/readout labels/legend items/captions all render through `MathText`. Backslash rule: single `\` in JSX double-quoted attributes (no escape processing), double `\\` in TS single-quoted strings. A thin space `\;` that loses its backslash still renders, as a semicolon in the equation, and a sentence whose `$` went missing renders as one unbreakable line of italic letters: `formulaFaults` in `copy-rules.ts` refuses both in every lesson and in every step of every figure, and `scripts/theme-guard.test.ts` reads every sentence a figure builds in code, the branches no test renders included (`templateSkeletons`), for a `$` without its pair. An inline formula of up to 48 characters stays on one line. One wider than a worked step on a phone 320 px wide names a break with `\allowbreak` and keeps each parenthesis whole in braces, so that the page never scrolls sideways with every step open. The only Unicode math left is inside SVG `<text>` elements (KaTeX HTML cannot render there) and the mono instrument chips (slider `variable`, value outputs), which are deliberate lab-readout style.
- `src/components/figures/` — one interactive figure per module, dispatched by module id in `src/course/CourseFigure.tsx`. Shared frame in `figures/shared.tsx` (`FigureShell`, `Plot`, `ReadoutRow`, `Legend`); helpers in `figures/figure-utils.ts`. Step-by-step scenes share `figures/scene.tsx` (`SceneSteps`, `PredictionQuestion`, `SceneOutcome`, which closes the controls of a step with Compare, the outcome and the way on, and `ChoiceButtons`), `figures/use-scene.ts` (`useSceneProgress`, `useGlide`, `useCompactPlot`), `figures/label-layout.ts` and `figures/curve-names.ts`, which names the marks and the reading of a plot of a law against what the learner moves (P3, P4). What a figure draws stays in the figure; only stage controls, accessibility and numerics are shared.
- `src/domain/math/` — pure numerics: distributions, Q/chi-squared tails and inverses, seeded RNG, autocorrelation, periodogram, binomial pmf, 2×2 eigen tools (`kernel.ts`). Each figure reads its numbers from a model of its own there (`screening`, `ensemble`, `correlation`, `constrained`, `complex-cloud`, `roc`, `whitening`, `energy`, `vote`, `canceller`, `divisor`, `curvature`, `fusion`, `tone-search`, `posterior`, `annihilator`, `fir`, `lms-walk`, `adaptive-race`, `echo`), tested for what the figure claims. The plate of the cover reads `scan-lines` the same way.
- `src/components/cover/` — the one drawing of the home page. `ScanPlate` draws scan lines across one hidden sphere, clean on the left and lost in noise on the right, each line a record of the seeded model in `src/domain/math/scan-lines.ts`. Its geometry is in `scan-plate-layout.ts` (one scale, one radius across the page and down it, hidden lines left out by `visibleRuns`) and is tested as a figure's is. `use-plate-layout.ts` picks the small layout for a phone, upright or on its side, and `scripts/theme-guard.test.ts` keeps its windows in step with the `squat` variant of `src/index.css`.
- `src/pages/LessonPage.tsx` renders any lesson; routes are generated from `src/content/lessons.ts` (`AppRoutes` in `src/App.tsx`); nav/index derive from `src/lib/routes.ts`. `src/pages/HomePage.tsx` is the cover: the wordmark as its title, the slogan, one paragraph read off the plate, and the index of the five lessons, each entry asking its question of the plate. Its copy is in `src/course/current-course.ts`.
- `src/pages/render-smoke.test.tsx` server-renders every page and checks each module has its figure; it runs with the other tests. `src/pages/home-page.test.tsx` reads the cover, refuses any exercise on it and follows each of its links into a lesson. `src/lib/read-render.ts` is how both they and the scene tests read a render: its words, its accessible names and its formulas.
- `scripts/hill-climb/` is the screenshot bench for UI review rounds (see `docs/hill-climb/`). `interacciones.ts` holds what it does to each figure, by the names of its tabs, buttons and sliders: rename a control and the script must follow.

## Scenes

The 22 modules of the five lessons all follow one design. Every module is listed in `src/content/copy-rules.ts`, and tests hold it to these rules. `src/components/figures/scene-figures.test.tsx` renders every step of every figure, before and after comparing, and reads it as a learner would:

- **Steps.** The figure is walked one idea at a time (`FigureShell` `scenes`, tabs with arrow keys). A step changes one condition and keeps the samples, the parameters, the scale and the focus. Every step is reachable at any time.
- **Predict, act, compare.** Each step opens without its answer: the comparison layer is not in the DOM (`data-layer="comparison"`) until the learner presses Compare. Comparing needs no prediction, which is the shortcut for review, and Try again takes the layer away without touching what the learner set. The outcome is a sentence built from the figure's own numbers, announced with `aria-live`. A step that only frees a parameter of the comparison just made may stay open, as the last step of W2 does: it asks nothing, so it holds nothing back, and the test names it.
- **No spoilers before the experiment.** The module prints no `action` paragraph and no separate prediction box: a prediction with `options` is staged inside the figure. The lesson intro states the problem and no closed form. Formulas come after, in the payoff and the equations, each tied to a mark. Question, trap and object set the scene without the outcome of any step, and the prompt of a step does not answer its own prediction.
- **Sentences that stay true.** A prompt, an outcome or a reason is read at whatever the learner has set, and Compare may be pressed before acting. So each one is computed from the state, or holds at every setting, or names the settings it speaks of (`ASKED` in `BitVoteFigure`). A prediction about a named setting is answered with the numbers of that setting, beside those of whatever the learner has set (the two step sizes of A2, the 0 dB of W4). A share is printed with `formatPercentValue`, which says `<0.1%` and `>99.9%` where a rounded figure would claim nothing or everything.
- **What the student moves** is a `Plot` `handle`: an HTML control over the mark, because browsers ignore `touch-action` on a shape inside an SVG. It drags freely by touch, takes arrow keys (Shift for ten steps), and a finger elsewhere on the plot scrolls the page while a tap places the mark.
- **Geometry that makes a promise is tested.** Keep it in a pure module beside the figure (`error-bowl-layout.ts`, and one `*-layout.ts` for each figure since): one scale, fixed marks, sums that add up as printed. Never rescale silently: what does not fit is drawn clipped and says so. A compact layout holds its labels at `LARGEST_UNIT`, the scale of a phone 320 px wide, and its test says so: two rows of names keep a whole line each there, and a left margin holds the widest number of its axis.
- **Labels** sit beside their marks, no legend. Place them with `label-layout.ts`, fed the real plot scale through `Plot`'s `onUnit`. Marks and names are `firm`, lines only cost, and what a name could lie on is in its way as a chain of boxes (`segmentBoxes`): the curve of its plot, a leg, an arrow, an upright line. A name with no clear place gives way to a shorter one (`spotCost`, `flankingNames`), then to its number alone. The name of what the learner moves, once a comparison is drawn around it, gives way to nothing at all: its mark still says what it is (E1, A1, A2, A3). A name that covers a mark or another name is never drawn: a place that costs `FIRM_COST` is refused. A name beside an upright line takes the side that has room (`besideLine`). A name that runs along a slanted line takes a chain of small boxes, not one box around its ends. What the learner moves and what it is measured against are named on rows of their own when they can come close (E1, E5, and P1, where the pinned page is named at its foot and the page held over its rule).
- **Ink under a name is a fault.** No stroke and no small mark may run through the letters of a name, at any setting of any control, and a halo does not make it right. In a plot that rings, traces or draws fill, a name stands in the plot only where it touches nothing (`clearSpot`): every curve, ring and line drawn there is in its way as a chain of boxes (`pathBoxes`, `ellipseBoxes`, `segmentBoxes`) and every draw as a box. What a comparison draws in such a plot is named on a row over it, each name in the colour of its mark and in fewer words where the row is short (`rowOfNames`, `rowWithNote`): the envelopes of P1, the slopes and the two green lines of P3 by their directions, the clouds and the lines of D3, the bottom and the true system of W1. Names on a row are measured with `cells`, which counts a glyph the mono face lacks for more than its cell. What the frame cuts off is said on that row too (P1, P2).
- **A reading that follows the learner** stands where no curve runs: the sum of E1 on the first row of its strip, over the scale. The drop of E2 on a row over the hill. The echo removed at the instant of A4 in the title of its strip. What a comparison says about a trace that can fill its plot stands on a row over the plot (A2), and the marks of a strip that scatter all over it are named on the row over the strip (W4). The page held in P1 is named with what the book reads there on the row over the frame, centred on its rule and held inside the plot (`overMark`). The two shares of D1 stand on a row over the piles, one on each side of the cutoff, and give their number alone where a side has no room (`flankingPair`). The real part of the draw of P4 is read on the row over the plane, and the level its reading rides along is named under the plot. The line of a cursor stops at its mark, or leaves out the rows of names it would cross (E3, E5, the cutoff of D1, the guides of P2), or the names themselves where they stand in the plot (`curveNames`, `clearStretches`: P3, P4), so that it strikes out no name wherever the learner stands. In those plots the name of a mark does not move when the learner does, and it keeps clear of the curve by more than the mark that rides on it.
- **Axes.** `AxisTicks` writes the numbers of an axis. Where the handle rests on the axis they go lower (`labelY`), and the name of the axis keeps a line under them at every label size (`axis + 12 + 24 * unit`). The last number ends on its mark (`anchor: 'end'`) where a centred one would leave the plot. An upright line that joins two parts of a plot, a cursor or a true value, leaves out the band of the axis numbers between them, so it never strikes a number out.
- **Two panels.** Each panel is its own `Plot`, stacked on a phone and paired from `sm` up, and each has a compact layout for a small plot. `useCompactPlot` picks it in a window under 768 px wide or 620 px tall, and the grid carries `[--plot-max-h:max(55svh,16rem)]` so a short window never shrinks a plot under the size that layout is drawn for. A single plot whose compact layout is tall carries a floor of its own, at least its height on a phone 320 px wide: 254 px times the height of the layout over 340 (D1, P4, E1, E2, E5, W4), and so does a pair whose compact layout is taller than 343 units (P3). Besides the usual viewports, check 640 px wide, 320 px wide and a phone on its side.
- **Copy.** English, no semicolon or middle dot as punctuation, no course or university name, no heading that names the lesson grammar.

## Cover

The home page is a cover, not a scene. `DESIGN.md` has its design under "The cover", and `src/pages/home-page.test.tsx` holds it to these rules:

- **A way in, nothing to do.** A title, the slogan, one paragraph, one drawing and the index of the five lessons. No exercise, prediction, quiz or control: every interactive element of the cover is a link. The teaching starts one link away, in a lesson.
- **A drawing that is computed.** The plate is not an illustration traced by hand. Each of its lines is a record of `scan-lines.ts`, and what the paragraph and the caption say of it (how many scans, a clean left, a noisy right, an amber scan no cleaner than the rest) is tested against the model and the layout.
- **Prose read off the drawing.** The paragraph, the caption and the question of each lesson speak of the plate: its lines, its sphere, its noise. Change the plate and the copy follows, in `src/course/current-course.ts` and in `ScanPlate.tsx`. The copy rules of the scenes hold here too.
- **Links that arrive.** The index lists the lessons in the order of `src/course/current-course.ts`, one link per lesson, and the test opens each address through `AppRoutes`.
- **Windows.** The plate comes first and takes the page below `lg`, stands to the right of the text from `lg` up, and is drawn small on a phone, upright or on its side (`squat` in `src/index.css`). Check 1280 × 900, 390 × 844, one width in between, 320 px wide and a phone on its side.

## Figure conventions

- Readouts must derive from the model or a real simulation running in the figure. If a quantity is theoretical (a CRB, a misadjustment formula), label it as theory and, where possible, show the measured value beside it.
- SVG text uses `plot-text-xs`, `plot-text-sm` or `plot-text`, which `Plot` scales through `--plot-px` so labels keep the same apparent size whatever the viewBox width. A raw pixel size in a viewBox would not: a `text-[10px]` label in a viewBox of width 250 renders twice as large as in one of width 470. Full-width figures sit near W ≈ 470 to 640; a wider viewBox gives a shorter plot.
- Labels whose position depends on slider state can collide. Check the whole range of every control before calling a figure done, not only its two ends: a name meets another, or a line runs through it, when the learner brings its mark onto a fixed one in the middle of a range.
- Interactions should work by both slider and direct drag on the plot (`Plot`'s `onDragPoint`).

## Commands

- `pnpm install` installs dependencies.
- `pnpm run typecheck` runs `tsc -b`.
- `pnpm run lint` runs ESLint.
- `pnpm run format:check` checks formatting (`format` writes).
- `pnpm run test` runs vitest once.
- `pnpm run check` runs typecheck, lint, format:check and the tests. CI runs it and `build` on every PR.
- `pnpm run build` runs typecheck and creates a production build.
- `nu scripts/hill-climb-captura.nu /detection <dir>` captures a lesson with the bench (free port, fixed clock and fonts, no network). `hill-climb-paquete.nu` builds a blind reviewer folder from a capture and `hill-climb-auditoria.nu` checks a reviewer session saw nothing of the repo.

## Watch Commands and Visual Review

Never run watch/server commands in the foreground — they block forever.

For visual review only, you may run `pnpm dev --port 5199` as a **background** task, screenshot pages with headless Playwright, and kill the server before finishing:

```sh
pnpm dlx playwright install chromium   # first time only
pnpm dlx playwright screenshot --viewport-size=1440,2400 \
  http://localhost:5199/processes /tmp/processes.png
```

The `t3-code` browser MCP is an alternative when it is authorized. Everything else (typecheck, lint, tests, build, the bench) must stay non-watch.

## TypeScript / ESLint gotchas

The lint setup is adapted from `github.com/mikearnaldi/accountability` and is strict. Write code that already complies:

- No `as` assertions, no non-null `!`; use type-only imports.
- Local imports need explicit `.ts`/`.tsx` extensions; package imports must not have extensions.
- `noUncheckedIndexedAccess`: indexed access needs `?? fallback` or an `undefined` check.
- `exactOptionalPropertyTypes`: never pass `undefined` to an optional prop — spread conditionally instead.
- No synchronous `setState` inside a `useEffect` body; interval/timeout callbacks are fine.
- Files that export components must export only components (react-refresh); keep non-component helpers in `.ts` files.

## Frontend

Use Tailwind CSS and the shadcn component pattern:

- shared utilities live in `src/lib`,
- shadcn-style components live in `src/components/ui`,
- path aliases use `@/`,
- semantic color utilities exist for inference roles: `h0` (blue), `h1` (amber, `h1-ink` for text), `detection` (green), `false-alarm` (red), `threshold` (dashed stone ink), `cursor` (rose: what the student moves), `truth` (ink), `prior` (indigo) — one color, one role per view. Amber text uses `accent-ink`; `scripts/theme-guard.test.ts` fails on amber text in the stroke-only tokens. SVG text uses `plot-text-xs`, `plot-text-sm` or `plot-text`, never a pixel size.

Keep UI consistent with `DESIGN.md`: academic field notebook, signal-processing lab, public-science explainer. The owner explicitly likes two things — the wordmark (`src/components/Logo.tsx`, a committed SVG graphic; see `DESIGN.md` before touching it) and the table-of-contents nav (`StickyLessonNav`). Preserve both.
