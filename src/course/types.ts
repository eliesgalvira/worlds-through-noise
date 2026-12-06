import type { LessonRecord } from '@/domain/types.ts'

export type RouteStatus = 'available' | 'coming-soon'

export type CourseLessonEntry = {
  readonly lesson: LessonRecord
  readonly navLabel: string
  readonly tagline: string
  /** What the lesson asks about the scene of the home page. */
  readonly question: string
  readonly status: RouteStatus
}

export type SiteRoute = {
  readonly path: string
  readonly label: string
  readonly tagline: string
  readonly status: RouteStatus
}

export type CourseRecord = {
  readonly manifest: {
    readonly name: string
    readonly homeAriaLabel: string
    readonly slogan: string
    readonly eyebrow: string
  }
  readonly lessons: ReadonlyArray<CourseLessonEntry>
  readonly labels: {
    readonly allLessons: string
    readonly unit: string
    readonly lessonIndexTitle: string
    readonly assessmentEyebrow: string
    readonly assessmentTitle: string
    readonly assessmentDescription: string
    readonly backToIndex: string
    readonly nextPrefix: string
  }
  readonly home: {
    /** The question the scene of the home page lets the visitor try. */
    readonly question: string
    /** How to act on the scene, in one line. */
    readonly hint: string
    readonly unifyingSentence: string
    /** What closes every lesson, in one line. */
    readonly workbookNote: string
  }
  readonly footer: {
    readonly description: string
    readonly modulesLabel: string
    readonly principleLabel: string
    readonly principle: string
    readonly bottomLine: string
    readonly creditPrefix: string
    readonly creditName: string
  }
}
