import { Fragment, useMemo } from 'react'
import { platePaths } from '@/components/cover/scan-plate-layout.ts'
import { usePlateLayout } from '@/components/cover/use-plate-layout.ts'

/**
 * The plate of the cover: scan lines across one hidden sphere, clean on the
 * left and lost in noise on the right, drawn as a pen plotter would draw
 * them, with the hidden lines left out. Every line is computed from the
 * seeded noise model. Nothing in it can be moved: it is a picture of the
 * subject, not an exercise.
 */
function ScanPlate() {
  const layout = usePlateLayout()
  const paths = useMemo(() => platePaths(layout), [layout])
  const scans = String(layout.scans)
  const name = `A drawing of ${scans} scan lines, one under the other. On the left they run flat and clean. In the middle they rise over a hidden sphere, and to the right they break up into noise. One line is drawn in amber.`
  // Two sentences: where the caption cannot keep one line it breaks between
  // them, and each keeps its own lines even.
  const caption = [
    `${scans} scans, each with noise of its own.`,
    'The amber one is no cleaner than the rest.',
  ]

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${String(layout.width)} ${String(layout.height)}`}
        role="img"
        aria-label={name}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="block h-auto w-full [mask-image:linear-gradient(to_right,transparent,black_9%)]"
      >
        {paths.map((path, scan) =>
          scan === layout.amber ? null : (
            <path
              key={scan}
              d={path}
              className="stroke-foreground"
              strokeWidth={1}
              opacity={0.82}
              vectorEffect="non-scaling-stroke"
            />
          ),
        )}
        <path
          data-scan="amber"
          d={paths[layout.amber] ?? ''}
          className="stroke-accent"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <figcaption className="mt-2 flex items-start gap-2 font-mono text-xs leading-5 text-muted-foreground">
        <span
          aria-hidden="true"
          className="mt-[0.5625rem] h-0.5 w-5 shrink-0 bg-accent"
        />
        <span>
          {caption.map((sentence, index) => (
            <Fragment key={sentence}>
              {index > 0 ? ' ' : null}
              <span className="inline-block text-balance">{sentence}</span>
            </Fragment>
          ))}
        </span>
      </figcaption>
    </figure>
  )
}

export { ScanPlate }
