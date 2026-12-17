# Localization of Equivalent Current Dipoles

This page describes source reconstruction based on "Variational Bayes
Equivalent Current Dipoles" (VB-ECDs). For more details about the
implementation, please refer to the help and comments in the routines
themselves, as well as the original paper by (Kiebel et al. 2008).

## Introduction

3D imaging (or distributed) reconstruction methods consider all possible
source location simultaneously, allowing for large and widely spread
clusters of activity. This is to be contrasted with "Equivalent Current
Dipole" (ECD) approaches which rely on two different hypotheses:

- only a few (say less than 5) sources are active simultaneously, and

- those sources are very focal.

This leads to the ECD model where the observed scalp potential will be
explained by a handful of discrete current sources, i.e. dipoles,
located inside the brain volume.

In contrast to the 3D imaging reconstruction, the number of ECDs
considered in the model, i.e. the number of "active locations", should
be defined a priori. This is a crucial step, as the number of sources
considered defines the ECD model. This choice should be based on
empirical knowledge of the brain activity observed or any other source
of information (for example by looking at the scalp potential
distribution). In general, each dipole is described by 6 parameters: 3
for its location, 2 for its orientation and 1 for its amplitude. Once
the number of ECDs is fixed, a non-linear optimisation algorithm is used
to adjust the dipoles parameters (6 times the number of dipoles) to the
observed potential.

Classical ECD approaches use a simple best fitting optimisation using
"least square error" criteria. This leads to relatively simple
algorithms but presents a few drawbacks:

- constraints on the dipoles are difficult to include in the framework;

- the noise cannot be properly taken into account, as its variance
  should be estimated alongside the dipole parameters;

- it is difficult to define confidence intervals on the estimated
  parameters, which could lead to over-confident interpretation of the
  results;

- models with different numbers of dipoles cannot be compared except
  through their goodness-of-fit, which can be misleading.

As adding dipoles to a model will necessarily improve the overall
goodness of fit, one could erroneously be tempted to use as many ECDs as
possible and to perfectly fit the observed signal.
Through using Bayesian techniques, however, it is possible to circumvent
all of the above limitations of classical approaches.

Briefly, a probabilistic generative model is built providing a
likelihood model for the data[^1]. The model is completed by a set of
priors on the various parameters, leading to a Bayesian model, allowing
the inclusion of user-specified prior constraints.

A "variational Bayes" (VB) scheme is then employed to estimate the
posterior distribution of the parameters through an iterative procedure.
The confidence interval of the estimated parameters is therefore
directly available through the estimated posterior variance of the
parameters. Critically, in a Bayesian context, different models can be
compared using their evidence or marginal likelihood. This model
comparison is superior to classical goodness-of-fit measures, because it
takes into account the complexity of the models (e.g., the number of
dipoles) and, implicitly, uncertainty about the model parameters. VB-ECD
can therefore provide an objective and accurate answer to the question:
Would this data set be better modelled by 2 or 3 ECDs?

## Procedure in SPM

SPM offers two routines for fitting dipoles with VB-ECD:

- the routine started from the `Invert` button of the
  [3D source reconstruction GUI](eeg_imaging.md) by choosing `VB-ECD`,
  which looks for a
  small number of dipoles among a set of candidate locations on the
  cortical surface, using Bayesian model reduction;
- the original VB-ECD routine (Kiebel et al. 2008), where you specify the
  number of dipoles and the priors on their locations and moments
  yourself. It is started from the MATLAB command line with
  `D = spm_eeg_inv_vbecd_gui(D)`.

The figures on this page were made with the evoked responses of the
[EEG MMN tutorial](../../tutorials/MEEG/mmn/index.md) data (the average
of the trials of the first condition), fitting the N1 response between 90 and 130 ms
with the template head model.

### Head and forward model

The engine calculating the projection of the dipolar sources on the
scalp electrodes comes from FieldTrip and is the same as for the 3D
imaging or DCM. The head model should thus be prepared the same way, as
described on the [imaging](eeg_imaging.md) page (the `template` or `MRI`,
`Co-register` and `Forward Model` buttons). For the same data set,
differences between the VB-ECD and imaging reconstructions would
therefore be due to the reconstruction approach only.

The data should be averaged (evoked responses), as each selected trial
is fitted separately.

### VB-ECD reconstruction with Bayesian model reduction

To get started, after loading the data and preparing the head model,
press the `Invert` button. The first choice you will see is between
`Imaging`, `VB-ECD` and `DCM`. The `Imaging` reconstruction corresponds to
the imaging solution, as described on the [imaging](eeg_imaging.md) page,
and `DCM` is described on the [DCM](eeg_DCM.md) page. After pressing
`VB-ECD` you will be asked for:

1. the time bin or time window for the reconstruction (in ms), within
   the epoch length;
2. the number of dipoles to keep (1, 2, 4, 8, 16 or 32);
3. whether to restrict the dipoles to a part of the brain: `none`,
   `auditory` (two spheres with a radius of 36 mm around the left and
   right auditory cortex) or `visual`;
4. the trial types (conditions) to fit, if the dataset contains more
   than one. The data of the selected trial types are fitted together;
5. the units of the EEG data, if they are not specified in the dataset.

