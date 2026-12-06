# AGENTS

## Project

Worlds Through Noise is a Vite React TypeScript study companion for a course (statistical signal processing: random processes, detection, estimation, Wiener filtering, adaptive filtering). Do not name the course on the website itself.

Non-negotiable tenet: **teach by example**, as defined in `EXAMPLES.md`. Every lesson module names a trap, hands the learner a concrete object, and makes them perform the unseen action in an interactive figure whose readouts are genuinely computed — never fabricated. Prose that merely describes a concept is a regression, and so is a meter that displays an invented number.

Use `PRODUCT.md` for product intent and `DESIGN.md` for visual direction before changing user-facing surfaces. The course source material (theory slides, exercise collections, past exams as Markdown transcriptions) lives in `course/`; lesson content and exam references were derived from it and should stay faithful to it.

**If `HANDOFF.md` exists, read it first** — it carries the current work-in-progress state and punch list.

## Architecture

- `src/content/` — lesson data, one file per tema (`processes`, `detection`, `estimation`, `wiener`, `adaptive`), aggregated in `lessons.ts`. A worked-problem part may name the literal pieces of the statement it relies on (`uses`: a block index, or a sentence copied letter for letter) and the earlier parts it builds on (`after`). `WorkedProblem` keeps them open beside the step being read, with the full statement one press away, and a test refuses any paraphrase. Each module record carries trap/object/payoff copy (and an `action` paragraph only where the figure is not yet walked in steps), KaTeX equations, a prediction prompt, an exam transfer prompt, and exam references. Each lesson also carries `workedProblems`: real problems transcribed from `course/` (recent solved exams and the exercise collections) with faithful step-by-step solutions, rendered by `src/components/WorkedProblem.tsx` as an interactive stepper (statement → parts → steps revealed one at a time → boxed result). Prose fields support inline `$…$` KaTeX via `src/components/MathText.tsx`; keep solutions faithful to the printed resolutions, and escape `'` inside single-quoted LaTeX strings. ALL math in HTML contexts is KaTeX — module prose, equation sentences and captions, figure titles/instructions/slider meanings/readout labels/legend items/captions all render through `MathText`. Backslash rule: single `\` in JSX double-quoted attributes (no escape processing), double `\\` in TS single-quoted strings. A thin space `\;` that loses its backslash still renders, as a semicolon in the equation: `formulaFaults` in `copy-rules.ts` refuses it in every lesson and in every step of the migrated figures. An inline formula of up to 48 characters stays on one line. One wider than a worked step on a phone 320 px wide names a break with `\allowbreak` and keeps each parenthesis whole in braces, so that the page never scrolls sideways with every step open. The only Unicode math left is inside SVG `<text>` elements (KaTeX HTML cannot render there) and the mono instrument chips (slider `variable`, value outputs), which are deliberate lab-readout style.
- `src/components/figures/` — one interactive figure per module, dispatched by module id in `src/course/CourseFigure.tsx`. Shared frame in `figures/shared.tsx` (`FigureShell`, `Plot`, `ReadoutRow`, `Legend`); helpers in `figures/figure-utils.ts`. Step-by-step scenes share `figures/scene.tsx` (`SceneSteps`, `PredictionQuestion`, `CompareButton`, `PredictionResult`), `figures/use-scene.ts` (`useSceneProgress`, `useGlide`, `useCompactPlot`) and `figures/label-layout.ts`. What a figure draws stays in the figure; only stage controls, accessibility and numerics are shared.
- `src/domain/math/` — pure numerics: distributions, Q/chi-squared tails and inverses, seeded RNG, autocorrelation, periodogram, binomial pmf, 2×2 eigen tools (`kernel.ts`). Each rebuilt figure reads its numbers from a model of its own there (`screening`, `ensemble`, `correlation`, `constrained`, `complex-cloud`, `roc`, `whitening`, `energy`, `vote`, `canceller`), tested for what the figure claims.
- `src/pages/LessonPage.tsx` renders any lesson; routes are generated from `src/content/lessons.ts`; nav/index derive from `src/lib/routes.ts`. `src/pages/HomePage.tsx` opens on one question and `HomeScreenFigure`, a short version of D1 on twelve fixed patients, above the five lesson links.
- `src/pages/render-smoke.test.tsx` server-renders every page and checks each module has its figure; it runs with the other tests.
- `scripts/hill-climb/` is the screenshot bench for UI review rounds (see `docs/hill-climb/`). `interacciones.ts` holds what it does to each figure, by the names of its tabs, buttons and sliders: rename a control and the script must follow.

## Scenes

The home page, `/processes`, `/detection`, W1 and W2 follow a redesign that the other modules (E1 to E5, W3, W4, A1 to A4) will follow. A migrated module is listed in `src/content/copy-rules.ts`, and tests hold it to these rules. `src/components/figures/scene-figures.test.tsx` renders every step of every migrated figure, before and after comparing, and reads it as a learner would:

- **Steps.** The figure is walked one idea at a time (`FigureShell` `scenes`, tabs with arrow keys). A step changes one condition and keeps the samples, the parameters, the scale and the focus. Every step is reachable at any time.
- **Predict, act, compare.** Each step opens without its answer: the comparison layer is not in the DOM (`data-layer="comparison"`) until the learner presses Compare. Comparing needs no prediction, which is the shortcut for review, and Try again takes the layer away without touching what the learner set. The outcome is a sentence built from the figure's own numbers, announced with `aria-live`. A step that only frees a parameter of the comparison just made may stay open, as the last step of W2 does: it asks nothing, so it holds nothing back, and the test names it.
- **No spoilers before the experiment.** The module prints no `action` paragraph and no separate prediction box: a prediction with `options` is staged inside the figure. The lesson intro states the problem and no closed form. Formulas come after, in the payoff and the equations, each tied to a mark. Question, trap and object set the scene without the outcome of any step, and the prompt of a step does not answer its own prediction.
- **Sentences that stay true.** A prompt, an outcome or a reason is read at whatever the learner has set, and Compare may be pressed before acting. So each one is computed from the state, or holds at every setting, or names the settings it speaks of (`ASKED` in `BitVoteFigure`). A share is printed with `formatPercentValue`, which says `<0.1%` and `>99.9%` where a rounded figure would claim nothing or everything.
- **What the student moves** is a `Plot` `handle`: an HTML control over the mark, because browsers ignore `touch-action` on a shape inside an SVG. It drags freely by touch, takes arrow keys (Shift for ten steps), and a finger elsewhere on the plot scrolls the page while a tap places the mark.
- **Geometry that makes a promise is tested.** Keep it in a pure module beside the figure (`error-bowl-layout.ts`): one scale, fixed marks, sums that add up as printed. Never rescale silently: what does not fit is drawn clipped and says so. A compact layout holds its labels at `LARGEST_UNIT`, the scale of a phone 320 px wide, and its test says so.
- **Labels** sit beside their marks, no legend. Place them with `label-layout.ts`, fed the real plot scale through `Plot`'s `onUnit`. Marks and names are `firm`, lines only cost. A name with no clear place gives way to a shorter one (`spotCost`, `flankingNames`).
- **Two panels.** Each panel is its own `Plot`, stacked on a phone and paired from `sm` up, and each has a compact layout for a small plot. `useCompactPlot` picks it in a window under 768 px wide or 620 px tall, and the grid carries `[--plot-max-h:max(55svh,16rem)]` so a short window never shrinks a plot under the size that layout is drawn for. A single plot whose compact layout is tall carries a floor of its own (D1, P4). Besides the usual viewports, check 640 px wide, 320 px wide and a phone on its side.
- **Copy.** English, no semicolon or middle dot as punctuation, no course or university name, no heading that names the lesson grammar.

## Figure conventions

- Readouts must derive from the model or a real simulation running in the figure. If a quantity is theoretical (a CRB, a misadjustment formula), label it as theory and, where possible, show the measured value beside it.
- SVG text uses `plot-text-xs`, `plot-text-sm` or `plot-text`, which `Plot` scales through `--plot-px` so labels keep the same apparent size whatever the viewBox width. A raw pixel size in a viewBox would not: a `text-[10px]` label in a viewBox of width 250 renders twice as large as in one of width 470. Full-width figures sit near W ≈ 470 to 640; a wider viewBox gives a shorter plot.
- Labels whose position depends on slider state can collide; check extreme slider values before calling a figure done.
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
