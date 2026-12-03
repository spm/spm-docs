# Preprocessing fMRI Data

Before running any statistical analysis (such as a General Linear Model) to identify active brain regions, raw functional MRI (fMRI) scans must go through a sequence of **preprocessing** steps.

An fMRI acquisition produces a 4D dataset: a series of 3D brain volumes recorded every couple of seconds over time. The blood-oxygen-level-dependent (BOLD) signal changes caused by a cognitive task are typically only **3–5%** of the baseline signal. By contrast, small head movements, scanner brightness shading, and differences in brain shape across participants introduce much larger signal changes. Preprocessing removes these unwanted sources of variance so that the statistical model can focus on true neural activity.

A typical SPM preprocessing pipeline follows four main stages:

1. **Realignment (within-subject motion correction):** aligns every volume in the fMRI time series to remove head movement.
2. **Coregistration (within-subject inter-modal alignment):** aligns the lower-resolution fMRI scans with a high-resolution T1-weighted anatomical scan of the same person.
3. **Spatial Normalisation / Unified Segmentation (between-subject alignment):** warps every participant's brain into a common standard anatomical coordinate system (ICBM / MNI space) so group analyses compare the same brain regions across people.
4. **Spatial Smoothing:** blurs the normalised images slightly with a Gaussian kernel to reduce noise and compensate for small residual differences in cortical folding across individuals.

---

## Within-Subject Realignment (Motion Correction)

If a participant moves their head inside the scanner, a voxel near the edge of the brain or at a boundary between grey matter and cerebrospinal fluid (CSF) will suddenly jump from bright tissue to dark fluid (or air). Those motion-induced jumps can easily swamp the 3–5% BOLD effect.

Realignment corrects head motion using **image registration**, which always has two distinct parts:

1. **Estimation (Registration):** find the spatial transformation parameters that best align each volume to a reference volume.
2. **Resampling (Transformation):** use those parameters to interpolate and write out aligned images.

### Rigid-Body Transformations and the 4×4 Matrix

For a single participant scanned during one session, we assume the head behaves as a **rigid body**: it can shift and rotate, but its overall shape and size do not change. (In reality there are minor exceptions — the jelly-like brain shifts slightly with gravity, brains grow or atrophy over years, and echo-planar fMRI suffers from non-linear magnetic field distortions — but rigid-body alignment captures the vast majority of head motion.)