The routine then summarises the data in the selected time window by up
to 4 principal spatial modes, and fits them with 64 dipoles placed on
vertices of the cortical mesh (inside the selected region, if any), with
fixed orientations normal to the cortical surface. The prior covariance
of the dipole moments links nearby dipoles and homologous dipoles in the
two hemispheres. The least likely dipoles are then removed, using
Bayesian model reduction, until only the requested number of dipoles is
left.

The results are shown in the SPM graphics window and saved in the data
structure `D` in the field `.inv{D.val}.inverse`, which you should save
with the `Save` button of the 3D GUI.

![The result of the VB-ECD routine for 2 dipoles restricted to the auditory regions. Top left: the location of the dipoles on the cortical mesh. Top right: the change in the log evidence as dipoles are removed and the time courses of the two dipoles. Middle: the measured and predicted topography of the first spatial mode. Bottom: the measured and predicted data in the selected time window](../../assets/figures/manual/meeg/vbecd/vbecd_gui_result.png)

### Original VB-ECD routine

The original routine is started from the MATLAB command line with
`D = spm_eeg_inv_vbecd_gui(D)`, for a dataset `D` with a head model.
You are then invited to fill in information about the ECD model in the
following order:

1. indicate the time bin or time window for the reconstruction, within
   the epoch length. Note that the data will be averaged over the
   selected time window! VB-ECD will thus always be calculated for a
   single time bin.

2. enter the trial type(s) to be reconstructed. Each trial type will be
   reconstructed separately.

3. add a single (i.e. individual) dipole or a pair of symmetric dipoles
   to the model. Each "element" (single or pair) is added individually
   to the model.

4. use "Informative" or "Non-informative" location priors.
   "Non-informative" means flat priors over the brain volume. With
   "Informative", you can enter the a priori location of the
   source[^2] in MNI coordinates, and the variance of the location (in
   mm², e.g. `100 100 100` for an uncertainty of about 10 mm in each
   direction).

5. use "Informative" or "Non-informative" moment priors.
   "Non-informative" means flat priors over all possible directions and
   amplitude. With "Informative", you can enter the a priori moment of
   the source[^3] and its variance.

6. go back to step 3 and add some more dipole(s) to the model, or stop
   adding dipoles.

7. specify the number of iterations. These are repetitions of the
   fitting procedure with different initial conditions. Since there are
   multiple local maxima in the objective function, multiple iterations
   are necessary to get good results especially when non-informative
   location priors are chosen.

The routine then proceeds with the VB optimization scheme to estimate
the model parameters. There is graphical display of the intermediate
results. When the best solution is selected the model evidence will be
shown at the top of the SPM Graphics window. This number can be used to
compare solutions with different priors. The bottom row of plots shows
the free energy, the percentage of variance explained and the dipole
amplitudes for each iteration, with the selected (best) iteration marked
in red.

![The result of the original VB-ECD routine for a symmetric pair of dipoles with an informative location prior around the auditory cortex (3 iterations)](../../assets/figures/manual/meeg/vbecd/vbecd_classic_fit.png)

Results are finally saved into the data structure `D` in the field
`.inv{D.val}.inverse` and displayed in the graphics window.

### Result display

The results of the original routine can be displayed again with the
`mip` button (under `Invert`) of the 3D GUI, or with the command
`spm_eeg_inv_vbecd_disp('Init', D, ind)`, where `ind` is the index of the
reconstruction in `D.inv`.

![The display of a VB-ECD solution](../../assets/figures/manual/meeg/vbecd/vbecd_classic_disp.png)

In the upper part, the 3 main figures display the 3 orthogonal views of
the brain with the dipole location and orientation superimposed. The
location confidence interval is described by the dotted ellipse around
the dipole location on the 3 views. It is not possible to click through
the image, as the display is automatically centred on the dipole
displayed. It is possible though to zoom into the image, using the
right-click context menu.

The lower left table displays the current dipole location, orientation
(Cartesian or polar coordinates) and amplitude in various formats.

The lower right table allows for the selection of trial types and
dipoles. Display of multiple trial types and multiple dipoles is also
possible. The display will center itself on the average location of the
dipoles.

### Batch tools

The batch tool contains two related tools under "M/EEG" → "Source
reconstruction": "Bayesian Dipole fit"
([batch reference](../docs/spm.meeg.source.dipfit.md)), which runs the
original VB-ECD fit with the priors given in the batch, and "Bayesian
moment fit" ([batch reference](../docs/spm.meeg.source.momentfit.md)),
which estimates the moments of dipoles at fixed locations. At present
the "Bayesian Dipole fit" tool only supports MEG data.

## References

Kiebel, S. J., J. Daunizeau, C. Phillips, and K. J. Friston. 2008.
"Variational Bayesian Inversion of the Equivalent Current Dipole Model
in EEG/MEG." *NeuroImage* 39 (2): 728--41.
<https://doi.org/10.1016/j.neuroimage.2007.09.005>.

[^1]: This includes an independent and identically distributed (IID)
    Normal distribution for the errors, but other distributions could be
    specified.

[^2]: For a pair of dipoles, only the coordinates of one dipole are
    required.

[^3]: For a pair of dipoles, only the moment of one dipole is required.
