# Interactive HRF Parameter Demo

Explore how the six shape and timing parameters in SPM's canonical haemodynamic response function (HRF) affect its shape. The seventh `spm_hrf` parameter sets the kernel length; this demo holds it, the scan repeat time, and the microtime resolution fixed.

Move one slider at a time and compare the red curve with the dashed default. SPM normalizes each HRF to sum to one, so the comparison shows shape changes rather than changes in overall scale.

<div class="hrf-demo" data-hrf-demo></div>

<script>
(function () {
  var base = '../assets/';
  var css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = base + 'hrf_demo.css';
  document.head.appendChild(css);
  var script = document.createElement('script');
  script.src = base + 'hrf_demo.js';
  document.head.appendChild(script);
})();
</script>

This is an illustrative browser implementation of the same two-Gamma-function formula used by `spm_hrf`. For exact results in MATLAB, use `spm_hrf` itself; the browser plot samples the function at the fixed 1-second scan interval.
