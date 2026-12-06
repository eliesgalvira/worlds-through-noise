import type { ReactNode } from 'react'
import { AutocorrelationFigure } from '@/components/figures/AutocorrelationFigure.tsx'
import { BayesianPosteriorFigure } from '@/components/figures/BayesianPosteriorFigure.tsx'
import { BitVoteFigure } from '@/components/figures/BitVoteFigure.tsx'
import { BudgetRocFigure } from '@/components/figures/BudgetRocFigure.tsx'
import { CancelKnobFigure } from '@/components/figures/CancelKnobFigure.tsx'
import { ComplexVectorFigure } from '@/components/figures/ComplexVectorFigure.tsx'
import { CurvatureFigure } from '@/components/figures/CurvatureFigure.tsx'
import { DescentFigure } from '@/components/figures/DescentFigure.tsx'
import { EchoCancellerFigure } from '@/components/figures/EchoCancellerFigure.tsx'
import { EnergyFigure } from '@/components/figures/EnergyFigure.tsx'
import { EnsembleFigure } from '@/components/figures/EnsembleFigure.tsx'
import { ErrorBowlFigure } from '@/components/figures/ErrorBowlFigure.tsx'
import { EstimatorRaceFigure } from '@/components/figures/EstimatorRaceFigure.tsx'
import { FusionSpringsFigure } from '@/components/figures/FusionSpringsFigure.tsx'
import { LmsFigure } from '@/components/figures/LmsFigure.tsx'
import { NlmsRlsFigure } from '@/components/figures/NlmsRlsFigure.tsx'
import { PeriodogramFigure } from '@/components/figures/PeriodogramFigure.tsx'
import { PowerTerrainFigure } from '@/components/figures/PowerTerrainFigure.tsx'
import { PredictorFigure } from '@/components/figures/PredictorFigure.tsx'
import { TwoWorldsFigure } from '@/components/figures/TwoWorldsFigure.tsx'
import { WhitenMatchFigure } from '@/components/figures/WhitenMatchFigure.tsx'
import { WienerFirFigure } from '@/components/figures/WienerFirFigure.tsx'
import type { LessonModuleRecord } from '@/domain/types.ts'

/** A figure may stage its module's prediction, so it is handed the module. */
type FigureFactory = (module: LessonModuleRecord) => ReactNode

const figureRegistry: Record<string, FigureFactory> = {
  P1: (module) => <EnsembleFigure prediction={module.prediction} />,
  P2: (module) => <AutocorrelationFigure prediction={module.prediction} />,
  P3: (module) => <PowerTerrainFigure prediction={module.prediction} />,
  P4: (module) => <ComplexVectorFigure prediction={module.prediction} />,
  D1: (module) => <TwoWorldsFigure prediction={module.prediction} />,
  D2: (module) => <BudgetRocFigure prediction={module.prediction} />,
  D3: (module) => <WhitenMatchFigure prediction={module.prediction} />,
  D4: (module) => <EnergyFigure prediction={module.prediction} />,
  D5: (module) => <BitVoteFigure prediction={module.prediction} />,
  E1: (module) => <EstimatorRaceFigure prediction={module.prediction} />,
  E2: (module) => <CurvatureFigure prediction={module.prediction} />,
  E3: (module) => <FusionSpringsFigure prediction={module.prediction} />,
  E4: (module) => <PeriodogramFigure prediction={module.prediction} />,
  E5: (module) => <BayesianPosteriorFigure prediction={module.prediction} />,
  W1: (module) => <ErrorBowlFigure prediction={module.prediction} />,
  W2: (module) => <CancelKnobFigure prediction={module.prediction} />,
  W3: (module) => <PredictorFigure prediction={module.prediction} />,
  W4: (module) => <WienerFirFigure prediction={module.prediction} />,
  A1: (module) => <DescentFigure prediction={module.prediction} />,
  A2: (module) => <LmsFigure prediction={module.prediction} />,
  A3: (module) => <NlmsRlsFigure prediction={module.prediction} />,
  A4: (module) => <EchoCancellerFigure prediction={module.prediction} />,
}

type CourseFigureProps = {
  readonly module: LessonModuleRecord
}

function CourseFigure({ module }: CourseFigureProps) {
  const key = module.figureKey ?? module.id
  const render = figureRegistry[key]
  return render?.(module) ?? null
}

export { CourseFigure }
