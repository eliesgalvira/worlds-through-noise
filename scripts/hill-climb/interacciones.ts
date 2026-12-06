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
    antes: [deslizar('Samples per experiment', 8)],
    pasos: [
      [deslizar('Samples per experiment', 64)],
      [deslizar('Samples per experiment', 256)],
      [pulsar('Uniform noise')],
    ],
  },
  E2: {
    antes: [deslizar('Sample size', 1)],
    pasos: [
      [deslizar('Sample size', 10)],
      [deslizar('Sample size', 100)],
      [deslizar('Noise std', 2.5)],
    ],
  },
  E3: {
    antes: [],
    pasos: [
      [deslizar('Sensor 1 noise', 12)],
      [pulsar('Prior spring')],
      [deslizar('Prior spread', 1)],
    ],
  },
  E4: {
    antes: [deslizar('Samples', 16)],
    pasos: [
      [deslizar('Candidate frequency', 50)],
      [deslizar('Candidate frequency', 70)],
      [deslizar('Samples', 256), pulsar('Show the answer')],
    ],
  },
  E5: {
    antes: [],
    pasos: [
      [deslizar('Ones observed', 1)],
      [pulsar('Skeptical'), deslizar('Ones observed', 5)],
      [pulsar('Bounded voltage'), deslizar('Measured mean', 6)],
      [pulsar('Gaussian prior')],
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
    antes: [deslizar('Tone SNR', 0), deslizar('Predictor length', 1)],
    pasos: [
      [deslizar('Tone SNR', 30)],
      [deslizar('Predictor length', 2)],
      [pulsar('Two tones')],
      [deslizar('Predictor length', 4)],
    ],
  },
  W4: {
    antes: [],
    pasos: [
      [deslizar('Filter length', 10)],
      [deslizar('Signal memory', 0)],
      [pulsar('Channel equalizer'), deslizar('Channel SNR', -10)],
      [deslizar('Channel SNR', 40), deslizar('Equalizer length', 8)],
    ],
  },
  A1: {
    antes: [],
    pasos: [
      [deslizar('Step size', 80)],
      [deslizar('Step size', 105)],
      [deslizar('Step size', 80), deslizar('Regularization', 1)],
      [deslizar('Regularization', 0), pulsar('Round bowl')],
    ],
  },
  A2: {
    antes: [],
    pasos: [
      [deslizar('Step size', 20)],
      [deslizar('Step size', 0), pulsar('Optimum drifts')],
      [deslizar('Step size', 65)],
      [deslizar('Step size', 100)],
    ],
  },
  A3: {
    antes: [],
    pasos: [
      [deslizar('Input correlation', 0)],
      [pulsar('Input power jumps')],
      [pulsar('Channel switches')],
      [deslizar('RLS forgetting factor', 1)],
    ],
  },
  A4: {
    antes: [],
    pasos: [
      [pulsar('Room echo changes')],
      [pulsar('RLS')],
      [deslizar('RLS forgetting factor', 1)],
      [pulsar('NLMS'), deslizar('Echo-to-voice ratio', 5)],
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
