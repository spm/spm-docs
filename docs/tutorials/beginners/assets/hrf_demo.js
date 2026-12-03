(function () {
  'use strict';

  var defaults = [6, 16, 1, 1, 6, 0];
  var RT = 1;
  var microtimeResolution = 16;
  var kernelLength = 32;
  var descriptions = [
    'Delay of the main response peak. Increasing it shifts the main response later.',
    'Delay of the undershoot. Increasing it shifts the negative undershoot later.',
    'Dispersion of the main response. Larger values broaden and flatten the response.',
    'Dispersion of the undershoot. Larger values broaden the negative undershoot.',
    'Response-to-undershoot ratio. Smaller values make the undershoot stronger relative to the main response.',
    'Onset offset in seconds. Increasing it shifts the response later in time.'
  ];
  var controls = [
    { label: 'Response delay (p₁)', min: 3, max: 9, step: 0.1, digits: 1 },
    { label: 'Undershoot delay (p₂)', min: 10, max: 24, step: 0.1, digits: 1 },
    { label: 'Response dispersion (p₃)', min: 0.5, max: 2.5, step: 0.05, digits: 2 },
    { label: 'Undershoot dispersion (p₄)', min: 0.5, max: 2.5, step: 0.05, digits: 2 },
    { label: 'Response/undershoot ratio (p₅)', min: 1, max: 12, step: 0.1, digits: 1 },
    { label: 'Onset (p₆)', min: 0, max: 4, step: 0.1, digits: 1 }
  ];

  function gammaLog(z) {
    var p = [
      0.99999999999980993, 676.5203681218851, -1259.1392167224028,
      771.32342877765313, -176.61502916214059, 12.507343278686905,
      -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
    ];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - gammaLog(1 - z);
    z -= 1;
    var x = p[0];
    for (var i = 1; i < p.length; i++) x += p[i] / (z + i);
    var t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  // Gamma probability density, parameterized by shape and scale.
  function gammaPdf(x, shape, scale) {
    if (x <= 0) return 0;
    // return Math.exp((shape - 1) * Math.log(x) - x / scale - gammaLog(shape) - shape * Math.log(scale));
    return Math.exp((shape - 1) * Math.log(x) - x * scale - gammaLog(shape) + shape * Math.log(scale));
  }

  // Mirrors spm_hrf's mixture of Gamma densities, scan-time sampling and sum normalization.
  function makeHrf(p) {
    var dt = RT / microtimeResolution;
    var n = Math.floor(kernelLength / RT);
    var h = [];
    for (var i = 0; i <= n; i++) {
      var u = i * RT - p[5];
      var response = gammaPdf(u, p[0] / p[2], dt / p[2]);
      var undershoot = gammaPdf(u, p[1] / p[3], dt / p[3]) / p[4];
      h.push(response - undershoot);
    }
    var total = h.reduce(function (sum, v) { return sum + v; }, 0);
    if (Math.abs(total) > 1e-14) h = h.map(function (v) { return v / total; });
    return h;
  }

  function makeHrf_copilot2(p) {
    var dt = RT / microtimeResolution;
    var nMicro = Math.round(kernelLength / dt);

    var h = [];
    for (var i = 0; i < nMicro; i++) {
      var u = i * dt - p[5];

      var response = gammaPdf(u, p[0] / p[2], dt / p[2]);
      var undershoot = gammaPdf(
        u,
        p[1] / p[3],
        dt / p[3]
      ) / p[4];

      h.push(response - undershoot);
    }

    var total = h.reduce(function (sum, v) { return sum + v; }, 0);
    h = h.map(function (v) { return v / total; });

    var result = [];
    for (var i = 0; i <= kernelLength / RT; i++) {
      result.push(h[i * microtimeResolution]);
    }

    return result;
  }

  function makeHrf_copilot3(p) {
    var dt = RT / microtimeResolution;
    var nMicro = Math.ceil(kernelLength / dt);
    var microHrf = [];

    // SPM's u = [0:ceil(p(7)/dt)] - p(6)/dt, in microtime-bin units.
    for (var i = 0; i <= nMicro; i++) {
      var u = i - p[5] / dt;
      var response = gammaPdf(u, p[0] / p[2], dt / p[2]);
      var undershoot = gammaPdf(u, p[1] / p[3], dt / p[3]) / p[4];
      microHrf.push(response - undershoot);
    }

    // SPM selects scan-time samples before normalizing their sum.
    var h = [];
    var nScans = Math.floor(kernelLength / RT);
    for (var scan = 0; scan <= nScans; scan++) {
      h.push(microHrf[scan * microtimeResolution]);
    }

    var total = h.reduce(function (sum, v) { return sum + v; }, 0);
    if (Math.abs(total) > 1e-14) {
      h = h.map(function (v) { return v / total; });
    }
    return h;
  }

  function make(tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      if (key === 'class') node.className = attrs[key];
      else node.setAttribute(key, attrs[key]);
    });
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function svgNode(tag, attrs) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    return node;
  }

  function mount(root) {
    if (root.dataset.hrfMounted === 'true') return;
    root.dataset.hrfMounted = 'true';
    var values = defaults.slice();
    var sliderRefs = [];
    var svg = svgNode('svg', { viewBox: '0 0 640 330', role: 'img', 'aria-labelledby': 'hrf-chart-title hrf-chart-desc' });
    svg.appendChild(svgNode('title', { id: 'hrf-chart-title' }));
    svg.lastChild.textContent = 'Default and adjusted haemodynamic response functions';
    svg.appendChild(svgNode('desc', { id: 'hrf-chart-desc' }));
    svg.lastChild.textContent = 'The dashed grey curve is the default HRF; the solid red curve updates as the parameters change.';

    var grid = make('div', { class: 'hrf-demo-controls' });
    controls.forEach(function (spec, index) {
      var input = make('input', {
        type: 'range', min: spec.min, max: spec.max, step: spec.step,
        value: defaults[index], 'aria-label': spec.label
      });
      var value = make('output', { class: 'hrf-demo-value' }, defaults[index].toFixed(spec.digits));
      var hint = make('p', { class: 'hrf-demo-hint' }, descriptions[index]);
      var label = make('label', { class: 'hrf-demo-label' }, spec.label);
      label.appendChild(value);
      var group = make('div', { class: 'hrf-demo-control' });
      group.appendChild(label);
      group.appendChild(input);
      group.appendChild(hint);
      grid.appendChild(group);
      sliderRefs.push({ input: input, output: value, spec: spec });
      input.addEventListener('input', function () {
        values[index] = Number(input.value);
        value.textContent = values[index].toFixed(spec.digits);
        render();
      });
    });

    var reset = make('button', { type: 'button', class: 'hrf-demo-reset' }, 'Reset to SPM defaults');
    reset.addEventListener('click', function () {
      values = defaults.slice();
      sliderRefs.forEach(function (ref, i) {
        ref.input.value = defaults[i];
        ref.output.textContent = defaults[i].toFixed(ref.spec.digits);
      });
      render();
    });

    var legend = make('div', { class: 'hrf-demo-legend', 'aria-hidden': 'true' });
    legend.appendChild(make('span', { class: 'hrf-demo-legend-item' }, 'Default HRF'));
    legend.appendChild(make('span', { class: 'hrf-demo-legend-item hrf-demo-legend-current' }, 'Adjusted HRF'));

    var chart = make('div', { class: 'hrf-demo-chart' });
    chart.appendChild(svg);
    var actions = make('div', { class: 'hrf-demo-actions' });
    actions.appendChild(legend);
    actions.appendChild(reset);
    root.appendChild(grid);
    root.appendChild(chart);
    root.appendChild(actions);

    function render() {
      while (svg.childNodes.length > 2) svg.removeChild(svg.lastChild);
      var base = makeHrf(defaults);
      var current = makeHrf(values);
      var W = 640, H = 330, pad = { l: 58, r: 18, t: 20, b: 48 };
      var pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      var all = base.concat(current);
      var ymin = Math.min.apply(null, all), ymax = Math.max.apply(null, all);
      var margin = Math.max((ymax - ymin) * 0.12, 0.002);
      ymin -= margin; ymax += margin;
      var x = function (t) { return pad.l + (t / kernelLength) * pw; };
      var y = function (v) { return pad.t + (ymax - v) / (ymax - ymin) * ph; };

      for (var tick = 0; tick <= kernelLength; tick += 4) {
        var tx = x(tick);
        svg.appendChild(svgNode('line', { x1: tx, y1: pad.t, x2: tx, y2: pad.t + ph, class: 'hrf-grid' }));
        var xt = svgNode('text', { x: tx, y: pad.t + ph + 20, 'text-anchor': 'middle', class: 'hrf-tick' });
        xt.textContent = String(tick);
        svg.appendChild(xt);
      }
      for (var j = 0; j <= 4; j++) {
        var val = ymin + (ymax - ymin) * j / 4;
        var ty = y(val);
        svg.appendChild(svgNode('line', { x1: pad.l, y1: ty, x2: W - pad.r, y2: ty, class: 'hrf-grid' }));
        var yt = svgNode('text', { x: pad.l - 8, y: ty + 4, 'text-anchor': 'end', class: 'hrf-tick' });
        yt.textContent = val.toFixed(2);
        svg.appendChild(yt);
      }
      svg.appendChild(svgNode('line', { x1: pad.l, y1: pad.t + ph, x2: W - pad.r, y2: pad.t + ph, class: 'hrf-axis' }));
      svg.appendChild(svgNode('line', { x1: pad.l, y1: pad.t, x2: pad.l, y2: pad.t + ph, class: 'hrf-axis' }));
      var xLabel = svgNode('text', { x: pad.l + pw / 2, y: H - 8, 'text-anchor': 'middle', class: 'hrf-axis-label' });
      xLabel.textContent = 'Time after stimulus (seconds)';
      svg.appendChild(xLabel);
      var yLabel = svgNode('text', { x: 15, y: pad.t + ph / 2, 'text-anchor': 'middle', class: 'hrf-axis-label', transform: 'rotate(-90 15 ' + (pad.t + ph / 2) + ')' });
      yLabel.textContent = 'Normalized HRF';
      svg.appendChild(yLabel);

      function path(data) {
        return data.map(function (v, i) { return (i ? 'L' : 'M') + x(i * RT).toFixed(2) + ',' + y(v).toFixed(2); }).join(' ');
      }
      svg.appendChild(svgNode('path', { d: path(base), class: 'hrf-line-default' }));
      svg.appendChild(svgNode('path', { d: path(current), class: 'hrf-line-current' }));
    }
    render();
  }

  function mountAll() {
    document.querySelectorAll('[data-hrf-demo]').forEach(mount);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll);
  else mountAll();
  if (window.document$ && typeof window.document$.subscribe === 'function') window.document$.subscribe(mountAll);
})();
