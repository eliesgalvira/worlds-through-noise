import type { LessonRecord } from '@/domain/types.ts'

export const detectionLesson: LessonRecord = {
  route: 'detection',
  ordinal: '02',
  title: 'Detection',
  thesis:
    'A detector never discovers the truth. It spends a false-alarm budget where the evidence is strongest, and every formula in Topic 2 is bookkeeping for that purchase.',
  intro: [
    'Radar, anemia screening, stored bits, covert transmissions: in every exam problem two machines could have dealt the trace you hold, and a rule must pick one while owning its mistakes. The likelihood ratio, the Q function, the matched filter and the chi-squared tail are all shadows of one picture: two overlapping piles and a boundary you are free to move.',
    'This lesson builds the picture first. Each module hands you the piles and makes you move the boundary. The Neyman-Pearson lemma then reads like a description of what your hands already did.',
  ],
  modules: [
    {
      id: 'D1',
      title: 'One trace, two machines',
      question:
        'Why does even a good detector make mistakes, and what can more data do about them?',
      trap: 'A binary detector chooses between two hypotheses, $\\mathcal{H}_0$ (nothing there) and $\\mathcal{H}_1$ (something there), with a rule like “decide $\\mathcal{H}_1$ if $x > \\gamma$”, where $\\gamma$ is a threshold. Written that way, it sounds as if the detector knew something. It knows nothing about the trace in front of it, because both hypotheses can produce every value of $x$. And the reflex “large $x$ means signal present” is one the exams exploit on purpose. In the anemia screen below the sick population has the lower blood ferritin, so the rule points the other way.',
      object:
        'Picture two dealing machines and the piles of numbers they produce. Under $\\mathcal{H}_0$ the machine deals from a Gaussian centred at $m_0$, and under $\\mathcal{H}_1$ from one centred at $m_1$. Where the two piles overlap, a single number is honestly compatible with both machines, and that overlap is where every false alarm and every miss is made. A detector is nothing more than a cutoff drawn through this picture.',
      payoff:
        'The two shaded areas are the two error probabilities. The red one is the share of the healthy pile below the cutoff, $P_{FA}$, and the amber one the share of the anemic pile above it, $P_M = 1 - P_D$. Moving the cutoff trades one for the other, and where the piles overlap no cutoff removes both. Averaging changes the piles themselves. The sample mean $T(\\mathbf{x}) = \\frac{1}{N}\\sum_n x_n$ has the two laws $\\mathcal{N}(m_0, \\sigma^2/N)$ and $\\mathcal{N}(m_1, \\sigma^2/N)$, so each pile narrows by $\\sqrt{N}$ around its own mean while no single reading gets cleaner. That only helps a cutoff that stands between the two means: with the cutoff at 30 the narrower anemic pile lies almost whole on the wrong side. Even the direction of the inequality comes from the picture and not from habit. The $\\mathcal{H}_1$ pile sits on the left, $m_1 < m_0$, so the test decides $\\mathcal{H}_1$ for small averages. The two dots on the cutoff are the heights of the two piles there, and their ratio is the likelihood ratio of the first equation.',
      equations: [
        {
          sentence:
            'Evidence is comparative: how ordinary is this trace under $\\mathcal{H}_1$ versus under $\\mathcal{H}_0$.',
          latex:
            'L(\\mathbf{x}) = \\frac{f(\\mathbf{x}\\mid\\mathcal{H}_1)}{f(\\mathbf{x}\\mid\\mathcal{H}_0)} \\;\\underset{\\mathcal{H}_0}{\\overset{\\mathcal{H}_1}{\\gtrless}}\\; \\eta',
          caption:
            '$\\eta$ is a threshold on the ratio, not on ferritin. Because $m_1 < m_0$, $L(\\mathbf{x}) > \\eta$ is the same test as $T(\\mathbf{x}) < \\gamma$, the cutoff of the figure. The readout under the figure gives $L$ at the cutoff.',
        },
        {
          sentence:
            'For Gaussian means the likelihood ratio collapses the whole vector to the sample mean.',
          latex:
            'T(\\mathbf{x}) = \\tfrac{1}{N}\\mathbf{1}^T\\mathbf{x} \\sim \\mathcal{N}\\!\\left(m_i,\\ \\tfrac{\\sigma^2}{N}\\right) \\text{ under } \\mathcal{H}_i',
          caption:
            'In the figure $\\sigma = 11$ and the piles of the second step have spread $11/\\sqrt{N}$. The $\\sqrt{N}$ tightening is the processing gain: the energy-to-noise ratio $ENR = N(m_1 - m_0)^2/\\sigma^2$ grows linearly with $N$.',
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
          'Up. A higher cutoff calls anemia on a wider range of readings, so fewer anemic patients slip past it. The price is paid on the other pile: more healthy patients now fall below the cutoff and are alarmed. Where the two piles overlap, a cutoff can only trade one mistake for the other.',
      },
      transfer:
        'Midterm Apr 2025: ferritin screen with $m_0 > m_1$. Write the test, note the flipped inequality, and give $P_{FA}$ and $P_D$ as $Q$-functions of the threshold on the sample mean.',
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
      trap: 'The exam asks for “the threshold for $P_{FA} \\leq \\alpha$” and the answer comes out as a formula with an inverse $Q$ function in it, which looks like an incantation. Name its parts first. $\\alpha$ is the false-alarm probability you are willing to tolerate, a number like 0.05 that someone in authority hands you. $Q(u)$ is the area of the tail of a standard Gaussian to the right of $u$. So $Q^{-1}(\\alpha)$ answers one question: how many spreads out must I stand for the tail beyond me to have area $\\alpha$? Named, the formula is less magic, but it is still not a picture.',
      object:
        'Here is the picture. The noise pile is a reservoir of probability, and $\\alpha$ is the fraction of it you are licensed to spill. The threshold is a dam. Whatever lies beyond it under $\\mathcal{H}_0$ is spilled budget, the false alarms. Whatever lies beyond it under $\\mathcal{H}_1$ is caught signal, the detections.',
      payoff:
        'The hatched red area is $\\alpha$ and the green area is $P_D$. The dam rests where the red area equals the budget, $Q^{-1}(\\alpha)$ spreads above the centre of the noise pile, and that is all the threshold formula says: $\\gamma = \\sigma_y\\,Q^{-1}(\\alpha)$ for a statistic with zero mean and spread $\\sigma_y$ under $\\mathcal{H}_0$. Under the axis the separation $\\sqrt{\\mathrm{ENR}}$ splits at the threshold into $Q^{-1}(\\alpha)$ and what is left, and the green area is the tail beyond that remainder: $P_D = Q(Q^{-1}(\\alpha) - \\sqrt{\\mathrm{ENR}})$. Every threshold is one point of the other plot, and together they draw the ROC, the receiver operating characteristic: the complete menu of exchanges this sensor offers. Its slope where you stand is the likelihood ratio at the threshold, so the first false alarms buy the most. No choice of threshold leaves the menu. Only more energy buys a better one, through more samples, less noise or means further apart, and then the point rises straight up, because the budget fixes the threshold from the noise pile alone. The last step counts both mistakes in one number, $P_e = (1-p)\\,\\alpha + p\\,(1 - P_D)$, where $p$ is the share of the time the signal is there. Energy shortens the second term for every prior and cannot touch the first.',
      equations: [
        {
          sentence:
            'Spend the budget exactly, then read the detection probability from the same geometry.',
          latex:
            '\\gamma_y = \\sigma_y\\, Q^{-1}(\\alpha), \\qquad P_D = Q\\!\\left(Q^{-1}(\\alpha) - \\sqrt{\\mathrm{ENR}}\\right)',
          caption:
            'Real data: $ENR = NA^2/\\sigma^2$ for a DC level, $d_M^2 = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a}$ for a known difference in colored noise. Complex pulse in complex noise: $SNR_y = 2|A|^2\\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{p}$, the 2 because $\\mathrm{Re}\\{z\\}$ keeps half the noise power.',
        },
        {
          sentence:
            'Count both mistakes, each weighted by how often its hypothesis occurs, and the total error depends only on the prior, the budget and the distance.',
          latex:
            'P_e = (1-p)\\,\\alpha + p\\,(1 - P_D) = (1-p)\\,\\alpha + p\\,Q\\!\\left(d_M - Q^{-1}(\\alpha)\\right)',
          caption:
            '$p = \\Pr\\{\\mathcal{H}_1\\}$ and $d_M = \\sqrt{\\mathrm{ENR}}$ is the Mahalanobis distance, the separation in the figure. With $\\alpha$ fixed, $d_M$ appears only inside the $Q$, which is a decreasing function, so a larger distance lowers $P_e$ for every prior $p \\in (0, 1)$, known or not. What remains when $d_M \\to \\infty$ is $(1-p)\\,\\alpha$, the false alarms you allowed.',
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
          'The budget fixes the threshold from the noise pile alone, so the false alarms cannot change. Doubling $N$ doubles the energy collected and moves the signal pile away by a factor $\\sqrt{2}$, so more of it lies above the same threshold. The point rises straight up, and no choice of threshold on the old curve could have reached it.',
      },
      transfer:
        'Every NP exam question ends the same way: “obtain the threshold for $P_{FA} \\leq \\alpha$ and the resulting $P_D$.” Practice reading both areas before touching algebra. The algebra only names the two areas.',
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
      trap: 'When the signal is a known pulse, a fixed vector of samples $\\mathbf{p}$ scaled by an amplitude $A$, the formula sheet gives the optimal detector as one line of matrix algebra with the inverse of the noise covariance $\\mathbf{C}_w$ in the middle. Memorized, it is the output of a symbol-pushing machine, and it leaves you helpless the moment the exam changes the noise or asks you to design the pulse. The natural guess is simpler: correlate the data with the pulse you are looking for. Whether that guess survives noise that is louder in some directions than in others is what the figure lets you test.',
      object:
        'Move to signal space, where the whole observation vector is one point. The noise turns that point into a cloud around the centre of each hypothesis, around $\\mathbf{0}$ when there is no pulse and around $A\\mathbf{p}$ when there is. White noise makes a round cloud. Colored noise makes a tilted ellipse, louder along some directions than along others. A linear detector is nothing but a direction to project onto, a line on which the two clouds cast their shadows. It is chosen so that the two shadows stand as far apart as possible, counted in widths of the noise shadow.',
      payoff:
        'A detector is scored by the gap between its two piles of scores, counted in noise widths, and the square of that gap is its output SNR. Along the pulse the shadow of the pulse is longest, but the detector also collects the loud noise, so the widest gap lies toward the quiet axis. The other steps reach that direction without a search. Whitening, $\\mathbf{y} = \\mathbf{C}_w^{-1/2}\\mathbf{x}$, is a change of coordinates. A detector carried along keeps every score, so whitening by itself gains nothing. What it changes is the picture: in round noise every direction is one width wide, the gap is the length of the shadow of the pulse, and the best detector points straight at the whitened pulse $\\mathbf{C}_w^{-1/2}\\mathbf{p}$. That is the matched filter. Carried back to the original plane it is multiplied by $\\mathbf{C}_w^{-1/2}$ once more and becomes $\\mathbf{h} \\propto \\mathbf{C}_w^{-1}\\mathbf{p}$, each part of the pulse divided by the noise power along its axis. One move, make the noise round and then match, gives the whole family. The matched filter is the white case, $\\mathbf{h} \\propto \\mathbf{p}$. The generalized matched filter is the colored case. The Mahalanobis distance is length measured after whitening, and the widest gap of the figure is $d_M = \\sqrt{A^2\\,\\mathbf{p}^T\\mathbf{C}_w^{-1}\\mathbf{p}}$. Pulse design follows too: put the transmit energy along the eigenvector where the noise is quietest, which gives $SNR_{opt} = 2|A|^2 E_p/\\lambda_{\\min}$ for complex data.',
      equations: [
        {
          sentence:
            'The NP detector for a known pulse in complex Gaussian noise $\\mathcal{CN}(\\mathbf{0}, \\mathbf{C}_w)$ projects the data onto the whitened-then-matched direction.',
          latex:
            'y = \\mathrm{Re}\\{A^*\\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{x}\\} \\;\\gtrless\\; \\gamma_y, \\qquad \\mathrm{SNR}_y = 2|A|^2\\,\\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{p}',
          caption:
            'The figure above is the real case, where the best separation is $d_M^2 = A^2\\mathbf{p}^T\\mathbf{C}_w^{-1}\\mathbf{p}$. With complex data, $\\mathrm{Re}\\{\\cdot\\}$ keeps half the noise power and the 2 appears.',
        },
        {
          sentence:
            'If the phase of A is unknown, project and take the magnitude instead. The exponential tail replaces the Q function.',
          latex:
            'y = |\\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{x}|^2, \\qquad \\gamma_{|\\cdot|} = -\\sigma_z^2 \\ln P_{FA}',
          caption:
            'Here $z = \\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{x}$ and $\\sigma_z^2 = \\mathbf{p}^H\\mathbf{C}_w^{-1}\\mathbf{p}$. $|z|^2$ of a complex Gaussian is exponential, a chi-squared with 2 degrees of freedom.',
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
          'Along the pulse the shadow of the pulse is longest, but the detector still collects part of the loud noise. Turning toward the quiet axis shortens the shadow a little and shrinks the noise width much more, so the gap counted in noise widths grows. Only when the pulse lies exactly on an axis of the noise, an eigenvector of $\\mathbf{C}_w$, is the pulse direction itself the best.',
      },
      transfer:
        'Midterm Oct 2025: two codewords in colored noise. Whiten, reduce to a distance comparison, then argue where codewords should be placed. All three parts are the same squeeze.',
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
      trap: 'Sometimes the detector does not know the waveform at all. It only knows that a transmission would raise the received power from the noise floor $\\sigma_w^2$ to $\\sigma_w^2 + P$. The one thing left to measure is energy, $y = \\sum_n x^2(n)$, and its thresholds come from chi-squared tables, which look like a separate theory. A second listener makes the comparison sharp: the receiver the transmission is meant for, who knows the waveform and reads the same samples.',
      object:
        'Picture a loudness gauge. It squares every sample and adds the squares, and its reading is a random bump, near $N\\sigma_w^2$ with noise alone and near $N(\\sigma_w^2 + P)$ with the signal. Chi-squared is the honest name for the law of a sum of squared Gaussians, skewed and wide when few samples have been added. The figure sets this gauge beside the receiver that knows the waveform, and both spend the same budget of false alarms.',
      payoff:
        'Both detectors are read the same way, by the gap between their two piles counted in noise widths. Averaging $N$ squares leaves the two piles of the energy $P$ apart and narrows them like $1/\\sqrt{N}$, so the gap of the energy detector is $\\sqrt{N/2}\\,P/\\sigma_w^2$. The receiver adds up the waveform itself, and its gap is $\\sqrt{NP/\\sigma_w^2}$. Both grow like $\\sqrt{N}$, but one goes with the power and the other with its square root, and at low SNR $\\sqrt{P/\\sigma_w^2}$ is far larger than $P/\\sigma_w^2$. That difference is the square-root law of covert communications. Let the power fade as the record grows, $P \\propto N^{-2/3}$, and the gap of the energy detector goes like $N^{-1/6}$ and closes, while the gap of the receiver goes like $N^{1/6}$ and opens. The detection probability of a warden who only measures power sinks toward his false-alarm rate, and that of the receiver climbs toward 1. Both approaches are slow, and the plot of detections against the record length shows how slow, up to a million samples. The chi-squared tables were never exotic. They are the shape a sum of squares must have, and for long records the Gaussian approximation of the second equation replaces them.',
      equations: [
        {
          sentence:
            'With only power to go on, the Neyman–Pearson (NP) test compares the measured energy with a chi-squared tail.',
          latex:
            'y = \\sum_{n=0}^{N-1} x^2(n), \\qquad P_D = Q_{\\chi^2_N}\\!\\left(\\frac{Q_{\\chi^2_N}^{-1}(P_{FA})}{1 + \\mathrm{SNR}}\\right)',
          caption:
            '$SNR = P/\\sigma_w^2$. For complex data the degrees of freedom double.',
        },
        {
          sentence:
            'For large $N$ the test statistic is approximately Gaussian. With low SNR ($P \\ll \\sigma_w^2$) both hypotheses have about the same spread, and the separation is $\\sqrt{N/2}\\,P/\\sigma_w^2$ for real samples ($\\sqrt{N}\\,P/\\sigma_w^2$ for complex ones).',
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
          'With two real samples the energy over the noise power is a chi-squared with two degrees of freedom, which is an exponential. Its tail above $\\gamma$ is $e^{-\\gamma/2}$ without the signal and $e^{-\\gamma/4}$ with it, so $P_D = P_{FA}^{\\sigma_0^2/\\sigma_1^2} = P_{FA}^{1/2}$: 0.32 at a budget of 0.1. Detecting by power alone is hungry for samples.',
      },
      transfer:
        'Final Jun 2026, Ex. 3: derive the test of the warden, apply the Gaussian approximation, then show that $P \\propto N^{-2/3}$ defeats the warden but not the receiver. Every step is a picture from this module.',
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
      trap: 'So far the two hypotheses were treated as equals. But often you know beforehand that one is more probable, the prior probabilities $P_0$ and $P_1$, and that the two kinds of mistake carry different prices, written $C_{ij}$ for the cost of deciding $i$ when the truth was $j$. The criteria that follow, MAP (choose the hypothesis most probable after seeing the data) and minimum Bayes risk, arrive with a threshold formula of their own and look like a second theory of detection to memorize.',
      object:
        'Make it concrete. A single bit is stored five times on an unreliable disk that flips each copy independently with probability $\\varepsilon$. The detector reads the five copies and counts the ones, and the count $k$ is all the evidence there is. A rule is a cut on that count: read a 1 from so many ones on. What a rule pays is the sum of its mistakes, each weighed by how often it happens and by its price.',
      payoff:
        'Over every count stand two bars: how often that count arises with a stored 0 and with a stored 1, each weighed by its prior and by the price of misreading it. A rule pays one of the two at each count, and the cheapest rule pays the shorter one everywhere. So the cut belongs where the shorter bar changes colour, which is where the likelihood ratio of the count crosses $\\eta = \\frac{P_0\\,(C_{10} - C_{00})}{P_1\\,(C_{01} - C_{11})}$. With equal priors and equal prices that is the middle, the majority vote. Make ones rare and three ones stop being convincing. Make a miss expensive and the cut slides back. A price moves the threshold exactly as a prior does, because each of them only multiplies one set of bars. Neyman–Pearson, MAP and minimum Bayes risk are one detector with three stories about where the threshold sits: a false-alarm budget, the prior odds, or the prior odds times the price ratio. The likelihood-ratio side of the test never changes. On an exam, “equally likely bits” or “a miss costs ten times more” are instructions for where to put $\\eta$.',
      equations: [
        {
          sentence:
            'Same likelihood ratio, threshold set by priors and prices rather than by a budget.',
          latex:
            '\\frac{f(\\mathbf{x}\\mid\\mathcal{H}_1)}{f(\\mathbf{x}\\mid\\mathcal{H}_0)} \\;\\underset{\\mathcal{H}_0}{\\overset{\\mathcal{H}_1}{\\gtrless}}\\; \\frac{P_0\\,(C_{10}-C_{00})}{P_1\\,(C_{01}-C_{11})} = \\eta_{MRB}',
          caption:
            'Minimum Bayes risk, MRB in the slides, which write this threshold $\\gamma_{MRB}$. With equal costs it reduces to MAP, and MAP with equal priors reduces to maximum likelihood. In the figure $\\eta$ is the ratio that the weights ask for, with no cost for a right decision.',
        },
        {
          sentence:
            'For $n$ repeated copies with flip probability $\\varepsilon$ the sufficient statistic is the count of ones $k$, binomial with $q_0 = \\varepsilon$ and $q_1 = 1 - \\varepsilon$, the chance that one copy reads 1 under each hypothesis.',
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
          'No. Three ones are 4 times likelier with a stored 1, but zeros are stored 9 times more often, so a count of three still comes more often from a 0. Four ones are 64 times likelier with a stored 1, and that beats the 9. The cut moves to four: a rare bit needs louder evidence.',
      },
      transfer:
        'Final Jun 2025, Ex. 1: unreliable disk with repetition code. Derive the count test, then answer how the threshold moves when the read-error probability or the bit prior changes.',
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
