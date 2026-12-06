import type { LessonRecord } from '@/domain/types.ts'

export const detectionLesson: LessonRecord = {
  route: 'detection',
  ordinal: '02',
  title: 'Detection',
  thesis:
    'A detector spends a fixed false-alarm budget where the evidence for a signal is strongest, and every decision rule balances the two mistakes that overlap creates.',
  intro: [
    'Whenever a signal hides in noise, two competing sources could have produced the trace you observe, and a decision rule must pick one while owning both mistakes it can make. Every test in this topic comes from one geometric picture: two overlapping distributions and a boundary you move to trade false alarms against misses.',
  ],
  modules: [
    {
      id: 'D1',
      title: 'One trace, two machines',
      question:
        'Why does even a good detector make mistakes, and what can more data do about them?',
      trap: 'A binary detector chooses between two hypotheses, $\\mathcal{H}_0$ (absent) and $\\mathcal{H}_1$ (present), using a cutoff $\\gamma$. Because both hypotheses can generate the same readings, assuming large values always mean $\\mathcal{H}_1$ fails whenever the target group has lower values, as in blood-ferritin screening for anemia.',
      object:
        'In the figure, the blue curve shows healthy ferritin readings centered at $m_0 = 58$, and the amber curve shows anemic readings centered at $m_1 = 42$. Where the two curves overlap, a single reading fits both groups, and the dashed cutoff separates the values you call anemia on the left from healthy on the right.',
      payoff:
        'The red shaded area is the false-alarm probability $P_{FA}$, the share of healthy patients below the cutoff, and the amber shaded area is the miss probability $P_M = 1 - P_D$, the share of anemic patients above it. Dragging the cutoff trades one area for the other wherever the curves overlap. Averaging $N$ daily readings produces the sample mean $T(\\mathbf{x}) = \\frac{1}{N}\\sum_n x_n$, which narrows both curves around their means by $\\sqrt{N}$ without cleaning any single day’s reading. That tightening lowers both error rates only when the cutoff sits between $m_1$ and $m_0$, while a cutoff outside both means grows more certain of the wrong call. Because the anemic curve sits to the left ($m_1 < m_0$), the test calls $\\mathcal{H}_1$ for small averages, matching the likelihood ratio formed by the two dots on the cutoff.',
      equations: [
        {
          sentence:
            'A detector compares how plausible the observation is under $\\mathcal{H}_1$ relative to $\\mathcal{H}_0$ through the likelihood ratio.',
          latex:
            'L(\\mathbf{x}) = \\frac{f(\\mathbf{x}\\mid\\mathcal{H}_1)}{f(\\mathbf{x}\\mid\\mathcal{H}_0)} \\;\\underset{\\mathcal{H}_0}{\\overset{\\mathcal{H}_1}{\\gtrless}}\\; \\eta',
          caption:
            'Here $\\eta$ sets the threshold on the ratio of curve heights. Because $m_1 < m_0$, testing $L(\\mathbf{x}) > \\eta$ is equivalent to testing $T(\\mathbf{x}) < \\gamma$ on the cutoff of the figure.',
        },
        {
          sentence:
            'For Gaussian distributions with shifted means and equal variance, the likelihood ratio reduces to the sample mean.',
          latex:
            'T(\\mathbf{x}) = \\tfrac{1}{N}\\mathbf{1}^T\\mathbf{x} \\sim \\mathcal{N}\\!\\left(m_i,\\ \\tfrac{\\sigma^2}{N}\\right) \\text{ under } \\mathcal{H}_i',
          caption:
            'In the figure $\\sigma = 11$, so averaging $N$ days narrows each curve to spread $11/\\sqrt{N}$ and grows the energy-to-noise ratio $ENR = N(m_1 - m_0)^2/\\sigma^2$ linearly with $N$.',
        },
      ],
      prediction: {
        question:
          'Anemic patients have the lower readings, so the test calls anemia below the cutoff. You want to miss fewer anemic patients. Which way do you move the cutoff?',
        options: [
          { label: 'Down, toward the anemic mean', correct: false },
          { label: 'Up, toward the healthy mean', correct: true },
        ],
        answer:
          'Moving the cutoff upward expands the anemia region to cover more of the amber curve, reducing missed anemic patients. The trade-off appears on the blue curve, where more healthy patients now fall below the cutoff and trigger false alarms.',
      },
      transfer:
        'In a ferritin screen with $m_0 > m_1$, write the likelihood-ratio test, show why the inequality flips for the sample mean, and express $P_{FA}$ and $P_D$ as $Q$-functions of the threshold.',
      examRefs: [
        'Midterm Apr 2025, Ex. 1: anemia screening, N-day average, flipped threshold',
        'Slides T2, Exercise 1: DC level in white Gaussian noise',
      ],
    },
    {
      id: 'D2',
      title: 'The false-alarm budget',
      question:
        'Neyman-Pearson says “fix $P_{FA}$, maximize $P_D$.” What is actually being spent?',
      trap: 'Setting a threshold so that $P_{FA} \\leq \\alpha$ yields a formula with the inverse tail function $Q^{-1}(\\alpha)$, which can feel opaque if read purely as symbols. Here $\\alpha$ is the allowed false-alarm rate and $Q(u)$ is the area of a standard Gaussian tail to the right of $u$, so $Q^{-1}(\\alpha)$ simply counts how many standard deviations out the tail shrinks to area $\\alpha$.',
      object:
        'On the left plot, the blue noise curve holds a fixed reservoir of probability, and the hatched red area beyond the dashed threshold is the fraction $\\alpha$ you are allowed to spill as false alarms. The green area beyond that same threshold under the amber signal curve is your detection rate $P_D$, plotted as one rose point on the ROC curve to the right.',
      payoff:
        'Setting the hatched red tail equal to $\\alpha$ fixes the threshold from the noise distribution alone at $\\gamma = \\sigma_y\\,Q^{-1}(\\alpha)$ for zero-mean noise of spread $\\sigma_y$. Underneath the axis, that threshold splits the separation $\\sqrt{\\mathrm{ENR}}$ into $Q^{-1}(\\alpha)$ and the remainder, giving $P_D = Q(Q^{-1}(\\alpha) - \\sqrt{\\mathrm{ENR}})$. Sweeping every threshold traces the receiver operating characteristic (ROC), whose slope at your point equals the likelihood ratio of the two curve heights, so the earliest false alarms buy the steepest gain in detections. Moving the threshold only travels along one ROC curve, whereas collecting more samples or raising the signal energy shifts the signal curve right and lifts the rose point straight up onto a higher curve. When a signal appears with prior probability $p$, the total error $P_e = (1-p)\\,\\alpha + p\\,(1 - P_D)$ shrinks in its miss term as energy grows while keeping the budgeted false-alarm floor.',
      equations: [
        {
          sentence:
            'Spending the full false-alarm budget $\\alpha$ fixes the threshold from noise alone and determines $P_D$ from the separation.',
          latex:
            '\\gamma_y = \\sigma_y\\, Q^{-1}(\\alpha), \\qquad P_D = Q\\!\\left(Q^{-1}(\\alpha) - \\sqrt{\\mathrm{ENR}}\\right)',
          caption:
            'For real data, $ENR = NA^2/\\sigma^2$ for a DC level and $d_M^2 = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a}$ in colored noise. For a complex pulse in circular complex noise, $SNR_y = 2|A|^2\\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{p}$ because taking the real part keeps half the noise power.',
        },
        {
          sentence:
            'Weighting false alarms and misses by the signal prior $p$ expresses total error in terms of $p$, the budget $\\alpha$, and the separation $d_M$.',
          latex:
            'P_e = (1-p)\\,\\alpha + p\\,(1 - P_D) = (1-p)\\,\\alpha + p\\,Q\\!\\left(d_M - Q^{-1}(\\alpha)\\right)',
          caption:
            'Here $p = \\Pr\\{\\mathcal{H}_1\\}$ and $d_M = \\sqrt{\\mathrm{ENR}}$ is the separation between the two curves. With $\\alpha$ fixed, increasing $d_M$ lowers $P_e$ for every $p \\in (0, 1)$, approaching the floor $(1-p)\\,\\alpha$.',
        },
      ],
      prediction: {
        question:
          'You double the number of samples and keep the same false-alarm budget. Where does the operating point go?',
        options: [
          { label: 'Up and to the left, along the same curve', correct: false },
          {
            label: 'Straight up, onto a curve nearer the corner',
            correct: true,
          },
          { label: 'To the right: the budget grows with $N$', correct: false },
        ],
        answer:
          'Because the false-alarm budget fixes the threshold from the noise curve alone, $P_{FA}$ stays unchanged. Doubling $N$ doubles the signal energy and shifts the signal curve right by $\\sqrt{2}$, lifting the operating point straight up onto a higher ROC curve.',
      },
      transfer:
        'Whenever an exam asks for the Neyman-Pearson threshold at $P_{FA} \\leq \\alpha$ and the resulting $P_D$, sketch the two curves and read both tail areas before writing the $Q$-function algebra.',
      examRefs: [
        'Midterm Oct 2025, Ex. 1(f): $P_e$ with unknown priors as a function of $p$, $\\alpha$ and $d_M^2$',
        'Final Jun 2026, Ex. 3(f): Gaussian-approximated test, $P_D$ vs $P_{FA}$ under $\\sigma_w^2 \\gg P$',
        'Slides T2: ROC family parametrized by ENR (0–10 dB)',
      ],
    },
    {
      id: 'D3',
      title: 'Whiten, then match',
      question:
        'A known pulse hides in noise that is louder in some directions than in others. Which way should the detector listen?',
      trap: 'For a known pulse $\\mathbf{p}$ scaled by amplitude $A$ in colored noise with covariance $\\mathbf{C}_w$, the optimal detector inserts $\\mathbf{C}_w^{-1}$ between the pulse and the data. Treating that inverse matrix as a black box hides why simply correlating the data with the pulse $\\mathbf{p}$ fails when noise is louder along some directions than others.',
      object:
        'On the left plane, each blue dot is a noise-only trial and each amber dot adds the pulse $A\\mathbf{p}$, forming two tilted clouds when the noise is colored. Your rose detector line projects every dot onto itself, casting the two score piles on the right, and the faint cross-lines space one noise width apart so the amber shadow measures the separation directly.',
      payoff:
        'A linear detector is judged by the gap between its two score piles measured in noise widths, whose square is the output SNR. Aiming straight along the pulse maximizes the signal shadow while also pulling in loud noise, so leaning toward the quiet axis widens the gap. Whitening changes coordinates via $\\mathbf{y} = \\mathbf{C}_w^{-1/2}\\mathbf{x}$, squeezing the tilted ellipse into a circle while carrying the detector along so every trial keeps its score. Because round noise has width 1 in every direction, the largest gap now points straight along the whitened pulse $\\mathbf{C}_w^{-1/2}\\mathbf{p}$, which is the matched filter. Mapping that detector back multiplies by $\\mathbf{C}_w^{-1/2}$ a second time to yield $\\mathbf{h} \\propto \\mathbf{C}_w^{-1}\\mathbf{p}$, dividing each component of the pulse by the noise power along its axis and achieving the Mahalanobis separation $d_M = \\sqrt{A^2\\,\\mathbf{p}^T\\mathbf{C}_w^{-1}\\mathbf{p}}$.',
      equations: [
        {
          sentence:
            'For a known pulse in circular complex Gaussian noise $\\mathcal{CN}(\\mathbf{0}, \\mathbf{C}_w)$, the Neyman-Pearson detector projects the data onto the whitened-then-matched direction.',
          latex:
            'y = \\mathrm{Re}\\{A^*\\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{x}\\} \\;\\gtrless\\; \\gamma_y, \\qquad \\mathrm{SNR}_y = 2|A|^2\\,\\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{p}',
          caption:
            'The figure draws the real case with squared separation $d_M^2 = A^2\\mathbf{p}^T\\mathbf{C}_w^{-1}\\mathbf{p}$. For complex data, taking $\\mathrm{Re}\\{\\cdot\\}$ halves the noise power and introduces the factor of 2.',
        },
        {
          sentence:
            'When the phase of $A$ is unknown, taking the squared magnitude replaces the Gaussian tail with an exponential tail.',
          latex:
            'y = |\\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{x}|^2, \\qquad \\gamma_{|\\cdot|} = -\\sigma_z^2 \\ln P_{FA}',
          caption:
            'With $z = \\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{x}$ and $\\sigma_z^2 = \\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{p}$, the squared magnitude $|z|^2$ follows an exponential distribution, equivalent to a chi-squared law with 2 degrees of freedom.',
        },
      ],
      prediction: {
        question:
          'The pulse points halfway between the loud and the quiet axis of the noise. Is the pulse direction the best one to project onto?',
        options: [
          { label: 'Yes, it collects the most signal', correct: false },
          { label: 'No, turn toward the quiet axis', correct: true },
          { label: 'No, turn toward the loud axis', correct: false },
        ],
        answer:
          'Aiming along the pulse maximizes the raw pulse shadow while also collecting loud noise. Turning toward the quiet axis shortens the shadow slightly and shrinks the noise width much more, widening the gap unless the pulse already aligns with an eigenvector of $\\mathbf{C}_w$.',
      },
      transfer:
        'For two codewords in colored noise, whiten the space to reduce detection to Euclidean distance, then place the codeword difference along the quietest noise eigenvector.',
      examRefs: [
        'Midterm Apr 2025, Ex. 2: radar amplitude with colored noise (same $\\mathbf{C}_w^{-1}$ machinery)',
        'Midterm Oct 2025, Ex. 1: codeword detection and design in colored noise',
        'Slides T2, Exercises 2–3: radar detector, whitening interpretation, pulse design',
      ],
    },
    {
      id: 'D4',
      title: 'Detecting loudness',
      question:
        'What can a detector do when the waveform is unknown and only the power tells the two hypotheses apart?',
      trap: 'When the receiver does not know the transmitted waveform and only knows that a signal raises the received power from $\\sigma_w^2$ to $\\sigma_w^2 + P$, the only available statistic is the total energy $y = \\sum_n x^2(n)$. Its chi-squared thresholds can seem disconnected from earlier detectors until you set this energy detector beside a matched receiver reading the same samples.',
      object:
        'The upper row of the left plot shows the energy detector, which squares and sums $N$ samples so its reading shifts from $N\\sigma_w^2$ under noise to $N(\\sigma_w^2 + P)$ under a signal, following a skewed chi-squared law at small $N$. The lower row shows a receiver that knows the waveform on the same $N$ samples, both sharing the hatched red false-alarm budget.',
      payoff:
        'Both detectors depend on the gap between their noise and signal distributions measured in noise widths. Averaging $N$ squared samples leaves a gap of $\\sqrt{N/2}\\,P/\\sigma_w^2$ for the energy detector, whereas correlating with a known waveform yields a gap of $\\sqrt{NP/\\sigma_w^2}$. Both scale as $\\sqrt{N}$, yet at low SNR the energy detector pays linearly in $P/\\sigma_w^2$ while the matched receiver scales with its much larger square root. That difference drives the square-root law of covert communications: fading the transmit power as $P \\propto N^{-2/3}$ shrinks the energy detector’s gap as $N^{-1/6}$ toward its false-alarm floor while growing the intended receiver’s gap as $N^{1/6}$ toward certain detection. At large $N$, summing many squares turns the skewed chi-squared curve into the dashed Gaussian approximation.',
      equations: [
        {
          sentence:
            'When only received power changes, the Neyman-Pearson test compares the sample energy against a chi-squared tail.',
          latex:
            'y = \\sum_{n=0}^{N-1} x^2(n), \\qquad P_D = Q_{\\chi^2_N}\\!\\left(\\frac{Q_{\\chi^2_N}^{-1}(P_{FA})}{1 + \\mathrm{SNR}}\\right)',
          caption:
            'Here $SNR = P/\\sigma_w^2$, and complex samples double the degrees of freedom.',
        },
        {
          sentence:
            'For large $N$ and low SNR ($P \\ll \\sigma_w^2$), the energy distribution becomes approximately Gaussian with separation $\\sqrt{N/2}\\,P/\\sigma_w^2$ for real samples.',
          latex:
            'P_D \\approx Q\\!\\left(Q^{-1}(P_{FA}) - \\sqrt{\\tfrac{N}{2}}\\,\\frac{P}{\\sigma_w^2}\\right)',
        },
      ],
      prediction: {
        question:
          'The signal doubles the received power. With $N = 2$ real samples and a budget of 10 false alarms in 100, how many of the signals does the energy detector catch?',
        options: [
          { label: 'About 9 in 10', correct: false },
          { label: 'About 6 in 10', correct: false },
          { label: 'About 3 in 10', correct: true },
        ],
        answer:
          'With two real samples, normalized energy follows a chi-squared law with 2 degrees of freedom, which is exponential. Its upper tail is $e^{-\\gamma/2}$ under noise and $e^{-\\gamma/4}$ under the signal, giving $P_D = P_{FA}^{\\sigma_0^2/\\sigma_1^2} = P_{FA}^{1/2} \\approx 0.32$ at a 10% budget.',
      },
      transfer:
        'In a covert-communication problem, derive the warden’s energy test, apply the Gaussian approximation at large $N$, and show why fading power as $P \\propto N^{-2/3}$ defeats the warden while letting the intended receiver succeed.',
      examRefs: [
        'Final Jun 2026, Ex. 3: covert communications, energy detector, square-root law',
        'Slides T2, Ex. 2.1: power-increase detection, chi-squared ROC $P_D = P_{FA}^{\\sigma_0^2/\\sigma_1^2}$',
      ],
    },
    {
      id: 'D5',
      title: 'Priors put a thumb on the scale',
      question:
        'What changes when hypotheses have prior probabilities and mistakes have prices?',
      trap: 'When one hypothesis occurs more often than the other, with prior probabilities $P_0$ and $P_1$, or when the two errors carry different costs $C_{ij}$ for deciding $i$ under truth $j$, the resulting MAP (maximum a posteriori) and minimum Bayes risk rules introduce new threshold expressions that can look like separate detection theories.',
      object:
        'In the figure, one bit is stored in five copies on an unreliable disk that flips each copy with probability $\\varepsilon$, and the detector counts how many of the five copies read 1. Above every count $k$ stand a blue bar for a stored 0 and an amber bar for a stored 1, each scaled by its prior and error cost, while the solid bars mark the mistakes your cutoff pays for.',
      payoff:
        'At each count $k$, your cutoff chooses either 0 or 1 and pays the height of the bar for the opposite hypothesis, so the cheapest rule always pays the shorter bar at every count. Placing the cutoff where the shorter bar switches color sets the likelihood ratio threshold at $\\eta = \\frac{P_0\\,(C_{10} - C_{00})}{P_1\\,(C_{01} - C_{11})}$. Equal priors and equal costs put that switch at three ones, the majority vote. Making ones rarer shrinks every amber bar and moves the cutoff higher so a rare bit requires stronger evidence, while raising the cost of a missed one scales the amber bars back up and shifts the cutoff lower. Neyman-Pearson, MAP, and minimum Bayes risk all share the same likelihood ratio and differ only in whether a false-alarm budget, prior odds, or cost-weighted odds sets the threshold $\\eta$.',
      equations: [
        {
          sentence:
            'Minimum Bayes risk uses the same likelihood ratio and sets the threshold $\\eta_{MRB}$ from prior odds and error costs.',
          latex:
            '\\frac{f(\\mathbf{x}\\mid\\mathcal{H}_1)}{f(\\mathbf{x}\\mid\\mathcal{H}_0)} \\;\\underset{\\mathcal{H}_0}{\\overset{\\mathcal{H}_1}{\\gtrless}}\\; \\frac{P_0\\,(C_{10}-C_{00})}{P_1\\,(C_{01}-C_{11})} = \\eta_{MRB}',
          caption:
            'Equal error costs reduce this threshold to MAP, and equal priors reduce MAP further to maximum likelihood. In the figure, correct decisions have zero cost so $\\eta$ equals the ratio of weighted error penalties.',
        },
        {
          sentence:
            'For $n$ repeated copies with flip probability $\\varepsilon$, the count of ones $k$ follows a binomial distribution with single-copy probability $q_0 = \\varepsilon$ or $q_1 = 1 - \\varepsilon$.',
          latex:
            '\\Pr(k \\mid \\mathcal{H}_i) = \\binom{n}{k} q_i^{\\,k} (1-q_i)^{\\,n-k}',
        },
      ],
      prediction: {
        question:
          'Ones are now stored only 1 time in 10, and each copy still flips 1 time in 5. Is three or more ones still the cheapest rule?',
        options: [
          { label: 'Yes, the copies have not changed', correct: false },
          { label: 'No, it now takes four ones', correct: true },
          { label: 'No, two ones are enough now', correct: false },
        ],
        answer:
          'Three ones are 4 times more likely from a stored 1 than from a stored 0, yet stored zeros occur 9 times more often, so three ones still come more frequently from a 0. Four ones are 64 times more likely from a stored 1, beating the 9-to-1 prior odds and shifting the cheapest cut to four ones.',
      },
      transfer:
        'For an unreliable disk using a repetition code, derive the binomial count test and trace how the optimal cutoff shifts as either the flip probability or the prior probability of a 1 changes.',
      examRefs: [
        'Final Jun 2025, Ex. 1: repeated-bit storage, binomial test, MAP threshold',
        'Slides T2 §3: minimum Bayes risk and MAP detectors',
      ],
    },
  ],
  workedProblems: [
    {
      id: 'wp-anemia',
      source: 'Midterm, April 7 2025, Ex. 1',
      title: 'The anemia screen: a threshold that points the other way',
      why: 'The gentlest complete NP problem in the recent bank, and it carries the D1 trap word for word: the sick population has the lower mean, so every inequality flips. Parts f to h then run the D5 move on the same data: a prior of $p = 0.1$ drags the threshold, and you read NP and MAP as two points on one ROC.',
      statement: [
        {
          kind: 'text',
          content:
            'A health campaign screens for anemia. Positive individuals ($\\mathcal{H}_1$) have blood ferritin modeled as Gaussian $N(m_1, \\sigma^2)$, and negative individuals ($\\mathcal{H}_0$) as $N(m_0, \\sigma^2)$, with $m_0 > m_1$. Each decision uses $N$ i.i.d. samples $\\{x_1, \\dots, x_N\\}$ taken on $N$ consecutive days.',
        },
        { kind: 'figure', key: 'anemia-roc' },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Obtain the conditional densities of the observation vector, $f_X(\\mathbf{x}\\mid\\mathcal{H}_0)$ and $f_X(\\mathbf{x}\\mid\\mathcal{H}_1)$.',
          uses: [0],
          steps: [
            {
              title: 'Stack N independent Gaussians around each mean',
              body: 'Same variance under both hypotheses. Only the center moves. Independence multiplies the sample densities into one exponent of a squared norm.',
              latex:
                'f(\\mathbf{x}\\mid\\mathcal{H}_i) = \\frac{1}{(2\\pi\\sigma^2)^{N/2}} \\exp\\!\\left(-\\frac{1}{2\\sigma^2}\\,\\|\\mathbf{x} - m_i\\mathbf{1}\\|^2\\right), \\qquad i = 0, 1',
            },
          ],
          answer: {
            sentence:
              'Two identical Gaussian clouds centred at $m_0\\mathbf{1}$ and $m_1\\mathbf{1}$, the elementary mean-shift setup of D1.',
            latex:
              'f(\\mathbf{x}\\mid\\mathcal{H}_i) = \\frac{1}{(2\\pi\\sigma^2)^{N/2}} \\exp\\!\\left(-\\frac{1}{2\\sigma^2}\\,\\|\\mathbf{x} - m_i\\mathbf{1}\\|^2\\right)',
          },
        },
        {
          label: 'b',
          prompt:
            'Show that Neyman–Pearson yields the test statistic $y = \\mathbf{1}^T\\mathbf{x} = \\sum_n x_n$.',
          uses: [0],
          after: ['a'],
          steps: [
            {
              title: 'Cancel the quadratic terms in the log-ratio',
              body: 'The $\\|\\mathbf{x}\\|^2$ terms cancel and the data survive only through $(m_1 - m_0)\\,\\mathbf{1}^T\\mathbf{x}$.',
              latex:
                '\\ln\\frac{f(\\mathbf{x}\\mid\\mathcal{H}_1)}{f(\\mathbf{x}\\mid\\mathcal{H}_0)} > \\ln\\gamma \\;\\Longleftrightarrow\\; (m_1 - m_0)\\,\\mathbf{1}^T\\mathbf{x} > \\gamma_1',
            },
            {
              title: 'Divide by a negative number and flip',
              body: 'Here is the trap: $m_1 - m_0 < 0$, so isolating the statistic reverses the inequality. Low ferritin is evidence of anemia, so you decide $\\mathcal{H}_1$ for small sums.',
              latex:
                'y = \\mathbf{1}^T\\mathbf{x} = \\sum_{n=1}^{N} x_n \\;<\\; \\gamma_y \\;\\Longrightarrow\\; \\hat{\\mathcal{H}}_1',
            },
          ],
          answer: {
            sentence:
              'The sufficient statistic is the plain sum, but the decision region for $\\mathcal{H}_1$ lies below the threshold. The direction comes from the geometry, not from habit.',
            latex:
              'y = \\mathbf{1}^T\\mathbf{x} < \\gamma_y \\Rightarrow \\hat{\\mathcal{H}}_1',
          },
        },
        {
          label: 'c',
          prompt:
            'Find the density of $y$ under each hypothesis and sketch the two decision regions for a generic threshold $\\gamma_y$.',
          uses: [0],
          after: ['b'],
          steps: [
            {
              title: 'Sum N independent Gaussians',
              body: 'Means add to $N m_i$ and variances add to $N\\sigma^2$. On the axis of $y$ the $\\mathcal{H}_1$ bell sits to the left of the $\\mathcal{H}_0$ bell. The region $y < \\gamma_y$ decides anemia and $y > \\gamma_y$ decides healthy.',
              latex:
                'y\\mid\\mathcal{H}_0 \\sim N(N m_0,\\, N\\sigma^2), \\qquad y\\mid\\mathcal{H}_1 \\sim N(N m_1,\\, N\\sigma^2)',
            },
          ],
          answer: {
            sentence:
              'The picture of D1 with the piles the right way round: sick on the left.',
            latex:
              'y\\mid\\mathcal{H}_0 \\sim N(N m_0,\\, N\\sigma^2), \\qquad y\\mid\\mathcal{H}_1 \\sim N(N m_1,\\, N\\sigma^2)',
          },
        },
        {
          label: 'd',
          prompt:
            'The health authority requires that the probability of calling a healthy individual positive stay below $\\alpha = 0.05$. Find $\\gamma_y = \\gamma_y^{NP}$.',
          uses: [0],
          after: ['c'],
          steps: [
            {
              title: 'Write the false alarm as a left tail',
              body: 'Because $\\mathcal{H}_1$ lives below the threshold, the false alarm is the lower tail of the $\\mathcal{H}_0$ bell, not the usual upper one. Standardize and solve.',
              latex:
                'P_{FA} = \\Pr(y < \\gamma_y \\mid \\mathcal{H}_0) = Q\\!\\left(\\frac{N m_0 - \\gamma_y}{\\sqrt{N}\\sigma}\\right) = \\alpha \\;\\Longrightarrow\\; \\gamma_y^{NP} = N m_0 - \\sqrt{N}\\,\\sigma\\, Q^{-1}(\\alpha)',
            },
          ],
          answer: {
            sentence:
              'The threshold sits $Q^{-1}(\\alpha)$ deviations below the healthy centre: the budget move of D2, mirrored.',
            latex:
              '\\gamma_y^{NP} = N m_0 - \\sqrt{N}\\sigma\\,Q^{-1}(\\alpha)',
          },
        },
        {
          label: 'e',
          prompt:
            'For that threshold, find the probability of detecting a truly anemic individual, in terms of $d = m_0 - m_1$. How does $d$ affect it?',
          uses: [0],
          after: ['c', 'd'],
          steps: [
            {
              title: 'Same tail, other bell',
              body: 'Standardize the left tail under $\\mathcal{H}_1$ and substitute the threshold from part (d). The separation enters as $\\sqrt{N}d/\\sigma$.',
              latex:
                'P_D = \\Pr(y < \\gamma_y^{NP} \\mid \\mathcal{H}_1) = Q\\!\\left(Q^{-1}(\\alpha) - \\frac{\\sqrt{N}\\,d}{\\sigma}\\right)',
            },
            {
              title: 'Read the knob',
              body: 'Growing $d$ makes the argument of $Q$ more negative, so $P_D$ climbs toward 1. So does growing $N$, at the square-root rate the second step of D1 shows.',
            },
          ],
          answer: {
            sentence:
              'The same ROC law as every mean-shift problem, with deflection $\\sqrt{N}d/\\sigma$: separation and days averaged are the only two knobs.',
            latex:
              'P_D = Q\\!\\left(Q^{-1}(\\alpha) - \\tfrac{\\sqrt{N} d}{\\sigma}\\right)',
          },
        },
        {
          label: 'f',
          prompt:
            'The proportions of anemic and non-anemic individuals are assumed to be those of the previous year, which gives $\\Pr\\{\\mathcal{H}_1\\} = p = 0.1$. Find the new decision threshold $\\gamma_y = \\gamma_y^{MAP}$ that results from the Maximum A Posteriori criterion, that is, from deciding the hypothesis $\\mathcal{H}_i$ most probable given the observation vector $\\mathbf{x}$.',
          uses: [0],
          after: ['a', 'b'],
          steps: [
            {
              title: 'Weigh the likelihoods by the priors',
              body: 'MAP compares $p\\,f(\\mathbf{x}\\mid\\mathcal{H}_1)$ against $(1-p)\\,f(\\mathbf{x}\\mid\\mathcal{H}_0)$. It is the same likelihood ratio as in NP, with the threshold set by the prior odds instead of by a budget.',
              latex:
                'p \\, f(\\mathbf{x}\\mid\\mathcal{H}_1) \\;\\underset{\\hat{\\mathcal{H}}_0}{\\overset{\\hat{\\mathcal{H}}_1}{\\gtrless}}\\; (1-p)\\, f(\\mathbf{x}\\mid\\mathcal{H}_0)',
            },
            {
              title: 'Solve for the threshold on y',
              body: 'Taking logs and isolating $y$ (remembering the flip) puts the threshold at the midpoint of the two means, shifted by a prior-odds term scaled by $\\sigma^2/d$.',
              latex:
                '\\gamma_y^{MAP} = \\frac{\\sigma^2}{d}\\ln\\frac{p}{1-p} + \\frac{N(m_1 + m_0)}{2}',
              note: 'With $p = 0.1$ the log is negative: a rare disease pushes the threshold down, which demands stronger evidence before calling anemia.',
            },
          ],
          answer: {
            sentence:
              'Midpoint plus a prior-odds correction: the D5 thumb on the scale, computed.',
            latex:
              '\\gamma_y^{MAP} = \\tfrac{\\sigma^2}{d}\\ln\\tfrac{p}{1-p} + \\tfrac{N(m_1+m_0)}{2}',
          },
        },
        {
          label: 'g',
          prompt:
            'The figure in the statement shows the ROC curve of the test variable $y$ for one particular choice of the parameters $m_0$, $m_1$, $\\sigma^2$ and $N$. Say, with reasons, which of the three points (+, o, △) corresponds to the NP detector of parts (b) to (e) and which to the MAP detector of part (f).',
          uses: [1],
          after: ['d', 'f'],
          steps: [
            {
              title: 'Use what each criterion pins down',
              body: 'The NP point is the one that sits at exactly $P_{FA} = \\alpha = 0.05$, because that is what its threshold was built to do: the △. The MAP point must at least lie on the ROC curve, since it uses the same statistic with a different threshold: the +. The o lies off the curve, so no threshold on $y$ can ever produce it.',
            },
          ],
          answer: {
            sentence:
              'NP is the point at the budgeted $P_{FA}$. MAP is elsewhere on the same curve. A point off the curve cannot be reached: the ROC is the whole menu, as D2 shows.',
            latex: '\\text{NP: } \\triangle, \\qquad \\text{MAP: } +',
          },
        },
        {
          label: 'h',
          prompt:
            'In view of the figure, reason whether $\\gamma_y^{NP} > \\gamma_y^{MAP}$, $\\gamma_y^{NP} < \\gamma_y^{MAP}$ or $\\gamma_y^{NP} = \\gamma_y^{MAP}$.',
          uses: [1],
          after: ['b', 'g'],
          steps: [
            {
              title:
                'Note which way both probabilities move with the threshold',
              body: 'The decision region for $\\mathcal{H}_1$ is $y < \\gamma_y$, so raising the threshold enlarges it: both $P_D$ and $P_{FA}$ increase with $\\gamma_y$. The figure shows the NP point above and to the right of the MAP point ($P_D^{NP} > P_D^{MAP}$, $P_{FA}^{NP} > P_{FA}^{MAP}$), so its threshold is the larger one.',
              latex: '\\gamma_y^{NP} > \\gamma_y^{MAP}',
            },
          ],
          answer: {
            sentence:
              'The prior of a rare disease made MAP the stricter detector: a lower threshold and fewer positive calls, true and false.',
            latex: '\\gamma_y^{NP} > \\gamma_y^{MAP}',
          },
        },
      ],
    },
    {
      id: 'wp-codewords',
      source: 'Midterm, Oct 30 2025, Ex. 1 (60 %)',
      title: 'Codewords in colored noise',
      why: 'One problem that runs the whole topic in order: Neyman–Pearson (D1 and D2), the whitening metric $\\mathbf{C}^{-1}$ (D3), and then the eigen-design move from the terrain of Topic 1. The last two parts are where the exam separates students.',
      statement: [
        {
          kind: 'text',
          content:
            'A PhD student is designing an alphabet of codewords $\\mathbf{c}_i \\in \\mathbb{R}^N$ to transmit messages over a noisy medium, and wants the codewords maximally separated so detection stays robust. The noise is a zero-mean colored Gaussian vector $\\mathbf{w} \\sim N(\\mathbf{0}, \\mathbf{C})$. Under each hypothesis the observed vector is',
        },
        {
          kind: 'math',
          content:
            '\\mathcal{H}_0: \\; \\mathbf{x} = \\mathbf{c}_0 + \\mathbf{w}, \\qquad \\mathcal{H}_1: \\; \\mathbf{x} = \\mathbf{c}_1 + \\mathbf{w}',
        },
        {
          kind: 'text',
          content:
            'To keep energies bounded, the difference between the codewords is forced to be unit norm: $\\mathbf{c}_1 = \\mathbf{c}_0 + \\mathbf{a}$ with $\\|\\mathbf{a}\\|^2 = 1$.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Apply Neyman–Pearson to obtain a test function $y = T(\\mathbf{x})$, as simplified as possible.',
          steps: [
            {
              title: 'Write both likelihoods',
              body: 'Same colored covariance $\\mathbf{C}$ under both hypotheses. Only the mean moves.',
              latex:
                'f(\\mathbf{x}\\mid\\mathcal{H}_i) = \\frac{1}{\\sqrt{(2\\pi)^N \\det \\mathbf{C}}} \\exp\\!\\left(-\\tfrac{1}{2}(\\mathbf{x}-\\mathbf{c}_i)^T \\mathbf{C}^{-1} (\\mathbf{x}-\\mathbf{c}_i)\\right)',
            },
            {
              title: 'Take the log-likelihood ratio and cancel',
              body: 'The quadratic term $\\mathbf{x}^T\\mathbf{C}^{-1}\\mathbf{x}$ is common to both hypotheses and cancels. What survives is linear in $\\mathbf{x}$, and everything constant gets swept into the threshold.',
              latex:
                '\\ln\\frac{f(\\mathbf{x}\\mid\\mathcal{H}_1)}{f(\\mathbf{x}\\mid\\mathcal{H}_0)} > \\ln\\gamma \\;\\Longrightarrow\\; \\mathbf{c}_1^T\\mathbf{C}^{-1}\\mathbf{x} - \\mathbf{c}_0^T\\mathbf{C}^{-1}\\mathbf{x} > \\ln\\gamma + \\tfrac{1}{2}\\mathbf{c}_1^T\\mathbf{C}^{-1}\\mathbf{c}_1 - \\tfrac{1}{2}\\mathbf{c}_0^T\\mathbf{C}^{-1}\\mathbf{c}_0',
            },
            {
              title: 'Name the test statistic',
              body: 'The data only enter through one scalar projection. $\\mathbf{C}^{-1}$ cannot be simplified away: the noise is colored, so the metric of the problem is not Euclidean.',
              latex:
                'y = T(\\mathbf{x}) = (\\mathbf{c}_1 - \\mathbf{c}_0)^T\\mathbf{C}^{-1}\\mathbf{x} = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{x} \\;\\gtrless\\; \\gamma_y',
            },
          ],
          answer: {
            sentence:
              'Project the data onto the codeword difference, but through the whitening metric. This is the D3 move: correlate against $\\mathbf{C}^{-1}\\mathbf{a}$, not $\\mathbf{a}$.',
            latex:
              'y = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{x} \\gtrless \\gamma_y',
          },
        },
        {
          label: 'b',
          prompt:
            'Show that the variance of $y$ is identical under both hypotheses and can be written in terms of the Mahalanobis distance between the codewords, $d_M^2 = (\\mathbf{c}_1-\\mathbf{c}_0)^T\\mathbf{C}^{-1}(\\mathbf{c}_1-\\mathbf{c}_0) = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a}$.',
          after: ['a'],
          steps: [
            {
              title: 'Split the statistic into signal plus noise',
              body: 'Under either hypothesis $y$ is a deterministic part plus the same projected noise, so the randomness, and with it the variance, does not depend on the hypothesis.',
              latex:
                'y\\mid\\mathcal{H}_i = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{c}_i + \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{w}, \\qquad i = 0, 1',
            },
            {
              title: 'Push the expectation through the projection',
              body: 'The middle $\\mathbf{C}^{-1}\\mathbf{C}\\mathbf{C}^{-1}$ collapses to $\\mathbf{C}^{-1}$: the whitening metric measures its own variance.',
              latex:
                '\\sigma_y^2 = E\\{(\\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{w})^2\\} = \\mathbf{a}^T\\mathbf{C}^{-1}E\\{\\mathbf{w}\\mathbf{w}^T\\}\\mathbf{C}^{-1}\\mathbf{a} = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a} = d_M^2',
            },
          ],
          answer: {
            sentence:
              'The test variance equals the squared Mahalanobis distance itself. One number, $d_M^2$, will control the whole ROC.',
            latex: '\\sigma_y^2 = d_M^2 \\;\\text{ under both hypotheses}',
          },
        },
        {
          label: 'c',
          prompt:
            'Find the density of the test variable under each hypothesis, $f_Y(y\\mid\\mathcal{H}_0)$ and $f_Y(y\\mid\\mathcal{H}_1)$.',
          after: ['a', 'b'],
          steps: [
            {
              title: 'A linear function of a Gaussian is Gaussian',
              body: 'Means come from part (b)’s deterministic term. The variance is $d_M^2$, also from part (b).',
              latex:
                'y\\mid\\mathcal{H}_0 \\sim N\\!\\left(\\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{c}_0,\\; d_M^2\\right), \\qquad y\\mid\\mathcal{H}_1 \\sim N\\!\\left(\\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{c}_1,\\; d_M^2\\right)',
              note: 'Two Gaussians of equal width whose centres are $\\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a} = d_M^2$ apart, exactly the picture of D1.',
            },
          ],
          answer: {
            sentence:
              'Two identical Gaussians separated by $d_M^2$: the problem has been reduced to the elementary mean-shift test.',
            latex:
              'y\\mid\\mathcal{H}_i \\sim N\\!\\left(\\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{c}_i,\\; d_M^2\\right), \\qquad i = 0, 1',
          },
        },
        {
          label: 'd',
          prompt:
            'Find the decision threshold $\\gamma_y$ such that the false-alarm probability satisfies $P_{FA} \\leq \\alpha$.',
          after: ['c'],
          steps: [
            {
              title: 'Spend the false-alarm budget exactly',
              body: 'False alarm is the $\\mathcal{H}_0$ tail above the threshold. Standardize and invert the $Q$ function.',
              latex:
                'P_{FA} = Q\\!\\left(\\frac{\\gamma_y - \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{c}_0}{\\sigma_y}\\right) = \\alpha \\;\\Longrightarrow\\; \\gamma_y = \\sigma_y\\,Q^{-1}(\\alpha) + \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{c}_0',
            },
          ],
          answer: {
            sentence:
              'The threshold sits $Q^{-1}(\\alpha)$ standard deviations above the $\\mathcal{H}_0$ centre: the budget move of D2, unchanged.',
            latex:
              '\\gamma_y = \\sigma_y Q^{-1}(\\alpha) + \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{c}_0',
          },
        },
        {
          label: 'e',
          prompt:
            'Find the detection probability $P_D$ and express it only in terms of $\\alpha$ and $d_M^2$.',
          after: ['c', 'd'],
          steps: [
            {
              title: 'Same threshold, other Gaussian',
              body: 'The $\\mathcal{H}_1$ center is $d_M^2$ further along, and $\\sigma_y = d_M$, so the standardized shift is exactly $d_M$.',
              latex:
                'P_D = Q\\!\\left(\\frac{\\gamma_y - \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{c}_1}{\\sigma_y}\\right) = Q\\!\\left(Q^{-1}(\\alpha) - \\frac{d_M^2}{d_M}\\right) = Q\\!\\left(Q^{-1}(\\alpha) - d_M\\right)',
            },
          ],
          answer: {
            sentence:
              'The entire receiver quality collapses into one scalar: the ROC is $Q(Q^{-1}(\\alpha) - d_M)$, so more Mahalanobis distance is strictly better.',
            latex: 'P_D = Q\\!\\left(Q^{-1}(\\alpha) - d_M\\right)',
          },
        },
        {
          label: 'f',
          prompt:
            'With unknown priors $\\Pr\\{\\mathcal{H}_1\\} = p$, $\\Pr\\{\\mathcal{H}_0\\} = 1-p$, find the error probability $P_e$ in terms of $p$, $\\alpha$ and $d_M^2$, and reason how $d_M$ affects it.',
          after: ['e'],
          steps: [
            {
              title: 'Weigh both ways of being wrong',
              body: 'Error happens as a false alarm under $\\mathcal{H}_0$ or a miss under $\\mathcal{H}_1$. Use $1 - Q(u) = Q(-u)$ to fold the miss term.',
              latex:
                'P_e = (1-p)\\,\\alpha + p\\,(1 - P_D) = (1-p)\\,\\alpha + p\\,Q\\!\\left(d_M - Q^{-1}(\\alpha)\\right)',
            },
            {
              title: 'Push the distance knob',
              body: 'For fixed $\\alpha$, growing $d_M$ increases the argument of the $Q$ in the miss term, so that $Q(\\cdot)$ strictly decreases, and $P_e$ with it. Separation in the Mahalanobis metric is the only thing the error probability sees.',
            },
          ],
          answer: {
            sentence:
              'More Mahalanobis distance means fewer errors, whatever the prior mix.',
            latex:
              'P_e = (1-p)\\,\\alpha + p\\,Q\\!\\left(d_M - Q^{-1}(\\alpha)\\right)',
          },
        },
        {
          label: 'g',
          prompt:
            'Design the vector $\\mathbf{a}$ to maximize $d_M^2$ subject to $\\|\\mathbf{a}\\|^2 = 1$: set up and solve the Lagrangian.',
          after: ['b'],
          steps: [
            {
              title: 'Write the constrained cost',
              body: 'Maximize the quadratic form on the unit sphere. This is the walk of P3 along the circle $\\|\\mathbf{a}\\| = 1$, on the terrain of $\\mathbf{C}^{-1}$.',
              latex:
                'L(\\mathbf{a}, \\mu) = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a} - \\mu\\,(\\mathbf{a}^T\\mathbf{a} - 1)',
            },
            {
              title: 'Differentiate and recognize an eigenproblem',
              body: 'Setting the gradient to zero says the optimal $\\mathbf{a}$ is an eigenvector of $\\mathbf{C}^{-1}$ with eigenvalue $\\mu$. The printed solution calls this multiplier $\\gamma$, the same letter as the threshold.',
              latex:
                '\\frac{\\partial L}{\\partial \\mathbf{a}} = 2\\mathbf{C}^{-1}\\mathbf{a} - 2\\mu\\mathbf{a} = \\mathbf{0} \\;\\Longrightarrow\\; \\mathbf{C}^{-1}\\mathbf{a}_{op} = \\mu\\,\\mathbf{a}_{op}',
            },
            {
              title: 'Pick which eigenvector by evaluating the cost',
              body: 'At any candidate the achieved distance is the eigenvalue itself, so take the largest one.',
              latex:
                'd_M^2 = \\mathbf{a}_{op}^T\\mathbf{C}^{-1}\\mathbf{a}_{op} = \\mu\\,\\|\\mathbf{a}_{op}\\|^2 = \\mu \\;\\Longrightarrow\\; \\mu = \\lambda_{\\max}(\\mathbf{C}^{-1}),\\quad \\mathbf{a}_{op} = \\mathbf{u}_{\\max}(\\mathbf{C}^{-1})',
            },
          ],
          answer: {
            sentence:
              'The best codeword difference is the principal eigenvector of $\\mathbf{C}^{-1}$, and the best achievable distance is its largest eigenvalue.',
            latex:
              '\\mathbf{a}_{op} = \\mathbf{u}_{\\max}(\\mathbf{C}^{-1}), \\qquad d_M^2 = \\lambda_{\\max}(\\mathbf{C}^{-1})',
          },
        },
        {
          label: 'h',
          prompt:
            'Relate $\\mathbf{a}_{op}$ and the maximal $d_M^2$ to the eigenvectors and eigenvalues of the covariance matrix $\\mathbf{C}$, and comment.',
          after: ['g'],
          steps: [
            {
              title: 'Invert the eigendecomposition',
              body: '$\\mathbf{C}$ and $\\mathbf{C}^{-1}$ share eigenvectors while eigenvalues invert, so “largest of the inverse” is “smallest of the original”.',
              latex:
                '\\mathbf{C} = \\mathbf{U}\\boldsymbol{\\Lambda}\\mathbf{U}^H \\;\\Rightarrow\\; \\mathbf{C}^{-1} = \\mathbf{U}\\boldsymbol{\\Lambda}^{-1}\\mathbf{U}^H \\;\\Rightarrow\\; \\mathbf{a}_{op} = \\mathbf{u}_{\\min}(\\mathbf{C}), \\quad d_M^2 = \\frac{1}{\\lambda_{\\min}(\\mathbf{C})}',
            },
            {
              title: 'Say it in one sentence',
              body: 'Separate the codewords along the direction where the noise is quietest. The detector $y = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{x}$ then lets through only the component of the noise vector with the least power, in the basis formed by the eigenvectors of $\\mathbf{C}$.',
            },
          ],
          answer: {
            sentence:
              'Point the codeword difference down the quietest eigen-direction of the noise. The payoff is one over the smallest noise eigenvalue.',
            latex:
              '\\mathbf{a}_{op} = \\mathbf{u}_{\\min}(\\mathbf{C}), \\qquad d_M^2 = \\tfrac{1}{\\lambda_{\\min}(\\mathbf{C})}',
          },
        },
      ],
    },
    {
      id: 'wp-covert',
      source: 'Final, June 19 2026, Ex. 3 (33.3 %)',
      title: 'Covert communications: hiding under the noise floor',
      why: 'The energy detector of D4 taken seriously: an unknown signal, chi-squared tails, then a shortcut through the central limit theorem. It ends on the square-root law, which lets a transmission stay invisible to a warden and still be read by the receiver it was meant for.',
      statement: [
        {
          kind: 'text',
          content:
            'In covert communications the goal is to send information from a transmitter to a receiver without a third party detecting that any transmission is happening. The classic example is two inmates of a prison who want to talk without the warden finding out. We study the detector of the warden. Under $\\mathcal{H}_0$ there is no transmission and the warden only hears real white Gaussian noise of mean 0 and variance $\\sigma_w^2$. Under $\\mathcal{H}_1$ the transmission takes place and the warden also hears the transmitted signal $s(n)$, which is unknown to him and is modeled as a real white Gaussian signal of mean 0 and power $P$. The transmission lasts $N$ samples, $n = 0, \\dots, N-1$. The observations of the warden are',
        },
        {
          kind: 'math',
          content:
            '\\mathcal{H}_0: \\; x(n) = w(n), \\qquad \\mathcal{H}_1: \\; x(n) = s(n) + w(n), \\qquad n = 0, \\dots, N-1',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'We say the transmission is undetectable if the observations have the same statistics under $\\mathcal{H}_1$ and under $\\mathcal{H}_0$, so that the detector cannot tell which of the two happened. In which of these situations is the transmission undetectable: $P_D > P_{FA}$, $P_D = P_{FA}$ or $P_D < P_{FA}$? Reason the answer.',
          steps: [
            {
              title: 'Push identical statistics through the test',
              body: 'If $f(\\mathbf{x}\\mid\\mathcal{H}_0) = f(\\mathbf{x}\\mid\\mathcal{H}_1)$, then any statistic $y = T(\\mathbf{x})$ also has identical distributions under both hypotheses, so $\\Pr(y > \\gamma)$ is the same number under each.',
              latex:
                'P_{FA} = \\Pr(y > \\gamma \\mid \\mathcal{H}_0) = \\Pr(y > \\gamma \\mid \\mathcal{H}_1) = P_D',
            },
            {
              title: 'Rule out the third case',
              body: '$P_D < P_{FA}$ never makes sense: flipping every decision of such a detector yields a better one with $P_D > P_{FA}$. The diagonal $P_D = P_{FA}$ of the ROC is the floor.',
            },
          ],
          answer: {
            sentence:
              'Undetectable means living on the diagonal of the ROC, $P_D = P_{FA}$. The warden can do no better than flip a coin with the same bias.',
            latex: 'P_D = P_{FA}',
          },
        },
        {
          label: 'b',
          prompt:
            'Define the vector model for the $N$ samples and find the likelihoods $f(\\mathbf{x}\\mid\\mathcal{H}_0)$ and $f(\\mathbf{x}\\mid\\mathcal{H}_1)$.',
          steps: [
            {
              title: 'Notice the signal is invisible in the mean',
              body: 'To the warden, $s(n)$ is just more zero-mean white Gaussian: the hypotheses differ only in variance, not in mean. That single observation determines the whole problem.',
              latex:
                '\\mathcal{H}_0: \\; \\mathbf{x} \\sim N(\\mathbf{0}, \\sigma_w^2\\mathbf{I}), \\qquad \\mathcal{H}_1: \\; \\mathbf{x} \\sim N(\\mathbf{0}, (P + \\sigma_w^2)\\,\\mathbf{I})',
            },
            {
              title: 'Write both densities',
              body: 'White covariance makes both densities functions of $\\mathbf{x}^T\\mathbf{x}$ alone.',
              latex:
                'f(\\mathbf{x}\\mid\\mathcal{H}_0) = \\frac{\\exp\\left(-\\mathbf{x}^T\\mathbf{x} / 2\\sigma_w^2\\right)}{(2\\pi\\sigma_w^2)^{N/2}}, \\qquad f(\\mathbf{x}\\mid\\mathcal{H}_1) = \\frac{\\exp\\left(-\\mathbf{x}^T\\mathbf{x} / 2(\\sigma_w^2{+}P)\\right)}{(2\\pi(\\sigma_w^2{+}P))^{N/2}}',
            },
          ],
          answer: {
            sentence:
              'Two zero-mean Gaussians that differ only in scale. All the evidence about the transmission lives in the size of the observations.',
            latex:
              '\\mathcal{H}_0: \\; \\mathbf{x} \\sim N(\\mathbf{0}, \\sigma_w^2\\mathbf{I}), \\qquad \\mathcal{H}_1: \\; \\mathbf{x} \\sim N(\\mathbf{0}, (P + \\sigma_w^2)\\,\\mathbf{I})',
          },
        },
        {
          label: 'c',
          prompt:
            'Find the test function $y = T(\\mathbf{x})$ of the Neyman–Pearson detector and interpret the expression obtained. Note: do not normalize the test function by $N$.',
          after: ['b'],
          steps: [
            {
              title: 'Take the log-ratio. Only the energy survives',
              body: 'The likelihood ratio depends on the data through $\\mathbf{x}^T\\mathbf{x}$ with a positive coefficient (since $\\sigma_w^2 + P > \\sigma_w^2$), so the monotone simplification leaves the energy alone.',
              latex:
                '\\left(\\frac{1}{2\\sigma_w^2} - \\frac{1}{2(\\sigma_w^2 + P)}\\right)\\mathbf{x}^T\\mathbf{x} \\gtrless \\gamma_1 \\;\\Longrightarrow\\; y = T(\\mathbf{x}) = \\mathbf{x}^T\\mathbf{x} \\gtrless \\gamma_y',
              note: 'Normalized by $N$ it would read as an estimate of the power of the observations: the detector is a power meter.',
            },
          ],
          answer: {
            sentence:
              'The optimal warden measures total energy: with no known waveform to correlate against, variance is the only tell.',
            latex: 'y = \\mathbf{x}^T\\mathbf{x} \\gtrless \\gamma_y',
          },
        },
        {
          label: 'd',
          prompt:
            'Obtain $P_D$ as a function of $P_{FA}$, $N$, the $SNR = P/\\sigma_w^2$ and the function $Q_{\\chi^2_{N,1}}$. How would you choose the SNR to keep the transmission undetectable?',
          after: ['c'],
          steps: [
            {
              title: 'Recognize the chi-squared statistic',
              body: 'A sum of $N$ squared i.i.d. Gaussians is chi-squared with $N$ degrees of freedom, scaled by the per-sample variance.',
              latex:
                'y\\mid\\mathcal{H}_0 \\sim \\chi^2_{N,\\,\\sigma_w^2}, \\qquad y\\mid\\mathcal{H}_1 \\sim \\chi^2_{N,\\,\\sigma_w^2 + P}',
            },
            {
              title: 'Normalize each tail to unit variance',
              body: 'Divide the statistic by the per-sample variance of the hypothesis at hand, so both tails use the same normalized function $Q_{\\chi^2_{N,1}}$. Solve the false-alarm equation for the threshold.',
              latex:
                'P_{FA} = Q_{\\chi^2_{N,1}}\\!\\left(\\frac{\\gamma_y}{\\sigma_w^2}\\right) \\Rightarrow \\gamma_y = \\sigma_w^2\\,Q^{-1}_{\\chi^2_{N,1}}(P_{FA}), \\qquad P_D = Q_{\\chi^2_{N,1}}\\!\\left(\\frac{\\gamma_y}{\\sigma_w^2 + P}\\right)',
            },
            {
              title: 'Read the ROC and its hiding condition',
              body: 'The variance ratio compresses the threshold. As $SNR \\to 0$ the compression disappears and $P_D \\to P_{FA}$. Exactly $SNR = 0$ means not transmitting at all, so the prisoners can only approach invisibility.',
              latex:
                'P_D = Q_{\\chi^2_{N,1}}\\!\\left(\\frac{1}{1 + SNR}\\,Q^{-1}_{\\chi^2_{N,1}}(P_{FA})\\right) \\xrightarrow{\\;SNR \\to 0\\;} P_{FA}',
            },
          ],
          answer: {
            sentence:
              'The ROC depends on the transmission only through $1/(1+SNR)$: drive the SNR toward zero and the warden slides down to the diagonal.',
            latex:
              'P_D = Q_{\\chi^2_{N,1}}\\!\\left(\\tfrac{1}{1 + SNR}\\,Q^{-1}_{\\chi^2_{N,1}}(P_{FA})\\right)',
          },
        },
        {
          label: 'e',
          prompt:
            '(Optional) Find the mean and variance of the test statistic under each hypothesis. Use that $v \\sim N(0, \\sigma_v^2)$ implies $E\\{v^4\\} = 3\\sigma_v^4$.',
          after: ['c'],
          steps: [
            {
              title: 'Work per sample, then scale by N',
              body: 'For one squared Gaussian the mean is the variance, and by the fourth-moment rule its variance is twice the square of that. Independent samples then add.',
              latex:
                '\\operatorname{Var}\\{x^2(n)\\} = E\\{x^4(n)\\} - E^2\\{x^2(n)\\} = 3\\sigma^4 - \\sigma^4 = 2\\sigma^4',
            },
            {
              title: 'Assemble both hypotheses',
              body: 'Substitute $\\sigma^2 = \\sigma_w^2$ under $\\mathcal{H}_0$ and $\\sigma^2 = \\sigma_w^2 + P$ under $\\mathcal{H}_1$.',
              latex:
                '\\begin{aligned} y\\mid\\mathcal{H}_0&: \\; E = N\\sigma_w^2, \\; \\operatorname{Var} = 2N\\sigma_w^4 \\\\[2pt] y\\mid\\mathcal{H}_1&: \\; E = N(\\sigma_w^2{+}P), \\; \\operatorname{Var} = 2N(\\sigma_w^2{+}P)^2 \\end{aligned}',
              note: 'These are the parameters of the Gaussian approximation that the statement hands you for the next part. Now you know where they come from.',
            },
          ],
          answer: {
            sentence:
              'The mean grows like $N$ and the standard deviation like $\\sqrt{N}$. That mismatch in growth rates is what the whole question of covertness turns on.',
            latex:
              'y\\mid\\mathcal{H}_0: \\; E = N\\sigma_w^2, \\; \\operatorname{Var} = 2N\\sigma_w^4, \\qquad y\\mid\\mathcal{H}_1: \\; E = N(\\sigma_w^2{+}P), \\; \\operatorname{Var} = 2N(\\sigma_w^2{+}P)^2',
          },
        },
        {
          label: 'f',
          prompt:
            'Whatever the result of part (e), take from now on that the test function is approximately Gaussian with the parameters below. Use this Gaussian approximation to obtain an alternative expression of $P_D$ as a function of $P_{FA}$. Simplify the final expression considering that $\\sigma_w^2 \\gg P$ and therefore $\\sigma_w^2 + P \\approx \\sigma_w^2$.',
          promptMath:
            '\\mathcal{H}_0: \\; y \\sim N\\!\\left(N\\sigma_w^2,\\; 2N\\sigma_w^4\\right), \\qquad \\mathcal{H}_1: \\; y \\sim N\\!\\left(N(\\sigma_w^2 + P),\\; 2N(\\sigma_w^2 + P)^2\\right)',
          after: ['c'],
          steps: [
            {
              title: 'Solve the false-alarm equation for the threshold',
              body: 'Standard Gaussian tails now, instead of chi-squared ones.',
              latex:
                'P_{FA} = Q\\!\\left(\\frac{\\gamma_y - N\\sigma_w^2}{\\sqrt{2N\\sigma_w^4}}\\right) \\;\\Longrightarrow\\; \\gamma_y = \\sqrt{2N\\sigma_w^4}\\,Q^{-1}(P_{FA}) + N\\sigma_w^2',
            },
            {
              title: 'Standardize under H₁ and simplify',
              body: 'With $\\sigma_w^2 \\gg P$ (the SNR must be low to stay hidden anyway), replace $\\sigma_w^2 + P \\approx \\sigma_w^2$, except where $P/\\sigma_w^2$ is multiplied by $N$, because $N$ can grow without bound.',
              latex:
                'P_D = Q\\!\\left(\\frac{\\sigma_w^2}{\\sigma_w^2 + P}\\,Q^{-1}(P_{FA}) - \\sqrt{\\frac{N}{2}}\\,\\frac{P}{\\sigma_w^2 + P}\\right) \\approx Q\\!\\left(Q^{-1}(P_{FA}) - \\sqrt{\\tfrac{N}{2}}\\,SNR\\right)',
            },
          ],
          answer: {
            sentence:
              'Detectability rides on the single product $\\sqrt{N/2} \\cdot SNR$: doubling the observation window buys the warden as much as raising the SNR by $\\sqrt{2}$.',
            latex:
              'P_D \\approx Q\\!\\left(Q^{-1}(P_{FA}) - \\sqrt{\\tfrac{N}{2}}\\,SNR\\right)',
          },
        },
        {
          label: 'g',
          prompt:
            'It can be shown that for the receiver of the information (the prisoner), who knows the transmitted signal, the trade-off is $P_D = Q(Q^{-1}(P_{FA}) - \\sqrt{N P / \\sigma_w^2})$. Take $\\sigma_w^2$ fixed and choose the power as a function of the length of the transmission, $P = \\text{constant}/N^{2/3}$, so that the transmitted power falls as the transmission grows longer. Compare the detection probability of the prisoner with that of the warden as $N \\to \\infty$.',
          after: ['f'],
          steps: [
            {
              title: 'Scale the deflection of the warden',
              body: 'The argument of the warden shrinks: his detection probability tends to his false-alarm rate, and in the limit the transmission is invisible to him.',
              latex:
                '\\sqrt{\\tfrac{N}{2}}\\,\\frac{P}{\\sigma_w^2} \\propto \\sqrt{N} \\cdot N^{-2/3} = N^{-1/6} \\to 0 \\;\\Longrightarrow\\; P_D^{\\text{warden}} \\to P_{FA}',
            },
            {
              title: 'Scale the deflection of the prisoner',
              body: 'Knowing the waveform earns a $\\sqrt{NP}$ law instead of $\\sqrt{N}\\,P$: the exponent flips sign and the same power schedule now diverges.',
              latex:
                '\\sqrt{\\frac{N P}{\\sigma_w^2}} \\propto \\sqrt{N \\cdot N^{-2/3}} = N^{1/6} \\to \\infty \\;\\Longrightarrow\\; P_D^{\\text{prisoner}} \\to Q(-\\infty) = 1',
            },
          ],
          answer: {
            sentence:
              'With the power decaying like $N^{-2/3}$, a long enough transmission is at once invisible to the warden and received with certainty by the prisoner. Knowing the waveform is worth a full square root of $N$.',
            latex:
              'P_D^{\\text{warden}} \\to P_{FA}, \\qquad P_D^{\\text{prisoner}} \\to 1',
          },
        },
      ],
    },
    {
      id: 'wp-pilot-detect',
      source: 'Final, January 7 2026, Ex. 2, parts a–c (of a–k)',
      title: 'Pilot tone on a power line: the matched filter',
      why: 'The known-signal counterpart to the covert-comms problem: when you know the waveform you correlate against it instead of measuring energy, and the deflection grows like $\\sqrt{2N\\,SNR}$. Complex data, so this is also where the $\\mathcal{CN}$ bookkeeping gets rehearsed.',
      statement: [
        {
          kind: 'text',
          content:
            'High-voltage power lines (50/60 Hz) are often monitored with pilot tones (kHz) of very low power. The goal is a system that identifies damage to the conductor through the absence of the pilot tone at the receiving end. A previous filtering stage has removed the high-voltage power component, so the input of the system is',
        },
        {
          kind: 'math',
          content:
            '\\mathcal{H}_0: \\; x(n) = w(n), \\qquad \\mathcal{H}_1: \\; x(n) = A_0\\,e^{j2\\pi f_0 n} + w(n)',
        },
        {
          kind: 'text',
          content:
            'where $f_0$ is the frequency of the pilot tone and $A_0$ its complex amplitude, both known, and $w(n)$ is the residual wideband thermal noise, modeled as a complex white Gaussian process of zero mean and variance $\\sigma^2$. The monitoring system raises an alarm when the pilot tone is not detected in an observation window of $N$ samples of $x(n)$, defined in the vector $\\mathbf{x}(n) = [x(n), x(n+1), \\dots, x(n+N-1)]^T$:',
        },
        {
          kind: 'math',
          content:
            '\\mathcal{H}_0: \\; \\mathbf{x}(n) = \\mathbf{w}(n), \\qquad \\mathcal{H}_1: \\; \\mathbf{x}(n) = A(n)\\,\\mathbf{s} + \\mathbf{w}(n)',
        },
      ],
      related: {
        text: 'This exam continues on the Wiener page: the predictor that boosts this detector',
        href: '/wiener#wp-pilot-predictor',
      },
      parts: [
        {
          label: 'a',
          prompt:
            'Define $A(n)$ and $\\mathbf{s}$, and find the likelihoods $f(\\mathbf{x}(n)\\mid\\mathcal{H}_0)$ and $f(\\mathbf{x}(n)\\mid\\mathcal{H}_1)$.',
          steps: [
            {
              title: 'Factor the tone into an amplitude and a steering vector',
              body: 'The complex exponential across the window is a fixed direction in complex $N$-space. The time index only rotates the scalar in front.',
              latex:
                'A(n) = A_0\\,e^{j2\\pi f_0 n}, \\qquad \\mathbf{s} = [1, \\; e^{j2\\pi f_0}, \\; \\dots, \\; e^{j2\\pi f_0 (N-1)}]^T',
            },
            {
              title: 'Write the complex Gaussian densities',
              body: 'Circular complex Gaussian noise: no factor $1/2$ in the exponent and $(\\pi\\sigma^2)^N$ in the normalization.',
              latex:
                'f(\\mathbf{x}\\mid\\mathcal{H}_0) = \\frac{e^{-\\|\\mathbf{x}\\|^2/\\sigma^2}}{(\\pi\\sigma^2)^N}, \\qquad f(\\mathbf{x}\\mid\\mathcal{H}_1) = \\frac{e^{-\\|\\mathbf{x} - A(n)\\mathbf{s}\\|^2/\\sigma^2}}{(\\pi\\sigma^2)^N}',
            },
          ],
          answer: {
            sentence:
              'A known complex signal in white complex noise: the cleanest possible mean-shift problem, written in complex space.',
            latex:
              'A(n) = A_0\\,e^{j2\\pi f_0 n}, \\qquad \\mathbf{s} = [1, \\; e^{j2\\pi f_0}, \\; \\dots, \\; e^{j2\\pi f_0 (N-1)}]^T',
          },
        },
        {
          label: 'b',
          prompt:
            'Find the Neyman–Pearson test function $y = T(\\mathbf{x}(n))$.',
          after: ['a'],
          steps: [
            {
              title: 'Expand the log-ratio and keep the cross term',
              body: 'The $\\|\\mathbf{x}\\|^2$ terms cancel. The real part of the inner product with the known signal survives, and the signal-energy term joins the threshold.',
              latex:
                '\\ln\\frac{f(\\mathbf{x}\\mid\\mathcal{H}_1)}{f(\\mathbf{x}\\mid\\mathcal{H}_0)} = \\frac{2\\operatorname{Re}\\!\\left[A(n)^*\\,\\mathbf{s}^H\\mathbf{x}(n)\\right] - |A_0|^2 N}{\\sigma^2} \\gtrless \\ln\\gamma',
            },
            {
              title: 'Normalize into the printed form',
              body: 'Divide by $2N/\\sigma^2$ and absorb every constant into the threshold: what remains is a correlator against the known tone.',
              latex:
                'y = \\frac{1}{N}\\operatorname{Re}\\!\\left[A(n)^*\\,\\mathbf{s}^H\\mathbf{x}(n)\\right] \\;\\gtrless\\; \\frac{\\sigma^2}{2N}\\ln\\gamma + \\frac{|A_0|^2}{2}',
            },
          ],
          answer: {
            sentence:
              'Correlate the window against a local replica of the tone and take the real part. This is the matched filter, the D3 move for a known signal.',
            latex:
              'y = \\tfrac{1}{N}\\operatorname{Re}[A(n)^*\\mathbf{s}^H\\mathbf{x}(n)]',
          },
        },
        {
          label: 'c',
          prompt:
            'Obtain $P_D$ as a function of $P_{FA}$, $N$ and $SNR = |A_0|^2/\\sigma^2$.',
          after: ['b'],
          steps: [
            {
              title: 'Characterize the statistic under each hypothesis',
              body: 'The statistic is real and Gaussian. Under $\\mathcal{H}_1$ its mean is the tone power $|A_0|^2$, since $\\mathbf{s}^H\\mathbf{s} = N$. Taking the real part halves the complex variance.',
              latex:
                'y\\mid\\mathcal{H}_0 \\sim N\\!\\left(0, \\tfrac{|A_0|^2\\sigma^2}{2N}\\right), \\qquad y\\mid\\mathcal{H}_1 \\sim N\\!\\left(|A_0|^2, \\tfrac{|A_0|^2\\sigma^2}{2N}\\right)',
            },
            {
              title: 'Spend the budget, then standardize under H₁',
              body: 'Solve the false-alarm equation for the threshold and shift by the $\\mathcal{H}_1$ mean. The deflection is the mean over the standard deviation.',
              latex:
                'P_D = Q\\!\\left(Q^{-1}(P_{FA}) - \\frac{|A_0|^2}{\\sqrt{|A_0|^2\\sigma^2/2N}}\\right) = Q\\!\\left(Q^{-1}(P_{FA}) - \\sqrt{2N \\cdot SNR}\\right)',
            },
          ],
          answer: {
            sentence:
              'A known waveform buys a deflection of $\\sqrt{2N\\,SNR}$. Compare the warden of the covert-communications problem, stuck at $\\sqrt{N/2}\\,SNR$: knowing what you listen for turns the SNR from a factor into a square root.',
            latex: 'P_D = Q\\!\\left(Q^{-1}(P_{FA}) - \\sqrt{2N\\,SNR}\\right)',
          },
        },
      ],
    },
    {
      id: 'wp-repeated-bit',
      source: 'Final, June 2025, Ex. 1',
      title: 'A repeated bit on an unreliable disk',
      why: 'The only problem in the bank with discrete data, and the point is that nothing changes: likelihoods, log-ratio and MAP threshold, all the machinery of D5, run on Bernoulli products exactly as they did on Gaussians. The optimal detector turns out to be something you already believed in, the majority vote.',
      statement: [
        {
          kind: 'text',
          content:
            'An old, unreliable hard disk flips each stored bit independently with probability $\\varepsilon < 0.5$: $\\Pr(y_i \\neq x_i) = \\varepsilon$. To protect one information bit $b$, it is written $N$ times: all zeros for $b = 0$, all ones for $b = 1$. From the read vector $\\mathbf{y} = [y_1, \\dots, y_N]^T$ the detector must decide',
        },
        {
          kind: 'math',
          content:
            '\\mathcal{H}_0: \\; \\mathbf{x} = [0, \\dots, 0]^T \\qquad\\quad \\mathcal{H}_1: \\; \\mathbf{x} = [1, \\dots, 1]^T',
        },
        {
          kind: 'text',
          content:
            'minimizing the probability of error, with priors $\\Pr(b{=}1) = \\alpha$, $\\Pr(b{=}0) = 1 - \\alpha$.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Find the statistics of the $N$ observations under each stored bit, $\\Pr(\\mathbf{y}\\mid\\mathcal{H}_0)$ and $\\Pr(\\mathbf{y}\\mid\\mathcal{H}_1)$.',
          steps: [
            {
              title: 'Multiply independent Bernoulli factors',
              body: 'Under $\\mathcal{H}_0$ every read one is an error (probability $\\varepsilon$) and every zero is correct. Under $\\mathcal{H}_1$ the roles swap. The whole vector matters only through the count of ones, $\\mathbf{1}^T\\mathbf{y}$.',
              latex:
                '\\Pr(\\mathbf{y}\\mid\\mathcal{H}_0) = \\varepsilon^{\\mathbf{1}^T\\mathbf{y}}\\,(1-\\varepsilon)^{N - \\mathbf{1}^T\\mathbf{y}}, \\qquad \\Pr(\\mathbf{y}\\mid\\mathcal{H}_1) = (1-\\varepsilon)^{\\mathbf{1}^T\\mathbf{y}}\\,\\varepsilon^{N - \\mathbf{1}^T\\mathbf{y}}',
            },
          ],
          answer: {
            sentence:
              'Bernoulli products in which the count of ones already announces itself as the sufficient statistic.',
            latex:
              '\\Pr(\\mathbf{y}\\mid\\mathcal{H}_0) = \\varepsilon^{\\mathbf{1}^T\\mathbf{y}}\\,(1-\\varepsilon)^{N - \\mathbf{1}^T\\mathbf{y}}, \\qquad \\Pr(\\mathbf{y}\\mid\\mathcal{H}_1) = (1-\\varepsilon)^{\\mathbf{1}^T\\mathbf{y}}\\,\\varepsilon^{N - \\mathbf{1}^T\\mathbf{y}}',
          },
        },
        {
          label: 'b',
          prompt:
            'Find the log-likelihood ratio and express it in terms of $\\log\\frac{1-\\varepsilon}{\\varepsilon} > 0$, $N$ and the observations $y_i$.',
          after: ['a'],
          steps: [
            {
              title: 'Take logs and collect the count',
              body: 'Each read one contributes $+\\log\\frac{1-\\varepsilon}{\\varepsilon}$ of evidence for $\\mathcal{H}_1$ and each zero the same amount against it. Evidence arrives in identical coins.',
              latex:
                '\\log\\frac{\\Pr(\\mathbf{y}\\mid\\mathcal{H}_1)}{\\Pr(\\mathbf{y}\\mid\\mathcal{H}_0)} = \\left(2\\,\\mathbf{1}^T\\mathbf{y} - N\\right)\\log\\frac{1-\\varepsilon}{\\varepsilon}',
              note: 'Because $\\varepsilon < 0.5$ the value of a coin, $\\log\\frac{1-\\varepsilon}{\\varepsilon}$, is positive. A very noisy disk ($\\varepsilon \\to 0.5$) mints nearly worthless coins.',
            },
          ],
          answer: {
            sentence:
              'The log-ratio is linear in the count of ones: reading the disk is counting evidence coins.',
            latex:
              '\\log L(\\mathbf{y}) = (2\\,\\mathbf{1}^T\\mathbf{y} - N)\\log\\tfrac{1-\\varepsilon}{\\varepsilon}',
          },
        },
        {
          label: 'c',
          prompt:
            'Find the test function $t = T(\\mathbf{y})$ and the threshold $\\gamma$ minimizing the probability of error (MAP criterion).',
          after: ['b'],
          steps: [
            {
              title: 'Compare the log-ratio against the prior odds',
              body: 'Minimum error means MAP: decide $\\mathcal{H}_1$ when its posterior probability is the larger one, that is, when the log-likelihood ratio exceeds $\\log\\frac{\\Pr(\\mathcal{H}_0)}{\\Pr(\\mathcal{H}_1)}$.',
              latex:
                '\\log\\frac{\\Pr(\\mathbf{y}\\mid\\mathcal{H}_1)}{\\Pr(\\mathbf{y}\\mid\\mathcal{H}_0)} > \\log\\frac{1-\\alpha}{\\alpha}',
            },
            {
              title: 'Isolate the count',
              body: 'Divide by the (positive) coin value and rearrange: the threshold is half the copies, shifted by the prior odds priced in coin units.',
              latex:
                't = \\mathbf{1}^T\\mathbf{y} = \\sum_{i=1}^{N} y_i \\;>\\; \\frac{N}{2} + \\frac{1}{2}\\,\\frac{\\log\\frac{1-\\alpha}{\\alpha}}{\\log\\frac{1-\\varepsilon}{\\varepsilon}} = \\gamma',
            },
          ],
          answer: {
            sentence:
              'Count the ones and compare against $N/2$ plus a correction for the prior. Rare ones demand extra coins before you believe them, exactly the second step of D5.',
            latex:
              '\\gamma = \\frac{N}{2} + \\frac{1}{2}\\,\\frac{\\log\\frac{1-\\alpha}{\\alpha}}{\\log\\frac{1-\\varepsilon}{\\varepsilon}}',
          },
        },
        {
          label: 'd',
          prompt:
            'Particularize part (c) for equiprobable bits, $\\Pr(b{=}1) = \\Pr(b{=}0) = 0.5$, and interpret.',
          after: ['c'],
          steps: [
            {
              title: 'Kill the prior term',
              body: 'With $\\alpha = 0.5$ the odds are even, the correction vanishes, and the rule reads: decide the bit was 1 if more than half the read copies are ones.',
              latex:
                't = \\mathbf{1}^T\\mathbf{y} > \\frac{N}{2} \\;\\Longrightarrow\\; \\hat{b} = 1',
            },
          ],
          answer: {
            sentence:
              'The majority vote is not folklore. It is the minimum-error detector, derived. And $\\varepsilon$ dropped out: as long as the disk is better than a coin flip, the rule of the vote is the same.',
            latex:
              '\\text{majority vote: } \\mathbf{1}^T\\mathbf{y} \\gtrless N/2',
          },
        },
      ],
    },
  ],
}
