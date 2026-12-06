import type { LessonRecord } from '@/domain/types.ts'

export const wienerLesson: LessonRecord = {
  route: 'wiener',
  ordinal: '04',
  title: 'Wiener filtering',
  thesis:
    'The Wiener filter is the bottom of a bowl. Everything else — normal equations, orthogonality, prediction, cancellation — is a way of describing where the bottom is.',
  intro: [
    'Topic 4 asks one question in four costumes: given an observed process $x(n)$ and a desired process $d(n)$, which fixed linear filter makes its output resemble $d(n)$ best in mean square? Identification, equalization, prediction and interference cancellation only differ in which wire carries which signal.',
    'What you need to own is the error surface: the power of what the filter misses, drawn as a height over all the filters you could choose. It is a bowl, and the best filter is its lowest point. Topic 5 will roll a ball down this exact bowl, so time spent feeling its shape pays twice.',
  ],
  modules: [
    {
      id: 'W1',
      title: 'The error bowl',
      question:
        'A filter has two weights and one job, to copy a target. Which way should the weights move, and what is left when no move helps?',
      trap: 'A filter listens to an input $x(n)$ and tries to copy a target $d(n)$ from the two latest samples, weighted and added: $y(n) = h_0\\,x(n) + h_1\\,x(n-1)$. What it misses is the error $e(n) = d(n) - y(n)$, and the score is the error power $\\xi = E\\{e^2(n)\\}$. A formula for the best weights exists. Memorized, it says nothing about why it is true.',
      object:
        'So hold the weights in your hand. Every pair $\\mathbf{h} = (h_0, h_1)$ is a point on a floor, with its own error power. Here the filter is learning an unknown system: the target is that system’s response to a probe signal, plus measurement noise. One instrument helps you, a red arrow whose two components are $E\\{x(n)\\,e(n)\\}$ and $E\\{x(n-1)\\,e(n)\\}$, what the error still has in common with each input.',
      payoff:
        'The arrow is $E\\{\\mathbf{x}e\\} = \\mathbf{r}_{xd} - \\mathbf{R}_x\\mathbf{h}$. Here $\\mathbf{r}_{xd} = E\\{\\mathbf{x}(n)\\,d(n)\\}$ is what the target shares with the inputs, and $\\mathbf{R}_x = E\\{\\mathbf{x}(n)\\,\\mathbf{x}^T(n)\\}$ is what the inputs share with each other. At the silent filter the arrow is $\\mathbf{r}_{xd}$ itself, which is why an unplugged system leaves it at zero and the descent never starts. Setting the arrow to zero gives the normal equations, $\\mathbf{R}_x\\mathbf{h}_{opt} = \\mathbf{r}_{xd}$, and says in the same breath that the best error is uncorrelated with every input, the orthogonality principle. They are one sentence in two notations. The side view adds Pythagoras: the error power is the floor $\\xi_{\\min}$ plus an excess that depends only on how far $\\mathbf{h}$ stands from the bottom.',
      equations: [
        {
          sentence:
            'The error power is a quadratic bowl over the filter plane, and its lowest point solves the normal equations.',
          latex:
            '\\xi(\\mathbf{h}) = P_d - \\mathbf{r}_{xd}^H\\mathbf{h} - \\mathbf{h}^H\\mathbf{r}_{xd} + \\mathbf{h}^H\\mathbf{R}_x\\mathbf{h}, \\qquad \\mathbf{R}_x\\,\\mathbf{h}_{opt} = \\mathbf{r}_{xd}',
          caption:
            'In the figure the rings are level curves of $\\xi(\\mathbf{h})$, and the red arrow is $\\mathbf{r}_{xd} - \\mathbf{R}_x\\mathbf{h}$, minus half the slope of the bowl. For real signals the two middle terms merge into $-2\\,\\mathbf{h}^T\\mathbf{r}_{xd}$.',
        },
        {
          sentence:
            'At the bottom the error is statistically orthogonal to every observation the filter can see.',
          latex:
            'E\\{\\mathbf{x}(n)\\, e^*_{opt}(n)\\} = \\mathbf{0}, \\qquad \\xi_{min} = P_d - \\mathbf{h}_{opt}^H\\mathbf{r}_{xd}',
          caption:
            'Off the bottom, $\\xi = \\xi_{\\min} + \\Delta\\mathbf{h}^H\\mathbf{R}_x\\Delta\\mathbf{h}$ with $\\Delta\\mathbf{h} = \\mathbf{h} - \\mathbf{h}_{opt}$. It is the triangle of the side view: the green leg is $\\sqrt{\\xi_{\\min}}$, the red leg is the square root of the excess, and the error $e$ is the hypotenuse.',
        },
        {
          sentence:
            'Identifying a system probed with white symbols: noise on the filter input shrinks the bottom toward the origin and does not turn it.',
          latex:
            '\\mathbf{h}_{opt} = \\frac{SNR}{SNR+1}\\,\\mathbf{c}, \\qquad \\xi_{min} = \\sigma_{w_d}^2 + \\frac{P_s\\,\\|\\mathbf{c}\\|^2}{SNR+1}, \\qquad SNR = \\frac{P_s}{\\sigma_{w_x}^2}',
          caption:
            'Here $\\mathbf{x} = \\mathbf{s} + \\mathbf{w}_x$ and $d = \\mathbf{c}^H\\mathbf{s} + w_d$. Without input noise $\\mathbf{h}_{opt} = \\mathbf{c}$ whatever the color of $s(n)$. With a colored probe and input noise, the bottom also leaves the line through $\\mathbf{c}$.',
        },
      ],
      prediction: {
        question: 'When the arrow has vanished, is the error gone too?',
        options: [
          { label: 'Yes, the right weights remove all of it', correct: false },
          { label: 'No, part of it stays out of reach', correct: true },
        ],
        answer:
          'What is left at the bottom is the part of $d(n)$ that shares nothing with $x(n)$ or $x(n-1)$, here the measurement noise on the target. It stands at $90^\\circ$ on the plane of the inputs, and no pair of weights can shorten it. The arrow vanishes exactly when the error has only that part left.',
      },
      transfer:
        'System identification is an exam staple: $\\mathbf{x} = \\mathbf{s} + \\mathbf{w}_x$ and $d = \\mathbf{c}^H\\mathbf{s} + w_d$ with white $s(n)$ give $\\mathbf{h}_{opt} = \\frac{SNR}{SNR+1}\\,\\mathbf{c}$. Locate that answer in the third step of the figure: compare, choose the white probe, raise the input noise, and check that the bottom slides along the line to $\\mathbf{c}$ without turning. Then say what changes if $s(n)$ is not white.',
      examRefs: [
        'Slides T4 Example 1: identification, $\\mathbf{h}_{opt} = \\frac{SNR}{SNR+1}\\mathbf{c}$',
        'Slides T4, orthogonality principle: $E\\{\\mathbf{x}(n)e_{opt}^*(n)\\} = \\mathbf{0}$ and the error orthogonal to the signal plane',
      ],
    },
    {
      id: 'W2',
      title: 'One knob against the jackhammer',
      question:
        'A second microphone hears the jackhammer. How much of it should you subtract, and is the quietest result the cleanest one?',
      trap: 'A concert hall with roadwork outside. Microphone 1 records the music you want plus the jackhammer you do not: $x(n) = s(n) + w(n)$. Microphone 2 sits by the window and hears the jackhammer plus a leak of the music, $y(n) = \\alpha\\,s(n) + w(n)$, where the number $\\alpha$ between 0 and 1 says how much music leaks in. Music and jackhammer are uncorrelated, and each has power 1.',
      object:
        'The canceller is a single knob, a gain $h$: the output is microphone 1 minus $h$ times microphone 2, $z(n) = x(n) - h\\,y(n)$. The design rule is the rule of the bowl, choose the $h$ that makes the output power $E\\{z^2(n)\\}$ smallest. A recent final exam built its whole filtering exercise on this one knob.',
      payoff:
        'Write the output as $z(n) = A\\,s(n) + B\\,w(n)$. The knob sets both gains at once, $A = 1 - h\\alpha$ and $B = 1 - h$. Music and jackhammer are uncorrelated, so their powers add: the grey band is $A^2$, the red band is $B^2$, and the curve on top is $P_z = A^2 + B^2$, a slice of the Wiener bowl in one dimension. Its bottom is where the two slopes cancel, not where the red band closes, and the two places coincide only when the reference is clean. That is the design rule the exam asks for: put the second microphone where it hears the jackhammer and not the music. Keep this small system in mind for Topic 5, where a rule that feels the slope of this parabola turns the knob by itself.',
      equations: [
        {
          sentence:
            'One coefficient, one parabola: the output power and the gain that minimizes it.',
          latex:
            'P_z(h) = (1-h\\alpha)^2 + (1-h)^2, \\qquad h_{opt} = \\frac{\\alpha+1}{\\alpha^2+1}',
          caption:
            'The first square is the grey band of the figure, the music left. The second is the red band, the jackhammer left. With $\\alpha = 0$ the minimum is at $h_{opt} = 1$ and the cancellation is total.',
        },
        {
          sentence:
            'At the least-power gain the output keeps some of both sources, and their power ratio depends only on the leak.',
          latex:
            'A = \\frac{1-\\alpha}{\\alpha^2+1}, \\qquad B = \\frac{\\alpha(\\alpha-1)}{\\alpha^2+1}, \\qquad SNR_z = \\frac{A^2}{B^2} = \\frac{1}{\\alpha^2}',
          caption:
            'The third step of the figure measures these three numbers as the leak moves. At $\\alpha = 1$ both gains are zero: the quietest output is silence.',
        },
        {
          sentence:
            'In general form, the scalar Wiener filter is a correlation divided by a power.',
          latex:
            'h_{opt} = \\frac{r_{yx}}{P_y}, \\qquad \\xi_{min} = \\sigma_x^2\\,(1 - |\\rho_{xy}|^2)',
          caption:
            'Here the filter input is microphone 2, $y$, and the reference is microphone 1, $x$. $\\rho_{xy}$ is their correlation coefficient, and $|\\rho_{xy}|^2$ is the fraction of the reference power a one-tap filter can remove. Check: $r_{yx} = \\alpha + 1$ and $P_y = \\alpha^2 + 1$.',
        },
      ],
      prediction: {
        question:
          'With the leak at $\\alpha = 1/2$, is the quietest output the one with no jackhammer in it?',
        options: [
          {
            label: 'Yes, the gain with no jackhammer is the quietest',
            correct: false,
          },
          {
            label: 'No, the quietest gain lets some jackhammer back in',
            correct: true,
          },
        ],
        answer:
          'At $h = 1$ the jackhammer cancels exactly and the music survives at half amplitude, so the output power is $1/4$. The quietest gain is $h = 6/5$, with power $1/5$: it accepts a little jackhammer, $B = -1/5$, to remove more of the leaked music, $A = 2/5$. The rule minimizes power, and to a power minimizer music and jackhammer are equally unwelcome.',
      },
      transfer:
        'Final Jun 2026, Ex. 2, parts a to d: derive $P_z$, minimize it, write $z = As + Bw$, and say where to put the microphone. The workbook below walks it one step at a time. Parts e to g hand the same knob to LMS on the Adaptive page.',
      examRefs: [
        'Final Jun 2026, Ex. 2: two-microphone canceller, scalar Wiener + LMS',
        'Slides T4: fetal ECG and helicopter cancellation architectures',
      ],
    },
    {
      id: 'W3',
      title: 'A signal that remembers can be predicted',
      question:
        'A predictor guesses the next sample from the ones before it. How many of them does a tone need, and what can no predictor guess?',
      trap: 'A one-step predictor guesses the sample that is coming from the $Q$ samples before it, $\\hat{x}(n) = \\sum_{k=1}^{Q} h_k\\,x(n-k)$, and what it misses is the prediction error $e(n) = x(n) - \\hat{x}(n)$. The slides attach two claims to it: the prediction-error filter whitens, and a predictor separates tones from noise. Filed as two more facts, they hide the one thing a predictor works with, which is how much of a sample its own past already holds: the memory that the autocorrelation measured in Topic 1.',
      object:
        'Look at the predictor from the other end. From its input to its error it is one filter, $e(n) = x(n) - \\sum_k h_k\\,x(n-k)$, and that filter has $Q$ zeros in the $z$ plane, one for each tap. Where the zeros stand decides which signals pass into the error and which do not. In the first step you place the two zeros of a two-tap predictor by hand, on a pure tone whose frequency nobody tells you. From the second step on, the Wiener predictor places them, and all it is given is the autocorrelation.',
      payoff:
        'A cosine obeys $x(n) = \\allowbreak {2\\cos(2\\pi f_0)\\,x(n-1)} - x(n-2)$ at every sample, whatever its amplitude and phase. So two taps predict it without error, and the error filter $1 - 2\\cos(2\\pi f_0)\\,z^{-1} + z^{-2}$ has its two crosses on the black marks, $e^{\\pm j2\\pi f_0}$. A real tone costs two zeros and each tap brings one: $M$ real tones need $Q = 2M$ taps, and $M$ complex tones need $Q = M$. The Wiener predictor finds those places without being told a frequency, because the autocorrelation holds them. Without noise $\\mathbf{R}_x$ has rank $2M$, and from $Q = 2M$ on the normal equations $\\mathbf{R}_x\\mathbf{h} = \\mathbf{r}_x$ have a solution whose error is zero. With white noise the dashed line of the third step is a floor. Noise has no memory, so its power $\\sigma_w^2$ passes into the error whole, the past samples bring some of their own, and the zeros step back from the circle to let less of it through. Three exam objects are this one behaviour. The prediction-error filter whitens because, with enough taps, it removes everything the past explains and leaves what has no memory. The adaptive line enhancer is this predictor with a delay long enough for the wideband part to forget itself while the tones still remember, so the tones come out at the prediction and the rest at the error. And the frequencies of $M$ tones can be read off the zeros of the error filter.',
      equations: [
        {
          sentence:
            'The one-step predictor and its floor: what remains is what has no memory.',
          latex:
            '\\mathbf{R}_x\\,\\mathbf{h}_{opt} = \\mathbf{r}_x, \\qquad \\xi_{min} = r_x(0) - \\mathbf{r}_x^H\\mathbf{h}_{opt}',
          caption:
            'Here $\\mathbf{r}_x = [\\,r_x(1),\\ \\dots,\\ r_x(Q)\\,]^T$: the target is the sample that is coming, so the cross-correlation is the autocorrelation one step later. The bars of the figure are this $\\xi_{min}$ for each length, measured on the record.',
        },
        {
          sentence:
            'For one complex tone $A e^{j2\\pi f_0 n}$ in white noise the optimum is a steering vector, scaled by how much memory survives the noise.',
          latex:
            '\\mathbf{h}_{opt} = \\mathbf{s}(-f_0)\\, e^{-j2\\pi f_0}\\, \\frac{\\mathrm{SNR}}{1 + Q\\cdot\\mathrm{SNR}}, \\qquad \\xi_{min} = \\sigma_w^2\\left(1 + \\frac{\\mathrm{SNR}}{1+Q\\cdot\\mathrm{SNR}}\\right)',
          caption:
            'With $\\mathbf{s}(-f_0) = [1,\\ e^{-j2\\pi f_0},\\ \\dots,\\ e^{-j2\\pi f_0(Q-1)}]^T$ and $SNR = |A|^2/\\sigma_w^2$. As $SNR \\to 0$ the filter gives up: $\\mathbf{h} \\to \\mathbf{0}$ and $\\xi_{\\min} \\to r_x(0)$. As $SNR \\to \\infty$ at fixed noise the prediction holds the whole tone and $\\xi_{\\min} \\to \\sigma_w^2(1 + 1/Q)$: the noise of the new sample plus the noise the $Q$ taps let through. Only if $\\sigma_w^2 \\to 0$ does $\\xi_{\\min} \\to 0$.',
        },
        {
          sentence:
            'A real tone is two complex tones, so it costs two zeros: the noiseless predictor of one real cosine has exactly two taps.',
          latex:
            'A\\cos(2\\pi f_0 n + \\varphi) = \\tfrac{A}{2}e^{j\\varphi}e^{j2\\pi f_0 n} + \\tfrac{A}{2}e^{-j\\varphi}e^{-j2\\pi f_0 n} \\;\\Longrightarrow\\; H_{eq}(z) = 1 - 2\\cos(2\\pi f_0)\\,z^{-1} + z^{-2}',
          caption:
            'That is $\\mathbf{h}_{opt} = [2\\cos 2\\pi f_0,\\ -1]^T$, with zeros at $e^{\\pm j2\\pi f_0}$: the first step of the figure with its crosses on the marks. $M$ complex tones need $Q \\geq M$ complex taps, and $M$ real tones need $Q \\geq 2M$ real taps.',
        },
      ],
      prediction: {
        question:
          'Two cosines of different frequencies and no noise. What is the shortest predictor whose error vanishes?',
        options: [
          { label: '$Q = 2$: one tap for each tone', correct: false },
          { label: '$Q = 4$: two taps for each tone', correct: true },
          { label: 'No finite length does it', correct: false },
        ],
        answer:
          'Each cosine is two points of the unit circle, $e^{\\pm j2\\pi f_k}$, and the error vanishes only when every one of the four has a zero on it. A predictor of $Q$ taps has $Q$ zeros, so $Q = 4$ is the shortest. With fewer the Wiener predictor does what it can with the zeros it has, and part of each tone gets through. With more, the zeros to spare are free and the error stays at zero.',
      },
      transfer:
        'Exercise 5.1, the adaptive line enhancer with its overlaid spectra: choose the decorrelation delay $D$ so that the wideband channel forgets itself and the narrowband channels do not, then say what appears at $y(n)$ and what appears at $e(n)$.',
      examRefs: [
        'Slides T4 Examples 3–5: carrier recovery, multi-tone prediction, ALE',
        'Final Jan 2026, Ex. 2 (d–g): pilot-tone predictor, $SNR_{out} = Q \\cdot SNR$',
        'Exercise collection, Ex. 4.19: frequencies of $M$ complex tones from the zeros of the error filter',
        'Final Jun 2025, Ex. 3: echo cancellation with a regularized $\\mathbf{R}_x$, which adds $\\alpha$ to every eigenvalue',
      ],
    },
    {
      id: 'W4',
      title: 'Clean a signal, undo a channel',
      question:
        'How many taps does a noisy signal deserve, and what should an equalizer do about the noise?',
      trap: 'Two exam requests look like different chapters: design a Wiener filter of length $M$ to estimate $s(n)$ from $x(n) = s(n) + w(n)$, and design an equalizer for the channel $\\mathbf{c}$. Both are the normal equations again, $\\mathbf{R}_x\\mathbf{h} = \\mathbf{r}_{xd}$, and only the wire that carries $d(n)$ changes. Solved by rote, the formula hides the judgment it makes: how much to trust each sample when part of it is noise.',
      object:
        'Two machines. The denoiser is handed a signal with memory, $s(n) = a\\,s(n-1) + v(n)$, heard through white noise, and must return $s(n)$: its target is $d(n) = s(n)$. The equalizer is handed symbols smeared by a channel, $x(n) = s(n) + c_1\\,s(n-1) + w(n)$, and must return each symbol one sample late: $d(n) = s(n-1)$. In both, every tap weighs one of the latest samples heard, and the error is what the weighted sum misses of the target.',
      payoff:
        'A Wiener filter spends its taps where the correlation is, and discounts every sample by its noise. In the first step the faint stems are what each sample alone is worth, and they fade as $0.8^k$: the second tap takes most of what the first one left, and after a few taps the dots lie on the dashed floor. The error of the denoiser has a one-line form, $\\xi_{\\min} = \\sigma_w^2\\,h_0$, so pricing the first tap prices the whole filter. Take the memory away and every old tap goes to zero, which is the same sentence read backwards. For the equalizer the error is two things added, the interference between symbols that is left and the noise that is let through: $\\|\\mathbf{c} * \\mathbf{h} - \\boldsymbol{\\delta}\\|^2 + \\sigma_w^2\\|\\mathbf{h}\\|^2$ for symbols of power 1. The zero-forcer drives the amber part down and pays in the red one. The Wiener equalizer minimizes the sum, which puts $\\frac{1}{SNR}\\mathbf{I}$ inside the inverse: at high SNR it is the zero-forcer, and as the noise grows it ends as the channel reversed, a matched filter.',
      equations: [
        {
          sentence:
            'Denoising in white noise: the cross-correlation is the autocorrelation of the signal itself, and the noise only loads the diagonal.',
          latex:
            '\\left(\\mathbf{R}_s + \\sigma_w^2\\mathbf{I}\\right)\\mathbf{h}_{opt} = \\mathbf{r}_s, \\qquad \\mathbf{r}_s = [\\,r_s(0),\\ \\dots,\\ r_s(M-1)\\,]^T, \\qquad \\xi_{min} = r_s(0) - \\mathbf{h}_{opt}^T\\mathbf{r}_s = \\sigma_w^2\\,h_0',
          caption:
            'For the AR(1) signal, $r_s(m) = \\frac{\\sigma_v^2}{1-a^2}\\,a^{|m|}$. The last equality is orthogonality in one line: $\\xi_{\\min} = E\\{e\\,s\\} = -E\\{e\\,w(n)\\} = h_0\\sigma_w^2$.',
        },
        {
          sentence:
            'Equalizing: the channel matrix builds both correlations, and the SNR decides between inverting the channel and matching it.',
          latex:
            '\\mathbf{x}(n) = \\mathbf{C}^H\\mathbf{s}(n) + \\mathbf{w}(n), \\qquad \\mathbf{h}_{opt} = \\left(\\mathbf{C}^H\\mathbf{C} + \\tfrac{1}{SNR}\\,\\mathbf{I}\\right)^{-1}\\mathbf{C}^H\\boldsymbol{\\delta}(n_0+1)',
          caption:
            'As $SNR \\to \\infty$ it becomes $(\\mathbf{C}^H\\mathbf{C})^{-1}\\mathbf{C}^H\\boldsymbol{\\delta}$, the zero-forcer of the third step. As $SNR \\to 0$, $\\mathbf{h}_{opt} \\to SNR\\cdot\\mathbf{C}^H\\boldsymbol{\\delta}$, the filter matched to the channel: $[c_{L-1}^*, \\dots, c_0^*]^T$ for $Q = L$ and $n_0 = L-1$.',
        },
        {
          sentence:
            'If the signals carry a mean, subtract it, filter what is left, and add the mean of the target back: the affine estimator.',
          latex:
            '\\hat{d}(n) = \\mathbf{h}_a^H\\left(\\mathbf{x}(n) - \\mathbf{m}_x\\right) + m_d, \\qquad \\mathbf{h}_a = \\mathbf{C}_x^{-1}\\mathbf{c}_{xd}, \\qquad \\xi_{min}^{affine} = \\sigma_d^2 - \\mathbf{c}_{xd}^H\\mathbf{C}_x^{-1}\\mathbf{c}_{xd}',
          caption:
            'Covariances replace correlations. A purely linear filter on the same signals can only do worse or equal: $\\xi_{min}^{linear} = \\xi_{min}^{affine} + \\frac{|m_d - \\mathbf{c}_{xd}^H\\mathbf{C}_x^{-1}\\mathbf{m}_x|^2}{1 + \\mathbf{m}_x^H\\mathbf{C}_x^{-1}\\mathbf{m}_x}$.',
        },
      ],
      prediction: {
        question:
          'In Exercise 4.1 two taps leave an error of $0.462$. How much lower does it go with ten taps?',
        options: [
          { label: 'To about a fifth of that', correct: false },
          { label: 'Hardly at all: to $0.434$', correct: true },
          { label: 'As near to zero as you like', correct: false },
        ],
        answer:
          'Hardly at all. Ten taps reach $0.434$, and a hundred reach the same $0.434$. What a sample $k$ steps back shares with $s(n)$ decays as $0.8^k$, and the recent samples already carry most of it, so the tenth adds very little. Of everything a filter of any length can take off the raw error $\\sigma_w^2 = 1$, the first two taps already took $95\\%$.',
      },
      transfer:
        'Do Exercise 4.1 by hand and check it against the first step of the figure. Then Slides Example 2: write $\\mathbf{C}^H$ for $L = Q = 2$ and $n_0 = 1$, take both limits of the SNR, and say which one amplifies noise and why.',
      examRefs: [
        'Exercise collection, Ex. 4.1: AR(1) signal in white noise, $M = 2$',
        'Slides T4 Example 2: an equalizer that is a zero-forcer at high SNR and a matched filter at low SNR',
        'Exercise collection, Ex. 4.24: two-tap equalizer for a 2-PAM link',
        'Topic 4 note on non-zero-mean signals: linear against affine MMSE estimator',
      ],
    },
  ],
  workedProblems: [
    {
      id: 'wp-two-mics',
      source: 'Final, June 19 2026, Ex. 2, parts a–d (of a–g)',
      title: 'Two microphones: cancel the jackhammer, keep the music',
      why: 'The W2 canceller as a real exam problem, reduced to a single gain so every Wiener idea is visible by hand: the error-power bowl, the derivative that finds its bottom, and the physical placement rule that the algebra ends up dictating.',
      statement: [
        {
          kind: 'text',
          content:
            'A microphone in a concert hall captures $x(n) = s(n) + w(n)$: music $s(n)$ plus, uncorrelated with it, the noise $w(n)$ of a jackhammer outside. Both are zero-mean with unit power. A second microphone captures a simplified mixture $y(n) = \\alpha s(n) + w(n)$, with $0 \\leq \\alpha \\leq 1$. We form',
        },
        {
          kind: 'math',
          content:
            'z(n) = x(n) - h\\,y(n), \\qquad h_{opt} = \\arg\\min_h E\\{z^2(n)\\}',
        },
      ],
      related: {
        text: 'Parts e–g continue on the Adaptive page: LMS learns this h and pays a price',
        href: '/adaptive#wp-two-mics-lms',
      },
      parts: [
        {
          label: 'a',
          prompt: 'Write the power of $z(n)$, $P_z$.',
          steps: [
            {
              title: 'Group by source before squaring',
              body: 'Substitute both microphone models and collect the music and the jackhammer. The output is a mixture of the two, with gains set by $h$.',
              latex:
                'z(n) = (s(n) + w(n)) - h(\\alpha s(n) + w(n)) = (1 - h\\alpha)\\,s(n) + (1 - h)\\,w(n)',
            },
            {
              title: 'Add the powers of uncorrelated parts',
              body: '$s(n)$ and $w(n)$ are uncorrelated and zero-mean, so no cross term survives and the powers of the two branches add. Both sources have unit power.',
              latex:
                'P_z = (1 - h\\alpha)^2 P_s + (1 - h)^2 P_w = (1 - h\\alpha)^2 + (1 - h)^2',
            },
          ],
          answer: {
            sentence:
              'A parabola in $h$, the W1 bowl in one dimension. One term is the music left in the output, the other the jackhammer left.',
            latex: 'P_z = (1 - h\\alpha)^2 + (1 - h)^2',
          },
        },
        {
          label: 'b',
          prompt:
            'Find the $h$ minimizing $P_z$, and verify that $\\alpha = 0$ gives $h_{opt} = 1$, $P_z^{\\min} = 1$.',
          after: ['a'],
          steps: [
            {
              title: 'Set the derivative to zero',
              body: 'The bottom of the parabola is where its slope vanishes. This is the normal equation of a filter with one coefficient.',
              latex:
                '\\frac{dP_z}{dh} = -2\\alpha(1 - h\\alpha) - 2(1 - h) = 0',
            },
            {
              title: 'Collect what multiplies h',
              body: 'Divide by $-2$ and expand: $\\alpha - h\\alpha^2 + 1 - h = 0$. Gather the two terms in $h$ on one side.',
              latex:
                'h\\,(\\alpha^2 + 1) = \\alpha + 1 \\;\\Longrightarrow\\; h_{opt} = \\frac{\\alpha + 1}{\\alpha^2 + 1}',
            },
            {
              title: 'Check the clean-reference case',
              body: 'With $\\alpha = 0$ the second microphone hears only the jackhammer, and $h_{opt} = 1$ subtracts it exactly. What remains is the unit-power music, $P_z^{\\min} = \\allowbreak {(1 - 0)^2} + {(1 - 1)^2} = 1$. The noise cancellation is total.',
            },
          ],
          answer: {
            sentence:
              'The optimal gain balances cancelling the jackhammer against cancelling the leaked music. A clean noise reference makes the cancellation perfect.',
            latex: 'h_{opt} = \\frac{\\alpha + 1}{\\alpha^2 + 1}',
          },
        },
        {
          label: 'c',
          prompt:
            'With $h = h_{opt}$, write $z(n) = A\\,s(n) + B\\,w(n)$, find $A$ and $B$, and obtain the SNR of $z(n)$ as a function of $\\alpha$.',
          after: ['b'],
          steps: [
            {
              title: 'Substitute the optimal gain into both branches',
              body: 'Start from the mixture found in part a, with gain $1 - h\\alpha$ on the music and $1 - h$ on the jackhammer, and set $h = h_{opt}$.',
              latex:
                'z(n) = \\left(1 - \\frac{\\alpha+1}{\\alpha^2+1}\\,\\alpha\\right)s(n) + \\left(1 - \\frac{\\alpha+1}{\\alpha^2+1}\\right)w(n)',
            },
            {
              title: 'Put each bracket over the common denominator',
              body: 'The numerators are $\\alpha^2 + 1 - \\alpha^2 - \\alpha = 1 - \\alpha$ and $\\alpha^2 + 1 - \\alpha - 1 = \\alpha^2 - \\alpha$.',
              latex:
                'z(n) = \\frac{1 - \\alpha}{\\alpha^2 + 1}\\,s(n) + \\frac{\\alpha^2 - \\alpha}{\\alpha^2 + 1}\\,w(n) \\;\\Longrightarrow\\; A = \\frac{1 - \\alpha}{\\alpha^2 + 1}, \\qquad B = \\frac{\\alpha(\\alpha - 1)}{\\alpha^2 + 1}',
            },
            {
              title: 'Take the power ratio',
              body: 'With unit source powers the SNR is $A^2/B^2$. The common denominator cancels, and so does the factor $(1-\\alpha)^2$.',
              latex:
                'SNR_z = \\frac{P_s\\,A^2}{P_w\\,B^2} = \\frac{(1-\\alpha)^2}{\\alpha^2(\\alpha-1)^2} = \\frac{1}{\\alpha^2}',
            },
          ],
          answer: {
            sentence:
              'The output SNR is $1/\\alpha^2$: the only thing that limits the canceller is how much music leaks into the reference microphone.',
            latex: 'SNR_z = \\frac{1}{\\alpha^2}',
          },
        },
        {
          label: 'd',
          prompt:
            'How should $\\alpha$ be for the best quality? Where should the second microphone be placed?',
          after: ['c'],
          steps: [
            {
              title: 'Read the design rule off the SNR',
              body: 'The SNR $1/\\alpha^2$ grows as $\\alpha$ shrinks, so $\\alpha$ should be as small as possible, ideally $0$. This is the general rule of noise cancellation with a Wiener filter: put the second microphone outside, right next to the source of the noise and as far as possible from the useful signal. Otherwise the filter cancels useful signal too, in its drive to minimize the power of the error.',
            },
          ],
          answer: {
            sentence:
              'Place the reference where it hears the jackhammer and not the music: $\\alpha \\to 0$.',
          },
        },
      ],
    },
    {
      id: 'wp-pilot-predictor',
      source: 'Final, January 7 2026, Ex. 2, parts d–g (of a–k)',
      title: 'Predicting a pilot tone out of the noise',
      why: 'The W3 predictor on the signal model the exams return to, $\\mathbf{R}_x = |A_0|^2\\mathbf{s}^*\\mathbf{s}^T + \\sigma^2\\mathbf{I}$: one move with the matrix inversion lemma gives $\\mathbf{h}_{opt}$ in closed form, and the payoff is an SNR multiplied by $Q$. It continues the pilot-tone detector from the Detection page.',
      statement: [
        {
          kind: 'text',
          content:
            'Detecting the pilot tone $t(n) = A_0 e^{j2\\pi f_0 n}$ (Detection page, same exam) is hard at low SNR, so a linear predictor $\\mathbf{h}$ of $Q$ coefficients is inserted before the detector: it predicts the tone from the previous $Q$ samples, and detection is then performed on the prediction $\\hat{t}(n)$. The observation is $x(n) = t(n) + w(n)$ with complex white noise of variance $\\sigma^2$, and $SNR = |A_0|^2/\\sigma^2$.',
        },
      ],
      related: {
        text: 'Parts h–k continue on the Adaptive page: the same predictor learned by LMS',
        href: '/adaptive#wp-ale-lms',
      },
      parts: [
        {
          label: 'd',
          prompt:
            'Describe the block diagram (predictor + detector), naming every signal involved.',
          steps: [
            {
              title: 'Chain the two blocks',
              body: 'The predictor reads the vector $\\mathbf{x}(n-1)$ of the $Q$ past samples, $x(n-1)$ to $x(n-Q)$, and outputs $\\hat{x}(n) = \\mathbf{h}^H\\mathbf{x}(n-1)$, its guess of the tone at time $n$. That prediction, not the raw sample, feeds the Neyman–Pearson detector of part b, which compares its statistic against the threshold to decide between tone present and tone lost.',
            },
          ],
          answer: {
            sentence:
              'Past window → predictor $\\mathbf{h}$ → predicted tone $\\hat{x}(n)$ → matched-filter detector. The job of the predictor is to pass the tone and starve the noise.',
          },
        },
        {
          label: 'e',
          prompt:
            'Find the Wiener solution $\\mathbf{h}_{opt}$ for the predictor and show it can be written as $\\mathbf{h}_{opt} = \\frac{SNR}{1 + Q\\,SNR}\\,e^{-j2\\pi f_0}\\,\\mathbf{s}^*$.',
          steps: [
            {
              title: 'Write the normal equations for prediction',
              body: 'The desired signal is the next sample, so the cross-correlation vector is the autocorrelation at lag $-1$. The correlation matrix of the data is the usual tone plus white noise.',
              latex:
                '\\mathbf{h}_{opt} = \\mathbf{R}_x^{-1}\\mathbf{r}_x(-1), \\qquad \\mathbf{R}_x = |A_0|^2\\,\\mathbf{s}^*\\mathbf{s}^T + \\sigma^2\\mathbf{I}, \\qquad \\mathbf{r}_x(-1) = |A_0|^2 e^{-j2\\pi f_0}\\,\\mathbf{s}^*',
            },
            {
              title: 'Invert with the matrix inversion lemma',
              body: 'For a rank-one matrix plus a multiple of the identity, the lemma turns the inverse into the identity minus a scaled projector onto the tone direction. No full matrix inversion is needed.',
              latex:
                '\\mathbf{R}_x^{-1} = \\frac{1}{\\sigma^2}\\left(\\mathbf{I} - \\frac{SNR}{1 + Q\\,SNR}\\,\\mathbf{s}^*\\mathbf{s}^T\\right)',
            },
            {
              title: 'Multiply and collapse',
              body: 'Use $\\mathbf{s}^T\\mathbf{s}^* = Q$. Both terms point along $\\mathbf{s}^*$ and merge into a single coefficient.',
              latex:
                '\\mathbf{h}_{opt} = SNR\\,e^{-j2\\pi f_0}\\left(1 - \\frac{Q\\,SNR}{1 + Q\\,SNR}\\right)\\mathbf{s}^* = \\frac{SNR}{1 + Q\\,SNR}\\,e^{-j2\\pi f_0}\\,\\mathbf{s}^*',
              note: 'Shape: a matched filter pointed at the tone direction, scaled down by how much the noise is trusted. The factor $e^{-j2\\pi f_0}$ advances the phase by the one-step prediction.',
            },
          ],
          answer: {
            sentence:
              'The optimal predictor is a shrunk, phase-advanced matched filter along the steering vector of the tone.',
            latex:
              '\\mathbf{h}_{opt} = \\frac{SNR}{1 + Q\\,SNR}\\,e^{-j2\\pi f_0}\\,\\mathbf{s}^*',
          },
        },
        {
          label: 'f',
          prompt:
            'Find $SNR_{out} = P_{t_{out}}/P_{w_{out}}$ at the predictor output, in terms of $SNR$ and $Q$.',
          after: ['e'],
          steps: [
            {
              title: 'Pass tone and noise through the filter separately',
              body: 'The tone lines up with the filter and gains $\\mathbf{h}_{opt}^H\\mathbf{s}^* = \\frac{Q\\,SNR}{1 + Q\\,SNR}\\,e^{j2\\pi f_0}$. The white noise only sees the squared norm $\\|\\mathbf{h}_{opt}\\|^2 = \\frac{Q\\,SNR^2}{(1 + Q\\,SNR)^2}$.',
              latex:
                'P_{t_{out}} = |A_0|^2\\left(\\frac{Q\\,SNR}{1 + Q\\,SNR}\\right)^2, \\qquad P_{w_{out}} = \\sigma^2\\|\\mathbf{h}_{opt}\\|^2 = \\sigma^2\\,\\frac{Q\\,SNR^2}{(1 + Q\\,SNR)^2}',
            },
            {
              title: 'Divide and cancel',
              body: 'The denominators $(1 + Q\\,SNR)^2$ cancel, the factor $Q\\,SNR^2$ cancels against the numerator, and $|A_0|^2/\\sigma^2$ is the input SNR.',
              latex:
                'SNR_{out} = \\frac{|A_0|^2\\,Q^2\\,SNR^2}{\\sigma^2\\,Q\\,SNR^2} = Q\\,SNR',
            },
          ],
          answer: {
            sentence:
              'The predictor multiplies the SNR by the number of taps: $Q$ samples of a perfectly predictable tone add coherently while the noise adds incoherently.',
            latex: 'SNR_{out} = Q\\,SNR',
          },
        },
        {
          label: 'g',
          prompt:
            'How does using the predictor affect the detection probability of part c (Detection page)?',
          after: ['f'],
          steps: [
            {
              title: 'Carry the improved SNR into the detector',
              body: 'The noise at the detector input is no longer uncorrelated, so strictly the Neyman–Pearson test should be derived again. If the noise at the predictor output can be taken as approximately white, the formula of part c applies with $Q\\,SNR$ in place of $SNR$.',
              latex:
                'P_d = Q\\!\\left(Q^{-1}(P_{fa}) - \\sqrt{2N\\,Q\\,SNR}\\right)',
            },
          ],
          answer: {
            sentence:
              'The detection probability grows with $Q$: every extra predictor tap works like a longer observation window for the detector.',
            latex:
              'P_d = Q\\!\\left(Q^{-1}(P_{fa}) - \\sqrt{2NQ\\,SNR}\\right)',
          },
        },
      ],
    },
    {
      id: 'wp-ar-wiener',
      source: 'Exercise collection, Topics 4 and 5 (Feb 2026), Ex. 4.1',
      title: 'The canonical AR(1) denoiser',
      why: 'The opening exercise of the collection, with numbers everyone should have solved once by hand: build $r_s(m)$ from the AR recursion (a Topic 1 move), fill the $2 \\times 2$ normal equations, and price the cleanup with the minimum-error formula.',
      statement: [
        {
          kind: 'text',
          content:
            'Let $x(n) = s(n) + w(n)$, where $s(n)$ is an AR process satisfying the recursion',
        },
        {
          kind: 'math',
          content: 's(n) = 0.8\\,s(n-1) + v(n)',
        },
        {
          kind: 'text',
          content:
            'and $v(n)$, $w(n)$ are uncorrelated white noises with powers $\\sigma_v^2 = 0.49$ and $\\sigma_w^2 = 1$.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Determine the autocorrelation sequences of $s(n)$ and of $x(n)$.',
          steps: [
            {
              title: 'Read the autocorrelation off the recursion',
              body: 'Multiply the recursion by $s(n-m)$ and take expectations. For $m \\geq 1$ the innovation $v(n)$ is uncorrelated with the past, which leaves a geometric decay. At $m = 0$ the innovation adds its own power.',
              latex:
                'r_s(m) = 0.8\\,r_s(m-1) \\; (m \\geq 1), \\qquad r_s(0) = 0.8^2\\,r_s(0) + \\sigma_v^2 \\;\\Longrightarrow\\; r_s(0) = \\frac{0.49}{1 - 0.64} = \\frac{49}{36}',
            },
            {
              title: 'Add the white observation noise',
              body: 'Signal and noise are uncorrelated, so their autocorrelations add, and white noise only shows at lag zero.',
              latex:
                'r_s(m) = \\frac{49}{36}\\,0.8^{|m|}, \\qquad r_x(m) = r_s(m) + \\delta(m)',
            },
          ],
          answer: {
            sentence:
              'A geometrically fading memory worth $49/36 \\approx 1.36$ at lag zero, with a unit noise spike on top.',
            latex: 'r_x(m) = \\tfrac{49}{36}\\,0.8^{|m|} + \\delta(m)',
          },
        },
        {
          label: 'b',
          prompt:
            'Design a Wiener filter of length $M = 2$ to estimate $s(n)$ from the samples of $x(n)$.',
          after: ['a'],
          steps: [
            {
              title: 'Fill the normal equations',
              body: 'The correlation matrix of the data uses $r_x(0) = \\frac{49}{36} + 1 = \\frac{85}{36}$ and $r_x(1) = \\frac{49}{36}\\times\\frac{4}{5} = \\frac{49}{45}$. The cross-correlation with the clean signal is $r_s$, because the noise is uncorrelated with $s(n)$.',
              latex:
                '\\begin{bmatrix} \\tfrac{85}{36} & \\tfrac{49}{45} \\\\[2pt] \\tfrac{49}{45} & \\tfrac{85}{36} \\end{bmatrix}\\begin{bmatrix} h_0 \\\\ h_1 \\end{bmatrix} = \\begin{bmatrix} \\tfrac{49}{36} \\\\[2pt] \\tfrac{49}{45} \\end{bmatrix}',
            },
            {
              title: 'Clear the fractions',
              body: 'Multiply both equations by $180$, the least common multiple of $36$ and $45$. Then $\\frac{85}{36}$ becomes $425$, $\\frac{49}{45}$ becomes $196$ and $\\frac{49}{36}$ becomes $245$.',
              latex:
                '\\begin{aligned} 425\\,h_0 + 196\\,h_1 &= 245 \\\\ 196\\,h_0 + 425\\,h_1 &= 196 \\end{aligned}',
            },
            {
              title: 'Solve by Cramer’s rule',
              body: 'The determinant is a difference of squares, $425^2 - 196^2 = (425 - 196)(425 + 196) = 229 \\times 621 = 142209$. Both fractions then simplify by $9$.',
              latex:
                'h_0 = \\frac{245 \\times 425 - 196 \\times 196}{142209} = \\frac{65709}{142209} = \\frac{7301}{15801}, \\qquad h_1 = \\frac{196\\,(425 - 245)}{142209} = \\frac{35280}{142209} = \\frac{3920}{15801}',
            },
            {
              title: 'Turn the fractions into decimals',
              body: 'One long division each, to three figures.',
              latex:
                'h_0 = \\frac{7301}{15801} \\approx 0.462, \\qquad h_1 = \\frac{3920}{15801} \\approx 0.248 \\;\\Longrightarrow\\; \\hat{s}(n) = 0.462\\,x(n) + 0.248\\,x(n-1)',
            },
          ],
          answer: {
            sentence:
              'The filter keeps less than half of the current sample and borrows a quarter of the previous one: it averages along the memory of the signal to dilute the memoryless noise.',
            latex: 'h_0 = 0.462, \\qquad h_1 = 0.248',
          },
        },
        {
          label: 'c',
          prompt: 'Compute the minimum mean squared error for $M = 2$.',
          after: ['a', 'b'],
          steps: [
            {
              title: 'Use the minimum-error formula',
              body: 'At the bottom of the bowl the error is the power of the desired signal minus what the filter explains of it, with $\\mathbf{r}_s = [\\,r_s(0),\\ r_s(1)\\,]^T$.',
              latex:
                'E_{\\min} = r_s(0) - \\mathbf{h}^T\\mathbf{r}_s = \\frac{49}{36}\\,(1 - h_0) - \\frac{49}{45}\\,h_1',
            },
            {
              title: 'Evaluate with the exact fractions',
              body: 'Use $1 - h_0 = \\frac{8500}{15801}$ and $h_1 = \\frac{3920}{15801}$. Over the common denominator $180$, $\\frac{8500}{36} - \\frac{3920}{45} = \\frac{42500 - 15680}{180} = 149$.',
              latex:
                'E_{\\min} = \\frac{49}{15801}\\left(\\frac{8500}{36} - \\frac{3920}{45}\\right) = \\frac{49 \\times 149}{15801} = \\frac{7301}{15801} \\approx 0.462',
            },
          ],
          answer: {
            sentence:
              'Staying silent would cost $r_s(0) \\approx 1.36$ and passing $x(n)$ through untouched would cost $\\sigma_w^2 = 1$. Two taps bring the error down to $0.462$. That it equals $h_0$ is no accident: $\\xi_{\\min} = \\sigma_w^2 h_0$ whenever the noise is white, and here $\\sigma_w^2 = 1$.',
            latex: 'E_{\\min} = 0.462',
          },
        },
      ],
    },
  ],
}
