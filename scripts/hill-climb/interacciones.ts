/**
 * What the bench does to each figure, taken from the figure's own
 * instruction. Frame 1 is the figure after `antes`; each later frame follows
 * one step. Step text says the action only, never what should appear.
 */

export type Paso =
  | { readonly deslizar: string; readonly valor: number }
  | { readonly pulsar: string }

export type Interaccion = {
  readonly antes: ReadonlyArray<Paso>
  readonly pasos: ReadonlyArray<ReadonlyArray<Paso>>
}

const deslizar = (control: string, valor: number): Paso => ({
  deslizar: control,
  valor,
})
const pulsar = (boton: string): Paso => ({ pulsar: boton })

export const INTERACCIONES: Readonly<Record<string, Interaccion>> = {
  P1: {
    antes: [],
    pasos: [
      [pulsar('Compare')],
      [pulsar('A burst'), pulsar('Compare')],
      [pulsar('One book'), deslizar('Fix the book', 20)],
      [pulsar('Compare')],
    ],
  },
  P2: {
    antes: [deslizar('Shift of the copy', 2)],
    pasos: [
      [pulsar('Compare')],
      [pulsar('Divide'), deslizar('Shift of the copy', 4), pulsar('Compare')],
      [
        pulsar('By frequency'),
        deslizar('Frequency tried', 0.25),
        pulsar('Compare'),
      ],
      [pulsar('Other signals'), pulsar('Tone in noise'), pulsar('Compare')],
    ],
  },
  P3: {
    antes: [deslizar('Length of the filter', 0.5)],
    pasos: [
      [deslizar('Length of the filter', 1)],
      [pulsar('Compare')],
      [
        pulsar('On the circle'),
        deslizar('Direction of the filter', 100),
        pulsar('Compare'),
      ],
      [
        pulsar('Quietest noise'),
        deslizar('Direction of the difference', 110),
        pulsar('Compare'),
      ],
    ],
  },
  P4: {
    antes: [],
    pasos: [
      [deslizar('Phase rotation', 90), pulsar('Compare')],
      [pulsar('A round cloud'), pulsar('Compare')],
      [pulsar('Any cloud'), deslizar('Phase rotation', 45), pulsar('Compare')],
      [pulsar('A slope'), pulsar('Imaginary step'), pulsar('Compare')],
    ],
  },
  D1: {
    antes: [],
    pasos: [
      [pulsar('Compare')],
      [deslizar('Cutoff', 55)],
      [
        pulsar('Average N days'),
        deslizar('Days averaged', 9),
        pulsar('Compare'),
      ],
      [pulsar('A cutoff out of place'), pulsar('Compare')],
    ],
  },
  D2: {
    antes: [],
    pasos: [
      [deslizar('False-alarm budget', 30)],
      [pulsar('Compare')],
      [pulsar('More samples'), pulsar('Double N'), pulsar('Compare')],
      [pulsar('Weigh by the prior'), pulsar('Compare')],
    ],
  },
  D3: {
    antes: [deslizar('Direction of the detector', 100)],
    pasos: [
      [pulsar('Compare')],
      [
        pulsar('Make the noise round'),
        deslizar('Squeeze', 100),
        pulsar('Compare'),
      ],
      [pulsar('Aim again'), pulsar('Compare')],
      [pulsar('Carry it back'), deslizar('Squeeze', 0), pulsar('Compare')],
    ],
  },
  D4: {
    antes: [],
    pasos: [
      [pulsar('Compare')],
      [
        pulsar('More samples'),
        pulsar('Four times the samples'),
        pulsar('Compare'),
      ],
      [pulsar('Four times the samples')],
      [pulsar('Whisper as N grows'), pulsar('Compare')],
    ],
  },
  D5: {
    antes: [],
    pasos: [
      [deslizar('Cut', 3)],
      [pulsar('Compare')],
      [pulsar('Rare ones'), pulsar('Compare')],
      [pulsar('Costly misses'), pulsar('Compare')],
    ],
  },
  E1: {
    antes: [],
    pasos: [
      [deslizar('Centre', 4.5), pulsar('Compare')],
      [
        pulsar('Repeat it'),
        deslizar('Experiments drawn', 60),
        pulsar('Compare'),
      ],
      [pulsar('Price both'), deslizar('Divisor', 7), pulsar('Compare')],
      [pulsar('Another noise'), pulsar('Compare')],
    ],
  },
  E2: {
    antes: [],
    pasos: [
      [deslizar('Assumed noise', 2), pulsar('Compare')],
      [pulsar('Add readings'), deslizar('Readings', 20), pulsar('Compare')],
      [
        pulsar('Repeat it'),
        deslizar('Noise of the readings', 2),
        pulsar('Compare'),
      ],
    ],
  },
  E3: {
    antes: [],
    pasos: [
      [deslizar('Your estimate', 50), pulsar('Compare')],
      [
        pulsar('Repeat it'),
        deslizar('Noise of sensor 1', 12),
        pulsar('Compare'),
      ],
      [
        pulsar('Add what you knew'),
        deslizar('Spread of the belief', 2),
        pulsar('Compare'),
      ],
    ],
  },
  E4: {
    antes: [],
    pasos: [
      [deslizar('Candidate frequency', 0.21), pulsar('Compare')],
      [pulsar('Bury the tone'), pulsar('Compare')],
      [pulsar('Repeat it'), deslizar('Samples', 32), pulsar('Compare')],
    ],
  },
  E5: {
    antes: [],
    pasos: [
      [
        deslizar('People who fell ill', 3),
        pulsar('Skeptical'),
        pulsar('Compare'),
      ],
      [
        pulsar('Pay the square'),
        deslizar('Your report', 0.7),
        pulsar('Compare'),
      ],
      [
        pulsar('Pay for a miss'),
        deslizar('Window of a hit', 0.2),
        pulsar('Compare'),
      ],
      [
        pulsar('A wall'),
        deslizar('Average of the readings', 6),
        pulsar('Compare'),
      ],
    ],
  },
  W1: {
    antes: [],
    pasos: [
      [pulsar('Step along the arrow')],
      [
        pulsar('Step along the arrow'),
        pulsar('Step along the arrow'),
        pulsar('Compare'),
      ],
      [pulsar('Unplug'), pulsar('Step along the arrow'), pulsar('Compare')],
      [
        pulsar('Add noise'),
        deslizar('Input noise power', 2),
        pulsar('Compare'),
      ],
    ],
  },
  W2: {
    antes: [deslizar('Cancellation gain', 0)],
    pasos: [
      [deslizar('Cancellation gain', 1)],
      [pulsar('Leaky mic'), deslizar('Cancellation gain', 1.2)],
      [pulsar('Compare')],
      [pulsar('Any leak'), deslizar('Music leak into mic 2', 1)],
    ],
  },
  W3: {
    antes: [],
    pasos: [
      [deslizar('Frequency of the zeros', 0.12), pulsar('Compare')],
      [pulsar('Two tones'), deslizar('Predictor length', 4), pulsar('Compare')],
      [pulsar('Add noise'), deslizar('Tone over noise', 20), pulsar('Compare')],
    ],
  },
  W4: {
    antes: [],
    pasos: [
      [deslizar('Filter length', 10), pulsar('Compare')],
      [
        pulsar('No memory'),
        deslizar('Memory of the signal', 0),
        pulsar('Compare'),
      ],
      [pulsar('Undo a channel'), deslizar('Channel SNR', 0), pulsar('Compare')],
      [pulsar('Count both'), pulsar('Compare')],
    ],
  },
  A1: {
    antes: [],
    pasos: [
      [pulsar('Take one hop'), pulsar('Compare')],
      [
        pulsar('Too long a hop'),
        deslizar('Step size', 105),
        pulsar('Take ten'),
        pulsar('Compare'),
      ],
      [
        pulsar('Round the bowl'),
        deslizar('Step size', 50),
        deslizar('Added curvature', 0.5),
        pulsar('Take ten'),
        pulsar('Compare'),
      ],
    ],
  },
  A2: {
    antes: [],
    pasos: [
      [pulsar('Compare')],
      [pulsar('Let it walk'), deslizar('Step size', 10), pulsar('Compare')],
      [pulsar('A moving target'), deslizar('Step size', 6), pulsar('Compare')],
    ],
  },
  A3: {
    antes: [],
    pasos: [
      [deslizar('Input amplitude', 2), pulsar('Compare')],
      [pulsar('A louder input'), pulsar('Compare')],
      [pulsar('A stretched bowl'), pulsar('Compare')],
      [pulsar('A new system'), deslizar('RLS memory', 0.95), pulsar('Compare')],
    ],
  },
  A4: {
    antes: [],
    pasos: [
      [pulsar('Compare')],
      [
        pulsar('The room changes'),
        deslizar('Instant', 1230),
        pulsar('Compare'),
      ],
      [pulsar('A louder voice'), deslizar('Instant', 1800), pulsar('Compare')],
    ],
  },
}

/** One line per transition, for the reviewer's `interaccion-<figura>.txt`. */
export function describirInteraccion(interaccion: Interaccion): string {
  const lineas = interaccion.pasos.map((paso, index) => {
    const acciones = paso.map(describirPaso).join(', luego ')
    return `Entre ${String(index + 1)} y ${String(index + 2)}: ${acciones}.`
  })
  return `${lineas.join('\n')}\n`
}

function describirPaso(paso: Paso): string {
  if ('deslizar' in paso) {
    return `mueve el control «${paso.deslizar}» hasta ${String(paso.valor)} con el teclado`
  }
  return `pulsa «${paso.pulsar}»`
}
