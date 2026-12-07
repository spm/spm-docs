/* ==========================================================================
   Statistical Parametric Mapping (fMRI Stats) — Interactive Widgets (6 Figs)
   Zero external dependencies. Compatible with Material for MkDocs (light/dark,
   standard and instant navigation) and standalone local preview.
   ========================================================================== */
(function () {
  'use strict';

  if (window.__STATS_LAB_LOADED__) {
    if (typeof window.__STATS_LAB_MOUNT__ === 'function') window.__STATS_LAB_MOUNT__();
    return;
  }
  window.__STATS_LAB_LOADED__ = true;

  /* ------------------------------------------------------------------------
     1. Exact Math, Linear Algebra & Special Statistical Functions
     ------------------------------------------------------------------------ */
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function fmt(v, d) {
    if (d === undefined) d = 2;
    if (!isFinite(v)) return '—';
    var s = v.toFixed(d);
    if (d === 0) return s === '-0' ? '0' : s;
    return s === '-0.' + '0'.repeat(d) ? (0).toFixed(d) : s;
  }

  function fmtP(p) {
    if (!isFinite(p)) return '—';
    if (p < 0.0001) return '< 0.0001';
    return p.toFixed(4);
  }

  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeRandn(seed) {
    var rng = makeRng(seed);
    return function () {
      var u = Math.max(1e-9, rng());
      var v = rng();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
  }

  function logGamma(z) {
    var g = 7;
    var p = [
      0.99999999999980993, 676.5203681218851, -1259.1392167224028,
      771.32342877765313, -176.61502916214059, 12.507343278686905,
      -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
    ];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    z -= 1;
    var x = p[0];
    for (var i = 1; i < g + 2; i++) x += p[i] / (z + i);
    var t = z + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function betacf(a, b, x) {
    var MAXIT = 200, EPS = 3e-12, FPMIN = 1e-30;
    var qab = a + b, qap = a + 1, qam = a - 1;
    var c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    var h = d;
    for (var m = 1; m <= MAXIT; m++) {
      var m2 = 2 * m;
      var aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      var del = d * c; h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }

  function betaInc(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
    return 1 - bt * betacf(b, a, 1 - x) / b;
  }

  function tCdf(t, nu) {
    var x = nu / (nu + t * t);
    var ib = 0.5 * betaInc(nu / 2, 0.5, x);
    return t >= 0 ? 1 - ib : ib;
  }

  function tUpperP(t, nu) { return tCdf(-t, nu); }

  function fUpperP(f, d1, d2) {
    if (f <= 0) return 1;
    return betaInc(d2 / 2, d1 / 2, d2 / (d1 * f + d2));
  }

  // Standard normal survival function 1 - Phi(z), via a Chebyshev erfc approximation
  // (Numerical Recipes erfcc) that stays accurate in the far tail, where tiny p-values live
  function normUpperP(z) {
    var x = Math.abs(z) / Math.SQRT2;
    var t = 1 / (1 + 0.5 * x);
    var erfc = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return z >= 0 ? 0.5 * erfc : 1 - 0.5 * erfc;
  }

  function normInvUpper(alpha) {
    var lo = -8, hi = 38;
    for (var i = 0; i < 80; i++) {
      var mid = 0.5 * (lo + hi);
      if (normUpperP(mid) > alpha) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  // Exact 2D Random Field Theory FWE threshold for a Z-field:
  // Expected Euler Characteristic E[chi] = R2 * (4*ln(2) / (2*pi)^(3/2)) * u * exp(-u^2/2) + (1 - Phi(u))
  function rft2dExpectedEC(u, resels) {
    var rho2 = (4 * Math.log(2)) / Math.pow(2 * Math.PI, 1.5);
    return resels * rho2 * u * Math.exp(-0.5 * u * u) + normUpperP(u);
  }

  function rft2dThreshold(alpha, nVoxels, fwhmPx) {
    var bonf = normInvUpper(alpha / Math.max(1, nVoxels));
    if (fwhmPx < 0.8) return bonf;
    var resels = nVoxels / (fwhmPx * fwhmPx);
    // Solve E[chi](u) = alpha on u >= 1.64 (monotone decreasing for u >= 1)
    var lo = 1.64, hi = Math.max(bonf + 0.5, 6.5);
    if (rft2dExpectedEC(lo, resels) <= alpha) return lo;
    for (var i = 0; i < 60; i++) {
      var mid = 0.5 * (lo + hi);
      if (rft2dExpectedEC(mid, resels) > alpha) lo = mid; else hi = mid;
    }
    // SPM takes min(RFT, Bonferroni) so RFT is never harsher than Bonferroni at tiny FWHM
    return Math.min(bonf, 0.5 * (lo + hi));
  }

  // Canonical SPM double-gamma HRF: g(t; a1, b1) - (1/6)*g(t; a2, b2)
  function gammaPdf(t, a, b) {
    if (t <= 0) return 0;
    return Math.exp(a * Math.log(b) + (a - 1) * Math.log(t) - b * t - logGamma(a));
  }

  function spmHrf(t, peakDelay) {
    if (t <= 0) return 0;
    var a1 = (peakDelay === undefined ? 6 : peakDelay); // peak at (a1 - 1) sec => ~5s for a1=6
    var a2 = a1 + 10;
    var v = gammaPdf(t, a1, 1) - (1 / 6) * gammaPdf(t, a2, 1);
    return v;
  }

  // Normalized canonical HRF array on time grid tGrid (seconds)
  function makeHrfArray(tGrid, peakDelay) {
    var raw = tGrid.map(function (t) { return spmHrf(t, peakDelay); });
    var mx = Math.max.apply(null, raw) || 1;
    return raw.map(function (v) { return v / mx; });
  }

  // General small-matrix OLS fit (X: n x p array of rows, y: length n)
  function invMat(M) {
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
      if (Math.abs(A[piv][col]) < 1e-11) return null;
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
    var n = X.length, p = X[0].length;
    var XtX = [];
    var Xty = [];
    for (var i = 0; i < p; i++) {
      var row = [];
      var sy = 0;
      for (var k = 0; k < n; k++) sy += X[k][i] * y[k];
      Xty.push(sy);
      for (var j = 0; j < p; j++) {
        var s = 0;
        for (var k2 = 0; k2 < n; k2++) s += X[k2][i] * X[k2][j];
        row.push(s + (i === j ? 1e-9 : 0));
      }
      XtX.push(row);
    }
    var XtXinv = invMat(XtX);
    var beta = [];
    for (var b = 0; b < p; b++) {
      var sb = 0;
      for (var j2 = 0; j2 < p; j2++) sb += XtXinv[b][j2] * Xty[j2];
      beta.push(sb);
    }
    var yhat = [], r = [], rss = 0;
    for (var t = 0; t < n; t++) {
      var yh = 0;
      for (var c = 0; c < p; c++) yh += X[t][c] * beta[c];
      yhat.push(yh);
      var ri = y[t] - yh;
      r.push(ri);
      rss += ri * ri;
    }
    var nu = Math.max(1, n - p);
    var v = rss / nu;
    return { beta: beta, yhat: yhat, r: r, rss: rss, nu: nu, v: v, XtXinv: XtXinv };
  }

  /* ------------------------------------------------------------------------
     2. UI, SVG & MATLAB Code Helpers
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
        if (Object.prototype.hasOwnProperty.call(attrs, k)) node.setAttribute(k, attrs[k]);
      }
    }
    return node;
  }

  function highlightMatlabLine(line) {
    var cmIdx = line.indexOf('%');
    var code = cmIdx >= 0 ? line.slice(0, cmIdx) : line;
    var cm = cmIdx >= 0 ? line.slice(cmIdx) : '';
    var esc = function (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    // Split off quoted strings (a quote straight after a name, ')', ']', '}', '.' or a quote is a transpose)
    var parts = [], buf = '', inStr = false;
    for (var ci = 0; ci < code.length; ci++) {
      var ch = code.charAt(ci);
      if (ch === "'") {
        if (inStr) { buf += ch; parts.push(buf); buf = ''; inStr = false; continue; }
        var prev = ci > 0 ? code.charAt(ci - 1) : ' ';
        if (!/[A-Za-z0-9_)\]}.']/.test(prev)) { parts.push(buf); buf = ch; inStr = true; continue; }
      }
      buf += ch;
    }
    parts.push(buf);
    if (parts.length % 2 === 0) parts.push('');
    var out = parts.map(function (part, i) {
      if (i % 2 === 1) return '<span class="tok-str">' + esc(part) + '</span>';
      return esc(part)
        .replace(/\b(spm_hrf|spm_dctmtx|spm_Tcdf|spm_Fcdf|spm_invNcdf|spm_uc|spm_conv|spm_get_data|spm_jobman|spm_select|spm_vol|conv|gradient|ones|zeros|eye|pinv|sqrt|mean|std|sum|size|rank|load|plot|figure|numel|round|for|end)\b/g, '<span class="tok-kw">$1</span>')
        .replace(/(-?\b\d+(?:\.\d+)?(?:e-?\d+)?\b)/g, '<span class="tok-num">$1</span>');
    }).join('');
    if (cm) out += '<span class="tok-cm">' + esc(cm) + '</span>';
    return out;
  }

  function createMatlabBox(titleText) {
    var copyBtn = el('button', { class: 'stats-btn stats-btn-sm', type: 'button', text: 'Copy MATLAB' });
    var pre = el('pre', { class: 'stats-matlab-code' });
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

    var wrap = el('div', { class: 'stats-matlab' }, [
      el('div', { class: 'stats-matlab-head' }, [
        el('div', { class: 'stats-matlab-title' }, [
          el('span', { class: 'stats-live-dot' }),
          el('span', { text: titleText })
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
          return '<span class="stats-code-line' + (flash ? ' is-flash' : '') + '">' + highlightMatlabLine(txt) + '</span>';
        }).join('');
      }
    };
  }

  function makeSlider(labelHtml, colorVar, min, max, step, initVal, unit, onChange) {
    var valSpan = el('span', { class: 'stats-control-val' });
    var inp = el('input', {
      class: 'stats-range', type: 'range',
      min: String(min), max: String(max), step: String(step), value: String(initVal),
      style: '--s-thumb:' + colorVar
    });
    var dec = step < 0.1 ? 2 : step < 1 ? 1 : 0;
    function setVal(v) {
      inp.value = String(v);
      valSpan.textContent = fmt(v, dec) + (unit || '');
    }
    setVal(initVal);
    inp.addEventListener('input', function () {
      var v = parseFloat(inp.value);
      valSpan.textContent = fmt(v, dec) + (unit || '');
      onChange(v);
    });
    var box = el('div', { class: 'stats-control' }, [
      el('div', { class: 'stats-control-head' }, [
        el('span', { class: 'stats-control-label', html: labelHtml }),
        valSpan
      ]),
      inp
    ]);
    return { node: box, setVal: setVal, input: inp };
  }

  function observeTheme(cb) {
    var obs = new MutationObserver(cb);
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-md-color-scheme', 'class'] });
  }

  /* ------------------------------------------------------------------------
     3. FIGURE 1: What Does Convolving with the HRF Actually Mean?
     ------------------------------------------------------------------------ */
  function mountHrfConv(root) {
    var TMAX = 60; // 60 seconds timeline, 0.5 s resolution (121 samples)
    var DT = 0.5;
    var N = Math.round(TMAX / DT) + 1;
    var mode = 'events'; // 'single' | 'events' | 'block'
    var peakDelay = 6.0; // SPM a1=6 => peaks at 5.0 s
    var showEchoes = true;
    var customEvents = [6, 14, 19, 34, 42]; // seconds

    var btnSingle = el('button', { class: 'stats-btn stats-btn-sm', type: 'button', text: 'Single stimulus' });
    var btnEvents = el('button', { class: 'stats-btn stats-btn-sm is-active', type: 'button', text: 'Event-related' });
    var btnBlock = el('button', { class: 'stats-btn stats-btn-sm', type: 'button', text: 'Block design' });

    function setMode(m) {
      mode = m;
      btnSingle.classList.toggle('is-active', m === 'single');
      btnEvents.classList.toggle('is-active', m === 'events');
      btnBlock.classList.toggle('is-active', m === 'block');
      render('mode');
    }
    btnSingle.addEventListener('click', function () { setMode('single'); });
    btnEvents.addEventListener('click', function () { setMode('events'); });
    btnBlock.addEventListener('click', function () { setMode('block'); });

    var header = el('div', { class: 'stats-header' }, [
      el('div', { class: 'stats-header-text' }, [
        el('div', { class: 'stats-kicker', text: 'Interactive Figure 1 · Haemodynamic Response & Convolution' }),
        el('h3', { class: 'stats-title', text: 'What Does “Convolving with the HRF” Actually Mean?' }),
        el('p', {
          class: 'stats-subtitle',
          text: 'Blood flow lags behind neural firing by ~5 seconds. Convolution simply drops a delayed HRF wave at every stimulus moment and adds all the overlapping waves together. Click anywhere on the timeline to add or remove a stimulus.'
        })
      ]),
      el('div', { class: 'stats-header-actions' }, [btnSingle, btnEvents, btnBlock])
    ]);

    var sPeak = makeSlider('<span class="stats-dot" style="background:var(--s-c-verm)"></span>HRF time to peak', 'var(--s-c-verm)', 3.5, 7.5, 0.5, 5.0, ' s', function (v) {
      peakDelay = v + 1.0; // Gamma mode = a1 - 1
      render('peak');
    });

    var echoCheck = el('input', { type: 'checkbox', checked: true });
    echoCheck.addEventListener('change', function () { showEchoes = echoCheck.checked; render('echo'); });

    var svg = svgEl('svg', { class: 'stats-svg', viewBox: '0 0 620 265', style: 'cursor:pointer;' });
    var panel = el('div', { class: 'stats-panel' }, [
      el('div', { class: 'stats-panel-title' }, [
        el('span', { text: 'Stimulus Train → Individual HRF Echoes → Predicted BOLD Regressor' }),
        el('label', { class: 'stats-toggle' }, [echoCheck, 'Show individual HRF echoes'])
      ]),
      svg,
      el('div', { class: 'stats-legend' }, [
        el('span', { class: 'stats-legend-item' }, [el('span', { class: 'stats-legend-line', style: 'background:var(--s-c-ochre)' }), 'Stimulus input']),
        el('span', { class: 'stats-legend-item' }, [el('span', { class: 'stats-legend-line', style: 'background:var(--s-c-teal)' }), 'Each event’s HRF echo']),
        el('span', { class: 'stats-legend-item' }, [el('span', { class: 'stats-legend-line', style: 'background:var(--s-c-verm)' }), 'Convolved regressor (sum)'])
      ])
    ]);

    var callout = el('div', { class: 'stats-callout' }, [
      el('span', { class: 'stats-callout-label', text: 'Try this' }),
      el('p', {
        html: 'In <strong>Event-related</strong> mode, click around <code>t = 16 s</code> to place two stimuli close together &mdash; notice how their delayed HRF waves overlap and pile up higher! Then switch to <strong>Block design</strong> to see why a square on/off boxcar becomes a smooth, delayed plateau with a post-stimulus undershoot.'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB / SPM — Convolving stimuli with the canonical HRF');

    svg.addEventListener('click', function (e) {
      var rect = svg.getBoundingClientRect();
      var xSvg = ((e.clientX - rect.left) / rect.width) * 620;
      var tClick = clamp(Math.round(((xSvg - 42) / (620 - 42 - 16)) * TMAX), 1, TMAX - 4);
      if (mode !== 'events') {
        mode = 'events';
        btnSingle.classList.remove('is-active');
        btnBlock.classList.remove('is-active');
        btnEvents.classList.add('is-active');
      }
      // Toggle nearby event or add new one
      var existing = -1;
      for (var i = 0; i < customEvents.length; i++) {
        if (Math.abs(customEvents[i] - tClick) <= 1.5) { existing = i; break; }
      }
      if (existing >= 0 && customEvents.length > 1) customEvents.splice(existing, 1);
      else if (existing < 0) customEvents.push(tClick);
      customEvents.sort(function (a, b) { return a - b; });
      render('stim');
    });

    function render(flashTag) {
      var stim = new Float32Array(N);
      var impulses = [];
      if (mode === 'single') {
        impulses = [8];
        stim[Math.round(8 / DT)] = 1;
      } else if (mode === 'events') {
        impulses = customEvents.slice();
        for (var ei = 0; ei < impulses.length; ei++) stim[Math.round(impulses[ei] / DT)] = 1;
      } else {
        // Block design: ON during 8-22s and 34-48s
        for (var bi = 0; bi < N; bi++) {
          var tb = bi * DT;
          if ((tb >= 8 && tb <= 22) || (tb >= 34 && tb <= 48)) stim[bi] = 1;
        }
        // Sample representative echo positions inside blocks for visual intuition
        impulses = [8, 12, 16, 20, 34, 38, 42, 46];
      }

      // Compute canonical HRF kernel (0..28 s)
      var hLen = Math.round(28 / DT) + 1;
      var hGrid = [];
      for (var hi = 0; hi < hLen; hi++) hGrid.push(hi * DT);
      var hrf = makeHrfArray(hGrid, peakDelay);

      // Exact discrete convolution
      var bold = new Float32Array(N);
      for (var i = 0; i < N; i++) {
        if (stim[i] === 0) continue;
        for (var k = 0; k < hLen && i + k < N; k++) {
          bold[i + k] += stim[i] * hrf[k] * (mode === 'block' ? 0.14 : 1.0);
        }
      }
      var maxB = 1.25;
      for (var m = 0; m < N; m++) if (bold[m] > maxB) maxB = bold[m];
      var minB = -0.35;
      for (var m2 = 0; m2 < N; m2++) if (bold[m2] < minB) minB = bold[m2];

      svg.innerHTML = '';
      var W = 620, H = 265;
      var pad = { l: 42, r: 16 };
      var pW = W - pad.l - pad.r;
      var xS = function (tSec) { return pad.l + (tSec / TMAX) * pW; };

      // Top lane: Stimulus timeline (y = 14..68)
      var sTop = 14, sBot = 68;
      svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: sBot, y2: sBot, class: 'stats-axis' }));
      var sLbl = svgEl('text', { x: pad.l + 4, y: sTop + 9, class: 'stats-mono-label' });
      sLbl.style.fill = 'var(--s-c-ochre)';
      sLbl.textContent = mode === 'block' ? 'Stimulus boxcar (ON / OFF)' : 'Neural stimuli (click timeline to add/remove)';
      svg.appendChild(sLbl);

      if (mode === 'block') {
        var bPts = [];
        for (var p = 0; p < N; p++) {
          bPts.push(xS(p * DT).toFixed(1) + ',' + (sBot - stim[p] * 36).toFixed(1));
        }
        svg.appendChild(svgEl('polyline', {
          points: bPts.join(' '), fill: 'none', stroke: 'var(--s-c-ochre)', 'stroke-width': '2'
        }));
      } else {
        for (var si = 0; si < impulses.length; si++) {
          var sx = xS(impulses[si]);
          svg.appendChild(svgEl('line', {
            x1: sx, x2: sx, y1: sBot, y2: sBot - 36,
            stroke: 'var(--s-c-ochre)', 'stroke-width': '2.4'
          }));
          svg.appendChild(svgEl('circle', { cx: sx, cy: sBot - 36, r: '3.2', fill: 'var(--s-c-ochre)' }));
        }
      }

      // Bottom lane: Convolved BOLD response (y = 92..232)
      var bTop = 92, bBot = 232, bH = bBot - bTop;
      var yS = function (v) { return bBot - ((v - minB) / (maxB * 1.08 - minB)) * bH; };

      svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: yS(0), y2: yS(0), class: 'stats-axis' }));
      svg.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: bTop, y2: bBot, class: 'stats-axis' }));
      var zeroLbl = svgEl('text', { x: pad.l - 6, y: yS(0) + 3, 'text-anchor': 'end', class: 'stats-tick' });
      zeroLbl.textContent = '0'; svg.appendChild(zeroLbl);

      // Individual HRF echoes (when checked)
      if (showEchoes) {
        var echoScale = mode === 'block' ? 0.55 : 1.0;
        for (var eIdx = 0; eIdx < impulses.length; eIdx++) {
          var t0 = impulses[eIdx];
          var ePts = [];
          for (var ek = 0; ek < hLen; ek++) {
            var te = t0 + ek * DT;
            if (te > TMAX) break;
            ePts.push(xS(te).toFixed(1) + ',' + yS(hrf[ek] * echoScale).toFixed(1));
          }
          svg.appendChild(svgEl('polyline', {
            points: ePts.join(' '), fill: 'none', stroke: 'var(--s-c-teal)',
            'stroke-width': '1.3', 'stroke-dasharray': '3 2', opacity: '0.7'
          }));
        }
      }

      // Summed convolved BOLD regressor
      var cPts = [];
      for (var ci = 0; ci < N; ci++) cPts.push(xS(ci * DT).toFixed(1) + ',' + yS(bold[ci]).toFixed(1));
      svg.appendChild(svgEl('polyline', {
        points: cPts.join(' '), fill: 'none', stroke: 'var(--s-c-verm)', 'stroke-width': '2.4'
      }));

      // Time axis ticks
      for (var tk = 0; tk <= TMAX; tk += 10) {
        var tl = svgEl('text', { x: xS(tk), y: bBot + 15, 'text-anchor': 'middle', class: 'stats-tick' });
        tl.textContent = tk + ' s'; svg.appendChild(tl);
      }
      var axLbl = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'stats-axis-label' });
      axLbl.textContent = 'Time (seconds)'; svg.appendChild(axLbl);

      var peakSec = peakDelay - 1.0;
      var codeLines = [
        { text: 'dt   = 0.5;                                % time step (seconds)', tag: 'init' },
        { text: 't    = (0:dt:' + TMAX + ')\';                         % a ' + TMAX + '-second timeline', tag: 'init' },
        { text: 'hrf  = spm_hrf(dt, [' + fmt(peakDelay, 1) + ' ' + fmt(peakDelay + 10, 1) + ' 1 1 6 0 32]);  % HRF that peaks ~' + fmt(peakSec, 1) + ' s after a stimulus', tag: 'peak' }
      ];
      if (mode === 'block') {
        codeLines.push({ text: 'stim = double((t >= 8 & t <= 22) | (t >= 34 & t <= 48));  % two blocks of stimulation', tag: 'mode' });
      } else {
        codeLines.push({ text: 'onsets = [' + impulses.join(' ') + '];' + (mode === 'single' ? '                                % one stimulus at 8 s' : '                    % stimulus times (s)'), tag: mode === 'single' ? 'mode' : 'stim' });
        codeLines.push({ text: 'stim = zeros(size(t));  stim(round(onsets/dt) + 1) = 1;   % a spike at each stimulus', tag: 'stim' });
      }
      codeLines.push({ text: 'x    = conv(stim, hrf);  x = x(1:numel(stim));  % add up one HRF per stimulus', tag: 'mode' });
      codeLines.push({ text: "figure; plot(t, stim, t, x/max(x)); xlabel('Time (s)'); legend('stimuli', 'predicted BOLD')", tag: 'plot' });
      matlab.setLines(codeLines, flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'stats-body' }, [
      el('div', { class: 'stats-controls' }, [sPeak.node]),
      panel,
      callout
    ]));
    root.appendChild(matlab.node);
    render(null);
  }

  /* ------------------------------------------------------------------------
     4. FIGURE 2: HRF + Temporal Derivative (Modelling Early/Late Peaks)
     ------------------------------------------------------------------------ */
  function mountHrfDeriv(root) {
    var TMAX = 24, DT = 0.25;
    var N = Math.round(TMAX / DT) + 1;
    var tGrid = [];
    for (var i = 0; i < N; i++) tGrid.push(i * DT);

    var hrf = makeHrfArray(tGrid, 6.0);
    // Numerical temporal derivative dHRF/dt (normalized cleanly)
    var dhrf = [];
    for (var k = 0; k < N; k++) {
      var prev = k > 0 ? hrf[k - 1] : 0;
      var next = k < N - 1 ? hrf[k + 1] : hrf[k];
      dhrf.push((next - prev) / (2 * DT));
    }
    var maxD = Math.max.apply(null, dhrf.map(Math.abs)) || 1;
    dhrf = dhrf.map(function (v) { return v / maxD; });

    var shiftSec = 1.2;    // True brain latency shift (-1.5 = early, +1.5 = late)
    var includeDeriv = true;

    var btnOff = el('button', { class: 'stats-btn stats-btn-sm', type: 'button', text: 'HRF only' });
    var btnOn = el('button', { class: 'stats-btn stats-btn-sm is-active', type: 'button', text: 'HRF + Temporal Derivative' });

    function setDeriv(on) {
      includeDeriv = on;
      btnOn.classList.toggle('is-active', on);
      btnOff.classList.toggle('is-active', !on);
      render('toggle');
    }
    btnOff.addEventListener('click', function () { setDeriv(false); });
    btnOn.addEventListener('click', function () { setDeriv(true); });

    var header = el('div', { class: 'stats-header' }, [
      el('div', { class: 'stats-header-text' }, [
        el('div', { class: 'stats-kicker', text: 'Interactive Figure 2 · Flexible Haemodynamic Basis' }),
        el('h3', { class: 'stats-title', text: 'How Adding the Temporal Derivative Captures Early or Late BOLD Peaks' }),
        el('p', {
          class: 'stats-subtitle',
          text: 'The haemodynamic response peaks slightly earlier or later across brain regions and people. Adding the slope (derivative) of the HRF lets a linear model slide the fitted peak left or right.'
        })
      ]),
      el('div', { class: 'stats-header-actions' }, [btnOff, btnOn])
    ]);

    var sLat = makeSlider('<span class="stats-dot" style="background:var(--s-ink)"></span>True brain peak shift (\u2212 early / + late)', 'var(--s-ink)', -1.5, 1.5, 0.1, shiftSec, ' s', function (v) {
      shiftSec = v;
      render('shift');
    });

    var svg = svgEl('svg', { class: 'stats-svg', viewBox: '0 0 620 225' });
    var errPill = el('span', { class: 'stats-pill' });

    var panel = el('div', { class: 'stats-panel' }, [
      el('div', { class: 'stats-panel-title' }, [
        el('span', { text: 'True Shifted BOLD Response vs. Linear Model Fit' }),
        errPill
      ]),
      svg,
      el('div', { class: 'stats-legend' }, [
        el('span', { class: 'stats-legend-item' }, [el('span', { class: 'stats-legend-line', style: 'background:var(--s-ink)' }), 'True brain response']),
        el('span', { class: 'stats-legend-item' }, [el('span', { class: 'stats-legend-line', style: 'background:var(--s-c-verm)' }), 'Canonical HRF']),
        el('span', { class: 'stats-legend-item' }, [el('span', { class: 'stats-legend-line', style: 'background:var(--s-c-teal)' }), 'Weighted derivative \u03B2\u2082\u00B7dHRF/dt']),
        el('span', { class: 'stats-legend-item' }, [el('span', { class: 'stats-legend-line', style: 'background:var(--s-c-cobalt)' }), 'Combined model fit'])
      ])
    ]);

    var callout = el('div', { class: 'stats-callout' }, [
      el('span', { class: 'stats-callout-label', text: 'Try this' }),
      el('p', {
        html: 'Drag <strong>True brain peak shift</strong> to <code>+1.2 s</code> (late response) and toggle between <strong>HRF only</strong> and <strong>HRF + Temporal Derivative</strong>. Notice how a <em>negative</em> derivative weight pulls down the rising edge and lifts the falling edge, shifting the whole curve right!'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB — Fitting HRF + temporal derivative');

    function render(flashTag) {
      // Observed shifted BOLD response
      var yTrue = tGrid.map(function (t) { return spmHrf(t - shiftSec, 6.0); });
      var yMx = Math.max.apply(null, yTrue) || 1;
      yTrue = yTrue.map(function (v) { return v / yMx; });

      var X = tGrid.map(function (_, idx) { return includeDeriv ? [hrf[idx], dhrf[idx]] : [hrf[idx]]; });
      var fit = olsFit(X, yTrue);
      var b1 = fit.beta[0];
      var b2 = includeDeriv ? fit.beta[1] : 0;
      var r2 = 1 - fit.rss / yTrue.reduce(function (acc, v) { return acc + v * v; }, 1e-9);

      errPill.className = 'stats-pill ' + (r2 > 0.94 ? 'stats-pill-ok' : 'stats-pill-warn');
      errPill.textContent = 'Variance explained R\u00B2 = ' + fmt(r2 * 100, 1) + '%';

      svg.innerHTML = '';
      var W = 620, H = 225, pad = { t: 16, r: 16, b: 30, l: 38 };
      var pW = W - pad.l - pad.r, pH = H - pad.t - pad.b;
      var xS = function (t) { return pad.l + (t / TMAX) * pW; };
      var yS = function (v) { return pad.t + pH - ((v + 0.55) / 1.75) * pH; };

      svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: yS(0), y2: yS(0), class: 'stats-axis' }));
      svg.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: pad.t + pH, class: 'stats-axis' }));

      // Reference canonical HRF (dashed vermilion)
      var hPts = tGrid.map(function (t, i) { return xS(t).toFixed(1) + ',' + yS(b1 * hrf[i]).toFixed(1); });
      svg.appendChild(svgEl('polyline', {
        points: hPts.join(' '), fill: 'none', stroke: 'var(--s-c-verm)', 'stroke-width': '1.6', 'stroke-dasharray': '4 3', opacity: '0.8'
      }));

      // Weighted derivative (teal) when enabled
      if (includeDeriv) {
        var dPts = tGrid.map(function (t, i) { return xS(t).toFixed(1) + ',' + yS(b2 * dhrf[i]).toFixed(1); });
        svg.appendChild(svgEl('polyline', {
          points: dPts.join(' '), fill: 'none', stroke: 'var(--s-c-teal)', 'stroke-width': '1.8', opacity: '0.85'
        }));
      }

      // True shifted response (thick ink)
      var tPts = tGrid.map(function (t, i) { return xS(t).toFixed(1) + ',' + yS(yTrue[i]).toFixed(1); });
      svg.appendChild(svgEl('polyline', {
        points: tPts.join(' '), fill: 'none', stroke: 'var(--s-ink)', 'stroke-width': '2.6', opacity: '0.88'
      }));

      // Fitted model (cobalt)
      var fPts = tGrid.map(function (t, i) { return xS(t).toFixed(1) + ',' + yS(fit.yhat[i]).toFixed(1); });
      svg.appendChild(svgEl('polyline', {
        points: fPts.join(' '), fill: 'none', stroke: 'var(--s-c-cobalt)', 'stroke-width': '2.3', 'stroke-dasharray': '7 3'
      }));

      for (var tk = 0; tk <= TMAX; tk += 4) {
        var tl = svgEl('text', { x: xS(tk), y: pad.t + pH + 14, 'text-anchor': 'middle', class: 'stats-tick' });
        tl.textContent = tk + ' s'; svg.appendChild(tl);
      }
      var axL = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'stats-axis-label' });
      axL.textContent = 'Time after stimulus (seconds)'; svg.appendChild(axL);

      var b2Label = svgEl('text', { x: W - pad.r - 4, y: pad.t + 12, 'text-anchor': 'end', class: 'stats-mono-label' });
      b2Label.style.fill = 'var(--s-c-teal)';
      b2Label.textContent = includeDeriv
        ? 'beta(1)=' + fmt(b1, 2) + '  beta(2)=' + fmt(b2, 2) + (b2 < -0.05 ? ' (shifts late)' : b2 > 0.05 ? ' (shifts early)' : '')
        : 'beta(1)=' + fmt(b1, 2) + ' (derivative omitted)';
      svg.appendChild(b2Label);

      matlab.setLines([
        { text: 'dt    = 0.25;                                 % time step (seconds)', tag: 'init' },
        { text: 'hrf   = spm_hrf(dt);                          % canonical HRF (peaks at about 5 s)', tag: 'init' },
        { text: 'shift = ' + fmt(shiftSec, 1) + ';                                  % true peak shift (s): + late, - early', tag: 'shift' },
        { text: 'y     = spm_hrf(dt, [6 16 1 1 6 shift 32]);   % the "true" response: the same HRF, shifted', tag: 'shift' },
        { text: 'dhrf  = gradient(hrf) / dt;                   % temporal derivative = slope of the HRF', tag: 'toggle' },
        { text: includeDeriv ? 'X     = [hrf, dhrf];                          % 2-column model: HRF + derivative' : 'X     = hrf;                                  % 1-column model: canonical HRF only', tag: 'toggle' },
        { text: 'beta  = X \\ y                                 % best-fitting weights' + (includeDeriv ? ' (beta(2) < 0 means later)' : ''), tag: 'shift' },
        { text: 'R2    = 1 - sum((y - X*beta).^2) / sum(y.^2)  % fraction explained (figure: ' + fmt(r2 * 100, 1) + '%)', tag: 'shift' },
        { text: "t = (0:numel(y)-1)' * dt;  figure; plot(t, y, 'k', t, X*beta, 'b--'); legend('true', 'model')", tag: 'plot' }
      ], flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'stats-body' }, [
      el('div', { class: 'stats-controls' }, [sLat.node]),
      panel,
      callout
    ]));
    root.appendChild(matlab.node);
    render(null);
  }

  /* ------------------------------------------------------------------------
     5. FIGURE 3: Full First-Level Design Matrix (Why Confounds Boost t!)
     ------------------------------------------------------------------------ */
  function mountFullGLM(root) {
    // 64-scan realistic fMRI voxel time course (TR = 2 s => 128 s total)
    var T = 64, TR = 2.0;
    var randn = makeRandn(77);

    // Block design: 4 blocks ON (scans 8-15, 24-31, 40-47, 56-61)
    var boxcar = [];
    for (var t = 0; t < T; t++) {
      boxcar.push(((t >= 7 && t <= 14) || (t >= 23 && t <= 30) || (t >= 39 && t <= 46) || (t >= 54 && t <= 60)) ? 1 : 0);
    }
    var hGrid = [];
    for (var k = 0; k < 16; k++) hGrid.push(k * TR);
    var hrf = makeHrfArray(hGrid, 6.0);
    var dhrf = hrf.map(function (v, i) { return ((i < hrf.length - 1 ? hrf[i + 1] : v) - (i > 0 ? hrf[i - 1] : 0)) / (2 * TR); });

    function conv1d(sig, ker) {
      var out = new Array(T).fill(0);
      for (var i = 0; i < T; i++) {
        for (var j = 0; j < ker.length && i + j < T; j++) out[i + j] += sig[i] * ker[j];
      }
      var mx = Math.max.apply(null, out.map(Math.abs)) || 1;
      return out.map(function (v) { return v / mx; });
    }

    var regHrf = conv1d(boxcar, hrf);
    var regDhrf = conv1d(boxcar, dhrf);

    // Low-frequency DCT drift columns (1st, 2nd, 3rd cosine harmonics)
    var dctCols = [1, 2, 3].map(function (m) {
      var col = [];
      for (var i = 0; i < T; i++) col.push(Math.cos(Math.PI * m * (i + 0.5) / T));
      return col;
    });

    // Realistic 6 head motion regressors (slow nod + sudden cough spike at scan 36!)
    var motionCols = [];
    for (var mc = 0; mc < 6; mc++) {
      var rGen = makeRandn(300 + mc * 19);
      var col = [], acc = 0;
      for (var i = 0; i < T; i++) {
        acc = 0.86 * acc + rGen() * 0.25;
        var spike = (mc === 0 || mc === 2) ? 3.2 * Math.exp(-Math.pow((i - 35) / 1.6, 2)) : 0;
        col.push(acc + spike);
      }
      var mx = Math.max.apply(null, col.map(Math.abs)) || 1;
      motionCols.push(col.map(function (v) { return v / mx; }));
    }

    // Generate realistic observed voxel BOLD time course:
    // baseline=100 + 3.2*HRF - 1.1*dHRF (slightly late) + slow drift + motion spike + small noise
    var yObs = [];
    for (var s = 0; s < T; s++) {
      var val = 100
        + 3.4 * regHrf[s]
        - 1.1 * regDhrf[s]
        - 2.8 * dctCols[0][s] + 1.5 * dctCols[1][s]
        + 3.8 * motionCols[0][s] - 1.4 * motionCols[2][s]
        + randn() * 0.65;
      yObs.push(val);
    }

    var opts = { hrf: false, deriv: false, drift: false, motion: false };

    var cbHrf = el('input', { type: 'checkbox' });
    var cbDeriv = el('input', { type: 'checkbox' });
    var cbDrift = el('input', { type: 'checkbox' });
    var cbMotion = el('input', { type: 'checkbox' });
    var btnSimple = el('button', { class: 'stats-btn stats-btn-sm is-active', type: 'button', text: 'Simple model' });
    var btnFull = el('button', { class: 'stats-btn stats-btn-sm', type: 'button', text: 'Full SPM model' });

    function syncCheckboxes() {
      cbHrf.checked = opts.hrf;
      cbDeriv.checked = opts.deriv;
      cbDrift.checked = opts.drift;
      cbMotion.checked = opts.motion;
      var isFull = opts.hrf && opts.deriv && opts.drift && opts.motion;
      var isSimple = !opts.hrf && !opts.deriv && !opts.drift && !opts.motion;
      btnFull.classList.toggle('is-active', isFull);
      btnSimple.classList.toggle('is-active', isSimple);
    }

    cbHrf.addEventListener('change', function () { opts.hrf = cbHrf.checked; if (!opts.hrf) opts.deriv = false; syncCheckboxes(); render('hrf'); });
    cbDeriv.addEventListener('change', function () { opts.deriv = cbDeriv.checked; if (opts.deriv) opts.hrf = true; syncCheckboxes(); render('deriv'); });
    cbDrift.addEventListener('change', function () { opts.drift = cbDrift.checked; syncCheckboxes(); render('drift'); });
    cbMotion.addEventListener('change', function () { opts.motion = cbMotion.checked; syncCheckboxes(); render('motion'); });

    btnSimple.addEventListener('click', function () { opts = { hrf: false, deriv: false, drift: false, motion: false }; syncCheckboxes(); render('simple'); });
    btnFull.addEventListener('click', function () { opts = { hrf: true, deriv: true, drift: true, motion: true }; syncCheckboxes(); render('full'); });

    var header = el('div', { class: 'stats-header' }, [
      el('div', { class: 'stats-header-text' }, [
        el('div', { class: 'stats-kicker', text: 'Interactive Figure 3 · First-Level Design Matrix' }),
        el('h3', { class: 'stats-title', text: 'Why Adding Confounds Increases Your t-Statistic' }),
        el('p', {
          class: 'stats-subtitle',
          text: 'Start with a simple on/off boxcar, then switch on HRF convolution, the temporal derivative, the cosine drift basis and the 6 head-motion regressors, and watch the residual noise shrink and t grow. (A simulated block-design voxel; the code below does the same with your own data.)'
        })
      ]),
      el('div', { class: 'stats-header-actions' }, [btnSimple, btnFull])
    ]);

    var checkbar = el('div', { class: 'stats-checkbar' }, [
      el('label', { class: 'stats-toggle' }, [cbHrf, el('span', { class: 'stats-dot', style: 'background:var(--s-c-verm)' }), 'Convolve with HRF']),
      el('label', { class: 'stats-toggle' }, [cbDeriv, el('span', { class: 'stats-dot', style: 'background:var(--s-c-teal)' }), 'Temporal derivative']),
      el('label', { class: 'stats-toggle' }, [cbDrift, el('span', { class: 'stats-dot', style: 'background:var(--s-c-ochre)' }), 'Cosine drift (high-pass)']),
      el('label', { class: 'stats-toggle' }, [cbMotion, el('span', { class: 'stats-dot', style: 'background:var(--s-c-rose)' }), '6 Head motion (rp_*.txt)'])
    ]);

    var cDesign = el('canvas', { width: '176', height: '240', style: 'width:100%;height:auto;display:block;' });
    var colCaption = el('div', { style: 'font-family:var(--s-font-mono);font-size:10px;color:var(--s-ink-muted);margin-top:6px;line-height:1.4;' });

    var leftPanel = el('div', { class: 'stats-panel' }, [
      el('div', { class: 'stats-panel-title', text: 'SPM Design Matrix X' }),
      el('div', { class: 'stats-canvas-wrap' }, [cDesign]),
      colCaption
    ]);

    var svgTS = svgEl('svg', { class: 'stats-svg', viewBox: '0 0 420 215' });
    var tBadge = el('span', { class: 'stats-pill' });
    var resVal = el('div', { class: 'stats-metric-value' });
    var b1Val = el('div', { class: 'stats-metric-value' });
    var pVal = el('div', { class: 'stats-metric-value' });

    var rightPanel = el('div', { class: 'stats-panel' }, [
      el('div', { class: 'stats-panel-title' }, [
        el('span', { text: 'Observed Voxel Time Course y vs. Model Fit X\u03B2' }),
        tBadge
      ]),
      svgTS,
      el('div', { class: 'stats-metrics', style: 'margin-top:8px;' }, [
        el('div', { class: 'stats-metric' }, [el('div', { class: 'stats-metric-label', text: 'Stimulus \u03B2\u2081' }), b1Val]),
        el('div', { class: 'stats-metric' }, [el('div', { class: 'stats-metric-label', text: 'Residual Var (ResMS)' }), resVal]),
        el('div', { class: 'stats-metric' }, [el('div', { class: 'stats-metric-label', text: 'Uncorrected p' }), pVal])
      ])
    ]);

    var callout = el('div', { class: 'stats-callout' }, [
      el('span', { class: 'stats-callout-label', text: 'Try this' }),
      el('p', {
        html: 'Notice the sharp head-motion spike around scan <code>36</code> and the slow drift of the baseline. Tick each regressor one by one &mdash; removing structured confounds shrinks <code>ResMS</code> dramatically, driving the exact same stimulus from weak/noisy to a crystal-clear activation.'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB / SPM — The same model choices on your own first-level data');

    function render(flashTag) {
      // Build columns: always Col 1 = Stimulus (boxcar or HRF), last col = Constant
      var cols = [];
      var names = [];
      cols.push(opts.hrf ? regHrf : boxcar);
      names.push(opts.hrf ? 'Stim*HRF' : 'Boxcar');
      if (opts.deriv) { cols.push(regDhrf); names.push('dHRF'); }
      if (opts.motion) {
        for (var m = 0; m < 6; m++) { cols.push(motionCols[m]); names.push('M' + (m + 1)); }
      }
      if (opts.drift) {
        for (var d = 0; d < 3; d++) { cols.push(dctCols[d]); names.push('DCT' + (d + 1)); }
      }
      cols.push(new Array(T).fill(1));
      names.push('Const');

      var P = cols.length;
      var X = [];
      for (var t = 0; t < T; t++) {
        var row = [];
        for (var c = 0; c < P; c++) row.push(cols[c][t]);
        X.push(row);
      }

      var fit = olsFit(X, yObs);
      var se1 = Math.sqrt(Math.max(1e-12, fit.v * fit.XtXinv[0][0]));
      var tStat = fit.beta[0] / se1;
      var pUnc = tUpperP(tStat, fit.nu);

      tBadge.className = 'stats-pill ' + (tStat > 4.5 ? 'stats-pill-ok' : tStat > 2 ? 'stats-pill-sig' : 'stats-pill-warn');
      tBadge.textContent = 't(' + fit.nu + ') = ' + fmt(tStat, 2);
      b1Val.textContent = fmt(fit.beta[0], 2);
      resVal.textContent = fmt(fit.v, 2);
      pVal.textContent = fmtP(pUnc);

      // Render SPM-style grayscale Design Matrix canvas
      var ctx = cDesign.getContext('2d');
      var Wc = cDesign.width, Hc = cDesign.height;
      ctx.fillStyle = '#1b1e23';
      ctx.fillRect(0, 0, Wc, Hc);
      var padTop = 18, padBot = 10, padSide = 8;
      var cellW = (Wc - 2 * padSide) / P;
      var cellH = (Hc - padTop - padBot) / T;

      for (var c2 = 0; c2 < P; c2++) {
        var col = cols[c2];
        var mn = Math.min.apply(null, col), mx = Math.max.apply(null, col);
        var span = mx - mn;
        for (var r = 0; r < T; r++) {
          var norm = span < 1e-6 ? 0.85 : (col[r] - mn) / span;
          var g = Math.round(28 + norm * 212);
          ctx.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')';
          ctx.fillRect(padSide + c2 * cellW, padTop + r * cellH, cellW - 0.8, cellH + 0.4);
        }
        // Color-coded top bar per regressor group
        var barCol = c2 === 0 ? '#c84b24'
          : names[c2] === 'dHRF' ? '#1f6b75'
          : names[c2].indexOf('M') === 0 ? '#b52a4b'
          : names[c2].indexOf('DCT') === 0 ? '#a86f0e' : '#7c8791';
        ctx.fillStyle = barCol;
        ctx.fillRect(padSide + c2 * cellW, 6, cellW - 1, 7);
      }

      colCaption.textContent = P + ' columns (' + T + ' scans, df = ' + fit.nu + '): ' + names.join(', ');

      // Draw observed vs fitted time course SVG
      svgTS.innerHTML = '';
      var W = 420, H = 215, pad = { t: 16, r: 12, b: 28, l: 36 };
      var pW = W - pad.l - pad.r, pH = H - pad.t - pad.b;
      var yMin = 94.5, yMax = 107.5;
      var xS = function (i) { return pad.l + (i / (T - 1)) * pW; };
      var yS = function (v) { return pad.t + pH - ((v - yMin) / (yMax - yMin)) * pH; };

      // Shade stimulus ON blocks gently
      [[7,14],[23,30],[39,46],[54,60]].forEach(function (bl) {
        svgTS.appendChild(svgEl('rect', {
          x: xS(bl[0]), y: pad.t, width: xS(bl[1]) - xS(bl[0]), height: pH,
          fill: 'var(--s-c-verm-soft)', opacity: '0.55'
        }));
      });

      svgTS.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: pad.t + pH, y2: pad.t + pH, class: 'stats-axis' }));
      svgTS.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: pad.t + pH, class: 'stats-axis' }));

      // Motion spike callout marker at scan 35
      var mxX = xS(35);
      svgTS.appendChild(svgEl('line', { x1: mxX, x2: mxX, y1: pad.t + 12, y2: pad.t + pH, stroke: 'var(--s-c-rose)', 'stroke-width': '1', 'stroke-dasharray': '2 2', opacity: '0.7' }));
      var mLbl = svgEl('text', { x: mxX + 3, y: pad.t + 11, class: 'stats-tick' });
      mLbl.style.fill = 'var(--s-c-rose)'; mLbl.textContent = 'Motion spike';
      svgTS.appendChild(mLbl);

      var obsPts = yObs.map(function (v, i) { return xS(i).toFixed(1) + ',' + yS(v).toFixed(1); });
      var fitPts = fit.yhat.map(function (v, i) { return xS(i).toFixed(1) + ',' + yS(v).toFixed(1); });

      svgTS.appendChild(svgEl('polyline', {
        points: obsPts.join(' '), fill: 'none', stroke: 'var(--s-ink)', 'stroke-width': '1.4', opacity: '0.68'
      }));
      svgTS.appendChild(svgEl('polyline', {
        points: fitPts.join(' '), fill: 'none', stroke: 'var(--s-c-cobalt)', 'stroke-width': '2.2'
      }));

      [96, 100, 104].forEach(function (tk) {
        var tl = svgEl('text', { x: pad.l - 5, y: yS(tk) + 3, 'text-anchor': 'end', class: 'stats-tick' });
        tl.textContent = String(tk); svgTS.appendChild(tl);
      });
      [0, 16, 32, 48, 63].forEach(function (tk) {
        var tl = svgEl('text', { x: xS(tk), y: pad.t + pH + 14, 'text-anchor': 'middle', class: 'stats-tick' });
        tl.textContent = String(tk + 1); svgTS.appendChild(tl);
      });
      var axX = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'stats-axis-label' });
      axX.textContent = 'Scan number (TR = 2 s)'; svgTS.appendChild(axX);

      // The same model choices, applied to run 1 of the student's own first-level model
      var parts = ['stim'];
      var cl = [
        { text: '% Run in your first-level results folder (the one with SPM.mat), after Estimate', tag: 'init' },
        { text: "load('SPM.mat');", tag: 'init' },
        { text: 'n   = SPM.nscan(1);                                % number of scans in run 1', tag: 'init' },
        { text: 'xyz = SPM.xVol.M \\ [42; -52; -18; 1];             % voxel at MNI [42 -52 -18] (right fusiform gyrus)', tag: 'init' },
        { text: 'y   = spm_get_data(SPM.xY.VY(1:n), xyz(1:3));     % its time course in run 1', tag: 'init' }
      ];
      if (opts.hrf) {
        cl.push({ text: 'stim   = SPM.xX.X(1:n, [1 3 5]);                % Famous, Unfamiliar, Scrambled, convolved with the HRF', tag: 'hrf' });
      } else {
        cl.push({ text: 'U      = [SPM.Sess(1).U.u];                     % the 3 stimulus trains, before HRF convolution', tag: 'hrf' });
        cl.push({ text: 'stim   = full(U((0:n-1)*SPM.xBF.T + SPM.xBF.T0 + 32, :));  % sampled once per scan', tag: 'hrf' });
      }
      if (opts.deriv) { parts.push('dstim'); cl.push({ text: 'dstim  = SPM.xX.X(1:n, [2 4 6]);                % their temporal derivatives', tag: 'deriv' }); }
      if (opts.motion) { parts.push('motion'); cl.push({ text: 'motion = SPM.xX.X(1:n, 7:12);                   % 6 head-motion parameters (rp_*.txt)', tag: 'motion' }); }
      if (opts.drift) { parts.push('drift'); cl.push({ text: 'drift  = SPM.xX.K(1).X0;                        % slow cosine drifts (the 128 s high-pass filter)', tag: 'drift' }); }
      parts.push('ones(n, 1)');
      cl.push({ text: 'X    = [' + parts.join(', ') + '];        % design matrix: constant in the last column', tag: flashTag || 'full' });
      cl.push({ text: 'beta = X \\ y;                                      % least-squares fit', tag: 'fit' });
      cl.push({ text: 'r    = y - X*beta;                                 % residuals: what the model misses', tag: 'fit' });
      cl.push({ text: 'df   = n - rank(X);                                % degrees of freedom', tag: 'fit' });
      cl.push({ text: 'v    = sum(r.^2) / df                              % residual variance (like ResMS.nii)', tag: 'fit' });
      cl.push({ text: 'c    = [1 1 1 zeros(1, size(X,2) - 3)] / 3;        % average response to the 3 stimulus types', tag: 'fit' });
      cl.push({ text: "t    = (c*beta) / sqrt(v * (c*pinv(X'*X)*c'))      % t statistic", tag: 'fit' });
      cl.push({ text: 'p    = 1 - spm_Tcdf(t, df)                         % uncorrected p-value', tag: 'fit' });
      cl.push({ text: "figure; plot(1:n, y, 1:n, X*beta); xlabel('Scan'); legend('data', 'model fit')", tag: 'plot' });
      cl.push({ text: '% Tick boxes above to add/remove columns, then re-run: v should shrink and t grow.', tag: 'fit' });
      cl.push({ text: '% (SPM\'s own t is a little different because it also models serial correlations.)', tag: 'fit' });
      matlab.setLines(cl, flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'stats-body' }, [
      checkbar,
      el('div', { class: 'stats-grid-glm' }, [leftPanel, rightPanel]),
      callout
    ]));
    root.appendChild(matlab.node);
    render(null);
  }

  /* ------------------------------------------------------------------------
     6. FIGURE 4: Multiple Comparisons — Uncorrected vs Bonferroni vs RFT
     ------------------------------------------------------------------------ */
  function mountRftMcp(root) {
    var S = 64; // 64x64 pure null noise slice (4096 voxels, 0 true signal!)
    var NVOX = S * S;
    var seedCounter = 505;
    var rawNoise = new Float32Array(NVOX);
    var fwhm = 6.0;         // pixels/mm smoothness
    var method = 'uncorr';  // 'uncorr' | 'bonf' | 'rft'
    var svc = false;        // Small Volume Correction ROI (12% of slice)

    function drawFreshNoise() {
      var r = makeRandn(seedCounter);
      seedCounter += 17;
      for (var i = 0; i < NVOX; i++) rawNoise[i] = r();
    }
    drawFreshNoise();

    var btnUnc = el('button', { class: 'stats-btn stats-btn-sm is-active', type: 'button', text: 'Uncorrected (p < 0.05)' });
    var btnBonf = el('button', { class: 'stats-btn stats-btn-sm', type: 'button', text: 'Bonferroni FWE' });
    var btnRft = el('button', { class: 'stats-btn stats-btn-sm', type: 'button', text: 'Random Field Theory' });
    var btnNew = el('button', { class: 'stats-btn stats-btn-sm stats-btn-accent', type: 'button', text: 'New pure-noise scan' });

    function setMethod(m) {
      method = m;
      btnUnc.classList.toggle('is-active', m === 'uncorr');
      btnBonf.classList.toggle('is-active', m === 'bonf');
      btnRft.classList.toggle('is-active', m === 'rft');
      render('method');
    }
    btnUnc.addEventListener('click', function () { setMethod('uncorr'); });
    btnBonf.addEventListener('click', function () { setMethod('bonf'); });
    btnRft.addEventListener('click', function () { setMethod('rft'); });
    btnNew.addEventListener('click', function () { drawFreshNoise(); render('noise'); });

    var header = el('div', { class: 'stats-header' }, [
      el('div', { class: 'stats-header-text' }, [
        el('div', { class: 'stats-kicker', text: 'Interactive Figure 4 · Multiple Comparisons & Random Field Theory' }),
        el('h3', { class: 'stats-title', text: 'False Positives in Pure Noise: Uncorrected vs. Bonferroni vs. RFT' }),
        el('p', {
          class: 'stats-subtitle',
          text: 'Every pixel in this 64\u00D764 map is pure random noise (zero real brain activity). Watch why uncorrected p < 0.05 floods the brain with false positives, and why smooth noise needs a less severe threshold than Bonferroni.'
        })
      ]),
      el('div', { class: 'stats-header-actions' }, [btnNew])
    ]);

    var sFwhm = makeSlider('<span class="stats-dot" style="background:var(--s-c-teal)"></span>Spatial smoothness (FWHM)', 'var(--s-c-teal)', 0, 14, 1, fwhm, ' mm', function (v) {
      fwhm = v;
      render('fwhm');
    });

    var svcCheck = el('input', { type: 'checkbox' });
    svcCheck.addEventListener('change', function () { svc = svcCheck.checked; render('svc'); });

    var cMap = el('canvas', { width: '220', height: '220', style: 'width:100%;max-width:215px;height:auto;display:block;margin:0 auto;' });
    var fpPill = el('span', { class: 'stats-pill' });
    var svgThresh = svgEl('svg', { class: 'stats-svg', viewBox: '0 0 340 210' });
    var reselNote = el('div', { style: 'font-size:11.5px;color:var(--s-ink-muted);margin-top:6px;line-height:1.45;' });

    var leftPanel = el('div', { class: 'stats-panel' }, [
      el('div', { class: 'stats-panel-title' }, [
        el('span', { text: 'Pure Null Z-Map (0 true signal)' }),
        fpPill
      ]),
      el('div', { class: 'stats-canvas-wrap', style: 'background:#0d1015;padding:4px;' }, [cMap]),
      el('div', { style: 'display:flex;justify-content:center;margin-top:8px;' }, [
        el('label', { class: 'stats-toggle' }, [svcCheck, 'Small Volume Correction (prior ROI)'])
      ])
    ]);

    var rightPanel = el('div', { class: 'stats-panel' }, [
      el('div', { class: 'stats-panel-title', text: 'FWE Threshold u vs. Smoothness (FWHM)' }),
      svgThresh,
      reselNote
    ]);

    var callout = el('div', { class: 'stats-callout' }, [
      el('span', { class: 'stats-callout-label', text: 'Try this' }),
      el('p', {
        html: 'With <strong>Uncorrected (p &lt; 0.05)</strong>, about 5% of the voxels (roughly 200 of 4096) light up in pure noise! Switch to <strong>Random Field Theory</strong> and slide <strong>FWHM</strong> from <code>0 mm</code> to <code>10 mm</code>: smooth images contain fewer independent resolution elements (<em>resels</em>), so RFT relaxes the threshold cleanly below Bonferroni.'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB / SPM — Bonferroni vs. Random Field Theory threshold');

    // Separable 2D Gaussian smooth + normalize to exact unit variance (true Z-field!)
    function smoothZField(src, fwhmPx) {
      if (fwhmPx < 0.8) return src.slice();
      var sigma = fwhmPx / Math.sqrt(8 * Math.log(2));
      var rad = Math.min(18, Math.max(1, Math.ceil(sigma * 2.8)));
      var ker = [];
      var sumSq = 0;
      for (var k = -rad; k <= rad; k++) {
        var w = Math.exp(-(k * k) / (2 * sigma * sigma));
        ker.push(w);
        sumSq += w * w;
      }
      // Normalize by sqrt(sum(w^2)) so convolved i.i.d. N(0,1) keeps exact variance = 1!
      var norm1 = Math.sqrt(sumSq);
      ker = ker.map(function (w) { return w / norm1; });

      var tmp = new Float32Array(NVOX);
      for (var y = 0; y < S; y++) {
        for (var x = 0; x < S; x++) {
          var acc = 0;
          for (var dx = -rad; dx <= rad; dx++) {
            var xx = (x + dx + S) % S;
            acc += src[y * S + xx] * ker[dx + rad];
          }
          tmp[y * S + x] = acc;
        }
      }
      var out = new Float32Array(NVOX);
      for (var y2 = 0; y2 < S; y2++) {
        for (var x2 = 0; x2 < S; x2++) {
          var acc2 = 0;
          for (var dy = -rad; dy <= rad; dy++) {
            var yy = (y2 + dy + S) % S;
            acc2 += tmp[yy * S + x2] * ker[dy + rad];
          }
          out[y2 * S + x2] = acc2;
        }
      }
      return out;
    }

    function render(flashTag) {
      var zField = smoothZField(rawNoise, fwhm);
      var searchN = svc ? Math.round(Math.PI * 11.5 * 11.5) : NVOX; // ~415 voxels in ROI vs 4096 whole slice
      var uUnc = normInvUpper(0.05);
      var uBonf = normInvUpper(0.05 / searchN);
      var uRft = rft2dThreshold(0.05, searchN, fwhm);
      var uActive = method === 'uncorr' ? uUnc : method === 'bonf' ? uBonf : uRft;

      // Render Z-map & count false positives inside search volume
      var off = document.createElement('canvas');
      off.width = S; off.height = S;
      var octx = off.getContext('2d');
      var imd = octx.createImageData(S, S);
      var fpCount = 0;
      var cx = S / 2, cy = S / 2, roiR = 11.5;

      for (var y = 0; y < S; y++) {
        for (var x = 0; x < S; x++) {
          var idx = y * S + x;
          var z = zField[idx];
          var inSearch = !svc || (Math.hypot(x - cx, y - cy) <= roiR);
          var hit = inSearch && (z >= uActive);
          if (hit) fpCount++;

          var g = clamp(Math.round(118 + z * 34), 18, 225);
          if (hit) {
            imd.data[idx*4] = 235; imd.data[idx*4+1] = 88; imd.data[idx*4+2] = 48; imd.data[idx*4+3] = 255;
          } else if (!inSearch) {
            imd.data[idx*4] = Math.round(g * 0.42); imd.data[idx*4+1] = Math.round(g * 0.44); imd.data[idx*4+2] = Math.round(g * 0.48); imd.data[idx*4+3] = 255;
          } else {
            imd.data[idx*4] = g; imd.data[idx*4+1] = g; imd.data[idx*4+2] = g; imd.data[idx*4+3] = 255;
          }
        }
      }
      octx.putImageData(imd, 0, 0);
      var ctx = cMap.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, cMap.width, cMap.height);
      ctx.drawImage(off, 0, 0, cMap.width, cMap.height);

      if (svc) {
        var sc = cMap.width / S;
        ctx.strokeStyle = '#58bfc9';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(cx * sc, cy * sc, roiR * sc, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      fpPill.className = 'stats-pill ' + (fpCount === 0 ? 'stats-pill-ok' : 'stats-pill-warn');
      fpPill.textContent = fpCount + ' false-pos voxels';

      // Right SVG: Threshold u vs Smoothness FWHM (0..14)
      svgThresh.innerHTML = '';
      var W = 340, H = 210, pad = { t: 18, r: 16, b: 30, l: 38 };
      var pW = W - pad.l - pad.r, pH = H - pad.t - pad.b;
      var xS = function (fw) { return pad.l + (fw / 14) * pW; };
      var yS = function (u) { return pad.t + pH - ((u - 1.0) / 3.8) * pH; };

      svgThresh.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: pad.t + pH, y2: pad.t + pH, class: 'stats-axis' }));
      svgThresh.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: pad.t + pH, class: 'stats-axis' }));

      [1.5, 2.5, 3.5, 4.5].forEach(function (tk) {
        svgThresh.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: yS(tk), y2: yS(tk), class: 'stats-grid' }));
        var tl = svgEl('text', { x: pad.l - 5, y: yS(tk) + 3, 'text-anchor': 'end', class: 'stats-tick' });
        tl.textContent = fmt(tk, 1); svgThresh.appendChild(tl);
      });

      // Uncorrected flat line
      svgThresh.appendChild(svgEl('line', { x1: xS(0), x2: xS(14), y1: yS(uUnc), y2: yS(uUnc), stroke: 'var(--s-c-ochre)', 'stroke-width': '1.6', 'stroke-dasharray': '4 3' }));
      // Bonferroni flat line
      svgThresh.appendChild(svgEl('line', { x1: xS(0), x2: xS(14), y1: yS(uBonf), y2: yS(uBonf), stroke: 'var(--s-c-rose)', 'stroke-width': '1.8', 'stroke-dasharray': '5 3' }));

      // RFT curve
      var rftPts = [];
      for (var fw = 0; fw <= 14; fw += 0.5) {
        rftPts.push(xS(fw).toFixed(1) + ',' + yS(rft2dThreshold(0.05, searchN, fw)).toFixed(1));
      }
      svgThresh.appendChild(svgEl('polyline', { points: rftPts.join(' '), fill: 'none', stroke: 'var(--s-c-teal)', 'stroke-width': '2.4' }));

      // Direct labels safely spaced
      var lBonf = svgEl('text', { x: W - pad.r - 2, y: yS(uBonf) - 5, 'text-anchor': 'end', class: 'stats-mono-label' });
      lBonf.style.fill = 'var(--s-c-rose)'; lBonf.textContent = 'Bonferroni u=' + fmt(uBonf, 2);
      svgThresh.appendChild(lBonf);

      var lRft = svgEl('text', { x: W - pad.r - 2, y: yS(rft2dThreshold(0.05, searchN, 14)) + 13, 'text-anchor': 'end', class: 'stats-mono-label' });
      lRft.style.fill = 'var(--s-c-teal)'; lRft.textContent = 'RFT FWE';
      svgThresh.appendChild(lRft);

      var lUnc = svgEl('text', { x: W - pad.r - 2, y: yS(uUnc) - 5, 'text-anchor': 'end', class: 'stats-mono-label' });
      lUnc.style.fill = 'var(--s-c-ochre)'; lUnc.textContent = 'Uncorr u=1.64';
      svgThresh.appendChild(lUnc);

      // Active marker dot
      svgThresh.appendChild(svgEl('line', { x1: xS(fwhm), x2: xS(fwhm), y1: pad.t, y2: pad.t + pH, class: 'stats-grid' }));
      svgThresh.appendChild(svgEl('circle', {
        cx: xS(fwhm), cy: yS(uActive), r: '5',
        fill: method === 'uncorr' ? 'var(--s-c-ochre)' : method === 'bonf' ? 'var(--s-c-rose)' : 'var(--s-c-teal)',
        stroke: 'var(--s-surface)', 'stroke-width': '1.6'
      }));

      [0, 4, 8, 12].forEach(function (tk) {
        var tl = svgEl('text', { x: xS(tk), y: pad.t + pH + 14, 'text-anchor': 'middle', class: 'stats-tick' });
        tl.textContent = tk + ' mm'; svgThresh.appendChild(tl);
      });
      var axL = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'stats-axis-label' });
      axL.textContent = 'Smoothness FWHM (mm)'; svgThresh.appendChild(axL);

      var resels = fwhm >= 1 ? searchN / (fwhm * fwhm) : searchN;
      reselNote.innerHTML = 'Search volume = <strong>' + searchN + '</strong> voxels &rarr; <strong>' + fmt(resels, 1) +
        '</strong> resels at FWHM = ' + fmt(fwhm, 0) + ' mm. Active threshold <code>u = ' + fmt(uActive, 2) + '</code>.';

      matlab.setLines([
        { text: 'N      = ' + searchN + ';                              % voxels searched' + (svc ? ' (small volume)' : ' (64 x 64 slice)'), tag: 'svc' },
        { text: 'fwhm   = ' + fmt(fwhm, 0) + ';                                 % smoothness (FWHM, in voxels)', tag: 'fwhm' },
        { text: 'u_unc  = spm_invNcdf(1 - 0.05)                % uncorrected threshold = ' + fmt(uUnc, 2), tag: 'method' },
        { text: 'u_bonf = spm_invNcdf(1 - 0.05/N)              % Bonferroni threshold  = ' + fmt(uBonf, 2), tag: 'method' },
        { text: 'R      = [1 0 N/max(fwhm,1)^2 0];             % resel counts: ' + fmt(resels, 1) + ' resels in this 2D image', tag: 'fwhm' },
        { text: 'u_rft  = spm_uc(0.05, [1 1], \'Z\', R, 1, N)    % RFT threshold (never above Bonferroni) = ' + fmt(uRft, 2), tag: 'method' },
        { text: '% Test it on your own pure-noise image:', tag: 'noise' },
        { text: 'z = randn(64);  if fwhm > 0, z = spm_conv(z, fwhm); end;  z = z / std(z(:));', tag: 'noise' },
        { text: 'n_false = [nnz(z > u_unc), nnz(z > u_bonf), nnz(z > u_rft)]   % false positives', tag: 'noise' },
        { text: '% In your first-level folder, this gives the FWE threshold shown under the results table:', tag: 'spm' },
        { text: "% load('SPM.mat'); u = spm_uc(0.05, [1 SPM.xX.erdf], 'T', SPM.xVol.R, 1, SPM.xVol.S)", tag: 'spm' }
      ], flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'stats-body' }, [
      el('div', { class: 'stats-checkbar', style: 'justify-content:space-between;' }, [
        el('div', { style: 'display:flex;gap:5px;flex-wrap:wrap;' }, [btnUnc, btnBonf, btnRft])
      ]),
      el('div', { class: 'stats-controls' }, [sFwhm.node]),
      el('div', { class: 'stats-grid-rft' }, [leftPanel, rightPanel]),
      callout
    ]));
    root.appendChild(matlab.node);
    render(null);
  }

  /* ------------------------------------------------------------------------
     7. FIGURE 5: Contrasts & Reading an SPM Results Table
     ------------------------------------------------------------------------ */
  function mountSpmTable(root) {
    // Illustrative results for the face-processing model built in the first-level tutorial.
    // Design matrix: 26 columns = [F dF U dU S dS R1..R6] for run 1, the same for run 2, then 2 constants.
    var DF = 385;                         // roughly the residual degrees of freedom of that model
    var RESELS = [1, 60, 600, 1600];      // typical resel counts for a whole brain smoothed by 8 mm
    var COL_NAMES = ['F', 'dF', 'U', 'dU', 'S', 'dS', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6'];
    COL_NAMES = COL_NAMES.concat(COL_NAMES).concat(['c1', 'c2']);

    function zeroRow() { var r = []; for (var i = 0; i < 26; i++) r.push(0); return r; }
    function tRow(w6) { var r = zeroRow(); for (var i = 0; i < 6; i++) { r[i] = w6[i]; r[12 + i] = w6[i]; } return r; }
    function anyEffectRows() {
      var rows = [];
      for (var i = 0; i < 6; i++) { var r = zeroRow(); r[i] = 1; r[12 + i] = 1; rows.push(r); }
      return rows;
    }
    function motionRows() {
      var rows = [];
      for (var i = 0; i < 6; i++) { var a = zeroRow(); a[6 + i] = 1; rows.push(a); }
      for (var j = 0; j < 6; j++) { var b = zeroRow(); b[18 + j] = 1; rows.push(b); }
      return rows;
    }

    var CONTRASTS = {
      faces: {
        name: 'T: Faces − Scrambled',
        stat: 'T',
        rows: [tRow([0.5, 0, 0.5, 0, -1, 0])],
        weights: '[0.5 0 0.5 0 -1 0  0 0 0 0 0 0  0.5 0 0.5 0 -1 0  0 0 0 0 0 0  0 0]',
        peaks: [
          { region: 'Right fusiform gyrus', peak: true, stat: 9.21, k: 412, xyz: [42, -52, -20] },
          { region: 'Right inferior occipital gyrus', peak: false, stat: 7.35, k: 0, xyz: [40, -80, -10] },
          { region: 'Left fusiform gyrus', peak: true, stat: 7.82, k: 268, xyz: [-40, -54, -20] },
          { region: 'Right amygdala', peak: true, stat: 5.28, k: 24, xyz: [20, -6, -16] },
          { region: 'Right inferior frontal gyrus', peak: true, stat: 4.12, k: 9, xyz: [44, 20, 24] }
        ]
      },
      famous: {
        name: 'T: Famous − Unfamiliar',
        stat: 'T',
        rows: [tRow([1, 0, -1, 0, 0, 0])],
        weights: '[1 0 -1 0 0 0  0 0 0 0 0 0  1 0 -1 0 0 0  0 0 0 0 0 0  0 0]',
        peaks: [
          { region: 'Precuneus / posterior cingulate', peak: true, stat: 5.41, k: 38, xyz: [-4, -56, 30] },
          { region: 'Left anterior temporal lobe', peak: true, stat: 4.36, k: 11, xyz: [-52, 4, -30] },
          { region: 'Medial prefrontal cortex', peak: true, stat: 4.02, k: 7, xyz: [-2, 52, -8] }
        ]
      },
      anyF: {
        name: 'F: Any effect of the stimuli',
        stat: 'F',
        rows: anyEffectRows(),
        weights: '[eye(6) zeros(6) eye(6)]',
        peaks: [
          { region: 'Primary visual cortex', peak: true, stat: 42.6, k: 1830, xyz: [12, -88, -2] },
          { region: 'Left motor cortex (button presses)', peak: true, stat: 14.1, k: 344, xyz: [-38, -22, 56] },
          { region: 'Right fusiform gyrus', peak: false, stat: 9.6, k: 0, xyz: [42, -52, -20] }
        ]
      },
      motionF: {
        name: 'F: Any effect of head motion',
        stat: 'F',
        rows: motionRows(),
        weights: 'C',
        pre: ['C = zeros(12, 26);', 'C(1:6, 7:12)   = eye(6);           % the 6 motion columns of run 1', 'C(7:12, 19:24) = eye(6);           % the 6 motion columns of run 2'],
        peaks: [
          { region: 'Frontal edge of the brain', peak: true, stat: 6.2, k: 520, xyz: [0, 62, -10] },
          { region: 'Right temporal edge', peak: true, stat: 4.1, k: 140, xyz: [62, -14, -8] }
        ]
      }
    };

    // Turn each made-up peak statistic into consistent Z, uncorrected p and FWE-corrected p
    function ecDensitySum(u) {
      var a = 4 * Math.log(2), e = Math.exp(-u * u / 2);
      return RESELS[0] * normUpperP(u) +
        RESELS[1] * Math.sqrt(a) / (2 * Math.PI) * e +
        RESELS[2] * a / Math.pow(2 * Math.PI, 1.5) * u * e +
        RESELS[3] * Math.pow(a, 1.5) / Math.pow(2 * Math.PI, 2) * (u * u - 1) * e;
    }
    // Z height that gives p(FWE) = 0.05 for these resel counts
    var Z_FWE = (function () {
      var lo = 2, hi = 10;
      for (var i = 0; i < 60; i++) {
        var mid = 0.5 * (lo + hi);
        if (1 - Math.exp(-ecDensitySum(mid)) > 0.05) lo = mid; else hi = mid;
      }
      return 0.5 * (lo + hi);
    })();
    Object.keys(CONTRASTS).forEach(function (key) {
      var spec = CONTRASTS[key];
      var df1 = spec.rows.length;
      spec.peaks.forEach(function (pk) {
        pk.pUnc = spec.stat === 'T' ? tUpperP(pk.stat, DF) : fUpperP(pk.stat, df1, DF);
        pk.z = normInvUpper(pk.pUnc);
        pk.pFwe = clamp(1 - Math.exp(-ecDensitySum(pk.z)), 0, 1);
      });
      spec.label = spec.stat === 'T' ? 'T' : 'F';
    });

    var activeKey = 'faces';
    var selectedIdx = 0;
    var dimIgnored = true;

    var btnMap = {};
    var btnRow = el('div', { style: 'display:flex;gap:5px;flex-wrap:wrap;' });
    Object.keys(CONTRASTS).forEach(function (k) {
      var b = el('button', { class: 'stats-btn stats-btn-sm' + (k === activeKey ? ' is-active' : ''), type: 'button', text: CONTRASTS[k].name });
      b.addEventListener('click', function () {
        activeKey = k; selectedIdx = 0;
        for (var kk in btnMap) btnMap[kk].classList.toggle('is-active', kk === k);
        render('con');
      });
      btnMap[k] = b;
      btnRow.appendChild(b);
    });

    var header = el('div', { class: 'stats-header' }, [
      el('div', { class: 'stats-header-text' }, [
        el('div', { class: 'stats-kicker', text: 'Interactive Figure 5 · Contrasts & SPM Results Table' }),
        el('h3', { class: 'stats-title', text: 'Inspecting T/F Contrasts and Reading an SPM Results Table' }),
        el('p', {
          class: 'stats-subtitle',
          text: 'Switch between the contrasts from the first-level tutorial (26-column face model), then click any row of the results table to move the crosshair to that peak. The numbers are a realistic made-up example, not your results.'
        })
      ])
    ]);

    var conStrip = el('div', { class: 'stats-con-bar' });
    var cBrain = el('canvas', { width: '210', height: '210', style: 'width:100%;max-width:200px;height:auto;display:block;margin:0 auto;' });
    var coordNote = el('div', { style: 'font-family:var(--s-font-mono);font-size:10.5px;color:var(--s-ink-muted);text-align:center;margin-top:6px;' });

    var dimCheck = el('input', { type: 'checkbox', checked: true });
    dimCheck.addEventListener('change', function () { dimIgnored = dimCheck.checked; render(); });

    var tableWrap = el('div', { style: 'overflow-x:auto;' });
    var footNote = el('div', { style: 'font-family:var(--s-font-mono);font-size:10.5px;color:var(--s-ink-muted);margin-top:6px;' });

    var leftPanel = el('div', { class: 'stats-panel' }, [
      el('div', { class: 'stats-panel-title', text: 'Thresholded SPM (glass-brain view from above)' }),
      el('div', { class: 'stats-canvas-wrap', style: 'background:#0d1015;padding:4px;' }, [cBrain]),
      coordNote
    ]);

    var rightPanel = el('div', { class: 'stats-panel' }, [
      el('div', { class: 'stats-panel-title' }, [
        el('span', { text: 'SPM Results Table (click a row)' }),
        el('label', { class: 'stats-toggle' }, [dimCheck, 'Grey out columns you can ignore for now'])
      ]),
      tableWrap,
      footNote,
      el('div', { style: 'font-size:11px;color:var(--s-ink-muted);margin-top:7px;line-height:1.45;' }, [
        'Focus on ',
        el('strong', { text: 'p(FWE-corr)' }),
        ' for whole-brain inference; ',
        el('code', { text: 'p(unc)' }),
        ' only applies if you had a single pre-specified voxel hypothesis. Bold rows are the highest peak of each cluster (blob); plain rows are other local maxima more than 8 mm away inside the same cluster.'
      ])
    ]);

    var matlab = createMatlabBox('Live MATLAB / SPM — Adding this contrast to your own SPM.mat');

    function toPx(xyz, W, H) {
      // Top-down (axial) projection: right = right, up = anterior
      return [W * (0.5 + xyz[0] / 175), H * (0.53 - xyz[1] / 215)];
    }

    function render(flashTag) {
      var spec = CONTRASTS[activeKey];
      var sel = spec.peaks[Math.min(selectedIdx, spec.peaks.length - 1)];

      // Contrast weight strip (one cell per design-matrix column)
      conStrip.innerHTML = '';
      conStrip.appendChild(el('strong', { style: 'margin-right:6px;', text: spec.stat === 'T' ? 'T weights:' : 'F (' + spec.rows.length + ' rows) uses:' }));
      for (var ci = 0; ci < COL_NAMES.length; ci++) {
        if (ci === 12 || ci === 24) conStrip.appendChild(el('span', { class: 'stats-con-sep', text: ci === 12 ? 'run 2' : 'const' }));
        if (ci === 0) conStrip.appendChild(el('span', { class: 'stats-con-sep', text: 'run 1' }));
        var val = 0, used = false;
        spec.rows.forEach(function (r) { if (r[ci] !== 0) { used = true; val = r[ci]; } });
        var cls = 'stats-con-cell' + (spec.stat === 'F' ? (used ? ' is-pos' : '') : (val > 0 ? ' is-pos' : val < 0 ? ' is-neg' : ''));
        var dispVal = spec.stat === 'F' ? (used ? '✓' : '0') : String(val);
        conStrip.appendChild(el('span', { class: cls }, [
          el('span', { style: 'font-size:9px;opacity:0.75;', text: COL_NAMES[ci] }),
          el('span', { text: dispVal })
        ]));
      }

      // Stylised glass-brain outline, blobs and crosshair
      var ctx = cBrain.getContext('2d');
      var W = cBrain.width, H = cBrain.height;
      ctx.fillStyle = '#0d1015';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#2b323c';
      ctx.beginPath();
      ctx.ellipse(W * 0.5, H * 0.53, W * 0.40, H * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a5462';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(W * 0.5, H * 0.08); ctx.lineTo(W * 0.5, H * 0.98);
      ctx.stroke();
      ctx.fillStyle = '#7c8791';
      ctx.font = '600 10px sans-serif';
      ctx.fillText('L', 6, 14); ctx.fillText('R', W - 14, 14);

      spec.peaks.forEach(function (pk) {
        var pp = toPx(pk.xyz, W, H);
        var rad = pk.peak ? clamp(4 + Math.sqrt(pk.k) * 0.55, 5, 22) : 6;
        var grad = ctx.createRadialGradient(pp[0], pp[1], 1, pp[0], pp[1], rad);
        if (pk.pFwe < 0.05) {
          grad.addColorStop(0, 'rgba(255, 220, 120, 0.96)');
          grad.addColorStop(0.55, 'rgba(224, 92, 46, 0.85)');
          grad.addColorStop(1, 'rgba(224, 92, 46, 0)');
        } else {
          grad.addColorStop(0, 'rgba(140, 160, 180, 0.65)');
          grad.addColorStop(1, 'rgba(140, 160, 180, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pp[0], pp[1], rad, 0, Math.PI * 2);
        ctx.fill();
      });

      var sp = toPx(sel.xyz, W, H);
      ctx.strokeStyle = '#58bfc9';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sp[0], 8); ctx.lineTo(sp[0], H - 8);
      ctx.moveTo(8, sp[1]); ctx.lineTo(W - 8, sp[1]);
      ctx.stroke();

      coordNote.textContent = sel.region + ' [' + sel.xyz.join(', ') + '] mm' + (sel.pFwe < 0.05 ? '' : '  (not significant after FWE correction)');

      // Results table
      var tbl = el('table', { class: 'stats-spm-table' });
      var igCls = dimIgnored ? 'col-ignore' : '';
      tbl.appendChild(el('thead', null, [
        el('tr', null, [
          el('th', { class: igCls, text: 'cluster k_E' }),
          el('th', { class: 'col-key', text: 'p(FWE-corr)' }),
          el('th', { class: igCls, text: 'q(FDR-corr)' }),
          el('th', { class: 'col-key', text: spec.label }),
          el('th', { class: 'col-key', text: '(Z_E)' }),
          el('th', { text: 'p(unc)' }),
          el('th', { class: 'is-left col-key', text: 'x,y,z {mm}' })
        ])
      ]));
      var tb = el('tbody');
      spec.peaks.forEach(function (pk, idx) {
        var tr = el('tr', {
          class: 'is-row' + (idx === selectedIdx ? ' is-selected' : '') + (pk.peak ? '' : ' is-subpeak')
        }, [
          el('td', { class: igCls, text: pk.peak ? String(pk.k) : '' }),
          el('td', { style: pk.pFwe < 0.05 ? 'color:var(--s-c-verm);font-weight:600;' : '', text: fmtP(pk.pFwe) }),
          el('td', { class: igCls, text: fmtP(clamp(pk.pFwe * 0.6, 0, 0.99)) }),
          el('td', { text: fmt(pk.stat, 2) }),
          el('td', { text: pk.z > 7.9 ? 'Inf' : fmt(pk.z, 2) }),
          el('td', { text: fmtP(pk.pUnc) }),
          el('td', { class: 'is-left', style: pk.peak ? 'font-weight:600;' : '', text: pk.xyz.join('  ') })
        ]);
        tr.addEventListener('click', function () { selectedIdx = idx; render(); });
        tb.appendChild(tr);
      });
      tbl.appendChild(tb);
      tableWrap.innerHTML = '';
      tableWrap.appendChild(tbl);
      footNote.textContent = 'Degrees of freedom = ' + (spec.stat === 'T' ? '[1, ' + DF + ']' : '[' + spec.rows.length + ', ' + DF + ']') +
        '  \u00B7  p(FWE) < 0.05 needs Z \u2265 ' + fmt(Z_FWE, 2) + ' in this example';

      var kind = spec.stat === 'T' ? 'tcon' : 'fcon';
      var cl = [
        { text: '% Run in your first-level results folder. This adds the contrast to SPM.mat exactly as', tag: 'init' },
        { text: '% the Contrast Manager does (it becomes the next con_/spmT_ or ess_/spmF_ image).', tag: 'init' }
      ];
      (spec.pre || []).forEach(function (ln) { cl.push({ text: ln, tag: 'con' }); });
      cl.push({ text: 'matlabbatch = {};', tag: 'init' });
      cl.push({ text: "matlabbatch{1}.spm.stats.con.spmmat = {fullfile(pwd, 'SPM.mat')};", tag: 'init' });
      cl.push({ text: "matlabbatch{1}.spm.stats.con.consess{1}." + kind + ".name    = '" + spec.name.replace(/^[TF]: /, '').replace('−', '-') + "';", tag: 'con' });
      cl.push({ text: 'matlabbatch{1}.spm.stats.con.consess{1}.' + kind + '.weights = ' + spec.weights + ';', tag: 'con' });
      cl.push({ text: "spm_jobman('run', matlabbatch);", tag: 'con' });
      cl.push({ text: '% Then press Results, choose SPM.mat and pick the new contrast to see its table.', tag: 'con' });
      matlab.setLines(cl, flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'stats-body' }, [
      btnRow,
      conStrip,
      el('div', { class: 'stats-grid-table' }, [leftPanel, rightPanel])
    ]));
    root.appendChild(matlab.node);
    render(null);
  }

  /* ------------------------------------------------------------------------
     8. FIGURE 6: Second-Level Group Analysis (1-Sample, 2-Sample, ANOVA)
     ------------------------------------------------------------------------ */
  function mountSecondLevel(root) {
    var design = 'onesample'; // 'onesample' | 'twosample' | 'anova'
    var nSubj = 18;
    var trueEff = 1.6;
    var betweenSd = 1.4;
    var cohortSeed = 909;
    var baseZ = [];

    function drawCohort() {
      var r = makeRandn(cohortSeed);
      cohortSeed += 23;
      baseZ = [];
      for (var i = 0; i < 36; i++) baseZ.push(r());
    }
    drawCohort();

    var btn1 = el('button', { class: 'stats-btn stats-btn-sm is-active', type: 'button', text: 'One-sample t' });
    var btn2 = el('button', { class: 'stats-btn stats-btn-sm', type: 'button', text: 'Two-sample t' });
    var btn3 = el('button', { class: 'stats-btn stats-btn-sm', type: 'button', text: 'One-way ANOVA' });
    var btnNew = el('button', { class: 'stats-btn stats-btn-sm stats-btn-accent', type: 'button', text: 'New cohort' });

    function setDesign(d) {
      design = d;
      btn1.classList.toggle('is-active', d === 'onesample');
      btn2.classList.toggle('is-active', d === 'twosample');
      btn3.classList.toggle('is-active', d === 'anova');
      render('design');
    }
    btn1.addEventListener('click', function () { setDesign('onesample'); });
    btn2.addEventListener('click', function () { setDesign('twosample'); });
    btn3.addEventListener('click', function () { setDesign('anova'); });
    btnNew.addEventListener('click', function () { drawCohort(); render('cohort'); });

    var header = el('div', { class: 'stats-header' }, [
      el('div', { class: 'stats-header-text' }, [
        el('div', { class: 'stats-kicker', text: 'Interactive Figure 6 · Second-Level (Group) Analysis' }),
        el('h3', { class: 'stats-title', text: 'Generalising to the Population with Second-Level Design Matrices' }),
        el('p', {
          class: 'stats-subtitle',
          text: 'Each dot is one participant’s first-level contrast image (con_0001.nii). Second-level models test whether the group average (or difference between groups) is consistent relative to between-subject variability.'
        })
      ]),
      el('div', { class: 'stats-header-actions' }, [btn1, btn2, btn3, btnNew])
    ]);

    var sN = makeSlider('<span class="stats-dot" style="background:var(--s-c-cobalt)"></span>Participants (N)', 'var(--s-c-cobalt)', 6, 30, 3, nSubj, '', function (v) { nSubj = v; render('n'); });
    var sEff = makeSlider('<span class="stats-dot" style="background:var(--s-c-verm)"></span>True effect size', 'var(--s-c-verm)', 0, 3.5, 0.2, trueEff, '', function (v) { trueEff = v; render('eff'); });
    var sSd = makeSlider('<span class="stats-dot" style="background:var(--s-c-rose)"></span>Between-subject SD', 'var(--s-c-rose)', 0.5, 4.0, 0.2, betweenSd, '', function (v) { betweenSd = v; render('sd'); });

    var cMat2 = el('canvas', { width: '130', height: '195', style: 'width:100%;height:auto;display:block;' });
    var matCap = el('div', { style: 'font-family:var(--s-font-mono);font-size:10px;color:var(--s-ink-muted);margin-top:5px;' });

    var leftPanel = el('div', { class: 'stats-panel' }, [
      el('div', { class: 'stats-panel-title', text: '2nd-Level X' }),
      el('div', { class: 'stats-canvas-wrap' }, [cMat2]),
      matCap
    ]);

    var svgGrp = svgEl('svg', { class: 'stats-svg', viewBox: '0 0 430 205' });
    var statPill = el('span', { class: 'stats-pill' });
    var rfxVal = el('div', { class: 'stats-metric-value' });
    var p2Val = el('div', { class: 'stats-metric-value' });
    var ffxVal = el('div', { class: 'stats-metric-value' });

    var rightPanel = el('div', { class: 'stats-panel' }, [
      el('div', { class: 'stats-panel-title' }, [
        el('span', { text: 'Participant Contrast Values (con_0001.nii)' }),
        statPill
      ]),
      svgGrp,
      el('div', { class: 'stats-metrics', style: 'margin-top:8px;' }, [
        el('div', { class: 'stats-metric' }, [
          el('div', { class: 'stats-metric-label', text: '2nd-Level Stat (RFX)' }),
          rfxVal,
          el('div', { class: 'stats-metric-sub', text: 'Accounts for between-subj SD' })
        ]),
        el('div', { class: 'stats-metric' }, [
          el('div', { class: 'stats-metric-label', text: 'Group p-value' }),
          p2Val,
          el('div', { class: 'stats-metric-sub', text: 'Population inference' })
        ]),
        el('div', { class: 'stats-metric' }, [
          el('div', { class: 'stats-metric-label', text: 'Naive Fixed-Effects t' }),
          ffxVal,
          el('div', { class: 'stats-metric-sub', text: 'Ignores between-subj SD!' })
        ])
      ])
    ]);

    var callout = el('div', { class: 'stats-callout' }, [
      el('span', { class: 'stats-callout-label', text: 'Try this' }),
      el('p', {
        html: 'Set <strong>True effect size</strong> to <code>1.0</code> and push <strong>Between-subject SD</strong> up to <code>3.5</code>: the proper <strong>2nd-level (random-effects)</strong> test rightly loses significance because people differ so much, whereas the naive <strong>fixed-effects</strong> t (pooling everyone\'s scans into one 1st-level GLM, so only scan-to-scan noise counts) stays misleadingly huge. The fixed-effects value is a rough illustration, not a real analysis.'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB / SPM — Second-level GLM on the values plotted above');

    function render(flashTag) {
      var groups = [];
      var X = [];
      var y = [];
      var gNames = [];
      var gColors = ['var(--s-c-teal)', 'var(--s-c-ochre)', 'var(--s-c-olive)'];

      if (design === 'onesample') {
        gNames = ['All Subjects'];
        for (var i = 0; i < nSubj; i++) {
          var v = trueEff + baseZ[i] * betweenSd;
          y.push(v); X.push([1]); groups.push(0);
        }
      } else if (design === 'twosample') {
        gNames = ['Controls', 'Patients'];
        var half = Math.floor(nSubj / 2);
        for (var i2 = 0; i2 < nSubj; i2++) {
          var g = i2 < half ? 0 : 1;
          var mean = g === 0 ? (1.0 + trueEff) : 1.0;
          y.push(mean + baseZ[i2] * betweenSd);
          X.push(g === 0 ? [1, 0] : [0, 1]);
          groups.push(g);
        }
      } else {
        gNames = ['Group A', 'Group B', 'Group C'];
        var third = Math.floor(nSubj / 3);
        for (var i3 = 0; i3 < nSubj; i3++) {
          var g3 = i3 < third ? 0 : i3 < 2 * third ? 1 : 2;
          var m3 = g3 === 0 ? 0.5 : g3 === 1 ? (0.5 + trueEff * 0.5) : (0.5 + trueEff);
          y.push(m3 + baseZ[i3] * betweenSd);
          X.push([g3 === 0 ? 1 : 0, g3 === 1 ? 1 : 0, g3 === 2 ? 1 : 0]);
          groups.push(g3);
        }
      }

      var fit = olsFit(X, y);
      var statStr = '', pValNum = 1, sig = false, ffxT = 0;

      if (design === 'onesample') {
        var se = Math.sqrt(fit.v * fit.XtXinv[0][0]);
        var t = fit.beta[0] / se;
        pValNum = tUpperP(t, fit.nu);
        sig = pValNum < 0.05;
        statStr = 't(' + fit.nu + ') = ' + fmt(t, 2);
        // Naive fixed-effects uses within-subject SE (~0.35/sqrt(N)) ignoring between-subject SD!
        ffxT = fit.beta[0] / (0.35 / Math.sqrt(nSubj));
      } else if (design === 'twosample') {
        var con = fit.beta[0] - fit.beta[1];
        var cTmp = fit.XtXinv[0][0] + fit.XtXinv[1][1] - 2 * fit.XtXinv[0][1];
        var se2 = Math.sqrt(fit.v * cTmp);
        var t2 = con / se2;
        pValNum = tUpperP(t2, fit.nu);
        sig = pValNum < 0.05;
        statStr = 't(' + fit.nu + ') = ' + fmt(t2, 2);
        ffxT = con / (0.50 / Math.sqrt(nSubj));
      } else {
        // One-way ANOVA F-test comparing full 3-group model vs 1-column constant model
        var X0 = y.map(function () { return [1]; });
        var fit0 = olsFit(X0, y);
        var df1 = 2, df2 = fit.nu;
        var F = ((fit0.rss - fit.rss) / df1) / fit.v;
        pValNum = fUpperP(F, df1, df2);
        sig = pValNum < 0.05;
        statStr = 'F(2,' + df2 + ') = ' + fmt(F, 2);
        ffxT = Math.sqrt(Math.max(0, F)) * (betweenSd / 0.35);
      }

      statPill.className = 'stats-pill ' + (sig ? 'stats-pill-ok' : 'stats-pill-neutral');
      statPill.textContent = sig ? 'Significant (p < 0.05)' : 'Not significant';
      rfxVal.textContent = statStr;
      p2Val.textContent = fmtP(pValNum);
      ffxVal.textContent = 't \u2248 ' + fmt(ffxT, 1);

      // Draw grayscale 2nd-level Design Matrix
      var ctx = cMat2.getContext('2d');
      var Wc = cMat2.width, Hc = cMat2.height;
      ctx.fillStyle = '#1b1e23';
      ctx.fillRect(0, 0, Wc, Hc);
      var P = X[0].length;
      var padT = 14, padS = 10;
      var cw = (Wc - 2 * padS) / P;
      var ch = (Hc - padT - 10) / nSubj;
      for (var r = 0; r < nSubj; r++) {
        for (var c = 0; c < P; c++) {
          ctx.fillStyle = X[r][c] > 0.5 ? '#e4e7ec' : '#303640';
          ctx.fillRect(padS + c * cw, padT + r * ch, cw - 2, ch - 0.8);
        }
      }
      matCap.textContent = nSubj + '\u00D7' + P + ' (' + gNames.join(' | ') + ')';

      // Draw group dot-plot SVG
      svgGrp.innerHTML = '';
      var W = 430, H = 205, pad = { t: 16, r: 16, b: 30, l: 38 };
      var pW = W - pad.l - pad.r, pH = H - pad.t - pad.b;
      var yMin = -5.5, yMax = 9.5;
      var yS = function (v) { return pad.t + pH - ((clamp(v, yMin, yMax) - yMin) / (yMax - yMin)) * pH; };

      svgGrp.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: yS(0), y2: yS(0), class: 'stats-axis' }));
      svgGrp.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: pad.t + pH, class: 'stats-axis' }));
      [-4, 0, 4, 8].forEach(function (tk) {
        svgGrp.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: yS(tk), y2: yS(tk), class: 'stats-grid' }));
        var tl = svgEl('text', { x: pad.l - 6, y: yS(tk) + 3, 'text-anchor': 'end', class: 'stats-tick' });
        tl.textContent = String(tk); svgGrp.appendChild(tl);
      });

      var nG = gNames.length;
      for (var gIdx = 0; gIdx < nG; gIdx++) {
        var gx = pad.l + ((gIdx + 0.5) / nG) * pW;
        var gVals = [];
        for (var k = 0; k < nSubj; k++) {
          if (groups[k] !== gIdx) continue;
          gVals.push(y[k]);
          var jx = gx + ((k % 5) - 2) * 9;
          svgGrp.appendChild(svgEl('circle', {
            cx: jx, cy: yS(y[k]), r: '4',
            fill: gColors[gIdx], opacity: '0.78', stroke: 'var(--s-surface)', 'stroke-width': '1'
          }));
        }
        // Group mean horizontal bar + SE whisker
        var gMean = fit.beta[gIdx];
        var gSe = Math.sqrt(fit.v / Math.max(1, gVals.length));
        svgGrp.appendChild(svgEl('line', { x1: gx, x2: gx, y1: yS(gMean - gSe), y2: yS(gMean + gSe), stroke: 'var(--s-ink)', 'stroke-width': '2' }));
        svgGrp.appendChild(svgEl('line', { x1: gx - 24, x2: gx + 24, y1: yS(gMean), y2: yS(gMean), stroke: 'var(--s-ink)', 'stroke-width': '2.6' }));

        var gl = svgEl('text', { x: gx, y: pad.t + pH + 16, 'text-anchor': 'middle', class: 'stats-axis-label' });
        gl.textContent = gNames[gIdx] + ' (n=' + gVals.length + ')';
        svgGrp.appendChild(gl);
      }

      // Code that reproduces the numbers above from the plotted values (rounded to 2 decimals)
      var vals = y.map(function (v) { return fmt(v, 2); });
      var valLines = [];
      for (var vi = 0; vi < vals.length; vi += 10) valLines.push(vals.slice(vi, vi + 10).join(' '));
      var codeLines = [{ text: '% One value per participant from their con_0001.nii at one voxel (the dots above)', tag: 'init' }];
      valLines.forEach(function (ln, li) {
        codeLines.push({
          text: (li === 0 ? 'con_vals = [' : '            ') + ln + (li === valLines.length - 1 ? "]';" : ' ...'),
          tag: 'cohort'
        });
      });
      codeLines.push({ text: 'N = numel(con_vals);', tag: 'n' });
      var nG = gNames.length;
      if (design === 'onesample') {
        codeLines.push({ text: 'X2 = ones(N, 1);                               % one-sample t-test: a single column of ones', tag: 'design' });
      } else {
        var sizes = [];
        for (var gi = 0; gi < nG; gi++) sizes.push(groups.filter(function (g) { return g === gi; }).length);
        codeLines.push({ text: 'group = [' + sizes.map(function (n, gi) { return (gi + 1) + '*ones(' + n + ',1)'; }).join('; ') + '];   % ' + gNames.join(', '), tag: 'design' });
        codeLines.push({ text: 'X2 = double(' + (nG === 2 ? '[group==1, group==2]' : '[group==1, group==2, group==3]') + ');    % one indicator column (1s and 0s) per group', tag: 'design' });
      }
      if (design !== 'anova') {
        codeLines.push({ text: 'c    = ' + (design === 'onesample' ? '1;                                    % is the group mean above 0?' : '[1 -1];                               % Controls > Patients'), tag: 'design' });
        codeLines.push({ text: 'beta = X2 \\ con_vals                          % group mean(s)', tag: 'eff' });
        codeLines.push({ text: 'r    = con_vals - X2*beta;                     % differences between people', tag: 'sd' });
        codeLines.push({ text: 'df   = N - rank(X2);', tag: 'sd' });
        codeLines.push({ text: 'v    = sum(r.^2) / df;                         % between-subject variance', tag: 'sd' });
        codeLines.push({ text: "t    = (c*beta) / sqrt(v * (c*pinv(X2'*X2)*c'))  % " + statStr, tag: 'sd' });
        codeLines.push({ text: 'p    = 1 - spm_Tcdf(t, df)                     % p = ' + fmtP(pValNum), tag: 'sd' });
      } else {
        codeLines.push({ text: 'X0   = ones(N, 1);                             % simpler model: one mean for everybody', tag: 'design' });
        codeLines.push({ text: 'rss  = sum((con_vals - X2*(X2\\con_vals)).^2);  % misfit with a separate mean per group', tag: 'sd' });
        codeLines.push({ text: 'rss0 = sum((con_vals - X0*(X0\\con_vals)).^2);  % misfit with one common mean', tag: 'sd' });
        codeLines.push({ text: 'df1  = rank(X2) - rank(X0);   df2 = N - rank(X2);', tag: 'sd' });
        codeLines.push({ text: 'F    = ((rss0 - rss)/df1) / (rss/df2)          % ' + statStr, tag: 'sd' });
        codeLines.push({ text: 'p    = 1 - spm_Fcdf(F, df1, df2)               % p = ' + fmtP(pValNum), tag: 'sd' });
      }
      matlab.setLines(codeLines, flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'stats-body' }, [
      el('div', { class: 'stats-controls' }, [sN.node, sEff.node, sSd.node]),
      el('div', { class: 'stats-grid-2nd' }, [leftPanel, rightPanel]),
      callout
    ]));
    root.appendChild(matlab.node);
    render(null);
  }

  /* ------------------------------------------------------------------------
     9. Bootstrap & Material for MkDocs Instant-Navigation Support
     ------------------------------------------------------------------------ */
  var WIDGETS = {
    'hrf-conv': mountHrfConv,
    'hrf-deriv': mountHrfDeriv,
    'full-glm': mountFullGLM,
    'rft-mcp': mountRftMcp,
    'spm-table': mountSpmTable,
    'second-level': mountSecondLevel
  };

  function mountAll() {
    var nodes = document.querySelectorAll('[data-stats-widget]');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.dataset.statsMounted === 'true') continue;
      var kind = node.dataset.statsWidget;
      var fn = WIDGETS[kind];
      if (fn) {
        node.dataset.statsMounted = 'true';
        node.innerHTML = '';
        fn(node);
      }
    }
  }

  window.__STATS_LAB_MOUNT__ = mountAll;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountAll);
  } else {
    mountAll();
  }

  if (typeof window.document$ !== 'undefined' && window.document$.subscribe) {
    window.document$.subscribe(function () { mountAll(); });
  }
})();
