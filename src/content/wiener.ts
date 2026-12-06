import type { LessonRecord } from '@/domain/types.ts'

export const wienerLesson: LessonRecord = {
  route: 'wiener',
  ordinal: '04',
  title: 'Wiener filtering',
  thesis:
    'The Wiener filter sits at the bottom of a quadratic error bowl, and the normal equations, orthogonality, prediction and cancellation all describe that same lowest point.',
  intro: [
    'Given an observed process $x(n)$ and a desired process $d(n)$, a Wiener filter chooses fixed linear weights that make the mean squared error as small as possible. Identification, interference cancellation, prediction and equalization all share the same bowl of error power over the filter weights, differing only in which signal enters each wire.',
  ],
  modules: [
    {
      id: 'W1',
      title: 'The error bowl',
      question:
        'A filter has two weights and one job, to copy a target. Which way should the weights move, and what is left when no move helps?',
      trap: 'A two-tap filter combines the two latest input samples as $y(n) = h_0\\,x(n) + h_1\\,x(n-1)$ to match a target $d(n)$, leaving error $e(n) = d(n) - y(n)$ and mean squared error power $\\xi = E\\{e^2(n)\\}$. Memorizing the matrix inverse for the optimal weights hides both why the surface has a unique minimum and why part of the error remains there.',
      object:
        'Each pair of weights $\\mathbf{h} = (h_0, h_1)$ sits at a point on the left plane with a corresponding error power, while the filter tries to identify an unknown two-tap system probed through measurement noise. At your chosen weights, the red arrow displays $E\\{\\mathbf{x}e\\}$, the remaining correlation between the error and the two inputs $x(n)$ and $x(n-1)$, and the side view on the right plots the length of the error vector $e$.',
      payoff:
        'The red arrow equals $E\\{\\mathbf{x}e\\} = \\mathbf{r}_{xd} - \\mathbf{R}_x\\mathbf{h}$, where $\\mathbf{r}_{xd} = E\\{\\mathbf{x}(n)\\,d(n)\\}$ measures what the target shares with the inputs and $\\mathbf{R}_x = E\\{\\mathbf{x}(n)\\,\\mathbf{x}^T(n)\\}$ measures how the inputs correlate with one another. At the silent filter the arrow reduces to $\\mathbf{r}_{xd}$, so unplugging the system zeroes the arrow and keeps the optimal weights at the origin. Setting the arrow to zero produces the normal equations $\\mathbf{R}_x\\mathbf{h}_{opt} = \\mathbf{r}_{xd}$ and states the orthogonality principle at the same time: the optimal error is uncorrelated with every input sample. In the side view, the green leg orthogonal to the input plane is the unreachable floor $\\sqrt{\\xi_{\\min}}$, and the red leg inside the plane is the excess error that vanishes as $\\mathbf{h}$ reaches the bottom.',
      equations: [
        {
          sentence:
            'The error power forms a quadratic bowl over the filter plane, and its lowest point solves the normal equations.',
          latex:
            '\\xi(\\mathbf{h}) = P_d - \\mathbf{r}_{xd}^H\\mathbf{h} - \\mathbf{h}^H\\mathbf{r}_{xd} + \\mathbf{h}^H\\mathbf{R}_x\\mathbf{h}, \\qquad \\mathbf{R}_x\\,\\mathbf{h}_{opt} = \\mathbf{r}_{xd}',
          caption:
            'The rings in the left panel trace level curves of $\\xi(\\mathbf{h})$, and the red arrow $\\mathbf{r}_{xd} - \\mathbf{R}_x\\mathbf{h}$ points directly downhill at minus half the bowl’s gradient. For real signals the two middle terms combine into $-2\\,\\mathbf{h}^T\\mathbf{r}_{xd}$.',
        },
        {
          sentence:
            'At the bottom of the bowl, the optimal error is statistically orthogonal to every input observation.',
          latex:
            'E\\{\\mathbf{x}(n)\\, e^*_{opt}(n)\\} = \\mathbf{0}, \\qquad \\xi_{min} = P_d - \\mathbf{h}_{opt}^H\\mathbf{r}_{xd}',
          caption:
            'Away from the bottom, $\\xi = \\xi_{\\min} + \\Delta\\mathbf{h}^H\\mathbf{R}_x\\Delta\\mathbf{h}$ with $\\Delta\\mathbf{h} = \\mathbf{h} - \\mathbf{h}_{opt}$. In the side-view right triangle, the green vertical leg has length $\\sqrt{\\xi_{\\min}}$, the red horizontal leg is the square root of the excess power, and the error $e$ is the hypotenuse.',
        },
        {
          sentence:
            'When identifying a system probed with white symbols, input noise shrinks the optimal weights toward the origin without rotating them.',
          latex:
            '\\mathbf{h}_{opt} = \\frac{SNR}{SNR+1}\\,\\mathbf{c}, \\qquad \\xi_{min} = \\sigma_{w_d}^2 + \\frac{P_s\\,\\|\\mathbf{c}\\|^2}{SNR+1}, \\qquad SNR = \\frac{P_s}{\\sigma_{w_x}^2}',
          caption:
            'Here $\\mathbf{x} = \\mathbf{s} + \\mathbf{w}_x$ and $d = \\mathbf{c}^H\\mathbf{s} + w_d$. Without input noise $\\mathbf{h}_{opt} = \\mathbf{c}$ for any probe color, whereas combining a colored probe with input noise pulls the bottom off the line through $\\mathbf{c}$.',
        },
      ],
      prediction: {
        question: 'When the arrow has vanished, is the error gone too?',
        options: [
          { label: 'Yes, the right weights remove all of it', correct: false },
          { label: 'No, part of it stays out of reach', correct: true },
        ],
        answer:
          'When the correlation arrow vanishes, the remaining error is the part of $d(n)$ that shares nothing with $x(n)$ or $x(n-1)$, namely the measurement noise on the target. Because that component stands at $90^\\circ$ to the input plane, no pair of weights can shorten it.',
      },
      transfer:
        'For system identification with $\\mathbf{x} = \\mathbf{s} + \\mathbf{w}_x$ and $d = \\mathbf{c}^H\\mathbf{s} + w_d$, verify in the third step that raising input noise under a white probe slides $\\mathbf{h}_{opt} = \\frac{SNR}{SNR+1}\\,\\mathbf{c}$ straight toward the origin, and explain why a colored probe also turns the solution off that line.',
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
      trap: 'Inside a concert hall with roadwork outside, microphone 1 records the desired music plus the jackhammer, $x(n) = s(n) + w(n)$, while microphone 2 by the window records the jackhammer plus a fraction $\\alpha \\in [0, 1]$ of leaked music, $y(n) = \\alpha\\,s(n) + w(n)$. Both sources are uncorrelated with unit power, and choosing a subtraction gain solely to minimize total output power can silently sacrifice music to lower the meter.',
      object:
        'The canceller uses a single gain knob $h$ to form the output $z(n) = x(n) - h\\,y(n)$ and chooses $h$ to minimize the output power $E\\{z^2(n)\\}$. The left strips display the output waveform alongside the surviving music and jackhammer components, while the right plot traces the output power curve as you turn the knob.',
      payoff:
        'Collecting terms by source writes the output as $z(n) = A\\,s(n) + B\\,w(n)$ with gains $A = 1 - h\\alpha$ on the music and $B = 1 - h$ on the jackhammer. Because the two sources are uncorrelated, their powers add into the stacked grey band $A^2$ and red band $B^2$, forming the one-dimensional Wiener parabola $P_z(h) = A^2 + B^2$. Its lowest point sits where the falling music power balances the rising jackhammer power, which coincides with complete jackhammer removal only when the reference microphone is clean ($\\alpha = 0$). Keeping the reference free of music leak is therefore essential before minimizing power.',
      equations: [
        {
          sentence:
            'A single subtraction gain traces a quadratic output-power parabola with one optimal setting.',
          latex:
            'P_z(h) = (1-h\\alpha)^2 + (1-h)^2, \\qquad h_{opt} = \\frac{\\alpha+1}{\\alpha^2+1}',
          caption:
            'The first square draws the grey music band and the second draws the red jackhammer band. When $\\alpha = 0$, the minimum sits at $h_{opt} = 1$ and removes the jackhammer completely.',
        },
        {
          sentence:
            'At the minimum-power gain, both sources survive in the output with a power ratio set solely by the leak.',
          latex:
            'A = \\frac{1-\\alpha}{\\alpha^2+1}, \\qquad B = \\frac{\\alpha(\\alpha-1)}{\\alpha^2+1}, \\qquad SNR_z = \\frac{A^2}{B^2} = \\frac{1}{\\alpha^2}',
          caption:
            'The third step tracks these three values across $\\alpha$. When $\\alpha = 1$ both microphones hear the exact same mixture, so $h_{opt} = 1$ cancels everything to silence.',
        },
        {
          sentence:
            'In general scalar form, the one-tap Wiener weight equals the cross-correlation divided by the input power.',
          latex:
            'h_{opt} = \\frac{r_{yx}}{P_y}, \\qquad \\xi_{min} = \\sigma_x^2\\,(1 - |\\rho_{xy}|^2)',
          caption:
            'With microphone 2 ($y$) as the filter input and microphone 1 ($x$) as the reference, $r_{yx} = \\alpha + 1$ and $P_y = \\alpha^2 + 1$. The squared correlation $|\\rho_{xy}|^2$ gives the fraction of reference power a one-tap filter can remove.',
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
          'At $h = 1$ the jackhammer cancels completely while the music remains at half amplitude, leaving output power $1/4$. Pushing the gain to $h_{opt} = 6/5$ lowers total power further to $1/5$ by letting a small jackhammer component $B = -1/5$ back in so that more leaked music cancels ($A = 2/5$), because minimizing total power penalizes music and noise equally.',
      },
      transfer:
        'Work through the two-microphone canceller by deriving $P_z(h)$, finding $h_{opt}$, writing $z(n) = As(n) + Bw(n)$, and stating the physical placement rule for microphone 2. The worked problem below walks parts a to d, and the Adaptive lesson hands the same knob to LMS.',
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
      trap: 'A one-step linear predictor estimates the next sample from the $Q$ preceding samples as $\\hat{x}(n) = \\sum_{k=1}^{Q} h_k\\,x(n-k)$, leaving prediction error $e(n) = x(n) - \\hat{x}(n)$. Memorizing separately that the prediction-error filter whitens and that predictors isolate narrowband tones obscures the single mechanism behind both: a linear predictor can cancel only the part of a sample correlated with its own past.',
      object:
        'Viewing the predictor from input $x(n)$ to error $e(n)$ turns it into a polynomial filter $1 - \\sum_{k=1}^{Q} h_k z^{-k}$ with $Q$ zeros drawn as crosses on the right $z$-plane. On the left, the upper strips show the signal, prediction and error over time, while the lower panel records the resulting error power as you move the zeros or change the filter length $Q$.',
      payoff:
        'Any real cosine satisfies $x(n) = \\allowbreak {2\\cos(2\\pi f_0)\\,x(n-1)} - x(n-2)$ at every sample regardless of amplitude or phase, so two taps predict it with zero error by placing the error filter’s two crosses on the unit circle at $e^{\\pm j2\\pi f_0}$. Because each tap supplies one zero, $M$ real tones require $Q = 2M$ real taps while $M$ complex tones require $Q = M$ complex taps, and the Wiener predictor locates those zeros from the autocorrelation $\\mathbf{R}_x$ alone. Adding white noise introduces an unpredictable floor of power $\\sigma_w^2$ that passes straight into the error, pulling the optimal zeros slightly inside the unit circle to curb noise amplification through the past taps. This same behavior explains whitening, frequency estimation from error-filter zeros, and the adaptive line enhancer, where a delay decorrelates wideband noise while narrowband tones stay predictable.',
      equations: [
        {
          sentence:
            'The optimal one-step predictor solves the normal equations with shifted autocorrelation lags, leaving only what the past cannot explain.',
          latex:
            '\\mathbf{R}_x\\,\\mathbf{h}_{opt} = \\mathbf{r}_x, \\qquad \\xi_{min} = r_x(0) - \\mathbf{r}_x^H\\mathbf{h}_{opt}',
          caption:
            'Because the target is the upcoming sample, the cross-correlation vector holds lags $\\mathbf{r}_x = [\\,r_x(1),\\ \\dots,\\ r_x(Q)\\,]^T$. The lower bars plot the measured error power alongside this design value for each length $Q$.',
        },
        {
          sentence:
            'For one complex tone $A e^{j2\\pi f_0 n}$ in white noise, the optimal predictor is a scaled steering vector whose error approaches the noise floor from above.',
          latex:
            '\\mathbf{h}_{opt} = \\mathbf{s}(-f_0)\\, e^{-j2\\pi f_0}\\, \\frac{\\mathrm{SNR}}{1 + Q\\cdot\\mathrm{SNR}}, \\qquad \\xi_{min} = \\sigma_w^2\\left(1 + \\frac{\\mathrm{SNR}}{1+Q\\cdot\\mathrm{SNR}}\\right)',
          caption:
            'Here $\\mathbf{s}(-f_0) = [1,\\ e^{-j2\\pi f_0},\\ \\dots,\\ e^{-j2\\pi f_0(Q-1)}]^T$ and $SNR = |A|^2/\\sigma_w^2$. As $SNR \\to 0$ the filter shrinks to zero, whereas as $SNR \\to \\infty$ at fixed noise power the error approaches $\\sigma_w^2(1 + 1/Q)$: the new sample’s noise plus the noise passed through the $Q$ taps.',
        },
        {
          sentence:
            'Because a real cosine splits into two conjugate complex tones, cancelling it requires two zeros and therefore two real taps.',
          latex:
            'A\\cos(2\\pi f_0 n + \\varphi) = \\tfrac{A}{2}e^{j\\varphi}e^{j2\\pi f_0 n} + \\tfrac{A}{2}e^{-j\\varphi}e^{-j2\\pi f_0 n} \\;\\Longrightarrow\\; H_{eq}(z) = 1 - 2\\cos(2\\pi f_0)\\,z^{-1} + z^{-2}',
          caption:
            'The optimal weights $\\mathbf{h}_{opt} = [2\\cos 2\\pi f_0,\\ -1]^T$ place zeros at $e^{\\pm j2\\pi f_0}$, matching the first step of the figure. In general, $M$ complex tones need $Q \\geq M$ complex taps and $M$ real tones need $Q \\geq 2M$ real taps.',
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
          'Each real cosine corresponds to a conjugate pair $e^{\\pm j2\\pi f_k}$ on the unit circle, so two tones place four marks that all require a zero for the error to vanish. Because a $Q$-tap predictor provides $Q$ zeros, $Q = 4$ is the shortest length that achieves zero error.',
      },
      transfer:
        'For an adaptive line enhancer receiving wideband and narrowband signals together, choose the decorrelation delay $D$ so that the wideband component forgets itself while the tones stay correlated, and state which signal appears at the prediction $y(n)$ and which appears at the error $e(n)$.',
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
      trap: 'Denoising a correlated signal $s(n)$ in white noise and equalizing a smeared channel $\\mathbf{c}$ look like separate design problems, even though both solve $\\mathbf{R}_x\\mathbf{h} = \\mathbf{r}_{xd}$ with a different desired signal $d(n)$. Solving the equations mechanically hides how the Wiener filter trades correlation against noise amplification on every tap.',
      object:
        'The figure runs both tasks side by side across its steps. First, a denoiser estimates a correlated signal $s(n) = a\\,s(n-1) + v(n)$ from noisy observations $x(n) = s(n) + w(n)$, plotting the optimal tap stems beside the error power curve for each filter length. Then an equalizer recovers symbols smeared by $x(n) = s(n) + c_1\\,s(n-1) + w(n)$, comparing the combined impulse response and stacked error bars of a zero-forcer against the Wiener filter.',
      payoff:
        'Every Wiener filter places weight only where past samples stay correlated with the target and discounts every tap for the noise it admits. In the denoiser, the faint single-sample stems decay as $0.8^k$, so the first two taps already capture nearly all the error reduction down to the dashed floor, and orthogonality compresses the minimum error to $\\xi_{\\min} = \\sigma_w^2\\,h_0$. Removing the signal’s memory collapses every older tap to zero. For the equalizer, total error splits into residual intersymbol interference plus amplified noise, $\\|\\mathbf{c} * \\mathbf{h} - \\boldsymbol{\\delta}\\|^2 + \\sigma_w^2\\|\\mathbf{h}\\|^2$: the zero-forcer drives the amber interference term down at the cost of a tall red noise bar, whereas the Wiener equalizer adds $\\frac{1}{SNR}\\mathbf{I}$ inside the inverse to balance both terms, behaving like a zero-forcer at high SNR and like a matched filter at low SNR.',
      equations: [
        {
          sentence:
            'In white-noise denoising, the cross-correlation equals the signal autocorrelation and the noise adds only to the diagonal.',
          latex:
            '\\left(\\mathbf{R}_s + \\sigma_w^2\\mathbf{I}\\right)\\mathbf{h}_{opt} = \\mathbf{r}_s, \\qquad \\mathbf{r}_s = [\\,r_s(0),\\ \\dots,\\ r_s(M-1)\\,]^T, \\qquad \\xi_{min} = r_s(0) - \\mathbf{h}_{opt}^T\\mathbf{r}_s = \\sigma_w^2\\,h_0',
          caption:
            'For the AR(1) signal, $r_s(m) = \\frac{\\sigma_v^2}{1-a^2}\\,a^{|m|}$. Orthogonality gives the compact error identity $\\xi_{\\min} = E\\{e\\,s\\} = -E\\{e\\,w(n)\\} = h_0\\sigma_w^2$.',
        },
        {
          sentence:
            'In channel equalization, the channel matrix shapes both correlations and the SNR smoothly shifts the solution from inversion to matching.',
          latex:
            '\\mathbf{x}(n) = \\mathbf{C}^H\\mathbf{s}(n) + \\mathbf{w}(n), \\qquad \\mathbf{h}_{opt} = \\left(\\mathbf{C}^H\\mathbf{C} + \\tfrac{1}{SNR}\\,\\mathbf{I}\\right)^{-1}\\mathbf{C}^H\\boldsymbol{\\delta}(n_0+1)',
          caption:
            'As $SNR \\to \\infty$ this reduces to the zero-forcer $(\\mathbf{C}^H\\mathbf{C})^{-1}\\mathbf{C}^H\\boldsymbol{\\delta}$, whereas as $SNR \\to 0$ it approaches the matched filter $SNR\\cdot\\mathbf{C}^H\\boldsymbol{\\delta}$, equal to $[c_{L-1}^*, \\dots, c_0^*]^T$ when $Q = L$ and $n_0 = L-1$.',
        },
        {
          sentence:
            'When the signals have nonzero means, subtracting the input mean before filtering and adding back the target mean yields the affine MMSE estimator.',
          latex:
            '\\hat{d}(n) = \\mathbf{h}_a^H\\left(\\mathbf{x}(n) - \\mathbf{m}_x\\right) + m_d, \\qquad \\mathbf{h}_a = \\mathbf{C}_x^{-1}\\mathbf{c}_{xd}, \\qquad \\xi_{min}^{affine} = \\sigma_d^2 - \\mathbf{c}_{xd}^H\\mathbf{C}_x^{-1}\\mathbf{c}_{xd}',
          caption:
            'Covariances replace correlations in the affine solution, while a purely linear filter pays a nonnegative penalty $\\xi_{min}^{linear} - \\xi_{min}^{affine} = \\frac{|m_d - \\mathbf{c}_{xd}^H\\mathbf{C}_x^{-1}\\mathbf{m}_x|^2}{1 + \\mathbf{m}_x^H\\mathbf{C}_x^{-1}\\mathbf{m}_x}$.',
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
          'Ten taps lower the error only slightly, from $0.462$ to $0.434$, and a hundred taps settle at that same $0.434$. Because correlation with $s(n)$ decays as $0.8^k$ and the two newest samples already carry most of the useful memory, those first two taps capture $95\\%$ of the total reduction any causal filter can achieve.',
      },
      transfer:
        'Solve the two-tap AR(1) denoiser by hand and verify it against the first step. Then write $\\mathbf{C}^H$ for a two-tap equalizer with $L = Q = 2$ and $n_0 = 1$, take the high-SNR and low-SNR limits, and explain why the high-SNR limit amplifies noise.',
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
