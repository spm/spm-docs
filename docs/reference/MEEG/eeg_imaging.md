# 3D source reconstruction: imaging approach

## Introduction

This page describes the imaging (or distributed) method for implementing EEG/MEG source reconstruction in SPM. This approach results in a spatial projection of sensor data into (3D) brain space and considers brain activity as comprising a very large number of dipolar sources spread over the cortical sheet, with fixed locations and orientations. This renders the observation model linear, the unknown variables being the source amplitudes or power.

Given epoched and preprocessed data (see [Preprocessing](eeg_preprocessing.md)), the evoked and/or induced activity for each dipolar source can be estimated, for a single time-sample or a wider peristimulus time window.

The obtained reconstructed activity is in 3D voxel space and can be further analysed using mass-univariate analysis in SPM.

Contrary to PET/fMRI data reconstruction, EEG/MEG source reconstruction is a non-trivial operation. Often compared to estimating a body shape from its shadow, inferring brain activity from scalp data is mathematically ill-posed and requires prior information such as anatomical, functional or mathematical constraints to isolate a unique and most probable solution (Baillet, Mosher, and Leahy 2001).

Distributed linear models have been around for several decades now (Dale and Sereno 1993) and the proposed pipeline in SPM for an imaging solution is classical and very similar to common approaches in the field. However, at least two aspects are quite original and should be emphasised here:

- Based on an empirical Bayesian formalism, the inversion is meant to be generic in the sense it can incorporate and estimate the relevance of multiple constraints of varied nature; data-driven relevance estimation being made possible through Bayesian model comparison (Friston et al. 2002, 2006; Phillips et al. 2005; Mattout et al. 2006).

- The subject's specific anatomy is incorporated in the generative model of the data, in a fashion that eschews individual cortical surface extraction. The individual cortical mesh is obtained automatically from a canonical mesh in MNI space, providing a simple and efficient way of reporting results in stereotactic coordinates.

The EEG/MEG imaging pipeline is divided into four consecutive steps which characterise any inverse procedure with an additional step of summarising the results. On this page, we go through each of the steps that need completing when proceeding with a full inverse analysis:

1. Source space modelling,
2. Data co-registration,
3. Forward computation,
4. Inverse reconstruction,
5. Summarising the results of inverse reconstruction as an image.

Whereas the first three steps are part of the whole generative model, the inverse reconstruction step consists of Bayesian inversion, and is the only step involving actual EEG/MEG data.

The figures on this page were made by going through these steps with the averaged EEG data of the [EEG MMN tutorial](../../tutorials/MEEG/mmn/index.md) (128 channels, standard and oddball conditions), using the template head model and the default settings.

## Getting started

Everything which is described hereafter is accessible from the SPM user-interface by choosing the "EEG" application (`spm eeg`) and pressing the `3D Source Reconstr.` button. When you press this button a new window will appear with a GUI that will guide you through the necessary steps to obtain an imaging reconstruction of your data. At each step, the buttons that are not yet relevant for this step will be disabled. When you open the window the only two buttons you can press are `Load` which enables you to load a pre-processed SPM M/EEG dataset and the `Group inversion` button that will be described below.

![The 3D source reconstruction GUI after loading a dataset](../../assets/figures/manual/meeg/imaging/imaging_gui_start.png)

