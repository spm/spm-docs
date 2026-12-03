/* ==========================================================================
   Linear Modelling & Statistical Tests — Interactive Monograph Widgets
   Zero external dependencies. Compatible with Material for MkDocs (light/dark,
   standard and instant navigation) and standalone local preview.
   ========================================================================== */
(function () {
  'use strict';

  if (window.__GLM_LAB_LOADED__) {
    if (typeof window.__GLM_LAB_MOUNT__ === 'function') window.__GLM_LAB_MOUNT__();
    return;
  }
  window.__GLM_LAB_LOADED__ = true;

  /* ------------------------------------------------------------------------
     1. Mathematical & Statistical Core
     ------------------------------------------------------------------------ */
  var X_BASE = [
    [1, 0, 0],
    [1, 0, 1],
    [0, 1, 2],
    [0, 1, 3],
    [1, 0, 4],
    [1, 0, 5],
    [0, 1, 6],
    [0, 1, 7],
    [1, 0, 8],
    [1, 0, 9]
  ];

  // Default seeded standard-normal draws so initial numbers are crisp & realistic
  var DEFAULT_Z = [0.62, -0.95, 0.78, -0.45, -0.82, 1.12, -0.58, 0.89, 0.34, -0.91];

  function transpose(A) {
    var r = A.length, c = A[0].length, out = [];
    for (var j = 0; j < c; j++) {
      var row = [];
      for (var i = 0; i < r; i++) row.push(A[i][j]);
      out.push(row);
    }
    return out;
  }

  function matMul(A, B) {
    var r = A.length, k = A[0].length, c = B[0].length, out = [];
    for (var i = 0; i < r; i++) {
      var row = [];
      for (var j = 0; j < c; j++) {
        var s = 0;
        for (var m = 0; m < k; m++) s += A[i][m] * B[m][j];
        row.push(s);
      }
      out.push(row);
    }
    return out;
  }

  function matVec(A, v) {
    var out = [];
    for (var i = 0; i < A.length; i++) {
      var s = 0;
      for (var j = 0; j < v.length; j++) s += A[i][j] * v[j];
      out.push(s);
    }
    return out;
  }

  function dot(a, b) {
    var s = 0;
    for (var i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  }

  function vecNorm(a) {
    return Math.sqrt(dot(a, a));
  }

  function scaleVec(a, k) {
    return a.map(function (x) { return x * k; });
  }

  function subVec(a, b) {
    return a.map(function (x, i) { return x - b[i]; });
  }

  function invMatrix(M) {
    var n = M.length;
    var A = [];
    for (var i = 0; i < n; i++) {
      var row = M[i].slice();
      for (var j = 0; j < n; j++) row.push(i === j ? 1 : 0);
      A.push(row);
    }
    for (var col = 0; col < n; col++) {
      var piv = col;
      for (var r = col + 1; r < n; r++) {
        if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
      }
      if (Math.abs(A[piv][col]) < 1e-12) return null;
      var tmp = A[col]; A[col] = A[piv]; A[piv] = tmp;
      var div = A[col][col];
      for (var j2 = 0; j2 < 2 * n; j2++) A[col][j2] /= div;
      for (var r2 = 0; r2 < n; r2++) {
        if (r2 !== col) {
          var f = A[r2][col];
          for (var j3 = 0; j3 < 2 * n; j3++) A[r2][j3] -= f * A[col][j3];
        }
      }
    }
    return A.map(function (row) { return row.slice(n); });
  }

  function olsFit(X, y) {
    var n = X.length;
    var p = X[0].length;
    var Xt = transpose(X);
    var XtX = matMul(Xt, X);
    var XtXinv = invMatrix(XtX);
    var Xty = matVec(Xt, y);
    var beta = matVec(XtXinv, Xty);
    var yhat = matVec(X, beta);
    var r = subVec(y, yhat);
    var rss = dot(r, r);
    var nu = n - p;
    var v = rss / nu;
    return { beta: beta, yhat: yhat, r: r, rss: rss, nu: nu, v: v, XtX: XtX, XtXinv: XtXinv, rank: p };
  }

  // Exact orthonormal null space of a 1x3 contrast row vector c
  function nullSpace1x3(c) {
    var cn = vecNorm(c);
    if (cn < 1e-12) {
      return {
        cUnit: [0, 0, 0],
        d: [1, 0, 0],
        e: [0, 1, 0],
        Nc: [[1, 0], [0, 1], [0, 0]],
        valid: false
      };
    }
    var cUnit = scaleVec(c, 1 / cn);

    // Match tutorial's exact basis when c is proportional to [-1, 1, 0] or [1, -1, 0]
    var d, e;
    if (Math.abs(cUnit[2]) < 1e-9 && Math.abs(Math.abs(cUnit[0]) - Math.abs(cUnit[1])) < 1e-9 && cUnit[0] * cUnit[1] < 0) {
      d = [1 / Math.SQRT2, 1 / Math.SQRT2, 0];
      e = [0, 0, 1];
    } else {
      // Pick two candidate vectors least aligned with cUnit, then Gram-Schmidt
      var ref1 = Math.abs(cUnit[2]) < 0.85 ? [0, 0, 1] : [1, 0, 0];
      var u1 = subVec(ref1, scaleVec(cUnit, dot(ref1, cUnit)));
      e = scaleVec(u1, 1 / vecNorm(u1));
      // d = e x cUnit (cross product guarantees exact orthogonality and unit length)
      d = [
        e[1] * cUnit[2] - e[2] * cUnit[1],
        e[2] * cUnit[0] - e[0] * cUnit[2],
        e[0] * cUnit[1] - e[1] * cUnit[0]
      ];
      d = scaleVec(d, 1 / vecNorm(d));
    }

    var Nc = [
      [d[0], e[0]],
      [d[1], e[1]],
      [d[2], e[2]]
    ];
    return { cUnit: cUnit, d: d, e: e, Nc: Nc, valid: true };
  }

  // Lanczos approximation for ln(Gamma(z))
  function logGamma(z) {
    var g = 7;
    var p = [
      0.99999999999980993,
      676.5203681218851,
      -1259.1392167224028,
      771.32342877765313,
      -176.61502916214059,
      12.507343278686905,
      -0.13857109526572012,
      9.9843695780195716e-6,
      1.5056327351493116e-7
    ];
    if (z < 0.5) {
      return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    }
    z -= 1;
    var x = p[0];
    for (var i = 1; i < g + 2; i++) x += p[i] / (z + i);
    var t = z + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  // Continued fraction for regularized incomplete beta I_x(a, b)
  function betacf(a, b, x) {
    var MAXIT = 200;
    var EPS = 3e-12;
    var FPMIN = 1e-30;
    var qab = a + b, qap = a + 1, qam = a - 1;
    var c = 1;
    var d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    var h = d;
    for (var m = 1; m <= MAXIT; m++) {
      var m2 = 2 * m;
      var aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      var del = d * c;
      h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }

  function betaInc(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(
      logGamma(a + b) - logGamma(a) - logGamma(b) +
      a * Math.log(x) + b * Math.log(1 - x)
    );
    if (x < (a + 1) / (a + b + 2)) {
      return bt * betacf(a, b, x) / a;
    }
    return 1 - bt * betacf(b, a, 1 - x) / b;
  }

  function tPdf(t, nu) {
    var num = Math.exp(logGamma((nu + 1) / 2) - logGamma(nu / 2));
    var den = Math.sqrt(nu * Math.PI);
    return (num / den) * Math.pow(1 + (t * t) / nu, -(nu + 1) / 2);
  }

  function tCdf(t, nu) {
    var x = nu / (nu + t * t);
    var ib = 0.5 * betaInc(nu / 2, 0.5, x);
    return t >= 0 ? 1 - ib : ib;
  }

  function tUpperP(t, nu) {
    // Matches SPM's spm_Tcdf(-t, nu) = 1 - spm_Tcdf(t, nu)
    return tCdf(-t, nu);
  }

  function tCritOneSided(alpha, nu) {
    var lo = 0, hi = 30;
    for (var i = 0; i < 60; i++) {
      var mid = 0.5 * (lo + hi);
      if (tUpperP(mid, nu) > alpha) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function fPdf(f, d1, d2) {
    if (f <= 0) return 0;
    var logNum = (d1 / 2) * Math.log(d1) + (d2 / 2) * Math.log(d2) + (d1 / 2 - 1) * Math.log(f);
    var logDen = logGamma(d1 / 2) + logGamma(d2 / 2) - logGamma((d1 + d2) / 2) + ((d1 + d2) / 2) * Math.log(d1 * f + d2);
    return Math.exp(logNum - logDen);
  }

  function fUpperP(f, d1, d2) {
    if (f <= 0) return 1;
    var x = d2 / (d1 * f + d2);
    return betaInc(d2 / 2, d1 / 2, x);
  }

  function fCrit(alpha, d1, d2) {
    var lo = 0, hi = 100;
    for (var i = 0; i < 60; i++) {
      var mid = 0.5 * (lo + hi);
      if (fUpperP(mid, d1, d2) > alpha) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function randn() {
    var u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  function fmt(val, dec) {
    if (dec === undefined) dec = 2;
    if (!isFinite(val)) return '—';
    var s = val.toFixed(dec);
    return s === '-0.' + '0'.repeat(dec) || s === '-0' ? (0).toFixed(dec) : s;
  }

  function fmtP(p) {
    if (!isFinite(p)) return '—';
    if (p < 0.0001) return '< 0.0001';
    if (p < 0.001) return p.toFixed(4);
    return p.toFixed(4);
  }

  /* ------------------------------------------------------------------------
     2. Shared Reactive State
     ------------------------------------------------------------------------ */
  var state = {
    betaGt: [30, 35, 2],
    vGt: 4,
    z: DEFAULT_Z.slice(),
    manualBeta: null, // null => locked to OLS optimal fit
    showSquares: false,
    showComponents: false,
    driftRemoved: 0, // 0..100 percent
    showDriftLine: true,
    contrast: [-1, 1, 0],
    nullSimT: [],
    camYaw: -0.66,
    camPitch: 0.42,
    flashLine: null,
    listeners: []
  };

  function computeDerived() {
    var sd = Math.sqrt(Math.max(0, state.vGt));
    var yClean = matVec(X_BASE, state.betaGt);
    var eps = state.z.map(function (zi) { return zi * sd; });
    var y = yClean.map(function (yc, i) { return yc + eps[i]; });

    var fit = olsFit(X_BASE, y);
    var activeBeta = state.manualBeta ? state.manualBeta.slice() : fit.beta.slice();
    var activeYhat = matVec(X_BASE, activeBeta);
    var activeR = subVec(y, activeYhat);
    var activeRss = dot(activeR, activeR);
    var activeV = activeRss / fit.nu;

    // Contrast & T statistic (always based on OLS fit as in SPM)
    var c = state.contrast.slice();
    var cNorm = vecNorm(c);
    var cValid = cNorm > 1e-9;
    var con = dot(c, fit.beta);
    var cXtXinvC = 0;
    if (cValid) {
      var tmp = matVec(fit.XtXinv, c);
      cXtXinvC = dot(c, tmp);
    }
    var se = cValid ? Math.sqrt(Math.max(1e-12, fit.v * cXtXinvC)) : NaN;
    var tStat = cValid ? con / se : NaN;
    var pT = cValid ? tUpperP(tStat, fit.nu) : NaN;

    // Null space & F statistic
    var ns = nullSpace1x3(c);
    var X0 = ns.valid ? matMul(X_BASE, ns.Nc) : X_BASE;
    var fit0 = ns.valid ? olsFit(X0, y) : fit;
    var nu1 = ns.valid ? (fit.rank - fit0.rank) : 0;
    var nu2 = fit.nu;
    var ssEffect = Math.max(0, fit0.rss - fit.rss);
    var v0 = nu1 > 0 ? ssEffect / nu1 : NaN;
    var fStat = (nu1 > 0 && fit.v > 1e-12) ? v0 / fit.v : NaN;
    var pF = nu1 > 0 ? fUpperP(fStat, nu1, nu2) : NaN;

    return {
      yClean: yClean,
      eps: eps,
      y: y,
      fit: fit,
      activeBeta: activeBeta,
      activeYhat: activeYhat,
      activeR: activeR,
      activeRss: activeRss,
      activeV: activeV,
      isOptimal: !state.manualBeta || vecNorm(subVec(activeBeta, fit.beta)) < 0.08,
      c: c,
      cValid: cValid,
      con: con,
      cXtXinvC: cXtXinvC,
      se: se,
      tStat: tStat,
      pT: pT,
      ns: ns,
      X0: X0,
      fit0: fit0,
      nu1: nu1,
      nu2: nu2,
      ssEffect: ssEffect,
      v0: v0,
      fStat: fStat,
      pF: pF
    };
  }

  function subscribe(fn) {
    state.listeners.push(fn);
  }

  function notify(changedKey) {
    state.flashLine = changedKey || null;
    var d = computeDerived();
    for (var i = 0; i < state.listeners.length; i++) {
      state.listeners[i](d, changedKey);
    }
  }

  function resampleNoise() {
    var fresh = [];
    for (var i = 0; i < 10; i++) fresh.push(randn());
    state.z = fresh;
    state.manualBeta = null;
    notify('noise');
  }

  function resetAll() {
    state.betaGt = [30, 35, 2];
    state.vGt = 4;
    state.z = DEFAULT_Z.slice();
    state.manualBeta = null;
    state.contrast = [-1, 1, 0];
    state.nullSimT = [];
    notify('reset');
  }

  /* ------------------------------------------------------------------------
     3. UI & SVG Helpers
     ------------------------------------------------------------------------ */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        if (k === 'class') node.className = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'style') node.setAttribute('style', attrs[k]);
        else if (k.indexOf('on') === 0) node.addEventListener(k.slice(2), attrs[k]);
        else node.setAttribute(k, attrs[k]);
      }
    }
    if (children) {
      for (var i = 0; i < children.length; i++) {
        var ch = children[i];
        if (ch == null) continue;
        node.appendChild(typeof ch === 'string' ? document.createTextNode(ch) : ch);
      }
    }
    return node;
  }

  function svgEl(tag, attrs) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) {
          node.setAttribute(k, attrs[k]);
        }
      }
    }
    return node;
  }

  function highlightMatlabLine(line) {
    // Minimal clean tokenizer for MATLAB snippets
    var cmIdx = line.indexOf('%');
    var code = cmIdx >= 0 ? line.slice(0, cmIdx) : line;
    var cm = cmIdx >= 0 ? line.slice(cmIdx) : '';
    var esc = function (s) {
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };
    var out = esc(code)
      .replace(/\b(ones|zeros|randn|sqrt|rank|size|sum|plot|plot3|xlabel|ylabel|legend|inv|null|spm_Tcdf|spm_Fcdf|axis|rotate3d|t_stat|F_stat)\b/g, '<span class="tok-kw">$1</span>')
      .replace(/(-?\b\d+(?:\.\d+)?\b)/g, '<span class="tok-num">$1</span>');
    if (cm) out += '<span class="tok-cm">' + esc(cm) + '</span>';
    return out;
  }

  function createMatlabBox(titleText) {
    var copyBtn = el('button', { class: 'glm-btn glm-btn-sm', type: 'button', text: 'Copy MATLAB' });
    var pre = el('pre', { class: 'glm-matlab-code' });
    var currentRaw = '';

    copyBtn.addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(currentRaw).then(function () {
          copyBtn.textContent = 'Copied';
          setTimeout(function () { copyBtn.textContent = 'Copy MATLAB'; }, 1400);
        });
      } else {
        var ta = document.createElement('textarea');
        ta.value = currentRaw;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        copyBtn.textContent = 'Copied';
        setTimeout(function () { copyBtn.textContent = 'Copy MATLAB'; }, 1400);
      }
    });

    var wrap = el('div', { class: 'glm-matlab' }, [
      el('div', { class: 'glm-matlab-head' }, [
        el('div', { class: 'glm-matlab-title' }, [
          el('span', { class: 'glm-live-badge' }),
          el('span', { text: titleText || 'Live MATLAB code — synced with controls' })
        ]),
        copyBtn
      ]),
      pre
    ]);

    return {
      node: wrap,
      setLines: function (lines, flashTag) {
        currentRaw = lines.map(function (l) { return typeof l === 'string' ? l : l.text; }).join('\n');
        pre.innerHTML = lines.map(function (l) {
          var txt = typeof l === 'string' ? l : l.text;
          var flash = typeof l === 'object' && flashTag && l.tag === flashTag;
          return '<span class="glm-code-line' + (flash ? ' is-flash' : '') + '">' + highlightMatlabLine(txt) + '</span>';
        }).join('');
      }
    };
  }

  // Nice tick generator for vertical axis
  function niceRange(minVal, maxVal, nTicks) {
    var span = Math.max(1e-6, maxVal - minVal);
    var pad = span * 0.12;
    var lo = minVal - pad, hi = maxVal + pad;
    var rawStep = (hi - lo) / (nTicks || 4);
    var mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    var norm = rawStep / mag;
    var step = norm <= 1.5 ? 1 * mag : norm <= 3 ? 2 * mag : norm <= 7 ? 5 * mag : 10 * mag;
    var tMin = Math.floor(lo / step) * step;
    var tMax = Math.ceil(hi / step) * step;
    var ticks = [];
    for (var v = tMin; v <= tMax + step * 0.25; v += step) {
      ticks.push(Math.round(v * 1000) / 1000);
    }
    return { min: tMin, max: tMax, ticks: ticks };
  }

  // Shared 10-scan BOLD plot helper
  function drawScanBackground(svg, xScale, plotTop, plotBottom, hoveredRow) {
    var g = svgEl('g');
    for (var i = 0; i < 10; i++) {
      var isTask = X_BASE[i][1] === 1;
      var x0 = xScale(i + 0.5);
      var x1 = xScale(i + 1.5);
      var rect = svgEl('rect', {
        x: x0,
        y: plotTop,
        width: x1 - x0,
        height: plotBottom - plotTop,
        fill: isTask ? 'var(--glm-c-task-soft)' : 'var(--glm-c-base-soft)',
        opacity: hoveredRow === i ? '0.95' : '0.45'
      });
      g.appendChild(rect);
      if (hoveredRow === i) {
        g.appendChild(svgEl('rect', {
          x: x0,
          y: plotTop,
          width: x1 - x0,
          height: plotBottom - plotTop,
          fill: 'none',
          stroke: 'var(--glm-ink)',
          'stroke-width': '1',
          'stroke-dasharray': '3 2'
        }));
      }
    }
    // Condition strip labels along top edge
    var blocks = [
      { label: 'Rest', cx: 1.5, task: false },
      { label: 'Task', cx: 3.5, task: true },
      { label: 'Rest', cx: 5.5, task: false },
      { label: 'Task', cx: 7.5, task: true },
      { label: 'Rest', cx: 9.5, task: false }
    ];
    for (var b = 0; b < blocks.length; b++) {
      var t = svgEl('text', {
        x: xScale(blocks[b].cx),
        y: plotTop - 5,
        'text-anchor': 'middle',
        class: 'glm-direct-label',
        fill: blocks[b].task ? 'var(--glm-c-task)' : 'var(--glm-c-base)'
      });
      t.style.fill = blocks[b].task ? 'var(--glm-c-task)' : 'var(--glm-c-base)';
      t.textContent = blocks[b].label;
      g.appendChild(t);
    }
    svg.appendChild(g);
  }

  /* ------------------------------------------------------------------------
     4. INTERACTIVE FIGURE 1: Design Matrix & Simulating BOLD Data
     ------------------------------------------------------------------------ */
  function mountDesignMatrix(root) {
    var hoverRow = -1;
    var hoverCol = -1;

    var btnResample = el('button', { class: 'glm-btn glm-btn-accent', type: 'button', text: 'Draw new noise (randn)', onclick: resampleNoise });
    var btnReset = el('button', { class: 'glm-btn', type: 'button', text: 'Reset defaults', onclick: resetAll });

    var header = el('div', { class: 'glm-header' }, [
      el('div', { class: 'glm-header-text' }, [
        el('div', { class: 'glm-kicker', text: 'Interactive Figure 1 · Generative Model' }),
        el('h3', { class: 'glm-title', text: 'Inside the Design Matrix X and Simulated BOLD Signal' }),
        el('p', {
          class: 'glm-subtitle',
          html: 'A single brain voxel measured across 10 MRI scans. Hover any row or column of <code>X</code> to link the design table to the timeline, then adjust the true parameters.'
        })
      ]),
      el('div', { class: 'glm-header-actions' }, [btnResample, btnReset])
    ]);

    // Sliders
    function makeSlider(labelHtml, colorVar, min, max, step, getVal, setVal, hint, flashKey) {
      var valSpan = el('span', { class: 'glm-control-val' });
      var inp = el('input', {
        class: 'glm-range',
        type: 'range',
        min: String(min),
        max: String(max),
        step: String(step),
        style: '--glm-thumb-color:' + colorVar
      });
      inp.addEventListener('input', function () {
        setVal(parseFloat(inp.value));
        notify(flashKey);
      });
      var box = el('div', { class: 'glm-control' }, [
        el('div', { class: 'glm-control-head' }, [
          el('span', { class: 'glm-control-label', html: labelHtml }),
          valSpan
        ]),
        inp,
        el('p', { class: 'glm-control-hint', text: hint })
      ]);
      return {
        node: box,
        sync: function () {
          var v = getVal();
          inp.value = String(v);
          valSpan.textContent = fmt(v, step < 1 ? 1 : 0);
        }
      };
    }

    var sB1 = makeSlider('<span class="glm-dot" style="background:var(--glm-c-base)"></span>Baseline &beta;<sub>1</sub>', 'var(--glm-c-base)', 10, 50, 1,
      function () { return state.betaGt[0]; }, function (v) { state.betaGt[0] = v; }, 'Rest signal level', 'beta_gt');
    var sB2 = makeSlider('<span class="glm-dot" style="background:var(--glm-c-task)"></span>Task &beta;<sub>2</sub>', 'var(--glm-c-task)', 10, 55, 1,
      function () { return state.betaGt[1]; }, function (v) { state.betaGt[1] = v; }, 'Active task level', 'beta_gt');
    var sB3 = makeSlider('<span class="glm-dot" style="background:var(--glm-c-drift)"></span>Drift &beta;<sub>3</sub>', 'var(--glm-c-drift)', -3, 5, 0.5,
      function () { return state.betaGt[2]; }, function (v) { state.betaGt[2] = v; }, 'Scanner drift / scan', 'beta_gt');
    var sV = makeSlider('<span class="glm-dot" style="background:var(--glm-c-resid)"></span>Noise var v<sub>gt</sub>', 'var(--glm-c-resid)', 0, 25, 0.5,
      function () { return state.vGt; }, function (v) { state.vGt = v; }, 'Variance \u03C3\u00B2 (\u03C3 = \u221Av)', 'v_gt');

    var controls = el('div', { class: 'glm-controls' }, [sB1.node, sB2.node, sB3.node, sV.node]);

    // Design matrix table
    var matrixTable = el('table', { class: 'glm-matrix-table' });
    var thead = el('thead');
    var hRow = el('tr', null, [
      el('th', { text: 'Scan' }),
      el('th', { html: 'Base<small>Col 1</small>', style: 'color:var(--glm-c-base)' }),
      el('th', { html: 'Task<small>Col 2</small>', style: 'color:var(--glm-c-task)' }),
      el('th', { html: 'Time<small>Col 3</small>', style: 'color:var(--glm-c-drift)' })
    ]);
    thead.appendChild(hRow);
    matrixTable.appendChild(thead);
    var tbody = el('tbody');
    var rowEls = [];
    for (var r = 0; r < 10; r++) {
      (function (rowIdx) {
        var tr = el('tr');
        tr.appendChild(el('td', { class: 'glm-scan-idx', text: 't=' + (rowIdx + 1) }));
        for (var colIdx = 0; colIdx < 3; colIdx++) {
          var val = X_BASE[rowIdx][colIdx];
          var bg = 'transparent';
          if (colIdx === 0 && val === 1) bg = 'var(--glm-c-base-soft)';
          if (colIdx === 1 && val === 1) bg = 'var(--glm-c-task-soft)';
          if (colIdx === 2) bg = 'rgba(168, 111, 14, ' + (0.04 + 0.24 * (val / 9)).toFixed(2) + ')';
          var td = el('td', { text: String(val), style: 'background:' + bg });
          td.dataset.col = String(colIdx);
          tr.appendChild(td);
        }
        tr.addEventListener('mouseenter', function () { hoverRow = rowIdx; render(computeDerived()); });
        tr.addEventListener('mouseleave', function () { hoverRow = -1; render(computeDerived()); });
        tbody.appendChild(tr);
        rowEls.push(tr);
      })(r);
    }
    matrixTable.appendChild(tbody);

    // Column header hover
    for (var ch = 1; ch <= 3; ch++) {
      (function (ci) {
        hRow.children[ci].addEventListener('mouseenter', function () { hoverCol = ci - 1; render(computeDerived()); });
        hRow.children[ci].addEventListener('mouseleave', function () { hoverCol = -1; render(computeDerived()); });
      })(ch);
    }

    var rowInspect = el('div', {
      style: 'margin-top:8px;font-family:var(--glm-font-mono);font-size:11px;color:var(--glm-ink-muted);min-height:32px;line-height:1.4;'
    });

    var matrixPanel = el('div', { class: 'glm-panel' }, [
      el('div', { class: 'glm-panel-title' }, [
        el('span', { text: 'Design Matrix X (10\u00D73)' })
      ]),
      matrixTable,
      rowInspect
    ]);

    // Signal chart
    var compToggle = el('input', { type: 'checkbox' });
    compToggle.addEventListener('change', function () {
      state.showComponents = compToggle.checked;
      render(computeDerived());
    });

    var svg = svgEl('svg', { class: 'glm-svg', viewBox: '0 0 430 250' });
    var chartPanel = el('div', { class: 'glm-panel' }, [
      el('div', { class: 'glm-panel-title' }, [
        el('span', { text: 'Simulated BOLD Signal y = X\u03B2 + \u03B5' }),
        el('label', { class: 'glm-toggle' }, [compToggle, 'Show drift component'])
      ]),
      svg,
      el('div', { class: 'glm-legend' }, [
        el('span', { class: 'glm-legend-item' }, [el('span', { class: 'glm-dot', style: 'background:var(--glm-ink)' }), 'Observed y']),
        el('span', { class: 'glm-legend-item' }, [el('span', { class: 'glm-legend-line', style: 'background:var(--glm-brand)' }), 'True signal X\u03B2']),
        el('span', { class: 'glm-legend-item' }, [el('span', { class: 'glm-legend-line', style: 'background:var(--glm-c-resid)' }), 'Noise \u03B5'])
      ])
    ]);

    var callout = el('div', { class: 'glm-callout' }, [
      el('span', { class: 'glm-callout-label', text: 'Try this' }),
      el('p', {
        html: 'Hover row <code>t=3</code> in <code>X</code> to see how <code>0\u00B7\u03B2<sub>1</sub> + 1\u00B7\u03B2<sub>2</sub> + 2\u00B7\u03B2<sub>3</sub></code> builds scan 3. Then raise noise variance <code>v_gt</code> to <strong>20</strong> and click <strong>Draw new noise</strong> a few times — notice how easily noise can disguise a real task effect.'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB — Simulating data from X');

    root.appendChild(header);
    root.appendChild(el('div', { class: 'glm-body' }, [
      controls,
      el('div', { class: 'glm-split-matrix' }, [matrixPanel, chartPanel]),
      callout
    ]));
    root.appendChild(matlab.node);

    function render(d, flashKey) {
      sB1.sync(); sB2.sync(); sB3.sync(); sV.sync();
      compToggle.checked = state.showComponents;

      // Update matrix highlights
      for (var i = 0; i < 10; i++) {
        rowEls[i].classList.toggle('is-hovered', hoverRow === i);
        for (var j = 1; j <= 3; j++) {
          rowEls[i].children[j].classList.toggle('is-col-hi', hoverCol === j - 1);
        }
      }

      if (hoverRow >= 0) {
        var r = hoverRow;
        var cond = X_BASE[r][1] === 1 ? 'Task' : 'Baseline';
        rowInspect.innerHTML = 'Scan ' + (r + 1) + ' (' + cond + '): ' +
          X_BASE[r][0] + '\u00B7' + fmt(state.betaGt[0], 0) + ' + ' +
          X_BASE[r][1] + '\u00B7' + fmt(state.betaGt[1], 0) + ' + ' +
          X_BASE[r][2] + '\u00B7' + fmt(state.betaGt[2], 1) +
          ' + \u03B5 = <strong>' + fmt(d.y[r], 1) + '</strong>';
      } else if (hoverCol >= 0) {
        var colDesc = [
          'Col 1 (Baseline): 1 during Rest scans, 0 during Task.',
          'Col 2 (Task): 1 during Task scans, 0 during Rest.',
          'Col 3 (Time drift): climbs 0 \u2192 9 across the 10 scans.'
        ];
        rowInspect.textContent = colDesc[hoverCol];
      } else {
        rowInspect.textContent = 'Hover any row or column above to inspect how y is built.';
      }

      // Draw SVG
      svg.innerHTML = '';
      var W = 430, H = 250;
      var pad = { t: 22, r: 16, b: 32, l: 40 };
      var pW = W - pad.l - pad.r;
      var pH = H - pad.t - pad.b;

      var allY = d.y.concat(d.yClean);
      if (state.showComponents) {
        for (var k = 0; k < 10; k++) allY.push(state.betaGt[0] + X_BASE[k][2] * state.betaGt[2]);
      }
      var yMin = Math.min.apply(null, allY);
      var yMax = Math.max.apply(null, allY);
      var rng = niceRange(Math.min(yMin, 15), Math.max(yMax, 55), 5);

      var xScale = function (scan) { return pad.l + ((scan - 0.5) / 10) * pW; };
      var yScale = function (v) { return pad.t + pH - ((v - rng.min) / (rng.max - rng.min)) * pH; };

      drawScanBackground(svg, xScale, pad.t, pad.t + pH, hoverRow);

      // Grid + Y ticks
      for (var ti = 0; ti < rng.ticks.length; ti++) {
        var tv = rng.ticks[ti];
        var ty = yScale(tv);
        svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: ty, y2: ty, class: 'glm-grid' }));
        var tl = svgEl('text', { x: pad.l - 7, y: ty + 3.5, 'text-anchor': 'end', class: 'glm-tick' });
        tl.textContent = fmt(tv, 0);
        svg.appendChild(tl);
      }

      // Axes
      svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: pad.t + pH, y2: pad.t + pH, class: 'glm-axis' }));
      svg.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: pad.t + pH, class: 'glm-axis' }));

      for (var s = 1; s <= 10; s++) {
        var xl = svgEl('text', { x: xScale(s), y: pad.t + pH + 15, 'text-anchor': 'middle', class: 'glm-tick' });
        xl.textContent = String(s);
        svg.appendChild(xl);
      }
      var xAxisTitle = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'glm-axis-label' });
      xAxisTitle.textContent = 'Time (scan number)';
      svg.appendChild(xAxisTitle);

      var yAxisTitle = svgEl('text', {
        x: 11, y: pad.t + pH / 2,
        'text-anchor': 'middle', class: 'glm-axis-label',
        transform: 'rotate(-90 11 ' + (pad.t + pH / 2) + ')'
      });
      yAxisTitle.textContent = 'BOLD signal';
      svg.appendChild(yAxisTitle);

      // Optional drift component reference line
      if (state.showComponents) {
        var driftPts = [];
        for (var di = 0; di < 10; di++) {
          driftPts.push(xScale(di + 1) + ',' + yScale(state.betaGt[0] + X_BASE[di][2] * state.betaGt[2]));
        }
        svg.appendChild(svgEl('polyline', {
          points: driftPts.join(' '),
          fill: 'none',
          stroke: 'var(--glm-c-drift)',
          'stroke-width': '1.6',
          'stroke-dasharray': '5 3'
        }));
        var dlbl = svgEl('text', {
          x: xScale(9.8), y: yScale(state.betaGt[0] + 9 * state.betaGt[2]) + 13,
          'text-anchor': 'end', class: 'glm-mono-label'
        });
        dlbl.style.fill = 'var(--glm-c-drift)';
        dlbl.textContent = 'Baseline + drift';
        svg.appendChild(dlbl);
      }

      // True signal line X*beta_gt
      var cleanPts = [];
      for (var ci = 0; ci < 10; ci++) cleanPts.push(xScale(ci + 1) + ',' + yScale(d.yClean[ci]));
      svg.appendChild(svgEl('polyline', {
        points: cleanPts.join(' '),
        fill: 'none',
        stroke: 'var(--glm-brand)',
        'stroke-width': '2'
      }));

      // Noise stalks + observed dots
      for (var pi = 0; pi < 10; pi++) {
        var cx = xScale(pi + 1);
        var cyClean = yScale(d.yClean[pi]);
        var cyObs = yScale(d.y[pi]);
        svg.appendChild(svgEl('line', {
          x1: cx, x2: cx, y1: cyClean, y2: cyObs,
          stroke: 'var(--glm-c-resid)', 'stroke-width': hoverRow === pi ? '2.4' : '1.4',
          opacity: '0.8'
        }));
        var dotEl = svgEl('circle', {
          cx: cx, cy: cyObs, r: hoverRow === pi ? '5.2' : '3.8',
          fill: 'var(--glm-ink)',
          stroke: 'var(--glm-surface)', 'stroke-width': '1.2'
        });
        (function (idx) {
          dotEl.style.cursor = 'pointer';
          dotEl.addEventListener('mouseenter', function () { hoverRow = idx; render(computeDerived()); });
          dotEl.addEventListener('mouseleave', function () { hoverRow = -1; render(computeDerived()); });
        })(pi);
        svg.appendChild(dotEl);
      }

      // Synced MATLAB code
      matlab.setLines([
        { text: 'beta_gt = [' + fmt(state.betaGt[0], 0) + '; ' + fmt(state.betaGt[1], 0) + '; ' + fmt(state.betaGt[2], 1) + '];  % [Baseline; Task; Time drift]', tag: 'beta_gt' },
        { text: 'v_gt    = ' + fmt(state.vGt, 1) + ';            % Noise variance (SD = ' + fmt(Math.sqrt(state.vGt), 2) + ')', tag: 'v_gt' },
        { text: 'y       = X*beta_gt + randn(10,1)*sqrt(v_gt);', tag: 'noise' }
      ], flashKey);
    }

    subscribe(render);
    render(computeDerived());
  }

  /* ------------------------------------------------------------------------
     5. INTERACTIVE FIGURE 2: Estimating Parameters (Hand-fit vs. X\y)
     ------------------------------------------------------------------------ */
  function mountEstimation(root) {
    var animId = null;

    var btnSnap = el('button', { class: 'glm-btn glm-btn-primary', type: 'button', text: 'Solve with MATLAB (beta = X\\y)' });
    var btnScramble = el('button', { class: 'glm-btn', type: 'button', text: 'Try fitting by hand' });
    var btnNewScan = el('button', { class: 'glm-btn glm-btn-accent', type: 'button', text: 'New noisy scan', onclick: resampleNoise });

    btnScramble.addEventListener('click', function () {
      if (animId) cancelAnimationFrame(animId);
      var d = computeDerived();
      state.manualBeta = [
        Math.round(d.fit.beta[0] - 5),
        Math.round(d.fit.beta[1] + 5),
        Math.round((d.fit.beta[2] - 1.1) * 10) / 10
      ];
      notify('manual');
    });

    btnSnap.addEventListener('click', function () {
      if (animId) cancelAnimationFrame(animId);
      var d = computeDerived();
      var start = state.manualBeta ? state.manualBeta.slice() : d.fit.beta.slice();
      var target = d.fit.beta.slice();
      var t0 = performance.now();
      var dur = 340;
      function step(now) {
        var u = Math.min(1, (now - t0) / dur);
        var e = 1 - Math.pow(1 - u, 3);
        if (u < 1) {
          state.manualBeta = [
            start[0] + (target[0] - start[0]) * e,
            start[1] + (target[1] - start[1]) * e,
            start[2] + (target[2] - start[2]) * e
          ];
          notify('ols');
          animId = requestAnimationFrame(step);
        } else {
          state.manualBeta = null;
          animId = null;
          notify('ols');
        }
      }
      animId = requestAnimationFrame(step);
    });

    var header = el('div', { class: 'glm-header' }, [
      el('div', { class: 'glm-header-text' }, [
        el('div', { class: 'glm-kicker', text: 'Interactive Figure 2 · Ordinary Least Squares' }),
        el('h3', { class: 'glm-title', text: 'What Does beta = X\\y Actually Minimize?' }),
        el('p', {
          class: 'glm-subtitle',
          text: 'Drag the three estimated parameters yourself to shrink the crimson residuals (r = y − Xβ), then click Solve to jump straight to MATLAB’s unique least-squares optimum.'
        })
      ]),
      el('div', { class: 'glm-header-actions' }, [btnScramble, btnSnap, btnNewScan])
    ]);

    function makeBetaSlider(idx, labelHtml, colorVar, min, max, step) {
      var valSpan = el('span', { class: 'glm-control-val' });
      var inp = el('input', {
        class: 'glm-range', type: 'range',
        min: String(min), max: String(max), step: String(step),
        style: '--glm-thumb-color:' + colorVar
      });
      inp.addEventListener('input', function () {
        if (animId) cancelAnimationFrame(animId);
        var d = computeDerived();
        if (!state.manualBeta) state.manualBeta = d.fit.beta.slice();
        state.manualBeta[idx] = parseFloat(inp.value);
        notify('manual');
      });
      var box = el('div', { class: 'glm-control' }, [
        el('div', { class: 'glm-control-head' }, [
          el('span', { class: 'glm-control-label', html: labelHtml }),
          valSpan
        ]),
        inp
      ]);
      return {
        node: box,
        sync: function (beta) {
          inp.value = String(beta[idx]);
          valSpan.textContent = fmt(beta[idx], 2);
        }
      };
    }

    var mB1 = makeBetaSlider(0, '<span class="glm-dot" style="background:var(--glm-c-base)"></span>Est. &beta;<sub>1</sub> (Baseline)', 'var(--glm-c-base)', 10, 55, 0.1);
    var mB2 = makeBetaSlider(1, '<span class="glm-dot" style="background:var(--glm-c-task)"></span>Est. &beta;<sub>2</sub> (Task)', 'var(--glm-c-task)', 10, 60, 0.1);
    var mB3 = makeBetaSlider(2, '<span class="glm-dot" style="background:var(--glm-c-drift)"></span>Est. &beta;<sub>3</sub> (Drift)', 'var(--glm-c-drift)', -3, 6, 0.05);

    var controls = el('div', { class: 'glm-controls' }, [mB1.node, mB2.node, mB3.node]);

    var sqToggle = el('input', { type: 'checkbox' });
    sqToggle.addEventListener('change', function () {
      state.showSquares = sqToggle.checked;
      render(computeDerived());
    });

    var svg = svgEl('svg', { class: 'glm-svg', viewBox: '0 0 620 235' });
    var statusBadge = el('span', { class: 'glm-sig-pill' });

    var chartPanel = el('div', { class: 'glm-panel' }, [
      el('div', { class: 'glm-panel-title' }, [
        el('span', { text: 'Data y, Fitted Model X\u03B2, and Residuals r' }),
        el('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;' }, [
          statusBadge,
          el('label', { class: 'glm-toggle' }, [sqToggle, 'Show squared errors (r\u00B2)'])
        ])
      ]),
      svg
    ]);

    // Bottom split: Truth vs Estimate table + Degrees of freedom & Variance
    var compBody = el('tbody');
    var compTable = el('table', { class: 'glm-comp-table' }, [
      el('thead', null, [
        el('tr', null, [
          el('th', { text: 'Parameter' }),
          el('th', { class: 'num', text: 'Ground truth' }),
          el('th', { class: 'num', text: 'Estimate' }),
          el('th', { class: 'num', text: 'SPM file' })
        ])
      ]),
      compBody
    ]);

    var rssVal = el('div', { class: 'glm-metric-value' });
    var rssSub = el('div', { class: 'glm-metric-sub' });
    var varVal = el('div', { class: 'glm-metric-value' });
    var varSub = el('div', { class: 'glm-metric-sub' });
    var dofStrip = el('div', { class: 'glm-dof-strip' });
    for (var di = 1; di <= 10; di++) {
      dofStrip.appendChild(el('span', {
        class: 'glm-dof-box ' + (di <= 3 ? 'glm-dof-used' : 'glm-dof-free'),
        title: di <= 3 ? 'Used to estimate 3 parameters' : 'Free residual degree of freedom',
        text: String(di)
      }));
    }

    var rightPanel = el('div', { class: 'glm-panel', style: 'display:flex;flex-direction:column;gap:10px;' }, [
      el('div', { class: 'glm-panel-title', text: 'Residuals & Degrees of Freedom' }),
      el('div', { class: 'glm-metrics' }, [
        el('div', { class: 'glm-metric' }, [
          el('div', { class: 'glm-metric-label', html: 'Sum of squares <code>sum(r.^2)</code>' }),
          rssVal,
          rssSub
        ]),
        el('div', { class: 'glm-metric' }, [
          el('div', { class: 'glm-metric-label', html: 'Est. variance <code>v</code>' }),
          varVal,
          varSub
        ])
      ]),
      el('div', { style: 'font-size:12px;color:var(--glm-ink-muted);' }, [
        el('div', { html: '<strong>Degrees of freedom (&nu; = 10 &minus; 3 = 7):</strong> fitting 3 parameters uses up 3 scans worth of freedom, leaving 7 independent pieces of residual information to estimate noise variance.' }),
        dofStrip
      ])
    ]);

    var leftPanel = el('div', { class: 'glm-panel' }, [
      el('div', { class: 'glm-panel-title', text: 'Ground Truth vs. Estimated Values' }),
      compTable
    ]);

    var matlab = createMatlabBox('Live MATLAB — Parameter & variance estimation');

    root.appendChild(header);
    root.appendChild(el('div', { class: 'glm-body' }, [
      controls,
      chartPanel,
      el('div', { class: 'glm-split-charts' }, [leftPanel, rightPanel])
    ]));
    root.appendChild(matlab.node);

    function render(d, flashKey) {
      mB1.sync(d.activeBeta);
      mB2.sync(d.activeBeta);
      mB3.sync(d.activeBeta);
      sqToggle.checked = state.showSquares;

      var excess = d.activeRss - d.fit.rss;
      if (d.isOptimal) {
        statusBadge.className = 'glm-sig-pill glm-sig-yes';
        statusBadge.textContent = 'At OLS minimum';
      } else {
        statusBadge.className = 'glm-sig-pill glm-sig-no';
        statusBadge.textContent = '+' + fmt(excess, 1) + ' above minimum RSS';
      }

      rssVal.textContent = fmt(d.activeRss, 2);
      rssSub.textContent = 'OLS minimum: ' + fmt(d.fit.rss, 2);
      varVal.textContent = fmt(d.activeV, 2);
      varSub.textContent = 'True v_gt: ' + fmt(state.vGt, 1) + ' (ResMS.nii)';

      compBody.innerHTML = '';
      var rows = [
        { name: '\u03B2\u2081 (Baseline)', color: 'var(--glm-c-base)', gt: fmt(state.betaGt[0], 1), est: fmt(d.activeBeta[0], 2), spm: 'beta_0001.nii' },
        { name: '\u03B2\u2082 (Task)', color: 'var(--glm-c-task)', gt: fmt(state.betaGt[1], 1), est: fmt(d.activeBeta[1], 2), spm: 'beta_0002.nii' },
        { name: '\u03B2\u2083 (Drift)', color: 'var(--glm-c-drift)', gt: fmt(state.betaGt[2], 1), est: fmt(d.activeBeta[2], 2), spm: 'beta_0003.nii' },
        { name: 'Variance v', color: 'var(--glm-c-resid)', gt: fmt(state.vGt, 1), est: fmt(d.activeV, 2), spm: 'ResMS.nii' }
      ];
      for (var ri = 0; ri < rows.length; ri++) {
        var row = rows[ri];
        compBody.appendChild(el('tr', null, [
          el('td', { html: '<span class="glm-dot" style="background:' + row.color + ';margin-right:5px;"></span>' + row.name }),
          el('td', { class: 'num', text: row.gt }),
          el('td', { class: 'num', html: '<strong>' + row.est + '</strong>' }),
          el('td', { class: 'num', html: '<code style="font-size:10.5px;">' + row.spm + '</code>' })
        ]));
      }

      // Draw SVG
      svg.innerHTML = '';
      var W = 620, H = 235;
      var pad = { t: 22, r: 22, b: 30, l: 42 };
      var pW = W - pad.l - pad.r;
      var pH = H - pad.t - pad.b;

      var allY = d.y.concat(d.activeYhat).concat(d.fit.yhat);
      var rng = niceRange(Math.min.apply(null, allY), Math.max.apply(null, allY), 5);
      var xScale = function (scan) { return pad.l + ((scan - 0.5) / 10) * pW; };
      var yScale = function (v) { return pad.t + pH - ((v - rng.min) / (rng.max - rng.min)) * pH; };

      drawScanBackground(svg, xScale, pad.t, pad.t + pH, -1);

      for (var ti = 0; ti < rng.ticks.length; ti++) {
        var tv = rng.ticks[ti];
        var ty = yScale(tv);
        svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: ty, y2: ty, class: 'glm-grid' }));
        var tl = svgEl('text', { x: pad.l - 7, y: ty + 3.5, 'text-anchor': 'end', class: 'glm-tick' });
        tl.textContent = fmt(tv, 0);
        svg.appendChild(tl);
      }
      svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: pad.t + pH, y2: pad.t + pH, class: 'glm-axis' }));
      svg.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: pad.t + pH, class: 'glm-axis' }));
      for (var s = 1; s <= 10; s++) {
        var xl = svgEl('text', { x: xScale(s), y: pad.t + pH + 15, 'text-anchor': 'middle', class: 'glm-tick' });
        xl.textContent = String(s);
        svg.appendChild(xl);
      }

      // If manual mode, show faint ghost of true OLS fit
      if (!d.isOptimal) {
        var olsPts = d.fit.yhat.map(function (v, idx) { return xScale(idx + 1) + ',' + yScale(v); });
        svg.appendChild(svgEl('polyline', {
          points: olsPts.join(' '),
          fill: 'none', stroke: 'var(--glm-c-fit)',
          'stroke-width': '1.4', 'stroke-dasharray': '4 3', opacity: '0.45'
        }));
      }

      // Residual lines & optional squared-error boxes
      for (var i = 0; i < 10; i++) {
        var cx = xScale(i + 1);
        var yData = yScale(d.y[i]);
        var yHat = yScale(d.activeYhat[i]);
        var hPx = Math.abs(yData - yHat);
        if (state.showSquares && hPx > 0.5) {
          var sqSide = Math.min(hPx, 52);
          var sqX = (cx + sqSide > W - pad.r) ? (cx - sqSide) : cx;
          svg.appendChild(svgEl('rect', {
            x: sqX,
            y: Math.min(yData, yHat),
            width: sqSide,
            height: hPx,
            fill: 'var(--glm-c-resid-soft)',
            stroke: 'var(--glm-c-resid)',
            'stroke-width': '0.9'
          }));
        }
        svg.appendChild(svgEl('line', {
          x1: cx, x2: cx, y1: yHat, y2: yData,
          stroke: 'var(--glm-c-resid)', 'stroke-width': '2'
        }));
      }

      // Active model fit line
      var fitPts = d.activeYhat.map(function (v, idx) { return xScale(idx + 1) + ',' + yScale(v); });
      svg.appendChild(svgEl('polyline', {
        points: fitPts.join(' '),
        fill: 'none', stroke: 'var(--glm-c-fit)', 'stroke-width': '2.3'
      }));

      // Data points
      for (var k = 0; k < 10; k++) {
        svg.appendChild(svgEl('circle', {
          cx: xScale(k + 1), cy: yScale(d.y[k]), r: '4',
          fill: 'var(--glm-ink)', stroke: 'var(--glm-surface)', 'stroke-width': '1.3'
        }));
      }

      matlab.setLines([
        { text: 'beta = X\\y   % -> [' + fmt(d.fit.beta[0], 2) + '; ' + fmt(d.fit.beta[1], 2) + '; ' + fmt(d.fit.beta[2], 2) + ']', tag: 'ols' },
        { text: 'nu   = size(X,1) - rank(X);  % Degrees of freedom = ' + d.fit.nu, tag: 'nu' },
        { text: 'r    = y - X*beta;           % Residuals (sum(r.^2) = ' + fmt(d.fit.rss, 2) + ')', tag: 'manual' },
        { text: 'v    = sum(r.^2)/nu          % Estimated variance = ' + fmt(d.fit.v, 2), tag: 'ols' }
      ], flashKey);
    }

    subscribe(render);
    render(computeDerived());
  }

  /* ------------------------------------------------------------------------
     6. INTERACTIVE FIGURE 3: Peeling Away Scanner Drift (Raw vs Adjusted)
     ------------------------------------------------------------------------ */
  function mountPlotting(root) {
    var animId = null;

    var btnRaw = el('button', { class: 'glm-btn is-active', type: 'button', text: 'Raw signal' });
    var btnAdj = el('button', { class: 'glm-btn', type: 'button', text: 'Adjusted (drift removed)' });

    function animateDriftTo(targetPct) {
      if (animId) cancelAnimationFrame(animId);
      var start = state.driftRemoved;
      var t0 = performance.now();
      var dur = 420;
      function frame(now) {
        var u = Math.min(1, (now - t0) / dur);
        var e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        state.driftRemoved = start + (targetPct - start) * e;
        render(computeDerived(), 'drift');
        if (u < 1) animId = requestAnimationFrame(frame);
        else animId = null;
      }
      animId = requestAnimationFrame(frame);
    }

    btnRaw.addEventListener('click', function () { animateDriftTo(0); });
    btnAdj.addEventListener('click', function () { animateDriftTo(100); });

    var header = el('div', { class: 'glm-header' }, [
      el('div', { class: 'glm-header-text' }, [
        el('div', { class: 'glm-kicker', text: 'Interactive Figure 3 · Adjusting for Nuisance Drift' }),
        el('h3', { class: 'glm-title', text: 'Peeling Away the Linear Time Drift' }),
        el('p', {
          class: 'glm-subtitle',
          html: 'In raw fMRI data, slow scanner drift often masks the experimental task. Slide to subtract <code>X(:,3)*beta(3)</code> and watch the alternating Rest/Task step wave emerge.'
        })
      ]),
      el('div', { class: 'glm-header-actions' }, [btnRaw, btnAdj])
    ]);

    var pctVal = el('span', { class: 'glm-control-val' });
    var slider = el('input', {
      class: 'glm-range', type: 'range', min: '0', max: '100', step: '1',
      style: '--glm-thumb-color:var(--glm-c-drift)'
    });
    slider.addEventListener('input', function () {
      if (animId) cancelAnimationFrame(animId);
      state.driftRemoved = parseFloat(slider.value);
      render(computeDerived(), 'drift');
    });

    var driftCheck = el('input', { type: 'checkbox', checked: true });
    driftCheck.addEventListener('change', function () {
      state.showDriftLine = driftCheck.checked;
      render(computeDerived());
    });

    var controls = el('div', { class: 'glm-controls', style: 'grid-template-columns:1fr auto;align-items:center;' }, [
      el('div', { class: 'glm-control' }, [
        el('div', { class: 'glm-control-head' }, [
          el('span', { class: 'glm-control-label', html: '<span class="glm-dot" style="background:var(--glm-c-drift)"></span>Amount of estimated linear drift subtracted' }),
          pctVal
        ]),
        slider
      ]),
      el('label', { class: 'glm-toggle' }, [driftCheck, 'Show subtracted drift trend'])
    ]);

    var svg = svgEl('svg', { class: 'glm-svg', viewBox: '0 0 620 230' });
    var chartPanel = el('div', { class: 'glm-panel' }, [
      el('div', { class: 'glm-panel-title' }, [
        el('span', { text: 'Smooth Transition: Raw y \u2192 Adjusted y_adj' }),
        el('span', { class: 'glm-tag glm-tag-drift', text: 'y_adj = y - X(:,3)*beta(3)' })
      ]),
      svg
    ]);

    var matlab = createMatlabBox('Live MATLAB — Plotting raw vs. drift-adjusted signal');

    root.appendChild(header);
    root.appendChild(el('div', { class: 'glm-body' }, [controls, chartPanel]));
    root.appendChild(matlab.node);

    function render(d, flashKey) {
      var frac = state.driftRemoved / 100;
      slider.value = String(Math.round(state.driftRemoved));
      pctVal.textContent = Math.round(state.driftRemoved) + '% removed';
      btnRaw.classList.toggle('is-active', state.driftRemoved < 50);
      btnAdj.classList.toggle('is-active', state.driftRemoved >= 50);
      driftCheck.checked = state.showDriftLine;

      var yAdj = [], fitAdj = [], driftVec = [];
      for (var i = 0; i < 10; i++) {
        var dr = X_BASE[i][2] * d.fit.beta[2];
        driftVec.push(dr);
        yAdj.push(d.y[i] - frac * dr);
        fitAdj.push(d.fit.yhat[i] - frac * dr);
      }

      // Use combined range across raw & fully adjusted so scale stays stable during animation!
      var fullYAdj = d.y.map(function (v, idx) { return v - driftVec[idx]; });
      var allY = d.y.concat(fullYAdj).concat(d.fit.yhat);
      var rng = niceRange(Math.min.apply(null, allY), Math.max.apply(null, allY), 5);

      svg.innerHTML = '';
      var W = 620, H = 230;
      var pad = { t: 22, r: 22, b: 30, l: 42 };
      var pW = W - pad.l - pad.r;
      var pH = H - pad.t - pad.b;
      var xScale = function (scan) { return pad.l + ((scan - 0.5) / 10) * pW; };
      var yScale = function (v) { return pad.t + pH - ((v - rng.min) / (rng.max - rng.min)) * pH; };

      drawScanBackground(svg, xScale, pad.t, pad.t + pH, -1);

      for (var ti = 0; ti < rng.ticks.length; ti++) {
        var tv = rng.ticks[ti], ty = yScale(tv);
        svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: ty, y2: ty, class: 'glm-grid' }));
        var tl = svgEl('text', { x: pad.l - 7, y: ty + 3.5, 'text-anchor': 'end', class: 'glm-tick' });
        tl.textContent = fmt(tv, 0);
        svg.appendChild(tl);
      }
      svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: pad.t + pH, y2: pad.t + pH, class: 'glm-axis' }));
      svg.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: pad.t + pH, class: 'glm-axis' }));
      for (var s = 1; s <= 10; s++) {
        var xl = svgEl('text', { x: xScale(s), y: pad.t + pH + 15, 'text-anchor': 'middle', class: 'glm-tick' });
        xl.textContent = String(s);
        svg.appendChild(xl);
      }

      // Optional ghost of original raw fit + drift slope
      if (state.showDriftLine && frac > 0.02) {
        var rawPts = d.fit.yhat.map(function (v, idx) { return xScale(idx + 1) + ',' + yScale(v); });
        svg.appendChild(svgEl('polyline', {
          points: rawPts.join(' '),
          fill: 'none', stroke: 'var(--glm-c-drift)',
          'stroke-width': '1.4', 'stroke-dasharray': '4 3', opacity: '0.65'
        }));
        var glbl = svgEl('text', {
          x: pad.l + 8, y: pad.t + 14,
          'text-anchor': 'start', class: 'glm-mono-label'
        });
        glbl.style.fill = 'var(--glm-c-drift)';
        glbl.textContent = '--- Original raw fit (' + (d.fit.beta[2] >= 0 ? '+' : '') + fmt(d.fit.beta[2], 2) + '/scan)';
        svg.appendChild(glbl);
      }

      // Adjusted fit polyline
      var fitPts = fitAdj.map(function (v, idx) { return xScale(idx + 1) + ',' + yScale(v); });
      svg.appendChild(svgEl('polyline', {
        points: fitPts.join(' '),
        fill: 'none', stroke: 'var(--glm-c-fit)', 'stroke-width': '2.4'
      }));

      // Adjusted data points
      for (var p = 0; p < 10; p++) {
        svg.appendChild(svgEl('circle', {
          cx: xScale(p + 1), cy: yScale(yAdj[p]), r: '4',
          fill: 'var(--glm-ink)', stroke: 'var(--glm-surface)', 'stroke-width': '1.3'
        }));
      }

      // Direct level labels when fully adjusted (offset cleanly away from fit line & dots)
      if (frac > 0.85) {
        var b1Above = d.fit.beta[0] > d.fit.beta[1];
        var yB1 = yScale(d.fit.beta[0]) + (b1Above ? -12 : 20);
        var yB2 = yScale(d.fit.beta[1]) + (b1Above ? 20 : -12);
        var l1 = svgEl('text', { x: xScale(5.5), y: Math.min(pad.t + pH - 4, Math.max(pad.t + 12, yB1)), 'text-anchor': 'middle', class: 'glm-mono-label' });
        l1.style.fill = 'var(--glm-c-base)';
        l1.textContent = 'beta(1) = ' + fmt(d.fit.beta[0], 1);
        svg.appendChild(l1);

        var l2 = svgEl('text', { x: xScale(7.5), y: Math.min(pad.t + pH - 4, Math.max(pad.t + 12, yB2)), 'text-anchor': 'middle', class: 'glm-mono-label' });
        l2.style.fill = 'var(--glm-c-task)';
        l2.textContent = 'beta(2) = ' + fmt(d.fit.beta[1], 1);
        svg.appendChild(l2);
      }

      if (frac >= 0.5) {
        matlab.setLines([
          { text: 'y_adj   = y - X(:,3)*beta(3);      % Subtract estimated drift (' + fmt(d.fit.beta[2], 2) + '/scan)', tag: 'drift' },
          { text: 'fit_adj = X(:,1:2)*beta(1:2);      % Keep only Baseline and Task fit', tag: 'drift' },
          { text: "plot((1:10)', y_adj, 'k.', (1:10)', fit_adj, 'b-')", tag: 'plot' },
          { text: "xlabel('Time'); ylabel('Adjusted signal'); legend('Adjusted data','Adjusted fit')", tag: 'plot' }
        ], flashKey);
      } else {
        matlab.setLines([
          { text: "plot((1:10)', y, 'k.', (1:10)', X*beta, 'b-')", tag: 'drift' },
          { text: "xlabel('Time'); ylabel('Signal'); legend('Data','Estimated fit')", tag: 'plot' }
        ], flashKey);
      }
    }

    subscribe(render);
    render(computeDerived());
  }

  /* ------------------------------------------------------------------------
     7. INTERACTIVE FIGURE 4: Contrast Vectors & One-Sided t-Test
     ------------------------------------------------------------------------ */
  function mountTTest(root) {
    var PRESETS = [
      { label: 'Task > Baseline', c: [-1, 1, 0] },
      { label: 'Baseline > Task', c: [1, -1, 0] },
      { label: 'Positive Drift', c: [0, 0, 1] },
      { label: 'Task > 0', c: [0, 1, 0] }
    ];

    var btnNullSim = el('button', { class: 'glm-btn glm-btn-primary', type: 'button', text: 'Simulate 100 Null Scans (H\u2080)' });
    var btnNewScan = el('button', { class: 'glm-btn glm-btn-accent', type: 'button', text: 'New noisy scan', onclick: resampleNoise });

    btnNullSim.addEventListener('click', function () {
      // Simulate 100 scans where true Task == Baseline (null hypothesis holds for [-1 1 0] / [1 -1 0])
      var c = state.contrast.slice();
      if (vecNorm(c) < 1e-9) return;
      var nullBeta = [30, 30, state.betaGt[2]];
      // If contrast tests drift or single mean, make c*nullBeta == 0 cleanly by projecting out c
      var proj = dot(c, nullBeta) / dot(c, c);
      nullBeta = subVec(nullBeta, scaleVec(c, proj));
      var sd = Math.sqrt(Math.max(0.5, state.vGt));
      var yBase = matVec(X_BASE, nullBeta);
      var sims = [];
      for (var k = 0; k < 100; k++) {
        var yS = [];
        for (var i = 0; i < 10; i++) yS.push(yBase[i] + randn() * sd);
        var f = olsFit(X_BASE, yS);
        var con = dot(c, f.beta);
        var se = Math.sqrt(Math.max(1e-12, f.v * dot(c, matVec(f.XtXinv, c))));
        sims.push(con / se);
      }
      state.nullSimT = sims;
      notify('nullsim');
    });

    var header = el('div', { class: 'glm-header' }, [
      el('div', { class: 'glm-header-text' }, [
        el('div', { class: 'glm-kicker', text: 'Interactive Figure 4 · Contrasts & One-Sided t-Test' }),
        el('h3', { class: 'glm-title', text: 'Turning a Brain Question into a Contrast Vector & p-Value' }),
        el('p', {
          class: 'glm-subtitle',
          html: 'Choose a neuroscience question below to set the weights <code>c = [c<sub>1</sub> c<sub>2</sub> c<sub>3</sub>]</code>, then inspect how <code>t</code> compares contrast size against standard error under the null curve.'
        })
      ]),
      el('div', { class: 'glm-header-actions' }, [btnNullSim, btnNewScan])
    ]);

    var cInputs = [];
    var cColors = ['var(--glm-c-base)', 'var(--glm-c-task)', 'var(--glm-c-drift)'];
    for (var ci = 0; ci < 3; ci++) {
      (function (idx) {
        var inp = el('input', {
          class: 'glm-num-input', type: 'number', step: '1',
          style: 'border-color:' + cColors[idx] + ';color:' + cColors[idx]
        });
        inp.addEventListener('input', function () {
          var v = parseFloat(inp.value);
          state.contrast[idx] = isNaN(v) ? 0 : v;
          state.nullSimT = [];
          notify('contrast');
        });
        cInputs.push(inp);
      })(ci);
    }

    var presetBtns = PRESETS.map(function (p) {
      var b = el('button', { class: 'glm-btn glm-btn-sm', type: 'button', text: p.label });
      b.addEventListener('click', function () {
        state.contrast = p.c.slice();
        state.nullSimT = [];
        notify('contrast');
      });
      return { btn: b, c: p.c };
    });

    var contrastRow = el('div', { class: 'glm-contrast-row' }, [
      el('div', { class: 'glm-contrast-inputs' }, [
        el('span', { html: '<strong>c = [</strong>' }),
        cInputs[0], cInputs[1], cInputs[2],
        el('span', { html: '<strong>]</strong>' })
      ]),
      el('div', { class: 'glm-preset-group' }, presetBtns.map(function (x) { return x.btn; }))
    ]);

    var formulaBar = el('div', { class: 'glm-formula-bar' });
    var svg = svgEl('svg', { class: 'glm-svg', viewBox: '0 0 620 215' });
    var pBadge = el('span', { class: 'glm-sig-pill' });
    var nullReadout = el('div', { style: 'font-size:12px;color:var(--glm-ink-muted);margin-top:6px;' });

    var distPanel = el('div', { class: 'glm-panel' }, [
      el('div', { class: 'glm-panel-title' }, [
        el('span', { text: "Student's t-Distribution Under Null Hypothesis (df \u03BD = 7)" }),
        pBadge
      ]),
      svg,
      nullReadout
    ]);

    var spmBar = el('div', { class: 'glm-spm-bar' }, [
      el('strong', { text: 'SPM Outputs:' }),
      el('span', { class: 'glm-spm-chip', text: 'con_0001.nii (c * beta)' }),
      el('span', { class: 'glm-spm-chip', text: 'spmT_0001.nii (t-statistic)' }),
      el('span', { text: 'One-sided p = spm_Tcdf(-t, 7)' })
    ]);

    var matlab = createMatlabBox('Live MATLAB — Contrast, t-statistic & one-sided p-value');

    root.appendChild(header);
    root.appendChild(el('div', { class: 'glm-body' }, [
      contrastRow,
      formulaBar,
      distPanel,
      spmBar
    ]));
    root.appendChild(matlab.node);

    function render(d, flashKey) {
      for (var i = 0; i < 3; i++) {
        if (document.activeElement !== cInputs[i]) {
          cInputs[i].value = String(state.contrast[i]);
        }
      }
      for (var pi = 0; pi < presetBtns.length; pi++) {
        var pc = presetBtns[pi].c;
        var match = pc[0] === state.contrast[0] && pc[1] === state.contrast[1] && pc[2] === state.contrast[2];
        presetBtns[pi].btn.classList.toggle('is-active', match);
      }

      if (!d.cValid) {
        formulaBar.innerHTML = '<span style="color:var(--glm-c-resid);">Enter at least one non-zero weight in contrast vector c.</span>';
        pBadge.className = 'glm-sig-pill glm-sig-no';
        pBadge.textContent = 'Invalid contrast';
        svg.innerHTML = '';
        return;
      }

      // Equation breakdown bar
      var conExpr = '(' + state.contrast[0] + ')\u00B7' + fmt(d.fit.beta[0], 1) +
        ' + (' + state.contrast[1] + ')\u00B7' + fmt(d.fit.beta[1], 1) +
        ' + (' + state.contrast[2] + ')\u00B7' + fmt(d.fit.beta[2], 1);
      formulaBar.innerHTML =
        '<span><strong>t</strong> =</span>' +
        '<span class="glm-fraction">' +
          '<span class="glm-fraction-num" style="color:var(--glm-c-task);">con = c &middot; beta = ' + fmt(d.con, 2) + '</span>' +
          '<span class="glm-fraction-den" style="color:var(--glm-ink-muted);">SE = \u221A(v\u00B7c(X\'X)\u207B\u00B9c\') = ' + fmt(d.se, 2) + '</span>' +
        '</span>' +
        '<span>= <strong style="font-size:15px;color:var(--glm-c-fit);">' + fmt(d.tStat, 2) + '</strong></span>' +
        '<span style="color:var(--glm-ink-faint);font-size:11.5px;">(' + conExpr + ')</span>';

      var sig = d.pT < 0.05;
      pBadge.className = 'glm-sig-pill ' + (sig ? 'glm-sig-yes' : 'glm-sig-no');
      pBadge.textContent = 'p = ' + fmtP(d.pT) + (sig ? ' (p < 0.05)' : ' (n.s.)');

      // Draw Student's t-distribution
      svg.innerHTML = '';
      var W = 620, H = 215;
      var pad = { t: 22, r: 22, b: 36, l: 26 };
      var pW = W - pad.l - pad.r;
      var pH = H - pad.t - pad.b;

      var tMax = Math.max(6, Math.min(14, Math.ceil(Math.abs(d.tStat) + 1.5)));
      var tMin = -tMax;
      var xScale = function (tv) { return pad.l + ((tv - tMin) / (tMax - tMin)) * pW; };
      var peak = tPdf(0, d.fit.nu);
      var yScale = function (yv) { return pad.t + pH - (yv / (peak * 1.12)) * pH; };

      // Full PDF path
      var N = 180;
      var pts = [];
      for (var k = 0; k <= N; k++) {
        var tv = tMin + (k / N) * (tMax - tMin);
        pts.push(xScale(tv).toFixed(1) + ',' + yScale(tPdf(tv, d.fit.nu)).toFixed(1));
      }

      // Shaded right-tail p-value region (t >= tStat)
      var tStart = Math.max(tMin, Math.min(tMax, d.tStat));
      var tailPts = [xScale(tStart).toFixed(1) + ',' + yScale(0).toFixed(1)];
      var steps = 80;
      for (var s = 0; s <= steps; s++) {
        var ts = tStart + (s / steps) * (tMax - tStart);
        tailPts.push(xScale(ts).toFixed(1) + ',' + yScale(tPdf(ts, d.fit.nu)).toFixed(1));
      }
      tailPts.push(xScale(tMax).toFixed(1) + ',' + yScale(0).toFixed(1));
      svg.appendChild(svgEl('polygon', {
        points: tailPts.join(' '),
        fill: 'var(--glm-c-task)',
        opacity: '0.28'
      }));

      // Curve stroke
      svg.appendChild(svgEl('polyline', {
        points: pts.join(' '),
        fill: 'none', stroke: 'var(--glm-ink)', 'stroke-width': '1.8'
      }));

      // X-axis + zero center line
      svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: yScale(0), y2: yScale(0), class: 'glm-axis' }));
      svg.appendChild(svgEl('line', { x1: xScale(0), x2: xScale(0), y1: pad.t, y2: yScale(0), class: 'glm-grid' }));

      var tStep = tMax <= 7 ? 2 : 3;
      for (var tk = -Math.floor(tMax / tStep) * tStep; tk <= tMax; tk += tStep) {
        var tl = svgEl('text', { x: xScale(tk), y: yScale(0) + 15, 'text-anchor': 'middle', class: 'glm-tick' });
        tl.textContent = String(tk);
        svg.appendChild(tl);
      }
      var axT = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'glm-axis-label' });
      axT.textContent = 't-statistic (null distribution, \u03BD = 7)';
      svg.appendChild(axT);

      // Critical threshold line p = 0.05
      var tCrit = tCritOneSided(0.05, d.fit.nu);
      if (tCrit < tMax) {
        var xCrit = xScale(tCrit);
        svg.appendChild(svgEl('line', {
          x1: xCrit, x2: xCrit, y1: pad.t + 16, y2: yScale(0),
          stroke: 'var(--glm-ink-faint)', 'stroke-width': '1.2', 'stroke-dasharray': '3 3'
        }));
        var cl = svgEl('text', { x: xCrit + 3, y: pad.t + 26, 'text-anchor': 'start', class: 'glm-tick' });
        cl.textContent = 'p=0.05 (t=' + fmt(tCrit, 2) + ')';
        svg.appendChild(cl);
      }

      // Simulated null scans dot strip (if active)
      if (state.nullSimT.length > 0) {
        var falsePos = 0;
        for (var ni = 0; ni < state.nullSimT.length; ni++) {
          var nt = state.nullSimT[ni];
          var isFP = nt >= tCrit;
          if (isFP) falsePos++;
          var cx = xScale(Math.max(tMin + 0.1, Math.min(tMax - 0.1, nt)));
          var jitter = (ni % 5) * 3.2;
          svg.appendChild(svgEl('circle', {
            cx: cx, cy: yScale(0) - 4 - jitter, r: '2.3',
            fill: isFP ? 'var(--glm-c-task)' : 'var(--glm-brand)',
            opacity: isFP ? '0.88' : '0.42'
          }));
        }
        nullReadout.innerHTML = '<strong>Null simulation:</strong> Out of 100 scans where the true contrast was <em>zero</em>, <strong>' +
          falsePos + '</strong> crossed <code>p &lt; 0.05</code> by pure chance (expected: ~5). The shaded area to the right of your observed <code>t</code> is the exact probability of seeing a result at least this high under H<sub>0</sub>.';
      } else {
        nullReadout.innerHTML = 'Shaded vermilion area = probability of observing <code>t \u2265 ' + fmt(d.tStat, 2) +
          '</code> if there were truly <em>no</em> effect (<code>p = ' + fmtP(d.pT) + '</code>). Click <strong>Simulate 100 Null Scans</strong> to see random chance in action.';
      }

      // Observed t marker
      var clampedT = Math.max(tMin + 0.15, Math.min(tMax - 0.15, d.tStat));
      var xObs = xScale(clampedT);
      svg.appendChild(svgEl('line', {
        x1: xObs, x2: xObs, y1: pad.t, y2: yScale(0),
        stroke: 'var(--glm-c-fit)', 'stroke-width': '2.2'
      }));
      svg.appendChild(svgEl('circle', {
        cx: xObs, cy: yScale(tPdf(clampedT, d.fit.nu)), r: '4.2',
        fill: 'var(--glm-c-fit)', stroke: 'var(--glm-surface)', 'stroke-width': '1.3'
      }));
      var obsLabel = svgEl('text', {
        x: xObs, y: pad.t - 6,
        'text-anchor': clampedT > tMax * 0.65 ? 'end' : clampedT < tMin * 0.65 ? 'start' : 'middle',
        class: 'glm-mono-label'
      });
      obsLabel.style.fill = 'var(--glm-c-fit)';
      obsLabel.textContent = 'Observed t = ' + fmt(d.tStat, 2) + (Math.abs(d.tStat) > tMax ? ' (off-scale)' : '');
      svg.appendChild(obsLabel);

      matlab.setLines([
        { text: 'c   = [' + state.contrast.join(' ') + '];', tag: 'contrast' },
        { text: 'con = c * beta                              % = ' + fmt(d.con, 3), tag: 'contrast' },
        { text: "t   = (c * beta) / sqrt(v * c * inv(X'*X) * c')  % = " + fmt(d.tStat, 3), tag: 'contrast' },
        { text: 'p   = spm_Tcdf(-t, nu)                      % = ' + fmtP(d.pT) + ' (one-sided)', tag: 'contrast' }
      ], flashKey);
    }

    subscribe(render);
    render(computeDerived());
  }

  /* ------------------------------------------------------------------------
     8. INTERACTIVE FIGURE 5: Orthogonality, Null Space (3D) & F-Test
     ------------------------------------------------------------------------ */
  function mountFTest(root) {
    var btnFlipTask = el('button', { class: 'glm-btn', type: 'button', text: 'Flip Task < Baseline (test two-sided!)' });
    var btnNewScan = el('button', { class: 'glm-btn glm-btn-accent', type: 'button', text: 'New noisy scan', onclick: resampleNoise });

    btnFlipTask.addEventListener('click', function () {
      // Swap Baseline & Task ground truth so Task < Baseline
      var tmp = state.betaGt[0];
      state.betaGt[0] = state.betaGt[1];
      state.betaGt[1] = tmp;
      if (state.betaGt[0] === state.betaGt[1]) {
        state.betaGt[0] = 35; state.betaGt[1] = 30;
      }
      state.manualBeta = null;
      notify('flip');
    });

    var header = el('div', { class: 'glm-header' }, [
      el('div', { class: 'glm-header-text' }, [
        el('div', { class: 'glm-kicker', text: 'Interactive Figure 5 · Null Space Geometry & Model Comparison' }),
        el('h3', { class: 'glm-title', text: 'Orthogonal Vectors, Reduced Models, and the F-Statistic' }),
        el('p', {
          class: 'glm-subtitle',
          html: 'Drag the 3D plot below (just like MATLAB’s <code>rotate3d on</code>) to verify that the null space <code>null(c)</code> sits at 90&deg; to <code>c</code>. Then see how removing <code>c</code> degrades the model fit.'
        })
      ]),
      el('div', { class: 'glm-header-actions' }, [btnFlipTask, btnNewScan])
    ]);

    // Part A: Interactive 3D Canvas (crisp HiDPI)
    var canvas = el('canvas', { width: '540', height: '480', style: 'width:100%;height:240px;display:block;' });
    var wrap3d = el('div', { class: 'glm-3d-wrap' }, [
      canvas,
      el('div', { class: 'glm-3d-hint', text: 'Drag to rotate 3D' })
    ]);

    var dragging = false, lastX = 0, lastY = 0;
    wrap3d.addEventListener('pointerdown', function (e) {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      wrap3d.setPointerCapture(e.pointerId);
    });
    wrap3d.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      state.camYaw += (e.clientX - lastX) * 0.011;
      state.camPitch = Math.max(-1.42, Math.min(1.42, state.camPitch + (e.clientY - lastY) * 0.011));
      lastX = e.clientX; lastY = e.clientY;
      draw3D(computeDerived());
    });
    wrap3d.addEventListener('pointerup', function () { dragging = false; });

    function camBtn(label, yaw, pitch) {
      return el('button', {
        class: 'glm-btn glm-btn-sm', type: 'button', text: label,
        onclick: function () {
          state.camYaw = yaw; state.camPitch = pitch;
          draw3D(computeDerived());
        }
      });
    }

    var dotChecks = el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;' });
    var nullExplain = el('div', { style: 'font-size:12.5px;color:var(--glm-ink-muted);line-height:1.5;' });

    var partA = el('div', { class: 'glm-panel' }, [
      el('div', { class: 'glm-panel-title' }, [
        el('span', { text: 'Part A · 3D Orthogonal Directions (c \u22A5 null(c))' }),
        el('div', { style: 'display:flex;gap:4px;flex-wrap:wrap;' }, [
          camBtn('3D View', -0.66, 0.42),
          camBtn('Top (c \u22A5 d)', -Math.PI / 4, 1.38),
          camBtn('Face Plane', Math.PI / 4, 0.15)
        ])
      ]),
      el('div', { class: 'glm-split-3d' }, [
        wrap3d,
        el('div', { style: 'display:flex;flex-direction:column;gap:8px;' }, [
          nullExplain,
          dotChecks
        ])
      ])
    ]);

    // Part B: Full vs Reduced Model Residual Battle + F Curve
    var svgFull = svgEl('svg', { class: 'glm-svg', viewBox: '0 0 295 168' });
    var svgRed = svgEl('svg', { class: 'glm-svg', viewBox: '0 0 295 168' });
    var fullMeta = el('span', { class: 'glm-tag glm-tag-fit' });
    var redMeta = el('span', { class: 'glm-tag glm-tag-null' });

    var varTrack = el('div', { class: 'glm-var-bar-track' });
    var segNoise = el('div', { class: 'glm-var-bar-seg', style: 'background:var(--glm-c-resid);' });
    var segEffect = el('div', { class: 'glm-var-bar-seg', style: 'background:var(--glm-c-task);' });
    varTrack.appendChild(segNoise);
    varTrack.appendChild(segEffect);
    var varLegend = el('div', { class: 'glm-legend' });

    var svgF = svgEl('svg', { class: 'glm-svg', viewBox: '0 0 620 180' });
    var fBadge = el('span', { class: 'glm-sig-pill' });
    var proofGrid = el('div', { class: 'glm-proof-grid' });

    var partB = el('div', { class: 'glm-panel', style: 'display:flex;flex-direction:column;gap:12px;' }, [
      el('div', { class: 'glm-panel-title' }, [
        el('span', { text: 'Part B · Full Model X vs. Reduced Model X0 = X * null(c)' }),
        fBadge
      ]),
      el('div', { class: 'glm-split-charts' }, [
        el('div', null, [
          el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;' }, [
            el('strong', { style: 'font-size:12px;', text: 'Full Model X (3 cols)' }),
            fullMeta
          ]),
          svgFull
        ]),
        el('div', null, [
          el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;' }, [
            el('strong', { style: 'font-size:12px;', text: 'Reduced Model X0 (c removed)' }),
            redMeta
          ]),
          svgRed
        ])
      ]),
      el('div', null, [
        el('div', { style: 'font-size:11.5px;color:var(--glm-ink-muted);margin-bottom:4px;', html: '<strong>Extra unexplained error when removing <code>c</code>:</strong> <code>sum(r0.^2) = sum(r.^2) + Extra SS</code>' }),
        varTrack,
        varLegend
      ]),
      svgF,
      proofGrid
    ]);

    var matlab = createMatlabBox('Live MATLAB — Null space, reduced model & F-test');

    root.appendChild(header);
    root.appendChild(el('div', { class: 'glm-body' }, [partA, partB]));
    root.appendChild(matlab.node);

    function getCss(varName) {
      return getComputedStyle(root).getPropertyValue(varName).trim() || '#333';
    }

    function draw3D(d) {
      var ctx = canvas.getContext('2d');
      var W = canvas.width, H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      if (!d.ns.valid) return;

      var cInk = getCss('--glm-ink');
      var cMuted = getCss('--glm-ink-faint');
      var cRule = getCss('--glm-rule-strong');
      var cTask = getCss('--glm-c-task');
      var cBase = getCss('--glm-c-base');
      var cDrift = getCss('--glm-c-drift');
      var cNullSoft = getCss('--glm-c-null-soft');
      var cNull = getCss('--glm-c-null');

      var cy = Math.cos(state.camYaw), sy = Math.sin(state.camYaw);
      var cp = Math.cos(state.camPitch), sp = Math.sin(state.camPitch);
      var scale = 148;
      var cx0 = W * 0.5, cy0 = H * 0.52;

      function proj(v) {
        // Rotate around Z (yaw), then around X (pitch) so Z points up
        var x1 = v[0] * cy - v[1] * sy;
        var y1 = v[0] * sy + v[1] * cy;
        var z1 = v[2];
        var y2 = y1 * sp + z1 * cp;
        var z2 = y1 * cp - z1 * sp;
        var persp = 4.2 / (4.2 - z2 * 0.35);
        return { x: cx0 + x1 * scale * persp, y: cy0 - y2 * scale * persp, depth: z2 };
      }

      // Draw translucent null-space plane spanned by d and e
      var dd = d.ns.d, ee = d.ns.e, cc = d.ns.cUnit;
      var pCorners = [
        [dd[0] + ee[0], dd[1] + ee[1], dd[2] + ee[2]],
        [-dd[0] + ee[0], -dd[1] + ee[1], -dd[2] + ee[2]],
        [-dd[0] - ee[0], -dd[1] - ee[1], -dd[2] - ee[2]],
        [dd[0] - ee[0], dd[1] - ee[1], dd[2] - ee[2]]
      ].map(function (pt) { return proj(scaleVec(pt, 0.92)); });

      ctx.beginPath();
      ctx.moveTo(pCorners[0].x, pCorners[0].y);
      for (var pi = 1; pi < 4; pi++) ctx.lineTo(pCorners[pi].x, pCorners[pi].y);
      ctx.closePath();
      ctx.fillStyle = cNullSoft;
      ctx.fill();
      ctx.strokeStyle = cNull;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Coordinate axes
      var axes = [
        { v: [1.22, 0, 0], label: '\u03B2\u2081', dx: 6, dy: 6 },
        { v: [0, 1.22, 0], label: '\u03B2\u2082', dx: 6, dy: 6 },
        { v: [0, 0, 1.22], label: '\u03B2\u2083', dx: -30, dy: 2 }
      ];
      var o = proj([0, 0, 0]);
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      for (var ai = 0; ai < 3; ai++) {
        var neg = proj(scaleVec(axes[ai].v, -0.85));
        var pos = proj(axes[ai].v);
        ctx.beginPath();
        ctx.moveTo(neg.x, neg.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.strokeStyle = cRule;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = cMuted;
        ctx.fillText(axes[ai].label, pos.x + axes[ai].dx, pos.y + axes[ai].dy);
      }

      // 3D Right-angle square markers between c & d, and c & e
      function drawRightAngle(u, v, color) {
        var sz = 0.22;
        var p1 = proj(scaleVec(u, sz));
        var p2 = proj([u[0] * sz + v[0] * sz, u[1] * sz + v[1] * sz, u[2] * sz + v[2] * sz]);
        var p3 = proj(scaleVec(v, sz));
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      drawRightAngle(cc, dd, cBase);
      drawRightAngle(cc, ee, cDrift);

      // Draw vectors c, d, e (symmetric lines -v to +v as in MATLAB plot3, with bold positive arrow)
      var vecs = [
        { v: dd, color: cBase, label: 'd' },
        { v: ee, color: cDrift, label: 'e' },
        { v: cc, color: cTask, label: 'c' }
      ];
      vecs.sort(function (a, b) { return proj(a.v).depth - proj(b.v).depth; });

      ctx.font = '600 23px "IBM Plex Mono", monospace';
      for (var vi = 0; vi < vecs.length; vi++) {
        var item = vecs[vi];
        var pNeg = proj(scaleVec(item.v, -0.95));
        var pPos = proj(scaleVec(item.v, 1.0));
        // Dashed negative half (like plot3([-c c]))
        ctx.beginPath();
        ctx.moveTo(pNeg.x, pNeg.y);
        ctx.lineTo(o.x, o.y);
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.35;
        ctx.stroke();
        ctx.globalAlpha = 1;
        // Bold positive vector
        ctx.beginPath();
        ctx.moveTo(o.x, o.y);
        ctx.lineTo(pPos.x, pPos.y);
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.stroke();
        // Tip dot
        ctx.beginPath();
        ctx.arc(pPos.x, pPos.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = item.color;
        ctx.fill();
        ctx.fillText(item.label, pPos.x + 9, pPos.y - 6);
      }

      // Origin dot
      ctx.beginPath();
      ctx.arc(o.x, o.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = cInk;
      ctx.fill();
    }

    function drawMiniModel(svg, y, yhat, lineColor, rng) {
      svg.innerHTML = '';
      var W = 295, H = 168;
      var pad = { t: 16, r: 10, b: 22, l: 32 };
      var pW = W - pad.l - pad.r;
      var pH = H - pad.t - pad.b;
      var xScale = function (s) { return pad.l + ((s - 0.5) / 10) * pW; };
      var yScale = function (v) { return pad.t + pH - ((v - rng.min) / (rng.max - rng.min)) * pH; };

      for (var i = 0; i < 10; i++) {
        svg.appendChild(svgEl('rect', {
          x: xScale(i + 0.5), y: pad.t, width: xScale(i + 1.5) - xScale(i + 0.5), height: pH,
          fill: X_BASE[i][1] === 1 ? 'var(--glm-c-task-soft)' : 'var(--glm-c-base-soft)',
          opacity: '0.4'
        }));
      }

      for (var ti = 0; ti < rng.ticks.length; ti++) {
        var ty = yScale(rng.ticks[ti]);
        svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: ty, y2: ty, class: 'glm-grid' }));
        var tl = svgEl('text', { x: pad.l - 5, y: ty + 3, 'text-anchor': 'end', class: 'glm-tick' });
        tl.textContent = fmt(rng.ticks[ti], 0);
        svg.appendChild(tl);
      }
      svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: pad.t + pH, y2: pad.t + pH, class: 'glm-axis' }));
      svg.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: pad.t + pH, class: 'glm-axis' }));

      // Residuals
      for (var r = 0; r < 10; r++) {
        svg.appendChild(svgEl('line', {
          x1: xScale(r + 1), x2: xScale(r + 1),
          y1: yScale(yhat[r]), y2: yScale(y[r]),
          stroke: 'var(--glm-c-resid)', 'stroke-width': '1.9'
        }));
      }

      // Fit line
      var pts = yhat.map(function (v, idx) { return xScale(idx + 1) + ',' + yScale(v); });
      svg.appendChild(svgEl('polyline', {
        points: pts.join(' '), fill: 'none', stroke: lineColor, 'stroke-width': '2.2'
      }));

      // Data points
      for (var k = 0; k < 10; k++) {
        svg.appendChild(svgEl('circle', {
          cx: xScale(k + 1), cy: yScale(y[k]), r: '3.3',
          fill: 'var(--glm-ink)', stroke: 'var(--glm-surface)', 'stroke-width': '1'
        }));
      }
    }

    function render(d, flashKey) {
      if (!d.cValid) return;

      draw3D(d);

      nullExplain.innerHTML =
        'Your contrast <span class="glm-tag glm-tag-task">c = [' + state.contrast.join(' ') + ']</span> points along the direction being tested. ' +
        'The shaded green plane is its <strong>null space</strong> <span class="glm-tag glm-tag-null">null(c)</span>, spanned by two unit vectors ' +
        '<span class="glm-tag glm-tag-base">d</span> and <span class="glm-tag glm-tag-drift">e</span> that are both strictly perpendicular (90&deg;) to <code>c</code>.' +
        '<br><br>Multiplying <code>X0 = X * null(c)</code> strips out <em>only</em> the direction <code>c</code> — creating a reduced model that cannot represent the effect you are testing.';

      dotChecks.innerHTML =
        '<span class="glm-spm-chip">c &middot; d\' = ' + fmt(dot(state.contrast, d.ns.d), 3) + '</span>' +
        '<span class="glm-spm-chip">c &middot; e\' = ' + fmt(dot(state.contrast, d.ns.e), 3) + '</span>' +
        '<span class="glm-spm-chip">d &middot; e\' = ' + fmt(dot(d.ns.d, d.ns.e), 3) + '</span>';

      // Part B mini plots sharing the exact same Y scale
      var allY = d.y.concat(d.fit.yhat).concat(d.fit0.yhat);
      var rng = niceRange(Math.min.apply(null, allY), Math.max.apply(null, allY), 4);
      drawMiniModel(svgFull, d.y, d.fit.yhat, 'var(--glm-c-fit)', rng);
      drawMiniModel(svgRed, d.y, d.fit0.yhat, 'var(--glm-c-null)', rng);

      fullMeta.textContent = 'sum(r\u00B2) = ' + fmt(d.fit.rss, 1) + ' (\u03BD\u2082=' + d.nu2 + ')';
      redMeta.textContent = 'sum(r0\u00B2) = ' + fmt(d.fit0.rss, 1);

      var tot = Math.max(1e-6, d.fit0.rss);
      var pctNoise = (d.fit.rss / tot) * 100;
      var pctEff = (d.ssEffect / tot) * 100;
      segNoise.style.width = pctNoise.toFixed(1) + '%';
      segNoise.textContent = pctNoise > 18 ? 'Noise ' + fmt(d.fit.rss, 1) : '';
      segEffect.style.width = pctEff.toFixed(1) + '%';
      segEffect.textContent = pctEff > 18 ? 'Contrast ' + fmt(d.ssEffect, 1) : '';

      varLegend.innerHTML =
        '<span class="glm-legend-item"><span class="glm-dot" style="background:var(--glm-c-resid)"></span>Unexplained noise v = ' + fmt(d.fit.rss, 1) + ' / ' + d.nu2 + ' = <strong>' + fmt(d.fit.v, 2) + '</strong></span>' +
        '<span class="glm-legend-item"><span class="glm-dot" style="background:var(--glm-c-task)"></span>Effect variance v0 = ' + fmt(d.ssEffect, 1) + ' / ' + d.nu1 + ' = <strong>' + fmt(d.v0, 2) + '</strong></span>';

      var sigF = d.pF < 0.05;
      fBadge.className = 'glm-sig-pill ' + (sigF ? 'glm-sig-yes' : 'glm-sig-no');
      fBadge.textContent = 'F = ' + fmt(d.fStat, 2) + ', p = ' + fmtP(d.pF);

      // F distribution curve
      svgF.innerHTML = '';
      var W = 620, H = 180;
      var pad = { t: 22, r: 22, b: 32, l: 26 };
      var pW = W - pad.l - pad.r;
      var pH = H - pad.t - pad.b;

      var fMax = Math.max(12, Math.min(35, Math.ceil(d.fStat + 3)));
      var xScale = function (fv) { return pad.l + (fv / fMax) * pW; };
      var yCap = 1.15;
      var yScale = function (yv) { return pad.t + pH - (Math.min(yCap, yv) / yCap) * pH; };

      var pts = [];
      var N = 160;
      for (var k = 1; k <= N; k++) {
        var fv = (k / N) * fMax;
        pts.push(xScale(fv).toFixed(1) + ',' + yScale(fPdf(fv, d.nu1, d.nu2)).toFixed(1));
      }

      // Shaded upper tail F >= fStat
      var fStart = Math.max(0.05, Math.min(fMax, d.fStat));
      var tailPts = [xScale(fStart).toFixed(1) + ',' + yScale(0).toFixed(1)];
      for (var s = 0; s <= 70; s++) {
        var fs = fStart + (s / 70) * (fMax - fStart);
        tailPts.push(xScale(fs).toFixed(1) + ',' + yScale(fPdf(fs, d.nu1, d.nu2)).toFixed(1));
      }
      tailPts.push(xScale(fMax).toFixed(1) + ',' + yScale(0).toFixed(1));
      svgF.appendChild(svgEl('polygon', {
        points: tailPts.join(' '), fill: 'var(--glm-c-task)', opacity: '0.28'
      }));

      svgF.appendChild(svgEl('polyline', {
        points: pts.join(' '), fill: 'none', stroke: 'var(--glm-ink)', 'stroke-width': '1.8'
      }));
      svgF.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: yScale(0), y2: yScale(0), class: 'glm-axis' }));
      svgF.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: yScale(0), class: 'glm-axis' }));

      var fStep = fMax <= 14 ? 2 : 5;
      for (var fk = 0; fk <= fMax; fk += fStep) {
        var fl = svgEl('text', { x: xScale(fk), y: yScale(0) + 15, 'text-anchor': 'middle', class: 'glm-tick' });
        fl.textContent = String(fk);
        svgF.appendChild(fl);
      }
      var axF = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'glm-axis-label' });
      axF.textContent = 'F-statistic (F distribution, df = [' + d.nu1 + ', ' + d.nu2 + '])';
      svgF.appendChild(axF);

      var fc = fCrit(0.05, d.nu1, d.nu2);
      if (fc < fMax) {
        var xf = xScale(fc);
        svgF.appendChild(svgEl('line', {
          x1: xf, x2: xf, y1: pad.t + 16, y2: yScale(0),
          stroke: 'var(--glm-ink-faint)', 'stroke-width': '1.2', 'stroke-dasharray': '3 3'
        }));
        var fcl = svgEl('text', { x: xf + 4, y: pad.t + 26, 'text-anchor': 'start', class: 'glm-tick' });
        fcl.textContent = 'p=0.05 (F=' + fmt(fc, 2) + ')';
        svgF.appendChild(fcl);
      }

      var clampedF = Math.min(fMax - 0.2, d.fStat);
      var xObsF = xScale(clampedF);
      svgF.appendChild(svgEl('line', {
        x1: xObsF, x2: xObsF, y1: pad.t, y2: yScale(0),
        stroke: 'var(--glm-c-fit)', 'stroke-width': '2.2'
      }));
      var obsFLbl = svgEl('text', {
        x: xObsF, y: pad.t - 6,
        'text-anchor': clampedF > fMax * 0.72 ? 'end' : 'middle',
        class: 'glm-mono-label'
      });
      obsFLbl.style.fill = 'var(--glm-c-fit)';
      obsFLbl.textContent = 'Observed F = ' + fmt(d.fStat, 2) + (d.fStat > fMax ? ' (off-scale)' : '');
      svgF.appendChild(obsFLbl);

      // Side-by-side proof card: t^2 == F and 1-tailed vs 2-tailed p-value
      var negNote = d.tStat < 0
        ? '<span style="color:var(--glm-c-task);font-weight:600;">Notice!</span> Because <code>t &lt; 0</code>, the one-sided t-test gives a large p-value (<code>' + fmtP(d.pT) + '</code>), whereas the two-sided F-test still detects the difference (<code>p = ' + fmtP(d.pF) + '</code>)!'
        : 'Because <code>t &gt; 0</code>, the F p-value (<code>' + fmtP(d.pF) + '</code>) is exactly <strong>2 &times;</strong> the one-sided t p-value (<code>' + fmtP(d.pT) + '</code>). Try clicking <strong>Flip Task &lt; Baseline</strong> above!';

      proofGrid.innerHTML =
        '<div class="glm-proof-card">' +
          '<h4>Exact Link: F = t\u00B2 (for 1-row contrast)</h4>' +
          '<div style="font-family:var(--glm-font-mono);font-size:12.5px;line-height:1.6;">' +
            't = <strong>' + fmt(d.tStat, 3) + '</strong> &nbsp;&rarr;&nbsp; t\u00B2 = <strong>' + fmt(d.tStat * d.tStat, 3) + '</strong><br>' +
            'F = v0 / v = <strong>' + fmt(d.fStat, 3) + '</strong>' +
          '</div>' +
        '</div>' +
        '<div class="glm-proof-card">' +
          '<h4>One-Tailed t vs. Two-Tailed F</h4>' +
          '<div style="font-size:12px;line-height:1.45;color:var(--glm-ink-muted);">' + negNote + '</div>' +
        '</div>';

      matlab.setLines([
        { text: 'X0 = X * null(c);                            % Reduced design matrix (' + d.fit0.rank + ' cols)', tag: 'contrast' },
        { text: 'nu = [rank(X)-rank(X0), size(X,1)-rank(X)];  % = [' + d.nu1 + ', ' + d.nu2 + ']', tag: 'contrast' },
        { text: 'r0 = y - X0*(X0\\y);                          % Reduced residuals (SS = ' + fmt(d.fit0.rss, 2) + ')', tag: 'flip' },
        { text: 'v0 = (sum(r0.^2) - sum(r.^2)) / nu(1);       % Effect variance = ' + fmt(d.v0, 2), tag: 'flip' },
        { text: 'F  = v0 / v                                  % = ' + fmt(d.fStat, 3) + ' (equals t^2)', tag: 'flip' },
        { text: 'p  = 1 - spm_Fcdf(F, nu)                     % = ' + fmtP(d.pF) + ' (two-sided)', tag: 'flip' }
      ], flashKey);
    }

    // Re-draw 3D canvas when MkDocs Material switches between light & dark mode
    var themeObs = new MutationObserver(function () { draw3D(computeDerived()); });
    themeObs.observe(document.body, { attributes: true, attributeFilter: ['data-md-color-scheme', 'class'] });

    subscribe(render);
    render(computeDerived());
  }

  /* ------------------------------------------------------------------------
     9. Bootstrap & MkDocs Material Instant-Navigation Support
     ------------------------------------------------------------------------ */
  var WIDGETS = {
    'design-matrix': mountDesignMatrix,
    'estimation': mountEstimation,
    'plotting': mountPlotting,
    't-test': mountTTest,
    'f-test': mountFTest
  };

  function mountAll() {
    var nodes = document.querySelectorAll('[data-glm-widget]');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.dataset.glmMounted === 'true') continue;
      var kind = node.dataset.glmWidget;
      var fn = WIDGETS[kind];
      if (fn) {
        node.dataset.glmMounted = 'true';
        node.innerHTML = '';
        fn(node);
      }
    }
  }

  window.__GLM_LAB_MOUNT__ = mountAll;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountAll);
  } else {
    mountAll();
  }

  // MkDocs Material navigation.instant compatibility
  if (typeof window.document$ !== 'undefined' && window.document$.subscribe) {
    window.document$.subscribe(function () {
      mountAll();
    });
  }
})();
