# Analysis in sensor space

This page describes how to perform statistical analyses of EEG/MEG
data in sensor space. This requires transforming data from SPM M/EEG
format to image files (NIfTI format). Once the data are in image format
the analyses for M/EEG are procedurally identical to 2nd level analyses
for fMRI. We therefore refer the reader to the fMRI section for further
details of this last step. A worked example is in the
[EEG mismatch negativity tutorial](../../tutorials/MEEG/mmn/index.md).

The figures on this page were produced with the averaged EEG data of 11
subjects from a mismatch negativity (MMN) study, with two conditions:
standard ('std') and oddball ('odd') tones.

## Conversion to images

In the drop down "Images" menu of the M/EEG GUI, select the function
`Convert to images`. This will open the batch tool for conversion to
images ([batch reference](../docs/spm.meeg.images.convert2images.md)).
You will need to select the input dataset, that can be either a mat-file
on disk or a dependency from a previous processing step. The tool
converts one dataset at a time; to convert several datasets (e.g. one
per subject) repeat the module in the batch, or use the batch tool's
ability to run the same job for several inputs.

Then you need to set the 'Mode' of conversion. M/EEG data in the general
case can be up to 5-dimensional (3 spatial dimensions, time and
frequency). SPM statistical machinery can only handle up to 3
dimensions. Although this is a purely implementational limitation and
the theory behind SPM methods can be extended to any dimensionality, in
practice high-dimensional statistical results can be very hard to
interpret not least due to our inability as humans to visualise them.
Furthermore, unconstrained high-dimensional tests would incur a very
severe penalty for multiple comparisons and should in most cases be
avoided. Thus, our purpose is to reduce our data dimensionality to be 3
or less. The three spatial dimensions in which the sensors reside can be
reduced to two by projecting their locations onto a plane (the 2D
sensor layout of the dataset, see
[2D projection](eeg_preprocessing.md#preparing-the-data-after-conversion-and-specifying-batch-inputs)).
Further reduction of dimensionality will involve averaging over one of
the dimensions. The choices for the 'Mode' option correspond to the
different possibilities to average over a subset of data dimensions:

| Mode | Image dimensions | Averaged over |
|:-----|:-----------------|:--------------|
| scalp x time | 2D scalp × time (3D image) | frequency (for time-frequency data) |
| scalp x frequency | 2D scalp × frequency (3D image) | time |
| scalp | 2D scalp | time and frequency |
| time x frequency | time × frequency (2D image) | channels |
| time | time (1D) | channels and frequency |
| frequency | frequency (1D) | channels and time |
| average | a single number | all dimensions |
| source | values on a cortical mesh (GIfTI) | time and frequency |

The modes involving frequency are only relevant for time-frequency data.
The 'source' mode is for datasets whose channels correspond to the
vertices of a cortical mesh (e.g. source activity extracted from a source
reconstruction) and writes GIfTI files instead of NIfTI images.

The 'Conditions' option makes it possible to only convert data for a
subset of conditions in the file. This is especially useful for batch
pipeline building. The conversion module outputs as a dependency a list
of all the generated images. These can be used as input to subsequent
steps (e.g. statistical design specification). By including the
'Convert2Images' module several times in the batch each condition can
have a separate dependency and enter in a different place in the
statistical design (e.g. for a two-sample t-test between two groups of
trials).

The 'Channels' option makes it possible to select a subset of channels
for conversion. These can be either selected by modality (e.g. 'EEG')
or chosen by name or by a list in a mat-file (e.g. to average over all
occipital channels in 'time x frequency' mode). For scalp modes, the
'Optimise 2D locations' option (on by default) scales and centres the
2D channel locations to use more of the image space. Turn it off e.g.
when converting a subset of channels that should keep their place on
the scalp.

'Time window' and 'Frequency window' options limit the data range for
conversion which is especially important if the data are averaged over
this range. Make sure you only include the range of interest.

Finally the 'Directory prefix' option specifies the prefix for the
directory where images will be written out. This is important if several
different groups of images are generated from the same dataset (e.g.
from different modalities or different channel groups).

### Output

When running the tool a directory will be created at the dataset
location. Its name will be the name of the dataset with the specified
prefix. In this directory there will be an image file for each
condition, named `condition_<label>.nii`. In the case of an averaged
dataset these will be 3D images (where some dimensions can have size of
1). In the case of an epoched dataset there will be 4D NIfTI images where
every frame will contain a trial.

In 'scalp x time' images the first two dimensions are the 2D sensor
layout (left-right and posterior-anterior), and the third is
peristimulus time, so that the "z coordinate" of a voxel is its time in
ms. Areas outside the scalp, where there are no sensors, are set to NaN
and are excluded from the analysis. The figure below shows such an image
displayed with `Display` → `Images` (`spm_image`): the transverse
section at the bottom is the scalp map at the selected time (here 150
ms) and the two sections above it show how the data along the vertical
and horizontal lines of the cross-hair evolve over time (time running
upwards). Images with time and frequency dimensions can also be
displayed as time-frequency plots with `Display` → `TF Images`.

![A scalp x time image of one subject, displayed with SPM's image display](../../assets/figures/manual/meeg/sensor/sensor_scalp_time_image.png)

### Averaging over time or frequency

Although 2D scalp images averaged over time or frequency dimension can
be created directly in conversion to images, they can also be generated
by averaging over part of the third dimension of previously created 3D
images. This is done via the 'Collapse time' tool in the 'Images' menu
([batch reference](../docs/spm.meeg.images.collapse.md)), which writes
new images with the prefix 'l'. This makes it possible, for instance, to
first look at the results in 'scalp x time' and then test the average
over a time window of interest found in a different contrast.

### Masking

When you set up your statistical analysis, it might be useful to use an
explicit mask to limit your analysis to a fixed time window of interest.
Such a mask can be created by selecting `Mask images` from "Images"
dropdown menu (`spm_eeg_mask`). You will be asked to provide one
unsmoothed image to be used as a template for the mask. This can be any
of the images you exported. Then you will be asked to specify the time
(or frequency) window of interest and the name for the output mask file.
This file can then enter in your statistical design under the 'Explicit
mask' option or when pressing the 'small volume' button in the 'Results'
GUI and choosing the 'image' option to specify the volume.

## Smoothing

The images generated from M/EEG data must be smoothed prior to second
level analysis using the `Smooth images` function in the drop down
"Images" menu (this is SPM's standard smoothing, `spm_smooth`). Smoothing
is necessary to accommodate spatial/temporal variability between
subjects and make the images better conform to the assumptions of random
field theory. The dimensions of the smoothing kernel are specified in
the units of the original data (e.g. \[mm mm ms\] for space-time, \[Hz
ms\] for time-frequency). The general guiding principle for deciding how
much to smooth is the matched filter idea, which says that the smoothing
kernel should match the data feature one wants to enhance. Therefore,
the spatial extent of the smoothing kernel should be more or less
similar to the extent of the dipolar patterns that you are looking for
(probably something of the order of magnitude of several cm). In
practice you can try to smooth the images with different kernels
designed according to the principle above and see what looks best.
Smoothing in time dimension is not always necessary as filtering the
data has the same effect. For scalp images you should set the 'Implicit
masking' option to 'yes' in order to keep excluding the areas outside
the scalp from the analysis.

![The same image after smoothing with an [8 8 8] kernel](../../assets/figures/manual/meeg/sensor/sensor_scalp_time_smoothed.png)

## Statistical analysis

Once the images have been smoothed one can proceed to the second level
analysis, using `Specify 2nd-level`, `Estimate` and `Results` in the
M/EEG GUI, which work exactly as for fMRI (see the
[factorial design specification](../docs/spm.stats.factorial_design.md)
reference and the
[second-level example](../../tutorials/beginners/fmri/second_level_example.md)). The
figure below shows the results of a paired t-test between the oddball
and standard conditions in the 11 subjects (F-contrast, p < 0.001
uncorrected). In the maximum intensity projection the transverse view
(bottom) shows where on the scalp the effects are and the other two
views show when they occur, with time running from bottom to top. The
coordinates in the results table are in mm, mm and ms, so the third
coordinate of each peak is its latency.

![Results of a paired t-test on scalp x time images](../../assets/figures/manual/meeg/sensor/sensor_results.png)