- In **2D**, rigid motion needs **3 parameters**: horizontal translation, vertical translation, and one in-plane rotation.
- In **3D**, rigid motion needs **6 parameters**: three translations along the $x$, $y$, and $z$ axes (in millimetres) and three rotations — **pitch** (around $x$), **roll** (around $y$), and **yaw** (around $z$, in radians).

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
```

<div class="prep-lab" data-prep-widget="rigid-3d"></div>

### Objective Functions and Local Optimisation

How does SPM discover the 6 motion parameters automatically? It defines an **objective function** (loss function) that measures how badly two images disagree, and searches for the parameters that make this disagreement as small as possible.

Because every scan in an fMRI time series has the same image contrast, realignment minimises the **Mean-Squared Difference (MSD)** between the reference scan and the moved scan:

```matlab
msd = mean((img_ref(:) - img_mov(:)).^2);
```

When there is only 1 parameter, we could test 100 evenly spaced values (a **grid search**) and pick the lowest MSD. However, grid search explodes exponentially with the number of parameters: 2 parameters need $100^2 = 10{,}000$ checks, 3 parameters need $10^6$, and 6 rigid-body parameters would require $100^6 = 10^{12}$ image comparisons — completely infeasible.

Instead, SPM uses **local optimisation**: starting from an initial guess, it repeatedly nudges the parameters downhill to reduce the MSD until no further improvement is possible. The catch is that local optimisation can get trapped in a **local minimum** (a false side valley) if the starting alignment is too far off.

<div class="prep-lab" data-prep-widget="optimisation"></div>

### Residual Motion Artefacts

Even after rigid-body realignment, motion correction is never completely perfect:

- **Interpolation blurring:** resampling an image onto a shifted voxel grid introduces slight smoothing (especially with simple tri-linear interpolation).
- **Slice gaps and timing:** slices in an fMRI volume are acquired sequentially rather than simultaneously. If a subject coughs or sneezes mid-volume, earlier and later slices sit in different head positions, creating non-rigid distortion.
- **Non-rigid EPI artefacts:** magnetic field inhomogeneities near air-filled sinuses cause geometric distortions and signal dropouts that do not move rigidly with the head.

To reduce remaining motion-related variance, SPM saves the 6 estimated motion parameters (`rp_*.txt`) so they can be included as nuisance regressors in your later GLM. You can also visually inspect realignment quality in SPM using **Check Reg → Browse** to play the aligned time series as a movie.

---

## Within-Subject Coregistration (Inter-Modal Alignment)

Functional MRI (T2\*-weighted EPI) scans are fast enough to capture brain activity every 1–2 seconds, but their spatial resolution is relatively low and anatomical boundaries are blurry. **Coregistration** rigidly aligns the fMRI scans to a high-resolution **T1-weighted anatomical scan** from the same participant. This gives much sharper anatomical localisation of activations and lets us estimate more accurate spatial normalisation warps from the clean structural image.

### Why Mutual Information Replaces Mean-Squared Difference

Minimising the Mean-Squared Difference fails when matching two different MRI modalities: in a T1-weighted scan, **white matter is bright and CSF is dark**, whereas in a T2-weighted or EPI scan, **CSF is bright and white matter is dark**. Even when the two images are perfectly aligned, subtracting one from the other produces huge squared differences.

Instead, SPM maximises an information-theoretic measure called **Mutual Information (MI)**, computed from the **2D joint intensity histogram** of the two images:

1. Visit every overlapping voxel and plot its T1 intensity on the horizontal axis against its T2/EPI intensity on the vertical axis.
2. When the images are **misaligned**, a voxel of T1 white matter overlaps randomly with T2 grey matter, CSF, or air, smearing the joint histogram into a diffuse cloud.
3. When the images are **aligned**, each tissue class forms a tight, predictable cluster — knowing a voxel's T1 intensity strongly predicts its T2/EPI intensity, which maximises Mutual Information:

$$
I(A; B) = H(A) + H(B) - H(A, B)
$$

```matlab
% Joint intensity histogram and Mutual Information in MATLAB
H   = histcounts2(T1(:), T2(:), 24);
P   = H / sum(H(:));
pA  = sum(P, 2);  pB = sum(P, 1);
H_A = -sum(pA(pA>0) .* log2(pA(pA>0)));
H_B = -sum(pB(pB>0) .* log2(pB(pB>0)));
H_J = -sum(P(P>0)   .* log2(P(P>0)));
MI  = H_A + H_B - H_J;
```

Just like realignment, coregistration uses local optimisation and expects the images to start roughly aligned (within roughly **3–5 cm** and **15–20°**). If coregistration fails, manually reorient the image header in SPM first, and inspect the final overlap using **Check Reg** with the **Contour** overlay enabled. Note that small mismatches near the sinuses are normal because rigid-body coregistration cannot remove non-linear EPI dropouts or geometric distortions.

<div class="prep-lab" data-prep-widget="coreg-mi"></div>

---

## Between-Subject Spatial Normalisation

Every human brain has a unique size, aspect ratio, and folding pattern. To run a group-level statistical analysis across participants — and to report activations in a shared coordinate frame — we warp every participant's scans into a standard anatomical space, typically **ICBM / MNI space**.

### Step 1: 12-Parameter Affine Alignment

Spatial normalisation begins with a **12-parameter linear (affine) transformation**. In addition to the 6 rigid-body parameters (3 translations, 3 rotations), it adds **3 zooms** (stretching along $x$, $y$, $z$) and **3 shears** (tilting the axes relative to one another). This matches overall head size and proportions — you can try all 12 parameters directly in **Interactive Figure 1** above by toggling **Affine (12 params)**.

### Step 2: Nonlinear Deformation Fields and Regularisation

An affine transform can only stretch and tilt a brain uniformly; it cannot bend one lobe differently from another or expand enlarged ventricles locally. To capture local anatomical differences, SPM estimates a smooth **nonlinear deformation field** that maps every coordinate in template space to a slightly displaced coordinate in the individual's brain.

#### Building Intuition in 1D

In one dimension, a deformation replaces each position $x$ with a shifted position $x' = x + u(x)$, where the smooth displacement curve $u(x)$ is built by adding together smooth **basis functions** (such as sine or discrete cosine waves of increasing spatial frequency):

$$
u(x) = w_1 \sin(\pi x) + w_2 \sin(2\pi x) + w_3 \sin(3\pi x)
$$

Notice a crucial constraint: if the high-frequency weights become too large, the slope $dx'/dx$ can drop to zero or become negative, causing the warp to **fold space back on itself** (turning tissue inside-out so the transform is no longer invertible). To prevent anatomically impossible warps, SPM adds a **regularisation** penalty (bending energy) to the objective function that discourages extreme high-frequency bending.

```matlab
x = linspace(0, 1, 100);
u = 0.085*sin(pi*x) - 0.048*sin(2*pi*x);
y_warped = interp1(x, y_subject, x + u, 'linear', 0);
```

<div class="prep-lab" data-prep-widget="warp-1d"></div>

#### Extending to 2D (and 3D) Deformation Fields

In 2D, a nonlinear warp consists of **two smooth displacement images**: one giving the horizontal shift $u_x(x, y)$ at every pixel and one giving the vertical shift $u_y(x, y)$ (in 3D, a third image $u_z$ adds through-plane shifts). Combining $u_x$ and $u_y$ bends a regular coordinate grid into a **deformed mesh**; straightening that mesh back out produces the spatially normalised image.

The 2D analogue of the slope $dx'/dx > 0$ is the **Jacobian determinant** $\det({\bf J}) > 0$ at every point. Whenever $\det({\bf J}) \le 0$, mesh lines cross and the warp has folded.

```matlab
[X, Y] = meshgrid(linspace(-1, 1, 64));
img_warped = interp2(X, Y, img_subject, X - ux, Y - uy);
```

<div class="prep-lab" data-prep-widget="warp-2d"></div>

### Unified Segmentation: Tissue Priors, GMM, and Bias Correction

In modern SPM, spatial normalisation and tissue segmentation are solved together inside one unified algorithm (**Segment** / **Normalise**). Rather than matching raw MRI brightness directly to a single template image, SPM matches each participant's **grey matter (GM), white matter (WM), and CSF** maps to a standard **Tissue Probability Map (TPM)** in ICBM space.

This raises two linked challenges:

1. **Tissue classification via a Gaussian Mixture Model (GMM):** On a T1-weighted scan, CSF, grey matter, and white matter have distinct intensity peaks that can be modelled as a weighted sum of Gaussian bell curves, guided spatially by the deformed Tissue Probability Maps.
2. **Intensity Non-Uniformity (Bias Field) correction:** MRI receiver coils produce smooth, low-frequency brightness shading across the head so that white matter on one side of the brain can look as dark as grey matter on the opposite side. SPM models this bias field as a linear combination of smooth basis functions and divides it out so the tissue peaks separate cleanly.

Because better tissue estimates improve bias correction, cleaner bias correction sharpens the GMM, and sharper tissue maps improve the nonlinear deformation warp, SPM **iterates** between all three updates until the whole model converges.

<div class="prep-lab" data-prep-widget="seg-bias"></div>

---

## Spatial Smoothing

Even after nonlinear spatial normalisation, fine cortical folds (gyri and sulci) never line up identically from person to person. **Spatial smoothing** blurs each normalised functional volume by convolving it with a 3D **Gaussian kernel**.

You can think of smoothing as replacing each voxel's intensity with a **weighted local average** (a soft Region of Interest) centred on that voxel. Compared to a hard circular or box average, a Gaussian kernel weights the centre voxel most strongly and tapers smoothly to zero without sharp ringing edges.

The amount of smoothing is specified by the Gaussian's **Full Width at Half Maximum (FWHM)** — its width in millimetres at half of its peak height — which relates to the Gaussian standard deviation $\sigma$ by:

$$
\text{FWHM} = 2\sqrt{2 \ln 2}\,\sigma \approx 2.355\,\sigma
$$

In practice, human fMRI studies typically smooth with a Gaussian kernel of **6 to 10 mm FWHM**. This boosts signal-to-noise ratio (suppressing random voxel noise), helps slightly misaligned activation peaks overlap across subjects in group analyses, and makes the data better satisfy the smoothness assumptions used later for multiple-comparison correction (Random Field Theory). Too much smoothing, however, washes out fine anatomical detail and merges nearby brain areas.

```matlab
fwhm  = 8;                             % Typical fMRI smoothing (6-10 mm)
sigma = fwhm / sqrt(8 * log(2));       % Standard deviation in mm (~3.40 mm)
spm_smooth('wra_fmri.nii', 'swra_fmri.nii', [fwhm fwhm fwhm]);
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
l.onload=function(){
var s=document.createElement('script');
s.src=b+'fmri_preprocessing_demo.js';
document.head.appendChild(s);
};
l.onerror=function(){tryLoad(i+1);};
document.head.appendChild(l);
}
tryLoad(0);
})();
</script>
