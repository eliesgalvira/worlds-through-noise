import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Logo } from '@/components/Logo.tsx'
import { ScanPlate } from '@/components/cover/ScanPlate.tsx'
import { Button } from '@/components/ui/button.tsx'
import { courseLessonEntries } from '@/course/catalog.ts'
import { currentCourse } from '@/course/current-course.ts'

/**
 * The cover: the wordmark as its title, the slogan, a short introduction
 * read off one drawing, and the index of the lessons. It is a way in, not
 * a lesson, so it asks nothing and holds nothing to move.
 */
function HomePage() {
  const { home, labels, manifest } = currentCourse
  const first = courseLessonEntries[0]

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <section className="pb-10 pt-7 lg:pt-10">
        <p className="font-mono text-xs uppercase leading-5 tracking-[0.18em] text-muted-foreground">
          {manifest.eyebrow}
        </p>
        <h1 className="mt-4 lg:mt-5">
          <Logo className="block h-auto w-full" />
        </h1>

        <div className="mt-5 grid gap-6 squat:grid-cols-2 squat:items-center lg:mt-9 lg:grid-cols-12 lg:items-center lg:gap-x-6">
          <div className="min-w-0 squat:col-start-2 squat:row-start-1 lg:col-span-7 lg:col-start-6 lg:row-start-1">
            <ScanPlate />
          </div>

          <div className="min-w-0 squat:col-start-1 squat:row-start-1 lg:col-span-5 lg:col-start-1 lg:row-start-1">
            <p className="text-balance font-serif text-[clamp(1.5rem,7vw,1.6875rem)] leading-[1.2] text-foreground sm:text-4xl sm:leading-[1.15] squat:text-[1.6875rem] squat:leading-[1.2] lg:text-[clamp(1.75rem,2.85vw,2.25rem)] lg:leading-[1.14]">
              {manifest.slogan.map((clause, index) => (
                <span key={clause} className="block">
                  {index > 0 ? ' ' : null}
                  {clause}
                </span>
              ))}
            </p>
            <p className="mt-4 max-w-[34rem] text-[1.0625rem] leading-[1.75] text-muted-foreground lg:text-lg lg:leading-[1.75]">
              {home.intro}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              {first !== undefined ? (
                <Button asChild>
                  <Link to={`/${first.lesson.route}`}>
                    {home.start}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              ) : null}
              <a
                href="#topics"
                className="rounded-sm text-sm font-medium text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {home.toIndex}
              </a>
            </div>
          </div>
        </div>
      </section>

      <section
        id="topics"
        aria-labelledby="topics-title"
        className="scroll-mt-16 border-t border-border pb-4 pt-12 lg:pt-16"
      >
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-x-6">
          <div className="lg:sticky lg:top-24 lg:col-span-4 lg:pt-5">
            <h2
              id="topics-title"
              className="font-serif text-3xl font-semibold text-foreground"
            >
              {labels.lessonIndexTitle}
            </h2>
            <p className="mt-3 max-w-[26rem] text-[0.9375rem] leading-[1.7] text-muted-foreground">
              {home.unifyingSentence}
            </p>
            <p className="mt-5 max-w-[26rem] text-sm leading-[1.7] text-muted-foreground">
              {home.workbookNote}
            </p>
          </div>

          <ol className="border-y border-border lg:col-span-8">
            {courseLessonEntries.map((entry, index) => {
              const { lesson } = entry
              return (
                <li
                  key={lesson.route}
                  className="border-t border-border first:border-t-0"
                >
                  <Link
                    to={`/${lesson.route}`}
                    className="group -mx-2 grid grid-cols-[2.5rem_minmax(0,1fr)_1.5rem] items-baseline gap-x-3 rounded-sm px-2 py-5 transition-colors hover:bg-card/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:-mx-3 lg:grid-cols-[4rem_minmax(0,1fr)_2rem] lg:gap-x-5 lg:px-3 lg:py-6"
                  >
                    <span className="font-mono text-sm text-accent-ink">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <h3 className="font-serif text-2xl leading-tight text-foreground transition-colors group-hover:text-primary lg:text-[1.75rem]">
                        {entry.navLabel}
                      </h3>
                      <p className="mt-1 leading-[1.6] text-muted-foreground">
                        {entry.question}
                      </p>
                      <p className="mt-2 font-mono text-xs text-muted-foreground">
                        {lesson.modules.length} figures,{' '}
                        {lesson.workedProblems.length} exam problems
                      </p>
                    </div>
                    <ArrowRight
                      className="h-5 w-5 self-center text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary lg:justify-self-end"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              )
            })}
          </ol>
        </div>
      </section>
    </div>
  )
}

export { HomePage }
