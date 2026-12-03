# Statistical Parametric Mapping (fMRI Statistics)

Once your fMRI time series have been preprocessed (realigned, coregistered, spatially normalised, and smoothed), the next step is **Statistical Parametric Mapping (SPM)**: fitting a multiple linear regression model at every single voxel in the brain to test where neural activity changes with your experiment.

This tutorial introduces the complete statistical workflow in SPM:

1. **First-level (within-subject) analysis:** building a realistic design matrix with the Haemodynamic Response Function (HRF), its temporal derivative, baseline drift filters, and head-motion confounds.
2. **Statistical inference and multiple comparisons:** turning parameter maps (`beta_*.nii`) into contrast (`con_*.nii`) and statistic maps (`spmT_*.nii` / `spmF_*.nii`), correcting for thousands of voxels with **Random Field Theory**, and reading an **SPM Results Table**.
3. **Second-level (group) analysis:** combining participants' first-level contrast images to make inferences that generalise across the population.

---

## First-Level Analysis: Multiple Linear Regression at Every Voxel

At any individual voxel, we observe a BOLD intensity time course ${\bf y}$ measured scan-by-scan across the experiment (for example, alternating between periods of rest and stimulation). We express that time course as a linear combination of predictor columns in a **design matrix** ${\bf X}$, weighted by unknown parameters ${\beta}$, plus residual error ${\epsilon}$:

$$
{\bf y} = {\bf X}{\beta} + {\epsilon}
$$

In real fMRI data, noise at one scan is slightly correlated with noise at neighbouring scans (temporal autocorrelation — errors are not strictly independent and identically distributed). SPM accounts for this by estimating the error covariance matrix ${\bf V}$ from the data using **Restricted Maximum Likelihood (ReML)** and computing generalised least-squares estimates:

$$
\hat{\beta} = ({\bf X}^\top {\bf V}^{-1} {\bf X})^{-1} {\bf X}^\top {\bf V}^{-1} {\bf y}
$$

Fitting this exact same model independently at every voxel produces one 3D **beta image** (`beta_0001.nii`, `beta_0002.nii`, …) for each column of the design matrix.

### Modelling the BOLD Signal: Convolving with the HRF

If you simply plug a sharp on/off square wave (1 during stimulus, 0 during rest) straight into the design matrix, the model fits real brain data poorly. The reason is physiological: blood flow responds slowly to neural firing. After a brief stimulus at $t = 0$, the BOLD signal rises smoothly, reaches its **peak around 5 seconds later**, and dips slightly below baseline (the post-stimulus undershoot) before returning to rest. This characteristic curve is the **Haemodynamic Response Function (HRF)**.

To turn a sequence of experimental stimuli into a realistic predicted BOLD curve, we **convolve** the stimulus timeline with the HRF. You do not need to memorise any convolution integral to understand what this does: imagine dropping a copy of the delayed, smooth HRF curve at every moment a stimulus occurs and **adding all of those overlapping curves together**. When stimuli happen close together, their HRF waves pile up; when a stimulus stays on for a whole block, they blend into a smooth, delayed plateau.

```matlab
% Canonical SPM HRF sampled every 0.5 seconds (peaks around ~5 s)
hrf = spm_hrf(0.5);

% Convolve a stimulus timeline with the HRF to build a design matrix column
x = conv(stim, hrf);
x = x(1:length(stim));
```

<div class="stats-lab" data-stats-widget="hrf-conv"></div>

### Accounting for Early or Late Responses: HRF + Temporal Derivative

The canonical HRF is only an average shape. In practice, blood vessels in one brain region (or one participant) may peak a second earlier or later than in another.

SPM handles small timing shifts **linearly** by adding a second column to the design matrix: the stimuli convolved with the **temporal derivative** (the slope, $d\,\text{HRF}/dt$) of the canonical HRF. Adding a small positive multiple of the slope lifts the rising edge and lowers the falling edge (shifting the predicted peak **earlier**); adding a negative multiple shifts the peak **later**.

```matlab
hrf  = spm_hrf(0.25);
dhrf = [0; diff(hrf)] / 0.25;   % Temporal derivative (slope of HRF)
X    = [hrf, dhrf];             % Flexible 2-column basis
beta = X \ y_shifted;
```

