# Preprocessing fMRI Data

Before running any statistical analysis (such as a General Linear Model) to identify active brain regions, raw functional MRI (fMRI) scans must go through a sequence of **preprocessing** steps.

!!! info "How this page fits with the tutorial"
    This page explains *why* each step of the [spatial preprocessing tutorial](preprocessing.md) is needed and what SPM does behind the buttons. Each interactive figure ends with a **Live MATLAB** box whose code changes as you move the sliders.

    - Type your participant number into the **Your data: sub-** field of any Live MATLAB box. Every Live MATLAB box on the page then uses your own file names (e.g. `sub-05_ses-mri_task-facerecognition_run-01_bold.nii`). In the fixed code blocks on this page, change `XX` yourself.
    - Run the code at the MATLAB prompt with SPM on the path (start it with `spm fmri`) and with your `sub-XX` folder (the one containing `anat` and `func`) as the current folder.
    - Most boxes read files that one of the tutorial steps creates, and say which step that is in their first line. If you get a "file does not exist" error, do that step first.

An fMRI acquisition produces a 4D dataset: a series of 3D brain volumes recorded every couple of seconds over time. The blood-oxygen-level-dependent (BOLD) signal changes caused by a cognitive task are typically only **a few percent** (often 1–3%) of the baseline signal. By contrast, small head movements, scanner brightness shading, and differences in brain shape across participants introduce much larger signal changes. Preprocessing removes these unwanted sources of variance so that the statistical model can focus on true neural activity.

A typical SPM preprocessing pipeline follows four main stages (the SPM button and the files it writes for subject `XX` are shown in brackets):

1. **Realignment (within-subject motion correction):** aligns every volume in the fMRI time series to remove head movement (`Realign (Est & Res)` → `rsub-XX_…_bold.nii`, `meansub-XX_…_run-01_bold.nii` and `rp_sub-XX_…_bold.txt`).
2. **Coregistration (within-subject inter-modal alignment):** aligns the high-resolution T1-weighted anatomical scan with the lower-resolution fMRI scans of the same person (`Coregister (Estimate)` → only the header of `anat/sub-XX-T1w.nii` changes).
3. **Spatial Normalisation / Unified Segmentation (between-subject alignment):** warps every participant's brain into a common standard anatomical coordinate system (ICBM / MNI space) so group analyses compare the same brain regions across people (`Segment` → `y_sub-XX-T1w.nii`, `c1`/`c2` tissue maps and the bias-corrected `msub-XX-T1w.nii`; then `Normalise (Write)` → `wrsub-XX_…_bold.nii`).
4. **Spatial Smoothing:** blurs the normalised images slightly with a Gaussian kernel to reduce noise and compensate for small residual differences in cortical folding across individuals (`Smooth` → `swrsub-XX_…_bold.nii`).

---

## Within-Subject Realignment (Motion Correction)

If a participant moves their head inside the scanner, a voxel near the edge of the brain or at a boundary between tissue types (for example grey matter and cerebrospinal fluid, CSF) suddenly samples a different tissue (or air), so its intensity jumps. Those motion-induced jumps can easily swamp the few-percent BOLD effect.

Realignment corrects head motion using **image registration**, which always has two distinct parts:

1. **Estimation (Registration):** find the spatial transformation parameters that best align each volume to a reference volume.
2. **Resampling (Transformation):** use those parameters to interpolate and write out aligned images.

### Rigid-Body Transformations and the 4×4 Matrix

For a single participant scanned during one session, we assume the head behaves as a **rigid body**: it can shift and rotate, but its overall shape and size do not change. (In reality there are minor exceptions — the jelly-like brain shifts slightly with gravity, brains grow or atrophy over years, and echo-planar fMRI suffers from non-linear magnetic field distortions — but rigid-body alignment captures the vast majority of head motion.)

