# Statistical Parametric Mapping (fMRI Statistics)

Once your fMRI time series have been preprocessed (realigned, coregistered, spatially normalised, and smoothed), the next step is **Statistical Parametric Mapping (SPM)**: fitting a multiple linear regression model at every single voxel in the brain to test where neural activity changes with your experiment.

This tutorial introduces the complete statistical workflow in SPM:

1. **First-level (within-subject) analysis:** building a realistic design matrix with the Haemodynamic Response Function (HRF), its temporal derivative, baseline drift filters, and head-motion confounds.
2. **Statistical inference and multiple comparisons:** turning parameter maps (`beta_*.nii`) into contrast (`con_*.nii`) and statistic maps (`spmT_*.nii` / `spmF_*.nii`), correcting for thousands of voxels with **Random Field Theory**, and reading an **SPM Results Table**.
3. **Second-level (group) analysis:** combining participants' first-level contrast images to make inferences that generalise across the population.

!!! info "How this page fits with the tutorials"
    This page explains the ideas behind the [first-level](first_level.md) and [second-level](second_level_example.md) tutorials. Each interactive figure ends with a **Live MATLAB** box whose code changes as you use the figure. Copy it into MATLAB with SPM on the path (start it with `spm fmri`).

    - Boxes marked *on your own data* read the `SPM.mat` from your first-level analysis: make your first-level results folder (the one you created for `SPM.mat`) the current folder before running them, and do it after **Estimate**.
    - The other boxes need no data and reproduce the numbers shown in the figure.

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
dt     = 0.5;                                % time step (seconds)
t      = (0:dt:60)';                         % a 60-second timeline
hrf    = spm_hrf(dt);                        % canonical SPM HRF (peaks at about 5 s)
onsets = [6 14 19 34 42];                    % stimulus times (s)
stim   = zeros(size(t));  stim(round(onsets/dt) + 1) = 1;
x      = conv(stim, hrf);  x = x(1:numel(stim));   % one HRF per stimulus, added up
figure; plot(t, stim, t, x/max(x)); legend('stimuli', 'predicted BOLD')
```

SPM builds the columns of your first-level design matrix in the same way from the onsets you entered (`r1.famous` etc.). It uses a finer time grid of `TR/16` seconds and then reads off one value per scan. You can check this on your own model: run the following in your first-level results folder after **Specify 1st-level**:

```matlab
load('SPM.mat');
ons  = SPM.Sess(1).U(1).ons;                       % famous-face onsets in run 1 (s), i.e. r1.famous
dt   = SPM.xY.RT / SPM.xBF.T;                      % SPM's fine time step (2/16 s)
n    = SPM.nscan(1);                               % scans in run 1
t    = (0:n*SPM.xBF.T - 1)' * dt;                  % fine timeline for run 1
stim = zeros(size(t));
for on = ons(:)'
    stim(t >= on & t < on + 1) = 1;                % 1-second events
