# Reviewing M/EEG data -- Reference

SPM M/EEG Review is SPM's tool for looking at M/EEG datasets and for
editing what is stored with them. It shows the data of every channel type,
the events and trials, and any source reconstructions, and it lets you
mark bad channels, bad trials and bad segments, add and edit events, and
change channel and trial information. Changes are kept in memory until
you save them to the dataset.

## Opening the reviewing tool

There are several ways to open a dataset in the reviewing tool:

- In the SPM M/EEG menu, choose `Display` $\rightarrow$ `M/EEG` and
  select an SPM M/EEG `.mat` file.
- In the batch editor, use `M/EEG` $\rightarrow$ `Other` $\rightarrow$
  `Review`.
- From the MATLAB command line, call `spm_eeg_review(D)`, where `D` is an
  `meeg` object (for example from `D = spm_eeg_load`). Without an input
  argument a file selection dialog opens. A second, optional argument
  selects the tab shown first: 1 to 5 for the channel tabs (EEG, MEG,
  MPLANAR, MCOMB, OTHER), 6 for `info` (the default) and 7 for `source`.

Many SPM functions (conversion, `Prepare`, the source reconstruction GUI)
also open their result in the reviewing tool. The tool needs MATLAB
R2021b or later.

The tool runs in the SPM Graphics window. Opening another dataset
replaces the one shown. If the dataset shown has unsaved changes, you are
asked whether to save them first.

## Layout of the window

The row of tabs at the top of the window gives access to the different
parts of the dataset:

- **EEG**, **MEG**, **MPLANAR**, **MCOMB** and **OTHER** show the data of
  the channels of each type: EEG, MEG magnetometers and axial
  gradiometers, MEG planar gradiometers, combined planar gradiometers, and
  all other channels (EOG, ECG, EMG, trigger and so on). A tab without
  channels of its type says so.
- **info** shows information about the dataset in tables that can be
  edited.
- **source** shows the source reconstructions stored with the dataset.

Two buttons sit at the top right of the window:

