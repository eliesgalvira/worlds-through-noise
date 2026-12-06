import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Logo } from '@/components/Logo.tsx'
import { HomeScreenFigure } from '@/components/figures/HomeScreenFigure.tsx'
import { courseLessonEntries } from '@/course/catalog.ts'
import { currentCourse } from '@/course/current-course.ts'

function HomePage() {
  const { home, labels, manifest } = currentCourse

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <section className="pb-12 pt-10 lg:pt-16">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          {manifest.eyebrow}
        </p>

        <div className="mt-5">
          <Logo className="text-[clamp(0.95rem,4.3vw,3.25rem)]" />
        </div>
        <p className="mt-4 max-w-2xl font-serif text-lg leading-7 text-muted-foreground">
          {manifest.slogan}
        </p>

        <h1 className="mt-8 max-w-3xl font-serif text-2xl leading-snug text-foreground md:text-[2rem]">
          {home.question}
        </h1>
        <div className="mt-5 max-w-4xl">
          <HomeScreenFigure />
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {home.hint}
          </p>
        </div>
      </section>

      <section className="border-t border-border py-12">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-serif text-3xl font-semibold text-foreground">
            {labels.lessonIndexTitle}
          </h2>
          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            {home.unifyingSentence}
          </p>
        </div>

        <ol className="mt-8 border-y border-border">
          {courseLessonEntries.map((entry, index) => {
            const { lesson } = entry
            const number = String(index + 1).padStart(2, '0')
            return (
              <li
                key={lesson.route}
                className="border-t border-border first:border-t-0"
              >
                <Link
                  to={`/${lesson.route}`}
                  className="group grid grid-cols-[2.5rem_minmax(0,1fr)_1.5rem] items-baseline gap-x-3 py-5 transition-colors hover:bg-card/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:grid-cols-[4rem_minmax(0,1fr)_2rem] md:gap-x-5 md:py-6"
                >
                  <span className="font-mono text-sm text-accent-ink">
                    {number}
                  </span>
                  <div>
                    <h3 className="font-serif text-2xl text-foreground transition-colors group-hover:text-primary">
                      {entry.navLabel}
                    </h3>
                    <p className="mt-1 text-muted-foreground">
                      {entry.question}
                    </p>
                    <p className="mt-2 font-mono text-xs text-muted-foreground">
                      {lesson.modules.length} figures,{' '}
                      {lesson.workedProblems.length} exam problems worked step
                      by step
                    </p>
                  </div>
                  <ArrowRight
                    className="h-5 w-5 self-center text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary md:justify-self-end"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            )
          })}
        </ol>
        <p className="mt-6 max-w-3xl text-sm leading-6 text-muted-foreground">
          {home.workbookNote}
        </p>
      </section>
    </div>
  )
}

export { HomePage }
