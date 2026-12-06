import type { LessonRecord } from '@/domain/types.ts'

export const wienerLesson: LessonRecord = {
  route: 'wiener',
  ordinal: '04',
  title: 'Wiener filtering',
  thesis:
    'The Wiener filter is the bottom of a bowl. Everything else — normal equations, orthogonality, prediction, cancellation — is a way of describing where the bottom is.',
  intro: [
    'Topic 4 asks one question in four costumes: given an observed process $x(n)$ and a desired process $d(n)$, what fixed linear filter makes $\\mathbf{h}^H\\mathbf{x}(n)$ resemble $d(n)$ best in mean square? Identification, equalization, prediction and interference cancellation only differ in which wire carries which signal.',
    'The object to own is the error surface $\\xi(\\mathbf{h}) = P_d - 2\\operatorname{Re}\\{\\mathbf{h}^H\\mathbf{r}_{xd}\\} + \\mathbf{h}^H\\mathbf{R}_x\\mathbf{h}$: a bowl over filter space whose shape is set by $\\mathbf{R}_x$ and whose bottom is $\\mathbf{h}_{opt} = \\mathbf{R}_x^{-1}\\mathbf{r}_{xd}$. Topic 5 will roll a ball down this exact bowl, so time spent feeling its curvature pays twice.',
  ],
  modules: [
    {
      id: 'W1',
      title: 'The error bowl',
      question:
        'Where do the normal equations come from, and what does “orthogonality” mean physically?',
      trap: 'The Wiener filter’s defining result comes as two statements. The normal equations, $\\mathbf{R}_x\\mathbf{h}_{opt} = \\mathbf{r}_{xd}$ — where $\\mathbf{r}_{xd} = E\\{\\mathbf{x}(n)\\,d^*(n)\\}$ measures how the input correlates with the target — get memorized as “the formula.” And the orthogonality principle, $E\\{\\mathbf{x}(n)\\,e^*(n)\\} = \\mathbf{0}$, which says the optimal error $e(n)$ is uncorrelated with every input the filter can see, floats beside it as an unrelated slogan. They are one sentence said twice, and there is a place you can stand where that becomes plain.',
      object:
        'That place is a bowl. Every 2-tap filter $\\mathbf{h}$ is a point on the floor, and the height above it is the honestly computed error power $\\xi(\\mathbf{h})$. The bowl is elliptical: its axes are the eigenvectors of $\\mathbf{R}_x$ — the same terrain from Topic 1 — and its steepness along each axis is the eigenvalue. Somewhere on the floor is a single lowest point.',
      action:
        'Find it by feel. In the figure, the red arrow anchored at your filter is $E\\{\\mathbf{x}e^*\\}$, the correlation between the input and the residual error. Away from the bottom it is not zero — meaning the error still contains material the filter could have predicted from its input but did not — and it points downhill. Follow it and watch the side view: the error $e$ is a vector leaning over the plane of the inputs, and it straightens as you descend. At the bottom the arrow has shrunk to nothing and $e$ stands at exactly $90^\\circ$. That is the orthogonality principle, felt: the optimum is the point where the error has nothing left in common with the data. Then add noise to the input and watch the bottom itself retreat toward the origin.',
      payoff:
        'Standing at the bottom, the two statements merge: the normal equations are literally “the gradient of the bowl is zero here,” and zero gradient IS zero input–error correlation — $\\mathbf{R}_x\\mathbf{h} = \\mathbf{r}_{xd}$ and $E\\{\\mathbf{x}e^*\\} = \\mathbf{0}$ are the same sentence in two notations. The depth of the bowl is the minimum error, $\\xi_{\\min} = P_d - \\mathbf{h}_{opt}^H\\mathbf{r}_{xd}$, and the penalty for standing off-center by $\\Delta\\mathbf{h}$ is the bowl’s own quadratic, $\\Delta\\xi = \\Delta\\mathbf{h}^H\\mathbf{R}_x\\Delta\\mathbf{h}$. One boundary case is worth keeping: if $\\mathbf{r}_{xd} = \\mathbf{0}$, the bottom sits at $\\mathbf{h} = \\mathbf{0}$ — a filter cannot manufacture resemblance where no correlation exists.',
      equations: [
        {
          sentence:
            'The error power is a quadratic bowl over filter space; its unique minimum satisfies the normal equations.',
          latex:
            '\\xi(\\mathbf{h}) = P_d - \\mathbf{r}_{xd}^H\\mathbf{h} - \\mathbf{h}^H\\mathbf{r}_{xd} + \\mathbf{h}^H\\mathbf{R}_x\\mathbf{h}, \\qquad \\mathbf{R}_x\\,\\mathbf{h}_{opt} = \\mathbf{r}_{xd}',
        },
        {
          sentence:
            'At the optimum the error is statistically orthogonal to every observation the filter can see.',
          latex:
            'E\\{\\mathbf{x}(n)\\, e^*_{opt}(n)\\} = \\mathbf{0}, \\qquad \\xi_{min} = P_d - \\mathbf{h}_{opt}^H\\mathbf{r}_{xd}',
          caption:
            'And off the optimum: $\\xi = \\xi_{\\min} + \\Delta\\mathbf{h}^H\\mathbf{R}_x\\Delta\\mathbf{h}$ — the excess is the bowl itself. It is Pythagoras: $\\xi_{\\min}$ is the part of $e$ orthogonal to the inputs, the excess is the part still lying in their plane.',
        },
        {
          sentence:
            'Identifying a system probed with white symbols: noise on the filter input shrinks the bottom toward the origin and does not turn it.',
          latex:
            '\\mathbf{h}_{opt} = \\frac{SNR}{SNR+1}\\,\\mathbf{c}, \\qquad \\xi_{min} = \\sigma_{w_d}^2 + \\frac{P_s\\,\\|\\mathbf{c}\\|^2}{SNR+1}, \\qquad SNR = \\frac{P_s}{\\sigma_{w_x}^2}',
          caption:
            'Here $\\mathbf{x} = \\mathbf{s} + \\mathbf{w}_x$ and $d = \\mathbf{c}^H\\mathbf{s} + w_d$. Without input noise $\\mathbf{h}_{opt} = \\mathbf{c}$ whatever the color of $s(n)$; with a colored probe and input noise, the bottom also leaves the line through $\\mathbf{c}$.',
        },
      ],
      prediction: {
        question:
          'The input $x(n)$ is uncorrelated with $d(n)$. Where is the bottom of the bowl and how deep is it?',
        answer:
          'At $\\mathbf{h} = \\mathbf{0}$, with depth $\\xi_{\\min} = P_d$. The best the filter can do is stay silent; filtering cannot create correlation.',
      },
      transfer:
        'System identification (exam staple): $\\mathbf{x} = \\mathbf{s} + \\mathbf{w}_x$, $d = \\mathbf{c}^H\\mathbf{s} + w_d$ with white $s(n)$ gives $\\mathbf{h}_{opt} = \\frac{SNR}{SNR+1}\\,\\mathbf{c}$. Locate that answer on the bowl: set the input correlation to zero, raise the input noise, and check that the bottom slides along the line to $\\mathbf{c}$ without turning. Then say what changes if $s(n)$ is not white.',
      examRefs: [
        'Slides T4 Example 1: identification, $\\mathbf{h}_{opt} = \\frac{SNR}{SNR+1}\\mathbf{c}$',
        'Slides T4, orthogonality principle: $E\\{\\mathbf{x}(n)e_{opt}^*(n)\\} = \\mathbf{0}$ and the error orthogonal to the signal plane',
      ],
    },
    {
      id: 'W2',
      title: 'One knob against the jackhammer',
      question:
        'How does a reference microphone cancel noise it never measures cleanly?',
      trap: 'A canceller with one coefficient — output $z(n) = x(n) - h\\,y(n)$, a single scalar gain $h$ — looks too small to be an exam problem. Yet the June 2026 final builds its entire filtering exercise on exactly this, because every Wiener idea already lives inside that one knob.',
      object:
        'Give the signals a home: a concert hall with roadwork outside. Microphone 1 records the music you want plus the jackhammer you don’t: $x = s + w$. Microphone 2, placed near the window, hears mostly jackhammer plus a small leak of music, measured by a number $\\alpha$ between 0 and 1: $y = \\alpha s + w$. The knob $h$ decides how much of microphone 2 to subtract from microphone 1. Turn it too little and jackhammer survives; turn it too much and you begin subtracting the leaked copy of the music itself.',
      action:
        'Turn the knob in the figure and watch the residual power $P_z = (1-h\\alpha)^2 + (1-h)^2$ trace a parabola — a one-dimensional slice of the Wiener bowl. It is the sum of two smaller parabolas: the music that survives, $A^2 = (1-h\\alpha)^2$, and the jackhammer that survives, $B^2 = (1-h)^2$. Find the quietest point by hand, then check it against the formula $h_{opt} = \\frac{\\alpha+1}{\\alpha^2+1}$, and compare the cleaned trace with the clean music drawn behind it. Then move the microphone instead of the knob: slide $\\alpha$ toward 0 and cancellation becomes perfect ($h_{opt} = 1$: all jackhammer gone, music untouched); slide $\\alpha$ toward 1 and the two microphones hear the same thing — subtracting one from the other now removes music and noise alike.',
      payoff:
        'The design rule falls out of the physics rather than the algebra: the reference sensor must hear the interference, not the signal — the cleaned SNR, $1/\\alpha^2$, explodes as $\\alpha \\to 0$ and falls back to the raw microphone’s 0 dB as $\\alpha \\to 1$. Keep this tiny system in mind for Topic 5: replace your knob-turning hand with a rule that senses the slope of the parabola and steps downhill, and you will have invented LMS.',
      equations: [
        {
          sentence:
            'One coefficient, one parabola: the canceller’s residual power and its minimizing gain.',
          latex:
            'P_z(h) = (1-h\\alpha)^2 + (1-h)^2, \\qquad h_{opt} = \\frac{\\alpha+1}{\\alpha^2+1}',
          caption:
            'Unit-power music and noise, uncorrelated. $\\alpha = 0$ gives $h_{opt} = 1$ and total cancellation.',
        },
        {
          sentence:
            'In general form: the scalar Wiener filter is a correlation divided by a power.',
          latex:
            'h_{opt} = \\frac{r_{yx}}{P_y}, \\qquad \\xi_{min} = \\sigma_x^2\\,(1 - |\\rho_{xy}|^2)',
          caption:
            'Here the filter input is mic 2, $y$, and the reference is mic 1, $x$. $\\rho_{xy}$ is their correlation coefficient, and $|\\rho_{xy}|^2$ is the fraction of the reference’s power a one-tap filter can remove. Check: $r_{yx} = \\alpha + 1$ and $P_y = \\alpha^2 + 1$.',
        },
      ],
      prediction: {
        question: 'With $\\alpha = 1/2$, can the jackhammer be fully removed?',
        answer:
          'No. $h_{opt} = 6/5$ gives $A = 2/5$ and $B = -1/5$: the music is dented and some jackhammer is left, with an SNR of $1/\\alpha^2 = 4$. Once the reference is contaminated, cancellation and self-erasure trade against each other.',
      },
      transfer:
        'Final Jun 2026, Ex. 2(a–d): derive $P_z$, minimize, express $z = As + Bw$, and answer where to put the microphone. Then keep going — parts (e–g) hand the same knob to LMS.',
      examRefs: [
        'Final Jun 2026, Ex. 2: two-microphone canceller, scalar Wiener + LMS',
        'Slides T4: fetal ECG and helicopter cancellation architectures',
      ],
    },
    {
      id: 'W3',
      title: 'A signal that remembers is a signal you can predict',
      question:
        'Why does a linear predictor separate tones from noise — without being told any frequencies?',
      trap: 'Two claims from the lecture notes: “the prediction-error filter is a whitening filter,” and “the ALE separates narrowband signals from wideband noise.” Heard cold, they sound like two more facts to file. They are one fact about memory — the memory you learned to measure with the autocorrelation in Topic 1 — and a predictor makes it audible.',
      object:
        'A one-step predictor bets on the next sample using the previous $Q$ samples. Its only ammunition is correlation: a tone, whose autocorrelation never decays, is perfectly predictable from its past; white noise, whose autocorrelation is a single spike, is a coin flip no history can call. Feed the predictor tone-plus-noise and it can only chase the part with memory. Its output is a cleaned tone; its error, $e(n)$, is whatever refused to be predicted — the noise.',
      action:
        'In the figure, slide the tone’s SNR and watch the optimal predictor split a real signal into two traces: the prediction $y(n)$ closes in on the hidden tone, and the error $e(n)$ keeps the noise. Then look at the frequency response of the prediction-error filter (input minus prediction). As the SNR grows, a notch digs itself into the response exactly at the tone frequency — and nobody told the filter that frequency. The autocorrelation did. Now count. The figure’s tones are real cosines, and a real cosine is two spectral lines, at $+f_0$ and $-f_0$: with $Q = 1$ the filter has one zero and cannot reach either line; with $Q = 2$ both notches appear. Switch to two tones and find the first $Q$ that digs all four.',
      payoff:
        'Three exam objects collapse into this one behavior. The adaptive line enhancer (ALE) is this predictor with a delay chosen long enough that the wideband part forgets itself while the narrowband part still remembers. The whitening interpretation is this predictor with enough taps: it eats all the memory, leaving a white error — the principle behind DPCM and speech coding. And the eigen-story from Topic 1 closes the loop: as $\\sigma^2 \\to 0$, $\\mathbf{R}_x$ loses rank, $\\xi_{\\min} \\to 0$, and the error filter pins a zero on the unit circle at $e^{j2\\pi f_0}$. Prediction is the autocorrelation, weaponized.',
      equations: [
        {
          sentence:
            'The one-step predictor and its floor: what remains is what has no memory.',
          latex:
            '\\mathbf{R}_x\\,\\mathbf{h}_{opt} = \\mathbf{r}_x, \\qquad \\xi_{min} = r_x(0) - \\mathbf{r}_x^H\\mathbf{h}_{opt}',
        },
        {
          sentence:
            'For one complex tone $A e^{j2\\pi f_0 n}$ in white noise the optimum is a steering vector scaled by how much memory survives the noise.',
          latex:
            '\\mathbf{h}_{opt} = \\mathbf{s}(-f_0)\\, e^{-j2\\pi f_0}\\, \\frac{\\mathrm{SNR}}{1 + Q\\cdot\\mathrm{SNR}}, \\qquad \\xi_{min} = \\sigma_w^2\\left(1 + \\frac{\\mathrm{SNR}}{1+Q\\cdot\\mathrm{SNR}}\\right)',
          caption:
            'With $\\mathbf{s}(-f_0) = [1,\\ e^{-j2\\pi f_0},\\ \\dots,\\ e^{-j2\\pi f_0(Q-1)}]^T$ and $SNR = |A|^2/\\sigma_w^2$. $SNR \\to 0$: the filter gives up ($\\mathbf{h} \\to \\mathbf{0}$, $\\xi_{\\min} \\to r_x(0)$). $SNR \\to \\infty$ at fixed noise: the prediction holds the whole tone, the error filter has a null at $f_0$, and $\\xi_{\\min} \\to \\sigma_w^2(1 + 1/Q)$: the noise of the new sample plus the noise the $Q$ taps let through. Only if $\\sigma_w^2 \\to 0$ does $\\xi_{\\min} \\to 0$.',
        },
        {
          sentence:
            'A real tone is two complex tones, so it costs two zeros: the noiseless predictor of one real cosine has exactly two taps.',
          latex:
            'A\\cos(2\\pi f_0 n + \\varphi) = \\tfrac{A}{2}e^{j\\varphi}e^{j2\\pi f_0 n} + \\tfrac{A}{2}e^{-j\\varphi}e^{-j2\\pi f_0 n} \\;\\Longrightarrow\\; H_{eq}(z) = 1 - 2\\cos(2\\pi f_0)\\,z^{-1} + z^{-2}',
          caption:
            'That is $\\mathbf{h}_{opt} = [2\\cos 2\\pi f_0,\\ -1]^T$, with zeros at $e^{\\pm j2\\pi f_0}$. $M$ complex tones need $Q \\geq M$ complex taps; $M$ real tones need $Q \\geq 2M$ real taps.',
        },
      ],
      prediction: {
        question:
          '$M$ distinct complex tones $A_k e^{j2\\pi f_k n}$ in noise. What is the minimum predictor length that can cancel them all as $\\sigma^2 \\to 0$? And if the $M$ tones are real cosines?',
        answer:
          '$Q = M$: the error filter needs $M$ zeros on the unit circle, one per tone — equivalently $\\mathbf{R}_t$ has rank $M$. A real cosine is two complex tones, at $\\pm f_k$, so $M$ real cosines need $Q = 2M$ real taps. The figure shows it: one real tone needs $Q = 2$, two need $Q = 4$.',
      },
      transfer:
        'Exercise 5.1 (ALE / spectrum overlay): choose the decorrelation delay $D$ so the wideband channel forgets itself but the narrowband channels do not, then explain what appears at $y(n)$ and at $e(n)$.',
      examRefs: [
        'Slides T4 Examples 3–5: carrier recovery, multi-tone prediction, ALE',
        'Final Jan 2026, Ex. 2 (d–g): pilot-tone predictor, $SNR_{out} = Q \\cdot SNR$',
        'Exercise collection, Ex. 4.19: frequencies of $M$ complex tones from the zeros of the error filter',
        'Final Jun 2025, Ex. 3: echo cancellation with regularized $\\mathbf{R}_x$ (adds $\\alpha\\mathbf{I}$ — shifts every eigenvalue)',
      ],
    },
    {
      id: 'W4',
      title: 'Clean it or undo it: taps are bought with correlation',
      question:
        'How many taps does a noisy signal deserve, and why does the best equalizer refuse to invert the channel?',
      trap: 'Two exam requests look like different chapters: “design a Wiener filter of length $M$ to estimate $s(n)$ from $x(n) = s(n) + w(n)$,” and “design an equalizer for the channel $\\mathbf{c}$.” Both are the normal equations again, $\\mathbf{R}_x\\mathbf{h}_{opt} = \\mathbf{r}_{xd}$; only the wire that carries $d(n)$ changes. What the formula hides is the judgment it makes: how much to trust each sample when part of it is noise.',
      object:
        'Two machines. The denoiser is handed a signal with memory, $s(n) = a\\,s(n-1) + v(n)$, buried in white noise, and must return $s(n)$. Its reference is $d(n) = s(n)$, so $\\mathbf{r}_{xd}$ is just $r_s(0), r_s(1), \\dots$ and $\\mathbf{R}_x$ is the same autocorrelation with $\\sigma_w^2$ added on the diagonal. The equalizer is handed symbols smeared by a channel, $x(n) = \\sum_k c_k^*\\,s(n-k) + w(n)$, and must return the symbol a little late: $d(n) = s(n - n_0)$.',
      action:
        'In the figure, start on the denoiser, which opens on the numbers of Exercise 4.1, and read its two taps and its error straight off the plot. Add taps one at a time: the error curve drops, then lies down on a floor, because samples far in the past remember little of $s(n)$. Slide the memory $a$ to zero and every tap but the first dies. Then switch to the equalizer and sweep the SNR. At low SNR the taps copy the channel backwards: a matched filter, which only gathers the symbol’s energy. At high SNR the eight taps approximate the channel’s inverse and the end-to-end response is nearly flat. Reduce the length to two taps and look for the dip that remains.',
      payoff:
        'One sentence covers both machines: a Wiener filter spends its taps where the correlation is, and discounts everything by the noise. For the denoiser that gives $\\xi_{\\min} = \\sigma_w^2 h_0$: price the first tap and you have priced the whole filter. For the equalizer it puts $\\frac{1}{SNR}\\mathbf{I}$ inside the inverse. That term is why the optimum never fully inverts a weak channel: the finite-length zero-forcer minimizes residual interference and can amplify noise, and the bowl counts both.',
      equations: [
        {
          sentence:
            'Denoising in white noise: the cross-correlation is the signal’s own autocorrelation, and the noise only loads the diagonal.',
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
            '$SNR \\to \\infty$: $(\\mathbf{C}^H\\mathbf{C})^{-1}\\mathbf{C}^H\\boldsymbol{\\delta}$, the zero-forcer. $SNR \\to 0$: $\\mathbf{h}_{opt} \\to SNR\\cdot\\mathbf{C}^H\\boldsymbol{\\delta}$, the filter matched to the channel, $[c_{L-1}^*, \\dots, c_0^*]^T$ for $Q = L$ and $n_0 = L-1$.',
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
          'In Exercise 4.1 two taps leave $\\xi_{\\min} = 0.462$. How much lower does the error go with ten taps? With a hundred?',
        answer:
          'Barely. Ten taps reach $0.434$ and a hundred reach the same $0.434$: the raw correlation decays as $0.8^m$, and recent samples already carry most of that information. The tenth sample therefore adds very little. Of everything a causal filter can take off the raw error $\\sigma_w^2 = 1$, the first two taps already took $95\\%$.',
      },
      transfer:
        'Do Exercise 4.1 by hand and check it against the figure. Then Slides Example 2: write $\\mathbf{C}^H$ for $L = Q = 2$ and $n_0 = 1$, take both limits of the SNR, and say which one amplifies noise and why.',
      examRefs: [
        'Exercise collection, Ex. 4.1: AR(1) signal in white noise, $M = 2$',
        'Slides T4 Example 2: equalizer — zero-forcer at high SNR, matched filter at low SNR',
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
              body: 'Substitute both microphone models and collect the music and noise coefficients — $z(n)$ is a two-channel mixture with gains set by $h$.',
              latex:
                'z(n) = (s(n) + w(n)) - h(\\alpha s(n) + w(n)) = (1 - h\\alpha)\\,s(n) + (1 - h)\\,w(n)',
            },
            {
              title: 'Add powers of uncorrelated parts',
              body: 'No cross terms survive ($s \\perp w$, both unit power), so the powers of the two branches simply add.',
              latex: 'P_z = (1 - h\\alpha)^2 + (1 - h)^2',
            },
          ],
          answer: {
            sentence:
              'A one-dimensional parabola in $h$ — the W1 bowl, with one term trying to keep the music and the other trying to kill the noise.',
            latex: 'P_z = (1 - h\\alpha)^2 + (1 - h)^2',
          },
        },
        {
          label: 'b',
          prompt:
            'Find the $h$ minimizing $P_z$, and verify that $\\alpha = 0$ gives $h_{opt} = 1$, $P_z^{\\min} = 1$.',
          steps: [
            {
              title: 'Descend to the bottom of the bowl',
              body: 'Set the derivative to zero — the scalar normal equation.',
              latex:
                '\\frac{dP_z}{dh} = -2\\alpha(1 - h\\alpha) - 2(1 - h) = 0 \\;\\Longrightarrow\\; h_{opt} = \\frac{\\alpha + 1}{\\alpha^2 + 1}',
            },
            {
              title: 'Check the clean-reference case',
              body: 'With $\\alpha = 0$ the second microphone hears only the jackhammer: $h_{opt} = 1$ subtracts it exactly, and what remains is the unit-power music, $P_z^{\\min} = 1$ — total noise cancellation.',
            },
          ],
          answer: {
            sentence:
              'The optimal gain balances noise cancellation against music self-cancellation; a clean noise reference makes the cancellation perfect.',
            latex: 'h_{opt} = \\frac{\\alpha + 1}{\\alpha^2 + 1}',
          },
        },
        {
          label: 'c',
          prompt:
            'With $h = h_{opt}$, write $z(n) = A\\,s(n) + B\\,w(n)$, find $A$ and $B$, and obtain the SNR of $z(n)$ as a function of $\\alpha$.',
          steps: [
            {
              title: 'Substitute the optimal gain into both branches',
              body: 'Each coefficient becomes a rational function of $\\alpha$.',
              latex:
                'A = 1 - \\frac{(\\alpha+1)\\alpha}{\\alpha^2+1} = \\frac{1 - \\alpha}{\\alpha^2 + 1}, \\qquad B = 1 - \\frac{\\alpha+1}{\\alpha^2+1} = \\frac{\\alpha(\\alpha - 1)}{\\alpha^2 + 1}',
            },
            {
              title: 'Take the power ratio',
              body: 'Unit source powers make the SNR just $A^2/B^2$; the $(1-\\alpha)^2$ factors cancel.',
              latex:
                'SNR_z = \\frac{A^2}{B^2} = \\frac{(1-\\alpha)^2}{\\alpha^2(1-\\alpha)^2} = \\frac{1}{\\alpha^2}',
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
          steps: [
            {
              title: 'Read the design rule off the SNR',
              body: 'SNR $= 1/\\alpha^2$ wants $\\alpha$ as small as possible, ideally $0$. Physically: put the reference microphone outside, right next to the jackhammer and as far from the music as possible. Otherwise Wiener — minimizing total output power — will happily cancel the music too, since to a power-minimizer all power is equally offensive.',
            },
          ],
          answer: {
            sentence:
              'Place the reference where it hears the enemy and not the friend: $\\alpha \\to 0$. This is the general rule of Wiener noise cancellation, derived rather than recited.',
          },
        },
      ],
    },
    {
      id: 'wp-pilot-predictor',
      source: 'Final, January 7 2026, Ex. 2, parts d–g (of a–k)',
      title: 'Predicting a pilot tone out of the noise',
      why: 'The W3 predictor on the course’s favorite signal model $\\mathbf{R}_x = |A_0|^2\\mathbf{s}^*\\mathbf{s}^T + \\sigma^2\\mathbf{I}$: one matrix-inversion-lemma move gives $\\mathbf{h}_{opt}$ in closed form, and the payoff is an SNR multiplied by $Q$. Continues the pilot-tone detector from the Detection page.',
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
              body: 'The predictor reads the vector $\\mathbf{x}(n-1)$ of the $Q$ past samples, $x(n-1)$ to $x(n-Q)$, and outputs $\\hat{x}(n) = \\mathbf{h}^H\\mathbf{x}(n-1)$, its guess of the tone at time $n$. That prediction — not the raw sample — feeds the Neyman–Pearson detector of part (b), which compares its statistic against the threshold to decide tone present / tone lost.',
            },
          ],
          answer: {
            sentence:
              'Past window → predictor $\\mathbf{h}$ → predicted tone $\\hat{x}(n)$ → matched-filter detector. The predictor’s job is to pass the tone and starve the noise.',
          },
        },
        {
          label: 'e',
          prompt:
            'Find the Wiener solution $\\mathbf{h}_{opt}$ for the predictor and show it can be written as $\\mathbf{h}_{opt} = \\frac{SNR}{1 + Q\\,SNR}\\,e^{-j2\\pi f_0}\\,\\mathbf{s}^*$.',
          steps: [
            {
              title: 'Write the normal equations for prediction',
              body: 'The desired signal is the next sample, so the cross-correlation vector is the autocorrelation at lag $-1$; the data matrix is the tone-plus-noise workhorse.',
              latex:
                '\\mathbf{h}_{opt} = \\mathbf{R}_x^{-1}\\mathbf{r}_x(-1), \\qquad \\mathbf{R}_x = |A_0|^2\\,\\mathbf{s}^*\\mathbf{s}^T + \\sigma^2\\mathbf{I}, \\qquad \\mathbf{r}_x(-1) = |A_0|^2 e^{-j2\\pi f_0}\\,\\mathbf{s}^*',
            },
            {
              title: 'Invert rank-one-plus-identity with the inversion lemma',
              body: 'The lemma turns the inverse into identity minus a scaled projector onto the tone direction — no honest matrix inversion needed.',
              latex:
                '\\mathbf{R}_x^{-1} = \\frac{1}{\\sigma^2}\\left(\\mathbf{I} - \\frac{SNR}{1 + Q\\,SNR}\\,\\mathbf{s}^*\\mathbf{s}^T\\right)',
            },
            {
              title: 'Multiply and collapse',
              body: 'Using $\\mathbf{s}^T\\mathbf{s}^* = Q$, the two terms combine into a single coefficient in front of $\\mathbf{s}^*$.',
              latex:
                '\\mathbf{h}_{opt} = \\frac{SNR}{1 + Q\\,SNR}\\,e^{-j2\\pi f_0}\\,\\mathbf{s}^*',
              note: 'Shape: a matched filter pointed at the tone direction, scaled down by how much the noise is trusted; the $e^{-j2\\pi f_0}$ advances the phase by the one-step prediction.',
            },
          ],
          answer: {
            sentence:
              'The optimal predictor is a shrunk, phase-advanced matched filter along the tone’s steering vector.',
            latex:
              '\\mathbf{h}_{opt} = \\frac{SNR}{1 + Q\\,SNR}\\,e^{-j2\\pi f_0}\\,\\mathbf{s}^*',
          },
        },
        {
          label: 'f',
          prompt:
            'Find $SNR_{out} = P_{t_{out}}/P_{w_{out}}$ at the predictor output, in terms of $SNR$ and $Q$.',
          steps: [
            {
              title: 'Pass tone and noise through the filter separately',
              body: 'The tone projects fully onto $\\mathbf{h}_{opt}$ (coherent gain $Q$); the white noise only contributes through $\\|\\mathbf{h}_{opt}\\|^2$.',
              latex:
                'P_{t_{out}} = |A_0|^2\\left(\\frac{Q\\,SNR}{1 + Q\\,SNR}\\right)^2, \\qquad P_{w_{out}} = \\sigma^2\\|\\mathbf{h}_{opt}\\|^2 = \\sigma^2\\,\\frac{Q\\,SNR^2}{(1 + Q\\,SNR)^2}',
            },
            {
              title: 'Divide and cancel',
              body: 'The $(1+Q\\,SNR)^2$ denominators cancel and one factor of $Q\\,SNR$ survives.',
              latex: 'SNR_{out} = \\frac{P_{t_{out}}}{P_{w_{out}}} = Q\\,SNR',
            },
          ],
          answer: {
            sentence:
              'The predictor multiplies the SNR by the number of taps: $Q$ samples of a perfectly predictable tone average coherently while the noise averages incoherently.',
            latex: 'SNR_{out} = Q \\cdot SNR',
          },
        },
        {
          label: 'g',
          prompt:
            'How does using the predictor affect the detection probability of part (c) (Detection page)?',
          steps: [
            {
              title: 'Carry the improved SNR into the ROC',
              body: 'Strictly, the noise at the predictor output is no longer white, so the NP test should be re-derived. But if it can be taken as approximately white, the part-(c) formula applies with $SNR \\to Q\\,SNR$.',
              latex:
                'P_d = Q\\!\\left(Q^{-1}(P_{fa}) - \\sqrt{2N\\,Q\\,SNR}\\right)',
            },
          ],
          answer: {
            sentence:
              'The deflection gains a factor $\\sqrt{Q}$: every extra predictor tap works like lengthening the detector’s observation window.',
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
      why: 'The collection’s opening exercise and the numbers everyone should have solved once by hand: build $r_s(m)$ from the AR recursion (a Topic 1 move), fill the $2 \\times 2$ normal equations, and price the cleanup with the MMSE formula.',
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
              title: 'Milk the recursion for the autocorrelation',
              body: 'Multiply the recursion by $s(n-m)$ and take expectations: for $m \\geq 1$ the innovation $v(n)$ is uncorrelated with the past, giving a geometric decay; at $m = 0$ the innovation contributes.',
              latex:
                'r_s(m) = 0.8\\,r_s(m-1) \\; (m \\geq 1), \\qquad r_s(0) = \\frac{\\sigma_v^2}{1 - 0.8^2} = \\frac{0.49}{0.36} = \\frac{49}{36}',
            },
            {
              title: 'Add the white observation noise',
              body: 'Signal and noise are uncorrelated, so autocorrelations add; the noise only shows up at lag zero.',
              latex:
                'r_s(m) = \\frac{49}{36}\\,0.8^{|m|}, \\qquad r_x(m) = r_s(m) + \\delta(m)',
            },
          ],
          answer: {
            sentence:
              'A geometrically fading memory of about 1.36 at lag zero, plus a unit noise spike on top — the exact shape the P2 slider builds.',
            latex: 'r_x(m) = \\tfrac{49}{36}\\,0.8^{|m|} + \\delta(m)',
          },
        },
        {
          label: 'b',
          prompt:
            'Design a Wiener filter of length $M = 2$ to estimate $s(n)$ from the samples of $x(n)$.',
          steps: [
            {
              title: 'Fill the normal equations',
              body: 'The data correlation matrix uses $r_x$; the cross-correlation with the desired clean signal is just $r_s$ (the noise is uncorrelated with $s$).',
              latex:
                '\\begin{bmatrix} \\tfrac{49}{36}{+}1 & \\tfrac{49}{36}\\,0.8 \\\\[2pt] \\tfrac{49}{36}\\,0.8 & \\tfrac{49}{36}{+}1 \\end{bmatrix}\\begin{bmatrix} h_0 \\\\ h_1 \\end{bmatrix} = \\begin{bmatrix} \\tfrac{49}{36} \\\\[2pt] \\tfrac{49}{36}\\,0.8 \\end{bmatrix}',
            },
            {
              title: 'Solve the 2×2 system',
              body: 'Numerically: $r_x(0) = 2.361$, $r_x(1) = 1.089$, $r_s(0) = 1.361$. Cramer or elimination gives the pair of taps.',
              latex: '\\hat{s}(n) = 0.462\\,x(n) + 0.248\\,x(n-1)',
            },
          ],
          answer: {
            sentence:
              'The filter keeps less than half of the current sample and borrows a quarter of the previous one — averaging along the signal’s memory to dilute the memoryless noise.',
            latex: 'h_0 = 0.462, \\qquad h_1 = 0.248',
          },
        },
        {
          label: 'c',
          prompt: 'Compute the minimum mean squared error for $M = 2$.',
          steps: [
            {
              title: 'Use the MMSE shortcut',
              body: 'At the bottom of the bowl the error is the desired-signal power minus what the filter managed to explain.',
              latex:
                'E_{\\min} = r_s(0) - \\mathbf{h}^T\\mathbf{r}_{sx} = \\frac{49}{36} - \\left(0.462 \\cdot \\frac{49}{36} + 0.248 \\cdot \\frac{49}{36} \\cdot 0.8\\right) = 0.462',
            },
          ],
          answer: {
            sentence:
              'Staying silent would cost $r_s(0) \\approx 1.36$ and passing $x(n)$ through untouched would cost $\\sigma_w^2 = 1$; two taps bring the error down to $0.462$. That it equals $h_0$ is no accident: $\\xi_{\\min} = \\sigma_w^2 h_0$ whenever the noise is white, and here $\\sigma_w^2 = 1$.',
            latex: 'E_{\\min} = 0.462',
          },
        },
      ],
    },
  ],
}