<div class="stats-lab" data-stats-widget="hrf-deriv"></div>

### Confounds and the Full First-Level Design Matrix

Real fMRI voxel time courses also contain large non-neural fluctuations:

- **Low-frequency baseline drifts:** slow scanner warming and physiological drifts modelled by a set of low-frequency **Discrete Cosine Transform (DCT) basis functions** (controlled by a high-pass filter cutoff, typically 128 seconds). Note that SPM applies this high-pass drift model under the hood without displaying the DCT columns in its graphical design matrix.
- **Residual head motion:** because rigid-body realignment is never 100% perfect, we include the 6 estimated motion parameters (`rp_*.txt`: 3 translations, 3 rotations) as confound columns.

Why bother adding all of these extra columns if we only care about the stimulus? Because any unmodelled drift or motion spike ends up inside the residuals ${\bf r} = {\bf y} - {\bf X}\hat{\beta}$, inflating the estimated noise variance (`ResMS.nii`) and dragging down your $t$-statistic. Modelling confounds cleanly absorbs that unwanted variance and boosts statistical sensitivity to true neural effects.

```matlab
% Assemble full first-level design matrix: Stim*HRF, dHRF, 6 motion, DCT drift, Constant
X    = [stim_hrf, stim_dhrf, rp_motion, spm_dctmtx(64, 3), ones(64, 1)];
beta = X \ y;
r    = y - X*beta;
v    = sum(r.^2) / (size(X,1) - rank(X));   % Residual variance (ResMS.nii)
```

<div class="stats-lab" data-stats-widget="full-glm"></div>

---

## Statistical Inference and Multiple Comparisons

The beta images (`beta_0001.nii`, …) are only parameter estimates — they are not yet statistical maps. To test a hypothesis, we specify a **contrast vector** (or matrix) that takes a weighted combination of the beta maps:

- **T contrast (single row):** tests a directional hypothesis — for example `[1 0 0 ...]` tests for a positive effect of column 1 (`con_0001.nii`), while `[-1 0 0 ...]` tests for a negative effect (deactivation). Dividing the contrast by its standard error produces a **T-map** (`spmT_*.nii`).
- **F contrast (one or more rows):** tests whether a group of columns *jointly* explains significant variance regardless of direction — for example, a 2-row contrast over `[HRF, dHRF]` tests for *any* stimulus effect, and a 6-row identity block over the motion columns tests where head motion explains signal variance (typically lighting up the edges of the brain).

### The Multiple Comparisons Problem: Bonferroni vs. Random Field Theory

In a single-voxel test, we often accept a 5% false-positive rate ($\alpha = 0.05$). In whole-brain fMRI, however, we run the exact same test at **tens of thousands of voxels** simultaneously. If you threshold a pure-noise map at uncorrected $p < 0.05$, roughly **5% of the entire brain** lights up purely by chance!

There are two main ways to control the **Family-Wise Error (FWE)** rate — the chance of getting *even a single* false positive anywhere in the search volume:

1. **Bonferroni correction:** divides $\alpha$ by the number of voxels $N$ ($\alpha_{\text{corr}} = 0.05 / N$). This assumes every voxel is statistically independent.
2. **Random Field Theory (RFT):** because fMRI images are spatially smoothed, neighbouring voxels are strongly correlated — the image contains far fewer independent **resolution elements (resels)** than raw voxels. RFT estimates smoothness from the residuals and controls the probability of seeing any false-positive **blob**, yielding a less harsh, more sensitive threshold than Bonferroni while keeping whole-brain false positives at 5%.

If you have a strong anatomical hypothesis *before* running the experiment, you can also restrict the correction to a smaller region of interest (**Small Volume Correction, SVC**), or inspect the uncorrected $p$-value for a single pre-specified voxel.

```matlab
N      = 4096;                           % Number of voxels in search volume
u_bonf = spm_invNcdf(1 - 0.05 / N);      % Bonferroni Z-threshold (independent voxels)
resels = N / max(1, fwhm^2);             % Effective resolution elements (smooth map)
```

