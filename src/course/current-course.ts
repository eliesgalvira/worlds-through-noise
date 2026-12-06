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
      tagline:
        'The machine behind the trace: ensembles, memory, $\\mathbf{R}_x$.',
      question:
        'What is one of these lines? A single draw from a machine that could have dealt any of the others.',
      status: 'available',
    },
    {
      lesson: detectionLesson,
      navLabel: 'Detection',
      tagline: 'Spend a false-alarm budget where evidence is strongest.',
      question:
        'Is there a sphere under this line, or only noise? A rule decides, and owns both of its mistakes.',
      status: 'available',
    },
    {
      lesson: estimationLesson,
      navLabel: 'Estimation',
      tagline: 'Judge the machine by its cloud. Curvature sets the floor.',
      question:
        'How big is the sphere? One number read from noisy lines, and how far to trust it.',
      status: 'available',
    },
    {
      lesson: wienerLesson,
      navLabel: 'Wiener filtering',
      tagline: 'Every optimal filter is the bottom of the same bowl.',
      question: 'Which fixed filter gives the cleanest line back?',
      status: 'available',
    },
    {
      lesson: adaptiveLesson,
      navLabel: 'Adaptive filtering',
      tagline: 'Roll the ball down the bowl, then price the fog.',
      question: 'And when the noise changes, how does the filter keep up?',
      status: 'available',
    },
  ],
  labels: {
    allLessons: 'All lessons',
    unit: 'Topic',
    lessonIndexTitle: 'Five topics',
    assessmentEyebrow: 'Exam workbook',
    assessmentTitle: 'Real problems, worked one move at a time',
    assessmentDescription:
      'These are real recent exam and collection problems, chosen because each one runs the moves this topic just taught. Read the statement, solve on paper, and only then walk the solution — each step is revealed one at a time, so you can stop the moment you see where it goes.',
    backToIndex: 'Back to the index',
    nextPrefix: 'Next:',
  },
  home: {
    intro:
      'Nobody drew this sphere. Every line is one scan, lifted wherever the sphere lies under it. On the left the scans are clean and the sphere is plain to see. To the right the noise grows, and the same sphere gets harder to make out. That right-hand side is the whole subject: decide whether something is there, measure it, and build the filter that brings it back.',
    start: 'Start with random processes',
    toIndex: 'See the five topics',
    unifyingSentence:
      'In the order the questions arise: describe the random machine, decide which machine dealt the data, estimate the dial it was set to, then build, and finally adapt, the filter that undoes it.',
    workbookNote:
      'Every topic opens with figures you move by hand and ends with real exam problems, solved one step at a time.',
  },
  footer: {
    description:
      'An interactive textbook for detection, estimation and filtering in statistical signal processing.',
    modulesLabel: 'Modules',
    principleLabel: 'Principle',
    principle:
      'Start with the human problem. Manipulate the phenomenon. Reveal the mathematics only after intuition exists.',
    bottomLine: 'Worlds Through Noise. A public-science explainer.',
    creditPrefix: 'Made by',
    creditName: 'Elies',
  },
}