end
x    = conv(stim, spm_hrf(dt));  x = x(1:numel(t));
x    = x((0:n-1)*SPM.xBF.T + SPM.xBF.T0);          % one value per scan, as SPM does
corr(x, SPM.xX.X(1:n, 1))                          % close to 1: the same as SPM's 'Famous' column
```

<div class="stats-lab" data-stats-widget="hrf-conv"></div>

### Accounting for Early or Late Responses: HRF + Temporal Derivative

The canonical HRF is only an average shape. In practice, blood vessels in one brain region (or one participant) may peak a second earlier or later than in another.

SPM handles small timing shifts **linearly** by adding a second column to the design matrix: the stimuli convolved with the **temporal derivative** (the slope, $d\,\text{HRF}/dt$) of the canonical HRF. Adding a small positive multiple of the slope lifts the rising edge and lowers the falling edge (shifting the predicted peak **earlier**); adding a negative multiple shifts the peak **later**.

```matlab
dt   = 0.25;
hrf  = spm_hrf(dt);                           % canonical HRF
y    = spm_hrf(dt, [6 16 1 1 6 1.2 32]);      % a "true" response that peaks 1.2 s late
dhrf = gradient(hrf) / dt;                    % temporal derivative (slope of the HRF)
X    = [hrf, dhrf];                           % flexible 2-column basis
beta = X \ y                                  % beta(2) < 0: the response is late
```

In the [first-level tutorial](first_level.md) you choose `Time derivatives`, which is why every condition there has two columns (e.g. column 1 for famous faces and column 2 for its derivative).

<div class="stats-lab" data-stats-widget="hrf-deriv"></div>

### Confounds and the Full First-Level Design Matrix

Real fMRI voxel time courses also contain large non-neural fluctuations:

- **Low-frequency baseline drifts:** slow scanner and physiological drifts modelled by a set of low-frequency **Discrete Cosine Transform (DCT) basis functions** (controlled by a high-pass filter cutoff, typically 128 seconds). Note that SPM applies this high-pass drift model under the hood (it filters both the data and the design matrix) without displaying the DCT columns in its graphical design matrix. For a 208-scan run with TR = 2 s, the 128 s cutoff gives 6 cosine columns per run.
- **Residual head motion:** because rigid-body realignment is never 100% perfect, we include the 6 estimated motion parameters (`rp_*.txt`: 3 translations, 3 rotations) as confound columns.

Why bother adding all of these extra columns if we only care about the stimulus? Because any unmodelled drift or motion spike ends up inside the residuals ${\bf r} = {\bf y} - {\bf X}\hat{\beta}$, inflating the estimated noise variance (`ResMS.nii`) and dragging down your $t$-statistic. Modelling confounds cleanly absorbs that unwanted variance and boosts statistical sensitivity to true neural effects. (Each extra column also costs one degree of freedom, so only add confounds that are likely to matter.)

You can rebuild this full model for one voxel of your own data. Run this in your first-level results folder after **Estimate**; `[42 -52 -18]` is in the right fusiform gyrus, but you can use any peak from your results table:

```matlab
load('SPM.mat');
n      = SPM.nscan(1);                               % scans in run 1
xyz    = SPM.xVol.M \ [42; -52; -18; 1];             % MNI mm -> voxel indices
y      = spm_get_data(SPM.xY.VY(1:n), xyz(1:3));      % this voxel's run-1 time course
stim   = SPM.xX.X(1:n, [1 3 5]);                     % Famous, Unfamiliar, Scrambled (x HRF)
dstim  = SPM.xX.X(1:n, [2 4 6]);                     % their temporal derivatives
motion = SPM.xX.X(1:n, 7:12);                        % 6 realignment parameters
drift  = SPM.xX.K(1).X0;                             % cosine drift basis (high-pass filter)
X      = [stim, dstim, motion, drift, ones(n, 1)];
beta   = X \ y;
r      = y - X*beta;
v      = sum(r.^2) / (n - rank(X))                   % residual variance (cf. ResMS.nii)
```

Note that the DCT columns come from `SPM.xX.K(1).X0`. `spm_dctmtx` would also give you cosines, but its first column is a constant, which would duplicate the `ones` column. The code box under the figure lets you switch the confounds on and off for your own voxel.

<div class="stats-lab" data-stats-widget="full-glm"></div>

---

## Statistical Inference and Multiple Comparisons

The beta images (`beta_0001.nii`, …) are only parameter estimates — they are not yet statistical maps. To test a hypothesis, we specify a **contrast vector** (or matrix) that takes a weighted combination of the beta maps:

- **T contrast (single row):** tests a directional hypothesis — for example `[1 0 0 ...]` tests for a positive effect of column 1 (`con_0001.nii`), while `[-1 0 0 ...]` tests for a negative effect (deactivation). Dividing the contrast by its standard error produces a **T-map** (`spmT_*.nii`). In the [first-level tutorial](first_level.md), *Faces − Scrambled* is `[0.5 0 0.5 0 -1 0  0 0 0 0 0 0  0.5 0 0.5 0 -1 0  0 0 0 0 0 0  0 0]`: the average of famous and unfamiliar faces minus scrambled faces, in both runs, ignoring the derivative and motion columns.
- **F contrast (one or more rows):** tests whether a group of columns *jointly* explains significant variance regardless of direction (it writes `ess_*.nii` and `spmF_*.nii`) — for example, `[eye(6) zeros(6) eye(6)]` in the tutorial tests for *any* effect of the three stimulus types and their derivatives, and an identity block over the motion columns tests where head motion explains signal variance (typically lighting up the edges of the brain).

If you leave off trailing zeros, SPM pads the contrast with zeros for the remaining columns. That is why the 6×18 matrix `[eye(6) zeros(6) eye(6)]` works for the 26-column design.

### The Multiple Comparisons Problem: Bonferroni vs. Random Field Theory

In a single-voxel test, we often accept a 5% false-positive rate ($\alpha = 0.05$). In whole-brain fMRI, however, we run the exact same test at **tens of thousands of voxels** simultaneously. If you threshold a pure-noise map at uncorrected $p < 0.05$, roughly **5% of the entire brain** lights up purely by chance!

There are two main ways to control the **Family-Wise Error (FWE)** rate — the chance of getting *even a single* false positive anywhere in the search volume:

1. **Bonferroni correction:** divides $\alpha$ by the number of voxels $N$ ($\alpha_{\text{corr}} = 0.05 / N$). This assumes every voxel is statistically independent.
2. **Random Field Theory (RFT):** because fMRI images are spatially smoothed, neighbouring voxels are strongly correlated — the image contains far fewer independent **resolution elements (resels)** than raw voxels. RFT estimates smoothness from the residuals and controls the probability of seeing any false-positive **blob**, yielding a less harsh, more sensitive threshold than Bonferroni while keeping whole-brain false positives at 5%.

If you have a strong anatomical hypothesis *before* running the experiment, you can also restrict the correction to a smaller region of interest (**Small Volume Correction, SVC**), or inspect the uncorrected $p$-value for a single pre-specified voxel.

```matlab
N      = 4096;                                % voxels in a 64 x 64 search area
fwhm   = 6;                                   % smoothness, in voxels
u_bonf = spm_invNcdf(1 - 0.05/N)              % Bonferroni Z threshold (independent voxels)
R      = [1 0 N/fwhm^2 0];                    % resel counts for a 2D image (113.8 resels)
u_rft  = spm_uc(0.05, [1 1], 'Z', R, 1, N)    % Random Field Theory threshold: lower
```

For your own first-level model, SPM stores the search volume and its resel counts in `SPM.mat`, and this line (run in your results folder) gives the FWE-corrected $T$ threshold printed under the results table:

```matlab
load('SPM.mat');
u = spm_uc(0.05, [1 SPM.xX.erdf], 'T', SPM.xVol.R, 1, SPM.xVol.S)
```

<div class="stats-lab" data-stats-widget="rft-mcp"></div>

### Reading an SPM Results Table

When SPM displays results, it produces a glass brain and a detailed **Results Table**. Beginners often feel overwhelmed by the number of columns, so focus on the essentials first:

- **Columns you can ignore initially:** `set-level`, `cluster-level` (`k_E`), and `q(FDR-corr)`.
- **Columns to focus on:**
  - **`p(FWE-corr)` (peak-level):** the Family-Wise Error corrected $p$-value using Random Field Theory — your main criterion for whole-brain significance ($p_{\text{FWE}} < 0.05$).
  - **`T` (or `F`) and `Z_E`:** the peak statistic and its equivalent $Z$-score.
  - **`p(unc)`:** uncorrected $p$-value (valid only for a single pre-specified voxel hypothesis).
  - **`x, y, z {mm}`:** standard MNI/ICBM coordinates in millimetres. The **bold** row marks the strongest peak in a blob (cluster), while the plain rows underneath list other local peaks in the same blob that are more than 8 mm away from it.

The table in the figure below is a realistic made-up example for the 26-column face model of the first-level tutorial, not real results.

<div class="stats-lab" data-stats-widget="spm-table"></div>

---

## Second-Level Analysis: Generalising to the Population

A first-level analysis tells you what happened inside *one* participant's brain. To conclude that an effect holds across the wider human population, we must account for **between-subject variability** (how much people differ from one another).

Simply concatenating every participant's raw time series into one giant first-level design matrix (**fixed-effects analysis**) fails to separate within-subject scan noise from between-subject differences, making a result look hugely significant even when only one or two participants drove it.

Instead, SPM uses a two-stage **summary-statistics (random-effects)** approach:

1. **First level (for each participant):** preprocess the scans, fit the first-level GLM, and write out one contrast image (`con_0001.nii`), which is already spatially normalised and smoothed because the data were. In the course, each student copies this file to the shared folder and renames it after their participant (e.g. `sub05.nii`).
2. **Second level (across participants):** enter those $N$ contrast images (one per person) into a new GLM.
   - **One-sample $t$-test:** design matrix is a single column of `1`s — tests whether the population average contrast is greater than zero.
   - **Two-sample $t$-test:** two indicator columns (e.g., Controls vs. Patients) with contrast `[1 -1]`.
   - **One-way ANOVA / ANCOVA:** three or more group columns (plus optional covariates like age), tested with an $F$-contrast for any difference across groups.

This runs a one-sample $t$-test at one voxel on the contrast images the class has copied to the shared folder (it reads each image's value at MNI `[42 -52 -18]`; change the folder if yours differs):

```matlab
P        = spm_select('FPList', 'S:\FBS_CLNE0068_students\Faces_2nd_level', '^sub.*\.nii$');
V        = spm_vol(P);                               % one contrast image per participant
xyz      = V(1).mat \ [42; -52; -18; 1];             % MNI mm -> voxel indices
con_vals = spm_get_data(V, xyz(1:3));                % one value per participant
N    = numel(con_vals);
X2   = ones(N, 1);                                   % design matrix: a column of ones
beta = X2 \ con_vals                                 % = mean(con_vals)
t    = mean(con_vals) / (std(con_vals) / sqrt(N))    % one-sample t statistic
p    = 1 - spm_Tcdf(t, N - 1)                        % one-tailed p-value
```

The [second-level tutorial](second_level_example.md) fits the same kind of model at every voxel, with age and sex added as covariates.

<div class="stats-lab" data-stats-widget="second-level"></div>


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
// Load the script once the stylesheet has finished, even if it reports an error
// (e.g. its web fonts are blocked). A missing script means a wrong path: try the next one.
var started=false;
function loadScript(){
if(started){return;}
started=true;
var s=document.createElement('script');
s.src=b+'fmri_stats_demo.js';
s.onerror=function(){l.remove();s.remove();tryLoad(i+1);};
document.head.appendChild(s);
}
l.onload=loadScript;
l.onerror=loadScript;
document.head.appendChild(l);
}
tryLoad(0);
})();
</script>