<div class="stats-lab" data-stats-widget="rft-mcp"></div>

### Reading an SPM Results Table

When SPM displays results, it produces a glass brain and a detailed **Results Table**. Beginners often feel overwhelmed by the number of columns, so focus on the essentials first:

- **Columns you can ignore initially:** `set-level`, `cluster-level` (`k_E`), and `q(FDR-corr)`.
- **Columns to focus on:**
  - **`p(FWE-corr)` (peak-level):** the Family-Wise Error corrected $p$-value using Random Field Theory — your main criterion for whole-brain significance ($p_{\text{FWE}} < 0.05$).
  - **`T` (or `F`) and `Z_E`:** the peak statistic and its equivalent $Z$-score.
  - **`p(unc)`:** uncorrected $p$-value (valid only for a single pre-specified voxel hypothesis).
  - **`x, y, z {mm}`:** standard MNI/ICBM coordinates in millimetres. The **darkest bold row** marks the strongest peak in a blob (cluster), while **lighter rows indented underneath** list secondary local peaks inside the same blob.

<div class="stats-lab" data-stats-widget="spm-table"></div>

---

## Second-Level Analysis: Generalising to the Population

A first-level analysis tells you what happened inside *one* participant's brain. To conclude that an effect holds across the wider human population, we must account for **between-subject variability** (how much people differ from one another).

Simply concatenating every participant's raw time series into one giant first-level design matrix (**fixed-effects analysis**) fails to separate within-subject scan noise from between-subject differences, making a result look hugely significant even when only one or two participants drove it.

Instead, SPM uses a two-stage **summary-statistics (random-effects)** approach:

1. **First level (for each participant):** preprocess the scans, fit the first-level GLM, and write out one smoothed, spatially normalised contrast image (`con_0001.nii`).
2. **Second level (across participants):** enter those $N$ contrast images (one per person) into a new GLM.
   - **One-sample $t$-test:** design matrix is a single column of `1`s — tests whether the population average contrast is greater than zero.
   - **Two-sample $t$-test:** two indicator columns (e.g., Controls vs. Patients) with contrast `[1 -1]`.
   - **One-way ANOVA / ANCOVA:** three or more group columns (plus optional covariates like age), tested with an $F$-contrast for any difference across groups.

```matlab
% Second-level one-sample t-test across N participants' con_0001.nii values
X2   = ones(N, 1);
beta = X2 \ con_vals;
t    = mean(con_vals) / (std(con_vals) / sqrt(N));
p    = spm_Tcdf(-t, N - 1);
```

<div class="stats-lab" data-stats-widget="second-level"></div>

---

## Further Reading and Videos

- *Human Brain Function* (2nd ed.):
  - [Chapter 7 — The General Linear Model](https://www.fil.ion.ucl.ac.uk/spm/doc/books/hbf2/pdfs/Ch7.pdf)
  - [Chapter 8 — Contrasts and Classical Inference](https://www.fil.ion.ucl.ac.uk/spm/doc/books/hbf2/pdfs/Ch8.pdf)
  - [Chapter 14 — Random Field Theory](https://www.fil.ion.ucl.ac.uk/spm/doc/books/hbf2/pdfs/Ch14.pdf)
- SPM Course Lectures (YouTube):
  - [General Linear Model & fMRI Time Series](https://www.youtube.com/watch?v=Didz0hGzx2M)
  - [Contrasts & Statistical Inference](https://www.youtube.com/watch?v=kbeCUwU5mxg)
  - [Random Field Theory & Multiple Comparisons](https://www.youtube.com/watch?v=PrYpYsu8iTw)

<script>
(function(){
if(window.__STATS_LAB_LOADED__){return;}
var bases=['assets/','../assets/','../../assets/'];
function tryLoad(i){
if(i===bases.length){return;}
var b=bases[i];
var l=document.createElement('link');
l.rel='stylesheet';
l.href=b+'fmri_stats_demo.css';
l.onload=function(){
var s=document.createElement('script');
s.src=b+'fmri_stats_demo.js';
document.head.appendChild(s);
};
l.onerror=function(){tryLoad(i+1);};
document.head.appendChild(l);
}
tryLoad(0);
})();
</script>
