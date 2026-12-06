import { adaptiveLesson } from '@/content/adaptive.ts'
import { detectionLesson } from '@/content/detection.ts'
import { estimationLesson } from '@/content/estimation.ts'
import { processesLesson } from '@/content/processes.ts'
import { wienerLesson } from '@/content/wiener.ts'
import type { CourseRecord } from '@/course/types.ts'

export const currentCourse: CourseRecord = {
  manifest: {
    name: 'Worlds Through Noise',
    homeAriaLabel: 'Worlds Through Noise, home',
    slogan: ['See worlds through noise', 'and hear noise through walls.'],
    eyebrow: 'An interactive companion to statistical signal processing',
  },
  lessons: [
    {
      lesson: processesLesson,
      navLabel: 'Random processes',
      tagline: 'Ensembles, memory, and the correlation matrix $\\mathbf{R}_x$.',
      question:
        'What is one scan line? Each line is a single draw from a random source that could have dealt any of the others.',
      status: 'available',
    },
    {
      lesson: detectionLesson,
      navLabel: 'Detection',
      tagline: 'Spend a false-alarm budget where the evidence is strongest.',
      question:
        'Is a sphere under this line, or only noise? A decision rule picks one side and balances both kinds of error.',
      status: 'available',
    },
    {
      lesson: estimationLesson,
      navLabel: 'Estimation',
      tagline:
        'Judge an estimator by its repeated outputs and the curvature floor.',
      question:
        'How large is the sphere? Estimation reads one number from noisy lines and measures how tightly it can be pinned down.',
      status: 'available',
    },
    {
      lesson: wienerLesson,
      navLabel: 'Wiener filtering',
      tagline:
        'Every optimal linear filter sits at the bottom of an error bowl.',
      question: 'Which fixed filter recovers the cleanest line from the noise?',
      status: 'available',
    },
    {
      lesson: adaptiveLesson,
      navLabel: 'Adaptive filtering',
      tagline:
        'Roll down the error bowl one sample at a time as the signal changes.',
      question:
        'When the signal or the noise changes, how can a filter adjust on its own?',
      status: 'available',
    },
  ],
  labels: {
    allLessons: 'All lessons',
    unit: 'Topic',
    lessonIndexTitle: 'Five topics',
    assessmentEyebrow: 'Exam workbook',
    assessmentTitle: 'Real exam problems, solved step by step',
    assessmentDescription:
      'These exam and exercise problems apply the ideas from this topic directly. Read the statement and work it out on paper first, then reveal the solution one step at a time.',
    backToIndex: 'Back to the index',
    nextPrefix: 'Next:',
  },
  home: {
    intro:
      'Each line is one scan across a hidden sphere, lifted wherever the sphere lies underneath. On the left the scans are clean and the shape is plain to see. To the right the noise grows until the same sphere disappears into random wiggles. The five topics below work on that noisy side, where you decide whether a signal is present, measure its size, and build a filter to recover it.',
    start: 'Start with random processes',
    toIndex: 'See the five topics',
    unifyingSentence:
      'The five topics follow the questions in order, from describing the random source and deciding what is present to estimating unknown parameters and building filters that adapt.',
    workbookNote:
      'Each topic begins with interactive figures and ends with worked exam problems revealed one step at a time.',
  },
  footer: {
    description:
      'An interactive guide to detection, estimation, and filtering in statistical signal processing.',
    modulesLabel: 'Modules',
    principleLabel: 'Principle',
    principle:
      'Start from the concrete problem, manipulate the visual object directly, and introduce the equations once the geometry is clear.',
    bottomLine: 'Worlds Through Noise, an interactive signal processing guide.',
    creditPrefix: 'Made by',
    creditName: 'Elies',
  },
}