- In **2D**, rigid motion needs **3 parameters**: horizontal translation, vertical translation, and one in-plane rotation.
- In **3D**, rigid motion needs **6 parameters**: three translations along the $x$, $y$, and $z$ axes (in millimetres) and three rotations, all in radians: **pitch** (around $x$), **roll** (around $y$), and **yaw** (around $z$).

In SPM and MATLAB, a 3D linear transformation is written as a single **4×4 homogeneous transformation matrix** ${\bf M}$. Why 4×4 instead of 3×3? If we append a `1` to any 3D coordinate vector ${\bf p} = [x;\; y;\; z;\; 1]$, a single matrix multiplication applies *both* the 3×3 rotation (or zoom/shear) and the 3×1 translation simultaneously:

$$
\begin{bmatrix} x' \\ y' \\ z' \\ 1 \end{bmatrix}
=
\begin{bmatrix}
r_{11} & r_{12} & r_{13} & t_x \\
r_{21} & r_{22} & r_{23} & t_y \\
r_{31} & r_{32} & r_{33} & t_z \\
0 & 0 & 0 & 1
\end{bmatrix}
\begin{bmatrix} x \\ y \\ z \\ 1 \end{bmatrix}
$$

The top-left 3×3 block handles rotations (and, in a 12-parameter **affine** transform used later in spatial normalisation, also **zooms** and **shears**). The first three entries of the fourth column hold the translations $[t_x;\; t_y;\; t_z]$ in millimetres. Because rigid-body motion preserves volume and angles, the determinant of a pure rigid-body matrix is always $\det({\bf M}) = 1$. Best of all, chaining two transformations together is just matrix multiplication: ${\bf M}_{\text{total}} = {\bf M}_2 {\bf M}_1$.

In SPM, you can construct any rigid-body (6 parameters) or affine (12 parameters) 4×4 matrix with `spm_matrix`, and recover the parameters back from a matrix with `spm_imatrix`. Try copy/pasting the following into MATLAB:

```matlab
% 6 rigid-body parameters: [tx ty tz (mm), pitch roll yaw (radians)]
P = [0 0 0  12*pi/180 -16*pi/180 10*pi/180];
M = spm_matrix(P)

% Transform a single cortical coordinate p = [36; -12; 46; 1]
p     = [36; -12; 46; 1];
p_new = M * p

% Going back: spm_imatrix recovers the parameters from the matrix
P_back = spm_imatrix(M);
P_back(1:6)
```

After you have run **Realign**, the file `func/rp_sub-XX_ses-mri_task-facerecognition_run-01_bold.txt` holds exactly these 6 numbers for every volume (one row per volume, describing how far that volume had moved relative to the first one). Run this from your `sub-XX` folder (change `XX` to your participant number):

```matlab
rp   = load('func/rp_sub-XX_ses-mri_task-facerecognition_run-01_bold.txt');
M100 = spm_matrix(rp(100,:))    % the rigid-body movement of volume 100
figure; plot(rp(:,1:3)); xlabel('Volume'); ylabel('Translation (mm)'); legend('x','y','z')
```

<div class="prep-lab" data-prep-widget="rigid-3d"></div>

### Objective Functions and Local Optimisation

How does SPM discover the 6 motion parameters automatically? It defines an **objective function** (loss function) that measures how badly two images disagree, and searches for the parameters that make this disagreement as small as possible.

Because every scan in an fMRI time series has the same image contrast, realignment minimises the **Mean-Squared Difference (MSD)** between the reference scan and the moved scan. This example compares a slice of your mean functional image with a copy of itself shifted 10 mm sideways (run it from your `sub-XX` folder after Realign):

```matlab
V   = spm_vol('func/meansub-XX_ses-mri_task-facerecognition_run-01_bold.nii');
k   = round(V.dim(3)/2);                          % a slice near the middle
vx  = sqrt(sum(V.mat(1:3,1:3).^2));               % voxel size (mm)
ref = spm_slice_vol(V, spm_matrix([0 0 k]), V.dim(1:2), 1);            % reference
mov = spm_slice_vol(V, spm_matrix([10/vx(1) 0 k]), V.dim(1:2), 1);     % shifted by 10 mm
msd = mean((ref(:) - mov(:)).^2)                  % 0 would mean a perfect match
```