You can load a dataset which is either epoched with single trials for different conditions, averaged with one event-related potential (ERP) per condition, or grand-averaged. An important pre-condition for loading a dataset is that it should contain sensors and fiducials. This will be checked when you load a file and loading will fail in case of a problem. You should make sure that for each modality present in the dataset as indicated by channel types (either EEG or MEG) there is a sensor description. If, for instance, you have an MEG dataset with some EEG channels that you don't actually want to use for source reconstruction, change their type to "LFP" or "Other" before trying to load the dataset (the difference is that LFP channels will still be filtered and available for artefact detection whereas Other channels won't). MEG datasets converted by SPM from their raw formats will always contain sensor and fiducial descriptions. In the case of EEG for some supported channel setups (such as extended 10-20 or BioSemi) SPM will provide default channel locations and fiducials that you can use for your reconstruction. Sensor and fiducial descriptions can be modified using the `Prepare` interface and in this interface you can also verify that these descriptions are sensible by performing a coregistration (see [Prepare](eeg_preprocessing.md#preparing-the-data-after-conversion-and-specifying-batch-inputs) and also below for more details about coregistration).

When you successfully load a dataset you are asked to give a name to the present analysis cell. In SPM it is possible to perform multiple reconstructions of the same dataset with different parameters. The results of these reconstructions will be stored with the dataset if you press the `Save` button (they are not saved automatically, so remember to press it before closing the window). They can be loaded and reviewed again using the 3D GUI and also with the [M/EEG Review tool](eeg_review.md). From the command line you can access source reconstruction results via the `D.inv` field of the meeg object. This field (if present) is a cell array of structures and does not require methods to access and modify it. Each cell contains the results of a different reconstruction. In the GUI you can navigate between these cells using the buttons in the second row. You can also create, delete and clear cells. The label you input at the beginning will be attached to the cell for you to identify it.

## Source space modelling

After entering the label, you will see the `template` and `MRI` buttons enabled. The `MRI` button will create individual head meshes describing the boundaries of different head compartments based on the subject's structural scan. SPM will ask for the subject's structural image. It might take some time to prepare the model, as the image needs to be segmented. The individual meshes are generated by applying the inverse of the deformation field needed to normalise the individual structural image to MNI template to canonical meshes derived from this template. This method is more robust than deriving the meshes from the structural image directly and can work even when the quality of the individual structural images is low.

Presently, we recommend the `template` button for EEG and a head model based on an individual structural scan for MEG. In the absence of an individual structural scan, combining the template head model with the individual headshape also results in a quite precise head model. The `template` button uses SPM's template head model based on the MNI brain. The corresponding structural image can be found under `canonical/single_subj_T1.nii` in the SPM directory. When you use the template, different things will happen depending on whether your data is EEG or MEG. For EEG, your electrode positions will be transformed to match the template head. So even if your subject's head is quite different from the template, you should be able to get good results. For MEG, the template head will be transformed to match the fiducials and headshape that come with the MEG data. In this case, having a headshape measurement can be quite helpful in providing SPM with more data to scale the head correctly. From the user's perspective, the two options will look quite similar.

No matter whether the `MRI` or `template` button was used, the cortical mesh, which describes the locations of possible sources of EEG and MEG signal, is obtained from a template mesh. In the case of EEG, the mesh is used as is, and in the case of MEG, it is transformed with the head model. Three cortical mesh sizes are available: "coarse", "normal" and "fine" (5124, 8196 and 20484 vertices respectively). It is advised to work with the "normal" mesh. Choose "coarse" if your computer has difficulties handling the "normal" option. "Fine" is probably an overkill.

When the meshes are ready they are displayed in the graphics window (the `display` button under `template`/`MRI` shows them again): the cortex, the inner skull, the outer skull and the scalp meshes, overlaid on axial slices of the structural image, together with the MRI fiducials (cyan).

![The template head meshes (cortex, inner skull, outer skull and scalp) overlaid on slices of the template structural image](../../assets/figures/manual/meeg/imaging/imaging_meshes.png)

Both steps can also be done in the batch tool, with "M/EEG" → "Source reconstruction" → "Head model specification" ([batch reference](../docs/spm.meeg.source.headmodel.md)), which builds the meshes, does the coregistration (with fiducials given by label and position) and specifies the forward model in one go.

## Coregistration

In order for SPM to provide a meaningful interpretation of the results of source reconstruction, it should link the coordinate system in which sensor positions are originally represented to the coordinate system of a structural MRI image (MNI coordinates). In general, to link between two coordinate systems, you will need a set of at least 3 points whose coordinates are known in both systems. This is a kind of *Rosetta stone* that can be used to convert a position of any point from one system to the other. These points are called "fiducials", and the process of providing SPM with all the necessary information to create the *Rosetta stone* for your data is called "coregistration".

There are two possible ways of coregistrating the EEG/MEG data into the structural MRI space:

1. Landmark-based coregistration (using fiducials only).
   The rigid transformation matrices (Rotation and Translation) are computed such that they match each fiducial in the EEG/MEG space to the corresponding one in sMRI space. The same transformation is then applied to the sensor positions.

2. Surface matching (between some headshape in MEG/EEG space and some sMRI derived scalp tessellation).
   For EEG, the sensor locations can be used instead of the headshape. For MEG, the headshape is first coregistrated into sMRI space; the inverse transformation is then applied to the head model and the mesh. Surface matching is performed using an Iterative Closest Point algorithm (ICP). The ICP algorithm (Besl and McKay 1992) is an iterative alignment algorithm that works in three phases:

   - Establish correspondence between pairs of features in the two structures that are to be aligned based on proximity;
   - Estimate the rigid transformation that best maps the first member of the pair onto the second;
   - Apply that transformation to all features in the first structure. These three steps are then reapplied until convergence is concluded. Although simple, the algorithm works quite effectively when given a good initial estimate.

In practice, after pressing the `Co-register` button, you will need to specify the points in the sMRI image that correspond to your M/EEG fiducials. If you have more fiducials (which may happen for EEG as in principle any electrode can be used as a fiducial), you will be asked at the first step to select the fiducials you want to use. You can select more than 3, but not less. Then, for each M/EEG fiducial you selected, you will be asked to specify the corresponding position in the sMRI image in one of 3 ways:

- `select` - locations of some points such as the commonly used nasion and preauricular points and also CTF recommended fiducials for MEG (as used at the FIL) are hard-coded in SPM. If your fiducial corresponds to one of these points, you can select this option and then select the correct point from a list.
- `type` - here you can enter the MRI coordinates in mm for your fiducial (a $1 \times 3$ vector). If your fiducial is not on SPM's hard-coded list, it is advised to carefully find the right point on either the template image or on your subject's own image normalised to the template. You can do this by just opening the image using SPM's Display/images functionality. You can then record the MNI coordinates and use them in all coregistrations you need to do using the "type" option.
- `click` - here you will be presented with a structural image where you can click on the right point. This option is good for "quick and dirty" coregistration or to try out different options.

You will also have the option to skip the current fiducial, but remember that at least 3 fiducials must be specified in the end. Otherwise, the coregistration will fail.

For EEG data whose fiducials are labelled `spmnas`, `spmlpa` and `spmrpa` (the labels SPM gives to the fiducials of its template electrode positions, see [Prepare](eeg_preprocessing.md#preparing-the-data-after-conversion-and-specifying-batch-inputs)), the coregistration is done automatically without these questions, as the positions of these fiducials on the template are known.

After you specify the fiducials, you will be asked whether to use the headshape points if they are available. For EEG, it is advised to always answer "yes". For MEG, if you use a head model based on the subject's sMRI and have precise information about the 3 fiducials (for instance by doing a scan with fiducials marked by vitamin E capsules), using the headshape might actually do more harm than good. In other cases, it will probably help, as in EEG.

The results of coregistration will be presented in SPM's graphics window (if the dataset has more than one modality, you will first be asked which one to display). It is important to examine the results carefully before proceeding. In the top plot, you will see the scalp, the inner skull, and the cortical mesh with the sensors and the fiducials. For EEG, make sure that the sensors are on the scalp surface. For MEG, check that the head position in relation to the sensors makes sense and the head does not, for instance, stick outside the sensor array. In the bottom plot, the sensor labels will be shown in a topographical array. Check that the top labels correspond to anterior sensors, bottom to posterior, left to left, and right to right, and also that the labels are where you would expect them to be topographically. The plot can be rotated with the mouse to check it from all sides.

![Coregistration result for the EEG MMN data. Top: the scalp (orange), inner skull (red) and cortex (blue) meshes with the electrodes (black) and the fiducials (MRI fiducials as cyan disks and the EEG fiducials as purple diamonds). Bottom: the sensor layout seen from above](../../assets/figures/manual/meeg/imaging/imaging_coreg.png)

The coregistration can be repeated at any time by pressing `Co-register` again, and the result is shown again with the `display` button under it.

## Forward computation

Forward computation refers to calculating the effect that each dipole on the cortical mesh would have on the sensors. The result is an N x M matrix, where N is the number of sensors and M is the number of mesh vertices (that you chose from several options at a previous step). This matrix can be quite big and it is, therefore, not stored in the header, but in a separate `*.mat` file which has `SPMgainmatrix` in its name and is written in the same directory as the dataset. Each column in this matrix is a so-called "lead field" corresponding to one mesh vertex.

The lead fields are computed using the forward modelling functions of FieldTrip[^1] (originally developed by Robert Oostenveld as the "forwinv" toolbox), which are included in SPM. This computation is based on Maxwell's equations and makes assumptions about the physical properties of the head. There are different ways to specify these assumptions which are known as "forward models".

When you press the `Forward Model` button (which should be enabled after successful coregistration), you will have a choice of several head models depending on the modality of your dataset: "EEG BEM" (boundary element model with three compartments) or "3-Shell Sphere" for EEG and "Single Sphere", "MEG Local Spheres" or "Single Shell" for MEG. We presently recommend using "Single Shell" for MEG and "EEG BEM" for EEG. You can also try other options and compare them using model evidence (see below). The first time you use the EEG BEM option with a new structural image (and also the first time you use the `Template` option) a lengthy computation will take place that prepares the BEM model based on the head meshes. The BEM will then be saved in a quite large `*.mat` file with ending `_EEG_BEM.mat` in the same directory with the structural image ("canonical" subdirectory of SPM for the template). When the head model is ready, it will be displayed in the graphics window with the cortical mesh and sensor locations, which you should verify for the final time to make sure that everything fits well together.

![The EEG BEM forward model with the cortical mesh and the electrodes](../../assets/figures/manual/meeg/imaging/imaging_forward.png)

The actual lead field matrix will be computed at the beginning of the next step and saved. This is a time-consuming step and it takes longer for high-resolution meshes. The lead field file will be used for all subsequent inversions if you do not change the coregistration and the forward model.

## Inverse reconstruction

To get started press the `Invert` button. The first choice you will see is between `Imaging`, `VB-ECD`, and `DCM`. For reconstruction based on an empirical Bayesian approach to localize either the evoked response, the evoked power, or the induced power, as measured by EEG or MEG press the `Imaging` button. DCM is explained on the [DCM](eeg_DCM.md) page.

If you have trials belonging to more than one condition in your dataset, then the next choice you will have is whether to invert all the conditions together or to choose a subset. It is recommended to invert the conditions together if you are planning to later do a statistical comparison between them. If you have only one condition, or after choosing the conditions, you will get a choice between "Standard" and "Custom" inversion. If you choose "Standard" inversion, SPM will start the computation with default settings. These correspond to the multiple sparse priors (MSP) algorithm (Friston et al. 2008), in its greedy search ("GS") implementation, which is then applied to the whole input data segment.

If you want to fine-tune the parameters of the inversion, choose the "Custom" option. You will then have the possibility to choose between several types of inversion differing by their hyperprior models:

- `GS` - multiple sparse priors, optimised with a greedy search (the default);
- `COH` - a smoothness prior similar to methods such as LORETA;
- `IID` - independent and identically distributed sources, equivalent to classical minimum norm;
- `EBB` - empirical Bayes beamformer (Belardinelli et al. 2012).

You can then choose the time window that will be available for inversion. Based on our experience, it is recommended to limit the time window to the activity of interest in cases when the amplitude of this activity is low compared to activity at other times. The reason is that if the irrelevant high-amplitude activity is included, the source reconstruction scheme will focus on reducing the error for reconstructing this activity and might ignore the activity of interest. In other cases, when the peak of interest is the strongest peak or is comparable to other peaks in its amplitude, it might be better not to limit the time window to let the algorithm model all the brain sources generating the response and then to focus on the sources of interest using the appropriate contrast (see below). There is also an option to apply a Hanning taper to the channel time series in order to downweight the possible baseline noise at the beginning and end of the trial. There is also an option to pre-filter the data (high-pass at 0, 1, 8 or 16 Hz and low-pass at 48, 128 or 256 Hz). Next, you can add "source priors": an image or mesh with prior information about the locations of the sources, for instance from an fMRI analysis (a NIfTI image, a GIfTI file with one value per mesh vertex or a `*.mat` file). Finally, you can restrict solutions to particular brain areas: either to spheres around a set of locations (`roi`, loading a `*.mat` file with a $K \times 3$ matrix containing MNI coordinates of the areas of interest and then specifying the radius of the spheres) or to a region defined by a mask image (`mask`).

This option may initially seem strange, as it may seem to overly bias the source reconstructions returned. However, in the Bayesian inversion framework, you can compare different inversions of the same data using Bayesian model comparison. By limiting the solutions to particular brain areas you greatly simplify your model and if that simplification really captures the sources generating the response, then the restricted model will have much higher model evidence than the unrestricted one. If, however, the sources you suggested cannot account for the data, the restriction will result in a worse model fit and depending on how much worse it is, the unrestricted model might be better in the comparison. So using this option with subsequent model comparison is a way, for instance, to integrate prior knowledge from the literature or from fMRI/PET/DTI into your inversion. It also allows for comparison of alternative prior models.

Note that for model comparison to be valid all the settings that affect the input data, like the time window, conditions used, and filtering should be identical.

SPM imaging source reconstruction also supports multi-modal datasets. These are datasets that have both EEG and MEG data from a simultaneous recording. Datasets from the MEGIN MEG system which has two kinds of MEG sensors are also treated as multimodal. If your dataset is multimodal, a dialogue box will appear asking to select the modalities for source reconstruction from a list (for MEGIN data, also "MEGPLANAR"). If you select more than one modality, multimodal fusion will be performed. This option based on the paper by Henson et al. (Henson, Mouchlianitis, and Friston 2009) uses a heuristic to rescale the data from different modalities so that they can be used together.

Once the inversion is completed, you will see the time course of the region with maximal activity in the top plot of the graphics window (red: the condition shown, grey: the other conditions, with dotted lines for the confidence intervals). The bottom plot will show the maximal intensity projection (MIP) at the time of the maximal activation. You will also see the percentage of variance explained and the log-evidence value that can be used for model comparison, as explained above. Note that not all the output of the inversion is displayed. The full output consists of time courses for all the sources and conditions for the entire time window. You can view more of the results using the controls in the bottom right corner of the 3D GUI. These allow focusing on a particular time or brain area (type a time in ms or MNI coordinates in mm in the box and press `mip`) and condition (the `condition` button cycles through the conditions). One can also display a movie of the evolution of neuronal activity (`movie`, between the times given on the right). If you type MNI coordinates and tick `extract` before pressing `mip`, the source time course at that location is extracted and saved as a new dataset.

![The result of the "Standard" inversion of the EEG MMN data: the estimated response of the source with the strongest activity (top) and the MIP of the activity at the time of its peak (bottom)](../../assets/figures/manual/meeg/imaging/imaging_invert.png)

![The 3D GUI after the inversion: the buttons for displaying and summarising the results are now enabled](../../assets/figures/manual/meeg/imaging/imaging_gui_inverted.png)

Inversions can also be run in the batch tool, with "M/EEG" → "Source reconstruction" → "Source inversion" ([batch reference](../docs/spm.meeg.source.invert.md)), which has the same options as the "Custom" inversion and in addition allows inverting several datasets together (see [Group inversion](#group-inversion) below) and running several inversions with different settings. "Source inversion, iterative" ([batch reference](../docs/spm.meeg.source.invertiter.md)) repeats the inversion with different random sets of patches and keeps the best one.

## Summarising the results of inverse reconstruction as an image

SPM provides the option to write results as 3D NIfTI images (or GIfTI files with values on the cortical mesh), enabling subsequent GLM-based statistical analysis using Random Field theory. This resembles the 2nd level analysis in fMRI for drawing inferences on region and trial-specific effects at the between-subject level.

This process involves summarising trial- and subject-specific responses with a single 3D image in source space. Crucially, this requires defining a time-frequency contrast window for each contrast image. This flexible and generic approach allows specifying data features for inference (e.g., gamma activity around 300 ms or average response between 80 and 120 ms). Define this contrast by clicking the `Window` button. You will be prompted to enter the time window of interest (in ms, peri-stimulus time). Specify one or more time segments (separated by a semicolon), or a single time point by repeating the same value twice. Next, specify the frequency band. If you want to average the source time course, leave this at the default, zero. In this case, the window is weighted by a Gaussian. For a single time point, this will be a Gaussian with an 8 ms full width half maximum (FWHM). If you specify a particular frequency or frequency band, a series of Morlet wavelet projectors will be generated, summarising the energy in the time window and band of interest.

There is a difference between specifying a frequency band of interest as zero, compared to specifying a wide band covering the entire frequency range of your data. In the former case, the time course of each dipole will be averaged, weighted by a Gaussian. If the time course changes polarity within your time window, the activity can average out, and even a strong response can produce a value of zero in an ideal case. In the latter case, the power is integrated over the entire spectrum, ignoring phase, which is equivalent to calculating the sum of squared amplitudes in the time domain.

If the data file is epoched rather than averaged, you will have a choice between "evoked", "induced", and "trials". If you have multiple trials for certain conditions, the projectors generated in the previous step can either be applied to each trial and the results averaged (induced), or applied to the averaged trials (evoked). Thus, it is possible to localise induced activity with no phase-locking to the stimulus. You can also focus on the frequency content of the ERP using the "evoked" option. The results will differ. The specified projectors (bottom plot) and the resulting MIP (top plot) will be displayed when the operation is completed. The "trials" option allows exporting an image per trial, which may be useful for within-subject statistics. The images are exported as 4D-NIfTI with one file per condition, including all trials for that condition.

![The contrast window for the EEG MMN inversion: a 150-200 ms time window with the frequency band left at zero. Top: the MIP of the summarised activity. Bottom: the Gaussian time window](../../assets/figures/manual/meeg/imaging/imaging_contrast.png)

Click the `Image` button to write out the contrast results. You can export them as values on a mesh (GIfTI, answer `mesh`) or volumetric 3D images (NIfTI, answer `image`). The files are written next to the dataset and their names contain the dataset name, the inversion number, the time and frequency window and the condition number, for instance `EEG_MMN_1_t150_200_f_1.nii` for the first condition (the `display` button under `Image` shows them on the template structural image). Both formats are supported by SPM statistical tools. When generating an image per trial, the images are exported as 4D-NIfTI with one file per condition, including all trials for that condition. The values of the exported images are normalised to reduce between-subject variance. For optimal results, it is recommended to export images for all time windows and conditions that will be included in the same statistical analysis in one step. Be aware that the images exported from the source reconstruction are somewhat peculiar due to smoothing from a 2D cortical sheet into a 3D volume. SPM statistical tools have been optimised to handle these peculiarities and produce sensible results. If you try to analyse the images with older versions of SPM or with different software packages, you might obtain different (less focal) results.

![The exported image for the standard condition, overlaid on the template structural image](../../assets/figures/manual/meeg/imaging/imaging_image.png)

In the batch tool, contrasts and images are computed with "M/EEG" → "Source reconstruction" → "Inversion results" ([batch reference](../docs/spm.meeg.source.results.md)). Time courses of sources at given locations can be extracted with "Source extraction" ([batch reference](../docs/spm.meeg.source.extract.md)).

## Rendering interface

Click the `render` button to open a new GUI window displaying the inversion results on the brain surface. You can rotate the brain, focus on different time points (with the `pst` slider or by typing the time in ms), set the transparency of the brain and the threshold of the displayed activity, run a movie, and compare the predicted and observed scalp topographies and time series. The "virtual electrode" option allows extracting the time course from any point on the mesh and the MIP at the time of maximal activation at that point. Press the button and click anywhere in the brain. An additional tool for reviewing the results is available in the [M/EEG Review](eeg_review.md) function.

![The rendering interface. The cortical mesh is shown from above with increased transparency; the bottom part compares the observed and predicted scalp topographies at 170 ms](../../assets/figures/manual/meeg/imaging/imaging_render.png)

## Group inversion

A challenge with MSP inversion is that it sometimes produces solutions that are so focal in each subject that the spatial overlap between the activated areas across subjects is insufficient to yield a significant result in a between-subjects contrast. This issue could be improved by smoothing, but smoothing compromises spatial resolution, undermining the primary advantage of using an inversion method that can produce focal solutions.

To address this issue, we proposed a modification of the MSP method (Litvak and Friston 2008) that effectively restricts the activated sources to be the same across all subjects, with only the degree of activation allowed to vary. This modification enables obtaining significance levels close to those of non-focal methods, such as minimum norm, while preserving accurate spatial localisation.

Group inversion can produce much better results than individual inversions because it introduces an additional constraint for the ill-posed inverse problem, namely that the responses in all subjects should be explained by the same set of sources. Thus, it should be your method of choice when analysing an entire study with subsequent GLM analysis of the images.

Group inversion works similarly to the process described above. Start it by pressing the "Group inversion" button immediately after opening the 3D GUI. You will be prompted to specify a list of M/EEG data sets to invert together. The routine will then ask you to perform coregistration for each of the files and specify all inversion parameters in advance. You can also specify contrast parameters in advance. The inversion will proceed by computing the inverse solution for all files and writing out the output images. The results for each subject will also be saved in the header of the corresponding input file. After the inversion, you can load this file into the 3D GUI and explore the results as described above.

## Batching source reconstruction

There is an option to run imaging source reconstruction using the SPM batch tool. Access it by pressing the "Batch" button in the main SPM window and then navigating to "SPM" → "M/EEG" → "Source reconstruction". Separate tools are available for building head models ([Head model specification](../docs/spm.meeg.source.headmodel.md)), computing the inverse solution ([Source inversion](../docs/spm.meeg.source.invert.md)), and computing contrasts and generating images ([Inversion results](../docs/spm.meeg.source.results.md)). This allows generating images for several different contrasts from the same inversion. All three tools support multiple datasets as inputs. In the case of the inversion tool, group inversion will be performed for multiple datasets. The same menu also contains tools for simulating data from given sources ([Simulation of sources](../docs/spm.meeg.source.simulate.md)), extracting source time courses ([Source extraction](../docs/spm.meeg.source.extract.md)), and for dipole fitting. The batch for source reconstruction of the MMN data is shown in the [EEG MMN tutorial](../../tutorials/MEEG/mmn/index.md).

## Appendix: data structure

The MATLAB object describing a given EEG/MEG dataset in SPM is denoted as *D*. Within that structure, each new inverse analysis will be described by a new cell of sub-structure field *D.inv* and will consist of the following fields:

- `method`: character string indicating the method, "Imaging" in the present case;
- `mesh`: sub-structure with relevant variables and filenames for source space and head modelling;
- `datareg`: sub-structure with relevant variables and filenames for EEG/MEG data registration into MRI space;
- `forward`: sub-structure with relevant variables and filenames for forward computation;
- `inverse`: sub-structure with the inversion settings and results;
- `contrast`: sub-structure with the settings and results of the contrast (time-frequency window);
- `comment`: character string provided by the user to characterise the present analysis;
- `date`: date of the last modification made to this analysis;
- `gainmat`: name of the gain matrix file.

## References

Baillet, S., J. C. Mosher, and R. M. Leahy. 2001. "Electromagnetic Brain Mapping." *IEEE Sign. Proc. Mag.* 18: 14--30.

Belardinelli, P., E. Ortiz, G. Barnes, U. Noppeney, and H. Preissl. 2012. "Source Reconstruction Accuracy of MEG and EEG Bayesian Inversion Approaches." *PLoS ONE* 7 (12): e51985. https://doi.org/10.1371/journal.pone.0051985.

Besl, P. J., and N. D. McKay. 1992. "A Method for Registration of 3-d Shapes." *IEEE Trans. Pat. Anal. And Mach. Intel.* 14 (2): 239--56.

Dale, A. M., and M. Sereno. 1993. "Improved Localization of Cortical Activity by Combining EEG and MEG with MRI Surface Reconstruction: A Linear Approach." *J. Cognit. Neurosci.* 5: 162--76.

Friston, K. J., L. Harrison, J. Daunizeau, S. J. Kiebel, C. Phillips, N. Trujillo-Barreto, R. N. A. Henson, G. Flandin, and J. Mattout. 2008. "Multiple Sparse Priors for the M/EEG Inverse Problem." *NeuroImage* 39 (3): 1104--20. https://doi.org/10.1016/j.neuroimage.2007.09.048.

Friston, K. J., R. N. A. Henson, C. Phillips, and J. Mattout. 2006. "Bayesian Estimation of Evoked and Induced Responses." *Human Brain Mapping* 27: 722--35. https://doi.org/10.1002/hbm.20214.

Friston, K. J., W. D. Penny, C. Phillips, S. J. Kiebel, G. Hinton, and J. Ashburner. 2002. "Classical and Bayesian Inference in Neuroimaging: Theory." *NeuroImage* 16: 465--83.

Henson, R. N. A., E. Mouchlianitis, and K. J. Friston. 2009. "MEG and EEG Data Fusion: Simultaneous Localisation of Face-Evoked Responses." *NeuroImage* 47 (2): 581--89. https://doi.org/10.1016/j.neuroimage.2009.04.063.

Litvak, V., and K. J. Friston. 2008. "Electromagnetic Source Reconstruction for Group Studies." *NeuroImage* 42 (4): 1490--98. https://doi.org/10.1016/j.neuroimage.2008.06.022.

Mattout, J., C. Phillips, W. D. Penny, M. Rugg, and K. J. Friston. 2006. "MEG Source Localization Under Multiple Constraints: An Extended Bayesian Framework." *NeuroImage* 30 (3): 753--67. https://doi.org/10.1016/j.neuroimage.2005.10.037.

Phillips, C., J. Mattout, M. D. Rugg, P. Maquet, and K. J. Friston. 2005. "An Empirical Bayesian Solution to the Source Reconstruction Problem in EEG." *NeuroImage* 24: 997--1011. https://doi.org/10.1016/j.neuroimage.2004.10.030.

[^1]: <https://www.fieldtriptoolbox.org/development/module/forward/>