- **Prepare SPM file** opens the `Prepare` menu in the SPM Interactive
  window (see [Preparing the data after conversion](eeg_preprocessing.md#preparing-the-data-after-conversion-and-specifying-batch-inputs)),
  for example to load sensor positions or set channel types. When you are
  done, the reviewing tool reopens with the changes made there.
- **SAVE** writes the changes to the dataset on disk.

While there are unsaved changes, the **SAVE** button is red and the title
of the Graphics window ends with "unsaved changes". When the tool is
closed (by closing or clearing the Graphics window, or by opening another
dataset), it asks whether to save or discard them.

### Undo and redo

Every change to the dataset made in the tool can be undone with
++ctrl+z++ and redone with ++ctrl+y++ (or ++ctrl+shift+z++). This
covers bad channel, trial and segment marks, events, and edits of the
info tables. Up to 100 changes are remembered. Display settings, such as
the time window or the display filter, are not changes to the dataset and
are not undone.

## The info tab

The info tab opens by default. Its top part summarises the dataset: file
name, type (continuous, single trial, evoked or grand mean), number of
samples and duration, and sampling frequency. Below are four sub-tabs.

<figure markdown>
  ![The history sub-tab of the info tab](../../assets/figures/manual/meeg/review/review_info_history.png){ width="600" }
  <figcaption>The info tab of a continuous EEG dataset, with the history sub-tab.</figcaption>
</figure>

### channels

A table with one row per channel: label, type, bad status (`yes` or
`no`), whether a sensor position is known, and units. The label, type,
bad and units columns can be edited. Press **update** to apply the edits
to the dataset (and **SAVE** to write them to disk).

**show sensors 3D positions** opens a window with the sensor positions on
the canonical cortex and scalp. When the dataset has a coregistration
(from source reconstruction), the coregistered positions are shown,
otherwise the positions stored in the dataset.

<figure markdown>
  ![The channels sub-tab](../../assets/figures/manual/meeg/review/review_info_channels.png){ width="600" }
  <figcaption>The channels table.</figcaption>
</figure>

<figure markdown>
  ![Sensor positions on the canonical meshes](../../assets/figures/manual/meeg/review/review_sensors.png){ width="500" }
  <figcaption>Coregistered EEG sensor positions, shown by "show sensors 3D positions". The sliders set the transparency of the meshes.</figcaption>
</figure>

### trials

For continuous data this table lists the events: type, value, duration,
time (in seconds) and offset. For single-trial (epoched) data it lists
the trials: condition label, the type, value, duration and time of the
trial's event, bad status, and onset. For evoked and grand mean data it
lists the conditions with the number of trials averaged in each
(replications) and the bad status. Edit the cells and press **update** to
apply the changes. You can, for example, rename conditions, mark trials
bad or good, or correct event values.

To find an event or trial in the data, click a cell of its row, then
right-click the table and choose **Show this event in the channel tab**
(continuous data) or **Show this trial in the channel tab** (epoched
data). The tool switches to the channel tab you used last and centres the
time window on the event, or shows the trial.

<figure markdown>
  ![The trials sub-tab for continuous data](../../assets/figures/manual/meeg/review/review_info_events.png){ width="600" }
  <figcaption>The events of a continuous dataset in the trials sub-tab.</figcaption>
</figure>

### Exporting and importing BIDS files

The right-click menu of the channels and trials tables also offers:

- **Export events and channels to BIDS tsv...** writes the events of
  continuous data to an `_events.tsv` file and the channels, with their
  type, units and status (`good` or `bad`), to a `_channels.tsv` file, as
  in the [BIDS](https://bids-specification.readthedocs.io) specification.
  Choose a base name; the `_events` and `_channels` suffixes are added.
- **Import events or channel status from BIDS tsv...** reads an
  `_events.tsv` file, whose events replace those of the continuous
  dataset, or a `_channels.tsv` file, whose `status` column sets the bad
  channels. Channels are matched by name.

### inv

A table with one row per source reconstruction stored in the dataset:
label, date, modality, model, number of dipoles, inversion method, time
window, Hanning window, frequency band, number of temporal modes, percent
variance explained and log model evidence. The label can be edited (press
**update** to apply).

<figure markdown>
  ![The inv sub-tab](../../assets/figures/manual/meeg/review/review_info_inv.png){ width="600" }
  <figcaption>Two source reconstructions of the same data in the inv sub-tab.</figcaption>
</figure>

### history

The processing steps that produced the dataset, with the function called
and the input and output files of each. **Save as script** writes a
MATLAB script that repeats them (see
[Script generation](eeg_preprocessing.md#script-generation)).

## Channel tabs: the standard display

The standard display shows the channels of the tab as stacked time
series. It is the only display for continuous data. For epoched data you
can switch between this display and the scalp display (see below) with
the **standard** and **scalp** buttons at the top.

<figure markdown>
  ![Continuous EEG in the standard display](../../assets/figures/manual/meeg/review/review_continuous.png){ width="600" }
  <figcaption>Continuous EEG in the standard display. The coloured vertical lines are events, the red band is a bad segment.</figcaption>
</figure>

### Buttons

<figure markdown>
  ![Buttons for continuous data](../../assets/figures/manual/meeg/review/review_toolbar_continuous.png)
  <figcaption>The buttons of the standard display for continuous data.</figcaption>
</figure>

From left to right, the buttons for continuous data are:

| Button | Action |
| --- | --- |
| 1, 2 | Widen or narrow the time window shown (by a factor of two). |
| 3, 4 | Increase or decrease the amplitude scale of the traces (by a factor of two). |
| 5 | Zoom: drag a box in the traces to zoom in on it. Click the button again to stop zooming. |
| 6 | Scalp map at the centre of the time window (see [Topography](#topography)). |
| 7, 8 | Go to the next or to the previous event. |
| 9 | Add an event (click its time in the traces). Right-click the button to choose between adding an event and marking a bad segment. |

<figure markdown>
  ![Buttons for epoched data](../../assets/figures/manual/meeg/review/review_toolbar_epoched.png)
  <figcaption>The buttons of the standard display for single-trial data.</figcaption>
</figure>

For epoched data, buttons 1 to 6 are the same. They are followed by the
**standard** and **scalp** display buttons, the list of trials, and (for
single-trial data) a button that marks the trial shown as bad or good. Its
icon is a red sign when the trial is bad.

### Moving through the data

The time axis is in seconds. Below the traces, a strip shows the signal
power over the whole recording or trial, with the time window shown as a
grey box. Below it, a slider moves the time window, and the buttons at
both ends of the slider move it by one window.

The keyboard and mouse wheel also work in the standard display:

| Key | Action |
| --- | --- |
| ++arrow-right++, ++arrow-left++ | Move forward or back by one time window |
| ++arrow-up++, ++arrow-down++ | Increase or decrease the amplitude scale |
| ++page-down++, ++page-up++ | Show the next or previous trial (epoched data) |
| Mouse wheel | Scroll in time by a quarter of a window |
| ++ctrl+z++, ++ctrl+y++ | Undo, redo (in all tabs) |

For epoched data, choose the trial to show in the list of trials at the
top of the window. Trials marked bad are labelled `(bad)` in the list.

<figure markdown>
  ![Single-trial MEG in the standard display](../../assets/figures/manual/meeg/review/review_epoched.png){ width="600" }
  <figcaption>A single trial of MEG data, marked bad.</figcaption>
</figure>

### Channel menu

Right-click a trace to open the channel menu. Its first items show the
channel's label and type. **bad** toggles the bad status of the channel.
Bad channels are drawn dotted.

The rest of the menu sets the display and opens extra plots:

- **Display filter...** filters the traces shown: enter a high-pass, a
  low-pass and a notch frequency in Hz, or leave a field empty for none.
  The filters are zero-phase Butterworth filters, applied to the window
  shown (with padding); the notch removes 1 Hz on each side of its
  frequency. While a filter is on, the menu item shows its settings.
- **Display montage** shows the data **As recorded** or with an
  **Average reference** (the mean of the good channels of the tab is
  subtracted).
- **Power spectrum of the data shown**, **Butterfly plot of the data
  shown**, **Trial summary (variance, range, kurtosis)** and **ERP image
  of this channel** open the plots described in [Extra plots](#extra-plots).
  The last two are for single-trial data only.

The display filter and montage change only what is drawn, never the
dataset. To filter or re-reference the data themselves, use the
preprocessing functions.

<figure markdown>
  ![The same data with a display filter and average reference](../../assets/figures/manual/meeg/review/review_continuous_filter.png){ width="600" }
  <figcaption>The data of the previous figure with a 30 Hz low-pass display filter and an average reference.</figcaption>
</figure>

### Events and bad segments (continuous data)

Events are drawn as vertical lines, coloured by type and value. Click an
event line to select it (its type and value are printed in the MATLAB
command window). Right-click it to:

- **Edit event properties**: type, value, start and duration (in seconds).
- **Go to iso-type closest event**, **forward** or **backward**: move to
  the nearest event with the same value.
- **Delete event**.

To add an event, press button 9 and click its time in the traces. The new
event has type `Manual` and the value of the last event in the list.

To mark a bad segment, right-click button 9, choose **Mark bad segment
(2 mouse clicks)**, and click its start and its end in the traces. The
segment is stored as an event of type `artefact_review` with value `all`,
and drawn as a red band. SPM functions that check for bad samples (through
the `badsamples` method of the `meeg` object) treat the data in it as
bad, on all channels. Bad segments can be edited and deleted like any
other event.

### Topography

Button 6 opens a scalp map of the data at the time at the centre of the
window, with a vertical line marking that time in the traces. The slider
of the map window moves through time. Clicking in the traces sets the
time of the map to the time clicked, so you can follow the topography of
a feature by clicking on it. Bad channels are left out of the map. This
needs 2D channel positions (see `Prepare`).

<figure markdown>
  ![The time of the scalp map in the traces](../../assets/figures/manual/meeg/review/review_topography_link.png){ width="600" }
  <figcaption>An averaged EEG response (mismatch negativity data) with the time of the scalp map marked at 100 ms.</figcaption>
</figure>

<figure markdown>
  ![Scalp map](../../assets/figures/manual/meeg/review/review_topography.png){ width="500" }
  <figcaption>The scalp map at 100 ms.</figcaption>
</figure>

## Channel tabs: the scalp display

The scalp display, for epoched data only, draws each channel in a small
plot placed at its position on the scalp. Select several trials in the
list (with ++ctrl++ or ++shift++) to overlay them, for example to compare
conditions. The scale bar at the top left gives the amplitude and time
range of the plots.

Right-click a channel's plot for the channel menu: its first item opens
the channel in a larger plot, and **bad** marks it bad (a bad channel's
plot is greyed). The zoom button does the same as the first item: press
it, then click a channel. The scalp map button works as in the standard
display.

For time-frequency data, the scalp display is the only display, and each
channel shows a time-frequency image of the trial shown.

<figure markdown>
  ![Two conditions overlaid in the scalp display](../../assets/figures/manual/meeg/review/review_scalp_eeg.png){ width="600" }
  <figcaption>The two conditions of the mismatch negativity data overlaid in the scalp display.</figcaption>
</figure>

## Extra plots

The channel menu of the standard display opens these plots in new
windows. They use the channels of the current tab, and the time window
and trial shown. In each, clicking a channel or a trial toggles its bad
status, in the plot and in the reviewing tool.

**Power spectrum of the data shown** plots the power spectrum (Hann
window) of each channel, on a log scale. Channels with unusual spectra,
such as noisy or flat ones, stand out. Click a line to mark the channel
bad or good; bad channels are drawn dotted.

<figure markdown>
  ![Power spectrum](../../assets/figures/manual/meeg/review/review_spectrum.png){ width="500" }
  <figcaption>Power spectrum of 10 s of continuous EEG.</figcaption>
</figure>

**Butterfly plot of the data shown** overlays the channels of the tab.

<figure markdown>
  ![Butterfly plot](../../assets/figures/manual/meeg/review/review_butterfly.png){ width="500" }
  <figcaption>Butterfly plot of an averaged EEG response.</figcaption>
</figure>

**Trial summary (variance, range, kurtosis)**, for single-trial data,
shows an image of the measure chosen (with the menu at the bottom right)
for every trial and channel, with the maximum per channel (bottom) and per
trial (right). Click a bar to mark the channel or trial bad or good; bad
ones are drawn grey. This is a quick way to find outlying trials and
channels.

<figure markdown>
  ![Trial summary](../../assets/figures/manual/meeg/review/review_trial_summary.png){ width="500" }
  <figcaption>Variance of each trial and channel of single-trial MEG data.</figcaption>
</figure>

**ERP image of this channel**, for single-trial data, shows all the trials
of the channel right-clicked as an image, one row per trial. Bad trials
are marked with a cross on the right. Click a row to mark that trial bad
or good.

<figure markdown>
  ![ERP image](../../assets/figures/manual/meeg/review/review_erp_image.png){ width="500" }
  <figcaption>ERP image of one MEG channel. The crosses mark bad trials.</figcaption>
</figure>

## The source tab

The source tab shows the imaging source reconstructions stored with the
dataset (including those of imaging DCM, but not equivalent current
dipole fits), one sub-tab per reconstruction, labelled with its comment.
Choose the trial (condition) to show in the list at the top.

<figure markdown>
  ![The source tab](../../assets/figures/manual/meeg/review/review_source.png){ width="600" }
  <figcaption>The source tab with two reconstructions (MSP and minimum norm) of the mismatch negativity data.</figcaption>
</figure>

- The top part renders the reconstructed activity on the cortical mesh
  used. The slider below the mesh moves through peri-stimulus time. The
  slider on the left sets the transparency of the mesh, and the two on the
  right threshold the colour map. The mesh can be rotated with the mouse.
- The middle plot shows the time course of the reconstructed activity:
  in grey, the minimum and maximum over all sources; in blue, the source
  with the largest activity, with its 90% confidence interval (dotted)
  when the reconstruction provides one. The black line marks the time
  shown on the mesh.
- The bottom left lists the main settings of the reconstruction.
- When there are several reconstructions of the same data, the bottom
  right compares their log model evidence (free energy) as a bar plot,
  relative to the worst one. The red circle marks the reconstruction
  shown. Only reconstructions of the same data, with the same time window,
  filters and number of temporal modes, can be compared in this way: the
  plot includes only the reconstructions whose data match the one shown.

## Scripting

The reviewing tool can also be driven from MATLAB scripts with
`spm_eeg_review_api`, which can open a dataset, change tabs and time
windows, mark bad channels, trials and segments, add events, set the
display filter and montage, export and import BIDS files, and save. Type
`help spm_eeg_review_api` in MATLAB for the list of actions.

--8<-- "addons/abbreviations.md"