When there is only 1 parameter, we could test 100 evenly spaced values (a **grid search**) and pick the lowest MSD. However, grid search explodes exponentially with the number of parameters: 2 parameters need $100^2 = 10{,}000$ checks, 3 parameters need $10^6$, and 6 rigid-body parameters would require $100^6 = 10^{12}$ image comparisons — completely infeasible.

Instead, SPM uses **local optimisation** (a Gauss-Newton search): starting from an initial guess, it repeatedly nudges the parameters downhill to reduce the MSD until no further improvement is possible. In the tutorial's `realign_job.m`, `rtm = 1` ("register to mean") means SPM does this twice: first aligning every volume to the first one, then aligning them all to the mean of the aligned volumes. The catch is that local optimisation can get trapped in a **local minimum** (a false side valley) if the starting alignment is too far off.

<div class="prep-lab" data-prep-widget="optimisation"></div>

### Residual Motion Artefacts

Even after rigid-body realignment, motion correction is never completely perfect:

- **Interpolation blurring:** resampling an image onto a shifted voxel grid introduces slight smoothing (especially with simple tri-linear interpolation).
- **Slice gaps and timing:** slices in an fMRI volume are acquired sequentially rather than simultaneously. If a subject coughs or sneezes mid-volume, earlier and later slices sit in different head positions, creating non-rigid distortion.
- **Non-rigid EPI artefacts:** magnetic field inhomogeneities near air-filled sinuses cause geometric distortions and signal dropouts that do not move rigidly with the head.

To reduce remaining motion-related variance, SPM saves the 6 estimated motion parameters (`rp_*.txt`) so they can be included as nuisance regressors in your later GLM (the `Multiple regressors` option in the [first-level tutorial](first_level.md)). You can also inspect realignment quality by displaying a realigned run with **Check Reg**, then right-clicking the image and choosing **Browse...** to step through (or loop over) the volumes like a movie.

---

## Within-Subject Coregistration (Inter-Modal Alignment)

Functional MRI (T2\*-weighted EPI) scans are fast enough to capture brain activity every 1–2 seconds, but their spatial resolution is relatively low and anatomical boundaries are blurry. **Coregistration** rigidly aligns the fMRI scans and a high-resolution **T1-weighted anatomical scan** from the same participant. This gives much sharper anatomical localisation of activations and lets us estimate more accurate spatial normalisation warps from the clean structural image.

In the tutorial, the mean functional image is the **fixed** image and the T1 is the **moved** image. SPM only rewrites the position and orientation stored in the T1's header (`anat/sub-XX-T1w.nii`); the voxel values themselves are not resliced.

### Why Mutual Information Replaces Mean-Squared Difference

Minimising the Mean-Squared Difference fails when matching two different MRI modalities: in a T1-weighted scan, **white matter is bright and CSF is dark**, whereas in a T2-weighted or EPI scan, **CSF is bright and white matter is dark**. Even when the two images are perfectly aligned, subtracting one from the other produces huge squared differences.

Instead, SPM maximises an information-theoretic measure called **Mutual Information (MI)** (by default a *normalised* version of it, NMI), computed from the **2D joint intensity histogram** of the two images:

1. Visit every overlapping voxel and plot its T1 intensity on the horizontal axis against its T2/EPI intensity on the vertical axis.
2. When the images are **misaligned**, a voxel of T1 white matter overlaps randomly with T2 grey matter, CSF, or air, smearing the joint histogram into a diffuse cloud.
3. When the images are **aligned**, each tissue class forms a tight, predictable cluster — knowing a voxel's T1 intensity strongly predicts its T2/EPI intensity, which maximises Mutual Information:

