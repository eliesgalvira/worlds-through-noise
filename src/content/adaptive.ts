import type { LessonRecord } from '@/domain/types.ts'

export const adaptiveLesson: LessonRecord = {
  route: 'adaptive',
  ordinal: '05',
  title: 'Adaptive filtering',
  thesis:
    'Steepest descent rolls a ball down the Wiener bowl. LMS rolls the same ball in fog, NLMS and RLS pay for better eyesight, and Topic 5 is the price list.',
  intro: [
    'There are two reasons to stop solving the normal equations in one go. Inverting the matrix is expensive, and the world may not sit still long enough for its statistics to mean anything. Steepest descent answers the first with a loop that walks down the error bowl of Topic 4. LMS answers both by walking with the crudest reading of the slope there is: the one a single sample gives.',
    'Three things can be watched in every figure of this page: how long a step may be before the walk breaks down, how fast the walk gets down when the bowl is stretched, and what the cheap slope goes on costing after the walk has arrived. The last two modules go after the weak points, an input that changes power and a bowl that is stretched, and then put the algorithms to work on a real job: taking the echo out of a hands-free call.',
  ],
  modules: [
    {
      id: 'A1',
      title: 'Rolling downhill',
      question:
        'Why does one step size get down the bowl, another crawl, and a third fly off it?',
      trap: 'Steepest descent replaces the matrix inversion of Topic 4 with a loop: $\\mathbf{h}_{k+1} = \\mathbf{h}_k - \\mu(\\mathbf{R}_x\\mathbf{h}_k - \\mathbf{r}_{xd})$. The term in parentheses is half the slope of the error bowl where the filter stands, and the step size $\\mu$ says how far to move for a given slope. The loop is easy to memorize, and then a limit on $\\mu$ arrives as a commandment, set by one eigenvalue of $\\mathbf{R}_x$. Why that eigenvalue, and why that number?',
      object:
        'Put a ball on the bowl of Topic 4. Each iteration reads the slope where the ball stands and hops against it, by the slope times $\\mu$. The bowl has two axes of its own, the eigenvectors of $\\mathbf{R}_x$: one across the valley, where it is steep, and one along it, where it is shallow. Its curvatures along them are the eigenvalues $\\lambda_{\\max}$ and $\\lambda_{\\min}$. The bowl of the figure is the stretched one of the slides, a two-tap predictor of a narrowband signal, with eigenvalues 6.825 and 0.525.',
      payoff:
        'Along the axes of the bowl a hop has no cross terms. The ball is two balls, one on each axis, and one hop multiplies the distance of each from the bottom by a factor of its own, $1 - \\mu\\lambda_i$. In the figure the amber leg is the steep one and the blue leg the shallow one, and on the logarithmic panel each falls along its own straight line. Everything else is read off that factor. The descent holds while every $|1 - \\mu\\lambda_i| < 1$, and the steepest axis is the first to break the rule: $0 < \\mu < 2/\\lambda_{\\max}$. When the eigenvalues are unknown the trace is a safe stand-in, $2/\\operatorname{tr}(\\mathbf{R}_x) = 2/(Q P_x)$, because the trace is the sum of all the eigenvalues and so at least the largest. A stretched bowl is slow because the step that suits the steep axis hardly moves the ball along the shallow one, and $\\mu_{opt} = 2/(\\lambda_{\\max} + \\lambda_{\\min})$ is the step where the two factors are equal in size. Regularization adds $\\alpha$ to every eigenvalue the descent feels, which helps the small one far more than the large one. Its price is the third step of the figure: the ball rests at $\\mathbf{h}_r$, beside the bottom, with an excess error $\\Delta\\xi(\\mathbf{h}_r) > 0$ that no number of hops removes.',
      equations: [
        {
          sentence:
            'Each part of the error along an axis of the bowl shrinks by itself, by a factor set by the eigenvalue of that axis.',
          latex:
            'z_{k,i} = (1 - \\mu\\lambda_i)^{k}\\, z_{0,i}, \\qquad 0 < \\mu < \\frac{2}{\\lambda_{\\max}}',
          caption:
            '$\\mathbf{z}_k = \\mathbf{U}^H(\\mathbf{h}_k - \\mathbf{h}_{opt})$ is the error along the axes of the bowl: the two legs of the figure. With regularization, read $\\lambda_i + \\alpha$ for $\\lambda_i$ and $\\mathbf{h}_r$ for $\\mathbf{h}_{opt}$.',
        },
        {
          sentence:
            'Without eigenvalues, bound the step with the trace. With them, balance the two worst axes.',
          latex:
            '0 < \\mu \\le \\frac{2}{\\operatorname{tr}(\\mathbf{R}_x)} = \\frac{2}{Q\\,P_x}, \\qquad \\mu_{opt} = \\frac{2}{\\lambda_{\\max}+\\lambda_{\\min}}',
        },
        {
          sentence:
            'The number of iterations that shrinks every part by $\\epsilon$ grows with the spread of the eigenvalues, and $\\alpha$ reduces that spread.',
          latex:
            'N_{it} \\ge \\frac{-\\ln\\epsilon}{2\\beta}\\,\\frac{\\lambda_{\\max}+\\alpha}{\\lambda_{\\min}+\\alpha}, \\qquad \\mu = \\beta\\,\\frac{2}{\\lambda_{\\max}+\\alpha}',
          caption:
            'For a small fraction $\\beta$ of the limit, so that $\\ln(1 - \\mu(\\lambda_{\\min}+\\alpha)) \\approx -\\mu(\\lambda_{\\min}+\\alpha)$.',
        },
      ],
      prediction: {
        question:
          'The step is set so that one hop removes the whole steep part of the error, $\\mu = 1/\\lambda_{\\max}$. How much of the shallow part is left after that hop?',
        options: [
          { label: 'None: one hop reaches the bottom', correct: false },
          { label: 'About half of it', correct: false },
          { label: 'Twelve thirteenths of it', correct: true },
        ],
        answer:
          'One hop multiplies the part of the error along each axis of the bowl by $1 - \\mu\\lambda_i$. With $\\mu = 1/\\lambda_{\\max}$ the steep factor is $0$ and the shallow one is $1 - \\lambda_{\\min}/\\lambda_{\\max} = 1 - 1/13 \\approx 0.92$. The steep part is gone in a single hop and the shallow part has hardly moved, which is the long crawl along the valley. A step that suits one axis does not suit the other, and the more the bowl is stretched, the worse the best compromise is.',
      },
      transfer:
        'Final Jun 2025, Ex. 3: speech is highly correlated and makes the canceller crawl. Show that the descent with $\\mathbf{R}_x + \\alpha\\mathbf{I}$ converges to $\\mathbf{h}_r$ for $0 < \\mu < 2/(\\lambda_{\\max}+\\alpha)$, and price the excess error of $\\mathbf{h}_r$ along each axis of the bowl. The workbook below walks it.',
      examRefs: [
        'Slides T5 Examples 2–3: spread 1.71 against 13, trajectories, $\\mu = 0.25$ converges and $\\mu = 0.2934$ diverges',
        'Final Jun 2025, Ex. 3: regularization against the spread of the eigenvalues',
      ],
    },
    {
      id: 'A2',
      title: 'Descending in fog',
      question:
        'What does LMS lose by reading the slope from a single sample, and what does it buy?',
      trap: 'LMS is steepest descent with the slope replaced by what one sample says of it: $\\mathbf{h}(n+1) = \\mathbf{h}(n) + \\mu\\,\\mathbf{x}(n)\\,e^*(n)$, where $e(n)$ is the error the filter has just made on sample $n$. It looks like steepest descent with a typo: where did the expectation go? And the slides give its result a name, misadjustment, that sounds like a nuisance of the implementation and not like a law.',
      object:
        'The canceller of Topic 4 with a clean reference is the smallest place to watch it. One microphone hears music plus jackhammer, $x(n) = s(n) + w(n)$, the other hears the jackhammer alone, $y(n) = w(n)$, and a single gain $h$ gives the output $z(n) = x(n) - h\\,y(n)$. Its error power is a parabola in $h$, and steepest descent would roll a ball down it by the true slope. LMS has to do without the parabola. From each sample it takes the product of the two signals it does have, $y(n)\\,z(n)$, and moves the gain by $\\mu$ times that.',
      payoff:
        'One sample gives the kick $\\mu\\,y(n)\\,z(n) = \\mu\\,w(n)\\,s(n) + \\mu\\,w^2(n)\\,(h_{opt} - h)$. Its average is $\\mu(h_{opt} - h)$, the step of steepest descent, which is why the ink line of the first step stands where the descent would land. But the first term does not care where the ball is. It is there at the bottom too, so the gain never rests. The walk settles into a spread around $h_{opt}$ that the slides give as $\\sigma_h^2 \\approx \\frac{\\mu}{2}\\xi_{\\min}$ for a small step, the blue band of the second step, and the chord across the parabola is what that spread costs: an error power of $\\xi_{\\min} + \\sigma_h^2$ on average. For this canceller the output SNR is then $2/\\mu$. Halve the step and the SNR doubles, and the walk takes twice as long to arrive. With the Gaussian reference of the figure the spread is exactly $\\mu/(2 - 3\\mu)$: close to $\\mu/2$ while the step is small, and with no finite value from $\\mu = 2/3$ on, far below the $2/P_y$ that keeps the mean of the gain converging. And when the best gain moves, the third step shows the other side of the same coin. A small step lags and a large one jitters, so the step that tracks best is neither.',
      equations: [
        {
          sentence:
            'Replace the expectation by the sample: the whole algorithm is one product and one nudge for each coefficient.',
          latex:
            '\\mathbf{h}(n+1) = \\mathbf{h}(n) + \\mu\\,\\mathbf{x}(n)\\,e^*(n), \\qquad e(n) = d(n) - \\mathbf{h}^H(n)\\mathbf{x}(n)',
          caption:
            'It converges in the mean for the same $0 < \\mu < 2/\\lambda_{\\max}$ as steepest descent. In the canceller of the figure the filter input is $y(n)$ and the error is the output $z(n)$, so the nudge is $\\mu\\,y(n)\\,z(n)$.',
        },
        {
          sentence:
            'The fog never clears: once the walk has arrived, the coefficients keep a variance and the error keeps an excess.',
          latex:
            '\\operatorname{Cov}(\\mathbf{h}(n)) \\approx \\frac{\\mu}{2}\\,\\xi_{\\min}\\,\\mathbf{I}, \\qquad \\mathcal{M} = \\frac{\\xi - \\xi_{\\min}}{\\xi_{\\min}} \\approx \\frac{\\mu}{2}\\operatorname{tr}(\\mathbf{R}_x)',
          caption:
            'Both hold for small steps. The trace appears because $\\Delta\\xi = \\operatorname{tr}(\\mathbf{R}_x\\operatorname{Cov}(\\mathbf{h}))$.',
        },
        {
          sentence:
            'For the canceller of one gain with a Gaussian reference the spread obeys an exact recursion, and its steady value is the blue band of the figure.',
          latex:
            'E\\{\\delta^2(n+1)\\} = (1 - 2\\mu + 3\\mu^2)\\,E\\{\\delta^2(n)\\} + \\mu^2 \\;\\Longrightarrow\\; \\sigma_h^2 = \\frac{\\mu}{2 - 3\\mu}',
          caption:
            'Here $\\delta(n) = h(n) - h_{opt}$ and $P_y = \\xi_{\\min} = 1$. It follows from $\\delta(n+1) = (1 - \\mu w^2(n))\\,\\delta(n) + \\mu\\,w(n)\\,s(n)$ and $E\\{w^4\\} = 3$. For a small step it is the $\\frac{\\mu}{2}\\xi_{\\min}$ of the slides, and from $\\mu = 2/3$ on it has no finite value. The figure prints the variance measured on 25 walks beside both.',
        },
      ],
      prediction: {
        question:
          'With a small step, $\\mu = 0.05$, the walk has settled around the best gain. Halve the step. What happens to the spread of the gain?',
        options: [
          { label: 'Its variance halves, about', correct: true },
          { label: 'Its variance falls to a quarter', correct: false },
          { label: 'Nothing: the noise is the same', correct: false },
        ],
        answer:
          'The variance halves, about. Half the step makes every kick half as long, which alone would quarter the variance. But the pull back toward the bottom is $\\mu(h_{opt} - h)$ on average, and it is halved too, so each kick is undone half as fast. The balance leaves a variance in proportion to the step: $\\frac{\\mu}{2}\\xi_{\\min}$ for a small one, and for this Gaussian reference exactly $\\mu/(2 - 3\\mu)$, which is $0.0270$ and then $0.0130$.',
      },
      transfer:
        'Final Jun 2026, Ex. 2, parts e to g: write $c(n) = y(n)\\,z(n)$ for the scalar canceller, use $\\operatorname{Cov}(h) = \\frac{\\mu}{2}\\xi_{\\min}$ to get $\\sigma_h^2$, and express the output SNR as a function of $\\mu$. The figure is this exercise, and the workbook below walks it.',
      examRefs: [
        'Final Jun 2026, Ex. 2 (e–g): LMS on the scalar canceller, SNR against $\\mu$',
        'Slides T5 §3: convergence in the mean, covariance of the coefficients, misadjustment',
      ],
    },
    {
      id: 'A3',
      title: 'Three pairs of eyes',
      question:
        'When the input gets louder, or stretches the bowl, or the system changes, which algorithm copes and what does it cost?',
      trap: 'A step size for LMS is chosen for one input power and one bowl, and both belong to the input, not to you. A speaker gets louder, and every eigenvalue grows. The input is strongly correlated, and the bowl stretches. Normalized LMS (NLMS) and recursive least squares (RLS) are usually listed as two more recursions to memorize, with no word on what each one is for.',
      object:
        'Give the walker in the fog better equipment. LMS moves the filter by $\\mu\\,e(n)\\,\\mathbf{x}(n)$. NLMS carries a power meter: it divides its step by $\\varepsilon + \\|\\mathbf{x}(n)\\|^2$, the energy now in the filter. RLS carries a map: it keeps a running estimate $\\hat{\\mathbf{R}}_x(n)$ of the whole bowl, in which older samples fade by a factor $\\lambda$ at every step, and it goes straight to the bottom of that estimated bowl. In the figure all three learn the same system of two taps from the same data. This $\\lambda$ without a subscript is the forgetting factor, not an eigenvalue.',
      payoff:
        'One sample leaves a whole line of filters that would have explained it, and an update moves the filter straight toward that line, along $\\mathbf{x}(n)$. The share of the way that LMS covers is $\\mu\\|\\mathbf{x}(n)\\|^2$. It grows with the energy of the sample, lands beyond the line past 1, and lands further away than it started past 2. That is the whole story of the power jump: four times the power is four times the share, and a step that was comfortable becomes one that overshoots on a good part of the samples, although $\\mu$ may still be under the $2/\\lambda_{\\max}$ that only keeps the mean converging. NLMS covers $\\tilde{\\mu}\\|\\mathbf{x}(n)\\|^2/(\\varepsilon + \\|\\mathbf{x}(n)\\|^2)$, close to $\\tilde{\\mu}$ at every level, which makes it the usual choice for speech. It still crawls on a stretched bowl, because one number per sample cannot make a bowl round. RLS can: multiplying the hop by its estimate of $\\mathbf{R}_x^{-1}$ rounds every bowl, at about $3Q^2$ products per sample where LMS needs $2Q$. And every one of the three has a knob with the same trade inside. $\\mu$, $\\tilde{\\mu}$ and $1 - \\lambda$ all say how much to trust the newest sample: trust it more and the filter follows a change sooner, on a noisier floor.',
      equations: [
        {
          sentence:
            'NLMS is LMS with the step divided by the input energy in the filter, so scaling the input changes nothing.',
          latex:
            '\\mathbf{h}(n+1) = \\mathbf{h}(n) + \\frac{\\tilde{\\mu}}{\\varepsilon + \\|\\mathbf{x}(n)\\|^2}\\,\\mathbf{x}(n)\\,e^*(n), \\qquad 0 < \\tilde{\\mu} < 2',
          caption:
            'The slides write it as $\\mu(n) = \\frac{2\\alpha}{P_{\\min} + Q\\hat{P}_x(n)}$ with $0 < \\alpha < 1$: $\\tilde{\\mu} = 2\\alpha$, and $\\varepsilon = P_{\\min}$ keeps the step finite in silences. The figure runs it with $\\tilde{\\mu} = 0.5$.',
        },
        {
          sentence:
            'RLS solves the normal equations of Topic 4 at every sample, with averages that fade exponentially.',
          latex:
            '\\mathbf{h}(n) = \\hat{\\mathbf{R}}_x^{-1}(n)\\,\\hat{\\mathbf{r}}_{xd}(n), \\qquad \\hat{\\mathbf{R}}_x(n) = \\lambda\\hat{\\mathbf{R}}_x(n-1) + \\mathbf{x}(n)\\mathbf{x}^T(n)',
          caption:
            'Real signals. $\\hat{\\mathbf{r}}_{xd}(n)$ fades in the same way with $\\mathbf{x}(n)d(n)$. The memory is about $1/(1-\\lambda)$ samples: the band over the last step of the figure.',
        },
        {
          sentence:
            'The matrix inversion lemma updates the inverse $\\mathbf{P}(n) = \\hat{\\mathbf{R}}_x^{-1}(n)$ directly: no inversion, only products, about $3Q^2$ of them.',
          latex:
            '\\begin{aligned} \\mathbf{k}(n) &= \\frac{\\mathbf{P}(n-1)\\mathbf{x}(n)}{\\lambda + \\mathbf{x}^T(n)\\mathbf{P}(n-1)\\mathbf{x}(n)} \\\\ \\mathbf{h}(n) &= \\mathbf{h}(n-1) + \\mathbf{k}(n)\\left(d(n) - \\mathbf{h}^T(n-1)\\mathbf{x}(n)\\right) \\\\ \\mathbf{P}(n) &= \\lambda^{-1}\\left(\\mathbf{P}(n-1) - \\mathbf{k}(n)\\mathbf{x}^T(n)\\mathbf{P}(n-1)\\right) \\end{aligned}',
          caption:
            'Start from $\\mathbf{h}(0) = \\mathbf{0}$ and $\\mathbf{P}(0) = \\delta^{-1}\\mathbf{I}$ with a small $\\delta$. Compare the second line with LMS: the gain $\\mathbf{k}(n)$ takes the place of $\\mu\\,\\mathbf{x}(n)$. Here $\\mathbf{h}(n)$ has already used sample $n$, and in LMS that filter is called $\\mathbf{h}(n+1)$.',
        },
      ],
      prediction: {
        question:
          'LMS with $\\mu = 0.25$ and NLMS have both settled when the input becomes four times as powerful. The system stays the same. What does each one do?',
        options: [
          { label: 'Both carry on: the system did not change', correct: false },
          { label: 'LMS breaks down and NLMS carries on', correct: true },
          { label: 'Both break down', correct: false },
        ],
        answer:
          'LMS breaks down and NLMS carries on. Four times the power makes every sample twice as large, and the share of the way that an LMS update covers, $\\mu\\|\\mathbf{x}(n)\\|^2$, four times as large. Before the jump that share was $0.5$ on average. After it the average is $2$, the share at which a hop ends as far from its line as it began, and more than a third of the hops end further. The taps run off. The step is still under the bound $2/\\lambda_{\\max} = 0.5$ of the louder input, but that bound only keeps the mean of the taps converging. NLMS divides by the energy that grew, covers the share it covered before, and goes on.',
      },
      transfer:
        'Collection, Ex. 5.7(7): only the far-end speaker talks, and their power drops. Argue from $\\mathbf{R}_x \\to a\\,\\mathbf{R}_x$ with $a < 1$ what happens to $\\mathbf{h}_{opt}$, to the spread, to the admissible $\\mu$, to the speed of LMS and to its misadjustment. Then say which of these NLMS restores.',
      examRefs: [
        'Slides T5 §3: NLMS, and LMS against NLMS on a speech predictor (Example 4)',
        'Slides T5 §3 names RLS as the costlier alternative that converges faster. Its recursion here is extra material',
        'Collection, Ex. 5.7(7): LMS when the input power changes',
      ],
    },
    {
      id: 'A4',
      title: 'The echo in the room',
      question:
        'How does a hands-free phone keep the far end from hearing its own echo, while the room changes and the other person talks?',
      trap: 'An echo canceller seems to need silence. The microphone hears the echo of the loudspeaker and the near-end speaker at once, the filter is told to make its error small, and the error has a person talking in it. Why does it not cancel the person too? And when the error never goes to zero, is the filter failing?',
      object:
        'Two sounds reach the microphone. One is the far-end voice $x(n)$ after the room: a copy of something the phone already has, filtered by the echo path $\\mathbf{c}$. The other is the near-end voice $v(n)$, which the phone has never seen. The adaptive filter has six taps. It builds a combination of the six latest far-end samples, subtracts it from what the microphone hears, and sends what is left to the far end. That same leftover is the error its updates work with.',
      payoff:
        'Two numbers describe the job. The best taps are the room itself, $\\mathbf{h}_{opt} = \\mathbf{c}$, whoever is talking: the ink outlines of the figure. The floor is the near-end voice, $\\xi_{\\min} = P_v$, and it is not a failure, it is the product. This is the canceller of the second module with six taps, where the far-end voice plays the jackhammer and the near-end voice plays the music. When the room changes the outlines jump and the bars follow one update at a time, so for a while the filter subtracts an echo that is no longer there. And the voice it protects is also the noise that shakes its taps: the misadjustment is a fraction of $\\xi_{\\min}$, so a voice 10 dB louder leaves about 10 dB more echo, with the same step and the same best taps. That is why real cancellers slow down or freeze the update when both people talk, which is called double talk, and always when the far end is silent: with $\\mathbf{R}_x \\to \\mathbf{0}$ the bowl is flat, every $\\mathbf{h}$ is as good as any other, and any noise makes the taps wander.',
      equations: [
        {
          sentence:
            'What is sent is the near-end voice plus the echo that the wrong taps leave. The voice is out of reach of the filter.',
          latex:
            'e(n) = d(n) - \\mathbf{h}^T\\mathbf{x}(n) = v(n) + (\\mathbf{c} - \\mathbf{h})^T\\mathbf{x}(n) \\;\\Longrightarrow\\; \\mathbf{h}_{opt} = \\mathbf{c}, \\quad \\xi_{\\min} = P_v',
          caption:
            'With $d(n) = \\mathbf{c}^T\\mathbf{x}(n) + v(n)$ and $v(n)$ uncorrelated with $x(n)$. The second term is the echo left, which the figure can draw because it knows $v(n)$.',
        },
        {
          sentence:
            'ERLE compares the echo power before and after the filter, so a louder voice lowers it through the misadjustment.',
          latex:
            '\\mathrm{ERLE} = 10\\log_{10}\\frac{\\mathbf{c}^T\\mathbf{R}_x\\mathbf{c}}{E\\{((\\mathbf{c}-\\mathbf{h})^T\\mathbf{x}(n))^2\\}} \\approx 10\\log_{10}\\frac{\\mathbf{c}^T\\mathbf{R}_x\\mathbf{c}}{\\mathcal{M}\\,P_v}',
          caption:
            'ERLE stands for echo return loss enhancement, the green curve of the figure. The last step is the steady state of the second module, $\\Delta\\xi = \\mathcal{M}\\,\\xi_{\\min}$. For LMS, $\\mathcal{M} \\approx \\frac{\\mu}{2}QP_x$ in a stationary call. The figure runs NLMS with $\\tilde{\\mu} = 0.2$ on signals that rise and fall like speech, and measures both powers over the 60 samples up to the instant chosen.',
        },
      ],
      prediction: {
        question:
          'The canceller has settled and the near-end speaker raises their voice by 10 dB. The room does not change. What happens to the best taps and to the echo left in what is sent?',
        options: [
          {
            label: 'The best taps move, and more echo is left',
            correct: false,
          },
          { label: 'The best taps stay, and more echo is left', correct: true },
          {
            label: 'Nothing: the voice is not the filter’s business',
            correct: false,
          },
        ],
        answer:
          'The best taps stay: $\\mathbf{h}_{opt} = \\mathbf{c}$ is the room, and nothing in the room has moved. But every update carries the voice in its error, so a louder voice shakes the taps harder around the room. The floor $\\xi_{\\min} = P_v$ rises by 10 dB and the excess $\\mathcal{M}\\,\\xi_{\\min}$ rises with it: about 10 dB more echo left in what is sent, with the same step.',
      },
      transfer:
        'Collection, Ex. 5.7: both people are talking and the near-end speaker stops. Show that $\\mathbf{h}_{opt}$, $\\mathbf{R}_x$ and the stability bound stay the same, and that $\\xi_{\\min}$ falls to 0. Then take the case where only the near-end speaker talks, and explain why the update should stop.',
      examRefs: [
        'Collection, Ex. 5.7, solved in Slides T5 §3: hands-free echo canceller with LMS',
        'Final Jun 2025, Ex. 3(a): $\\mathbf{h}_{opt} = \\mathbf{c}$ and $\\xi_{\\min} = P_v$',
      ],
    },
  ],
  workedProblems: [
    {
      id: 'wp-echo-dga',
      source: 'Final, June 2025, Ex. 3',
      title: 'Echo cancellation: regularize the bowl, then descend it',
      why: 'The problem the first module points to, worked in full. Identifying an acoustic echo path gives $\\mathbf{h}_{opt} = \\mathbf{c}$ exactly, the regularization $\\mathbf{R}_x + \\alpha\\mathbf{I}$ moves the bottom of the bowl by an amount you price along each of its axes, and steepest descent is shown to converge to that moved bottom under the limit $2/(\\lambda_{\\max} + \\alpha)$. What it buys is a rounder bowl that is descended faster.',
      statement: [
        {
          kind: 'text',
          content:
            'In hands-free audio, a loudspeaker emits a signal $x(n)$ that the microphone picks up through the room, as an echo that adds to the local audio $v(n)$. The signals $x(n)$ and $v(n)$ are stationary random processes, real, independent and of zero mean. The acoustic channel between the loudspeaker and the microphone is modelled as an FIR filter $\\mathbf{c} = \\allowbreak {[c(0), c(1), \\dots, c(Q-1)]^T}$ whose order $Q$ is known. The microphone captures $d(n) = \\mathbf{c}^T\\mathbf{x}(n) + v(n)$, and an adaptive filter $\\mathbf{h}$ forms the error $e(n) = d(n) - \\mathbf{h}^T\\mathbf{x}(n)$.',
        },
        {
          kind: 'text',
          content:
            'Because the data are highly correlated, a suboptimal filter $\\mathbf{h}_r$ is considered: in solving the system of equations, the exact correlation matrix is replaced by the regularized one,',
        },
        {
          kind: 'math',
          content: '\\hat{\\mathbf{R}}_x = \\mathbf{R}_x + \\alpha\\mathbf{I}',
        },
        {
          kind: 'text',
          content:
            'where $\\alpha > 0$ is the regularization parameter. The regularized solution is then to be computed iteratively, with the steepest-descent algorithm.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Find the coefficients of the Wiener filter $\\mathbf{h}_{opt}$ that minimizes the mean squared error $\\xi(\\mathbf{h}) = E[e(n)^2]$. From the expression obtained, show explicitly how $\\mathbf{h}_{opt}$ depends on $\\mathbf{c}$, and find the minimum error power $\\xi_{\\min}$.',
          uses: [0],
          steps: [
            {
              title: 'Write the generic Wiener solution',
              body: 'The normal equations, as always. The work is in evaluating the cross-correlation for this desired signal.',
              latex:
                '\\mathbf{h}_{opt} = \\mathbf{R}_x^{-1}\\mathbf{r}_{xd}, \\qquad \\mathbf{r}_{xd} = E\\{\\mathbf{x}(n)\\,d(n)\\}',
            },
            {
              title: 'Substitute the echo model',
              body: 'With $d(n) = \\mathbf{c}^T\\mathbf{x}(n) + v(n)$ and $v(n)$ independent of $x(n)$, the cross-correlation is the echo path multiplied by the data matrix, and the inverse then undoes that product exactly.',
              latex:
                '\\mathbf{r}_{xd} = E\\{\\mathbf{x}(n)\\mathbf{x}^T(n)\\}\\,\\mathbf{c} = \\mathbf{R}_x\\mathbf{c} \\;\\Longrightarrow\\; \\mathbf{h}_{opt} = \\mathbf{c}, \\qquad \\xi_{\\min} = P_d - \\mathbf{r}_{xd}^T\\mathbf{h}_{opt} = P_v',
              note: 'Identification in its purest form: the bottom of the bowl is the echo path, and the error left there is exactly the local audio, the signal you wanted to keep.',
            },
          ],
          answer: {
            sentence:
              'The best canceller copies the acoustic channel, $\\mathbf{h}_{opt} = \\mathbf{c}$, and the least error power is the power of the local audio, $P_v$: the echo is removed whole.',
            latex:
              '\\mathbf{h}_{opt} = \\mathbf{c}, \\qquad \\xi_{\\min} = P_v',
          },
        },
        {
          label: 'b',
          prompt:
            'Find the increase of the mean squared error $\\Delta\\xi$ when $\\mathbf{h}_r$ is used in place of $\\mathbf{h}_{opt}$. Express it in terms of $\\alpha$, of the eigenvalues $\\lambda_i$ of $\\mathbf{R}_x$ and of the elements of the vector $\\tilde{\\mathbf{c}} = \\mathbf{U}^T\\mathbf{c}$, where the columns of $\\mathbf{U}$ are the eigenvectors of $\\mathbf{R}_x$.',
          uses: [1, 2, 'where $\\alpha > 0$ is the regularization parameter.'],
          after: ['a'],
          steps: [
            {
              title: 'Write the excess as a quadratic form in the miss',
              body: 'Any filter away from the bottom pays the curvature of the bowl on its distance from it, here $\\mathbf{h}_{opt} - \\mathbf{h}_r$, with $\\mathbf{h}_r = (\\mathbf{R}_x + \\alpha\\mathbf{I})^{-1}\\mathbf{r}_{xd}$ and $\\mathbf{r}_{xd} = \\mathbf{R}_x\\mathbf{c}$ from part a.',
              latex:
                '\\Delta\\xi = (\\mathbf{h}_{opt} - \\mathbf{h}_r)^T\\,\\mathbf{R}_x\\,(\\mathbf{h}_{opt} - \\mathbf{h}_r) = (\\mathbf{c} - \\mathbf{h}_r)^T\\,\\mathbf{R}_x\\,(\\mathbf{c} - \\mathbf{h}_r)',
            },
            {
              title: 'Diagonalize everything at once',
              body: 'With $\\mathbf{R}_x = \\mathbf{U}\\boldsymbol{\\Lambda}\\mathbf{U}^T$ the regularized matrix is $\\mathbf{U}(\\boldsymbol{\\Lambda} + \\alpha\\mathbf{I})\\mathbf{U}^T$, diagonal in the same basis. So the miss splits by direction: each component of the echo path is shrunk by $\\lambda_i/(\\lambda_i + \\alpha)$.',
              latex:
                '\\mathbf{c} - \\mathbf{h}_r = \\mathbf{U}\\left(\\mathbf{I} - (\\boldsymbol{\\Lambda} + \\alpha\\mathbf{I})^{-1}\\boldsymbol{\\Lambda}\\right)\\tilde{\\mathbf{c}} \\;\\Longrightarrow\\; \\Delta\\xi = \\sum_{i=1}^{Q} \\frac{\\alpha^2\\,\\lambda_i}{(\\lambda_i + \\alpha)^2}\\,\\tilde{c}_i^2',
              note: 'The toll is heaviest where $\\lambda_i \\approx \\alpha$, and the directions with $\\lambda_i \\gg \\alpha$ hardly notice. In exchange, $\\hat{\\mathbf{R}}_x$ is always invertible.',
            },
          ],
          answer: {
            sentence:
              'Regularization moves the bottom of the bowl a little, and the bill comes itemized by axis: $\\alpha^2\\lambda_i/(\\lambda_i + \\alpha)^2$ times the energy of the echo path along that axis.',
            latex:
              '\\Delta\\xi = \\sum_i \\frac{\\alpha^2 \\lambda_i}{(\\lambda_i + \\alpha)^2}\\,\\tilde{c}_i^2',
          },
        },
        {
          label: 'c',
          prompt:
            'Write the equation of the steepest-descent algorithm for the minimization of the mean squared error, and replace in it the exact correlation matrix by the regularized matrix $\\hat{\\mathbf{R}}_x$.',
          uses: [
            2,
            'The regularized solution is then to be computed iteratively, with the steepest-descent algorithm.',
          ],
          steps: [
            {
              title: 'Step against the slope, with the matrix replaced',
              body: 'The slope of the mean squared error is $\\nabla\\xi(\\mathbf{h}) = -2(\\mathbf{r}_{xd} - \\mathbf{R}_x\\mathbf{h})$. Put $\\hat{\\mathbf{R}}_x$ in the place of $\\mathbf{R}_x$, step against it, and let $\\mu$ absorb the factor 2, as the printed solution does.',
              latex:
                '\\mathbf{h}_{k+1} = \\mathbf{h}_k + \\mu\\left(\\mathbf{r}_{xd} - \\hat{\\mathbf{R}}_x\\mathbf{h}_k\\right) = \\left((1 - \\mu\\alpha)\\mathbf{I} - \\mu\\mathbf{R}_x\\right)\\mathbf{h}_k + \\mu\\,\\mathbf{r}_{xd}',
            },
          ],
          answer: {
            sentence:
              'The recursion of the first module, where the regularization shows as a leak $(1 - \\mu\\alpha)$ on the coefficients.',
            latex:
              '\\mathbf{h}_{k+1} = ((1-\\mu\\alpha)\\mathbf{I} - \\mu\\mathbf{R}_x)\\,\\mathbf{h}_k + \\mu\\mathbf{r}_{xd}',
          },
        },
        {
          label: 'd',
          prompt:
            'Show that the algorithm obtained in part c converges to the suboptimal solution $\\mathbf{h}_r$, and deduce the largest step size that guarantees convergence.',
          uses: [1, 2],
          after: ['b', 'c'],
          steps: [
            {
              title: 'Move the origin to the target, then turn to the axes',
              body: 'Define $\\Delta\\mathbf{h} = \\mathbf{h} - \\mathbf{h}_r$ and use $\\mathbf{r}_{xd} = \\hat{\\mathbf{R}}_x\\mathbf{h}_r$: the recursion becomes a pure contraction of the miss. Turning with $\\mathbf{z} = \\mathbf{U}^T\\Delta\\mathbf{h}$ splits it by coordinate.',
              latex:
                '\\Delta\\mathbf{h}_{k+1} = (\\mathbf{I} - \\mu\\hat{\\mathbf{R}}_x)\\,\\Delta\\mathbf{h}_k \\;\\Longrightarrow\\; \\mathbf{z}_{k+1} = \\left((1-\\mu\\alpha)\\mathbf{I} - \\mu\\boldsymbol{\\Lambda}\\right)\\mathbf{z}_k',
            },
            {
              title: 'Bound every coordinate',
              body: 'Each coordinate is multiplied by $1 - \\mu(\\alpha + \\lambda_i)$ at every iteration. It goes to zero, and with it $\\mathbf{h}_k$ goes to $\\mathbf{h}_r$, when every factor is smaller than one in size. The steepest axis decides.',
              latex:
                '\\left|1 - \\mu(\\alpha + \\lambda_i)\\right| < 1 \\;\\; \\forall i \\;\\Longrightarrow\\; 0 < \\mu < \\frac{2}{\\lambda_{\\max} + \\alpha}',
              note: 'The gain the exam is after: the ratio between the two extreme factors improves from $\\lambda_{\\max}/\\lambda_{\\min}$ to $(\\alpha + \\lambda_{\\max})/(\\alpha + \\lambda_{\\min})$. Regularization rounds the bowl, so correlated speech no longer cripples the descent. That is the reason to accept the $\\Delta\\xi$ of part b.',
            },
          ],
          answer: {
            sentence:
              'The descent converges to the regularized bottom for $\\mu < 2/(\\lambda_{\\max} + \\alpha)$, and the spread of the eigenvalues, which is what made speech hard, is smaller.',
            latex: '0 < \\mu < \\frac{2}{\\lambda_{\\max} + \\alpha}',
          },
        },
      ],
    },
    {
      id: 'wp-two-mics-lms',
      source: 'Final, June 19 2026, Ex. 2, parts e–g (of a–g)',
      title: 'LMS keeps the canceller honest, and charges for it',
      why: 'What the second module measures, computed by hand on the simplest filter there is: one coefficient. You get the LMS update from the general rule, the variance of the gain $\\sigma_h^2 = \\mu/2$ from the covariance formula, and an output SNR that reads $2/\\mu$. The step size is the price of the noise floor.',
      statement: [
        {
          kind: 'text',
          content:
            'Continuation of the two-microphone canceller of the Wiener page: $x(n) = s(n) + w(n)$, reference $y(n) = \\alpha\\,s(n) + w(n)$, output $z(n) = x(n) - h\\,y(n)$. Suppose from now on that $\\alpha = 0$ and that the coefficient $h$ is to be computed with the adaptive LMS algorithm, following the recursion',
        },
        {
          kind: 'math',
          content: 'h(n+1) = h(n) + \\mu\\,c(n)',
        },
        {
          kind: 'text',
          content:
            'where $\\mu$ is a positive value small enough to ensure convergence in the mean to the solution of part b, $h_{opt} = 1$. Suppose next that the algorithm has converged and is in its steady state. We model $h(n)$ as a process of mean 1 and variance $\\sigma_h^2$, independent of the music and of the jackhammer.',
        },
      ],
      related: {
        text: 'Back to parts a to d on the Wiener page: the fixed gain that LMS is after',
        href: '/wiener#wp-two-mics',
      },
      parts: [
        {
          label: 'e',
          prompt: 'Specify the signal $c(n)$.',
          uses: [
            'Suppose from now on that $\\alpha = 0$ and that the coefficient $h$ is to be computed with the adaptive LMS algorithm, following the recursion',
            1,
          ],
          steps: [
            {
              title: 'Recall what LMS multiplies',
              body: 'The LMS update is always the error signal times the input of the filter. Here the error is the output of the canceller, $z(n)$, and the input of the filter is the reference $y(n)$. With $\\alpha = 0$, $y(n) = w(n)$.',
              latex: 'c(n) = z(n)\\,y(n) = z(n)\\,w(n)',
            },
          ],
          answer: {
            sentence:
              'The slope read from one sample: the error times the input, with no expectation anywhere. That is all of LMS.',
            latex: 'c(n) = z(n)\\,w(n)',
          },
        },
        {
          label: 'f',
          prompt:
            'Express $\\sigma_h^2$ as a function of $\\mu$. Hint: start from the general expression of the covariance of the LMS coefficients.',
          uses: [
            'We model $h(n)$ as a process of mean 1 and variance $\\sigma_h^2$, independent of the music and of the jackhammer.',
          ],
          steps: [
            {
              title: 'Write the covariance of the coefficients in steady state',
              body: 'In steady state the covariance of the LMS coefficients is proportional to the step size and to the minimum Wiener error.',
              latex:
                '\\mathbf{C}_h = \\frac{\\mu}{2}\\,\\xi_{\\min}\\,\\mathbf{I}',
            },
            {
              title: 'Evaluate the minimum error of this problem',
              body: 'With $\\alpha = 0$ the output power is $P_z = 1 + (1-h)^2$, least at $h = 1$, where $\\xi_{\\min} = P_z^{\\min} = 1$: the music that is left. With one coefficient the matrix is a number.',
              latex: '\\sigma_h^2 = \\frac{\\mu}{2}',
            },
          ],
          answer: {
            sentence:
              'The gain never rests: it moves around 1 with variance $\\mu/2$, stirred by the very music it is protecting.',
            latex: '\\sigma_h^2 = \\frac{\\mu}{2}',
          },
        },
        {
          label: 'g',
          prompt:
            'From the expression $z(n) = x(n) - h(n)\\,w(n)$, obtain the signal-to-noise ratio in $z(n)$ as a function of $\\mu$.',
          uses: [
            'We model $h(n)$ as a process of mean 1 and variance $\\sigma_h^2$, independent of the music and of the jackhammer.',
          ],
          after: ['f'],
          steps: [
            {
              title: 'See what the moving gain lets through',
              body: 'Substituting $x(n) = s(n) + w(n)$ leaves the music plus a residue of jackhammer, scaled by how far the gain is from 1.',
              latex: 'z(n) = s(n) + (1 - h(n))\\,w(n)',
            },
            {
              title: 'Compute the power of the noise term',
              body: 'Because $h(n)$ and $w(n)$ are independent, the expectation splits. The first factor is the variance of the coefficient and the second is 1.',
              latex:
                'P_{noise} = E\\{(1 - h(n))^2\\}\\,E\\{w^2(n)\\} = \\sigma_h^2 = \\frac{\\mu}{2}',
            },
            {
              title: 'Take the ratio',
              body: 'The music has power 1, so the SNR is one over the variance of the gain.',
              latex:
                'SNR_z = \\frac{P_s}{P_{noise}} = \\frac{1}{\\sigma_h^2} = \\frac{2}{\\mu}',
            },
          ],
          answer: {
            sentence:
              'A fixed Wiener gain gave an unlimited SNR at $\\alpha = 0$, and LMS delivers $2/\\mu$. The step size trades how fast the gain can follow against how much jackhammer comes back.',
            latex: 'SNR_z = \\frac{2}{\\mu}',
          },
        },
      ],
    },
    {
      id: 'wp-ale-lms',
      source: 'Final, January 7 2026, Ex. 2, parts h–k (of a–k)',
      title: 'The adaptive line enhancer: step size, patience, misadjustment',
      why: 'Every quantity of the first two modules asked in one chain, on the tone in noise of Topic 1: the stability bound from $\\lambda_{\\max}$, the time to converge from $\\lambda_{\\min}$, the misadjustment from the trace, and at the end a single SNDR in which $Q$ and $\\alpha$ pull against each other.',
      statement: [
        {
          kind: 'text',
          content:
            'Continuation of the pilot-tone predictor (Wiener page). Because the noise power $\\sigma^2$ fluctuates, the $Q$-coefficient predictor is now obtained with LMS — an Adaptive Line Enhancer (ALE). The input correlation matrix is $\\mathbf{R}_x = |A_0|^2\\mathbf{s}^*\\mathbf{s}^T + \\sigma^2\\mathbf{I}$ with $SNR = |A_0|^2/\\sigma^2$. For the last parts, with $\\tilde{\\mathbf{h}} = \\mathbf{h}(n) - \\mathbf{h}_{opt}$ the coefficient error after convergence, the distortion it adds at the output defines',
        },
        {
          kind: 'math',
          content:
            'SNDR = \\frac{P_{t_{out}}}{P_{w_{out}} + \\Delta\\xi(\\tilde{\\mathbf{h}})}',
        },
        {
          kind: 'text',
          content:
            'and for $Q\\,SNR \\gg 1$ we may use $\\mathbf{h}_{opt} \\approx \\frac{1}{Q}e^{-j2\\pi f_0}\\mathbf{s}^*$ and $\\xi_{\\min} \\approx \\sigma^2$, with $\\mathbf{x}(n)$ and $\\mathbf{h}(n)$ statistically independent.',
        },
      ],
      related: {
        text: 'Back to parts d to g on the Wiener page: the predictor in closed form that LMS is after',
        href: '/wiener#wp-pilot-predictor',
      },
      parts: [
        {
          label: 'h',
          prompt:
            'Give a bound $\\mu_{\\max}$ on the LMS step size that guarantees convergence, in terms of $A_0$, $\\sigma^2$ and $Q$.',
          uses: [
            'The input correlation matrix is $\\mathbf{R}_x = |A_0|^2\\mathbf{s}^*\\mathbf{s}^T + \\sigma^2\\mathbf{I}$ with $SNR = |A_0|^2/\\sigma^2$.',
          ],
          steps: [
            {
              title: 'Find the largest eigenvalue',
              body: 'The tone part has rank one and puts all its energy, $Q|A_0|^2$, along the direction of the tone, on top of the noise floor $\\sigma^2$. Every other direction stays at the floor. Convergence in the mean asks the step to respect the steepest curvature.',
              latex:
                '\\lambda_{\\max} = Q|A_0|^2 + \\sigma^2 \\;\\Longrightarrow\\; \\mu_{\\max} = \\frac{2}{\\lambda_{\\max}} = \\frac{2}{Q|A_0|^2 + \\sigma^2}',
              note: 'The printed solution also gives the safer variant that divides by the total input power: $\\mu_{\\max} = 2/\\operatorname{tr}(\\mathbf{R}_x) = 2/(Q(|A_0|^2 + \\sigma^2))$.',
            },
          ],
          answer: {
            sentence:
              'The steepest axis of the bowl, the direction of the tone with eigenvalue $Q|A_0|^2 + \\sigma^2$, sets the limit.',
            latex: '\\mu_{\\max} = \\frac{2}{Q|A_0|^2 + \\sigma^2}',
          },
        },
        {
          label: 'i',
          prompt:
            'With $\\mu = \\alpha\\,\\mu_{\\max}$, $\\alpha \\ll 1$, and knowing $\\lambda_{\\min}(\\mathbf{R}_x) = \\sigma^2$, find the number of iterations $N_{ite}$ for the coefficient error to decay to $\\epsilon$, in terms of $\\epsilon$, $\\alpha$, $Q$ and $SNR$.',
          uses: [
            'The input correlation matrix is $\\mathbf{R}_x = |A_0|^2\\mathbf{s}^*\\mathbf{s}^T + \\sigma^2\\mathbf{I}$ with $SNR = |A_0|^2/\\sigma^2$.',
          ],
          after: ['h'],
          steps: [
            {
              title: 'Follow the slowest axis',
              body: 'Along each axis the error decays geometrically, with ratio $1 - \\mu\\lambda_i$. The flattest axis, the noise floor $\\lambda_{\\min} = \\sigma^2$, is the last to arrive, so it decides when the filter has converged.',
              latex:
                '(1 - \\mu\\lambda_{\\min})^{N_{ite}} = \\epsilon \\;\\Longrightarrow\\; N_{ite} = \\frac{\\ln\\epsilon}{\\ln\\!\\left(1 - \\frac{2\\alpha\\sigma^2}{Q|A_0|^2 + \\sigma^2}\\right)}',
            },
            {
              title: 'Approximate for a small step',
              body: 'For $\\alpha \\ll 1$ use $\\ln(1 - u) \\approx -u$, and divide through by $\\sigma^2$ to bring out the SNR.',
              latex:
                'N_{ite} \\approx -\\frac{(1 + Q\\,SNR)\\,\\ln\\epsilon}{2\\alpha}',
              note: '$\\ln\\epsilon < 0$, so $N_{ite}$ is positive. It grows with the spread of the eigenvalues, $1 + Q\\,SNR$: the crawl along the valley of the first module, in a formula.',
            },
          ],
          answer: {
            sentence:
              'The wait grows with the spread of the eigenvalues and shrinks with the step: a stronger tone, a larger $Q\\,SNR$, stretches the bowl and slows the quiet axis.',
            latex:
              'N_{ite} \\approx -\\frac{(1 + Q\\,SNR)\\ln\\epsilon}{2\\alpha}',
          },
        },
        {
          label: 'j',
          prompt:
            'Obtain the excess output power $\\Delta\\xi(\\tilde{\\mathbf{h}})$ as a function of $\\alpha$ and $\\sigma^2$. (Use the circularity of the trace.)',
          uses: [
            'For the last parts, with $\\tilde{\\mathbf{h}} = \\mathbf{h}(n) - \\mathbf{h}_{opt}$ the coefficient error after convergence, the distortion it adds at the output defines',
            1,
            2,
          ],
          after: ['h'],
          steps: [
            {
              title: 'Turn the quadratic form into a trace',
              body: 'The distortion is the coefficient error seen through the input correlation. Independence and the circularity of the trace turn it into the trace of $\\mathbf{R}_x$ times the covariance of the coefficients.',
              latex:
                '\\Delta\\xi = E\\{\\tilde{\\mathbf{h}}^H\\mathbf{R}_x\\tilde{\\mathbf{h}}\\} = \\operatorname{tr}\\!\\left(\\mathbf{R}_x\\,E\\{\\tilde{\\mathbf{h}}\\tilde{\\mathbf{h}}^H\\}\\right) = \\operatorname{tr}(\\mathbf{R}_x\\mathbf{C}_h)',
            },
            {
              title: 'Insert the LMS covariance and the trace bound',
              body: 'With $\\mathbf{C}_h = \\frac{\\mu}{2}\\xi_{\\min}\\mathbf{I} = \\frac{\\alpha\\mu_{\\max}}{2}\\sigma^2\\mathbf{I}$ and $\\mu_{\\max} = 2/\\operatorname{tr}(\\mathbf{R}_x)$, the trace cancels. The printed solution uses the trace variant of the bound of part h here.',
              latex:
                '\\Delta\\xi = \\frac{\\alpha\\mu_{\\max}}{2}\\,\\sigma^2\\operatorname{tr}(\\mathbf{R}_x) = \\frac{\\alpha}{\\operatorname{tr}(\\mathbf{R}_x)}\\,\\sigma^2\\operatorname{tr}(\\mathbf{R}_x) = \\alpha\\,\\sigma^2',
            },
          ],
          answer: {
            sentence:
              'A clean toll: the noise of the misadjustment is $\\alpha$ times the noise floor, whatever $Q$ is.',
            latex: '\\Delta\\xi = \\alpha\\,\\sigma^2',
          },
        },
        {
          label: 'k',
          prompt:
            'Obtain the SNDR in terms of $SNR$, $\\alpha$ and $Q$, and reason how the number of coefficients and the step size affect the $P_d$ of the detector.',
          uses: [
            'For the last parts, with $\\tilde{\\mathbf{h}} = \\mathbf{h}(n) - \\mathbf{h}_{opt}$ the coefficient error after convergence, the distortion it adds at the output defines',
            1,
            2,
          ],
          after: ['j'],
          steps: [
            {
              title: 'Put the three powers together',
              body: 'With the simplified $\\mathbf{h}_{opt} \\approx \\frac{1}{Q}e^{-j2\\pi f_0}\\mathbf{s}^*$ the tone passes whole, the noise is divided by $Q$, and the distortion is the toll of part j.',
              latex:
                'P_{t_{out}} = |A_0|^2, \\qquad P_{w_{out}} = \\frac{\\sigma^2}{Q}, \\qquad SNDR = \\frac{|A_0|^2}{\\frac{\\sigma^2}{Q} + \\alpha\\sigma^2} = \\frac{Q\\,SNR}{1 + \\alpha Q}',
            },
            {
              title: 'Read the two dials',
              body: 'A larger $Q$ raises the SNR at the input of the detector, and $P_d$ with it, but it multiplies the misadjustment term $\\alpha Q$: beyond $Q \\sim 1/\\alpha$ the gain flattens. A smaller $\\alpha$ cleans the distortion and, by part i, lengthens $N_{ite}$, so the decisions come later.',
            },
          ],
          answer: {
            sentence:
              'The Wiener gain of $Q$ lasts only until the misadjustment term $\\alpha Q$ catches up. $Q$ and $\\alpha$ are chosen together, trading detection gain, distortion and the time to converge.',
            latex: 'SNDR = \\frac{Q\\,SNR}{1 + \\alpha Q}',
          },
        },
      ],
    },
  ],
}
