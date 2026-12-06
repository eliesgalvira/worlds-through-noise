import type { LessonRecord } from '@/domain/types.ts'

export const adaptiveLesson: LessonRecord = {
  route: 'adaptive',
  ordinal: '05',
  title: 'Adaptive filtering',
  thesis:
    'Steepest descent walks down the Wiener bowl by its true slope, LMS walks by one noisy sample at a time, and NLMS and RLS pay extra arithmetic for steadier steps.',
  intro: [
    'Solving the normal equations directly is costly for long filters and breaks whenever signal statistics drift. Adaptive filters replace matrix inversion with a sample-by-sample loop down the error bowl, trading stability limits, speed and steady-state jitter across steepest descent, LMS, NLMS and RLS.',
  ],
  modules: [
    {
      id: 'A1',
      title: 'Rolling downhill',
      question:
        'Why does one step size get down the bowl, another crawl, and a third fly off it?',
      trap: 'Steepest descent replaces matrix inversion with the loop $\\mathbf{h}_{k+1} = \\mathbf{h}_k - \\mu(\\mathbf{R}_x\\mathbf{h}_k - \\mathbf{r}_{xd})$, stepping against the bowl’s gradient by a step size $\\mu$. Memorizing the stability ceiling $2/\\lambda_{\\max}$ as a standalone formula hides why one eigenvalue governs breakdown while another governs how slowly the filter converges.',
      object:
        'The left panel draws the stretched two-tap error bowl from above, with level rings around the green optimal filter, the rose filter point and its red next-hop arrow. Its principal axes are the eigenvectors of $\\mathbf{R}_x$, with steep curvature $\\lambda_{\\max} = 6.825$ across the valley and shallow curvature $\\lambda_{\\min} = 0.525$ along it, while the right panel tracks the error over hops on a logarithmic scale.',
      payoff:
        'Along the eigenvectors of $\\mathbf{R}_x$, the two coordinates decouple so each hop multiplies the distance along axis $i$ by $1 - \\mu\\lambda_i$. In the figure, the amber steep leg and blue shallow leg each decay along their own straight line on the logarithmic plot. Convergence holds while every $|1 - \\mu\\lambda_i| < 1$, which breaks first along the steepest axis at $\\mu = 2/\\lambda_{\\max}$, or safely below $2/\\operatorname{tr}(\\mathbf{R}_x) = 2/(Q P_x)$ when eigenvalues are unknown. A stretched bowl forces a compromise because a step small enough to keep the steep axis stable barely moves the shallow axis, balanced best at $\\mu_{opt} = 2/(\\lambda_{\\max} + \\lambda_{\\min})$. Adding regularization $\\alpha$ lifts every eigenvalue to $\\lambda_i + \\alpha$, rounding the bowl and speeding convergence at the cost of resting at $\\mathbf{h}_r$ with permanent excess error $\\Delta\\xi(\\mathbf{h}_r) > 0$.',
      equations: [
        {
          sentence:
            'Along each principal axis of the bowl, one hop scales the corresponding error component by $1 - \\mu\\lambda_i$.',
          latex:
            'z_{k,i} = (1 - \\mu\\lambda_i)^{k}\\, z_{0,i}, \\qquad 0 < \\mu < \\frac{2}{\\lambda_{\\max}}',
          caption:
            'Here $\\mathbf{z}_k = \\mathbf{U}^H(\\mathbf{h}_k - \\mathbf{h}_{opt})$ holds the amber and blue error legs along the bowl’s axes. Under regularization, replace $\\lambda_i$ with $\\lambda_i + \\alpha$ and $\\mathbf{h}_{opt}$ with $\\mathbf{h}_r$.',
        },
        {
          sentence:
            'The trace yields a safe stability ceiling without eigenvalues, while balancing the two extreme axes gives the fastest step.',
          latex:
            '0 < \\mu \\le \\frac{2}{\\operatorname{tr}(\\mathbf{R}_x)} = \\frac{2}{Q\\,P_x}, \\qquad \\mu_{opt} = \\frac{2}{\\lambda_{\\max}+\\lambda_{\\min}}',
        },
        {
          sentence:
            'The iterations required to shrink every mode by $\\epsilon$ scale with the eigenvalue ratio, which regularization $\\alpha$ compresses.',
          latex:
            'N_{it} \\ge \\frac{-\\ln\\epsilon}{2\\beta}\\,\\frac{\\lambda_{\\max}+\\alpha}{\\lambda_{\\min}+\\alpha}, \\qquad \\mu = \\beta\\,\\frac{2}{\\lambda_{\\max}+\\alpha}',
          caption:
            'This bound uses the small-step approximation $\\ln(1 - \\mu(\\lambda_{\\min}+\\alpha)) \\approx -\\mu(\\lambda_{\\min}+\\alpha)$ for a small fraction $\\beta$ of the stability limit.',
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
          'Each hop scales mode $i$ by $1 - \\mu\\lambda_i$. Setting $\\mu = 1/\\lambda_{\\max}$ zeroes the steep component in one step while scaling the shallow component by $1 - \\lambda_{\\min}/\\lambda_{\\max} = 1 - 1/13 \\approx 0.92$, leaving a slow crawl down the valley whenever the eigenvalue spread is large.',
      },
      transfer:
        'For a correlated speech input that stretches the error bowl, show that steepest descent on $\\mathbf{R}_x + \\alpha\\mathbf{I}$ converges to $\\mathbf{h}_r$ for $0 < \\mu < 2/(\\lambda_{\\max}+\\alpha)$ and compute the resulting excess error along each principal axis. The worked problem below walks every step.',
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
      trap: 'Least mean squares (LMS) replaces the expected gradient in steepest descent with a single sample product, $\\mathbf{h}(n+1) = \\mathbf{h}(n) + \\mu\\,\\mathbf{x}(n)\\,e^*(n)$. Treating that substitution as a minor implementation shortcut misses why the filter never comes to rest at the bottom and keeps a steady-state excess error called misadjustment.',
      object:
        'The figure places LMS on the one-knob canceller with a clean reference, where microphone 1 hears music plus jackhammer $x(n) = s(n) + w(n)$, microphone 2 hears only the jackhammer $y(n) = w(n)$, and the output is $z(n) = x(n) - h\\,y(n)$. The left panel plots the error-power parabola with the rose gain ball, while the right panel displays the reference, output and sample-by-sample update kicks $\\mu\\,y(n)\\,z(n)$.',
      payoff:
        'Each single-sample kick expands as $\\mu\\,y(n)\\,z(n) = \\mu\\,w(n)\\,s(n) + \\mu\\,w^2(n)\\,(h_{opt} - h)$. Its expectation is the steepest-descent step $\\mu(h_{opt} - h)$ marked by the ink line, yet the random term $\\mu\\,w(n)\\,s(n)$ persists even at $h_{opt}$ so the gain continues to jitter. For small steps the settled variance is $\\sigma_h^2 \\approx \\frac{\\mu}{2}\\xi_{\\min}$, shown by the blue band, raising mean error power along the ink chord to $\\xi_{\\min} + \\sigma_h^2$ and setting output SNR to $2/\\mu$. Halving $\\mu$ doubles the steady-state SNR while doubling convergence time. Under the Gaussian reference simulated here, the exact steady variance $\\mu/(2 - 3\\mu)$ blows up at $\\mu = 2/3$, well below the mean-convergence bound $2/P_y$. When the target gain itself drifts in the third step, a tiny step lags behind while a large step jitters, placing the lowest tracking error in between.',
      equations: [
        {
          sentence:
            'Replacing the expected gradient with one sample yields an update requiring one product and one addition per tap.',
          latex:
            '\\mathbf{h}(n+1) = \\mathbf{h}(n) + \\mu\\,\\mathbf{x}(n)\\,e^*(n), \\qquad e(n) = d(n) - \\mathbf{h}^H(n)\\mathbf{x}(n)',
          caption:
            'The mean weight converges over the same range $0 < \\mu < 2/\\lambda_{\\max}$ as steepest descent. For the scalar canceller, the filter input is $y(n)$ and the error is $z(n)$, giving the update $\\mu\\,y(n)\\,z(n)$.',
        },
        {
          sentence:
            'Because single-sample noise persists at the bottom, settled LMS weights retain a variance and an excess error called misadjustment.',
          latex:
            '\\operatorname{Cov}(\\mathbf{h}(n)) \\approx \\frac{\\mu}{2}\\,\\xi_{\\min}\\,\\mathbf{I}, \\qquad \\mathcal{M} = \\frac{\\xi - \\xi_{\\min}}{\\xi_{\\min}} \\approx \\frac{\\mu}{2}\\operatorname{tr}(\\mathbf{R}_x)',
          caption:
            'Both expressions hold for small $\\mu$, where the trace enters through the excess error $\\Delta\\xi = \\operatorname{tr}(\\mathbf{R}_x\\operatorname{Cov}(\\mathbf{h}))$.',
        },
        {
          sentence:
            'For the scalar canceller with a Gaussian reference, the weight variance satisfies an exact recursion that draws the blue band.',
          latex:
            'E\\{\\delta^2(n+1)\\} = (1 - 2\\mu + 3\\mu^2)\\,E\\{\\delta^2(n)\\} + \\mu^2 \\;\\Longrightarrow\\; \\sigma_h^2 = \\frac{\\mu}{2 - 3\\mu}',
          caption:
            'With $\\delta(n) = h(n) - h_{opt}$ and $P_y = \\xi_{\\min} = 1$, using $E\\{w^4\\} = 3$ produces this exact steady variance. It agrees with the small-step approximation $\\frac{\\mu}{2}\\xi_{\\min}$ near zero and diverges at $\\mu = 2/3$, right beside the 25-walk measurement in the figure.',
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
          'The weight variance cuts roughly in half. Halving $\\mu$ cuts each random kick in half, which by itself would quarter its variance, while also halving the restoring pull $\\mu(h_{opt} - h)$ so perturbations fade twice as slowly. Together those effects make variance proportional to $\\mu$, dropping here from $0.0270$ to $0.0130$ under $\\mu/(2 - 3\\mu)$.',
      },
      transfer:
        'For the scalar canceller driven by LMS, write the sample update $c(n) = y(n)\\,z(n)$, obtain the steady weight variance $\\sigma_h^2$ from $\\operatorname{Cov}(h) \\approx \\frac{\\mu}{2}\\xi_{\\min}$, and express the output SNR as a function of $\\mu$. The worked problem below walks parts e to g.',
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
      trap: 'A fixed LMS step size assumes a fixed input power and a fixed bowl shape, both controlled by the incoming signal. When a speaker gets louder every eigenvalue scales up, and when samples correlate strongly the bowl stretches. Memorizing normalized LMS (NLMS) and recursive least squares (RLS) as extra update formulas hides which failure mode each algorithm fixes.',
      object:
        'All three algorithms identify the same two-tap system from identical data: LMS steps by $\\mu\\,e(n)\\,\\mathbf{x}(n)$, NLMS divides that step by the instantaneous input energy $\\varepsilon + \\|\\mathbf{x}(n)\\|^2$, and RLS maintains an exponentially faded correlation estimate $\\hat{\\mathbf{R}}_x(n)$ with forgetting factor $\\lambda$ to solve the normal equations at every sample. Here $\\lambda$ without a subscript denotes the forgetting factor. The first step shows one update on the two-tap plane with a dashed distance ruler to the sample’s solution line, and the later steps plot learning curves across 400 samples.',
      payoff:
        'Every single sample defines an ink line of filters consistent with that observation, and LMS and NLMS both jump perpendicularly toward it along $\\mathbf{x}(n)$. LMS covers the fraction $\\mu\\|\\mathbf{x}(n)\\|^2$ of the distance, overshooting past 1 and moving farther away past 2, so quadrupling input power quadruples the jump share and destabilizes previously safe steps even while $\\mu < 2/\\lambda_{\\max}$. NLMS divides out the input energy to cover roughly $\\tilde{\\mu}$ at any loudness, making it standard for speech, though a scalar step still crawls along a stretched bowl. RLS pre-multiplies by $\\hat{\\mathbf{R}}_x^{-1}(n)$ to whiten every bowl at roughly $3Q^2$ products per sample compared to $2Q$ for LMS. Across all three, $\\mu$, $\\tilde{\\mu}$ and $1 - \\lambda$ govern the same trade-off: trusting newer samples more tracks abrupt changes faster on a noisier floor.',
      equations: [
        {
          sentence:
            'NLMS divides the LMS step by the input energy inside the filter so scaling the signal leaves the fractional hop unchanged.',
          latex:
            '\\mathbf{h}(n+1) = \\mathbf{h}(n) + \\frac{\\tilde{\\mu}}{\\varepsilon + \\|\\mathbf{x}(n)\\|^2}\\,\\mathbf{x}(n)\\,e^*(n), \\qquad 0 < \\tilde{\\mu} < 2',
          caption:
            'Written with $0 < \\alpha < 1$ and power estimate $\\hat{P}_x(n)$, $\\mu(n) = \\frac{2\\alpha}{P_{\\min} + Q\\hat{P}_x(n)}$ matches $\\tilde{\\mu} = 2\\alpha$ and $\\varepsilon = P_{\\min}$, which prevents division by zero during silence. The figure runs NLMS with $\\tilde{\\mu} = 0.5$.',
        },
        {
          sentence:
            'RLS solves the normal equations at every sample using correlation estimates that fade older observations by $\\lambda$.',
          latex:
            '\\mathbf{h}(n) = \\hat{\\mathbf{R}}_x^{-1}(n)\\,\\hat{\\mathbf{r}}_{xd}(n), \\qquad \\hat{\\mathbf{R}}_x(n) = \\lambda\\hat{\\mathbf{R}}_x(n-1) + \\mathbf{x}(n)\\mathbf{x}^T(n)',
          caption:
            'Shown for real signals, with $\\hat{\\mathbf{r}}_{xd}(n)$ updated identically from $\\mathbf{x}(n)d(n)$. The effective memory spans about $1/(1-\\lambda)$ samples, drawn as the shaded band in the final step.',
        },
        {
          sentence:
            'The matrix inversion lemma updates $\\mathbf{P}(n) = \\hat{\\mathbf{R}}_x^{-1}(n)$ directly in about $3Q^2$ products without inverting a matrix.',
          latex:
            '\\begin{aligned} \\mathbf{k}(n) &= \\frac{\\mathbf{P}(n-1)\\mathbf{x}(n)}{\\lambda + \\mathbf{x}^T(n)\\mathbf{P}(n-1)\\mathbf{x}(n)} \\\\ \\mathbf{h}(n) &= \\mathbf{h}(n-1) + \\mathbf{k}(n)\\left(d(n) - \\mathbf{h}^T(n-1)\\mathbf{x}(n)\\right) \\\\ \\mathbf{P}(n) &= \\lambda^{-1}\\left(\\mathbf{P}(n-1) - \\mathbf{k}(n)\\mathbf{x}^T(n)\\mathbf{P}(n-1)\\right) \\end{aligned}',
          caption:
            'Initialize at $\\mathbf{h}(0) = \\mathbf{0}$ and $\\mathbf{P}(0) = \\delta^{-1}\\mathbf{I}$ for small $\\delta$. The Kalman gain $\\mathbf{k}(n)$ plays the role of $\\mu\\,\\mathbf{x}(n)$ in LMS, with $\\mathbf{h}(n)$ already incorporating sample $n$.',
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
          'LMS breaks down while NLMS stays steady. Quadrupling input power scales the fractional LMS hop $\\mu\\|\\mathbf{x}(n)\\|^2$ by four, lifting its average from $0.5$ to $2$ so many individual updates land farther from the solution line than they started and drive the weights unstable even below the mean bound $2/\\lambda_{\\max} = 0.5$. NLMS divides out the larger energy and preserves its hop fraction.',
      },
      transfer:
        'When a far-end speaker’s power drops so $\\mathbf{R}_x \\to a\\,\\mathbf{R}_x$ with $a < 1$, determine how $\\mathbf{h}_{opt}$, the eigenvalue spread, the admissible $\\mu$, convergence speed and misadjustment respond under LMS, and identify which quantities NLMS keeps invariant.',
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
      trap: 'In a hands-free call, the microphone captures both the loudspeaker echo and the near-end person talking, and the adaptive filter drives its output error as small as possible. Because the local speaker sits inside that error, it is tempting to expect the filter to cancel the person too or to treat the remaining error power as a defect.',
      object:
        'The microphone receives the far-end voice $x(n)$ filtered by a six-tap room echo path $\\mathbf{c}$ plus the independent near-end voice $v(n)$, and a six-tap adaptive filter subtracts its echo estimate to form the transmitted signal $e(n)$. The left panel shows the full call and the green echo-removal curve (ERLE), while the right panel zooms into your selected instant to display the transmitted waveform beside the six filter bars and ink room outlines.',
      payoff:
        'Two quantities govern the canceller: the optimal taps match the room path $\\mathbf{h}_{opt} = \\mathbf{c}$ regardless of who is speaking, and the minimum error power equals the near-end voice power $\\xi_{\\min} = P_v$, which is the clean voice the phone must transmit. Because $v(n)$ is uncorrelated with $x(n)$, no combination of far-end samples can cancel it. When someone moves in the room, the ink outlines jump immediately while the filter bars follow one sample at a time, briefly leaking echo. Because steady-state misadjustment scales with $\\xi_{\\min} = P_v$, raising the near-end voice by 10 dB shakes the taps harder and leaves roughly 10 dB more residual echo at the same step size. Practical cancellers therefore slow or freeze adaptation during double talk and whenever the far end falls silent, since $\\mathbf{R}_x \\to \\mathbf{0}$ flattens the error bowl and lets noise push the weights adrift.',
      equations: [
        {
          sentence:
            'The transmitted error separates into the untouched near-end voice plus the echo left by tap mismatch.',
          latex:
            'e(n) = d(n) - \\mathbf{h}^T\\mathbf{x}(n) = v(n) + (\\mathbf{c} - \\mathbf{h})^T\\mathbf{x}(n) \\;\\Longrightarrow\\; \\mathbf{h}_{opt} = \\mathbf{c}, \\quad \\xi_{\\min} = P_v',
          caption:
            'Because $d(n) = \\mathbf{c}^T\\mathbf{x}(n) + v(n)$ with $v(n)$ uncorrelated with $x(n)$, the second term isolates the residual echo that the figure measures directly.',
        },
        {
          sentence:
            'Echo return loss enhancement (ERLE) compares incoming echo power to residual echo power, so a louder near-end voice lowers ERLE through misadjustment.',
          latex:
            '\\mathrm{ERLE} = 10\\log_{10}\\frac{\\mathbf{c}^T\\mathbf{R}_x\\mathbf{c}}{E\\{((\\mathbf{c}-\\mathbf{h})^T\\mathbf{x}(n))^2\\}} \\approx 10\\log_{10}\\frac{\\mathbf{c}^T\\mathbf{R}_x\\mathbf{c}}{\\mathcal{M}\\,P_v}',
          caption:
            'The green curve plots ERLE over 60-sample windows under NLMS with $\\tilde{\\mu} = 0.2$. Using $\\Delta\\xi = \\mathcal{M}\\,\\xi_{\\min}$ links residual echo directly to $P_v$, where stationary LMS gives $\\mathcal{M} \\approx \\frac{\\mu}{2} Q P_x$.',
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
          'The optimal taps remain fixed at $\\mathbf{h}_{opt} = \\mathbf{c}$ because the room has not changed, yet residual echo grows by roughly 10 dB. Since every adaptation step multiplies by the transmitted signal containing $v(n)$, raising the floor $\\xi_{\\min} = P_v$ by 10 dB scales the steady excess error $\\mathcal{M}\\,\\xi_{\\min}$ by the same factor.',
      },
      transfer:
        'Suppose both people are speaking and the near-end speaker stops: show that $\\mathbf{h}_{opt}$, $\\mathbf{R}_x$ and the stability bound stay unchanged while $\\xi_{\\min}$ drops to 0. Then analyze the opposite case where only the near-end speaker talks and explain why adaptation must pause.',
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
