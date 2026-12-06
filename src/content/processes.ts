import type { LessonRecord } from '@/domain/types.ts'

export const processesLesson: LessonRecord = {
  route: 'processes',
  ordinal: '01',
  title: 'Random processes',
  thesis:
    'A random signal is not a wiggly line. It is a machine that deals wiggly lines, and every later question is a question about the machine.',
  intro: [
    'You are handed one noisy trace and asked for its mean, its power and its memory. None of them belongs to the trace. They belong to the machine that dealt it, and the trace is one draw. Detection, estimation, Wiener filtering and adaptive filters all work with three objects of that machine: the ensemble behind one trace, the autocorrelation $r_x(m)$ and the correlation matrix $\\mathbf{R}_x$.',
    'This lesson makes the three physical before anyone asks you to compute with them. You will cut a library of books at one page, slide a copy of a signal past itself, and walk a circle on a terrain of output power. The last module moves the same objects to complex signals, which is where the later topics live.',
  ],
  modules: [
    {
      id: 'P1',
      title: 'One trace hides an ensemble',
      question: 'What exactly is random about a random process?',
      trap: 'The notation $x(n)$ looks like one signal, a single wiggle, so “stationary” sounds like a property of the wiggle you see. It cannot be one, because the notation hides a second argument. The full name of the object is $x(n, S)$, and until you ask what $S$ is, nothing about it is random at all.',
      object:
        'Give $S$ a body: a library and a rule. $S$ is the outcome of a chance experiment. You walk in blindfolded and pull one book off the shelf. $n$ is a page number, and the rule $x(n, S)$ returns a number for page $n$ of book $S$, say how many times the letter e appears on it. The random process is the library together with the rule. The trace on your screen is one book’s worth of answers, and chance acted exactly once, when the book was pulled. Reading along one book gives a row of numbers. Cutting every book at the same page gives a column.',
      payoff:
        'The figure has two dials, and each definition is a way of fixing them. Fix the book and the page and you hold a plain number, the black dot. Fix only the book and you hold a realization, the ink line. Fix only the page and you hold a random variable, a column of dots, whose mean $E\\{x(n_0)\\}$ and spread $\\sigma(n_0)$ are the centre and the half-width of that column. Fix neither and you hold the process. Stationary, in the wide sense used from here on, says that the green lines of the law stay level: every page has the same mean, and the link between two pages depends only on how far apart they are. The first step adds a caution. A column of 28 books only estimates its law, so two columns of one and the same law rarely agree, and a difference counts once it leaves the band that chance allows. The burst fails the test with a mean that never moved. The third step separates a further claim, ergodicity: that the average along one long book equals the average down a column. Books that each keep a level of their own are stationary and not ergodic. Ergodicity is what is assumed whenever a single recording is all there is.',
      equations: [
        {
          sentence:
            'One rule with two inputs gives four objects, depending on which inputs are fixed.',
          latex:
            '\\begin{array}{ll} x(n_0, S_k) & \\text{both fixed: a number} \\\\ x(n, S_k) & S \\text{ fixed: a realization} \\\\ x(n_0, S) & n \\text{ fixed: a random variable} \\\\ \\{x(n, S)\\} & \\text{neither: the process} \\end{array}',
          caption:
            'In the figure these are the black dot, the ink line, a column of dots and the whole library. “Realización” and “variable aleatoria” in the slides are dial positions, not new concepts.',
        },
        {
          sentence:
            'A process is stationary (in the wide sense) when its first and second moments do not care where the time origin is.',
          latex:
            'm_X(n) = m_X, \\qquad r_X(n+m,\\,n) = E\\{x(n+m)\\,x^*(n)\\} = r_X(m)',
          caption:
            'The slides write “PAE” for these processes. Everything from Topic 4 onward assumes them.',
        },
        {
          sentence:
            'Ergodicity lets a time average along one realization stand in for the ensemble average.',
          latex:
            '\\lim_{N\\to\\infty} \\frac{1}{2N+1} \\sum_{n=-N}^{N} x(n) = m_X',
          caption:
            'The dashed ink line of the third step is this average along one book. Assumed in practice whenever only one realization was ever recorded.',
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
          'A process is stationary when the law of a page does not depend on the page, its mean and its spread alike. Here the mean is zero everywhere, but the spread swells with the page, so $\\sigma^2(n)$ depends on $n$. Stationarity is a statement about the columns, and one book read alone could not have settled it.',
      },
      transfer:
        'Record a hundred speakers saying the same word. Fixing the speaker gives one waveform, a realization. Fixing sample $n_0 = 500$ (mid-vowel) and drawing speakers at random gives the scalar random variable $x(n_0, S)$. Speech is processed in short frames: say precisely which assumption fails on whole sentences and is rescued frame by frame.',
      examRefs: [
        'Topic 1 slides: /f/→/u/ phoneme transition as a non-stationary power profile',
      ],
    },
    {
      id: 'P2',
      title: 'Autocorrelation is self-resemblance under a shift',
      question: 'What does $r_x(m)$ actually measure?',
      trap: 'The autocorrelation is defined as $r_x(m) = E\\{x(n{+}m)\\,x^*(n)\\}$: an average of the signal multiplied by its own value from $m$ samples earlier. The star is a complex conjugate, and for real signals you can ignore it. Read as a formula it feels like bookkeeping, two time indices to keep straight and a symmetry to recite. What it measures is far simpler than what it says.',
      object:
        'Picture the record and a transparent copy of it on a slider. Slide the copy $m$ samples to one side, lay it over the original, multiply the samples that face each other, and average the products. That average is one number, the autocorrelation at lag $m$. It comes out large when the signal still resembles itself after the shift and near zero when the shift has destroyed the resemblance. In one word, $r_x(m)$ measures memory. A real record is finite, so the copy sticks out at both ends and fewer pairs face each other as the shift grows.',
      payoff:
        'Each stem of the lag plot is a sum of products divided by the length $N$ of the record. At shift 0 every sample faces itself, so that stem is the power of the record, and no other stem can be taller. The stems are the same on both sides of zero, because sliding the copy the other way pairs the same couples. Dividing by $N$ shrinks every lag by $(N - |m|)/N$, the dashed lines of the second step. Dividing by the number of pairs, the rings, removes that shrinkage, and the third step shows what it costs: only the stems divided by $N$ add up, frequency by frequency, to a curve that never goes below zero. That amber curve is the power spectral density of the record, the same information as the stems asked by frequency. Its area is the stem at shift 0, the power. A memory that fades slowly gives a narrow spectrum, and a memory that dies at once gives a flat one.',
      equations: [
        {
          sentence:
            'From one record of $N$ samples, a lag is estimated by adding the products of the pairs and dividing by $N$.',
          latex:
            '\\hat{r}_x(m) = \\frac{1}{N}\\sum_{n=0}^{N-1-|m|} x(n+|m|)\\,x(n), \\qquad E\\{\\hat{r}_x(m)\\} = \\frac{N-|m|}{N}\\,r_x(m)',
          caption:
            'These are the stems of the figure, for a real record. Dividing by $N - |m|$ instead gives the rings: the factor $(N-|m|)/N$ is gone, and so is the guarantee of a spectrum above zero.',
        },
        {
          sentence:
            'Power spectral density: the autocorrelation, read by frequency. The area under it is the power.',
          latex:
            'S_X(f) = \\sum_{k=-\\infty}^{+\\infty} r_X(k)\\, e^{-j2\\pi f k}, \\qquad P_X = r_X(0) = \\int_{-1/2}^{1/2} S_X(f)\\,df',
          caption:
            'For a real signal each pair of lags $\\pm k$ adds $2\\,r_X(k)\\cos(2\\pi f k)$, the rose cosine laid over the stems in the third step. The amber curve is this sum made from the stems of one record.',
        },
        {
          sentence:
            'Filtering a stationary process reshapes its spectrum with the filter magnitude as a mask.',
          latex: 'S_Y(f) = |H(f)|^2\\, S_X(f), \\qquad m_y = m_x H(0)',
          caption:
            'The output stays stationary. The power at each frequency is multiplied by $|H(f)|^2$, so the total power can change too. The filtered noise of the last step is white noise through such a mask.',
        },
      ],
      prediction: {
        question:
          'At shift 4 the copy is back in step with the tone, exactly as at shift 0. Is the stem at 4 as tall as the stem at 0?',
        options: [
          { label: 'Yes, the tone repeats exactly', correct: false },
          {
            label: 'No, half as tall: 4 pairs, still divided by 8',
            correct: true,
          },
        ],
        answer:
          'The tone has forgotten nothing. At shift 4 only four pairs face each other, their products add up to 4, and that sum is still divided by the 8 samples of the record. Dividing by the number of pairs instead gives $4/4 = 1$ and brings back the memory of the tone, which never fades. The estimate that divides by $N$ shrinks every lag by $(N - |m|)/N$. The one that divides by the pairs is exact here, but it leans on fewer and fewer products as the shift grows, and the next step shows what that costs.',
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
        'A filter of fixed length listens to a tone in noise. Which weights make its output loudest, and what in the matrix $\\mathbf{R}_x$ decides it?',
      trap: 'Stack a few consecutive samples of the process into a vector $\\mathbf{x}$ and average the outer product: $\\mathbf{R}_x = E\\{\\mathbf{x}\\mathbf{x}^H\\}$ is the correlation matrix, where the $H$ means conjugate transpose. On paper it is a table of numbers, and the instruction “find the eigenvector of the covariance”, which exam after exam turns out to need, looks like a trick pulled out of a hat. The table is the wrong picture.',
      object:
        'Here is a better one, a landscape. Take a filter with two weights, $\\mathbf{h} = [h_0, h_1]^T$, feed it the process and measure the power of its output. Every point of the $(h_0, h_1)$ plane gets a height, the output power of the filter that stands there. $\\mathbf{R}_x$ is that terrain, and a design problem is a walk on it in search of the highest ground or the lowest.',
      payoff:
        'The height is the quadratic form $P_y = \\mathbf{h}^H\\mathbf{R}_x\\mathbf{h}$, and its rings of equal power are ellipses. The first step shows why a design problem needs a constraint: doubling $\\mathbf{h}$ multiplies the height by 4 in every direction, so the length is fixed at $\\|\\mathbf{h}\\| = 1$ and only the direction is left to choose. On the circle the rose arrow is what one step along it would gain. It vanishes where the slope of the power, $\\nabla f = 2\\mathbf{R}_x\\mathbf{h}$, is parallel to the slope of the constraint, $\\nabla g = 2\\mathbf{h}$, and that is the eigenvector equation $\\mathbf{R}_x\\mathbf{h} = \\gamma\\mathbf{h}$. The green lines are the eigenvectors of $\\mathbf{R}_x$, the axes of the ellipses, and the height on each of them is its eigenvalue. So the unit filter of largest output power is $\\mathbf{u}_{\\max}$, its power is $\\lambda_{\\max}$, and the multiplier of the Lagrangian is that power. For a tone in white noise, $\\mathbf{R}_x = |A|^2\\mathbf{s}\\mathbf{s}^H + \\sigma^2\\mathbf{I}$, where $\\mathbf{s}$ holds the $Q$ samples $e^{j2\\pi f_0 n}$ of the tone: the loudest direction is the shape of the tone itself, $\\mathbf{s}/\\sqrt{Q}$, and every direction across it sits on the flat noise floor $\\sigma^2$. The third step runs the same walk on the terrain of $\\mathbf{C}^{-1}$, where loud and quiet trade places: two codewords stand furthest apart along the eigenvector of $\\mathbf{C}$ with the least noise. Keep this terrain. It returns as the error bowl of Topic 4 and as the surface an adaptive filter descends in Topic 5.',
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
            'In the figure the blue arrow is $\\nabla f$ and the grey one $\\nabla g$, drawn for real weights, where both carry a factor 2. Multiplying by $\\mathbf{h}^H$ gives $\\gamma = \\mathbf{h}^H\\mathbf{R}_x\\mathbf{h}$: the multiplier is the output power itself, so the maximum takes the largest eigenvalue. The slides write $+\\gamma$, which only changes its sign. P4 explains the derivative with respect to $\\mathbf{h}^*$.',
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
          'Walk the whole circle. Is the loudest direction the only place where a small step along the circle changes nothing?',
        options: [
          { label: 'Yes, only at the top', correct: false },
          { label: 'No, the quietest direction does it too', correct: true },
        ],
        answer:
          'A step along the circle changes nothing wherever the slope $\\nabla f = 2\\mathbf{R}_x\\mathbf{h}$ has no part along the circle, which means it is parallel to $\\nabla g = 2\\mathbf{h}$: $\\mathbf{R}_x\\mathbf{h} = \\gamma\\mathbf{h}$. That is the eigenvector equation, and it holds at the bottom of the walk as well as at the top. The condition finds every stationary direction. Which of them is the maximum is settled by comparing heights, and the height there is the multiplier itself, $\\gamma = \\mathbf{h}^T\\mathbf{R}_x\\mathbf{h}$.',
      },
      transfer:
        'Pulse design (Topic 2, radar): to maximize detection SNR in colored noise, the pulse must be the eigenvector of $\\mathbf{C}_w$ with the smallest eigenvalue. Restate that as a walk on the terrain of $\\mathbf{C}_w^{-1}$, as in the third step of the figure.',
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
        'What does $\\mathcal{CN}$ promise about a complex variable, and why are costs differentiated with respect to $\\mathbf{a}^*$?',
      trap: 'Receivers and radars hand you complex samples $z = u + jv$, and two habits from real numbers break. The first is to describe zero-mean noise by its power $\\sigma_z^2 = E\\{|z|^2\\}$ alone, as if one number said all there is to say. The second is to minimize a real cost such as $|z - c|^2$ the way one minimizes a function of a real variable, by setting its derivative to zero.',
      object:
        'A complex random variable is a cloud of points in the plane, one point per draw, and its real part is the shadow of that cloud on the horizontal axis. Multiplying by $e^{j\\phi}$ turns the whole cloud rigidly by the angle $\\phi$. An unknown phase in a receiver does exactly that to the noise, so the question is what a turn does to the shadow.',
      payoff:
        'The power of the real part of $e^{j\\phi}z$ is the blue curve of the figure. For a zero-mean $z$ it swings around one half of the power, twice per turn, by half the size of the pseudo-variance $E\\{z^2\\} = (\\sigma_u^2 - \\sigma_v^2) + j\\,2\\rho_{uv}\\sigma_u\\sigma_v$, which has no conjugate inside. The curve is flat only when that number is zero, and that takes two things at once: real and imaginary part with the same variance, $\\sigma_z^2/2$ each, and uncorrelated. A zero-mean Gaussian with $E\\{z^2\\} = 0$ has circular symmetry, and that is what the symbol $\\mathcal{CN}(m, \\sigma^2)$ promises. It explains two things you will meet later. The real part of circular noise carries exactly half of the power, which is where the 2 in the $\\mathrm{SNR}_y$ of D3 comes from. And an unknown phase does not change the noise at all, so a detector that does not know the phase loses nothing on the noise side. The last step settles the derivative on the same plane. A real cost is a height over the plane, so its slope has two parts, the blue leg $\\partial f/\\partial u$ and the amber leg $\\partial f/\\partial v$. The derivative with respect to $z^*$ packs them into one complex number, the green arrow, which points uphill and is zero exactly when both are zero. In practice, treat $\\mathbf{a}$ and $\\mathbf{a}^*$ as independent variables and set the derivative with respect to $\\mathbf{a}^*$ to zero. Applied to the Lagrangian of P3 it gives $\\mathbf{R}_x\\mathbf{h} = \\gamma\\mathbf{h}$. Applied to the error power of W1 it gives the normal equations $\\mathbf{R}_x\\mathbf{h} = \\mathbf{r}_{xd}$.',
      equations: [
        {
          sentence:
            'The density of a circular complex Gaussian vector has no factor one half in its exponent.',
          latex:
            '\\mathbf{x} \\sim \\mathcal{CN}(\\mathbf{m}, \\mathbf{C}): \\quad f_X(\\mathbf{x}) = \\frac{1}{\\pi^N \\det(\\mathbf{C})}\\, \\exp\\!\\left(-(\\mathbf{x}-\\mathbf{m})^H\\mathbf{C}^{-1}(\\mathbf{x}-\\mathbf{m})\\right)',
          caption:
            'The real density is $\\frac{1}{\\sqrt{(2\\pi)^N \\det(\\mathbf{C})}} \\allowbreak \\exp\\!\\left(-\\tfrac{1}{2}(\\mathbf{x}-\\mathbf{m})^T\\mathbf{C}^{-1}(\\mathbf{x}-\\mathbf{m})\\right)$. For one variable, multiply two real Gaussians of variance $\\sigma^2/2$: the $\\tfrac{1}{2}$ of each exponent cancels against the 2 in $\\sigma^2/2$.',
        },
        {
          sentence:
            'The real part of a circular complex Gaussian is a real Gaussian with half the variance, whatever the phase.',
          latex:
            'z \\sim \\mathcal{CN}(m, \\sigma^2) \\;\\Longrightarrow\\; \\mathrm{Re}\\{z\\} \\sim \\mathcal{N}\\!\\left(\\mathrm{Re}\\{m\\},\\ \\tfrac{\\sigma^2}{2}\\right), \\qquad e^{j\\phi}z \\sim \\mathcal{CN}(e^{j\\phi}m, \\sigma^2)',
          caption:
            'Without circular symmetry, $\\mathrm{Var}(\\mathrm{Re}\\{e^{j\\phi}z\\}) = \\tfrac{1}{2}\\sigma_z^2 + \\tfrac{1}{2}\\mathrm{Re}\\{e^{j2\\phi}E\\{z^2\\}\\}$ for zero-mean $z$: the blue curve of the figure, which oscillates twice per turn.',
        },
        {
          sentence:
            'To find the minimum of a real cost, differentiate with respect to the conjugate, treating $\\mathbf{a}$ as a constant.',
          latex:
            '\\frac{\\partial f}{\\partial z^*} = \\frac{1}{2}\\left(\\frac{\\partial f}{\\partial u} + j\\,\\frac{\\partial f}{\\partial v}\\right), \\qquad \\frac{\\partial(\\mathbf{a}^H\\mathbf{x})}{\\partial\\mathbf{a}^*} = \\mathbf{x}, \\qquad \\frac{\\partial(\\mathbf{x}^H\\mathbf{a})}{\\partial\\mathbf{a}^*} = \\mathbf{0}, \\qquad \\frac{\\partial(\\mathbf{a}^H\\mathbf{R}\\mathbf{a})}{\\partial\\mathbf{a}^*} = \\mathbf{R}\\mathbf{a}, \\qquad \\frac{\\partial(\\mathbf{a}^H\\mathbf{a})}{\\partial\\mathbf{a}^*} = \\mathbf{a}',
          caption:
            'The first rule is the green arrow of the last step, built from the blue and the amber leg. The others are the rules printed on page 2 of the exam formula sheet. With real vectors the last two become $2\\mathbf{R}\\mathbf{a}$ (for symmetric $\\mathbf{R}$) and $2\\mathbf{a}$, because there $\\mathbf{a}$ appears twice. Differentiating with respect to $\\mathbf{a}$ finds the same points, but leaves everything conjugated.',
        },
      ],
      prediction: {
        question:
          'Now the cloud is round: both parts have the same power and are uncorrelated. You turn it. What happens to the power of the real part?',
        options: [
          {
            label: 'It rises and falls, as for the real cloud',
            correct: false,
          },
          { label: 'It stays at one half at every angle', correct: true },
          { label: 'It drops to zero after a quarter turn', correct: false },
        ],
        answer:
          'A round cloud looks the same from every angle, so its shadow on the real axis never changes: the real part keeps half of the power, $\\sigma_z^2/2$, whatever the phase. This is what the symbol $\\mathcal{CN}(0, \\sigma^2)$ promises, and it is why an unknown phase costs nothing on the noise side. The measured value wobbles a little around one half because it comes from 260 draws.',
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
