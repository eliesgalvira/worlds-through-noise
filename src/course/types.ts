import type { LessonRecord } from '@/domain/types.ts'

export type RouteStatus = 'available' | 'coming-soon'

export type CourseLessonEntry = {
  readonly lesson: LessonRecord
  readonly navLabel: string
  readonly tagline: string
  /** What the lesson asks of the drawing on the cover. */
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
    /** The slogan, one clause for each line it takes on the cover. */
    readonly slogan: ReadonlyArray<string>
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
    /** What the drawing on the cover shows, and what the lessons do about it. */
    readonly intro: string
    /** The link to the first lesson. */
    readonly start: string
    /** The link down to the index of the lessons. */
    readonly toIndex: string
    readonly unifyingSentence: string
    /** What opens and what closes every lesson, in one line. */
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
