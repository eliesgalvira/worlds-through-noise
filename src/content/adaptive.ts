import type { LessonRecord } from '@/domain/types.ts'

export const adaptiveLesson: LessonRecord = {
  route: 'adaptive',
  ordinal: '05',
  title: 'Adaptive filtering',
  thesis:
    'Steepest descent rolls a ball down the Wiener bowl. LMS rolls the same ball in fog, NLMS and RLS pay for better eyesight, and Topic 5 is the price list.',
  intro: [
    'Two reasons to abandon $\\mathbf{h} = \\mathbf{R}_x^{-1}\\mathbf{r}_{xd}$: the inverse is expensive, and the world may not sit still long enough for $\\mathbf{R}_x$ to mean anything. Steepest descent fixes the first with iteration. LMS fixes both by replacing the true gradient with the crudest possible estimate: one sample’s worth.',
    'Everything examinable lives in three quantities you can watch: the stability window $0 < \\mu < 2/\\lambda_{\\max}$, the convergence speed set by the eigenvalue spread $\\lambda_{\\max}/\\lambda_{\\min}$, and the misadjustment $\\mathcal{M} \\approx \\frac{\\mu}{2}\\operatorname{tr}(\\mathbf{R}_x)$ that LMS pays forever for its cheap gradient. The last two modules attack the weak points: NLMS and RLS against changing power and large spread, and then all three in a real job, taking the echo out of a hands-free call.',
  ],
  modules: [
    {
      id: 'A1',
      title: 'Rolling downhill',
      question:
        'Why does one step size converge, another crawl, and a third explode on the same bowl?',
      trap: 'Steepest descent replaces Topic 4’s matrix inversion with a loop: $\\mathbf{h}_{k+1} = \\mathbf{h}_k - \\mu(\\mathbf{R}_x\\mathbf{h}_k - \\mathbf{r}_{xd})$. The term in parentheses is (half) the gradient of the error bowl, and the step size $\\mu$ scales how far each iteration moves. The recursion is easy to memorize, and then the stability condition $0 < \\mu < 2/\\lambda_{\\max}$ arrives as an unexplained commandment. Why exactly 2? Why the largest eigenvalue?',
      object:
        'Put a ball on the Topic 4 bowl. Each iteration reads the local slope and hops against it, hop length scaled by $\\mu$. Now recall that along the eigenvectors of $\\mathbf{R}_x$ the bowl has no cross-terms. The ball is really $Q$ independent one-dimensional balls, one per eigenvector and not one per tap. The $i$-th rolls on its own parabola of steepness $\\lambda_i$, and every hop multiplies its error $z_i$ by $(1 - \\mu\\lambda_i)$. The whole convergence theory is inside that factor.',
      action:
        'The figure uses a narrowband predictor with eigenvalues 6.825 and 0.525, spread 13. Start with the small $\\mu$: the steep mode is gone in a few hops and the ball crawls along the valley. Push $\\mu$ past $1/\\lambda_{\\max}$ and the steep factor turns negative: the ball overshoots from side to side and still converges, because each overshoot is shorter. Push past $2/\\lambda_{\\max} = 0.293$ and the factor is larger than 1 in size, so the overshoot grows until the ball leaves the view. The panel next to the bowl draws both factors against $\\mu$, and you can drag $\\mu$ there. Then switch to the round bowl (spread 1.7), where one $\\mu$ suits both directions. Back on the stretched bowl, raise $\\alpha$ to 1: the spread falls from 13 to 5.1, and the resting point $\\mathbf{h}_r$ leaves $\\mathbf{h}_{opt}$.',
      payoff:
        'The commandment is now geometry you have tested. Convergence needs every $|1 - \\mu\\lambda_i| < 1$. The steepest mode binds first, hence $2/\\lambda_{\\max}$. When the eigenvalues are unknown, use the conservative bound $2/\\operatorname{tr}(\\mathbf{R}_x) = 2/(Q P_x)$: the trace is the sum of all eigenvalues, so it is at least $\\lambda_{\\max}$. Slow convergence with correlated inputs is the shallow eigen-direction of a stretched bowl, and $\\mu_{opt} = 2/(\\lambda_{\\max} + \\lambda_{\\min})$ is the step where the two worst modes shrink equally fast: the crossing of the two curves in the figure. Regularization adds $\\alpha$ to every eigenvalue, which helps $\\lambda_{\\min}$ far more than $\\lambda_{\\max}$. The price is a resting point with excess error $\\Delta\\xi(\\mathbf{h}_r) > 0$.',
      equations: [
        {
          sentence:
            'Each eigen-mode of the error contracts on its own, by a factor set by its own eigenvalue.',
          latex:
            'z_{k,i} = (1 - \\mu\\lambda_i)^{k}\\, z_{0,i}, \\qquad 0 < \\mu < \\frac{2}{\\lambda_{\\max}}',
          caption:
            '$\\mathbf{z}_k = \\mathbf{U}^H(\\mathbf{h}_k - \\mathbf{h}_{opt})$ is the error along the bowl’s own axes. With regularization, read $\\lambda_i + \\alpha$ for $\\lambda_i$ and $\\mathbf{h}_r$ for $\\mathbf{h}_{opt}$.',
        },
        {
          sentence:
            'Without eigenvalues, bound the step with the trace. With them, balance the two worst modes.',
          latex:
            '0 < \\mu \\le \\frac{2}{\\operatorname{tr}(\\mathbf{R}_x)} = \\frac{2}{Q\\,P_x}, \\qquad \\mu_{opt} = \\frac{2}{\\lambda_{\\max}+\\lambda_{\\min}}',
        },
        {
          sentence:
            'The number of iterations to shrink every mode by $\\epsilon$ grows with the spread, and $\\alpha$ shrinks the spread.',
          latex:
            'N_{it} \\ge \\frac{-\\ln\\epsilon}{2\\beta}\\,\\frac{\\lambda_{\\max}+\\alpha}{\\lambda_{\\min}+\\alpha}, \\qquad \\mu = \\beta\\,\\frac{2}{\\lambda_{\\max}+\\alpha}',
          caption:
            'For a small fraction $\\beta$ of the limit, so that $\\ln(1 - \\mu(\\lambda_{\\min}+\\alpha)) \\approx -\\mu(\\lambda_{\\min}+\\alpha)$.',
        },
      ],
      prediction: {
        question:
          'Eigenvalue spread 13, $\\mu$ tuned so the steep mode converges fastest. Which mode dominates the tail of the learning curve?',
        answer:
          'The shallow one. At $\\mu = 1/\\lambda_{\\max}$ the steep mode dies in a single hop, but the shallow factor is $1 - \\lambda_{\\min}/\\lambda_{\\max} = 1 - 1/13 \\approx 0.92$: the long valley crawl.',
      },
      transfer:
        'Final Jun 2025, Ex. 3: speech is highly correlated and makes the canceller crawl. Show that the descent with $\\mathbf{R}_x + \\alpha\\mathbf{I}$ converges to $\\mathbf{h}_r$ for $0 < \\mu < 2/(\\lambda_{\\max}+\\alpha)$, and price the excess error of $\\mathbf{h}_r$ per eigen-direction.',
      examRefs: [
        'Slides T5 Examples 2–3: spread 1.71 vs 13, trajectories, $\\mu = 0.25$ converges and $\\mu = 0.2934$ diverges',
        'Final Jun 2025, Ex. 3: regularization to fix the eigenvalue spread',
      ],
    },
    {
      id: 'A2',
      title: 'Descending in fog',
      question:
        'What does LMS lose by estimating the gradient from a single sample, and what does it buy?',
      trap: 'LMS is steepest descent with the gradient replaced by a one-sample guess: $\\mathbf{h}(n{+}1) = \\mathbf{h}(n) + \\mu\\,\\mathbf{x}(n)\\,e^*(n)$, where $e(n)$ is the error the filter just made on sample $n$. It looks like steepest descent with a typo: where did the expectation go? And “misadjustment”, the permanent excess error of LMS as a fraction of $\\xi_{\\min}$, sounds like an implementation nuisance rather than a law.',
      object:
        'It is the same bowl as A1, but in fog. LMS cannot see the slope. It feels one noisy sample of it, $\\mathbf{x}(n)e^*(n)$, whose average points downhill while each single one points somewhere else. The trajectory is a drunken descent, and it never stops walking. At the very bottom the true slope is zero but the one-sample slope is not, so the ball jitters around the optimum forever. The error power of that jitter is the misadjustment.',
      action:
        'The figure runs LMS on the two-microphone canceller from Topic 4 with $\\alpha = 0$: one coefficient, music and jackhammer of power 1, so $\\xi_{\\min} = P_s = 1$. The error of a single run is too ragged to show a floor, so the figure also averages 25 independent runs, and that curve flattens above $\\xi_{\\min}$. Compare its measured excess with $\\mathcal{M} = \\frac{\\mu}{2}P_y$, then turn $\\mu$ down and watch the gap close while convergence stretches out. Now let the optimum drift. At $\\mu = 0.004$ the coefficient lags far behind, at $\\mu = 0.2$ it follows but jitters, and the tracking error is smallest in between, near $\\mu = 0.02$. Finally push $\\mu$ to the right end until the run blows up.',
      payoff:
        '$\\mu$ is a contract with three clauses. Convergence time scales like $1/(\\mu\\lambda)$, the permanent noise penalty scales like $\\mu$, and tracking a moving world asks for the large $\\mu$ that steady-state cleanliness forbids. The June 2026 final uses the small-step approximation: coefficient jitter $\\sigma_h^2 = \\frac{\\mu}{2}\\xi_{\\min}$ for the scalar canceller, hence an output SNR of $2/\\mu$. Halve the step, double the SNR, wait twice as long. One warning the figure makes visible: $\\mu < 2/\\lambda_{\\max}$ only guarantees that the mean of $\\mathbf{h}(n)$ converges. The variance misbehaves much earlier, and with this Gaussian reference it has no finite limit from $\\mu = 2/(3P_y)$ on. Practical steps stay far below the bound.',
      equations: [
        {
          sentence:
            'Replace the expectation with the sample: the whole algorithm is one multiply-and-nudge per coefficient.',
          latex:
            '\\mathbf{h}(n+1) = \\mathbf{h}(n) + \\mu\\,\\mathbf{x}(n)\\,e^*(n), \\qquad e(n) = d(n) - \\mathbf{h}^H(n)\\mathbf{x}(n)',
          caption:
            'Converges in mean under the same $0 < \\mu < 2/\\lambda_{\\max}$ window as steepest descent.',
        },
        {
          sentence:
            'The fog never clears: after convergence the coefficients keep a variance and the error keeps an excess.',
          latex:
            '\\operatorname{Cov}(\\mathbf{h}(n)) \\approx \\frac{\\mu}{2}\\,\\xi_{\\min}\\,\\mathbf{I}, \\qquad \\mathcal{M} = \\frac{\\xi - \\xi_{\\min}}{\\xi_{\\min}} \\approx \\frac{\\mu}{2}\\operatorname{tr}(\\mathbf{R}_x)',
          caption:
            'Both hold for small steps. The trace appears because $\\Delta\\xi = \\operatorname{tr}(\\mathbf{R}_x\\operatorname{Cov}(\\mathbf{h}))$.',
        },
      ],
      prediction: {
        question:
          'You halve $\\mu$ after convergence. What happens to the learning-curve floor and to tracking?',
        answer:
          'The excess over $\\xi_{\\min}$ halves, because $\\mathcal{M} \\propto \\mu$. If $h_{opt}$ drifts, the lag grows: steady-state noise and tracking agility are bought with the same coin.',
      },
      transfer:
        'Final Jun 2026, Ex. 2(e–g): write $c(n) = y(n)z(n)$ for the scalar canceller, use $\\operatorname{Cov}(h) = \\frac{\\mu}{2}\\xi_{\\min}$ to get $\\sigma_h^2$, and express the output SNR as a function of $\\mu$. The figure is this exercise with $\\alpha = 0$.',
      examRefs: [
        'Final Jun 2026, Ex. 2(e–g): LMS on the scalar canceller, SNR vs $\\mu$',
        'Slides T5 §3: convergence in mean, coefficient covariance, misadjustment',
      ],
    },
    {
      id: 'A3',
      title: 'Three pairs of eyes',
      question:
        'When the input changes power, or stretches the bowl, which algorithm survives and what does it cost?',
      trap: 'A step size for LMS is chosen for one input power and one bowl. The mean-convergence bound is $2/\\lambda_{\\max}$, and the eigenvalues belong to the input, not to you. If a speaker gets louder, every eigenvalue grows and a previously stable step can produce growing coefficient variance. If the input is strongly correlated, the bowl stretches and the shallow direction crawls. Normalized LMS (NLMS) and recursive least squares (RLS) are usually listed as two more recursions to memorize. But each was built to repair one of these two failures.',
      object:
        'Give the walker in the fog better equipment. NLMS carries a power meter: it divides its step by $\\|\\mathbf{x}(n)\\|^2$, the energy now in the filter, so a louder input shortens the step by itself. RLS carries a map: it keeps a running estimate $\\hat{\\mathbf{R}}_x(n)$ of the whole bowl, with older samples fading by a factor $\\lambda$ each step, and it jumps straight to the bottom of that estimated bowl. Multiplying the gradient by $\\hat{\\mathbf{R}}_x^{-1}$ makes every stretched bowl look round. (This $\\lambda$ without subscript is the forgetting factor, not an eigenvalue.)',
      action:
        'All three algorithms identify the same four-tap channel from the same data. With the correlated input (spread 57), RLS reaches the floor after about 10 samples while LMS needs hundreds. Set $a = 0$ and LMS is several times faster: the bowl is round. Then choose the power jump. The LMS step that had converged now blows up in most runs, and NLMS does not notice. You can save LMS by cutting $\\mu$ to a quarter, but then it is slow from the first sample. Finally switch the channel. RLS with $\\lambda = 1$ remembers the old channel forever and never comes back. At $\\lambda = 0.95$ it recovers in some 60 samples, and the steady error rises a little.',
      payoff:
        'No algorithm wins every column. LMS is the cheapest and needs a still, white-looking input. NLMS costs almost the same and is immune to the input level: it is the default choice for speech. It still crawls when the spread is large, because one number per sample cannot round a bowl. RLS ignores the spread, and pays with about $3Q^2$ products per sample instead of $2Q$. And every one of them has a knob with the same trade inside: $\\mu$, $\\tilde{\\mu}$ and $1-\\lambda$ all say how much to trust the newest sample. Trust it more and you track faster with a noisier floor.',
      equations: [
        {
          sentence:
            'NLMS is LMS with the step divided by the input energy in the filter, so scaling the input changes nothing.',
          latex:
            '\\mathbf{h}(n+1) = \\mathbf{h}(n) + \\frac{\\tilde{\\mu}}{\\varepsilon + \\|\\mathbf{x}(n)\\|^2}\\,\\mathbf{x}(n)\\,e^*(n), \\qquad 0 < \\tilde{\\mu} < 2',
          caption:
            'The slides write it as $\\mu(n) = \\frac{2\\alpha}{P_{\\min} + Q\\hat{P}_x(n)}$ with $0 < \\alpha < 1$: $\\tilde{\\mu} = 2\\alpha$, and $\\varepsilon = P_{\\min}$ keeps the step finite in silences.',
        },
        {
          sentence:
            'RLS solves the normal equations of Topic 4 at every sample, with exponentially fading averages.',
          latex:
            '\\mathbf{h}(n) = \\hat{\\mathbf{R}}_x^{-1}(n)\\,\\hat{\\mathbf{r}}_{xd}(n), \\qquad \\hat{\\mathbf{R}}_x(n) = \\lambda\\hat{\\mathbf{R}}_x(n-1) + \\mathbf{x}(n)\\mathbf{x}^T(n)',
          caption:
            'Real signals. $\\hat{\\mathbf{r}}_{xd}(n)$ fades in the same way with $\\mathbf{x}(n)d(n)$. The memory is about $1/(1-\\lambda)$ samples.',
        },
        {
          sentence:
            'The matrix inversion lemma updates the inverse $\\mathbf{P}(n) = \\hat{\\mathbf{R}}_x^{-1}(n)$ directly: no inversion, only $O(Q^2)$ products.',
          latex:
            '\\begin{aligned} \\mathbf{k}(n) &= \\frac{\\mathbf{P}(n-1)\\mathbf{x}(n)}{\\lambda + \\mathbf{x}^T(n)\\mathbf{P}(n-1)\\mathbf{x}(n)} \\\\ \\mathbf{h}(n) &= \\mathbf{h}(n-1) + \\mathbf{k}(n)\\left(d(n) - \\mathbf{h}^T(n-1)\\mathbf{x}(n)\\right) \\\\ \\mathbf{P}(n) &= \\lambda^{-1}\\left(\\mathbf{P}(n-1) - \\mathbf{k}(n)\\mathbf{x}^T(n)\\mathbf{P}(n-1)\\right) \\end{aligned}',
          caption:
            'Start from $\\mathbf{h}(0) = \\mathbf{0}$ and $\\mathbf{P}(0) = \\delta^{-1}\\mathbf{I}$ with a small $\\delta$. Compare the second line with LMS: the gain $\\mathbf{k}(n)$ takes the place of $\\mu\\,\\mathbf{x}(n)$. Here $\\mathbf{h}(n)$ has already used sample $n$, and in LMS that filter is called $\\mathbf{h}(n+1)$.',
        },
      ],
      prediction: {
        question:
          'LMS and NLMS have both converged when the input power jumps by 4. The channel stays the same. What does each one do?',
        answer:
          'Every eigenvalue is multiplied by 4, so the LMS mean bound $2/\\lambda_{\\max}$ falls to a quarter: the preset step of 0.1 still lies below this bound. Individual runs can blow up because mean convergence does not guarantee bounded coefficient variance. In NLMS the energy $\\|\\mathbf{x}(n)\\|^2$ also grows by 4 and divides the step, so nothing changes.',
      },
      transfer:
        'Collection, Ex. 5.7(7): only the far-end speaker talks and their power drops. Argue from $\\mathbf{R}_x \\to a\\,\\mathbf{R}_x$ with $a < 1$ what happens to $\\mathbf{h}_{opt}$, to the spread, to the admissible $\\mu$, to the speed of LMS and to its misadjustment. Then say which of these NLMS restores.',
      examRefs: [
        'Slides T5 §3: NLMS, and LMS vs NLMS on a speech predictor (Example 4)',
        'Slides T5 §3 names RLS as the costlier, faster-converging alternative. Its recursion here is extra material',
        'Collection, Ex. 5.7(7): LMS when the input power changes',
      ],
    },
    {
      id: 'A4',
      title: 'The echo in the room',
      question:
        'How does a hands-free phone keep the far-end talker from hearing their own echo, while the room changes and the other person talks?',
      trap: 'An echo canceller seems to need silence. The microphone hears the loudspeaker’s echo and the near-end speaker at once, the filter is told to minimize its error, and the error contains a person talking. Why does it not cancel the person too? And when the error never goes to zero, is the filter failing?',
      object:
        'Two sounds reach the microphone. One is the far-end voice $x(n)$ after the room: a copy of something the phone already has, filtered by the echo path $\\mathbf{c}$. The other is the near-end voice $v(n)$, which the phone has never seen. The adaptive filter can only build combinations of $x(n)$, so it can only imitate the echo. This is A2’s canceller with six taps: $x(n)$ plays the jackhammer and $v(n)$ plays the music. The error the filter cannot remove is exactly the voice you want to send.',
      action:
        'Look at the close-up: once the filter has settled, the output $e(n)$ lies close to the near-end voice although the microphone signal is mostly echo. The lower curve measures the cancellation as ERLE, the echo return loss enhancement: how many decibels of echo power the filter removes. Now change the room mid-call. ERLE collapses, the old taps are wrong, and the filter must learn the new path while both people talk. Repeat with RLS at $\\lambda = 1$: excellent before the change, stuck after it. Then lower the echo-to-voice ratio. The louder near-end voice shakes the taps harder, and every decibel of voice costs about one decibel of ERLE.',
      payoff:
        'Two numbers describe the job. The optimum is the room itself, $\\mathbf{h}_{opt} = \\mathbf{c}$, and it does not depend on who is talking. The floor is the near-end voice, $\\xi_{\\min} = P_v$, and it is not a failure: it is the product. But the misadjustment is a fraction of $\\xi_{\\min}$, so the voice you protect is also the noise that shakes the taps. That is why real cancellers slow down or freeze the update when both people talk (double talk), and always when the far end is silent: with $\\mathbf{R}_x \\to \\mathbf{0}$ the bowl is flat, every $\\mathbf{h}$ is equally good, and any noise makes the taps wander.',
      equations: [
        {
          sentence:
            'The output is the near-end voice plus the echo that the wrong taps leave. The voice is out of the filter’s reach.',
          latex:
            'e(n) = d(n) - \\mathbf{h}^T\\mathbf{x}(n) = v(n) + (\\mathbf{c} - \\mathbf{h})^T\\mathbf{x}(n) \\;\\Longrightarrow\\; \\mathbf{h}_{opt} = \\mathbf{c}, \\quad \\xi_{\\min} = P_v',
          caption:
            'With $d(n) = \\mathbf{c}^T\\mathbf{x}(n) + v(n)$ and $v(n)$ uncorrelated with $x(n)$.',
        },
        {
          sentence:
            'ERLE compares the echo power before and after the filter, so a louder voice lowers it through the misadjustment.',
          latex:
            '\\mathrm{ERLE} = 10\\log_{10}\\frac{\\mathbf{c}^T\\mathbf{R}_x\\mathbf{c}}{E\\{((\\mathbf{c}-\\mathbf{h})^T\\mathbf{x}(n))^2\\}} \\approx 10\\log_{10}\\frac{\\mathbf{c}^T\\mathbf{R}_x\\mathbf{c}}{\\mathcal{M}\\,P_v}',
          caption:
            'The last step is the steady state of A2, $\\Delta\\xi = \\mathcal{M}\\,\\xi_{\\min}$. For LMS, $\\mathcal{M} \\approx \\frac{\\mu}{2}QP_x$ in a stationary call. The signals in the figure rise and fall like speech, and LMS does a few decibels worse.',
        },
      ],
      prediction: {
        question:
          'The canceller has converged and the near-end speaker raises their voice by 10 dB. The room does not change. What happens to $\\mathbf{h}_{opt}$ and to the residual echo?',
        answer:
          '$\\mathbf{h}_{opt} = \\mathbf{c}$ does not move. But $\\xi_{\\min} = P_v$ grows by 10 dB, and the excess error $\\mathcal{M}\\,\\xi_{\\min}$ with it: about 10 dB more residual echo, with the same step.',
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
      why: 'A1’s referenced problem, worked in full: identifying an acoustic echo path gives $\\mathbf{h}_{opt} = \\mathbf{c}$ exactly, regularization $\\mathbf{R}_x + \\alpha\\mathbf{I}$ biases the bottom of the bowl by an amount you price per eigen-direction, and steepest descent is proven to converge to that biased bottom with the speed limit $2/(\\lambda_{\\max} + \\alpha)$ — the payoff being a rounder bowl that converges faster.',
      statement: [
        {
          kind: 'text',
          content:
            'In hands-free audio, a loudspeaker signal $x(n)$ reaches the microphone through an acoustic channel modeled as a known-order FIR filter $\\mathbf{c} = [c(0), \\dots, c(Q{-}1)]^T$, producing an echo that adds to the local speech $v(n)$: the microphone captures $d(n) = \\mathbf{c}^T\\mathbf{x}(n) + v(n)$, with $x(n)$ and $v(n)$ independent, stationary, zero-mean. An adaptive filter $\\mathbf{h}$ forms $e(n) = d(n) - \\mathbf{h}^T\\mathbf{x}(n)$. Because speech is highly correlated, the standard algorithms behave poorly; this exercise proposes regularizing the data correlation matrix.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Find the Wiener filter $\\mathbf{h}_{opt}$ minimizing $\\xi(\\mathbf{h}) = E[e(n)^2]$, show explicitly how it depends on $\\mathbf{c}$, and find $\\xi_{\\min}$.',
          steps: [
            {
              title: 'Write the generic Wiener solution',
              body: 'The normal equations as always; the work is in evaluating the cross-correlation for this desired signal.',
              latex:
                '\\mathbf{h}_{opt} = \\mathbf{R}_x^{-1}\\mathbf{r}_{xd}, \\qquad \\mathbf{r}_{xd} = E\\{\\mathbf{x}(n)\\,d(n)\\}',
            },
            {
              title: 'Substitute the echo model',
              body: 'With $d(n) = \\mathbf{c}^T\\mathbf{x}(n) + v(n)$ and $v \\perp x$, the cross-correlation is the echo path filtered by the data matrix — which the inverse then undoes exactly.',
              latex:
                '\\mathbf{r}_{xd} = E\\{\\mathbf{x}(n)\\mathbf{x}^T(n)\\}\\,\\mathbf{c} = \\mathbf{R}_x\\mathbf{c} \\;\\Longrightarrow\\; \\mathbf{h}_{opt} = \\mathbf{c}, \\qquad \\xi_{\\min} = P_d - \\mathbf{r}_{xd}^T\\mathbf{h}_{opt} = P_v',
              note: 'System identification in its purest form: the bowl’s bottom IS the echo path, and the leftover error is exactly the local speech — the signal you wanted to keep.',
            },
          ],
          answer: {
            sentence:
              'The optimal canceller replicates the acoustic channel, $\\mathbf{h}_{opt} = \\mathbf{c}$, and the minimum error power is the speech power $P_v$: perfect echo removal.',
            latex:
              '\\mathbf{h}_{opt} = \\mathbf{c}, \\qquad \\xi_{\\min} = P_v',
          },
        },
        {
          label: 'b',
          prompt:
            'Using the regularized matrix $\\hat{\\mathbf{R}}_x = \\mathbf{R}_x + \\alpha\\mathbf{I}$ ($\\alpha > 0$) in the normal equations gives a suboptimal $\\mathbf{h}_r$. Find the excess error $\\Delta\\xi$, in terms of $\\alpha$, the eigenvalues $\\lambda_i$ of $\\mathbf{R}_x$, and $\\tilde{\\mathbf{c}} = \\mathbf{U}^T\\mathbf{c}$.',
          steps: [
            {
              title: 'Write the excess as a quadratic form in the miss',
              body: 'Any filter away from the bottom pays the bowl’s curvature on the miss vector $\\mathbf{h}_{opt} - \\mathbf{h}_r$, with $\\mathbf{h}_r = (\\mathbf{R}_x + \\alpha\\mathbf{I})^{-1}\\mathbf{R}_x\\mathbf{c}$.',
              latex:
                '\\Delta\\xi = (\\mathbf{h}_{opt} - \\mathbf{h}_r)^T\\,\\mathbf{R}_x\\,(\\mathbf{h}_{opt} - \\mathbf{h}_r)',
            },
            {
              title: 'Diagonalize everything at once',
              body: 'In the eigenbasis of $\\mathbf{R}_x$ the regularized inverse is diagonal too, so the miss decouples per direction: each component of the echo path is shrunk by $\\lambda_i/(\\lambda_i + \\alpha)$.',
              latex:
                '\\mathbf{h}_{opt} - \\mathbf{h}_r = \\mathbf{U}\\left(\\mathbf{I} - (\\boldsymbol{\\Lambda} + \\alpha\\mathbf{I})^{-1}\\boldsymbol{\\Lambda}\\right)\\tilde{\\mathbf{c}} \\;\\Longrightarrow\\; \\Delta\\xi = \\sum_{i=1}^{Q} \\frac{\\alpha^2\\,\\lambda_i}{(\\lambda_i + \\alpha)^2}\\,\\tilde{c}_i^2',
              note: 'The tax is heaviest where $\\lambda_i \\approx \\alpha$; directions with $\\lambda_i \\gg \\alpha$ barely notice. In exchange, $\\hat{\\mathbf{R}}_x$ is always invertible.',
            },
          ],
          answer: {
            sentence:
              'Regularization moves the bottom of the bowl slightly, and the bill itemizes per eigen-direction: $\\alpha^2\\lambda_i/(\\lambda_i + \\alpha)^2$ times the echo energy in that direction.',
            latex:
              '\\Delta\\xi = \\sum_i \\frac{\\alpha^2 \\lambda_i}{(\\lambda_i + \\alpha)^2}\\,\\tilde{c}_i^2',
          },
        },
        {
          label: 'c',
          prompt:
            'Write the steepest-descent (DGA) recursion for minimizing the MSE, replacing the exact correlation matrix by the regularized one.',
          steps: [
            {
              title: 'Step against the gradient, with the substituted matrix',
              body: 'The MSE gradient is $-2(\\mathbf{r}_{xd} - \\mathbf{R}_x\\mathbf{h})$; substituting $\\hat{\\mathbf{R}}_x$ and absorbing the factor 2 into $\\mu$ gives the working recursion.',
              latex:
                '\\mathbf{h}_{k+1} = \\mathbf{h}_k + \\mu\\left(\\mathbf{r}_{xd} - \\hat{\\mathbf{R}}_x\\mathbf{h}_k\\right) = \\left((1 - \\mu\\alpha)\\mathbf{I} - \\mu\\mathbf{R}_x\\right)\\mathbf{h}_k + \\mu\\,\\mathbf{r}_{xd}',
            },
          ],
          answer: {
            sentence:
              'The A1 ball-rolling recursion, with the regularization visible as an extra leak factor $(1 - \\mu\\alpha)$ on the coefficients.',
            latex:
              '\\mathbf{h}_{k+1} = ((1-\\mu\\alpha)\\mathbf{I} - \\mu\\mathbf{R}_x)\\,\\mathbf{h}_k + \\mu\\mathbf{r}_{xd}',
          },
        },
        {
          label: 'd',
          prompt:
            'Show the algorithm converges to the suboptimal solution $\\mathbf{h}_r$ and find the maximum step size guaranteeing convergence.',
          steps: [
            {
              title: 'Translate to the miss, then rotate to the eigenbasis',
              body: 'Define $\\Delta\\mathbf{h} = \\mathbf{h} - \\mathbf{h}_r$ and use $\\mathbf{r}_{xd} = \\hat{\\mathbf{R}}_x\\mathbf{h}_r$: the recursion becomes a pure contraction of the miss. Rotating with $\\mathbf{z} = \\mathbf{U}^T\\Delta\\mathbf{h}$ decouples it per coordinate.',
              latex:
                '\\Delta\\mathbf{h}_{k+1} = (\\mathbf{I} - \\mu\\hat{\\mathbf{R}}_x)\\,\\Delta\\mathbf{h}_k \\;\\Longrightarrow\\; \\mathbf{z}_{k+1} = \\left((1-\\mu\\alpha)\\mathbf{I} - \\mu\\boldsymbol{\\Lambda}\\right)\\mathbf{z}_k',
            },
            {
              title: 'Bound every mode',
              body: 'Each coordinate contracts by $1 - \\mu(\\alpha + \\lambda_i)$; convergence to $\\mathbf{z} = \\mathbf{0}$ (i.e. to $\\mathbf{h}_r$) needs every factor inside the unit interval, and the steepest mode binds.',
              latex:
                '\\left|1 - \\mu(\\alpha + \\lambda_i)\\right| < 1 \\;\\forall i \\;\\Longrightarrow\\; 0 < \\mu < \\frac{2}{\\lambda_{\\max} + \\alpha}',
              note: 'The bonus the exam hints at: the mode ratio improves from $\\lambda_{\\max}/\\lambda_{\\min}$ to $(\\alpha + \\lambda_{\\max})/(\\alpha + \\lambda_{\\min})$ — regularization rounds the bowl, so correlated speech stops crippling the descent. That is the whole reason to accept the $\\Delta\\xi$ tax of part (b).',
            },
          ],
          answer: {
            sentence:
              'The descent converges to the regularized bottom under $\\mu < 2/(\\lambda_{\\max} + \\alpha)$, and the eigenvalue spread — the thing that made speech hard — is provably reduced.',
            latex: '0 < \\mu < \\frac{2}{\\lambda_{\\max} + \\alpha}',
          },
        },
      ],
    },
    {
      id: 'wp-two-mics-lms',
      source: 'Final, June 19 2026, Ex. 2, parts e–g (of a–g)',
      title: 'LMS keeps the canceller honest — and charges for it',
      why: 'The fog tax of A2 computed exactly on the simplest possible filter: one coefficient. You get the LMS update from the general rule, the coefficient jitter $\\sigma_h^2 = \\mu/2$ from the covariance formula, and an output SNR that reads $2/\\mu$ — the step size is literally the price of the noise floor.',
      statement: [
        {
          kind: 'text',
          content:
            'Continuation of the two-microphone canceller (Wiener page): $x(n) = s(n) + w(n)$, reference $y(n) = \\alpha s(n) + w(n)$, output $z(n) = x(n) - h\\,y(n)$. From now on $\\alpha = 0$ — the reference hears only the jackhammer — and the gain is computed by the LMS recursion',
        },
        {
          kind: 'math',
          content: 'h(n+1) = h(n) + \\mu\\,c(n)',
        },
        {
          kind: 'text',
          content:
            'with $\\mu$ a positive step small enough to guarantee convergence in the mean to the Wiener solution $h_{opt} = 1$. In steady state, model $h(n)$ as a process of mean 1 and variance $\\sigma_h^2$, independent of music and jackhammer.',
        },
      ],
      related: {
        text: 'Back to parts a–d on the Wiener page: the fixed-gain design LMS is chasing',
        href: '/wiener#wp-two-mics',
      },
      parts: [
        {
          label: 'e',
          prompt: 'Specify the signal $c(n)$.',
          steps: [
            {
              title: 'Recall what LMS correlates',
              body: 'The LMS update is always (error signal) × (filter input). Here the error is the canceller output $z(n)$ and the filter input is the reference $y(n)$; with $\\alpha = 0$, $y(n) = w(n)$.',
              latex: 'c(n) = z(n)\\,y(n) = z(n)\\,w(n)',
            },
          ],
          answer: {
            sentence:
              'The stochastic gradient: the error times the input, no expectation anywhere — the whole point of LMS.',
            latex: 'c(n) = z(n)\\,w(n)',
          },
        },
        {
          label: 'f',
          prompt:
            'Express $\\sigma_h^2$ as a function of $\\mu$. Hint: start from the general expression of the LMS coefficient covariance.',
          steps: [
            {
              title: 'Write the steady-state covariance rule',
              body: 'In steady state the coefficient covariance is proportional to the step size and the minimum Wiener error.',
              latex:
                '\\mathbf{C}_h = \\frac{\\mu}{2}\\,\\xi_{\\min}\\,\\mathbf{I}',
            },
            {
              title: 'Evaluate the minimum error for this problem',
              body: 'With $\\alpha = 0$: $P_z = 1 + (1-h)^2$, minimized at $h = 1$ with $\\xi_{\\min} = P_z^{\\min} = 1$ — the leftover music. One coefficient means the matrix is a scalar.',
              latex: '\\sigma_h^2 = \\frac{\\mu}{2}',
            },
          ],
          answer: {
            sentence:
              'The gain never settles: it rattles around 1 with variance $\\mu/2$, stirred by the very music it is protecting.',
            latex: '\\sigma_h^2 = \\frac{\\mu}{2}',
          },
        },
        {
          label: 'g',
          prompt:
            'From $z(n) = x(n) - h(n)\\,w(n)$, obtain the SNR of $z(n)$ as a function of $\\mu$.',
          steps: [
            {
              title: 'See what the jitter leaks through',
              body: 'Substituting $x(n) = s(n) + w(n)$ leaves the music plus a residual noise gated by the coefficient error $(1 - h(n))$.',
              latex: 'z(n) = s(n) + (1 - h(n))\\,w(n)',
            },
            {
              title: 'Compute the residual noise power',
              body: 'Independence of $h(n)$ and $w(n)$ splits the expectation; $E\\{(1-h(n))^2\\}$ is exactly the coefficient variance, and $E\\{w^2\\} = 1$.',
              latex:
                'P_{noise} = E\\{(1 - h(n))^2\\}\\,E\\{w^2(n)\\} = \\sigma_h^2 = \\frac{\\mu}{2}',
            },
            {
              title: 'Take the ratio',
              body: 'Music power is 1, so the SNR is the reciprocal of the jitter.',
              latex:
                'SNR_z = \\frac{P_s}{P_{noise}} = \\frac{1}{\\sigma_h^2} = \\frac{2}{\\mu}',
            },
          ],
          answer: {
            sentence:
              'A perfect Wiener canceller gave infinite SNR at $\\alpha = 0$; LMS delivers $2/\\mu$ instead. The step size is a dial trading tracking speed against how much jackhammer you are willing to hear again.',
            latex: 'SNR_z = \\frac{2}{\\mu}',
          },
        },
      ],
    },
    {
      id: 'wp-ale-lms',
      source: 'Final, January 7 2026, Ex. 2, parts h–k (of a–k)',
      title: 'The adaptive line enhancer: step size, patience, misadjustment',
      why: 'Every A1/A2 quantity asked in one chain, on the tone-plus-noise terrain from Topic 1: the stability bound from $\\lambda_{\\max}$, the convergence time from $\\lambda_{\\min}$, the misadjustment from the trace trick, and finally a single SNDR formula where $Q$ and $\\alpha$ fight each other.',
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
        text: 'Back to parts d–g on the Wiener page: the closed-form predictor LMS is chasing',
        href: '/wiener#wp-pilot-predictor',
      },
      parts: [
        {
          label: 'h',
          prompt:
            'Give a bound $\\mu_{\\max}$ on the LMS step size guaranteeing convergence, in terms of $A_0$, $\\sigma^2$ and $Q$.',
          uses: [
            'The input correlation matrix is $\\mathbf{R}_x = |A_0|^2\\mathbf{s}^*\\mathbf{s}^T + \\sigma^2\\mathbf{I}$ with $SNR = |A_0|^2/\\sigma^2$.',
          ],
          steps: [
            {
              title: 'Find the largest eigenvalue of the terrain',
              body: 'The rank-one tone part contributes its full energy $Q|A_0|^2$ along the steering direction, on top of the noise floor $\\sigma^2$; every other direction sits at the floor. Convergence in the mean requires the step to respect the steepest curvature.',
              latex:
                '\\lambda_{\\max} = Q|A_0|^2 + \\sigma^2 \\;\\Longrightarrow\\; \\mu_{\\max} = \\frac{2}{\\lambda_{\\max}} = \\frac{2}{Q|A_0|^2 + \\sigma^2}',
              note: 'The safer practical variant divides by the total input power instead: $\\mu_{\\max} = 2/\\operatorname{tr}(\\mathbf{R}_x) = 2/(Q(|A_0|^2 + \\sigma^2))$.',
            },
          ],
          answer: {
            sentence:
              'The steepest direction of the bowl — the tone direction, with eigenvalue $Q|A_0|^2 + \\sigma^2$ — sets the speed limit.',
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
              title: 'Track the slowest mode',
              body: 'Each eigen-direction decays geometrically with ratio $(1 - \\mu\\lambda_i)$; the flattest direction — the noise floor $\\lambda_{\\min} = \\sigma^2$ — is the last to arrive, so it defines convergence.',
              latex:
                '(1 - \\mu\\lambda_{\\min})^{N_{ite}} = \\epsilon \\;\\Longrightarrow\\; N_{ite} = \\frac{\\ln\\epsilon}{\\ln\\!\\left(1 - \\frac{2\\alpha\\sigma^2}{Q|A_0|^2 + \\sigma^2}\\right)}',
            },
            {
              title: 'Approximate for a small step',
              body: 'For $\\alpha \\ll 1$ use $\\ln(1 - u) \\approx -u$ and divide through by $\\sigma^2$ to expose the SNR.',
              latex:
                'N_{ite} \\approx -\\frac{(1 + Q\\,SNR)\\,\\ln\\epsilon}{2\\alpha}',
              note: '$\\ln\\epsilon < 0$, so $N_{ite}$ is positive — and it grows with the eigenvalue spread $1 + Q\\,SNR$: the fog crawl of the A1 figure, in a formula.',
            },
          ],
          answer: {
            sentence:
              'Patience scales with the eigenvalue spread and inversely with the step: a stronger tone (bigger $Q\\,SNR$) makes the bowl more elongated and the quiet direction slower.',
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
              body: 'The distortion is the coefficient error passed through the input terrain; independence plus trace circularity converts it into the trace of $\\mathbf{R}_x$ times the coefficient covariance.',
              latex:
                '\\Delta\\xi = E\\{\\tilde{\\mathbf{h}}^H\\mathbf{R}_x\\tilde{\\mathbf{h}}\\} = \\operatorname{tr}\\!\\left(\\mathbf{R}_x\\,E\\{\\tilde{\\mathbf{h}}\\tilde{\\mathbf{h}}^H\\}\\right) = \\operatorname{tr}(\\mathbf{R}_x\\mathbf{C}_h)',
            },
            {
              title: 'Insert the LMS covariance and the trace bound',
              body: 'With $\\mathbf{C}_h = \\frac{\\mu}{2}\\xi_{\\min}\\mathbf{I} = \\frac{\\alpha\\mu_{\\max}}{2}\\sigma^2\\mathbf{I}$ and $\\mu_{\\max} = 2/\\operatorname{tr}(\\mathbf{R}_x)$, the trace cancels itself. The printed solution uses the alternative trace bound from part (h) here.',
              latex:
                '\\Delta\\xi = \\frac{\\alpha\\mu_{\\max}}{2}\\,\\sigma^2\\operatorname{tr}(\\mathbf{R}_x) = \\frac{\\alpha}{\\operatorname{tr}(\\mathbf{R}_x)}\\,\\sigma^2\\operatorname{tr}(\\mathbf{R}_x) = \\alpha\\,\\sigma^2',
            },
          ],
          answer: {
            sentence:
              'A pleasantly clean tax: the misadjustment noise is just $\\alpha$ times the noise floor, independent of $Q$.',
            latex: '\\Delta\\xi = \\alpha\\,\\sigma^2',
          },
        },
        {
          label: 'k',
          prompt:
            'Obtain the SNDR in terms of $SNR$, $\\alpha$ and $Q$, and reason how the number of coefficients and the step size affect the detector’s $P_d$.',
          uses: [
            'For the last parts, with $\\tilde{\\mathbf{h}} = \\mathbf{h}(n) - \\mathbf{h}_{opt}$ the coefficient error after convergence, the distortion it adds at the output defines',
            1,
            2,
          ],
          after: ['j'],
          steps: [
            {
              title: 'Assemble the three powers',
              body: 'With the simplified $\\mathbf{h}_{opt} \\approx \\frac{1}{Q}e^{-j2\\pi f_0}\\mathbf{s}^*$: the tone passes whole, the noise is divided by $Q$, and the distortion is the part-(j) tax.',
              latex:
                'P_{t_{out}} = |A_0|^2, \\qquad P_{w_{out}} = \\frac{\\sigma^2}{Q}, \\qquad SNDR = \\frac{|A_0|^2}{\\frac{\\sigma^2}{Q} + \\alpha\\sigma^2} = \\frac{Q\\,SNR}{1 + \\alpha Q}',
            },
            {
              title: 'Read the two dials',
              body: 'Raising $Q$ boosts the detector’s input SNR ($P_d$ up) but multiplies the misadjustment term $\\alpha Q$ — past $Q \\sim 1/\\alpha$ the returns die. Lowering $\\alpha$ cleans the distortion but, by part (i), inflates $N_{ite}$: decisions arrive later. Nothing is free in the fog.',
            },
          ],
          answer: {
            sentence:
              'The Wiener gain of $Q$ survives only until the misadjustment term $\\alpha Q$ catches up — pick $Q$ and $\\alpha$ together, trading detection gain, distortion, and convergence delay.',
            latex: 'SNDR = \\frac{Q\\,SNR}{1 + \\alpha Q}',
          },
        },
      ],
    },
  ],
}