$$
I(A; B) = H(A) + H(B) - H(A, B)
$$

Here $H(A)$ and $H(B)$ are the *entropies* (how spread out the intensities are) of each image on its own, and $H(A,B)$ is the entropy of the joint histogram. A tight joint histogram has a small $H(A,B)$, so MI is large. This code computes MI between a slice of your mean EPI and the same slice of your T1 (run from your `sub-XX` folder after Coregister):

```matlab
VF  = spm_vol('func/meansub-XX_ses-mri_task-facerecognition_run-01_bold.nii');  % fixed
VM  = spm_vol('anat/sub-XX-T1w.nii');                                           % moved
A   = spm_matrix([0 0 round(VF.dim(3)/2)]);              % a middle slice of the EPI
epi = spm_slice_vol(VF, A, VF.dim(1:2), 1);
t1  = spm_slice_vol(VM, VM.mat \ VF.mat * A, VF.dim(1:2), 1);   % T1 resampled onto that slice
in  = epi > 0 & t1 > 0;
H   = histcounts2(t1(in), epi(in), 24);                  % joint intensity histogram
P   = H / sum(H(:));
pA  = sum(P, 2);  pB = sum(P, 1);
H_A = -sum(pA(pA>0) .* log2(pA(pA>0)));
H_B = -sum(pB(pB>0) .* log2(pB(pB>0)));
H_J = -sum(P(P>0)   .* log2(P(P>0)));
MI  = H_A + H_B - H_J
```

The interactive figure below lets you misalign the images and watch MI fall; its code box does the same with your own scans.

Just like realignment, coregistration uses local optimisation and expects the images to start roughly aligned (within a few centimetres and about 20°). If coregistration fails, manually reorient the image header in SPM first (with **Display**), and inspect the final overlap using **Check Reg** (right-click → **Contour** to overlay the edges of one image on the other). Note that small mismatches near the sinuses are normal because rigid-body coregistration cannot remove non-linear EPI dropouts or geometric distortions.

<div class="prep-lab" data-prep-widget="coreg-mi"></div>

---

## Between-Subject Spatial Normalisation

Every human brain has a unique size, aspect ratio, and folding pattern. To run a group-level statistical analysis across participants — and to report activations in a shared coordinate frame — we warp every participant's scans into a standard anatomical space, typically **ICBM / MNI space**.

### Step 1: 12-Parameter Affine Alignment

Spatial normalisation begins with a **12-parameter linear (affine) transformation**. In addition to the 6 rigid-body parameters (3 translations, 3 rotations), it adds **3 zooms** (stretching along $x$, $y$, $z$) and **3 shears** (tilting the axes relative to one another). This matches overall head size and proportions — you can try all 12 parameters directly in **Interactive Figure 1** above by clicking **Affine (12 params)**.

### Step 2: Nonlinear Deformation Fields and Regularisation

An affine transform can only stretch and tilt a brain uniformly; it cannot bend one lobe differently from another or expand enlarged ventricles locally. To capture local anatomical differences, SPM estimates a smooth **nonlinear deformation field** that maps every coordinate in template space to a slightly displaced coordinate in the individual's brain.

#### Building Intuition in 1D

In one dimension, a deformation says, for each position $x$ in the template, which position $x' = x + u(x)$ in the subject's image it corresponds to. The smooth displacement curve $u(x)$ is built by adding together smooth **basis functions** (such as sine or cosine waves of increasing spatial frequency):

$$
u(x) = w_1 \sin(\pi x) + w_2 \sin(2\pi x) + w_3 \sin(3\pi x)
$$

Notice a crucial constraint: if the high-frequency weights become too large, the slope $dx'/dx$ can drop to zero or become negative, causing the warp to **fold space back on itself** (turning tissue inside-out so the transform is no longer invertible). To prevent anatomically impossible warps, SPM adds a **regularisation** penalty (bending energy) to the objective function that discourages extreme high-frequency bending.

