import type { LessonRecord } from '@/domain/types.ts'

export const processesLesson: LessonRecord = {
  route: 'processes',
  ordinal: '01',
  title: 'Random processes',
  thesis:
    'A random signal is not a wiggly line. It is a machine that deals wiggly lines, and everything in this course is a question about the machine.',
  intro: [
    'Every later topic — detection, estimation, Wiener filtering, LMS — manipulates the same three objects: the ensemble behind one trace, the autocorrelation $r_x(m)$, and the correlation matrix $\\mathbf{R}_x$. This lesson makes those three objects physical before anyone asks you to compute with them.',
    'If you can slice an ensemble, slide a copy of a signal past itself, and walk on a power terrain, Topic 1 stops being definitions and becomes furniture. P4 then moves the same objects to complex signals, which is where the later topics live.',
  ],
  modules: [
    {
      id: 'P1',
      title: 'One trace hides an ensemble',
      question: 'What exactly is random about a random process?',
      trap: 'The notation $x(n)$ looks like one signal — a single wiggle — so “stationary” sounds like a property of the wiggle you see. It cannot be: the notation is hiding a second argument. The full name of the object is $x(n, S)$, and until you ask what $S$ is, nothing about it is random at all.',
      object:
        'So here is a picture that gives $S$ a body: an infinite library and a rule. $S$ is the outcome of a chance experiment — you walk in blindfolded and pull one book off the shelf. The draw $S_1$ might be Don Quixote and $S_2$ Moby-Dick. $n$ is a page number. The rule $x(n, S)$ returns a number: “count how many times the letter e appears on page $n$ of book $S$.” The random process is the library plus the rule. The trace on your screen is one book’s worth of answers — chance acted exactly once, at the moment the book was pulled.',
      action:
        'With that picture, the figure below becomes an instrument with two dials, and the whole module is learning to turn one dial at a time. Fix the book: read it page after page and you get $x(n, S_1)$ — a fixed list of numbers, called a realization. Nothing about it is random anymore. Fix the page instead, say $n_0 = 30$: each book gives its own answer, so “the count on page 30 of a randomly pulled book” is a scalar random variable $x(30, S)$, and the histogram in the figure is its distribution, built from the actual values. Then run the test that defines this module: take the histogram at page 30, take it again at page 60, and compare. Stationary (in the wide sense the course uses) means every page gives the same center and the same width, and the link between two pages depends only on how far apart they are. The burst process fails this visibly: its middle pages are loud and its edges quiet, so the two histograms disagree, and no single book read alone could have told you.',
      payoff:
        'Once you have turned both dials yourself, the definitions have nothing left to hide. One rule gives four objects, chosen by which dials you fix: both → a plain number. Only $S$ → a realization. Only $n$ → a random variable. Neither → the process itself. $E\\{x(n_0)\\}$ and $\\sigma^2(n_0)$ stop being formulas: they are the center and the width of the page-$n_0$ histogram — one pair of numbers per page. Stationarity ($m_x(n) = m_x$, $r_x(n{+}m, n) = r_x(m)$) is the statement that these numbers are the same for every page, so one page is as good as another. Ergodicity is a separate and stronger claim: reading ONE book cover to cover gives the same averages as polling the whole library at one page — and it is the only reason we can measure anything from a single recording.',
      equations: [
        {
          sentence:
            'Every object of the course is one of four readings of the same two-input rule.',
          latex:
            '\\begin{array}{ll} x(n_0, S_k) & \\text{both fixed: a number} \\\\ x(n, S_k) & S \\text{ fixed: a realization} \\\\ x(n_0, S) & n \\text{ fixed: a random variable} \\\\ \\{x(n, S)\\} & \\text{neither: the process} \\end{array}',
          caption:
            '“Realización” and “variable aleatoria” in the slides are dial positions, not new concepts.',
        },
        {
          sentence:
            'A process is stationary (in the wide sense) when its first and second moments do not care where the time origin is.',
          latex:
            'm_X(n) = m_X, \\qquad r_X(n+m,\\,n) = E\\{x(n+m)\\,x^*(n)\\} = r_X(m)',
          caption:
            'The course says “PAE” for these processes. Everything from Topic 4 onward assumes them.',
        },
        {
          sentence:
            'Ergodicity lets a time average along one realization stand in for the ensemble average.',
          latex:
            '\\lim_{N\\to\\infty} \\frac{1}{2N+1} \\sum_{n=-N}^{N} x(n) = m_X',
          caption:
            'Assumed in practice whenever only one realization was ever recorded.',
        },
      ],
      prediction: {
        question:
          'The amplitude-burst process has a flat-looking mean. Is it stationary?',
        answer:
          'No. Slide the slice into the burst: the histogram widens, so $\\sigma^2(n)$ depends on $n$. Stationarity is about the slices, not about the mean alone.',
      },
      transfer:
        'Record a hundred speakers saying the same word. Fixing the speaker gives one waveform — a realization. Fixing sample $n_0 = 500$ (mid-vowel) and drawing speakers at random gives the scalar random variable $x(n_0, S)$. Speech is processed in short frames: say precisely which assumption fails on whole sentences and is rescued frame by frame.',
      examRefs: [
        'Topic 1 slides: /f/→/u/ phoneme transition as a non-stationary power profile',
      ],
    },
    {
      id: 'P2',
      title: 'Autocorrelation is self-resemblance under a shift',
      question: 'What does $r_x(m)$ actually measure?',
      trap: 'The autocorrelation is defined as $r_x(m) = E\\{x(n{+}m)\\,x^*(n)\\}$: an average of the signal multiplied by its own value from $m$ samples earlier (the star is a complex conjugate. For real signals ignore it). Read as a formula, it feels like bookkeeping — two time indices to keep straight and a symmetry to recite. What it measures is far simpler than what it says.',
      object:
        'Picture the signal and a transparent copy of it on a slider. Slide the copy $m$ samples to the side, lay it over the original, multiply the samples that overlap, and average the products. That average is one number, and it is the autocorrelation at lag $m$. It comes out large when the signal still resembles itself after the shift, and near zero when the shift has destroyed all resemblance. In one word: $r_x(m)$ measures memory.',
      action:
        'The figure below performs exactly this multiplication and averaging on a real generated signal. Drag the lag $m$, with the slider or on the lower-left plot, and watch the amber copy slide. The average of the overlap products is one number, $\\hat{r}_x(m)$, the highlighted stem among the lags plotted underneath. Then try all three signals and watch memory die at three different speeds: for white noise all resemblance is gone at the first shift. For filtered noise it fades over a few lags. For the tone in noise it never dies: it oscillates forever.',
      payoff:
        'After a few drags, the properties you were asked to memorize become things you have seen. $r_x(0)$ is the power, because at zero shift a signal overlaps itself perfectly. No lag can beat $r_x(0)$, because nothing overlaps better than no shift. And the power spectral density is the same information asked in the language of frequency: a wide, slowly-fading $r_x$ means a narrow spectrum, a spiky $r_x$ means a flat one. The Fourier pair is a change of language, not new content.',
      equations: [
        {
          sentence:
            'Power spectral density: the autocorrelation, re-expressed by frequency. The area under it is the power.',
          latex:
            'S_X(f) = \\sum_{k=-\\infty}^{+\\infty} r_X(k)\\, e^{-j2\\pi f k}, \\qquad P_X = r_X(0) = \\int_{-1/2}^{1/2} S_X(f)\\,df',
        },
        {
          sentence:
            'Filtering a stationary process reshapes its spectrum with the filter magnitude as a mask.',
          latex: 'S_Y(f) = |H(f)|^2\\, S_X(f), \\qquad m_y = m_x H(0)',
          caption:
            'The output stays stationary. Each frequency’s power is multiplied by $|H(f)|^2$, so the total power can change too.',
        },
      ],
      prediction: {
        question:
          'For a pure complex tone $A e^{j\\varphi} e^{j2\\pi f_0 n}$ with random phase, what does $r_x(m)$ look like?',
        answer:
          '$r_x(m) = |A|^2 e^{j2\\pi f_0 m}$: constant magnitude forever. A tone never forgets itself. Its spectrum is a single spike at $f_0$.',
      },
      transfer:
        'A prediction filter can only exploit memory. Read from an autocorrelation plot how many lags of memory are available, and say what happens to predictability when $r_x(m) = P_x\\,\\delta(m)$.',
      examRefs: [
        'Topic 1 slides, p. 63, Examples 1–3: correlation of white noise, a tone, and tone + noise (the $\\mathbf{R}_x = |A|^2\\mathbf{s}\\mathbf{s}^H + \\sigma^2\\mathbf{I}$ workhorse)',
      ],
    },
    {
      id: 'P3',
      title: 'The correlation matrix is a terrain',
      question:
        'Why do eigenvectors of $\\mathbf{R}_x$ keep deciding the answer to design problems?',
      trap: 'Stack a few consecutive samples of the process into a vector $\\mathbf{x}$ and average the outer product: $\\mathbf{R}_x = E\\{\\mathbf{x}\\mathbf{x}^H\\}$ is the correlation matrix (the $H$ means conjugate transpose). On paper it is a table of numbers, and the instruction “find the eigenvector of the covariance,” which exam after exam turns out to need, looks like a trick someone pulls out of a hat. The table is the wrong picture.',
      object:
        'Here is the right one: a landscape. Take a filter with two taps, $\\mathbf{h} = [h_0, h_1]^T$, feed it the process, and measure the output power. The result, $P_y = \\mathbf{h}^H\\mathbf{R}_x\\mathbf{h}$, assigns a height to every point of the $(h_0, h_1)$ plane. The curves of equal power are ellipses. The eigenvectors of $\\mathbf{R}_x$ are the axes of those ellipses, and each eigenvalue is how steeply the power grows along its axis. $\\mathbf{R}_x$ is not a table — it is this terrain, and every design problem in the course is a walk on it.',
      action:
        'Walk it in the figure. Untick the constraint box, drag $\\mathbf{h}$ across the plane and read the honestly computed power. Then tick the box again to stay on the unit circle $\\|\\mathbf{h}\\| = 1$ and go around it. Two arrows now leave $\\mathbf{h}$. One is $\\nabla f$, the gradient of the power, normal to the ellipse through $\\mathbf{h}$. The other is $\\nabla g$, the gradient of the constraint, normal to the circle. While they point in different directions the ellipse crosses the circle, so a small step along the tangent still changes the power. They line up only at $\\pm\\mathbf{u}_{\\max}$ and $\\pm\\mathbf{u}_{\\min}$, where the ellipse just touches the circle. Notice what you just did: you solved the constrained optimization “maximize $\\mathbf{h}^H\\mathbf{R}_x\\mathbf{h}$ subject to $\\|\\mathbf{h}\\| = 1$” with your hands. The answer is the principal eigenvector, and the height there is the largest eigenvalue, $\\lambda_{\\max}$. Then switch to the colored-noise codeword and look for the best direction again.',
      payoff:
        'Once you have found the loudest direction by walking, the exam classic — design the filter that maximizes SNR for a tone in white noise — stops being a Lagrange-multiplier ritual. A tone $A e^{j\\phi} e^{j2\\pi f_0 n}$ with random phase $\\phi$, whose $Q$ phase-free samples $e^{j2\\pi f_0 n}$ form the vector $\\mathbf{s}$, plus white noise of power $\\sigma^2$, gives $\\mathbf{R}_x = |A|^2\\mathbf{s}\\mathbf{s}^H + \\sigma^2\\mathbf{I}$: a terrain whose steepest direction IS $\\mathbf{s}$. So the best unit-norm filter is $\\mathbf{s}/\\sqrt{Q}$, the tone’s own shape, and every other eigen-direction sits at the flat noise floor $\\sigma^2$. The codeword problem is the same walk on the terrain of $\\mathbf{C}^{-1}$, where loud and quiet trade places: the detector sees $\\mathbf{a}$ best along the eigenvector of $\\mathbf{C}$ with the least noise. Keep this terrain: it returns as the error bowl of Topic 4 and the convergence landscape of Topic 5.',
      equations: [
        {
          sentence:
            'Filter output power is a quadratic form: a height on the terrain over filter space.',
          latex:
            'P_y = E\\,|\\mathbf{h}^H\\mathbf{x}(n)|^2 = \\mathbf{h}^H \\mathbf{R}_x \\mathbf{h} = \\sum_{i} \\lambda_i\\, |z_i|^2,\\quad z_i = \\mathbf{u}_i^H\\mathbf{h}',
          caption:
            'In the eigenvector basis the terrain has no cross-terms: each direction contributes independently.',
        },
        {
          sentence:
            'At a constrained maximum the two gradients are parallel, and for a quadratic form on the unit circle that is the eigenvector equation.',
          latex:
            'L(\\mathbf{h};\\gamma) = \\mathbf{h}^H\\mathbf{R}_x\\mathbf{h} - \\gamma\\,(\\mathbf{h}^H\\mathbf{h} - 1), \\qquad \\nabla_{\\mathbf{h}^*} L = \\mathbf{R}_x\\mathbf{h} - \\gamma\\mathbf{h} = \\mathbf{0} \\;\\Longrightarrow\\; \\mathbf{R}_x\\mathbf{h} = \\gamma\\mathbf{h}',
          caption:
            'Multiplying by $\\mathbf{h}^H$ gives $\\gamma = \\mathbf{h}^H\\mathbf{R}_x\\mathbf{h}$: the multiplier is the output power itself, so the maximum takes the largest eigenvalue. The slides write $+\\gamma$, which only changes its sign. P4 explains the derivative with respect to $\\mathbf{h}^*$.',
        },
        {
          sentence:
            'The unit-norm filter with maximum output power is the principal eigenvector.',
          latex:
            '\\max_{\\|\\mathbf{h}\\|=1} \\mathbf{h}^H \\mathbf{R}_x \\mathbf{h} = \\lambda_{max},\\qquad \\mathbf{h}_{opt} = \\mathbf{u}_{max}',
        },
        {
          sentence:
            'For a codeword difference in colored noise the matrix is the inverse covariance, so the best direction is the quietest one.',
          latex:
            'L(\\mathbf{a};\\gamma) = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a} - \\gamma\\,(\\mathbf{a}^T\\mathbf{a} - 1) \\;\\Longrightarrow\\; \\mathbf{C}^{-1}\\mathbf{a}_{opt} = \\gamma\\,\\mathbf{a}_{opt}, \\qquad \\mathbf{a}_{opt} = \\mathbf{u}_{max}(\\mathbf{C}^{-1}) = \\mathbf{u}_{min}(\\mathbf{C}), \\qquad d_M^2 = \\frac{1}{\\lambda_{min}(\\mathbf{C})}',
          caption:
            '$\\mathbf{C} = \\mathbf{U}\\boldsymbol{\\Lambda}\\mathbf{U}^T$ and $\\mathbf{C}^{-1} = \\mathbf{U}\\boldsymbol{\\Lambda}^{-1}\\mathbf{U}^T$ share their eigenvectors, and each eigenvalue is inverted. This is Midterm Oct 2025, Ex. 1(g–h).',
        },
      ],
      prediction: {
        question:
          'For white noise, $\\mathbf{R}_x = \\sigma^2\\mathbf{I}$. What does the terrain look like, and which unit filter is best?',
        answer:
          'A perfectly round bowl: circles instead of ellipses. Every unit filter gives the same power $\\sigma^2$ — there is no preferred direction to exploit.',
      },
      transfer:
        'Pulse design (Topic 2, radar): to maximize detection SNR in colored noise, the pulse must be the eigenvector of $\\mathbf{C}_w$ with the smallest eigenvalue. Restate that as a fact about walking this terrain for $\\mathbf{C}_w$ instead of $\\mathbf{R}_x$.',
      examRefs: [
        'Midterm Oct 2025, Ex. 1(g–h): Lagrangian for the codeword in colored noise, $\\mathbf{u}_{\\min}(\\mathbf{C})$',
        'Slides T1, pp. 76–78: optimization with constraints, tangency and the Lagrangian',
        'Topic 1 final exercise: max-SNR FIR filter for a noisy tone',
      ],
    },
    {
      id: 'P4',
      title: 'Complex noise has no preferred angle',
      question:
        'What does $\\mathcal{CN}$ promise about a complex variable, and why are costs differentiated with respect to $\\mathbf{a}^*$?',
      trap: 'Receivers and radars hand you complex samples $z = u + jv$, and two habits from real numbers break. The first is to describe zero-mean noise by its power $\\sigma_z^2 = E\\{|z|^2\\}$ alone, as if that fixed the distribution: two Gaussian clouds with the same power can behave differently as soon as an unknown phase turns them. The second is to minimize a cost such as $|z|^2$ by taking its ordinary derivative. It has none: the ratio $\\Delta z^*/\\Delta z$ is $+1$ for a step along the real axis and $-1$ for a step along the imaginary one.',
      object:
        'A complex random variable is a cloud of points in the plane, and its real part is the shadow of that cloud on the horizontal axis. Multiplying by $e^{j\\phi}$ turns the cloud rigidly. If the cloud is elongated, the shadow widens and narrows as it turns. If it is round, the shadow never changes. Round means two things at once: the real and the imaginary part have the same variance, $\\sigma_z^2/2$ each, and they are uncorrelated. One number checks both, the pseudo-variance $E\\{z^2\\} = (\\sigma_u^2 - \\sigma_v^2) + j\\,2\\rho_{uv}\\sigma_u\\sigma_v$, with no conjugate inside. A zero-mean Gaussian $z$ has circular symmetry when $E\\{z^2\\} = 0$.',
      action:
        'In the figure, turn the elongated cloud with $\\phi$ and watch the histogram of the real part and its variance go up and down, while the total power stays at 1. Now press the circular button and turn it again: the variance of the real part is $1/2$ at every angle. Then break the symmetry one condition at a time. Keep equal variances but add correlation, and the shadow changes with the angle again.',
      payoff:
        'This is what the symbol $\\mathcal{CN}(m, \\sigma^2)$ promises, and it explains two things you will meet later. The real part of circular noise carries exactly half of the power, which is where the 2 in the $\\mathrm{SNR}_y$ of D3 comes from. And an unknown phase does not change the noise at all, so a detector that does not know the phase loses nothing on the noise side. The same plane settles the derivative. A cost is a real height over the plane, so its slope is two real numbers, $\\partial f/\\partial u$ and $\\partial f/\\partial v$. The derivative with respect to $z^*$ packs them into one complex number that points uphill and is zero exactly when both are zero. In practice, treat $\\mathbf{a}$ and $\\mathbf{a}^*$ as independent variables and set the derivative with respect to $\\mathbf{a}^*$ to zero. Applied to the Lagrangian of P3 it gives $\\mathbf{R}_x\\mathbf{h} = \\gamma\\mathbf{h}$. Applied to the error power of W1 it gives the normal equations $\\mathbf{R}_x\\mathbf{h} = \\mathbf{r}_{xd}$.',
      equations: [
        {
          sentence:
            'The density of a circular complex Gaussian vector has no factor one half in its exponent.',
          latex:
            '\\mathbf{x} \\sim \\mathcal{CN}(\\mathbf{m}, \\mathbf{C}): \\quad f_X(\\mathbf{x}) = \\frac{1}{\\pi^N \\det(\\mathbf{C})}\\, \\exp\\!\\left(-(\\mathbf{x}-\\mathbf{m})^H\\mathbf{C}^{-1}(\\mathbf{x}-\\mathbf{m})\\right)',
          caption:
            'The real density is $\\frac{1}{\\sqrt{(2\\pi)^N \\det(\\mathbf{C})}} \\exp\\!\\left(-\\tfrac{1}{2}(\\mathbf{x}-\\mathbf{m})^T\\mathbf{C}^{-1}(\\mathbf{x}-\\mathbf{m})\\right)$. For one variable, multiply two real Gaussians of variance $\\sigma^2/2$: the $\\tfrac{1}{2}$ of each exponent cancels against the 2 in $\\sigma^2/2$.',
        },
        {
          sentence:
            'The real part of a circular complex Gaussian is a real Gaussian with half the variance, whatever the phase.',
          latex:
            'z \\sim \\mathcal{CN}(m, \\sigma^2) \\;\\Longrightarrow\\; \\mathrm{Re}\\{z\\} \\sim \\mathcal{N}\\!\\left(\\mathrm{Re}\\{m\\},\\ \\tfrac{\\sigma^2}{2}\\right), \\qquad e^{j\\phi}z \\sim \\mathcal{CN}(e^{j\\phi}m, \\sigma^2)',
          caption:
            'Without circular symmetry, $\\mathrm{Var}(\\mathrm{Re}\\{e^{j\\phi}z\\}) = \\tfrac{1}{2}\\sigma_z^2 + \\tfrac{1}{2}\\mathrm{Re}\\{e^{j2\\phi}E\\{z^2\\}\\}$ for zero-mean $z$: the curve in the figure, which oscillates twice per turn.',
        },
        {
          sentence:
            'To find the minimum of a real cost, differentiate with respect to the conjugate, treating $\\mathbf{a}$ as a constant.',
          latex:
            '\\frac{\\partial f}{\\partial z^*} = \\frac{1}{2}\\left(\\frac{\\partial f}{\\partial u} + j\\,\\frac{\\partial f}{\\partial v}\\right), \\qquad \\frac{\\partial(\\mathbf{a}^H\\mathbf{x})}{\\partial\\mathbf{a}^*} = \\mathbf{x}, \\qquad \\frac{\\partial(\\mathbf{x}^H\\mathbf{a})}{\\partial\\mathbf{a}^*} = \\mathbf{0}, \\qquad \\frac{\\partial(\\mathbf{a}^H\\mathbf{R}\\mathbf{a})}{\\partial\\mathbf{a}^*} = \\mathbf{R}\\mathbf{a}, \\qquad \\frac{\\partial(\\mathbf{a}^H\\mathbf{a})}{\\partial\\mathbf{a}^*} = \\mathbf{a}',
          caption:
            'These are the rules printed on page 2 of the exam formula sheet. With real vectors the last two become $2\\mathbf{R}\\mathbf{a}$ (for symmetric $\\mathbf{R}$) and $2\\mathbf{a}$, because there $\\mathbf{a}$ appears twice. Differentiating with respect to $\\mathbf{a}$ finds the same points, but leaves everything conjugated.',
        },
      ],
      prediction: {
        question:
          'Two zero-mean Gaussian variables have power 1. One is circular, and the other is purely real ($v = 0$). You multiply both by $e^{j90°}$. What is the variance of each real part now?',
        answer:
          'Still $1/2$ for the circular one: it has no preferred angle. For the purely real one it drops from $1$ to $0$, because all its power has turned into the imaginary part.',
      },
      transfer:
        'Slides T1, p. 26: for $X \\sim \\mathcal{CN}(m_X, \\sigma_X^2)$, find the distributions of $Y = \\mathrm{Re}[X]$ and $Z = X + X^*$. Picture the shadow first, then note that $Z = 2Y$ doubles the mean and multiplies the variance by 4, which gives $\\mathcal{N}(2\\,\\mathrm{Re}\\{m_X\\}, 2\\sigma_X^2)$.',
      examRefs: [
        'Slides T1, pp. 22–26: complex random variables and their moments',
        'Slides T1, p. 33: complex Gaussian vector with circular symmetry',
        'Slides T1, pp. 66–74: derivatives with respect to complex vectors',
        'Exam formula sheet: $\\mathcal{CN}$ density, $\\mathrm{Re}\\{z\\}$, and the derivative rules',
      ],
    },
  ],
  workedProblems: [
    {
      id: 'wp-sinusoid-predictor',
      source: 'Exercise collection, Topics 4 and 5 (Feb 2026), Ex. 4.8',
      title: 'A sinusoid that predicts itself',
      why: 'Topic 1 never gets its own exam problem — its moves open the others. This exercise runs both P1 and P2: an ensemble average over the random phase gives the exact $r_x(m)$, then a single recorded realization has to reproduce it by time averages, and you watch the biased estimator fall short.',
      statement: [
        {
          kind: 'text',
          content: 'Consider the stochastic process consisting of the sinusoid',
        },
        {
          kind: 'math',
          content:
            'x(n) = \\sqrt{2}\\cos\\!\\left(\\tfrac{\\pi}{2}n + \\varphi\\right)',
        },
        {
          kind: 'text',
          content:
            'where the phase $\\varphi$ is a random variable uniformly distributed in $[-\\pi, \\pi)$.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Give the expression of the autocorrelation $r_x(m)$ of the process. Starting from the orthogonality principle, derive the equations of the optimal linear predictor of order 2 and solve them for the predictor coefficients.',
          steps: [
            {
              title: 'Average over the phase, not over time',
              body: 'The only random thing here is $\\varphi$, so the expectation is an average over the phase deck. Expand the product of cosines. The term carrying $2\\varphi$ averages to zero over a full uniform circle.',
              latex:
                '\\begin{aligned} r_x(m) &= E\\{x(n+m)\\,x(n)\\} = \\cos\\!\\left(\\tfrac{\\pi}{2}m\\right) + \\underbrace{E\\left\\{\\cos\\!\\left(\\tfrac{\\pi}{2}(2n+m) + 2\\varphi\\right)\\right\\}}_{=\\,0} \\\\[2pt] &= \\cos\\!\\left(\\tfrac{\\pi}{2}m\\right) \\end{aligned}',
              note: 'No $n$ survives — the phase average makes the process stationary, exactly the P1 move.',
            },
            {
              title: 'Impose orthogonality of the error to the data',
              body: 'The order-2 predictor is $\\hat{x}(n) = a_1 x(n-1) + a_2 x(n-2)$. The optimal error $e(n) = x(n) - \\hat{x}(n)$ must be orthogonal to every sample the predictor is allowed to use.',
              latex:
                'E\\{e(n)\\,x(n-k)\\} = 0,\\; k=1,2 \\;\\Longrightarrow\\; \\begin{bmatrix} r_x(0) & r_x(1) \\\\ r_x(1) & r_x(0) \\end{bmatrix} \\begin{bmatrix} a_1 \\\\ a_2 \\end{bmatrix} = \\begin{bmatrix} r_x(1) \\\\ r_x(2) \\end{bmatrix}',
            },
            {
              title: 'Insert the three lags and solve',
              body: 'From step 1: $r_x(0) = 1$, $r_x(1) = \\cos(\\pi/2) = 0$, $r_x(2) = \\cos(\\pi) = -1$. The matrix is diagonal, so the system falls apart into two scalar equations.',
              latex:
                '\\begin{bmatrix} 1 & 0 \\\\ 0 & 1 \\end{bmatrix} \\begin{bmatrix} a_1 \\\\ a_2 \\end{bmatrix} = \\begin{bmatrix} 0 \\\\ -1 \\end{bmatrix} \\;\\Longrightarrow\\; a_1 = 0,\\quad a_2 = -1',
            },
          ],
          answer: {
            sentence:
              'The optimal order-2 predictor is $\\hat{x}(n) = -x(n-2)$: the tone never forgets itself, and two samples back it is exactly its own negative.',
            latex: 'a_1 = 0, \\qquad a_2 = -1',
          },
        },
        {
          label: 'b',
          prompt:
            'Now take the realization of the process with phase $\\varphi = 0$. With $N = 8$, sketch $x(n)$ for $n = 0, \\dots, N-1$ and use the picture to explain the coefficient values found in part (a).',
          steps: [
            {
              title: 'List the eight samples',
              body: 'With $\\varphi = 0$, $x(n) = \\sqrt{2}\\cos(\\pi n / 2)$ cycles with period 4.',
              latex:
                'x(n) = \\sqrt{2},\\; 0,\\; -\\sqrt{2},\\; 0,\\; \\sqrt{2},\\; 0,\\; -\\sqrt{2},\\; 0 \\qquad (n = 0,\\dots,7)',
            },
            {
              title: 'Read the predictor off the picture',
              body: 'Every sample is minus the sample two steps before: $x(n) = -x(n-2)$ holds exactly, for every $n$. The sample one step before is useless (it sits on a zero crossing when the current sample peaks), which is why $a_1 = 0$.',
            },
          ],
          answer: {
            sentence:
              'The coefficients just restate the period-4 structure of the wave: $a_2 = -1$ copies the sample from half a period ago with a sign flip, and the prediction error is exactly zero.',
          },
        },
        {
          label: 'c',
          prompt:
            'Determine the predictor coefficients using the biased estimator of the autocorrelation on this realization. Compare the results for $N = 8$ and $N = 4$ against part (a). What happens as $N \\to \\infty$, and why?',
          steps: [
            {
              title: 'Estimate the lags with the biased formula',
              body: 'The biased estimator always divides by $N$, even though only $N - m$ products exist at lag $m$. On the record $\\sqrt{2}, 0, -\\sqrt{2}, 0, \\dots$ the lag-1 products are all zero, and each nonzero lag-2 product equals $-2$.',
              latex:
                '\\hat{r}_x(m) = \\frac{1}{N} \\sum_{n=0}^{N-1-m} x(n)\\,x(n+m): \\qquad \\hat{r}_x(0) = 1, \\quad \\hat{r}_x(1) = 0, \\quad \\hat{r}_x(2) = \\begin{cases} -\\tfrac{6}{8} = -\\tfrac{3}{4} & N = 8 \\\\[2pt] -\\tfrac{2}{4} = -\\tfrac{1}{2} & N = 4 \\end{cases}',
            },
            {
              title: 'Solve the same normal equations with the estimates',
              body: 'The estimated matrix is still diagonal with $\\hat{r}_x(0) = 1$, so $a_2 = \\hat{r}_x(2)$.',
              latex:
                'N = 8: \\; a_1 = 0,\\; a_2 = -\\tfrac{3}{4} \\qquad\\quad N = 4: \\; a_1 = 0,\\; a_2 = -\\tfrac{1}{2}',
            },
            {
              title: 'Let the record grow',
              body: 'At lag $m$ the biased estimator misses exactly $m$ products but still divides by $N$, so it multiplies the true lag by $(N-m)/N$. As $N \\to \\infty$ that triangular taper flattens out and $a_2 \\to -1$: the time average converges to the ensemble answer of part (a) — ergodicity at work.',
            },
          ],
          answer: {
            sentence:
              'The biased estimate multiplies the lag-2 correlation by $(N-2)/N$, which is $1/2$ at $N=4$ and $3/4$ at $N=8$, and the predictor inherits the shrinkage. Only as $N \\to \\infty$ does $a_2$ reach $-1$.',
            latex:
              'a_2 = -\\tfrac{1}{2} \\;(N{=}4), \\qquad a_2 = -\\tfrac{3}{4} \\;(N{=}8), \\qquad a_2 \\to -1 \\;(N \\to \\infty)',
          },
        },
        {
          label: 'd',
          prompt:
            'Repeat part (c) with $N = 8$ for the unbiased estimator. Compare the resulting coefficients. Why does the biased estimator do worse here?',
          steps: [
            {
              title: 'Divide by the number of products actually summed',
              body: 'The unbiased estimator divides each lag by $N - m$ instead of $N$, removing the triangular taper.',
              latex:
                '\\hat{r}_x^{u}(m) = \\frac{1}{N-m} \\sum_{n=0}^{N-1-m} x(n)\\,x(n+m): \\qquad \\hat{r}_x^{u}(0) = 1, \\quad \\hat{r}_x^{u}(1) = 0, \\quad \\hat{r}_x^{u}(2) = -\\tfrac{6}{6} = -1',
            },
            {
              title: 'Solve and compare',
              body: 'The normal equations now reproduce the exact lags of part (a), so the coefficients come out exact: $a_1 = 0$, $a_2 = -1$. The biased estimator does worse on this signal because its taper $(N-m)/N$ systematically underestimates long-lag memory, pulling the predictor toward doing nothing.',
            },
          ],
          answer: {
            sentence:
              'The unbiased estimate recovers $a_1 = 0$, $a_2 = -1$ exactly at $N = 8$. The biased version loses because its built-in triangular window shrinks exactly the lag the predictor needs.',
            latex: 'a_1 = 0, \\qquad a_2 = -1',
          },
        },
      ],
    },
    {
      id: 'wp-tone-noise',
      source: 'Exercise collection, Topics 4 and 5 (Feb 2026), Ex. 4.9',
      title: 'Tone in noise: the workhorse autocorrelation',
      why: 'This is the $r_x(m) = P\\cos(\\omega_1 m) + \\sigma_w^2\\,\\delta(m)$ object that P2 builds and P3 walks on. Part (d) uses the same eigen-argument as the Oct 2025 midterm (Detection workbook, part h), where the best codeword difference is the eigenvector of the noise covariance with the smallest eigenvalue.',
      statement: [
        {
          kind: 'text',
          content:
            'A signal $x(n)$ consists of a sinusoid of power $P$, frequency $\\omega_1$ and phase uniformly distributed in $[0, 2\\pi)$, immersed in white noise of power $\\sigma_w^2$.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt: 'Find the exact autocorrelation of $x(n)$.',
          steps: [
            {
              title: 'Autocorrelation of the tone alone',
              body: 'A sinusoid of power $P$ has amplitude $\\sqrt{2P}$. The same phase-averaging as in Ex. 4.8 kills the $2\\varphi$ term and leaves a cosine in the lag.',
              latex:
                'r_s(m) = E\\left\\{\\sqrt{2P}\\cos(\\omega_1(n{+}m) + \\varphi)\\cdot\\sqrt{2P}\\cos(\\omega_1 n + \\varphi)\\right\\} = P\\cos(\\omega_1 m)',
            },
            {
              title: 'Independent parts add their autocorrelations',
              body: 'The statement leaves it implicit, but the solution needs tone and noise independent and zero-mean, so cross terms vanish and the white noise contributes only at zero lag.',
              latex:
                'r_x(m) = r_s(m) + r_w(m) = P\\cos(\\omega_1 m) + \\sigma_w^2\\,\\delta(m)',
              note: 'Memorize the shape: an everlasting cosine floor plus a spike of noise power at $m = 0$.',
            },
          ],
          answer: {
            sentence:
              'The tone never forgets itself. The noise forgets instantly.',
            latex: 'r_x(m) = P\\cos(\\omega_1 m) + \\sigma_w^2\\,\\delta(m)',
          },
        },
        {
          label: 'b',
          prompt:
            'Determine the coefficients of the optimal order-2 predictor as functions of $\\omega_1$ and $\\sigma_w^2$.',
          steps: [
            {
              title: 'Fill the normal equations with the lags',
              body: 'The predictor $\\hat{x}(n) = h_0 x(n-1) + h_1 x(n-2)$ needs $r_x(0) = P + \\sigma_w^2$, $r_x(1) = P\\cos\\omega_1$, $r_x(2) = P\\cos 2\\omega_1$.',
              latex:
                '\\begin{bmatrix} P + \\sigma_w^2 & P\\cos\\omega_1 \\\\ P\\cos\\omega_1 & P + \\sigma_w^2 \\end{bmatrix} \\begin{bmatrix} h_0 \\\\ h_1 \\end{bmatrix} = \\begin{bmatrix} P\\cos\\omega_1 \\\\ P\\cos 2\\omega_1 \\end{bmatrix}',
            },
            {
              title: 'Solve the 2×2 system (Cramer)',
              body: 'Divide each determinant by $\\Delta = (P+\\sigma_w^2)^2 - (P\\cos\\omega_1)^2$.',
              latex:
                'h_0 = \\frac{P\\cos\\omega_1\\left[(P + \\sigma_w^2) - P\\cos 2\\omega_1\\right]}{(P+\\sigma_w^2)^2 - (P\\cos\\omega_1)^2}, \\qquad h_1 = \\frac{(P + \\sigma_w^2)P\\cos 2\\omega_1 - (P\\cos\\omega_1)^2}{(P+\\sigma_w^2)^2 - (P\\cos\\omega_1)^2}',
              note: 'Sanity check the knobs: as $\\sigma_w^2 \\to \\infty$ both coefficients go to zero, so the predictor stops trusting the data. On the way $h_1$ can change sign, so the shrinking is not monotone.',
            },
          ],
          answer: {
            sentence:
              'The coefficients above interpolate between “trust the cosine memory” and “do nothing” as the noise power dials up.',
          },
        },
        {
          label: 'c',
          prompt:
            'Assuming no noise, determine the coefficient values and the prediction error power.',
          steps: [
            {
              title: 'Set the noise to zero and simplify',
              body: 'With $\\sigma_w^2 = 0$ the fractions collapse under $1 - \\cos 2\\omega_1 = 2\\sin^2\\omega_1$ and $\\cos 2\\omega_1 - \\cos^2\\omega_1 = -\\sin^2\\omega_1$.',
              latex: 'h_0 = 2\\cos\\omega_1, \\qquad h_1 = -1',
            },
            {
              title: 'Recognize the exact recursion',
              body: 'These are the coefficients of the trigonometric identity $\\cos(\\omega_1 n) = 2\\cos\\omega_1 \\cos(\\omega_1(n{-}1)) - \\cos(\\omega_1(n{-}2))$: a clean sinusoid satisfies the recursion exactly, so the predictor makes no error at all.',
              latex: 'E_{\\min} = r_x(0) - h_0 r_x(1) - h_1 r_x(2) = 0',
            },
          ],
          answer: {
            sentence:
              'A noiseless sinusoid is perfectly predictable from two past samples — all its randomness was in the phase, and two samples pin the phase down.',
            latex:
              'h_0 = 2\\cos\\omega_1, \\qquad h_1 = -1, \\qquad E_{\\min} = 0',
          },
        },
        {
          label: 'd',
          prompt:
            'Show that the noise power $\\sigma_w^2$ is the smallest eigenvalue of the correlation matrix of size $M \\geq 3$.',
          steps: [
            {
              title: 'Split the matrix into tone plus noise floor',
              body: 'A real sinusoid is two complex exponentials, so for $0 < \\omega_1 < \\pi$ its correlation matrix $\\mathbf{R}_s$ has rank 2 for any size $M \\geq 2$: only two directions in signal space are ever occupied by the tone.',
              latex:
                '\\mathbf{R}_x = \\mathbf{R}_s + \\sigma_w^2 \\mathbf{I}, \\qquad \\operatorname{rank}(\\mathbf{R}_s) = 2',
            },
            {
              title: 'Shift the eigenvalues by the noise floor',
              body: 'Adding $\\sigma_w^2 \\mathbf{I}$ shifts every eigenvalue of $\\mathbf{R}_s$ up by $\\sigma_w^2$ without touching the eigenvectors. For $M \\geq 3$, $\\mathbf{R}_s$ has at least $M - 2$ zero eigenvalues, and $\\mathbf{R}_s$ is positive semidefinite so the other two shifted eigenvalues sit above the floor.',
              latex:
                '\\lambda_i(\\mathbf{R}_x) = \\lambda_i(\\mathbf{R}_s) + \\sigma_w^2 \\;\\Longrightarrow\\; \\lambda_{\\min}(\\mathbf{R}_x) = \\sigma_w^2 \\quad (M \\geq 3)',
              note: 'This is the P3 terrain in words: outside the two tone directions, the landscape is a flat noise floor of height $\\sigma_w^2$.',
            },
          ],
          answer: {
            sentence:
              'For $M \\geq 3$ the smallest eigenvalue of $\\mathbf{R}_x$ equals the noise power, with eigenvectors spanning every direction the tone does not occupy — the fact the eigen-design exam questions cash in.',
            latex: '\\lambda_{\\min}(\\mathbf{R}_x) = \\sigma_w^2',
          },
        },
      ],
    },
  ],
}
