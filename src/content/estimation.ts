import type { LessonRecord } from '@/domain/types.ts'

export const estimationLesson: LessonRecord = {
  route: 'estimation',
  ordinal: '03',
  title: 'Estimation',
  thesis:
    'An estimator is judged by the distribution of answers it produces across repeated experiments, and the Cramér–Rao bound sets the narrowest spread any unbiased estimator can achieve.',
  intro: [
    'Measuring an unknown parameter from noisy data turns every formula into a random variable whose output fluctuates from experiment to experiment. The five figures below start with bias and variance, link log-likelihood curvature to the Cramér–Rao floor, weigh unequal sensors, search for a hidden frequency, and summarize a full Bayesian posterior.',
  ],
  modules: [
    {
      id: 'E1',
      title: 'Bias, variance, mean squared error',
      question:
        'What do bias, variance and mean squared error describe, and can an estimator without bias be beaten?',
      trap: 'An estimator $\\hat{\\theta}(\\mathbf{x})$ maps noisy data $\\mathbf{x}$ to a number, so a single lucky draw can make a weak formula look accurate. Bias, variance, and mean squared error describe the full distribution of outputs that the formula produces across repeated experiments.',
      object:
        'Take six noisy readings $x_1, \\dots, x_N$ of a constant level and try to estimate their noise variance $\\sigma^2$. In the figure, you drag a centre $c$ along the readings to measure their squared distances, then repeat the experiment 2000 times and vary the divisor $d$ applied to that sum.',
      payoff:
        'Measuring distances from the sample mean $\\bar{x}$ makes the sum of squares smaller than measuring from the true level $m$, centering $S/N$ below $\\sigma^2$ by a systematic offset called the bias, $b = E\\{\\hat{\\theta}\\} - \\theta$. Dividing by $N - 1$ removes that bias, yet the width of the repeated pile also contributes through the variance $\\sigma^2_{\\hat{\\theta}}$, and mean squared error adds both. Increasing the divisor past $N - 1$ shrinks the blue variance band faster than it opens the amber squared-bias band, reaching a smaller total error at $N + 1$ for Gaussian noise. Switching to uniform noise narrows the variance band and moves the best divisor, showing that optimality depends on both the formula and the data density $f(\\mathbf{x}; \\theta)$.',
      equations: [
        {
          sentence:
            'Mean squared error is the sum of the estimator’s variance and its squared bias.',
          latex:
            '\\mathrm{MSE}(\\hat\\theta) = E\\,|\\hat\\theta(\\mathbf{x}) - \\theta|^2 = \\sigma^2_{\\hat\\theta} + |b_{\\hat\\theta}|^2',
          caption:
            'Here $b_{\\hat\\theta} = E\\{\\hat{\\theta}\\} - \\theta$ measures how far the pile centre sits from the truth, and $\\sigma^2_{\\hat\\theta}$ is its variance. In the third step, the amber band is $|b_{\\hat\\theta}|^2$ and the blue band is $\\sigma^2_{\\hat\\theta}$.',
        },
        {
          sentence:
            'Distances to the sample mean are shorter than distances to the true mean, reducing the expected sum of squares from $N\\sigma^2$ to $(N - 1)\\sigma^2$.',
          latex:
            '\\sum_{n=1}^{N}(x_n - m)^2 = \\sum_{n=1}^{N}(x_n - \\bar{x})^2 + N(\\bar{x} - m)^2 \\quad\\Longrightarrow\\quad E\\Big\\{\\sum_{n=1}^{N}(x_n - \\bar{x})^2\\Big\\} = (N-1)\\,\\sigma^2',
          caption:
            'The term $N(\\bar{x} - m)^2$ is the gap from the first step, whose expectation equals $\\sigma^2$ because fitting $\\bar{x}$ uses one degree of freedom. When $m$ is known, dividing by $N$ is already unbiased.',
        },
        {
          sentence:
            'Dividing the centred sum of squares by $d$ lets you trade bias against variance, minimizing Gaussian MSE at $d = N + 1$.',
          latex:
            '\\hat\\sigma^2_{d} = \\frac{1}{d}\\sum_{n=1}^{N}(x_n - \\bar{x})^2, \\qquad b = \\Big(\\frac{N-1}{d} - 1\\Big)\\sigma^2, \\qquad \\sigma^2_{\\hat\\sigma^2_d} = \\frac{2(N-1)}{d^2}\\,\\sigma^4, \\qquad \\mathrm{MSE}\\big(\\hat\\sigma^2_{N+1}\\big) = \\frac{2\\sigma^4}{N+1}',
          caption:
            'For Gaussian data, $d = N$ has bias $-\\sigma^2/N$, $d = N - 1$ is unbiased with MSE $2\\sigma^4/(N-1)$, and scaling by $(N-1)/(N+1)$ reaches the minimum MSE $2\\sigma^4/(N+1)$ at $d = N + 1$.',
        },
      ],
      prediction: {
        question:
          'The same sums of squares, divided by $N - 1$, by $N$ or by $N + 1$. Which divisor leaves the smallest mean squared error under Gaussian noise?',
        options: [
          { label: '$N - 1$, the one without bias', correct: false },
          { label: '$N$', correct: false },
          { label: '$N + 1$', correct: true },
        ],
        answer:
          'Dividing by $N + 1$ gives the smallest mean squared error under Gaussian noise. A larger divisor shrinks every estimate, narrowing the variance faster than it shifts the mean away from $\\sigma^2$ and lowering the MSE from $2\\sigma^4/(N-1)$ to $2\\sigma^4/(N+1)$.',
      },
      transfer:
        'For $\\hat{m}_2 = \\frac{1}{N+1}\\sum x_i$, picture its repeated estimates shifted slightly off centre and slightly narrower than the sample mean, then compute its bias, variance, and consistency by algebra.',
      examRefs: [
        'Slides T3 §2: sample mean vs midrange under uniform and Gaussian noise',
        'Slides T3, p. 16: bias of the sample variance, known and unknown mean',
        'Slides T3, p. 17: scaling an unbiased estimator to minimize its MSE',
        'Midterm Oct 2025, Ex. 2(b–d): the same scaling applied to an exponential mean',
        'Midterm Apr 2026, Ex. 1(b–c): unbiasedness conditions for proposed estimators',
      ],
    },
    {
      id: 'E2',
      title: 'Cramér–Rao bound: information is curvature',
      question:
        'What limits every unbiased estimator, and when does one reach that limit?',
      trap: 'Every estimate built from noisy data fluctuates across experiments, and the Cramér–Rao bound (CRB) sets the lowest variance any unbiased estimator can reach. Written as the inverse of an expected second derivative of a log-likelihood, both the bound and the test for an efficient estimator that achieves it can look abstract.',
      object:
        'Fixing the observed readings and sweeping candidate values of $\\theta$ traces the log-likelihood $\\ln f(\\mathbf{x}; \\theta)$ as a blue hill over the axis. Its peak is the maximum-likelihood (ML) estimate $\\bar{x}$, and the figure lets you inspect how fast the hill drops away from its peak and compare that width against 200 repeated experiments.',
      payoff:
        'For $N$ Gaussian readings, the log-likelihood hill is the parabola $-N(\\theta - \\bar{x})^2/(2\\sigma^2)$ with constant curvature $I(\\theta) = N/\\sigma^2$, called the Fisher information. Each reading contributes $1/\\sigma^2$, while assuming noisier readings flattens the hill and lowers the information. The Cramér–Rao bound is $1/I(\\theta) = \\sigma^2/N$, whose square root equals the amber half-width measured half a unit below the peak. When the model’s assumed noise matches the true generating noise, the 200 repeated peaks spread by that exact width, showing that $\\bar{x}$ achieves the floor. In the slope strip below, the derivative of the log-likelihood (the score) factors as $I(\\theta)(\\bar{x} - \\theta)$, information times estimation error. An efficient unbiased estimator exists if and only if the score factors in that form, regardless of whether the score itself is a straight line.',
      equations: [
        {
          sentence:
            'No unbiased estimator can achieve a variance smaller than the inverse of the expected log-likelihood curvature.',
          latex:
            '\\sigma^2_{\\hat\\theta} \\;\\ge\\; \\frac{1}{-E\\left[\\dfrac{\\partial^2 \\ln f(\\mathbf{x};\\theta)}{\\partial\\theta^2}\\right]} = \\frac{1}{I(\\theta)} = \\sigma^2_{CR(\\theta)}',
          caption:
            'The denominator $I(\\theta)$ is the Fisher information. For a Gaussian mean it equals $N/\\sigma^2$, giving a bound of $\\sigma^2/N$, the square of the amber bar.',
        },
        {
          sentence:
            'An unbiased estimator achieves the Cramér–Rao bound if and only if the score factors into Fisher information times estimator error.',
          latex:
            '\\frac{\\partial \\ln f(\\mathbf{x};\\theta)}{\\partial\\theta} = I(\\theta)\\,\\big(\\hat\\theta(\\mathbf{x}) - \\theta\\big)',
          caption:
            'Here $\\hat{\\theta}(\\mathbf{x})$ depends only on the data and $I(\\theta)$ depends only on $\\theta$. In the figure, the score equals $\\frac{N}{\\sigma^2}(\\bar{x} - \\theta)$, drawn as the straight line in the slope strip.',
        },
        {
          sentence:
            'For a known signal $\\mathbf{p}(\\theta)$ in real white Gaussian noise, the bound is smallest when the signal changes rapidly with $\\theta$.',
          latex:
            '\\mathbf{x} = \\mathbf{p}(\\theta) + \\mathbf{w}, \\quad \\mathbf{w} \\sim \\mathcal{N}(\\mathbf{0}, \\sigma^2\\mathbf{I}) \\;\\Longrightarrow\\; \\sigma^2_{CR(\\theta)} = \\frac{\\sigma^2}{\\left\\| \\partial \\mathbf{p}(\\theta) / \\partial\\theta \\right\\|^2}',
          caption:
            'In the figure $\\mathbf{p}(\\theta) = \\theta\\mathbf{1}$, giving $\\|\\partial\\mathbf{p}/\\partial\\theta\\|^2 = N$ and bound $\\sigma^2/N$. Circular complex noise $\\mathcal{CN}(\\mathbf{0}, \\sigma^2\\mathbf{I})$ places a factor of 2 in the denominator.',
        },
      ],
      prediction: {
        question:
          'The same five readings, but the model now assumes twice the noise. What happens to the hill?',
        options: [
          { label: 'Its peak moves toward the true level', correct: false },
          {
            label: 'Same peak, and a quarter of the drop everywhere',
            correct: true,
          },
          { label: 'Nothing: the readings are the same', correct: false },
        ],
        answer:
          'The peak stays at the sample mean because the readings did not change, while every drop falls to a quarter because $\\sigma$ enters squared in $-N(\\theta - \\bar{x})^2/(2\\sigma^2)$. Assuming twice the noise cuts the Fisher information to a quarter and multiplies the variance bound by four.',
      },
      transfer:
        'For an amplifier whose gain $A$ scales both the mean and the variance of the output, compute the Cramér–Rao bound and explain why a linear estimator that uses only the mean cannot be efficient.',
      examRefs: [
        'Midterm Apr 2026, Ex. 1: CRB with information in both mean and variance',
        'Midterm Oct 2025, Ex. 2: exponential inter-arrival times, CRB and efficient estimator',
        'Final Jan 2026, Ex. 1: Poisson accidents, where the factorization of the score gives the sample mean',
      ],
    },
    {
      id: 'E3',
      title: 'Weighted fusion and the prior',
      question:
        'How should measurements of unequal quality be combined, and where does prior knowledge fit in?',
      trap: 'When three sensors measure the same humidity $\\theta$ with different noise spreads $\\sigma_i$, taking a plain average lets the noisiest sensor distort the result just as much as the sharpest one. Adding a prior belief centered at $\\mu_\\theta$ with spread $\\sigma_\\theta$ often appears as a second unrelated formula.',
      object:
        'In the figure, each sensor bar shows a reading $x_i$ and its noise spread $\\sigma_i$, and every reading pulls your rose estimate toward itself with strength proportional to $1/\\sigma_i^2$. Drag your estimate along the axis to see where the amber pull arrows balance, then add the violet prior bar in the final step.',
      payoff:
        'Each amber arrow shows $(x_i - \\hat{\\theta})/\\sigma_i^2$, the score contribution of one Gaussian sensor. Setting the ink net pull to zero yields the maximum-likelihood estimate, an average weighted by each sensor’s precision $1/\\sigma_i^2$. Because precisions add directly, the fused variance $1/\\sum_i(1/\\sigma_i^2)$ always improves whenever any independent sensor is included, whereas a plain average deteriorates when a noisy sensor joins. A Gaussian prior $\\mathcal{N}(\\mu_\\theta, \\sigma_\\theta^2)$ enters as one extra pull of precision $1/\\sigma_\\theta^2$, producing the MAP estimate as a precision-weighted combination of data and prior whose prior weight fades as more measurements arrive.',
      equations: [
        {
          sentence:
            'Optimal sensor fusion weights each measurement by its precision $1/\\sigma_i^2$, and the fused variance is the inverse of the total precision.',
          latex:
            '\\hat\\theta = \\frac{\\sum_i x_i/\\sigma_i^2}{\\sum_i 1/\\sigma_i^2}, \\qquad \\mathrm{Var}(\\hat\\theta) = \\frac{1}{\\sum_i 1/\\sigma_i^2}',
          caption:
            'Balancing $\\sum_i (x_i - \\hat\\theta)/\\sigma_i^2 = 0$ cancels the amber arrows in the figure. For correlated noise with covariance $\\mathbf{C}$, the matrix form is $\\mathbf{h}_{opt} = \\mathbf{C}^{-1}\\mathbf{1}/(\\mathbf{1}^T\\mathbf{C}^{-1}\\mathbf{1})$.',
        },
        {
          sentence:
            'Under a Gaussian prior, the MAP estimate balances the sensor pulls together with one extra pull from the prior.',
          latex:
            '\\hat\\theta_{MAP} = \\frac{\\sum_i x_i/\\sigma_i^2 + \\mu_\\theta/\\sigma_\\theta^2}{\\sum_i 1/\\sigma_i^2 + 1/\\sigma_\\theta^2}, \\qquad \\sigma^2_{\\theta|\\mathbf{x}} = \\frac{1}{\\sum_i 1/\\sigma_i^2 + 1/\\sigma_\\theta^2}',
          caption:
            'Equivalently, $\\hat{\\theta}_{MAP} = \\alpha\\,\\hat{\\theta}_{ML} + (1-\\alpha)\\,\\mu_\\theta$, where $\\alpha$ is the data share of total precision shown in the figure readout, and $\\sigma^2_{\\theta|\\mathbf{x}}$ is the posterior variance.',
        },
      ],
      prediction: {
        question:
          'Two good sensors and a broken one, with $\\sigma_1 = 12$. Does keeping sensor 1 in the weighted average raise or lower its variance, compared with dropping it?',
        options: [
          { label: 'It raises it: bad data hurts', correct: false },
          { label: 'It lowers it, slightly', correct: true },
          { label: 'It changes nothing', correct: false },
        ],
        answer:
          'Keeping sensor 1 lowers the variance slightly, from $8.22$ to $7.78$. Its weight $1/\\sigma_1^2 = 1/144$ is small yet positive, so it still adds precision to the denominator, whereas the plain average suffers in full with variance $20.1$.',
      },
      transfer:
        'For eight good pixels of noise variance $\\sigma^2$ and one noisy pixel of variance $\\sigma_0^2$, balance the pulls to derive the fused ML estimate, check the limits $\\sigma_0^2 = \\sigma^2$ and $\\sigma_0^2 \\gg \\sigma^2$, and add a $\\mathcal{N}(\\mu_\\theta, \\sigma_\\theta^2)$ prior for MAP.',
      examRefs: [
        'Final Jun 2026, Ex. 1: defective pixel fusion + MAP',
        'Final Jun 2025, Ex. 2: greenhouse sensors of unequal quality, plain average against ML and MAP',
        'Midterm Apr 2026, Ex. 2: two-wire transmission. Common noise makes $\\mathbf{C}$ non-diagonal, so the matrix form is needed and a weight can be negative',
      ],
    },
    {
      id: 'E4',
      title: 'ML frequency: line the samples up',
      question:
        'How does maximum likelihood find a frequency, and how precisely can it?',
      trap: 'Estimating the unknown frequency $f$ and complex amplitude $A$ of a tone $A e^{j2\\pi f n}$ from $N$ noisy samples leads to maximizing $|X(f)|^2$. Treating that rule as a black-box Fourier transform hides both why the peak forms and why frequency precision improves so much faster with $N$ than amplitude precision.',
      object:
        'A tone at frequency $f$ rotates by $2\\pi f$ radians per sample. On the right panel, testing a candidate frequency unwinds each sample by that angle and lays the 16 arrows head to tail. When the candidate matches the tone, the arrows line up into a long rose sum whose squared length traces the curve on the left.',
      payoff:
        'The rose sum equals $X(f)/N$, so maximizing over the unknown complex amplitude first yields $\\hat{A}_{ML} = X(f)/N$ and leaves the periodogram $|X(f)|^2/N$ to maximize over $f$. Shifting the candidate by $1/N$ adds one extra turn across the record, curling the arrow chain into a closed loop and setting the main-lobe width at $1/N$. While the tone stands above the noise, the 200 repeated estimates in the third step cluster tightly around the Cramér–Rao bound, whose variance drops as $1/N^3$ because late samples rotate by larger angles and respond sharply to tiny frequency errors. Once noise grows strong enough for random chains to beat the true peak, ML jumps to false peaks across the band and leaves the local Cramér–Rao floor behind.',
      equations: [
        {
          sentence:
            'Maximizing over the complex amplitude first leaves the periodogram $|X(f)|^2/N$ to maximize over frequency.',
          latex:
            '\\hat f_{ML} = \\arg\\max_f \\frac{|X(f)|^2}{N}, \\qquad X(f) = \\sum_{n=0}^{N-1} x(n)\\, e^{-j2\\pi f n} = \\mathbf{s}(f)^H\\mathbf{x}, \\qquad \\hat A_{ML} = \\tfrac{1}{N} X(\\hat f_{ML})',
          caption:
            'Here $\\mathbf{s}(f)$ is a unit tone at candidate $f$, so $X(f)$ unwinds and sums the samples. The left plot draws $|X(f)/N|^2$, which peaks at the exact same candidate.',
        },
        {
          sentence:
            'Even with unknown amplitude and phase, the Cramér–Rao variance bound for frequency falls as $1/N^3$.',
          latex:
            '\\sigma^2_{CR(f)} = \\frac{6}{4\\pi^2\\, \\mathrm{SNR}\\; N(N-1)(N+1)} \\;\\approx\\; \\frac{3}{2\\pi^2\\,\\mathrm{SNR}\\,N^3}, \\qquad \\mathrm{SNR} = \\frac{|A|^2}{\\sigma^2}',
          caption:
            'This bound describes the complex tone $A e^{j2\\pi f n}$ in circular complex noise of power $\\sigma^2$ simulated in the figure. Knowing $A$ lowers the bound by roughly a factor of 4 while keeping the $1/N^3$ scaling.',
        },
      ],
      prediction: {
        question:
          'Take the clear tone of the first step, 6 dB above the noise, and double its record from 16 to 32 samples. By how much does the spread of the estimates shrink?',
        options: [
          { label: 'By $\\sqrt{2}$, like an average', correct: false },
          { label: 'By 2', correct: false },
          { label: 'By about $\\sqrt{8}$', correct: true },
        ],
        answer:
          'Doubling the record shrinks the spread by about $\\sqrt{8} \\approx 2.8$. Because later samples unwind by larger angles, Fisher information grows as $N^3$ and the standard deviation falls as $N^{-3/2}$ as long as the tone stays above the noise-peak threshold.',
      },
      transfer:
        'Compare averaging two ML frequency estimates from half-length blocks against one estimate from the full block of length $N$. Use the $1/N^3$ variance law to explain why splitting the record costs roughly a factor of 4 in variance.',
      examRefs: [
        'Slides T3: ML frequency estimation, known and unknown amplitude',
        'Slides T3: block-splitting frequency estimation exercise (variance ratio 4)',
        'Final Jan 2023, Ex. 3: ML frequency of a complex exponential from its phases, and its CRB',
      ],
    },
    {
      id: 'E5',
      title: 'The whole posterior: peak or balance point',
      question:
        'Once the prior and the data are combined, which single number should you report?',
      trap: 'When both the prior and the likelihood are Gaussian, the posterior is symmetric so its peak and its mean coincide. In general, combining prior belief with data produces an entire posterior curve $f_{\\theta|\\mathbf{x}}(\\theta|\\mathbf{x})$, and turning that curve into a single number depends on how errors are priced.',
      object:
        'Three curves share the horizontal axis in the figure: the dashed prior $f_\\theta(\\theta)$ before the experiment, the amber likelihood $f_{\\mathbf{x}|\\theta}(\\mathbf{x}|\\theta)$ from the observed data, and their rescaled product, the blue posterior. After forming that curve, you drag a single report along it under two different error costs.',
      payoff:
        'Multiplying the prior by the likelihood at every $\\theta$ and normalizing to unit area builds the blue posterior curve. Under squared-error cost, reporting $c$ incurs average error $\\sigma^2_{\\theta|\\mathbf{x}} + (c - E\\{\\theta|\\mathbf{x}\\})^2$, which is minimized at the posterior mean, giving the MMSE (minimum mean squared error) estimate at the balance point of the curve. Under a narrow hit-or-miss window, the highest chance of landing near the truth sits at the posterior peak, giving the MAP estimate, which can be computed without evaluating the normalizing integral $f_{\\mathbf{x}}(\\mathbf{x})$. Symmetric posteriors make both points coincide, while skewed curves or hard parameter walls pull the peak and mean apart.',
      equations: [
        {
          sentence:
            'Bayes’ rule forms the posterior by multiplying likelihood and prior, then dividing by the total area $f_{\\mathbf{x}}(\\mathbf{x})$.',
          latex:
            'f_{\\theta|\\mathbf{x}}(\\theta|\\mathbf{x}) = \\frac{f_{\\mathbf{x}|\\theta}(\\mathbf{x}|\\theta)\\, f_\\theta(\\theta)}{f_{\\mathbf{x}}(\\mathbf{x})}, \\qquad f_{\\mathbf{x}}(\\mathbf{x}) = \\int f_{\\mathbf{x}|\\theta}(\\mathbf{x}|\\theta)\\, f_\\theta(\\theta)\\, d\\theta',
          caption:
            'Because the denominator does not depend on $\\theta$, it rescales the vertical axis without shifting the location of the peak.',
        },
        {
          sentence:
            'The MAP estimate selects the peak of the posterior, while the MMSE estimate selects its mean.',
          latex:
            '\\hat\\theta_{MAP} = \\arg\\max_\\theta f_{\\theta|\\mathbf{x}}(\\theta|\\mathbf{x}) = \\arg\\max_\\theta \\big[\\ln f_{\\mathbf{x}|\\theta}(\\mathbf{x}|\\theta) + \\ln f_\\theta(\\theta)\\big], \\qquad \\hat\\theta_{MMSE} = E\\{\\theta|\\mathbf{x}\\} = \\int \\theta\\, f_{\\theta|\\mathbf{x}}(\\theta|\\mathbf{x})\\, d\\theta',
          caption:
            'The MAP estimate maximizes $\\Pr\\{|\\hat\\theta - \\theta| < \\epsilon \\mid \\mathbf{x}\\}$ as the hit window $\\epsilon$ shrinks to zero. Against uniform walls $[0, V_G]$, the peak clamps $\\bar{x}$ to the wall while the mean stays strictly inside.',
        },
        {
          sentence:
            'With Bernoulli trials and a Beta prior, the prior parameters act like virtual trials and both estimates simplify to fractions.',
          latex:
            'f_\\theta(\\theta) \\propto \\theta^{\\alpha_0-1}(1-\\theta)^{\\beta_0-1} \\;\\Longrightarrow\\; \\hat\\theta_{MAP} = \\frac{k + \\alpha_0 - 1}{N + \\alpha_0 + \\beta_0 - 2}, \\qquad \\hat\\theta_{MMSE} = \\frac{k + \\alpha_0}{N + \\alpha_0 + \\beta_0}, \\qquad \\hat\\theta_{ML} = \\frac{k}{N}',
          caption:
            'Here $k = \\mathbf{1}^T\\mathbf{x}$ counts the ones and the posterior is $\\text{Beta}(\\alpha_0 + k, \\beta_0 + N - k)$. The figure compares flat $\\text{Beta}(1, 1)$, decreasing $\\text{Beta}(1, 2)$, and skeptical $\\text{Beta}(2, 6)$ priors.',
        },
      ],
      prediction: {
        question:
          'With the decreasing prior and five ill out of six, you must report one number and will pay the square of your error. Which point of the posterior is cheapest?',
        options: [
          { label: 'Its peak, the most probable value', correct: false },
          { label: 'Its mean, where the curve would balance', correct: true },
          { label: 'Halfway between the two', correct: false },
        ],
        answer:
          'The posterior mean gives the lowest average squared error. Reporting any value $c$ costs the posterior variance plus $(c - E\\{\\theta|\\mathbf{x}\\})^2$, so here the $\\text{Beta}(6, 3)$ mean at $6/9 = 0.667$ beats the peak at $5/7 = 0.714$ by $(5/7 - 2/3)^2$.',
      },
      transfer:
        'For Bernoulli observations with a decreasing prior $(L+1)(1-p)^L$, write $\\hat{p}_{MAP} = \\frac{N}{N+L}\\,\\hat{p}_{ML}$, compute its mean and variance, check its consistency as $N \\to \\infty$, and extend the formula to a general Beta prior.',
      examRefs: [
        'Midterm Nov 2021, Ex. 1(f–h): Bernoulli data with a decreasing prior, MAP, its mean and variance',
        'Final Jan 2026, Ex. 1: Poisson counts with an exponential prior, MAP',
        'Slides T3, pp. 82–91: posterior, MMSE, MAP, and MAP against ML',
        'Slides T3, p. 84: voltage bounded by the supply, uniform prior',
        'Slides T3, pp. 92–94: Gaussian prior, and Bernoulli data with a Beta prior',
      ],
    },
  ],
  workedProblems: [
    {
      id: 'wp-amp-gain',
      source: 'Midterm, April 13 2026, Ex. 1 (5 points)',
      title: 'Amplifier gain: information in both mean and variance',
      why: 'In this model the unknown gain $A$ scales both the mean and the standard deviation of the data. The problem combines E1 (bias and variance), E2 (the Cramér–Rao bound and why an unbiased estimator can waste information), and maximum-likelihood estimation.',
      statement: [
        {
          kind: 'text',
          content:
            'A real signal $y(n)$ passes through an amplifier of real amplitude gain $A \\geq 0$, whose output is observed: $x(n) = A\\,y(n)$. The input is modeled as',
        },
        {
          kind: 'math',
          content: 'y(n) = \\alpha + w(n)',
        },
        {
          kind: 'text',
          content:
            'where $\\alpha \\geq 0$ is a known constant and $w(n)$ is real zero-mean white Gaussian noise of variance $\\sigma^2$. We have $N$ samples of $x(n)$, $n = 0, \\dots, N-1$, and want to estimate $A$.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Find the mean and variance of $x(n)$ (both depend on $A$), write $f(x(n); A)$, and set up the vector model with density $f(\\mathbf{x}; A)$.',
          steps: [
            {
              title: 'Push the gain through the model',
              body: 'Because $x(n) = \\alpha A + A\\,w(n)$ is a linear transformation of a Gaussian, it remains Gaussian with $A$ scaling both the mean and the standard deviation.',
              latex:
                'E\\{x(n)\\} = \\alpha A, \\qquad \\sigma_x^2 = A^2\\sigma^2 \\;\\Longrightarrow\\; f(x(n); A) = \\frac{1}{\\sqrt{2\\pi\\sigma^2}\\,A}\\, \\exp\\left(-\\frac{(x(n) - \\alpha A)^2}{2A^2\\sigma^2}\\right)',
            },
            {
              title: 'Stack the samples',
              body: 'White noise makes the samples uncorrelated, with mean vector $\\alpha A \\mathbf{1}$ and covariance $A^2\\sigma^2\\mathbf{I}$.',
              latex:
                'f(\\mathbf{x}; A) = \\frac{1}{(2\\pi\\sigma^2)^{N/2} A^N}\\, \\exp\\!\\left(-\\frac{\\|\\mathbf{x} - \\alpha A\\mathbf{1}\\|^2}{2A^2\\sigma^2}\\right)',
              note: 'Keep the $A^N$ factor in the normalizing constant: it produces the $-N\\ln A$ term in the log-likelihood used in the remaining parts.',
            },
          ],
          answer: {
            sentence:
              'Both moments depend on $A$: the mean scales as $\\alpha A$ and the variance scales as $A^2\\sigma^2$, providing two independent sources of information about the gain.',
          },
        },
        {
          label: 'b',
          prompt:
            'For the estimator $\\hat{A} = \\beta\\,\\mathbf{1}^T\\mathbf{x}$, find $\\beta$ so that $\\hat{A}$ is unbiased and compute its variance. Is there an $\\alpha$ for which this estimator cannot work?',
          steps: [
            {
              title: 'Set the mean equal to A',
              body: 'The estimator is a scaled sum, $\\beta\\mathbf{1}^T\\mathbf{x} = \\beta N\\bar{x}$, so its expectation is $\\beta \\alpha N A$.',
              latex:
                'E\\{\\hat{A}\\} = \\beta\\,\\alpha N A = A \\;\\Longrightarrow\\; \\beta = \\frac{1}{N\\alpha}',
            },
            {
              title: 'Propagate the noise',
              body: 'Substituting $\\mathbf{x} = \\alpha A \\mathbf{1} + A\\mathbf{w}$ leaves only the noise term inside the variance.',
              latex:
                '\\operatorname{Var}(\\hat{A}) = E\\left\\{\\left(\\tfrac{A}{N\\alpha}\\mathbf{1}^T\\mathbf{w}\\right)^2\\right\\} = \\left(\\tfrac{A}{N\\alpha}\\right)^2 N\\sigma^2 = \\frac{A^2\\sigma^2}{N\\alpha^2}',
            },
            {
              title: 'Find the failure point',
              body: 'When $\\alpha = 0$, the observations have zero mean for every value of $A$. The sample mean carries no information about the gain, and no finite choice of $\\beta$ makes it unbiased.',
            },
          ],
          answer: {
            sentence:
              'Setting $\\beta = 1/(N\\alpha)$ yields an unbiased estimator with variance $A^2\\sigma^2/(N\\alpha^2)$, which breaks down at $\\alpha = 0$ where the mean no longer depends on $A$.',
            latex:
              '\\beta = \\frac{1}{N\\alpha}, \\qquad \\sigma_{\\hat{A}}^2 = \\frac{A^2\\sigma^2}{N\\alpha^2}',
          },
        },
        {
          label: 'c',
          prompt:
            'For $\\hat{G} = \\gamma\\,\\|\\mathbf{x}\\|^2$, find $\\gamma$ so that $\\hat{G}$ is an unbiased estimator of the power gain $G = A^2$.',
          steps: [
            {
              title: 'Read the information out of the power',
              body: 'Each sample has second moment $E\\{x^2(n)\\} = (\\alpha A)^2 + A^2\\sigma^2 = A^2(\\alpha^2 + \\sigma^2)$, so the total energy has expectation proportional to $G$.',
              latex:
                'E\\{\\hat{G}\\} = \\gamma\\,E\\{\\|\\mathbf{x}\\|^2\\} = \\gamma\\,N A^2 (\\alpha^2 + \\sigma^2) = A^2 \\;\\Longrightarrow\\; \\gamma = \\frac{1}{N(\\alpha^2 + \\sigma^2)}',
            },
          ],
          answer: {
            sentence:
              'The energy-based estimator works for every $\\alpha$, including $\\alpha = 0$, because it uses the variance dependence that the linear estimator discards.',
            latex: '\\gamma = \\frac{1}{N(\\alpha^2 + \\sigma^2)}',
          },
        },
        {
          label: 'd',
          prompt:
            'Find the CRB of $A$ and check that for $\\alpha = 0$ it equals $A^2/(2N)$.',
          steps: [
            {
              title: 'Keep only the A-dependent log-likelihood terms',
              body: 'From part (a), the log-likelihood contains $-N\\ln A$ from the normalization plus the expanded quadratic terms in energy and sample sum.',
              latex:
                '\\ln f(\\mathbf{x}; A) = -N\\ln A - \\frac{\\|\\mathbf{x}\\|^2}{2A^2\\sigma^2} + \\frac{\\alpha\\mathbf{1}^T\\mathbf{x}}{A\\sigma^2} + \\text{const}',
            },
            {
              title: 'Differentiate twice',
              body: 'Differentiating twice with respect to $A$ gives three terms.',
              latex:
                '\\frac{\\partial^2 \\ln f}{\\partial A^2} = \\frac{N}{A^2} - \\frac{3\\|\\mathbf{x}\\|^2}{A^4\\sigma^2} + \\frac{2\\alpha\\mathbf{1}^T\\mathbf{x}}{A^3\\sigma^2}',
            },
            {
              title: 'Take expectations with the model moments',
              body: 'Use $E\\{\\mathbf{1}^T\\mathbf{x}\\} = N\\alpha A$ and $E\\{\\|\\mathbf{x}\\|^2\\} = N(\\alpha^2 + \\sigma^2)A^2$, then invert the Fisher information.',
              latex:
                'F = -E\\left\\{\\frac{\\partial^2 \\ln f}{\\partial A^2}\\right\\} = \\frac{N}{A^2}\\left(\\frac{\\alpha^2}{\\sigma^2} + 2\\right) \\;\\Longrightarrow\\; \\sigma^2_{CR}(A) = \\frac{A^2}{N\\left(\\frac{\\alpha^2}{\\sigma^2} + 2\\right)}',
              note: 'At $\\alpha = 0$, $CRB = A^2/(2N)$ remains finite because the observation variance still depends on $A$. As the input SNR $\\alpha^2/\\sigma^2$ increases, the bound tightens.',
            },
          ],
          answer: {
            sentence:
              'The Fisher information sums two contributions: $\\alpha^2/\\sigma^2$ from the mean and $2$ from the variance, so the bound stays finite even at $\\alpha = 0$.',
            latex:
              '\\sigma^2_{CR}(A) = \\frac{A^2}{N\\left(\\tfrac{\\alpha^2}{\\sigma^2} + 2\\right)}',
          },
        },
        {
          label: 'e',
          prompt: 'Is the estimator of part (b) efficient?',
          steps: [
            {
              title: 'Compare its variance against the bound',
              body: 'Both variances scale as $A^2/N$, leaving a ratio strictly greater than 1 for every finite $\\alpha$.',
              latex:
                '\\frac{\\operatorname{Var}(\\hat{A})}{\\sigma^2_{CR}(A)} = \\frac{A^2\\sigma^2}{N\\alpha^2} \\cdot \\frac{N(\\alpha^2/\\sigma^2 + 2)}{A^2} = 1 + \\frac{2\\sigma^2}{\\alpha^2} > 1',
            },
            {
              title: 'Explain the gap',
              body: 'The linear estimator uses only the sample mean and ignores the sample variance, whereas an efficient estimator must exploit both. It approaches the bound only when $\\alpha \\gg \\sigma$ so that mean information dominates.',
            },
          ],
          answer: {
            sentence:
              'It is not efficient for any finite $\\alpha$: ignoring the information in the observation variance leaves its variance higher than the CRB by the factor $1 + 2\\sigma^2/\\alpha^2$.',
          },
        },
        {
          label: 'f',
          prompt: '(Extra) For $\\alpha = 0$, find the ML estimator of $A$.',
          steps: [
            {
              title: 'Maximize the simplified log-likelihood',
              body: 'With $\\alpha = 0$, the mean term vanishes. Setting the derivative of the two remaining terms to zero solves for $A$.',
              latex:
                '\\frac{\\partial \\ln f}{\\partial A} = -\\frac{N}{A} + \\frac{\\|\\mathbf{x}\\|^2}{A^3\\sigma^2} = 0 \\;\\Longrightarrow\\; \\hat{A}_{ML} = \\sqrt{\\frac{\\|\\mathbf{x}\\|^2}{N\\sigma^2}} = \\sqrt{\\hat{G}}',
            },
            {
              title: 'Interpret the formula',
              body: 'Because the amplifier scales noise power by $A^2$, taking the square root of the measured output power $\\|\\mathbf{x}\\|^2/N$ divided by the known input power $\\sigma^2$ recovers the amplitude gain.',
            },
          ],
          answer: {
            sentence:
              'The ML estimator equals the square root of the unbiased power-gain estimator from part (c), comparing measured output noise power against known input noise power.',
            latex:
              '\\hat{A}_{ML} = \\sqrt{\\frac{\\|\\mathbf{x}\\|^2}{N\\sigma^2}}',
          },
        },
      ],
    },
    {
      id: 'wp-pixel',
      source: 'Final, June 19 2026, Ex. 1 (33.3 %)',
      title: 'The defective pixel: classical fusion, then a prior',
      why: 'This exam problem applies E3 to nine unequal sensors, checks both limiting cases ($\\sigma_0^2 = \\sigma^2$ and $\\sigma_0^2 \\gg \\sigma^2$), and then adds a Gaussian prior to show that classical fusion and Gaussian MAP share the same precision-weighting rule.',
      statement: [
        {
          kind: 'text',
          content:
            'A camera is suspected to have defective sensors: a defective sensor adds noise of higher variance than a correct one. In a locally homogeneous region (a clear sky of true brightness $\\theta$), the defective pixel and its 8 neighbors are observed as',
        },
        {
          kind: 'math',
          content:
            '\\begin{aligned} x_0 &= \\theta + w_0, & w_0 &\\sim N(0, \\sigma_0^2) \\\\ x_i &= \\theta + w_i, & w_i &\\sim N(0, \\sigma^2), \\quad i = 1, \\dots, 8 \\end{aligned}',
        },
        {
          kind: 'text',
          content:
            'with all noises zero-mean Gaussian and independent across sensors.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Find the ML estimator of $\\theta$ using only the defective pixel $x_0$. What is its variance? Is it efficient?',
          steps: [
            {
              title: 'Differentiate the single-sample log-likelihood',
              body: 'For one Gaussian observation centered at $\\theta$, the score is linear in $(x_0 - \\theta)$.',
              latex:
                '\\frac{\\partial \\ln f(x_0; \\theta)}{\\partial \\theta} = \\frac{1}{\\sigma_0^2}(x_0 - \\theta) \\;\\Longrightarrow\\; \\hat{\\theta}_{ML} = x_0',
            },
            {
              title: 'Read efficiency off the score factorization',
              body: 'Because the score already equals Fisher information times $(\\hat{\\theta} - \\theta)$, the estimator achieves the Cramér–Rao bound with equality.',
              latex:
                '\\operatorname{Var}(\\hat{\\theta}_{ML}) = CRB_\\theta = \\sigma_0^2',
            },
          ],
          answer: {
            sentence:
              'From a single pixel, the ML estimator is $\\hat{\\theta}_{ML} = x_0$, which is efficient with variance $\\sigma_0^2$.',
            latex:
              '\\hat{\\theta}_{ML} = x_0, \\qquad \\operatorname{Var} = \\sigma_0^2',
          },
        },
        {
          label: 'b',
          prompt:
            'Using all nine observations $\\mathbf{x} = [x_0, x_1, \\dots, x_8]^T$, find the efficient estimator of $\\theta$ if it exists (otherwise the ML estimator).',
          steps: [
            {
              title: 'Write the joint density with unequal variances',
              body: 'Independent sensors produce a diagonal covariance $\\mathbf{C}_x = \\operatorname{diag}[\\sigma_0^2, \\sigma^2, \\dots, \\sigma^2]$ and mean $\\theta\\mathbf{1}$.',
              latex:
                '\\frac{\\partial \\ln f(\\mathbf{x}; \\theta)}{\\partial \\theta} = \\mathbf{1}^T\\mathbf{C}_x^{-1}(\\mathbf{x} - \\mathbf{1}\\theta) = \\mathbf{1}^T\\mathbf{C}_x^{-1}\\mathbf{1}\\left(\\frac{\\mathbf{1}^T\\mathbf{C}_x^{-1}\\mathbf{x}}{\\mathbf{1}^T\\mathbf{C}_x^{-1}\\mathbf{1}} - \\theta\\right)',
              note: 'Because the score factors in the Cramér–Rao form, the resulting estimator is efficient.',
            },
            {
              title: 'Spell out the precision weighting',
              body: 'Each observation is weighted by its inverse variance, matching the precision-weighted fusion of E3.',
              latex:
                '\\hat{\\theta}_{ef} = \\frac{\\frac{x_0}{\\sigma_0^2} + \\frac{1}{\\sigma^2}\\sum_{i=1}^{8} x_i}{\\frac{1}{\\sigma_0^2} + \\frac{8}{\\sigma^2}}, \\qquad \\operatorname{Var}(\\hat{\\theta}_{ef}) = CRB_\\theta = \\frac{1}{\\frac{1}{\\sigma_0^2} + \\frac{8}{\\sigma^2}}',
            },
          ],
          answer: {
            sentence:
              'The efficient estimator exists: it is the precision-weighted average from E3, whose inverse variance equals the sum of all nine precisions.',
            latex:
              '\\hat{\\theta}_{ef} = \\frac{x_0/\\sigma_0^2 + \\sum_i x_i/\\sigma^2}{1/\\sigma_0^2 + 8/\\sigma^2}',
          },
        },
        {
          label: 'c',
          prompt:
            'Analyze the estimator and its variance for $\\sigma_0^2 = \\sigma^2$ and $\\sigma_0^2 \\gg \\sigma^2$, and compare with the ML estimator based only on the 8 neighbors.',
          steps: [
            {
              title: 'Equal sensors: the plain average returns',
              body: 'When all nine variances are equal, the weights match and the estimator reduces to the sample mean of all nine pixels.',
              latex:
                '\\sigma_0^2 = \\sigma^2: \\quad \\hat{\\theta}_{ML} = \\frac{1}{9}\\sum_{i=0}^{8} x_i, \\qquad \\operatorname{Var} = \\frac{\\sigma^2}{9}',
            },
            {
              title: 'Defective sensor: its weight vanishes automatically',
              body: 'As $\\sigma_0^2 \\to \\infty$, the precision $1/\\sigma_0^2$ approaches zero, so the weighting drops $x_0$ on its own without a manual threshold.',
              latex:
                '\\sigma_0^2 \\gg \\sigma^2: \\quad \\hat{\\theta}_{ML} \\approx \\frac{1}{8}\\sum_{i=1}^{8} x_i, \\qquad \\operatorname{Var} \\approx \\frac{\\sigma^2}{8}',
            },
            {
              title: 'Compare with using neighbors only',
              body: 'Using only the 8 neighbors always has variance $\\sigma^2/8$. Including $x_0$ with weight $1/\\sigma_0^2 > 0$ adds positive precision to the denominator, so the nine-pixel estimator always achieves lower variance.',
            },
          ],
          answer: {
            sentence:
              'As $\\sigma_0^2$ grows from $\\sigma^2$ to $\\infty$, the estimator transitions smoothly from the 9-pixel mean to the 8-neighbor mean and always beats discarding $x_0$.',
          },
        },
        {
          label: 'd',
          prompt:
            'Compute the MAP estimator of $\\theta$ using $x_0$ as data and the prior $\\theta \\sim N(\\mu_\\theta, \\sigma_\\theta^2)$.',
          steps: [
            {
              title: 'Maximize likelihood times prior',
              body: 'Setting the derivative of the log-posterior to zero balances the data pull against the prior pull, treating the prior as an extra Gaussian observation at $\\mu_\\theta$ with variance $\\sigma_\\theta^2$.',
              latex:
                '\\frac{\\partial}{\\partial\\theta}\\ln\\left(f(x_0\\mid\\theta) f(\\theta)\\right) = \\frac{x_0 - \\theta}{\\sigma_0^2} - \\frac{\\theta - \\mu_\\theta}{\\sigma_\\theta^2} = 0',
            },
            {
              title: 'Solve for the MAP estimate',
              body: 'Solving for $\\theta$ yields the same precision-weighted form as part (b), with the prior acting as the second term.',
              latex:
                '\\hat{\\theta}_{MAP} = \\frac{\\frac{x_0}{\\sigma_0^2} + \\frac{\\mu_\\theta}{\\sigma_\\theta^2}}{\\frac{1}{\\sigma_0^2} + \\frac{1}{\\sigma_\\theta^2}}',
            },
          ],
          answer: {
            sentence:
              'The Gaussian MAP estimator weights the measurement $x_0$ and the prior mean $\\mu_\\theta$ by their precisions, matching the structure of part (b).',
            latex:
              '\\hat{\\theta}_{MAP} = \\frac{x_0/\\sigma_0^2 + \\mu_\\theta/\\sigma_\\theta^2}{1/\\sigma_0^2 + 1/\\sigma_\\theta^2}',
          },
        },
        {
          label: 'e',
          prompt:
            'Write the result as $\\hat{\\theta}_{MAP} = \\frac{x_0}{\\alpha} + \\frac{\\mu_\\theta}{\\beta}$, give $\\alpha, \\beta$ in terms of $\\sigma_0^2, \\sigma_\\theta^2$, and analyze $\\sigma_\\theta^2 \\gg \\sigma_0^2$ and $\\sigma_0^2 \\gg \\sigma_\\theta^2$.',
          steps: [
            {
              title: 'Split the fraction and read the coefficients',
              body: 'Split the MAP fraction into an $x_0$ term and a $\\mu_\\theta$ term. Multiplying the $x_0$ term above and below by $\\sigma_0^2$ leaves $x_0/(1 + \\sigma_0^2/\\sigma_\\theta^2)$, and multiplying the $\\mu_\\theta$ term by $\\sigma_\\theta^2$ leaves $\\mu_\\theta/(1 + \\sigma_\\theta^2/\\sigma_0^2)$.',
              latex:
                '\\alpha = 1 + \\frac{\\sigma_0^2}{\\sigma_\\theta^2}, \\qquad \\beta = 1 + \\frac{\\sigma_\\theta^2}{\\sigma_0^2}',
            },
            {
              title: 'Take both limits',
              body: 'A wide prior ($\\sigma_\\theta^2 \\gg \\sigma_0^2$) gives $\\alpha \\approx 1$ and $\\beta \\to \\infty$, so $\\hat{\\theta}_{MAP} \\approx x_0$. A noisy sensor ($\\sigma_0^2 \\gg \\sigma_\\theta^2$) gives $\\alpha \\to \\infty$ and $\\beta \\approx 1$, so $\\hat{\\theta}_{MAP} \\approx \\mu_\\theta$.',
            },
          ],
          answer: {
            sentence:
              'The variance ratio $\\sigma_0^2/\\sigma_\\theta^2$ shifts the estimate continuously between the measurement $x_0$ and the prior mean $\\mu_\\theta$, as in the final step of E3.',
            latex:
              '\\alpha = 1 + \\dfrac{\\sigma_0^2}{\\sigma_\\theta^2}, \\qquad \\beta = 1 + \\dfrac{\\sigma_\\theta^2}{\\sigma_0^2}',
          },
        },
      ],
    },
    {
      id: 'wp-exponential',
      source: 'Midterm, Oct 30 2025, Ex. 2 (40 %)',
      title: 'Hospital arrivals: lowering MSE with bias',
      why: 'This problem puts E1 into algebra: after deriving the efficient sample mean, it shows that scaling the estimator down by $N/(N+1)$ lowers the mean squared error for every $N$.',
      statement: [
        {
          kind: 'text',
          content:
            'The time between successive patient arrivals at an emergency service is exponential with parameter $\\mu$ (the average inter-arrival time):',
        },
        {
          kind: 'math',
          content:
            'f_X(x; \\mu) = \\frac{1}{\\mu}\\,e^{-x/\\mu}, \\qquad x \\geq 0',
        },
        {
          kind: 'text',
          content:
            'We have $N$ independent observations $x_n$, $n = 1, \\dots, N$.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Find the Cramér–Rao bound $CRB_\\mu$ and the efficient estimator $\\hat{\\mu}_{ef}(\\mathbf{x})$.',
          steps: [
            {
              title: 'Write the joint log-likelihood and its score',
              body: 'Independence turns the product of densities into a sum of logs, and the score factors into Fisher information times $(\\bar{x} - \\mu)$.',
              latex:
                '\\frac{\\partial \\ln f(\\mathbf{x}; \\mu)}{\\partial \\mu} = -\\frac{N}{\\mu} + \\frac{\\mathbf{1}^T\\mathbf{x}}{\\mu^2} = \\frac{N}{\\mu^2}\\left(\\frac{\\mathbf{1}^T\\mathbf{x}}{N} - \\mu\\right)',
            },
            {
              title: 'Read both answers off the factorization',
              body: 'The leading factor $N/\\mu^2$ is the Fisher information, its inverse is the Cramér–Rao bound, and the term inside the parentheses identifies the efficient estimator.',
              latex:
                'CRB_\\mu = \\frac{\\mu^2}{N}, \\qquad \\hat{\\mu}_{ef} = \\frac{\\mathbf{1}^T\\mathbf{x}}{N}',
            },
          ],
          answer: {
            sentence:
              'The sample mean is efficient, achieving the E2 curvature bound $CRB_\\mu = \\mu^2/N$ with equality.',
            latex:
              '\\hat{\\mu}_{ef} = \\frac{1}{N}\\sum_{n} x_n, \\qquad CRB_\\mu = \\frac{\\mu^2}{N}',
          },
        },
        {
          label: 'b',
          prompt:
            'For the scaled estimator $\\hat{\\mu} = (1+\\alpha)\\,\\hat{\\mu}_{ef}$, find the bias, the variance, and the MSE as functions of $\\alpha$, $\\mu$, $N$.',
          steps: [
            {
              title: 'Scale the moments',
              body: 'Multiplying by $(1+\\alpha)$ scales the mean by $(1+\\alpha)$ and the variance by $(1+\\alpha)^2$.',
              latex:
                'b_{\\hat{\\mu}} = (1+\\alpha)\\mu - \\mu = \\alpha\\mu, \\qquad \\sigma^2_{\\hat{\\mu}} = (1+\\alpha)^2\\frac{\\mu^2}{N}',
            },
            {
              title: 'Assemble the MSE',
              body: 'Mean squared error adds variance and squared bias.',
              latex:
                'MSE_{\\hat{\\mu}} = (1+\\alpha)^2\\frac{\\mu^2}{N} + \\alpha^2\\mu^2',
            },
          ],
          answer: {
            sentence:
              'A small negative $\\alpha$ reduces the variance term $(1+\\alpha)^2\\mu^2/N$ faster than it grows the squared-bias term $\\alpha^2\\mu^2$.',
            latex:
              'MSE_{\\hat{\\mu}} = (1+\\alpha)^2\\tfrac{\\mu^2}{N} + \\alpha^2\\mu^2',
          },
        },
        {
          label: 'c',
          prompt:
            'Find the $\\alpha$ that minimizes the MSE as a function of $N$.',
          steps: [
            {
              title: 'Differentiate and solve',
              body: 'Setting the derivative with respect to $\\alpha$ to zero gives a strictly negative optimum.',
              latex:
                '\\frac{\\partial\\,MSE}{\\partial \\alpha} = \\frac{2(1+\\alpha)\\mu^2}{N} + 2\\alpha\\mu^2 = 0 \\;\\Longrightarrow\\; \\alpha = -\\frac{1}{N+1}',
            },
          ],
          answer: {
            sentence:
              'The minimum-MSE scaling is $\\alpha^\\star = -1/(N+1)$, giving the shrunk estimator $\\frac{N}{N+1}\\hat{\\mu}_{ef}$.',
            latex: '\\alpha^\\star = -\\frac{1}{N+1}',
          },
        },
        {
          label: 'd',
          prompt: 'Compare the MSE of $\\hat{\\mu}$ and $\\hat{\\mu}_{ef}$.',
          steps: [
            {
              title: 'Substitute the optimal shrinkage',
              body: 'Insert $\\alpha = -1/(N+1)$ into the MSE expression from part (b) and simplify.',
              latex:
                'MSE_{\\hat{\\mu}} = \\left(\\tfrac{N}{N+1}\\right)^2\\frac{\\mu^2}{N} + \\frac{\\mu^2}{(N+1)^2} = \\frac{\\mu^2}{N+1} \\;<\\; \\frac{\\mu^2}{N} = MSE_{\\hat{\\mu}_{ef}}',
            },
          ],
          answer: {
            sentence:
              'The shrunk estimator achieves $\\mu^2/(N+1) < \\mu^2/N$ for every $N$, matching the MSE of one extra sample. Because the Cramér–Rao bound applies only to unbiased estimators, a biased estimator can beat it.',
            latex: '\\frac{\\mu^2}{N+1} < \\frac{\\mu^2}{N}',
          },
        },
      ],
    },
    {
      id: 'wp-poisson',
      source: 'Final, January 7 2026, Ex. 1 (40 %)',
      title: 'Poisson accidents: ML, a transformed cost, and a prior',
      why: 'This problem covers three standard estimation tasks in one model: ML estimation with efficiency and consistency, estimating a nonlinear function $c(\\lambda) = \\lambda^2 + \\lambda$, and MAP estimation under an exponential prior.',
      statement: [
        {
          kind: 'text',
          content:
            'A petrochemical plant models the number of people injured per week, $k \\geq 0$, as Poisson with parameter $\\lambda$ (so $E\\{k\\} = \\operatorname{var}\\{k\\} = \\lambda$):',
        },
        {
          kind: 'math',
          content: '\\Pr(k; \\lambda) = \\frac{e^{-\\lambda}\\lambda^k}{k!}',
        },
        {
          kind: 'text',
          content:
            'The HR department has $N$ independent weekly counts $k_n$, $n = 1, \\dots, N$, collected in $\\mathbf{k} = [k_1, \\dots, k_N]^T$.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt: 'Find the ML estimator $\\hat{\\lambda}_{ML}(\\mathbf{k})$.',
          steps: [
            {
              title: 'Multiply, log, differentiate',
              body: 'Independence turns the product of Poisson probabilities into a sum of logs, and the score factors into Fisher information times $(\\bar{k} - \\lambda)$.',
              latex:
                '\\frac{\\partial \\ln \\Pr(\\mathbf{k}; \\lambda)}{\\partial \\lambda} = -N + \\frac{\\mathbf{1}^T\\mathbf{k}}{\\lambda} = \\frac{N}{\\lambda}\\left(\\frac{\\mathbf{1}^T\\mathbf{k}}{N} - \\lambda\\right) = 0',
            },
          ],
          answer: {
            sentence:
              'The ML estimate of the accident rate is the sample mean of the weekly counts.',
            latex:
              '\\hat{\\lambda}_{ML} = \\frac{1}{N}\\mathbf{1}^T\\mathbf{k}',
          },
        },
        {
          label: 'b',
          prompt:
            'Is $\\hat{\\lambda}_{ML}$ the efficient estimator of $\\lambda$?',
          steps: [
            {
              title: 'Recognize the factorized score',
              body: 'The score from part (a) already has the form $F(\\lambda)(\\hat{\\lambda} - \\lambda)$ with $F(\\lambda) = N/\\lambda$, which certifies efficiency directly by the Cramér–Rao theorem.',
              latex:
                '\\frac{\\partial \\ln \\Pr}{\\partial \\lambda} = \\underbrace{\\frac{N}{\\lambda}}_{F(\\lambda)}\\left(\\hat{\\lambda}_{ML} - \\lambda\\right) \\;\\Longrightarrow\\; \\text{efficient}',
            },
          ],
          answer: {
            sentence:
              'Yes: the score factorization proves efficiency directly without computing the variance separately.',
          },
        },
        {
          label: 'c',
          prompt: 'Is $\\hat{\\lambda}_{ML}$ consistent?',
          steps: [
            {
              title: 'Check that the MSE vanishes',
              body: 'Because $\\hat{\\lambda}_{ML}$ is efficient, it is unbiased with variance $\\lambda/N$, so its MSE equals $\\lambda/N \\to 0$ as $N \\to \\infty$.',
              latex:
                '\\operatorname{MSE}\\{\\hat{\\lambda}_{ML}\\} = \\operatorname{var}\\{\\hat{\\lambda}_{ML}\\} = \\frac{\\lambda}{N} \\xrightarrow{N \\to \\infty} 0',
            },
          ],
          answer: {
            sentence:
              'Yes: it is unbiased and its variance $\\lambda/N$ vanishes as $N \\to \\infty$, so it is consistent.',
          },
        },
        {
          label: 'd',
          prompt:
            'The insurance cost is $c = c(\\lambda) = E^2\\{k\\} + \\operatorname{var}\\{k\\} = \\lambda^2 + \\lambda$. Find $\\hat{c}_{ML}(\\mathbf{k})$.',
          steps: [
            {
              title: 'Apply ML invariance',
              body: 'By the invariance property of maximum likelihood, the ML estimate of $c(\\lambda)$ is $c(\\hat{\\lambda}_{ML})$.',
              latex:
                '\\hat{c}_{ML} = \\hat{\\lambda}_{ML}^2 + \\hat{\\lambda}_{ML} = \\left(\\tfrac{1}{N}\\mathbf{1}^T\\mathbf{k}\\right)^2 + \\tfrac{1}{N}\\mathbf{1}^T\\mathbf{k}',
            },
          ],
          answer: {
            sentence:
              'Substitute the sample mean into the cost function: $\\hat{c}_{ML} = \\hat{\\lambda}_{ML}^2 + \\hat{\\lambda}_{ML}$.',
            latex:
              '\\hat{c}_{ML} = \\hat{\\lambda}_{ML}^2 + \\hat{\\lambda}_{ML}',
          },
        },
        {
          label: 'e',
          prompt:
            'Find the bias of $\\hat{c}_{ML}$. Is it an efficient estimator of $c$?',
          steps: [
            {
              title: 'Compute the expectation using known moments',
              body: 'Using $E\\{\\hat{\\lambda}^2\\} = \\operatorname{var}(\\hat{\\lambda}) + E^2\\{\\hat{\\lambda}\\}$ adds the variance of $\\hat{\\lambda}_{ML}$ to the expectation.',
              latex:
                'E\\{\\hat{c}_{ML}\\} = \\frac{\\lambda}{N} + \\lambda^2 + \\lambda = c + \\frac{\\lambda}{N}',
            },
            {
              title: 'Conclude on bias and efficiency',
              body: 'The bias is $\\lambda/N \\neq 0$, so $\\hat{c}_{ML}$ is biased (though asymptotically unbiased) and therefore cannot be efficient. Because $c(\\lambda)$ is nonlinear, efficiency is not preserved under the transformation.',
            },
          ],
          answer: {
            sentence:
              'Its bias is $\\lambda/N$, which vanishes as $N \\to \\infty$ but prevents it from being efficient at finite $N$.',
            latex: 'b = E\\{\\hat{c}_{ML}\\} - c = \\frac{\\lambda}{N}',
          },
        },
        {
          label: 'f',
          prompt: 'Give the Cramér–Rao bound for the cost $c$.',
          steps: [
            {
              title: 'Transform the bound with the derivative',
              body: 'Under a smooth transformation $c(\\lambda)$, the Cramér–Rao bound scales by $(dc/d\\lambda)^2$.',
              latex:
                'CRB(c) = \\left(\\frac{\\partial c}{\\partial \\lambda}\\right)^2 CRB(\\lambda) = (2\\lambda + 1)^2\\,\\frac{\\lambda}{N}',
            },
          ],
          answer: {
            sentence:
              'The bound for $c$ multiplies $CRB(\\lambda)$ by the squared slope $(2\\lambda + 1)^2$.',
            latex: 'CRB(c) = (2\\lambda+1)^2\\,\\tfrac{\\lambda}{N}',
          },
        },
        {
          label: 'g',
          prompt:
            'With prior information $f(\\lambda) = \\frac{1}{s}e^{-\\lambda/s}$, $\\lambda > 0$ (so $E\\{\\lambda\\} = s$), find the MAP estimator $\\hat{\\lambda}_{MAP}(\\mathbf{k})$.',
          steps: [
            {
              title: 'Add the log-prior to the log-likelihood',
              body: 'The exponential prior adds the constant term $-1/s$ to the derivative of the log-posterior.',
              latex:
                '\\frac{\\partial}{\\partial\\lambda}\\ln\\left(\\Pr(\\mathbf{k}; \\lambda)f(\\lambda)\\right) = -N + \\frac{\\mathbf{1}^T\\mathbf{k}}{\\lambda} - \\frac{1}{s} = 0',
            },
            {
              title: 'Solve for λ',
              body: 'Isolating $\\lambda$ places $1/s$ beside $N$ in the denominator.',
              latex:
                '\\hat{\\lambda}_{MAP} = \\frac{s}{1 + Ns}\\,\\mathbf{1}^T\\mathbf{k}',
            },
          ],
          answer: {
            sentence:
              'The MAP estimate scales the total count $\\mathbf{1}^T\\mathbf{k}$ by $s/(1 + Ns)$, pulling the estimate lower when the prior mean $s$ is small.',
            latex:
              '\\hat{\\lambda}_{MAP} = \\frac{s}{1+Ns}\\,\\mathbf{1}^T\\mathbf{k}',
          },
        },
        {
          label: 'h',
          prompt:
            'Express $\\hat{\\lambda}_{MAP}$ in terms of $\\hat{\\lambda}_{ML}$ and particularize for $N \\to \\infty$.',
          steps: [
            {
              title: 'Factor out the ML estimator',
              body: 'Writing $\\mathbf{1}^T\\mathbf{k} = N\\hat{\\lambda}_{ML}$ expresses MAP as ML multiplied by $sN/(1 + Ns) < 1$, which approaches 1 as $N$ grows.',
              latex:
                '\\hat{\\lambda}_{MAP} = \\frac{sN}{1 + Ns}\\,\\hat{\\lambda}_{ML} \\xrightarrow{N \\to \\infty} \\hat{\\lambda}_{ML}',
            },
          ],
          answer: {
            sentence:
              'As $N \\to \\infty$, the shrinkage factor $sN/(1 + Ns)$ approaches 1 and the MAP estimate converges to $\\hat{\\lambda}_{ML}$.',
          },
        },
        {
          label: 'i',
          prompt:
            'Particularize $\\hat{\\lambda}_{MAP}$ for $s \\to \\infty$ and $s \\to 0$, and interpret.',
          steps: [
            {
              title: 'Take both prior limits',
              body: 'As $s \\to \\infty$, the exponential prior flattens and becomes non-informative, so $\\hat{\\lambda}_{MAP} \\to \\hat{\\lambda}_{ML}$. As $s \\to 0$, the prior concentrates at zero and forces $\\hat{\\lambda}_{MAP} \\to 0$ regardless of the observed counts.',
            },
          ],
          answer: {
            sentence:
              'Varying the prior mean $s$ moves $\\hat{\\lambda}_{MAP}$ continuously from $0$ (strong prior concentration near zero) to $\\hat{\\lambda}_{ML}$ (flat prior).',
          },
        },
      ],
    },
    {
      id: 'wp-radar-blue',
      source: 'Midterm, April 7 2025, Ex. 2',
      title: 'Radar amplitude in colored noise: BLUE and efficiency',
      why: 'This problem develops the estimation counterpart to D3 whitening: a Lagrange multiplier gives the best linear unbiased estimator (BLUE) for any noise covariance, and the final parts identify when Gaussianity makes that linear estimator efficient.',
      statement: [
        {
          kind: 'text',
          content:
            'A pulsed radar receives, after delay correction, $N$ real samples of a known transmitted signal $s(n)$, attenuated by an unknown constant amplitude $A$ and degraded by zero-mean colored noise of known covariance $c_w(m)$:',
        },
        {
          kind: 'math',
          content: 'x(n) = A\\,s(n) + w(n), \\qquad n = 0, \\dots, N-1',
        },
        {
          kind: 'text',
          content:
            'We want an unbiased estimator of $A$ from $x(0), \\dots, x(N-1)$.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Detail the vectors $\\mathbf{x}$, $\\mathbf{s}$, $\\mathbf{w}$ in the model $\\mathbf{x} = \\mathbf{s}A + \\mathbf{w}$ and the content of the covariance matrix $\\mathbf{C}_w$.',
          steps: [
            {
              title: 'Stack the samples and fill the Toeplitz matrix',
              body: 'The vectors stack the $N$ samples of each signal. Because the noise is stationary and colored, $\\mathbf{C}_w$ is Toeplitz with entry $(i, j)$ equal to $c_w(i - j)$.',
              latex:
                '\\mathbf{C}_w = \\begin{bmatrix} c_w(0) & c_w(-1) & \\cdots & c_w(-N{+}1) \\\\ c_w(1) & c_w(0) & & \\vdots \\\\ \\vdots & & \\ddots & \\\\ c_w(N{-}1) & \\cdots & & c_w(0) \\end{bmatrix}',
              note: 'For zero-mean noise, $c_w(m)$ coincides with the autocorrelation $r_w(m)$ from Processes, forming the correlation matrix of P3.',
            },
          ],
          answer: {
            sentence:
              'The observation vector combines a known direction $\\mathbf{s}$ scaled by $A$ with colored noise of Toeplitz covariance $\\mathbf{C}_w$.',
          },
        },
        {
          label: 'b',
          prompt:
            'For a linear estimator $\\hat{A}(\\mathbf{x}) = \\mathbf{h}^T\\mathbf{x}$ with generic $\\mathbf{h}$, find its mean and variance.',
          steps: [
            {
              title: 'Compute mean and variance of the linear combination',
              body: 'The mean multiplies $A$ by $\\mathbf{h}^T\\mathbf{s}$, and the variance is the quadratic form $\\mathbf{h}^T\\mathbf{C}_w\\mathbf{h}$.',
              latex:
                'E\\{\\hat{A}\\} = \\mathbf{h}^T\\mathbf{s}\\,A, \\qquad \\operatorname{Var}\\{\\hat{A}\\} = \\mathbf{h}^T\\mathbf{C}_w\\mathbf{h}',
            },
          ],
          answer: {
            sentence:
              'Unbiasedness depends on the linear projection $\\mathbf{h}^T\\mathbf{s}$, while variance equals the quadratic form $\\mathbf{h}^T\\mathbf{C}_w\\mathbf{h}$.',
          },
        },
        {
          label: 'c',
          prompt:
            'State the condition on $\\mathbf{h}$ for unbiasedness, then use a Lagrange multiplier to find the minimum-variance linear unbiased estimator and its variance.',
          steps: [
            {
              title: 'Fix the gain, minimize the noise',
              body: 'Unbiasedness for every $A$ requires $\\mathbf{h}^T\\mathbf{s} = 1$. Minimize $\\mathbf{h}^T\\mathbf{C}_w\\mathbf{h}$ subject to that constraint with a Lagrange multiplier.',
              latex:
                '\\varphi(\\mathbf{h}, \\lambda) = \\mathbf{h}^T\\mathbf{C}_w\\mathbf{h} - \\lambda\\,(\\mathbf{h}^T\\mathbf{s} - 1)',
            },
            {
              title: 'Differentiate and recognize the whitened match',
              body: 'Setting the gradient to zero yields $\\mathbf{h} \\propto \\mathbf{C}_w^{-1}\\mathbf{s}$, the same whitened matched direction as in D3, with the constraint $\\mathbf{h}^T\\mathbf{s} = 1$ fixing the scale.',
              latex:
                '2\\mathbf{C}_w\\mathbf{h} - \\lambda\\mathbf{s} = \\mathbf{0} \\;\\Longrightarrow\\; \\mathbf{h}_{opt} = \\frac{\\mathbf{C}_w^{-1}\\mathbf{s}}{\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}}, \\qquad \\hat{A}(\\mathbf{x}) = \\frac{\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{x}}{\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}}',
            },
            {
              title: 'Evaluate the resulting variance',
              body: 'Substituting $\\mathbf{h}_{opt}$ into $\\mathbf{h}^T\\mathbf{C}_w\\mathbf{h}$ cancels one factor of $\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}$.',
              latex:
                '\\operatorname{Var}\\{\\hat{A}\\} = \\mathbf{h}_{opt}^T\\mathbf{C}_w\\mathbf{h}_{opt} = \\frac{1}{\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}}',
            },
          ],
          answer: {
            sentence:
              'The BLUE projects $\\mathbf{x}$ onto the whitened pulse $\\mathbf{C}_w^{-1}\\mathbf{s}$ and normalizes by the whitened pulse energy $\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}$, giving variance $1/(\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s})$.',
            latex:
              '\\hat{A} = \\frac{\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{x}}{\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}}, \\qquad \\operatorname{Var} = \\frac{1}{\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}}',
          },
        },
        {
          label: 'd',
          prompt:
            'Now assume the colored noise is Gaussian, $\\mathbf{w} \\sim N(\\mathbf{0}, \\mathbf{C}_w)$. Find the Cramér–Rao bound for $A$.',
          steps: [
            {
              title: 'Differentiate the Gaussian log-likelihood',
              body: 'With $\\mathbf{x} \\sim N(\\mathbf{s}A, \\mathbf{C}_w)$, the score is linear in $\\mathbf{x}$ and factors into Fisher information times $(\\hat{A} - A)$, matching E2.',
              latex:
                '\\frac{\\partial \\log f(\\mathbf{x}; A)}{\\partial A} = \\mathbf{s}^T\\mathbf{C}_w^{-1}(\\mathbf{x} - \\mathbf{s}A) = \\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}\\left(\\frac{\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{x}}{\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}} - A\\right)',
            },
            {
              title: 'Read the bound off the factor',
              body: 'Inverting the Fisher information $\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}$ gives the Cramér–Rao bound.',
              latex:
                '\\sigma^2_{CR}(A) = \\frac{-1}{E\\left\\{\\frac{\\partial^2 \\log f}{\\partial A^2}\\right\\}} = \\frac{1}{\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}}',
            },
          ],
          answer: {
            sentence:
              'The Cramér–Rao bound equals $1/(\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s})$, matching the variance of the BLUE from part (c).',
            latex:
              '\\sigma^2_{CR}(A) = \\frac{1}{\\mathbf{s}^T\\mathbf{C}_w^{-1}\\mathbf{s}}',
          },
        },
        {
          label: 'e',
          prompt:
            'Does an efficient estimator exist? Compare with part (c) and comment on similarities and differences.',
          steps: [
            {
              title: 'Match the two results',
              body: 'Under Gaussian noise, the score factorization in part (d) certifies an efficient estimator whose formula coincides with the BLUE from part (c).',
            },
            {
              title: 'State the role of Gaussianity',
              body: 'Part (c) used only the mean and covariance $\\mathbf{C}_w$, so its estimator is optimal among linear unbiased estimators for any noise distribution with that covariance. For non-Gaussian noise, the CRB changes and a nonlinear unbiased estimator can beat the BLUE. Gaussianity makes the BLUE efficient and equal to the MVUE.',
            },
          ],
          answer: {
            sentence:
              'Under Gaussian noise, an efficient estimator exists and coincides with the BLUE and ML estimator. For non-Gaussian noise, the formula remains the best linear unbiased estimator but need not achieve the CRB.',
          },
        },
      ],
    },
    {
      id: 'wp-cable',
      source: 'Midterm, April 13 2026, Ex. 2 (5 points)',
      title: 'Two wires, one value: the ML estimator that cancels interference',
      why: 'You assemble the covariance of two correlated wires from the physical model, derive the ML estimator, and evaluate its sensitivity to common-mode interference.',
      statement: [
        {
          kind: 'text',
          content:
            'To transmit a value $A$ robustly over a cable exposed to strong ambient interference, two wires carry $A$ and $-A$ respectively. For $n = 0, \\dots, N-1$ we receive',
        },
        {
          kind: 'math',
          content:
            'x_1(n) = A + w(n) + v_1(n), \\qquad x_2(n) = -A + w(n) + v_2(n)',
        },
        {
          kind: 'text',
          content:
            'The external noise $w(n) \\sim N(0, \\sigma_w^2)$ is common to both wires. The thermal noises $v_1(n), v_2(n) \\sim N(0, \\sigma_v^2)$ are not. All are white and mutually independent.',
        },
      ],
      parts: [
        {
          label: 'a',
          prompt:
            'Identify the vectors $\\mathbf{x}(n)$, $\\mathbf{p}$, $\\mathbf{q}$ and $\\mathbf{v}(n)$ in the two-dimensional model $\\mathbf{x}(n) = A\\mathbf{p} + w(n)\\mathbf{q} + \\mathbf{v}(n)$.',
          steps: [
            {
              title: 'Read the signs off the model',
              body: 'The signal enters the two wires with opposite signs, while the external interference enters both identically.',
              latex:
                '\\mathbf{x}(n) = \\begin{bmatrix} x_1(n) \\\\ x_2(n) \\end{bmatrix}, \\quad \\mathbf{p} = \\begin{bmatrix} 1 \\\\ -1 \\end{bmatrix}, \\quad \\mathbf{q} = \\begin{bmatrix} 1 \\\\ 1 \\end{bmatrix}, \\quad \\mathbf{v}(n) = \\begin{bmatrix} v_1(n) \\\\ v_2(n) \\end{bmatrix}',
            },
          ],
          answer: {
            sentence:
              'The signal lies along $\\mathbf{p} = [1, -1]^T$ and the common-mode interference lies along $\\mathbf{q} = [1, 1]^T$, making them orthogonal.',
          },
        },
        {
          label: 'b',
          prompt:
            'Find the covariance matrix $\\mathbf{C}_x$ of $\\mathbf{x}(n)$ and the density $f(\\mathbf{x}(0), \\dots, \\mathbf{x}(N{-}1); A)$.',
          steps: [
            {
              title: 'Assemble the structured covariance',
              body: 'Common-mode noise correlates the two wires, making $\\mathbf{C}_x$ non-diagonal: a rank-one interference term along $\\mathbf{q}$ plus an isotropic thermal term.',
              latex:
                '\\mathbf{C}_x = \\sigma_w^2\\,\\mathbf{q}\\mathbf{q}^T + \\sigma_v^2\\,\\mathbf{I} = \\begin{bmatrix} \\sigma_w^2 + \\sigma_v^2 & \\sigma_w^2 \\\\ \\sigma_w^2 & \\sigma_w^2 + \\sigma_v^2 \\end{bmatrix}',
            },
            {
              title: 'Multiply over independent time instants',
              body: 'Each snapshot follows $N(A\\mathbf{p}, \\mathbf{C}_x)$ and different instants are independent.',
              latex:
                'f = \\prod_{n=0}^{N-1} \\frac{1}{2\\pi\\sqrt{\\det\\mathbf{C}_x}} \\exp\\!\\left(-\\tfrac{1}{2}\\left(\\mathbf{x}(n) - \\mathbf{p}A\\right)^T\\mathbf{C}_x^{-1}\\left(\\mathbf{x}(n) - \\mathbf{p}A\\right)\\right)',
            },
          ],
          answer: {
            sentence:
              'The joint density is a product of $N$ independent correlated two-channel Gaussians with covariance $\\mathbf{C}_x = \\sigma_w^2\\mathbf{q}\\mathbf{q}^T + \\sigma_v^2\\mathbf{I}$.',
          },
        },
        {
          label: 'c',
          prompt:
            'Find the ML estimator $\\hat{A}_{ML}$, simplify it as far as possible, and show it is a linear combiner of the two channels. Interpret.',
          steps: [
            {
              title: 'Set the score to zero in vector form',
              body: 'Differentiating the log-likelihood and setting it to zero yields the whitened-projection estimator.',
              latex:
                '\\hat{A}_{ML} = \\frac{1}{N\\,\\mathbf{p}^T\\mathbf{C}_x^{-1}\\mathbf{p}}\\;\\mathbf{p}^T\\mathbf{C}_x^{-1}\\sum_{n=0}^{N-1}\\mathbf{x}(n)',
            },
            {
              title: 'Simplify using orthogonality',
              body: 'Inverting the $2\\times 2$ covariance and multiplying by $\\mathbf{p}$ eliminates $\\sigma_w^2$ because $\\mathbf{p} \\perp \\mathbf{q}$, giving $\\mathbf{p}^T\\mathbf{C}_x^{-1} = \\frac{1}{\\sigma_v^2}[1, -1]$.',
              latex:
                '\\hat{A}_{ML} = \\frac{1}{N}\\sum_{n=0}^{N-1}\\frac{x_1(n) - x_2(n)}{2}',
            },
            {
              title: 'Interpret the differential combiner',
              body: 'Subtracting the two wires cancels $w(n)$ sample by sample regardless of $\\sigma_w^2$, while averaging the two opposite copies of $A$ halves the thermal noise: $\\frac{x_1 - x_2}{2} = A + \\frac{v_1 - v_2}{2}$. Averaging over $n$ then gives the sample mean.',
            },
          ],
          answer: {
            sentence:
              'The ML estimator reduces to differential signaling: take half the difference between the wires at each instant to cancel $w(n)$, then average over $N$ samples.',
            latex:
              '\\hat{A}_{ML} = \\frac{1}{N}\\sum_{n}\\frac{x_1(n) - x_2(n)}{2}',
          },
        },
        {
          label: 'd',
          prompt:
            'Find the bias and variance of $\\hat{A}_{ML}$ and discuss its sensitivity to $\\sigma_w^2$ and $\\sigma_v^2$.',
          steps: [
            {
              title: 'Average N independent differential samples',
              body: 'Each differential sample $\\frac{x_1(n) - x_2(n)}{2}$ follows $N(A, \\sigma_v^2/2)$, and the $N$ instants are independent.',
              latex:
                'E\\{\\hat{A}_{ML}\\} = A, \\qquad \\operatorname{Var}\\{\\hat{A}_{ML}\\} = \\frac{\\sigma_v^2}{2N}',
            },
            {
              title: 'Check sensitivity to both noise powers',
              body: 'Neither the estimate nor its variance depends on $\\sigma_w^2$, giving complete rejection of the common-mode interference. Only the thermal noise $\\sigma_v^2$ remains, reduced by $2$ across the two wires and by $N$ across time.',
            },
          ],
          answer: {
            sentence:
              'The estimator is unbiased with variance $\\sigma_v^2 / (2N)$, completely independent of the interference power $\\sigma_w^2$.',
            latex:
              'E\\{\\hat{A}_{ML}\\} = A, \\qquad \\operatorname{Var} = \\frac{\\sigma_v^2}{2N}',
          },
        },
        {
          label: 'e',
          prompt: 'Is $\\hat{A}_{ML}$ consistent? Is it efficient?',
          steps: [
            {
              title: 'Check consistency and efficiency',
              body: 'It is consistent because it is unbiased and its variance $\\sigma_v^2/(2N) \\to 0$ as $N \\to \\infty$. It is efficient because the score factors as $N\\mathbf{p}^T\\mathbf{C}_x^{-1}\\mathbf{p}(\\hat{A}_{ML} - A)$, achieving the Cramér–Rao bound with equality.',
              latex:
                '\\frac{\\partial \\ln f}{\\partial A} = N\\,\\mathbf{p}^T\\mathbf{C}_x^{-1}\\mathbf{p}\\left(\\hat{A}_{ML} - A\\right) \\;\\Longrightarrow\\; \\text{efficient}',
            },
          ],
          answer: {
            sentence:
              'It is both consistent (unbiased with vanishing variance) and efficient (certified by the score factorization).',
          },
        },
        {
          label: 'f',
          prompt:
            '(Extra) What changes in parts (c) and (d) if the sign of $A$ is NOT inverted on the second wire?',
          steps: [
            {
              title: 'Re-run the simplification with p = [1, 1]ᵀ',
              body: 'Now $\\mathbf{p}$ is parallel to $\\mathbf{q}$ instead of orthogonal, so $\\mathbf{p}^T\\mathbf{C}_x^{-1} = \\frac{1}{\\sigma_v^2 + 2\\sigma_w^2}[1, 1]$ and the ML estimator averages the wire sum instead of the difference.',
              latex:
                '\\hat{A}_{ML} = \\frac{1}{N}\\sum_{n}\\frac{x_1(n) + x_2(n)}{2}, \\qquad \\frac{x_1 + x_2}{2} = A + w(n) + \\frac{v_1 + v_2}{2}',
              note: 'The printed solution writes $(v_1 - v_2)/2$ by carry-over from part (c). With $x_2 = A + w + v_2$, the half-sum has a plus sign, though the variance is identical.',
            },
            {
              title: 'Compute the resulting variance',
              body: 'Adding the wires no longer cancels $w(n)$, so the full interference variance $\\sigma_w^2$ enters every sample.',
              latex:
                '\\operatorname{Var}\\{\\hat{A}_{ML}\\} = \\frac{2\\sigma_w^2 + \\sigma_v^2}{2N}',
            },
          ],
          answer: {
            sentence:
              'The estimator remains ML and efficient for this modified model, but its variance rises from $\\sigma_v^2/(2N)$ to $(2\\sigma_w^2 + \\sigma_v^2)/(2N)$ because the signal and interference are no longer orthogonal.',
            latex:
              '\\operatorname{Var} = \\frac{2\\sigma_w^2 + \\sigma_v^2}{2N} \\;\\text{ (vs. } \\tfrac{\\sigma_v^2}{2N} \\text{ with the flip)}',
          },
        },
      ],
    },
  ],
}
