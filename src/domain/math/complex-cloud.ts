/**
 * A zero-mean complex Gaussian variable z = u + jv of total power 1, seen as
 * a cloud in the plane, and a real cost over the same plane.
 *
 * The cloud is described by how the power splits between the two parts and
 * by their correlation. Nothing here divides by a spread, so the degenerate
 * clouds are allowed: a purely real variable (all the power in u) is a
 * segment of the real axis, and its real part after a quarter turn is the
 * constant 0.
 */

export type Complex = { readonly re: number; readonly im: number }

export type CloudShape = {
  /** Share of the power in the real part, from 0 to 1. */
  readonly balance: number
  /** Correlation coefficient between the real and the imaginary part. */
  readonly rho: number
}

export const PURELY_REAL: CloudShape = { balance: 1, rho: 0 }
export const CIRCULAR: CloudShape = { balance: 0.5, rho: 0 }

export function turn(z: Complex, phi: number): Complex {
  const c = Math.cos(phi)
  const s = Math.sin(phi)
  return { re: z.re * c - z.im * s, im: z.re * s + z.im * c }
}

/** One draw of the cloud from two independent unit Gaussians. */
export function drawOf(
  shape: CloudShape,
  [g, w]: readonly [number, number],
): Complex {
  const rho = Math.max(-1, Math.min(1, shape.rho))
  return {
    re: Math.sqrt(shape.balance) * g,
    im: Math.sqrt(1 - shape.balance) * (rho * g + Math.sqrt(1 - rho * rho) * w),
  }
}

export type PlaneCovariance = {
  /** Var(Re), Cov(Re, Im) and Var(Im) of the turned variable. */
  readonly a: number
  readonly b: number
  readonly d: number
}

/** Covariance of (Re, Im) of e^{jφ}z. */
export function covarianceAfterTurn(
  shape: CloudShape,
  phi: number,
): PlaneCovariance {
  const a = shape.balance
  const d = 1 - shape.balance
  const b = shape.rho * Math.sqrt(a * d)
  const c = Math.cos(phi)
  const s = Math.sin(phi)
  return {
    a: a * c * c + d * s * s - 2 * b * c * s,
    b: (a - d) * c * s + b * (c * c - s * s),
    d: a * s * s + d * c * c + 2 * b * c * s,
  }
}

/** Var(Re{e^{jφ}z}): the power of the shadow on the real axis. */
export function realPartPower(shape: CloudShape, phi: number): number {
  return Math.max(0, covarianceAfterTurn(shape, phi).a)
}

/** E{z²} = (σ_u² − σ_v²) + j 2ρσ_uσ_v, with no conjugate inside. */
export function pseudoVarianceOf(shape: CloudShape): Complex {
  const a = shape.balance
  const d = 1 - shape.balance
  return { re: a - d, im: 2 * shape.rho * Math.sqrt(a * d) }
}

export const modulus = (z: Complex) => Math.hypot(z.re, z.im)

/** Second moment of the real parts of some draws: their measured power. */
export function measuredRealPower(draws: ReadonlyArray<Complex>): number {
  return (
    draws.reduce((total, z) => total + z.re * z.re, 0) /
    Math.max(draws.length, 1)
  )
}

/** The real cost of the last step of the figure: f(z) = |z − c|². */
export function cost(c: Complex, z: Complex): number {
  return (z.re - c.re) ** 2 + (z.im - c.im) ** 2
}

/**
 * The slope of the cost along a step of direction θ, measured with one
 * small step each way: (f(z + εe^{jθ}) − f(z − εe^{jθ})) / 2ε.
 */
export function slopeAlong(
  c: Complex,
  z: Complex,
  theta: number,
  step: number,
): number {
  const dz = { re: step * Math.cos(theta), im: step * Math.sin(theta) }
  const ahead = cost(c, { re: z.re + dz.re, im: z.im + dz.im })
  const behind = cost(c, { re: z.re - dz.re, im: z.im - dz.im })
  return (ahead - behind) / (2 * step)
}

/**
 * The ratio Δf/Δz for that same step: the real change of the cost divided
 * by the complex step. An ordinary derivative would be its limit, the same
 * for every direction.
 */
export function stepQuotient(
  c: Complex,
  z: Complex,
  theta: number,
  step: number,
): Complex {
  const slope = slopeAlong(c, z, theta, step)
  return { re: slope * Math.cos(theta), im: -slope * Math.sin(theta) }
}

export type Slopes = {
  /** ∂f/∂u: the slope along the real axis. */
  readonly du: number
  /** ∂f/∂v: the slope along the imaginary axis. */
  readonly dv: number
  /** ∂f/∂z* = ½(∂f/∂u + j ∂f/∂v). */
  readonly conjugate: Complex
  /** ∂f/∂z = ½(∂f/∂u − j ∂f/∂v). */
  readonly direct: Complex
}

/** The two real slopes at z, and the two complex numbers that pack them. */
export function slopesAt(c: Complex, z: Complex, step: number): Slopes {
  const du = slopeAlong(c, z, 0, step)
  const dv = slopeAlong(c, z, Math.PI / 2, step)
  return {
    du,
    dv,
    conjugate: { re: du / 2, im: dv / 2 },
    direct: { re: du / 2, im: -dv / 2 },
  }
}