(SPM's older `Normalise (Estimate)` used exactly this kind of cosine basis. The `Segment` step used in the tutorial describes the warp by a smooth displacement value at every few millimetres instead, but the idea of a smoothness penalty that prevents folding is the same.)

This code builds the 1D "brains" shown in the figure, warps the subject and checks for folding (it needs no data files):

```matlab
template  = @(x) max(0, 0.45*exp(-((x-0.5)/0.34).^4) + 0.85*exp(-((x-0.24)/0.11).^2) ...
                      + 0.90*exp(-((x-0.74)/0.12).^2) - 0.35*exp(-((x-0.50)/0.055).^2));
x         = linspace(0, 1, 101);
y_subject = template(x - 0.085*sin(pi*x) + 0.048*sin(2*pi*x));   % the subject's 1D brain
u         = 0.085*sin(pi*x) - 0.048*sin(2*pi*x);                % the "balanced" warp
y_warped  = interp1(x, y_subject, x + u, 'linear', 0);           % look up the subject at x + u
min(gradient(x + u, x))                                          % above 0: no folding
figure; plot(x, template(x), '--', x, y_subject, ':', x, y_warped)
legend('template', 'subject', 'warped subject')
```

<div class="prep-lab" data-prep-widget="warp-1d"></div>

#### Extending to 2D (and 3D) Deformation Fields

In 2D, a nonlinear warp consists of **two smooth displacement images**: one giving the horizontal shift $u_x(x, y)$ at every pixel and one giving the vertical shift $u_y(x, y)$ (in 3D, a third image $u_z$ adds through-plane shifts). Combining $u_x$ and $u_y$ bends a regular coordinate grid into a **deformed mesh**; straightening that mesh back out produces the spatially normalised image. The `y_sub-XX-T1w.nii` file written by Segment is exactly this kind of deformation field, stored as 3 images (one each for $x$, $y$ and $z$).

The 2D analogue of the slope $dx'/dx > 0$ is the **Jacobian determinant** $\det({\bf J}) > 0$ at every point. It says how much each small square of the grid grows ($>1$) or shrinks ($<1$). Whenever $\det({\bf J}) \le 0$, mesh lines cross and the warp has folded.

In the figure below, $u_x$ and $u_y$ say how far the brain *content* is pushed, so to draw the warped image we look up the original at $(x - u_x,\, y - u_y)$ (a good approximation for smooth warps):

```matlab
[X, Y] = meshgrid(linspace(-1, 1, 128));
ux = 0.1*sin(pi*X).*cos(pi*Y/2);   uy = zeros(size(X));          % a simple sideways stretch
img = double(X.^2/0.5 + Y.^2/0.7 < 1);                           % a toy elliptical "brain"
img_warped = interp2(X, Y, img, X - ux, Y - uy, 'linear', 0);
figure; subplot(1,2,1); imagesc(img); axis image; subplot(1,2,2); imagesc(img_warped); axis image
```

<div class="prep-lab" data-prep-widget="warp-2d"></div>

### Unified Segmentation: Tissue Priors, GMM, and Bias Correction

In modern SPM, spatial normalisation and tissue segmentation are solved together inside one unified algorithm (the **Segment** button in the tutorial; `Normalise (Write)` then only applies the deformation it found). Rather than matching raw MRI brightness directly to a single template image, SPM matches each participant's **grey matter (GM), white matter (WM), and CSF** maps to a standard **Tissue Probability Map (TPM)** in ICBM space.

This raises two linked challenges:

1. **Tissue classification via a Gaussian Mixture Model (GMM):** On a T1-weighted scan, CSF, grey matter, and white matter have distinct intensity peaks that can be modelled as a weighted sum of Gaussian bell curves, guided spatially by the deformed Tissue Probability Maps.
2. **Intensity Non-Uniformity (Bias Field) correction:** MRI receiver coils produce smooth, low-frequency brightness shading across the head so that white matter on one side of the brain can look as dark as grey matter on the opposite side. SPM models this bias field as a linear combination of smooth basis functions and divides it out so the tissue peaks separate cleanly.

Because better tissue estimates improve bias correction, cleaner bias correction sharpens the GMM, and sharper tissue maps improve the nonlinear deformation warp, SPM **iterates** between all three updates until the whole model converges.

The tutorial asks Segment to save the bias-corrected image (`anat/msub-XX-T1w.nii`), so you can see the bias field SPM removed by dividing the original by the corrected image (run from your `sub-XX` folder after Segment):

```matlab
raw  = spm_read_vols(spm_vol('anat/sub-XX-T1w.nii'));
corr = spm_read_vols(spm_vol('anat/msub-XX-T1w.nii'));
bias = raw ./ corr;                      % values around 1: brighter (>1) or darker (<1) shading
k    = round(size(bias, 3)/2);
figure; imagesc(bias(:,:,k), [0.8 1.2]); axis image; colorbar; title('Estimated bias field')
```

<div class="prep-lab" data-prep-widget="seg-bias"></div>

---

## Spatial Smoothing

Even after nonlinear spatial normalisation, fine cortical folds (gyri and sulci) never line up identically from person to person. **Spatial smoothing** blurs each normalised functional volume by convolving it with a 3D **Gaussian kernel**.

You can think of smoothing as replacing each voxel's intensity with a **weighted local average** (a soft Region of Interest) centred on that voxel. Compared to a hard circular or box average, a Gaussian kernel weights the centre voxel most strongly and tapers smoothly towards zero, so it does not create sharp edges or ripples.

The amount of smoothing is specified by the Gaussian's **Full Width at Half Maximum (FWHM)** — its width in millimetres at half of its peak height — which relates to the Gaussian standard deviation $\sigma$ by:

$$
\text{FWHM} = 2\sqrt{2 \ln 2}\,\sigma \approx 2.355\,\sigma
$$

In practice, human fMRI studies typically smooth with a Gaussian kernel of **6 to 10 mm FWHM**. This boosts signal-to-noise ratio (suppressing random voxel noise), helps slightly misaligned activation peaks overlap across subjects in group analyses, and makes the data better satisfy the smoothness assumptions used later for multiple-comparison correction (Random Field Theory). Too much smoothing, however, washes out fine anatomical detail and merges nearby brain areas.

The tutorial uses SPM's default of 8 mm. This smooths just the first volume of your normalised run 1 into a new test file, so you can compare it with the unsmoothed volume (run from your `sub-XX` folder after Normalise (Write)):

```matlab
fwhm  = 8;                             % typical fMRI smoothing (6-10 mm)
sigma = fwhm / sqrt(8 * log(2))        % standard deviation in mm (about 3.40 mm)
in    = 'func/wrsub-XX_ses-mri_task-facerecognition_run-01_bold.nii,1';   % volume 1
out   = 'func/test_s8mm_vol1.nii';
spm_smooth(in, out, [fwhm fwhm fwhm]);
spm_check_registration(char(in, out)); % unsmoothed and smoothed, side by side
```

<div class="prep-lab" data-prep-widget="smoothing"></div>


<script>
(function(){
if(window.__PREP_LAB_LOADED__){return;}
var bases=['assets/','../assets/','../../assets/'];
function tryLoad(i){
if(i===bases.length){return;}
var b=bases[i];
var l=document.createElement('link');
l.rel='stylesheet';
l.href=b+'fmri_preprocessing_demo.css';
// Load the script once the stylesheet has finished, even if it reports an error
// (e.g. its web fonts are blocked). A missing script means a wrong path: try the next one.
var started=false;
function loadScript(){
if(started){return;}
started=true;
var s=document.createElement('script');
s.src=b+'fmri_preprocessing_demo.js';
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
