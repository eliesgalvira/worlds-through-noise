type PatientMarkProps = {
  readonly x: number
  readonly y: number
  /** Half the width of the mark, in viewBox units. */
  readonly size: number
  /** Group of the patient: a diamond for anemic, a disc for healthy. */
  readonly anemic: boolean
  /** The cutoff put this patient on the wrong side: hollow, with a cross. */
  readonly mistaken: boolean
}

/**
 * One patient of the anemia screen. Shape tells the group and fill tells
 * whether the cutoff sorted it right, so neither depends on color alone.
 */
function PatientMark({ x, y, size, anemic, mistaken }: PatientMarkProps) {
  const cross = size * 0.42
  const shape = anemic ? (
    <path
      d={`M ${x.toFixed(1)} ${(y - size).toFixed(1)} L ${(x + size).toFixed(1)} ${y.toFixed(1)} L ${x.toFixed(1)} ${(y + size).toFixed(1)} L ${(x - size).toFixed(1)} ${y.toFixed(1)} Z`}
      className={mistaken ? 'fill-card stroke-h1' : 'fill-h1 stroke-h1'}
      strokeWidth={size * 0.3}
    />
  ) : (
    <circle
      cx={x}
      cy={y}
      r={size * 0.84}
      className={mistaken ? 'fill-card stroke-h0' : 'fill-h0 stroke-h0'}
      strokeWidth={size * 0.3}
    />
  )
  return (
    <g data-patient={anemic ? 'anemic' : 'healthy'} data-mistaken={mistaken}>
      {shape}
      {mistaken ? (
        <path
          d={`M ${(x - cross).toFixed(1)} ${(y - cross).toFixed(1)} L ${(x + cross).toFixed(1)} ${(y + cross).toFixed(1)} M ${(x - cross).toFixed(1)} ${(y + cross).toFixed(1)} L ${(x + cross).toFixed(1)} ${(y - cross).toFixed(1)}`}
          fill="none"
          className={anemic ? 'stroke-h1-ink' : 'stroke-false-alarm'}
          strokeWidth={size * 0.26}
        />
      ) : null}
    </g>
  )
}

export { PatientMark }
