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
    antes: [deslizar('Fix the page', 30)],
    pasos: [
      [deslizar('Fix the page', 60)],
      [pulsar('Burst'), deslizar('Fix the page', 30)],
      [deslizar('Fix the page', 60)],
    ],
  },
  P2: {
    antes: [deslizar('Lag', 0)],
    pasos: [[deslizar('Lag', 5)], [deslizar('Lag', 20)], [pulsar('White')]],
  },
  P3: {
    antes: [deslizar('Tone amplitude', 0)],
    pasos: [[deslizar('Tone amplitude', 1)], [deslizar('Tone amplitude', 2.5)]],
  },
  P4: {
    antes: [deslizar('Phase rotation', 0)],
    pasos: [
      [deslizar('Phase rotation', 60)],
      [deslizar('Phase rotation', 120)],
      [pulsar('Make circular')],
      [deslizar('Phase rotation', 60)],
    ],
  },
  D1: {
    antes: [deslizar('Samples averaged', 1)],
    pasos: [
      [deslizar('Samples averaged', 4)],
      [deslizar('Samples averaged', 9)],
      [deslizar('Samples averaged', 25)],
    ],
  },
  D2: {
    antes: [deslizar('False-alarm budget', 1)],
    pasos: [
      [deslizar('False-alarm budget', 10)],
      [deslizar('False-alarm budget', 30)],
      [deslizar('Energy-to-noise ratio', 12)],
    ],
  },
  D3: {
    antes: [deslizar('Whitening', 0), deslizar('Projection direction', 0)],
    pasos: [
      [deslizar('Projection direction', 60)],
      [deslizar('Projection direction', 120)],
      [deslizar('Whitening', 100)],
      [deslizar('Projection direction', 60)],
    ],
  },
  D4: {
    antes: [deslizar('Observation length', 2)],
    pasos: [
      [deslizar('Observation length', 20)],
      [deslizar('Observation length', 150)],
      [deslizar('Signal-to-noise ratio', 2)],
    ],
  },
  D5: {
    antes: [],
    pasos: [
      [deslizar('Prior of a one', 10)],
      [deslizar('Cost of missing a 1', 10)],
      [deslizar('Flip probability', 45)],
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
