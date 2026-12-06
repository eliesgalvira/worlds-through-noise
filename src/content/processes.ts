import type { LessonRecord } from '@/domain/types.ts'

export const processesLesson: LessonRecord = {
  route: 'processes',
  ordinal: '01',
  title: 'Random processes',
  thesis:
    'A random process is the source that generates noisy traces, and every quantity in signal processing describes that source rather than one trace alone.',
  intro: [
    'Suppose you record one noisy trace and want its mean, its power, and its memory. Because one trace is only a single draw, those quantities belong to the source behind it: the collection of all traces it could produce, the autocorrelation $r_x(m)$, and the correlation matrix $\\mathbf{R}_x$. Each figure below turns one of those objects into marks you can move.',
  ],
  modules: [
    {
      id: 'P1',
      title: 'One trace hides an ensemble',
      question: 'What exactly is random about a random process?',
      trap: 'The shorthand $x(n)$ looks like a single signal over time $n$, which makes a word like stationary sound like a property of one curve. In full, the object is $x(n, S)$, where $S$ is the hidden random outcome that chooses which signal you see.',
      object:
        'Picture a library of books where chance pulls one book $S$ off the shelf and $n$ is a page number. Each faint line in the figure is one book read across its pages, and the ink line is the book you hold. Cutting every book at the same page produces a column of dots on the right.',
      payoff:
        'Fixing both the book and the page picks out a single number, the black dot. Fixing only the book gives one complete curve, called a realization, while fixing only the page gives a column of dots, a random variable with mean $E\\{x(n_0)\\}$ and spread $\\sigma(n_0)$. A process is wide-sense stationary when the green law lines stay level across pages, meaning the mean is constant and correlations depend only on the gap between pages. Because 28 books only estimate that law, two stationary columns still wander within the green band, whereas the burst swells far outside it even with zero mean. In the third step, each book keeps its own level, so averaging along one book never matches the average down a column. A stationary process where one long realization does match the column average is called ergodic.',
      equations: [
        {
          sentence:
            'Fixing neither, one, or both inputs of $x(n, S)$ produces four distinct objects.',
          latex:
            '\\begin{array}{ll} x(n_0, S_k) & \\text{both fixed: a number} \\\\ x(n, S_k) & S \\text{ fixed: a realization} \\\\ x(n_0, S) & n \\text{ fixed: a random variable} \\\\ \\{x(n, S)\\} & \\text{neither: the process} \\end{array}',
          caption:
            'In the figure, these are the black dot, the ink line, one column of dots, and the whole library of books.',
        },
        {
          sentence:
            'A process is wide-sense stationary when its mean is constant and its autocorrelation depends only on the lag $m$.',
          latex:
            'm_X(n) = m_X, \\qquad r_X(n+m,\\,n) = E\\{x(n+m)\\,x^*(n)\\} = r_X(m)',
          caption:
            'On the plot, wide-sense stationarity means the green envelope of the spread stays flat across every page.',
        },
        {
          sentence:
            'Ergodicity means the time average along one long realization converges to the ensemble mean $m_X$.',
          latex:
            '\\lim_{N\\to\\infty} \\frac{1}{2N+1} \\sum_{n=-N}^{N} x(n) = m_X',
          caption:
            'The dashed ink line in the third step shows this average along your book. Engineers rely on ergodicity whenever only one recording is available.',
        },
      ],
      prediction: {
        question:
          'The burst has the same mean on every page, zero. Is it a stationary process?',
        options: [
          { label: 'Yes, its mean never moves', correct: false },
          { label: 'No, its spread depends on the page', correct: true },
        ],
        answer:
          'A stationary process must keep the same mean and the same spread on every page. Here the mean stays at zero everywhere, but the spread $\\sigma(n)$ swells around page 62, so the distribution of a column depends on the page $n$.',
      },
      transfer:
        'Record a hundred speakers saying the same word. Fixing the speaker gives one realization, while fixing sample $n_0 = 500$ across speakers gives the random variable $x(n_0, S)$. Because speech is processed in short frames, identify which assumption fails over a whole sentence and holds approximately within a frame.',
      examRefs: [
        'Topic 1 slides: /f/→/u/ phoneme transition as a non-stationary power profile',
      ],
    },
    {
      id: 'P2',
      title: 'Autocorrelation is self-resemblance under a shift',
      question: 'What does $r_x(m)$ measure?',
      trap: 'The autocorrelation $r_x(m) = E\\{x(n{+}m)\\,x^*(n)\\}$ averages the signal multiplied by a shifted copy of itself, where the star denotes the complex conjugate and disappears for real signals. Written as a formula, it reads like index bookkeeping rather than a physical quantity.',
      object:
        'In the figure, the blue stems are a short record and the rose stems are a copy you slide by $m$ samples. At each shift, the overlapping samples multiply pair by pair, and the black bars below show those products. Their average is the autocorrelation at lag $m$, which stays large while the signal still resembles its past and drops toward zero once that memory fades.',
      payoff:
        'Each blue stem on the lag plot divides the sum of pair products by the full record length $N$. At shift 0 every sample multiplies itself, giving the signal power as the tallest stem, and sliding left or right pairs the same samples so the stems are symmetric. Because fewer pairs overlap at larger shifts, dividing by $N$ tapers every lag by $(N - |m|)/N$, matching the dashed green triangle. Dividing by the pair count instead gives the green rings and removes the taper, yet the frequency panel reveals the cost: weighting the lags by a cosine produces the power spectral density, which stays nonnegative and integrates to the power only when the lags were divided by $N$. Slowly fading memory produces a narrow spectral peak, while memoryless white noise produces a flat spectrum.',
      equations: [
        {
          sentence:
            'On a finite record of $N$ samples, the biased lag estimate adds the pair products and divides by $N$.',
          latex:
            '\\hat{r}_x(m) = \\frac{1}{N}\\sum_{n=0}^{N-1-|m|} x(n+|m|)\\,x(n), \\qquad E\\{\\hat{r}_x(m)\\} = \\frac{N-|m|}{N}\\,r_x(m)',
          caption:
            'These are the blue stems of the lag plot for a real record. Dividing by $N - |m|$ gives the green rings, which remove the $(N - |m|)/N$ taper but can yield a negative spectrum.',
        },
        {
          sentence:
            'The power spectral density $S_X(f)$ reads the autocorrelation by frequency, and its area equals the total power.',
          latex:
            'S_X(f) = \\sum_{k=-\\infty}^{+\\infty} r_X(k)\\, e^{-j2\\pi f k}, \\qquad P_X = r_X(0) = \\int_{-1/2}^{1/2} S_X(f)\\,df',
          caption:
            'For a real signal, each pair of lags $\\pm k$ contributes $2\\,r_X(k)\\cos(2\\pi f k)$, the rose cosine drawn over the stems. Summing those terms across all lags draws the amber curve.',
        },
        {
          sentence:
            'Passing a stationary process through a linear filter multiplies its spectrum at every frequency by $|H(f)|^2$.',
          latex: 'S_Y(f) = |H(f)|^2\\, S_X(f), \\qquad m_y = m_x H(0)',
          caption:
            'The output remains stationary, and its total power changes according to the area left under $|H(f)|^2\\,S_X(f)$. The filtered noise in the last step is white noise shaped by such a filter.',
        },
      ],
      prediction: {
        question:
          'At shift 4 the copy lines up with the tone again, just as at shift 0. Is the stem at 4 as tall as the stem at 0?',
        options: [
          { label: 'Yes, the tone repeats every 4 samples', correct: false },
          {
            label: 'No, half as tall because 4 pairs are divided by 8',
            correct: true,
          },
        ],
        answer:
          'At shift 4 the tone matches itself completely, so all 4 overlapping pairs contribute and add up to 4. Because the stem divides that sum by the full record length $N = 8$, it reaches only half the height at shift 0. Dividing by the pair count instead gives $4/4 = 1$, which restores the true lag at the cost of relying on fewer pairs at large shifts.',
      },
      transfer:
        'A linear predictor can only exploit correlation across lags. Read how many lags of memory remain in an autocorrelation plot, and explain what happens to predictability when $r_x(m) = P_x\\,\\delta(m)$.',
      examRefs: [
        'Topic 1 slides, p. 63, Examples 1–3: correlation of white noise, a tone, and tone + noise (the $\\mathbf{R}_x = |A|^2\\mathbf{s}\\mathbf{s}^H + \\sigma^2\\mathbf{I}$ workhorse)',
      ],
    },
    {
      id: 'P3',
      title: 'The correlation matrix is a terrain',
      question:
        'A filter of fixed length listens to a tone in noise. Which weights make its output loudest, and how does $\\mathbf{R}_x$ determine them?',
      trap: 'Stacking consecutive samples into a vector $\\mathbf{x}$ gives the correlation matrix $\\mathbf{R}_x = E\\{\\mathbf{x}\\mathbf{x}^H\\}$, where $^H$ is the conjugate transpose. Reading $\\mathbf{R}_x$ as a grid of numbers makes the standard rule to pick an eigenvector feel arbitrary.',
      object:
        'Every point $\\mathbf{h} = [h_0, h_1]^T$ in the left panel is a two-tap filter whose output power defines a height over the plane. The blue rings connect filters of equal output power, so $\\mathbf{R}_x$ defines a terrain and designing a unit-length filter means walking the dashed circle to find its highest or lowest ground.',
      payoff:
        'The height on the plane is the quadratic form $P_y = \\mathbf{h}^H\\mathbf{R}_x\\mathbf{h}$, whose level curves are ellipses. Because doubling $\\mathbf{h}$ quadruples the output power in every direction, a meaningful maximum requires fixing the norm at $\\|\\mathbf{h}\\| = 1$. On the dashed circle, the rose arrow measures the gain from a small step along the circle, and it vanishes where the blue power gradient $\\nabla f = 2\\mathbf{R}_x\\mathbf{h}$ aligns with the grey constraint gradient $\\nabla g = 2\\mathbf{h}$. That alignment is the eigenvector equation $\\mathbf{R}_x\\mathbf{h} = \\gamma\\mathbf{h}$, which holds on the two perpendicular green axes. Each axis is an eigenvector and its height on the circle is its eigenvalue, so the loudest unit filter is $\\mathbf{u}_{\\max}$ with power $\\lambda_{\\max}$. For a codeword difference in colored noise, the same walk runs on $\\mathbf{C}^{-1}$, whose eigenvalues invert those of $\\mathbf{C}$, placing maximum separation along the quietest eigenvector $\\mathbf{u}_{\\min}(\\mathbf{C})$.',
      equations: [
        {
          sentence:
            'Filter output power is a quadratic form whose value is a height over the plane of filter weights.',
          latex:
            'P_y = E\\,|\\mathbf{h}^H\\mathbf{x}(n)|^2 = \\mathbf{h}^H \\mathbf{R}_x \\mathbf{h} = \\sum_{i} \\lambda_i\\, |z_i|^2,\\quad z_i = \\mathbf{u}_i^H\\mathbf{h}',
          caption:
            'Written in the eigenvector basis, the cross-terms vanish and each green axis contributes independently.',
        },
        {
          sentence:
            'At a constrained extreme on the unit circle, the power gradient and the constraint gradient are parallel, which yields the eigenvector equation.',
          latex:
            'L(\\mathbf{h};\\gamma) = \\mathbf{h}^H\\mathbf{R}_x\\mathbf{h} - \\gamma\\,(\\mathbf{h}^H\\mathbf{h} - 1), \\qquad \\nabla_{\\mathbf{h}^*} L = \\mathbf{R}_x\\mathbf{h} - \\gamma\\mathbf{h} = \\mathbf{0} \\;\\Longrightarrow\\; \\mathbf{R}_x\\mathbf{h} = \\gamma\\mathbf{h}',
          caption:
            'In the figure, the blue arrow is $\\nabla f$ and the grey arrow is $\\nabla g$, both carrying a factor of 2 for real weights. Multiplying by $\\mathbf{h}^H$ shows that the Lagrange multiplier $\\gamma$ equals the output power itself.',
        },
        {
          sentence:
            'The unit-norm filter with the largest output power is the principal eigenvector $\\mathbf{u}_{max}$.',
          latex:
            '\\max_{\\|\\mathbf{h}\\|=1} \\mathbf{h}^H \\mathbf{R}_x \\mathbf{h} = \\lambda_{max},\\qquad \\mathbf{h}_{opt} = \\mathbf{u}_{max}',
        },
        {
          sentence:
            'For a codeword difference in colored noise, maximizing distance uses $\\mathbf{C}^{-1}$ and selects the quietest noise axis.',
          latex:
            'L(\\mathbf{a};\\gamma) = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a} - \\gamma\\,(\\mathbf{a}^T\\mathbf{a} - 1) \\;\\Longrightarrow\\; \\mathbf{C}^{-1}\\mathbf{a}_{opt} = \\gamma\\,\\mathbf{a}_{opt}, \\qquad \\mathbf{a}_{opt} = \\mathbf{u}_{max}(\\mathbf{C}^{-1}) = \\mathbf{u}_{min}(\\mathbf{C}), \\qquad d_M^2 = \\frac{1}{\\lambda_{min}(\\mathbf{C})}',
          caption:
            'Because $\\mathbf{C}$ and $\\mathbf{C}^{-1}$ share their eigenvectors with inverted eigenvalues, the loudest direction of $\\mathbf{C}^{-1}$ is the quietest direction of $\\mathbf{C}$.',
        },
      ],
      prediction: {
        question:
          'Walk all the way around the circle. Is the loudest direction the only place where a small step along the circle changes nothing?',
        options: [
          { label: 'Yes, only at the highest point', correct: false },
          { label: 'No, the quietest direction does the same', correct: true },
        ],
        answer:
          'A small step along the circle changes nothing wherever the power gradient $\\nabla f = 2\\mathbf{R}_x\\mathbf{h}$ is parallel to the radial gradient $\\nabla g = 2\\mathbf{h}$. That eigenvector condition $\\mathbf{R}_x\\mathbf{h} = \\gamma\\mathbf{h}$ holds at both the bottom and the top of the walk, so comparing the heights $\\gamma$ separates the maximum from the minimum.',
      },
      transfer:
        'In colored-noise radar pulse design, maximizing detection SNR requires placing the pulse along the eigenvector of $\\mathbf{C}_w$ with the smallest eigenvalue. Describe that choice as a walk around the unit circle on the terrain of $\\mathbf{C}_w^{-1}$.',
      examRefs: [
        'Midterm Oct 2025, Ex. 1(g–h): Lagrangian for the codeword in colored noise, $\\mathbf{u}_{\\min}(\\mathbf{C})$',
        'Slides T1, pp. 76–78: optimization with constraints, tangency and the Lagrangian',
        'Topic 1 final exercise: max-SNR FIR filter for a noisy tone',
      ],
    },
    {
      id: 'P4',
      title: 'A complex variable is a cloud you can turn',
      question:
        'What does $\\mathcal{CN}$ guarantee about a complex variable, and why do we differentiate real costs with respect to $\\mathbf{a}^*$?',
      trap: 'Complex samples $z = u + jv$ break two habits from real signals. Knowing the total power $\\sigma_z^2 = E\\{|z|^2\\}$ alone leaves the shape of the noise unspecified, and a real cost such as $|z - c|^2$ has no ordinary complex derivative away from its minimum.',
      object:
        'In the left panel, each dot is one draw of $z$ in the complex plane, and the bars underneath count where its real part falls. Dragging the rose handle multiplies every draw by $e^{j\\phi}$, rotating the entire cloud rigidly by $\\phi$ while the right panel tracks how much power stays in the real part.',
      payoff:
        'As the cloud rotates, the blue curve on the right shows the power of the real part of $e^{j\\phi}z$. For zero-mean noise, that curve oscillates twice per full turn around $\\sigma_z^2/2$ with amplitude $|E\\{z^2\\}|/2$, where $E\\{z^2\\} = (\\sigma_u^2 - \\sigma_v^2) + j\\,2\\rho_{uv}\\sigma_u\\sigma_v$ is the pseudo-variance. The curve stays flat only when $E\\{z^2\\} = 0$, meaning the real and imaginary parts are uncorrelated and share the power equally at $\\sigma_z^2/2$ each. A zero-mean Gaussian with that round shape is circularly symmetric, written $\\mathcal{CN}(0, \\sigma^2)$, so an unknown phase leaves its noise statistics unchanged. In the final step, a real cost $f(z)$ defines a surface over the plane whose uphill slope has two real legs, the blue $\\partial f/\\partial u$ and the amber $\\partial f/\\partial v$. The conjugate derivative $\\partial f/\\partial z^*$ packs both legs into the green arrow, which vanishes only when both partial derivatives are zero, letting you differentiate with respect to $\\mathbf{a}^*$ while treating $\\mathbf{a}$ as constant.',
      equations: [
        {
          sentence:
            'The density of a circular complex Gaussian vector has no factor of one half in its exponent.',
          latex:
            '\\mathbf{x} \\sim \\mathcal{CN}(\\mathbf{m}, \\mathbf{C}): \\quad f_X(\\mathbf{x}) = \\frac{1}{\\pi^N \\det(\\mathbf{C})}\\, \\exp\\!\\left(-(\\mathbf{x}-\\mathbf{m})^H\\mathbf{C}^{-1}(\\mathbf{x}-\\mathbf{m})\\right)',
          caption:
            'For one variable, multiplying two real Gaussians of variance $\\sigma^2/2$ cancels the $\\tfrac{1}{2}$ in each exponent against the 2 in $\\sigma^2/2$.',
        },
        {
          sentence:
            'The real part of a circular complex Gaussian has half the total variance at every phase angle.',
          latex:
            'z \\sim \\mathcal{CN}(m, \\sigma^2) \\;\\Longrightarrow\\; \\mathrm{Re}\\{z\\} \\sim \\mathcal{N}\\!\\left(\\mathrm{Re}\\{m\\},\\ \\tfrac{\\sigma^2}{2}\\right), \\qquad e^{j\\phi}z \\sim \\mathcal{CN}(e^{j\\phi}m, \\sigma^2)',
          caption:
            'For a general zero-mean variable, $\\mathrm{Var}(\\mathrm{Re}\\{e^{j\\phi}z\\}) = \\tfrac{1}{2}\\sigma_z^2 + \\tfrac{1}{2}\\mathrm{Re}\\{e^{j2\\phi}E\\{z^2\\}\\}$, which draws the blue curve oscillating twice per turn.',
        },
        {
          sentence:
            'To minimize a real cost of a complex vector, differentiate with respect to the conjugate $\\mathbf{a}^*$ while holding $\\mathbf{a}$ fixed.',
          latex:
            '\\frac{\\partial f}{\\partial z^*} = \\frac{1}{2}\\left(\\frac{\\partial f}{\\partial u} + j\\,\\frac{\\partial f}{\\partial v}\\right), \\qquad \\frac{\\partial(\\mathbf{a}^H\\mathbf{x})}{\\partial\\mathbf{a}^*} = \\mathbf{x}, \\qquad \\frac{\\partial(\\mathbf{x}^H\\mathbf{a})}{\\partial\\mathbf{a}^*} = \\mathbf{0}, \\qquad \\frac{\\partial(\\mathbf{a}^H\\mathbf{R}\\mathbf{a})}{\\partial\\mathbf{a}^*} = \\mathbf{R}\\mathbf{a}, \\qquad \\frac{\\partial(\\mathbf{a}^H\\mathbf{a})}{\\partial\\mathbf{a}^*} = \\mathbf{a}',
          caption:
            'The first formula constructs the green arrow from the blue and amber legs in the final step. For real vectors, the last two rules gain a factor of 2 because $\\mathbf{a}$ appears twice.',
        },
      ],
      prediction: {
        question:
          'Now the cloud is round, with equal power in both parts and zero correlation. As you rotate it, what happens to the power of the real part?',
        options: [
          {
            label: 'It rises and falls, just like the real cloud',
            correct: false,
          },
          { label: 'It stays at one half at every angle', correct: true },
          { label: 'It drops to zero after a quarter turn', correct: false },
        ],
        answer:
          'A round cloud looks identical from every angle, so its shadow on the real axis keeps half of the total power, $\\sigma_z^2/2$, at every phase $\\phi$. That invariance is what $\\mathcal{CN}(0, \\sigma^2)$ guarantees, and the measured dots wobble slightly around one half only because the plot averages 260 finite draws.',
      },
      transfer:
        'For $X \\sim \\mathcal{CN}(m_X, \\sigma_X^2)$, find the distributions of $Y = \\mathrm{Re}[X]$ and $Z = X + X^*$. Read the shadow $Y$ off the round cloud first, then use $Z = 2Y$ to double the mean and quadruple the variance, giving $\\mathcal{N}(2\\,\\mathrm{Re}\\{m_X\\}, 2\\sigma_X^2)$.',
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
      why: 'Topic 1 never gets an exam problem of its own. Its moves open the others. This exercise runs both P1 and P2: an ensemble average over the random phase gives the exact $r_x(m)$, then a single recorded realization has to reproduce it by time averages, and you watch the estimate that divides by $N$ fall short.',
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
                '\\begin{aligned} r_x(m) &= E\\{x(n+m)\\,x(n)\\} \\\\[2pt] &= \\cos\\!\\left(\\tfrac{\\pi}{2}m\\right) + \\underbrace{E\\left\\{\\cos\\!\\left(\\tfrac{\\pi}{2}(2n+m) + 2\\varphi\\right)\\right\\}}_{=\\,0} \\\\[2pt] &= \\cos\\!\\left(\\tfrac{\\pi}{2}m\\right) \\end{aligned}',
              note: 'No $n$ survives: the phase average makes the process stationary, exactly the P1 move.',
            },
            {
              title: 'Impose orthogonality of the error to the data',
              body: 'The order-2 predictor is $\\hat{x}(n) = \\allowbreak {a_1 x(n-1)} + {a_2 x(n-2)}$. The optimal error $e(n) = x(n) - \\hat{x}(n)$ must be orthogonal to every sample the predictor is allowed to use.',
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
          after: ['a'],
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
          after: ['a'],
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
              body: 'At lag $m$ the biased estimator misses exactly $m$ products but still divides by $N$, so it multiplies the true lag by $(N-m)/N$. As $N \\to \\infty$ that triangular taper flattens out and $a_2 \\to -1$: the time average converges to the ensemble answer of part (a), which is ergodicity at work.',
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
            'Repeat the previous part with $N = 8$ for the unbiased estimator, deriving the corresponding equations and stating clearly the expression of the error power that is minimized. Compare the resulting coefficients. Why does the biased estimator do worse?',
          after: ['a', 'c'],
          steps: [
            {
              title: 'Divide by the number of products actually summed',
              body: 'The unbiased estimator divides each lag by $N - m$ instead of $N$, which removes the triangular taper.',
              latex:
                '\\hat{r}_x^{u}(m) = \\frac{1}{N-m} \\sum_{n=0}^{N-1-m} x(n)\\,x(n+m): \\qquad \\hat{r}_x^{u}(0) = 1, \\quad \\hat{r}_x^{u}(1) = 0, \\quad \\hat{r}_x^{u}(2) = -\\tfrac{6}{6} = -1',
            },
            {
              title: 'Write the error power that is minimized',
              body: 'With the true lags replaced by their estimates, the power of the prediction error $e(n) = x(n) - \\hat{x}(n)$ becomes a quadratic function of the two coefficients $a_1$ and $a_2$. Setting its two partial derivatives to zero gives the same normal equations as in part (a), now with the estimated lags.',
              latex:
                '\\hat{\\xi}(a_1, a_2) = \\hat{r}_x^{u}(0)\\,{(1 + a_1^2 + a_2^2)} - 2a_1\\,\\hat{r}_x^{u}(1)\\,{(1 - a_2)} - 2a_2\\,\\hat{r}_x^{u}(2) \\;\\Longrightarrow\\; \\begin{bmatrix} \\hat{r}_x^{u}(0) & \\hat{r}_x^{u}(1) \\\\ \\hat{r}_x^{u}(1) & \\hat{r}_x^{u}(0) \\end{bmatrix} \\begin{bmatrix} a_1 \\\\ a_2 \\end{bmatrix} = \\begin{bmatrix} \\hat{r}_x^{u}(1) \\\\ \\hat{r}_x^{u}(2) \\end{bmatrix}',
              note: 'With the three estimates above it reads $\\hat{\\xi} = 1 + a_1^2 + a_2^2 + 2a_2 = a_1^2 + (1 + a_2)^2$, which is zero at $a_1 = 0$, $a_2 = -1$.',
            },
            {
              title: 'Solve and compare',
              body: 'The normal equations now reproduce the exact lags of part (a), so the coefficients come out exact: $a_1 = 0$, $a_2 = -1$. The biased estimator does worse on this signal because its taper $(N-m)/N$ systematically underestimates the memory at long lags, which pulls the predictor toward doing nothing.',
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
          after: ['a'],
          steps: [
            {
              title: 'Fill the normal equations with the lags',
              body: 'The predictor $\\hat{x}(n) = \\allowbreak {h_0 x(n-1)} + {h_1 x(n-2)}$ needs $r_x(0) = P + \\sigma_w^2$, $r_x(1) = P\\cos\\omega_1$, $r_x(2) = P\\cos 2\\omega_1$.',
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
          after: ['a', 'b'],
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
              'A noiseless sinusoid is perfectly predictable from two past samples. All its randomness was in the phase, and two samples pin the phase down.',
            latex:
              'h_0 = 2\\cos\\omega_1, \\qquad h_1 = -1, \\qquad E_{\\min} = 0',
          },
        },
        {
          label: 'd',
          prompt:
            'Show that the noise power $\\sigma_w^2$ is the smallest eigenvalue of the correlation matrix of size $M \\geq 3$.',
          after: ['a'],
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
              'For $M \\geq 3$ the smallest eigenvalue of $\\mathbf{R}_x$ equals the noise power, with eigenvectors spanning every direction the tone does not occupy. The exam questions on eigen-design build on this fact.',
            latex: '\\lambda_{\\min}(\\mathbf{R}_x) = \\sigma_w^2',
          },
        },
      ],
    },
  ],
}
