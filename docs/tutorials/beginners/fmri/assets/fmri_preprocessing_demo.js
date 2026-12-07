/* ==========================================================================
   fMRI Preprocessing — Interactive Monograph Widgets (7 Figures)
   Zero external dependencies. Compatible with Material for MkDocs (light/dark,
   standard and instant navigation) and standalone local preview.
   ========================================================================== */
(function () {
  'use strict';

  if (window.__PREP_LAB_LOADED__) {
    if (typeof window.__PREP_LAB_MOUNT__ === 'function') window.__PREP_LAB_MOUNT__();
    return;
  }
  window.__PREP_LAB_LOADED__ = true;

  /* ------------------------------------------------------------------------
     1. Core Math, Matrix (SPM spm_matrix / spm_imatrix) & Phantom Helpers
     ------------------------------------------------------------------------ */
  var DEG2RAD = Math.PI / 180;
  var RAD2DEG = 180 / Math.PI;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function fmt(v, d) {
    if (d === undefined) d = 2;
    if (!isFinite(v)) return '—';
    var s = v.toFixed(d);
    if (d === 0) return s === '-0' ? '0' : s;
    return s === '-0.' + '0'.repeat(d) ? (0).toFixed(d) : s;
  }

  function mat4Mul(A, B) {
    var C = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
    for (var i = 0; i < 4; i++) {
      for (var j = 0; j < 4; j++) {
        var s = 0;
        for (var k = 0; k < 4; k++) s += A[i][k] * B[k][j];
        C[i][j] = s;
      }
    }
    return C;
  }

  function mat4Vec(M, v) {
    return [
      M[0][0]*v[0] + M[0][1]*v[1] + M[0][2]*v[2] + M[0][3]*v[3],
      M[1][0]*v[0] + M[1][1]*v[1] + M[1][2]*v[2] + M[1][3]*v[3],
      M[2][0]*v[0] + M[2][1]*v[1] + M[2][2]*v[2] + M[2][3]*v[3],
      M[3][0]*v[0] + M[3][1]*v[1] + M[3][2]*v[2] + M[3][3]*v[3]
    ];
  }

  function det3(M) {
    return (
      M[0][0] * (M[1][1]*M[2][2] - M[1][2]*M[2][1]) -
      M[0][1] * (M[1][0]*M[2][2] - M[1][2]*M[2][0]) +
      M[0][2] * (M[1][0]*M[2][1] - M[1][1]*M[2][0])
    );
  }

  // Exact SPM spm_matrix([tx ty tz rx ry rz zx zy zz sxy sxz syz])
  // Order: T * Rx * Ry * Rz * Z * S (angles in radians)
  function spmMatrix(p) {
    var tx = p[0], ty = p[1], tz = p[2];
    var rx = p[3], ry = p[4], rz = p[5];
    var zx = p[6], zy = p[7], zz = p[8];
    var sxy = p[9], sxz = p[10], syz = p[11];

    var T = [
      [1, 0, 0, tx],
      [0, 1, 0, ty],
      [0, 0, 1, tz],
      [0, 0, 0, 1]
    ];
    var cx = Math.cos(rx), sx = Math.sin(rx);
    var Rx = [
      [1, 0, 0, 0],
      [0, cx, sx, 0],
      [0, -sx, cx, 0],
      [0, 0, 0, 1]
    ];
    var cy = Math.cos(ry), sy = Math.sin(ry);
    var Ry = [
      [cy, 0, sy, 0],
      [0, 1, 0, 0],
      [-sy, 0, cy, 0],
      [0, 0, 0, 1]
    ];
    var cz = Math.cos(rz), sz = Math.sin(rz);
    var Rz = [
      [cz, sz, 0, 0],
      [-sz, cz, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1]
    ];
    var Z = [
      [zx, 0, 0, 0],
      [0, zy, 0, 0],
      [0, 0, zz, 0],
      [0, 0, 0, 1]
    ];
    var S = [
      [1, sxy, sxz, 0],
      [0, 1, syz, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1]
    ];
    return mat4Mul(T, mat4Mul(Rx, mat4Mul(Ry, mat4Mul(Rz, mat4Mul(Z, S)))));
  }

  // Exact SPM spm_imatrix decomposition (QR on 3x3 linear block)
  function spmImatrix(M) {
    var tx = M[0][3], ty = M[1][3], tz = M[2][3];
    // Columns of upper-left 3x3
    var a0 = [M[0][0], M[1][0], M[2][0]];
    var a1 = [M[0][1], M[1][1], M[2][1]];
    var a2 = [M[0][2], M[1][2], M[2][2]];

    function dot3(u, v) { return u[0]*v[0] + u[1]*v[1] + u[2]*v[2]; }
    function norm3(u) { return Math.sqrt(dot3(u, u)); }

    var r00 = norm3(a0);
    if (r00 < 1e-8) return null;
    var q0 = [a0[0]/r00, a0[1]/r00, a0[2]/r00];

    var r01 = dot3(q0, a1);
    var v1 = [a1[0] - r01*q0[0], a1[1] - r01*q0[1], a1[2] - r01*q0[2]];
    var r11 = norm3(v1);
    if (r11 < 1e-8) return null;
    var q1 = [v1[0]/r11, v1[1]/r11, v1[2]/r11];

    var r02 = dot3(q0, a2);
    var r12 = dot3(q1, a2);
    var v2 = [a2[0] - r02*q0[0] - r12*q1[0], a2[1] - r02*q0[1] - r12*q1[1], a2[2] - r02*q0[2] - r12*q1[2]];
    var r22 = norm3(v2);
    if (r22 < 1e-8) return null;
    var q2 = [v2[0]/r22, v2[1]/r22, v2[2]/r22];

    // Ensure det(Q) = +1 (handle reflection on z_x if det < 0)
    var Q = [
      [q0[0], q1[0], q2[0]],
      [q0[1], q1[1], q2[1]],
      [q0[2], q1[2], q2[2]]
    ];
    var dQ = det3(Q);
    var sign = dQ < 0 ? -1 : 1;
    if (sign < 0) {
      Q[0][0] = -Q[0][0]; Q[1][0] = -Q[1][0]; Q[2][0] = -Q[2][0];
      r00 = -r00; r01 = -r01; r02 = -r02;
    }

    // Q = Rx(rx)*Ry(ry)*Rz(rz) with SPM's sign convention:
    // Q[0][2] = sin(ry)
    // Q[1][2] = sin(rx)*cos(ry), Q[2][2] = cos(rx)*cos(ry)
    // Q[0][1] = cos(ry)*sin(rz), Q[0][0] = cos(ry)*cos(rz)
    var ry = Math.asin(clamp(Q[0][2], -1, 1));
    var rx, rz;
    if (Math.abs(Math.cos(ry)) > 1e-6) {
      rx = Math.atan2(Q[1][2], Q[2][2]);
      rz = Math.atan2(Q[0][1], Q[0][0]);
    } else {
      rx = Math.atan2(-Q[2][1], Q[1][1]);
      rz = 0;
    }

    var zx = r00, zy = r11, zz = r22;
    var sxy = r01 / zx;
    var sxz = r02 / zx;
    var syz = r12 / zy;
    return [tx, ty, tz, rx, ry, rz, zx, zy, zz, sxy, sxz, syz];
  }

  // Deterministic pseudo-random generator (Mulberry32) for repeatable noise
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

  /* ------------------------------------------------------------------------
     2. Synthetic Anatomical 2D Axial Brain Phantom (64x64)
     Used by Figures 2 (MSD), 3 (MI Coreg), and 6 (Bias + GMM).
     Tissue classes: 0 = background, 1 = CSF, 2 = Grey Matter, 3 = White Matter
     ------------------------------------------------------------------------ */
  function sampleBrainTissue(x, y) {
    // Normalized coordinates in [-1, 1] (x: Left-Right, y: Posterior-Anterior)
    // Outer brain contour with gentle anterior-posterior elongation & frontal pinch
    var rScaleX = 0.72 * (1 - 0.08 * y);
    var rScaleY = 0.86;
    var rx = x / rScaleX;
    var ry = y / rScaleY;
    var r = Math.sqrt(rx * rx + ry * ry);
    var ang = Math.atan2(ry, rx);

    // Subtle sulcal/gyral cortical undulations around perimeter
    var gyri = 0.032 * Math.cos(8 * ang) + 0.022 * Math.sin(14 * ang + 0.5);
    var rOuter = 1.0 + gyri;
    if (r > rOuter) return 0; // Background

    // Longitudinal fissure (anterior & posterior CSF cleft at x ~ 0)
    if (Math.abs(x) < 0.035 && Math.abs(y) > 0.24) return 1;

    // Butterfly lateral ventricles (CSF near centre)
    var vx = (Math.abs(x) - 0.13 - 0.09 * Math.abs(y)) / 0.085;
    var vy = (y + 0.03) / 0.26;
    if (vx * vx + vy * vy < 1.0 && Math.abs(x) > 0.025) return 1;

    // Outer thin CSF subarachnoid rim
    if (r > rOuter - 0.055) return 1;

    // Cortical grey matter ribbon (deeper in sulcal indentations)
    var innerGyri = 0.048 * Math.cos(8 * ang + 0.2) + 0.03 * Math.sin(14 * ang + 0.6);
    var rGM = 0.77 + innerGyri;
    if (r > rGM) return 2;

    // Deep grey matter nuclei (thalamus / caudate near ventricles)
    var dx = (Math.abs(x) - 0.21) / 0.11;
    var dy = (y + 0.06) / 0.16;
    if (dx * dx + dy * dy < 1.0) return 2;

    // White matter core
    return 3;
  }

  function buildAxialPhantom(N, modality, blurPasses) {
    // Returns Float32Array of length N*N in range [0, 255]
    // T1: bg=5, CSF=32, GM=128, WM=212
    // T2/EPI: bg=8, CSF=228, GM=136, WM=62 (inverted WM/CSF contrast!)
    var lut = modality === 'T2'
      ? [8, 228, 136, 62]
      : [5, 32, 128, 212];
    var img = new Float32Array(N * N);
    var tissue = new Uint8Array(N * N);
    for (var j = 0; j < N; j++) {
      var y = 1 - 2 * (j / (N - 1)); // top = anterior (+1)
      for (var i = 0; i < N; i++) {
        var x = 2 * (i / (N - 1)) - 1;
        var t = sampleBrainTissue(x, y);
        tissue[j * N + i] = t;
        img[j * N + i] = lut[t];
      }
    }
    // Slight realistic partial-volume smoothing
    var passes = blurPasses === undefined ? 1 : blurPasses;
    for (var p = 0; p < passes; p++) {
      var next = new Float32Array(N * N);
      for (var r = 0; r < N; r++) {
        for (var c = 0; c < N; c++) {
          var s = 0, w = 0;
          for (var dr = -1; dr <= 1; dr++) {
            var rr = r + dr;
            if (rr < 0 || rr >= N) continue;
            for (var dc = -1; dc <= 1; dc++) {
              var cc = c + dc;
              if (cc < 0 || cc >= N) continue;
              var wt = (dr === 0 && dc === 0) ? 4 : (dr === 0 || dc === 0) ? 2 : 1;
              s += img[rr * N + cc] * wt;
              w += wt;
            }
          }
          next[r * N + c] = s / w;
        }
      }
      img = next;
    }
    return { img: img, tissue: tissue, N: N };
  }

  function sampleBilinear(img, N, x, y) {
    if (x < 0 || y < 0 || x >= N - 1 || y >= N - 1) return 5;
    var x0 = Math.floor(x), y0 = Math.floor(y);
    var fx = x - x0, fy = y - y0;
    var i00 = img[y0 * N + x0];
    var i10 = img[y0 * N + x0 + 1];
    var i01 = img[(y0 + 1) * N + x0];
    var i11 = img[(y0 + 1) * N + x0 + 1];
    return (i00 * (1 - fx) + i10 * fx) * (1 - fy) + (i01 * (1 - fx) + i11 * fx) * fy;
  }

  function transformSlice2D(img, N, shiftPxX, shiftPxY, rotDeg) {
    var out = new Float32Array(N * N);
    var cx = (N - 1) / 2, cy = (N - 1) / 2;
    var th = -rotDeg * DEG2RAD;
    var ct = Math.cos(th), st = Math.sin(th);
    for (var j = 0; j < N; j++) {
      for (var i = 0; i < N; i++) {
        var dx = i - cx - shiftPxX;
        var dy = j - cy - shiftPxY;
        var sx = cx + dx * ct - dy * st;
        var sy = cy + dx * st + dy * ct;
        out[j * N + i] = sampleBilinear(img, N, sx, sy);
      }
    }
    return out;
  }

  /* ------------------------------------------------------------------------
     3. UI, SVG & MATLAB Code Helpers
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
    // Split off quoted strings so file names are not mangled by number highlighting.
    // A quote straight after a name, ')', ']', '}', '.' or another quote is MATLAB's transpose.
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
    if (inStr) { parts.push(buf); } else { parts.push(buf); }
    if (parts.length % 2 === 0) parts.push('');
    var out = parts.map(function (part, i) {
      if (i % 2 === 1) return '<span class="tok-str">' + esc(part) + '</span>';
      return esc(part)
        .replace(/\b(spm_matrix|spm_imatrix|spm_smooth|spm_vol|spm_read_vols|spm_slice_vol|spm_sample_vol|spm_check_registration|spm_coreg|mean|sum|sqrt|log|log2|sin|cos|exp|pi|linspace|meshgrid|interp1|interp2|histcounts2|histogram|gradient|round|load|plot|figure|imagesc|subplot|max|min|det|zeros|ones|numel|reshape|for|end)\b/g, '<span class="tok-kw">$1</span>')
        .replace(/(-?\b\d+(?:\.\d+)?\b)/g, '<span class="tok-num">$1</span>');
    }).join('');
    if (cm) out += '<span class="tok-cm">' + esc(cm) + '</span>';
    return out;
  }

  /* Participant number shared by every code box (and remembered between pages),
     so that copied code points at the student's own files: sub-XX -> sub-05 */
  var SUBJ_KEY = 'clne0068.participant';
  var subjState = { id: '', boxes: [] };
  try { subjState.id = window.localStorage.getItem(SUBJ_KEY) || ''; } catch (e) {}
  function subjId() {
    var s = String(subjState.id || '').replace(/[^0-9A-Za-z]/g, '');
    return s || 'XX';
  }
  function applySubj(txt) { return txt.replace(/sub-XX/g, 'sub-' + subjId()); }

  function createMatlabBox(titleText, opts) {
    opts = opts || {};
    var copyBtn = el('button', { class: 'prep-btn prep-btn-sm', type: 'button', text: 'Copy MATLAB' });
    var pre = el('pre', { class: 'prep-matlab-code' });
    var currentRaw = '';
    var lastLines = [], lastFlash = null;
    var subjInput = null;

    function renderLines(flashTag) {
      currentRaw = lastLines.map(function (l) { return applySubj(typeof l === 'string' ? l : l.text); }).join('\n');
      pre.innerHTML = lastLines.map(function (l) {
        var txt = applySubj(typeof l === 'string' ? l : l.text);
        var flash = typeof l === 'object' && flashTag && l.tag === flashTag;
        return '<span class="prep-code-line' + (flash ? ' is-flash' : '') + '">' + highlightMatlabLine(txt) + '</span>';
      }).join('');
    }

    if (opts.subject) {
      subjInput = el('input', {
        class: 'prep-subj-input', type: 'text', maxlength: '4', placeholder: 'XX',
        'aria-label': 'Your participant number', value: subjState.id || ''
      });
      subjInput.addEventListener('input', function () {
        subjState.id = subjInput.value;
        try { window.localStorage.setItem(SUBJ_KEY, subjState.id); } catch (e) {}
        subjState.boxes.forEach(function (b) { b.refresh(subjInput); });
      });
    }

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

    var wrap = el('div', { class: 'prep-matlab' }, [
      el('div', { class: 'prep-matlab-head' }, [
        el('div', { class: 'prep-matlab-title' }, [
          el('span', { class: 'prep-live-dot' }),
          el('span', { text: titleText })
        ]),
        el('div', { class: 'prep-matlab-actions' }, [
          subjInput ? el('label', { class: 'prep-subj', title: 'Type your participant number and the file names in the code will use it' }, ['Your data: sub-', subjInput]) : null,
          copyBtn
        ])
      ]),
      pre
    ]);

    var box = {
      node: wrap,
      setLines: function (lines, flashTag) {
        lastLines = lines;
        lastFlash = flashTag;
        renderLines(flashTag);
      },
      refresh: function (source) {
        if (subjInput && subjInput !== source) subjInput.value = subjState.id;
        renderLines(null);
      }
    };
    subjState.boxes.push(box);
    return box;
  }

  function makeSlider(labelHtml, colorVar, min, max, step, initVal, unit, onChange) {
    var valSpan = el('span', { class: 'prep-control-val' });
    var inp = el('input', {
      class: 'prep-range', type: 'range',
      min: String(min), max: String(max), step: String(step), value: String(initVal),
      style: '--p-thumb:' + colorVar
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
    var box = el('div', { class: 'prep-control' }, [
      el('div', { class: 'prep-control-head' }, [
        el('span', { class: 'prep-control-label', html: labelHtml }),
        valSpan
      ]),
      inp
    ]);
    return { node: box, setVal: setVal, input: inp };
  }

  function getToken(root, name, fallback) {
    return getComputedStyle(root).getPropertyValue(name).trim() || fallback;
  }

  function observeTheme(cb) {
    var obs = new MutationObserver(cb);
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-md-color-scheme', 'class'] });
  }

  /* ------------------------------------------------------------------------
     4. FIGURE 1: Linear Registration — 3D Brain & Editable 4x4 Matrix
     ------------------------------------------------------------------------ */
  function buildBrainMesh() {
    // Anatomically shaped 3D brain in MNI-like millimetres (x: right, y: anterior, z: superior):
    // two cerebral hemispheres with temporal lobes, a Sylvian fissure, a central sulcus and a
    // folded surface, plus a cerebellum with folia and a brainstem.
    // Faces share vertices. Each vertex carries signed "groove" fields; sulci are drawn as
    // smooth lines where a field crosses zero, and 'sulc' (0..1) darkens the folds.
    var verts = [];   // [x, y, z]
    var sulcs = [];   // broad sulcal depth per vertex (0..1), for shading
    var fields = [];  // per vertex: [value, weight] pairs, one per kind of groove line
    var faces = [];   // { idx: [a, b, c, d], part, sulc, segs }

    function smooth01(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

    // Folding pattern: sulci lie where a smooth random-looking field crosses zero.
    // Zero-crossings of such a field form meandering, maze-like lines, much like real sulci.
    var WAVES = [
      [0.131, 0.042, 0.051, 0.3], [-0.062, 0.118, 0.067, 1.9], [0.047, -0.071, 0.122, 4.1],
      [0.104, 0.093, -0.035, 2.6], [-0.028, 0.054, 0.139, 0.8], [0.091, -0.112, 0.016, 5.2],
      [-0.117, -0.025, 0.083, 3.4], [0.019, 0.137, -0.058, 1.1], [0.073, 0.031, -0.126, 2.2]
    ];
    function foldField(x, y, z) {
      var n = 0;
      for (var k = 0; k < WAVES.length; k++) {
        var wv = WAVES[k];
        n += Math.sin(1.4 * (wv[0] * x + wv[1] * y + wv[2] * z) + wv[3] + 0.9 * Math.sin(0.07 * (x - y) + k));
      }
      return n / Math.sqrt(WAVES.length / 2);   // roughly unit spread
    }

    function addHemisphere(side) {
      var nLat = 54, nLon = 84;
      var cx = side * 34, cy = -17, cz = 15;
      var start = verts.length;
      for (var i = 0; i <= nLat; i++) {
        var phi = (i / nLat) * Math.PI;              // 0 = top, pi = bottom
        var sp = Math.sin(phi), w = Math.cos(phi);
        for (var j = 0; j < nLon; j++) {
          var th = (j / nLon) * Math.PI * 2;
          var u = sp * Math.cos(th);                 // left/right on the unit sphere
          var v = sp * Math.sin(th);                 // posterior/anterior
          var su = side * u;                         // > 0 lateral, < 0 medial

          // Base hemisphere: nearly flat medial wall, round lateral convexity
          var x = su >= 0 ? cx + side * 36 * su : cx - side * 32 * Math.pow(-su, 0.28);
          var y = cy + 87 * v;
          var z = w >= 0 ? cz + 60 * w : cz + 44 * w;

          // Frontal pole slightly narrower, occipital pole more pointed
          if (v > 0.35) x = side * (2 + (Math.abs(x) - 2) * (1 - 0.18 * (v - 0.35)));
          if (v < -0.55) {
            var k = (-v - 0.55) / 0.45;
            x = side * (2 + (Math.abs(x) - 2) * (1 - 0.28 * k));
            z = cz + (z - cz) * (1 - 0.22 * k) - 4 * k;
          }
          // Flat orbital (front, underneath) surface
          if (v > 0.2 && w < 0) z = Math.max(z, cz - 30 - 20 * (v - 0.2));

          // Temporal lobe: bulges down below the Sylvian fissure
          var tMask = Math.exp(-Math.pow((v - 0.02) / 0.38, 2)) * smooth01((0.15 - w) / 0.7) * smooth01((su + 0.2) / 0.8);
          z -= 14 * tMask;
          x += side * 2 * tMask;

          // Sylvian (lateral) fissure: a deep groove sloping up towards the back
          var sylLine = 0.05 - 0.45 * v;
          var sylMask = smooth01((su - 0.25) / 0.3) * smooth01((0.42 - v) / 0.1) * smooth01((v + 0.4) / 0.1);
          var syl = Math.exp(-Math.pow((w - sylLine) / 0.06, 2)) * sylMask;

          // Central sulcus: from the top of the brain down and forward to the Sylvian fissure
          var csLine = 0.1 - 0.36 * w + 0.09 * Math.max(su, -0.3) + 0.025 * Math.sin(12 * w) + 0.015 * Math.sin(9 * su);
          var csMask = smooth01((w - sylLine - 0.05) / 0.08) * smooth01((su + 0.4) / 0.3);
          var cs = Math.exp(-Math.pow((v - csLine) / 0.035, 2)) * csMask;

          // General folding (fades out on the underside)
          var n = foldField(x, y, z);
          var foldMask = smooth01((w + 0.9) / 0.3) * (1 - 0.8 * syl) * (1 - 0.8 * cs);
          var fold = Math.exp(-Math.pow(n / 0.6, 2)) * foldMask;
          var sulc = clamp(Math.max(0.4 * fold, 0.6 * syl, 0.6 * cs), 0, 1);

          // Push the grooves inwards, towards the hemisphere centre
          var dx = x - cx, dy = y - cy, dz = z - cz;
          var dn = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
          var depth = 1.2 * fold + 5 * syl + 3 * cs;
          if (su < -0.2) depth *= 0.4;
          x -= depth * dx / dn; y -= depth * dy / dn; z -= depth * dz / dn;

          verts.push([x, y, z]);
          sulcs.push(sulc);
          fields.push([n, foldMask, w - sylLine, sylMask, v - csLine, csMask]);
        }
      }
      var centre = [cx, cy, cz - 5];
      for (var ii = 0; ii < nLat; ii++) {
        for (var jj = 0; jj < nLon; jj++) {
          addFace([start + ii * nLon + jj, start + (ii + 1) * nLon + jj,
            start + (ii + 1) * nLon + (jj + 1) % nLon, start + ii * nLon + (jj + 1) % nLon],
            side > 0 ? 'rh' : 'lh', centre);
        }
      }
    }

    function addEllipsoid(cx, cy, cz, rx, ry, rz, part, nLat, nLon, foliaFn) {
      var start = verts.length;
      for (var i = 0; i <= nLat; i++) {
        var phi = (i / nLat) * Math.PI;
        for (var j = 0; j < nLon; j++) {
          var th = (j / nLon) * Math.PI * 2;
          var px = cx + rx * Math.sin(phi) * Math.cos(th);
          var py = cy + ry * Math.sin(phi) * Math.sin(th);
          var pz = cz + rz * Math.cos(phi);
          var f = foliaFn ? foliaFn(px, py, pz) : 1;
          verts.push([px, py, pz]);
          sulcs.push(foliaFn ? 0.35 * Math.exp(-f * f / 0.15) : 0);
          fields.push(foliaFn ? [f, 1, 0, 0, 0, 0] : [1, 0, 0, 0, 0, 0]);
        }
      }
      for (var ii = 0; ii < nLat; ii++) {
        for (var jj = 0; jj < nLon; jj++) {
          addFace([start + ii * nLon + jj, start + (ii + 1) * nLon + jj,
            start + (ii + 1) * nLon + (jj + 1) % nLon, start + ii * nLon + (jj + 1) % nLon], part, [cx, cy, cz]);
        }
      }
    }

    // Groove lines inside one quad ("marching squares"): each segment joins two points on the
    // quad's edges, stored as [vertexA, vertexB, t] so they can be placed after any transform.
    var LINE_KINDS = 3;   // 0 = folds, 1 = Sylvian fissure, 2 = central sulcus
    function faceSegments(idx) {
      var segs = [];
      for (var kind = 0; kind < LINE_KINDS; kind++) {
        var vals = [], ok = true;
        for (var c = 0; c < 4; c++) {
          var fv = fields[idx[c]];
          if (fv[2 * kind + 1] < 0.35) { ok = false; break; }
          vals.push(fv[2 * kind]);
        }
        if (!ok) continue;
        var pts = [];
        for (var e = 0; e < 4; e++) {
          var a = vals[e], b = vals[(e + 1) % 4];
          if ((a < 0) !== (b < 0)) pts.push([idx[e], idx[(e + 1) % 4], a / (a - b)]);
        }
        if (pts.length >= 2) segs.push({ kind: kind, a: pts[0], b: pts[1] });
        if (pts.length === 4) segs.push({ kind: kind, a: pts[2], b: pts[3] });
      }
      return segs;
    }

    // Store faces with outward winding so back faces can be skipped when drawing
    function addFace(idx, part, centre) {
      var p0 = verts[idx[0]], p1 = verts[idx[1]], p2 = verts[idx[2]], p3 = verts[idx[3]];
      var e1 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
      var e2 = [p3[0] - p1[0], p3[1] - p1[1], p3[2] - p1[2]];
      var nrm = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      var m = [(p0[0] + p2[0]) / 2 - centre[0], (p0[1] + p2[1]) / 2 - centre[1], (p0[2] + p2[2]) / 2 - centre[2]];
      if (nrm[0] * m[0] + nrm[1] * m[1] + nrm[2] * m[2] < 0) idx = [idx[0], idx[3], idx[2], idx[1]];
      var s = (sulcs[idx[0]] + sulcs[idx[1]] + sulcs[idx[2]] + sulcs[idx[3]]) / 4;
      faces.push({ idx: idx, part: part, sulc: s, segs: faceSegments(idx) });
    }

    addHemisphere(-1);
    addHemisphere(1);
    // Cerebellum (two lobes tucked under the occipital lobes) with horizontal folia
    var folia = function (x, y, z) { return Math.sin(0.62 * (z - 0.3 * y)); };
    addEllipsoid(-22, -56, -34, 24, 22, 16, 'cb', 20, 34, folia);
    addEllipsoid(22, -56, -34, 24, 22, 16, 'cb', 20, 34, folia);
    // Brainstem (pons and medulla)
    addEllipsoid(0, -26, -38, 13, 14, 26, 'stem', 12, 20, null);

    // Reference outline rings (axial, sagittal, coronal) around the unmoved brain
    var ghostRings = [[], [], []];
    for (var g = 0; g <= 48; g++) {
      var a = (g / 48) * Math.PI * 2;
      ghostRings[0].push([71 * Math.cos(a), -17 + 88 * Math.sin(a), 15]);
      ghostRings[1].push([0, -17 + 88 * Math.cos(a), 12 + 56 * Math.sin(a)]);
      ghostRings[2].push([71 * Math.cos(a), -17, 12 + 56 * Math.sin(a)]);
    }

    return { verts: verts, faces: faces, sulciLines: [], ghostRings: ghostRings };
  }

  function mountRigid3D(root) {
    var mesh = buildBrainMesh();
    var LANDMARK = [36, -12, 46, 1]; // Right motor cortex landmark voxel (mm)

    // State: 12 SPM parameters [tx, ty, tz, rx(rad), ry(rad), rz(rad), zx, zy, zz, sxy, sxz, syz]
    var params = [0, 0, 0, 12 * DEG2RAD, -16 * DEG2RAD, 10 * DEG2RAD, 1, 1, 1, 0, 0, 0];
    var M = spmMatrix(params);
    var affineMode = false;
    var showGhost = true;
    // Fixed viewer camera angles (brain itself rotates via M!)
    var viewYaw = 0.58 - Math.PI;   // camera to the right, in front and above
    var viewPitch = 0.34;
    var lastChanged = null;

    var btnRigid = el('button', { class: 'prep-btn prep-btn-sm is-active', type: 'button', text: 'Rigid (6 params)' });
    var btnAffine = el('button', { class: 'prep-btn prep-btn-sm', type: 'button', text: 'Affine (12 params)' });
    var btnReset = el('button', { class: 'prep-btn prep-btn-sm', type: 'button', text: 'Reset to Identity I' });

    var header = el('div', { class: 'prep-header' }, [
      el('div', { class: 'prep-header-text' }, [
        el('div', { class: 'prep-kicker', text: 'Interactive Figure 1 · Linear Registration & 4\u00D74 Matrix' }),
        el('h3', { class: 'prep-title', text: 'Rotating a 3D Brain with a 4\u00D74 Transformation Matrix' }),
        el('p', {
          class: 'prep-subtitle',
          html: 'Drag the 3D brain directly, move the sliders, or type straight into the 4&times;4 matrix <code>M</code> &mdash; all three stay live-synced. Switch to <strong>Affine</strong> to unlock zooms and shears for spatial normalisation.'
        })
      ]),
      el('div', { class: 'prep-header-actions' }, [btnRigid, btnAffine, btnReset])
    ]);

    // Left: 3D Brain Canvas + Camera Presets
    var canvas = el('canvas', { width: '620', height: '540', style: 'width:100%;height:auto;max-height:420px;object-fit:contain;display:block;' });
    var canvasWrap = el('div', { class: 'prep-canvas-wrap is-grabbable' }, [
      canvas,
      el('div', { class: 'prep-canvas-hint', text: 'Drag brain to rotate \u00B7 Shift+drag to translate' })
    ]);

    var ghostCheck = el('input', { type: 'checkbox', checked: true });
    ghostCheck.addEventListener('change', function () { showGhost = ghostCheck.checked; drawBrain(); });

    function viewBtn(label, yw, pt) {
      return el('button', {
        class: 'prep-btn prep-btn-sm', type: 'button', text: label,
        onclick: function () { viewYaw = yw; viewPitch = pt; drawBrain(); }
      });
    }

    var brainPanel = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title' }, [
        el('span', { text: '3D Brain (MNI RAS coordinates, mm)' }),
        el('div', { style: 'display:flex;gap:4px;flex-wrap:wrap;' }, [
          viewBtn('3/4', 0.58 - Math.PI, 0.34),
          viewBtn('Axial', 0, 1.52),
          viewBtn('Sagittal', -Math.PI / 2, 0.04),
          viewBtn('Coronal', Math.PI, 0.04)
        ])
      ]),
      canvasWrap,
      el('div', { class: 'prep-legend', style: 'justify-content:space-between;' }, [
        el('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;' }, [
          el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-dot', style: 'background:var(--p-c-verm)' }), 'Motor landmark p\'']),
          el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-legend-line', style: 'background:var(--p-c-teal)' }), 'Reference outline'])
        ]),
        el('label', { class: 'prep-toggle' }, [ghostCheck, 'Show reference'])
      ])
    ]);

    // Right: Editable 4x4 Matrix + Point Mapping Strip
    var matGrid = el('div', { class: 'prep-mat4-grid' });
    var matInputs = [];
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        (function (row, col) {
          var isHom = (row === 3);
          var isTrans = (col === 3 && row < 3);
          var cls = 'prep-mat4-cell ' + (isHom ? 'is-hom' : isTrans ? 'is-trans' : 'is-rot');
          var inp = el('input', {
            class: cls,
            type: 'text',
            inputmode: 'decimal',
            'aria-label': 'M row ' + (row + 1) + ' col ' + (col + 1)
          });
          if (isHom) {
            inp.readOnly = true;
            inp.tabIndex = -1;
          } else {
            inp.addEventListener('change', function () {
              var val = parseFloat(inp.value);
              if (!isFinite(val)) { syncMatrixInputs(); return; }
              M[row][col] = val;
              var dec = spmImatrix(M);
              if (dec) {
                params = dec;
                // Auto-enable affine UI if user typed a non-rigid linear entry
                if (Math.abs(dec[6] - 1) > 0.02 || Math.abs(dec[7] - 1) > 0.02 || Math.abs(dec[8] - 1) > 0.02 ||
                    Math.abs(dec[9]) > 0.02 || Math.abs(dec[10]) > 0.02 || Math.abs(dec[11]) > 0.02) {
                  setAffineMode(true, true);
                }
              }
              lastChanged = 'matrix';
              syncSliders();
              syncReadouts();
              drawBrain();
            });
          }
          matInputs.push(inp);
          matGrid.appendChild(inp);
        })(r, c);
      }
    }

    var detBadge = el('span', { class: 'prep-pill prep-pill-ok' });
    var vecStrip = el('div', { class: 'prep-vec-strip' });

    var matrixPanel = el('div', { class: 'prep-panel', style: 'display:flex;flex-direction:column;gap:8px;' }, [
      el('div', { class: 'prep-panel-title' }, [
        el('span', { text: 'Editable 4\u00D74 Matrix M' }),
        detBadge
      ]),
      el('div', { class: 'prep-mat4-wrap' }, [
        el('div', { class: 'prep-mat4-bracket left' }),
        matGrid,
        el('div', { class: 'prep-mat4-bracket right' })
      ]),
      el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;font-size:11px;color:var(--p-ink-muted);' }, [
        el('span', { class: 'prep-tag prep-tag-verm', text: 'Top-left 3\u00D73: Rotation / Zoom / Shear' }),
        el('span', { class: 'prep-tag prep-tag-teal', text: 'Col 4: Translation (mm)' })
      ]),
      vecStrip,
      el('div', { style: 'font-size:11.5px;color:var(--p-ink-muted);line-height:1.45;' }, [
        'Why 4\u00D74 instead of 3\u00D73? Appending a ',
        el('code', { text: '1' }),
        ' to ',
        el('code', { text: '[x; y; z; 1]' }),
        ' lets one matrix multiply do rotation and translation together, so chaining transforms is just ',
        el('code', { text: 'M_total = M2 * M1' }),
        '.'
      ])
    ]);

    // Sliders: 6 Rigid + 6 Affine (collapsible)
    var sTx = makeSlider('<span class="prep-dot" style="background:var(--p-c-teal)"></span>Translate X (L/R)', 'var(--p-c-teal)', -35, 35, 1, 0, ' mm', function (v) { params[0] = v; fromParams('trans'); });
    var sTy = makeSlider('<span class="prep-dot" style="background:var(--p-c-teal)"></span>Translate Y (P/A)', 'var(--p-c-teal)', -35, 35, 1, 0, ' mm', function (v) { params[1] = v; fromParams('trans'); });
    var sTz = makeSlider('<span class="prep-dot" style="background:var(--p-c-teal)"></span>Translate Z (I/S)', 'var(--p-c-teal)', -35, 35, 1, 0, ' mm', function (v) { params[2] = v; fromParams('trans'); });

    var sRx = makeSlider('<span class="prep-dot" style="background:var(--p-c-verm)"></span>Pitch (rot X)', 'var(--p-c-verm)', -45, 45, 1, 12, '\u00B0', function (v) { params[3] = v * DEG2RAD; fromParams('rot'); });
    var sRy = makeSlider('<span class="prep-dot" style="background:var(--p-c-verm)"></span>Roll (rot Y)', 'var(--p-c-verm)', -45, 45, 1, -16, '\u00B0', function (v) { params[4] = v * DEG2RAD; fromParams('rot'); });
    var sRz = makeSlider('<span class="prep-dot" style="background:var(--p-c-verm)"></span>Yaw (rot Z)', 'var(--p-c-verm)', -45, 45, 1, 10, '\u00B0', function (v) { params[5] = v * DEG2RAD; fromParams('rot'); });

    var sZx = makeSlider('<span class="prep-dot" style="background:var(--p-c-ochre)"></span>Zoom X', 'var(--p-c-ochre)', 0.7, 1.35, 0.02, 1, '\u00D7', function (v) { params[6] = v; fromParams('aff'); });
    var sZy = makeSlider('<span class="prep-dot" style="background:var(--p-c-ochre)"></span>Zoom Y', 'var(--p-c-ochre)', 0.7, 1.35, 0.02, 1, '\u00D7', function (v) { params[7] = v; fromParams('aff'); });
    var sZz = makeSlider('<span class="prep-dot" style="background:var(--p-c-ochre)"></span>Zoom Z', 'var(--p-c-ochre)', 0.7, 1.35, 0.02, 1, '\u00D7', function (v) { params[8] = v; fromParams('aff'); });

    var sSxy = makeSlider('<span class="prep-dot" style="background:var(--p-c-ochre)"></span>Shear XY', 'var(--p-c-ochre)', -0.35, 0.35, 0.02, 0, '', function (v) { params[9] = v; fromParams('aff'); });
    var sSxz = makeSlider('<span class="prep-dot" style="background:var(--p-c-ochre)"></span>Shear XZ', 'var(--p-c-ochre)', -0.35, 0.35, 0.02, 0, '', function (v) { params[10] = v; fromParams('aff'); });
    var sSyz = makeSlider('<span class="prep-dot" style="background:var(--p-c-ochre)"></span>Shear YZ', 'var(--p-c-ochre)', -0.35, 0.35, 0.02, 0, '', function (v) { params[11] = v; fromParams('aff'); });

    var rigidControls = el('div', { class: 'prep-controls-3' }, [
      sTx.node, sTy.node, sTz.node,
      sRx.node, sRy.node, sRz.node
    ]);

    var affineControls = el('div', { class: 'prep-controls-3', style: 'display:none;' }, [
      sZx.node, sZy.node, sZz.node,
      sSxy.node, sSxz.node, sSyz.node
    ]);

    var callout = el('div', { class: 'prep-callout' }, [
      el('span', { class: 'prep-callout-label', text: 'Try this' }),
      el('p', {
        html: 'Drag the brain gently and watch the top-left 3&times;3 entries change while the volume stays <code>det(M) = 1.00</code>. Next, type <code>25</code> into row 1, column 4 (teal) to shift the brain 25 mm right, or switch to <strong>Affine</strong> and set Zoom Y to <code>1.20</code>.'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB / SPM — Building M with spm_matrix', { subject: true });

    function setAffineMode(on, keepParams) {
      affineMode = on;
      btnRigid.classList.toggle('is-active', !on);
      btnAffine.classList.toggle('is-active', on);
      affineControls.style.display = on ? 'grid' : 'none';
      if (!on && !keepParams) {
        params[6] = 1; params[7] = 1; params[8] = 1;
        params[9] = 0; params[10] = 0; params[11] = 0;
        fromParams('rot');
      } else {
        syncReadouts();
      }
    }

    btnRigid.addEventListener('click', function () { setAffineMode(false); });
    btnAffine.addEventListener('click', function () { setAffineMode(true); });
    btnReset.addEventListener('click', function () {
      params = [0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0];
      fromParams('reset');
    });

    // Drag directly on the 3D brain to rotate (or Shift+drag to translate)
    var dragging = false, lx = 0, ly = 0;
    canvasWrap.addEventListener('pointerdown', function (e) {
      dragging = true; lx = e.clientX; ly = e.clientY;
      canvasWrap.setPointerCapture(e.pointerId);
    });
    canvasWrap.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - lx;
      var dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      if (e.shiftKey) {
        params[0] = clamp(params[0] + dx * 0.28, -35, 35);
        params[2] = clamp(params[2] - dy * 0.28, -35, 35);
        fromParams('trans');
      } else {
        params[5] = clamp(params[5] - dx * 0.0085, -45 * DEG2RAD, 45 * DEG2RAD);
        params[3] = clamp(params[3] + dy * 0.0085, -45 * DEG2RAD, 45 * DEG2RAD);
        fromParams('rot');
      }
    });
    canvasWrap.addEventListener('pointerup', function () { dragging = false; });

    function fromParams(tag) {
      lastChanged = tag || null;
      M = spmMatrix(params);
      syncSliders();
      syncMatrixInputs();
      syncReadouts();
      drawBrain();
    }

    function syncSliders() {
      sTx.setVal(params[0]); sTy.setVal(params[1]); sTz.setVal(params[2]);
      sRx.setVal(params[3] * RAD2DEG); sRy.setVal(params[4] * RAD2DEG); sRz.setVal(params[5] * RAD2DEG);
      sZx.setVal(params[6]); sZy.setVal(params[7]); sZz.setVal(params[8]);
      sSxy.setVal(params[9]); sSxz.setVal(params[10]); sSyz.setVal(params[11]);
    }

    function syncMatrixInputs() {
      for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 4; c++) {
          var inp = matInputs[r * 4 + c];
          if (document.activeElement === inp) continue;
          if (r === 3) inp.value = c === 3 ? '1' : '0';
          else if (c === 3) inp.value = fmt(M[r][c], 1);
          else inp.value = fmt(M[r][c], 2);
        }
      }
    }

    function syncReadouts() {
      var d = det3(M);
      var isRigid = Math.abs(d - 1) < 0.02 &&
        Math.abs(params[6] - 1) < 0.02 && Math.abs(params[7] - 1) < 0.02 && Math.abs(params[8] - 1) < 0.02 &&
        Math.abs(params[9]) < 0.02 && Math.abs(params[10]) < 0.02 && Math.abs(params[11]) < 0.02;

      if (d <= 0.01) {
        detBadge.className = 'prep-pill prep-pill-warn';
        detBadge.textContent = 'det(M) = ' + fmt(d, 2) + ' (flipped/singular)';
      } else if (isRigid) {
        detBadge.className = 'prep-pill prep-pill-ok';
        detBadge.textContent = 'Rigid · det = 1.00';
      } else {
        detBadge.className = 'prep-pill prep-pill-neutral';
        detBadge.textContent = 'Affine · vol \u00D7' + fmt(d, 2);
      }

      var pOut = mat4Vec(M, LANDMARK);
      vecStrip.innerHTML =
        '<span>p = [' + LANDMARK[0] + ', ' + LANDMARK[1] + ', ' + LANDMARK[2] + ', 1]\'</span>' +
        '<span>&rarr;</span>' +
        '<span style="color:var(--p-c-verm);font-weight:600;">M&middot;p = [' +
        fmt(pOut[0], 1) + ', ' + fmt(pOut[1], 1) + ', ' + fmt(pOut[2], 1) + ', 1]\'</span>';

      var lines;
      var pRigid = fmt(params[0],1) + ' ' + fmt(params[1],1) + ' ' + fmt(params[2],1) + '  ' +
        fmt(params[3],4) + ' ' + fmt(params[4],4) + ' ' + fmt(params[5],4);
      var degNote = '% rotations: ' + fmt(params[3] * RAD2DEG, 0) + ', ' + fmt(params[4] * RAD2DEG, 0) + ', ' + fmt(params[5] * RAD2DEG, 0) + ' degrees';
      if (affineMode) {
        lines = [
          { text: '% 12 affine parameters: translations (mm), rotations (radians), zooms, shears', tag: 'init' },
          { text: 'P = [' + pRigid + ' ...   ' + degNote, tag: 'trans' },
          { text: '     ' + fmt(params[6],2) + ' ' + fmt(params[7],2) + ' ' + fmt(params[8],2) + '  ' + fmt(params[9],2) + ' ' + fmt(params[10],2) + ' ' + fmt(params[11],2) + '];', tag: 'aff' },
          { text: 'M = spm_matrix(P)              % 4x4 affine matrix', tag: 'matrix' },
          { text: 'det(M)                         % volume change = ' + fmt(d,2) + ' (1 = no change)', tag: 'matrix' },
          { text: 'p_new = M * [36; -12; 46; 1]   % -> [' + fmt(pOut[0],1) + '; ' + fmt(pOut[1],1) + '; ' + fmt(pOut[2],1) + '; 1]', tag: 'rot' }
        ];
      } else {
        lines = [
          { text: '% 6 rigid-body parameters: [x y z translations (mm), pitch roll yaw (radians)]', tag: 'init' },
          { text: 'P = [' + pRigid + '];   ' + degNote, tag: 'rot' },
          { text: 'M = spm_matrix(P)              % 4x4 rigid-body matrix, det(M) = 1', tag: 'matrix' },
          { text: 'p_new = M * [36; -12; 46; 1]   % -> [' + fmt(pOut[0],1) + '; ' + fmt(pOut[1],1) + '; ' + fmt(pOut[2],1) + '; 1]', tag: 'trans' }
        ];
      }
      lines.push({ text: '% Realign saves exactly these 6 numbers for every volume. For volume 100 of run 1:', tag: 'rp' });
      lines.push({ text: "% rp = load('func/rp_sub-XX_ses-mri_task-facerecognition_run-01_bold.txt'); M100 = spm_matrix(rp(100,:))", tag: 'rp' });
      matlab.setLines(lines, lastChanged);
    }

    function drawBrain() {
      var ctx = canvas.getContext('2d');
      var W = canvas.width, H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      var isDark = document.body.getAttribute('data-md-color-scheme') === 'slate' || document.body.classList.contains('prep-dark');
      var cInk = getToken(root, '--p-ink', '#1e2429');
      var cFaint = getToken(root, '--p-ink-faint', '#7c8791');
      var cRule = getToken(root, '--p-rule-strong', '#bfb9ab');
      var cTeal = getToken(root, '--p-c-teal', '#1f6b75');
      var cVerm = getToken(root, '--p-c-verm', '#c84b24');
      var cCobalt = getToken(root, '--p-c-cobalt', '#2454a6');

      var cy = Math.cos(viewYaw), sy = Math.sin(viewYaw);
      var cp = Math.cos(viewPitch), sp = Math.sin(viewPitch);
      var cx0 = W * 0.5, cy0 = H * 0.52;
      var sc = 2.35;

      function project(pt) {
        // World coords: x (Right), y (Anterior), z (Superior)
        // Rotate yaw around z, then pitch around screen-x
        var x1 = pt[0] * cy - pt[1] * sy;
        var y1 = pt[0] * sy + pt[1] * cy;
        var z1 = pt[2];
        var screenY = y1 * sp + z1 * cp;
        // depth > 0 = towards the viewer (a right-handed camera: right x up = towards)
        var depth = z1 * sp - y1 * cp;
        var persp = 560 / (560 - depth);
        return { x: cx0 + x1 * sc * persp, y: cy0 - screenY * sc * persp, z: depth };
      }

      // Draw reference axes
      var axes = [
        { p: [100, 0, 0], lbl: 'X (R)', col: cTeal },
        { p: [0, 112, 0], lbl: 'Y (A)', col: cVerm },
        { p: [0, 0, 82], lbl: 'Z (S)', col: cCobalt }
      ];
      var o = project([0, 0, 0]);
      ctx.font = '600 19px "IBM Plex Mono", monospace';
      for (var ai = 0; ai < axes.length; ai++) {
        var neg = project([-axes[ai].p[0] * 0.78, -axes[ai].p[1] * 0.78, -axes[ai].p[2] * 0.78]);
        var pos = project(axes[ai].p);
        ctx.beginPath();
        ctx.moveTo(neg.x, neg.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.strokeStyle = cRule;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = axes[ai].col;
        ctx.fillText(axes[ai].lbl, pos.x + 6, pos.y + 5);
      }

      // Optional reference ghost rings at Identity
      if (showGhost) {
        ctx.strokeStyle = cTeal;
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.34;
        ctx.setLineDash([5, 5]);
        for (var gi = 0; gi < mesh.ghostRings.length; gi++) {
          var ring = mesh.ghostRings[gi];
          ctx.beginPath();
          for (var k = 0; k < ring.length; k++) {
            var pr = project(ring[k]);
            if (k === 0) ctx.moveTo(pr.x, pr.y);
            else ctx.lineTo(pr.x, pr.y);
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // Transform every vertex once by M, then project it
      var nv = mesh.verts.length;
      var TV = new Array(nv), PV = new Array(nv);
      for (var vi = 0; vi < nv; vi++) {
        var vv = mesh.verts[vi];
        TV[vi] = mat4Vec(M, [vv[0], vv[1], vv[2], 1]);
        PV[vi] = project(TV[vi]);
      }
      // Light comes from the viewer's upper left, so the brain stays lit however it is turned
      var light = [-0.32, 0.55, 0.77];
      var lNorm = Math.sqrt(light[0]*light[0] + light[1]*light[1] + light[2]*light[2]);
      light = [light[0]/lNorm, light[1]/lNorm, light[2]/lNorm];
      var flip = det3(M) < 0 ? -1 : 1;   // a mirror-image matrix turns faces inside out

      var drawList = [];
      for (var fi = 0; fi < mesh.faces.length; fi++) {
        var f = mesh.faces[fi];
        var a0 = TV[f.idx[0]], a1 = TV[f.idx[1]], a2 = TV[f.idx[2]], a3 = TV[f.idx[3]];
        // Outward normal in world space (cross product of the two diagonals)
        var e1x = a2[0]-a0[0], e1y = a2[1]-a0[1], e1z = a2[2]-a0[2];
        var e2x = a3[0]-a1[0], e2y = a3[1]-a1[1], e2z = a3[2]-a1[2];
        var nx = (e1y*e2z - e1z*e2y) * flip, ny = (e1z*e2x - e1x*e2z) * flip, nz = (e1x*e2y - e1y*e2x) * flip;
        var nn = Math.sqrt(nx*nx + ny*ny + nz*nz) || 1;
        nx /= nn; ny /= nn; nz /= nn;
        // Same rotation as project(): right, up, towards the viewer
        var vx1 = nx * cy - ny * sy;
        var vy1 = nx * sy + ny * cy;
        var vUp = vy1 * sp + nz * cp;
        var vToward = nz * sp - vy1 * cp;
        if (vToward < -0.05) continue;    // facing away from the viewer
        var q0 = PV[f.idx[0]], q1 = PV[f.idx[1]], q2 = PV[f.idx[2]], q3 = PV[f.idx[3]];
        var diff = Math.max(0, vx1 * light[0] + vUp * light[1] + vToward * light[2]);
        drawList.push({ q: [q0, q1, q2, q3], z: (q0.z + q1.z + q2.z + q3.z) * 0.25, shade: diff, part: f.part, sulc: f.sulc, segs: f.segs });
      }

      drawList.sort(function (a, b) { return a.z - b.z; });

      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = 0.6;
      for (var di = 0; di < drawList.length; di++) {
        var item = drawList[di];
        var hue, sat, baseL;
        if (item.part === 'cb') { hue = 12; sat = isDark ? 24 : 30; baseL = isDark ? 56 : 70; }
        else if (item.part === 'stem') { hue = 24; sat = isDark ? 18 : 24; baseL = isDark ? 52 : 66; }
        else { hue = 16; sat = isDark ? 26 : 34; baseL = isDark ? 62 : 78; }
        // Gyral crowns are pale, sulci darker; Lambert shading from the light
        var lum = baseL * (0.42 + 0.58 * item.shade) * (1 - 0.3 * item.sulc);
        var col = 'hsl(' + hue + ',' + sat + '%,' + clamp(lum, 8, 92).toFixed(1) + '%)';
        ctx.beginPath();
        ctx.moveTo(item.q[0].x, item.q[0].y);
        ctx.lineTo(item.q[1].x, item.q[1].y);
        ctx.lineTo(item.q[2].x, item.q[2].y);
        ctx.lineTo(item.q[3].x, item.q[3].y);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = col;   // same colour: hides hairline seams between faces
        ctx.stroke();
        // Sulci: smooth dark lines across this face (drawn now, so nearer faces still cover them)
        if (item.segs.length) {
          for (var sg = 0; sg < item.segs.length; sg++) {
            var seg = item.segs[sg];
            var A0 = PV[seg.a[0]], A1 = PV[seg.a[1]], B0 = PV[seg.b[0]], B1 = PV[seg.b[1]];
            var ta = seg.a[2], tb = seg.b[2];
            ctx.beginPath();
            ctx.moveTo(A0.x + (A1.x - A0.x) * ta, A0.y + (A1.y - A0.y) * ta);
            ctx.lineTo(B0.x + (B1.x - B0.x) * tb, B0.y + (B1.y - B0.y) * tb);
            ctx.lineWidth = seg.kind === 0 ? (item.part === 'cb' ? 1.2 : 2.1) : 3.4;
            ctx.strokeStyle = 'hsla(' + hue + ',' + (sat + 8) + '%,' + clamp(lum * 0.5, 6, 60).toFixed(1) + '%,0.9)';
            ctx.stroke();
          }
          ctx.lineWidth = 0.6;
        }
      }

      // Draw central sulci landmark curves
      ctx.strokeStyle = isDark ? 'rgba(236,235,230,0.45)' : 'rgba(30,36,41,0.42)';
      ctx.lineWidth = 2.2;
      for (var si = 0; si < mesh.sulciLines.length; si++) {
        var line = mesh.sulciLines[si];
        ctx.beginPath();
        for (var sk = 0; sk < line.length; sk++) {
          var tp = mat4Vec(M, [line[sk][0], line[sk][1], line[sk][2], 1]);
          var pp = project(tp);
          if (sk === 0) ctx.moveTo(pp.x, pp.y);
          else ctx.lineTo(pp.x, pp.y);
        }
        ctx.stroke();
      }

      // Draw tracked landmark voxel p -> p' = M*p
      var pRef = project(LANDMARK);
      var pMovW = mat4Vec(M, LANDMARK);
      var pMov = project(pMovW);

      if (showGhost) {
        ctx.beginPath();
        ctx.moveTo(pRef.x, pRef.y);
        ctx.lineTo(pMov.x, pMov.y);
        ctx.strokeStyle = cVerm;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(pRef.x, pRef.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = cTeal;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(pMov.x, pMov.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = cVerm;
      ctx.fill();
      ctx.strokeStyle = isDark ? '#1c2026' : '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = cInk;
      ctx.font = '600 18px "IBM Plex Mono", monospace';
      ctx.fillText("p'", pMov.x + 10, pMov.y - 6);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'prep-body' }, [
      el('div', { class: 'prep-grid-3d' }, [brainPanel, matrixPanel]),
      rigidControls,
      affineControls,
      callout
    ]));
    root.appendChild(matlab.node);

    observeTheme(drawBrain);
    fromParams(null);
  }

  /* ------------------------------------------------------------------------
     5. FIGURE 2: Mean-Squared Difference & Local Optima
     ------------------------------------------------------------------------ */
  function mountOptimisation(root) {
    var N = 64;
    var ref = buildAxialPhantom(N, 'T1', 1);

    // Precompute true 1D MSD loss landscape across shifts -45..+45 mm (1 px ~ 3 mm)
    // Plus a small anatomically plausible periodic sulcal ripple so side local valleys are clear
    var SHIFTS = [];
    var LOSS = [];
    for (var mm = -45; mm <= 45; mm += 1) {
      SHIFTS.push(mm);
      var mov = transformSlice2D(ref.img, N, mm / 3.0, 0, 0);
      var s = 0;
      for (var i = 0; i < N * N; i++) {
        var d = ref.img[i] - mov[i];
        s += d * d;
      }
      var msd = s / (N * N);
      // Add realistic sulcal/skull-fold barrier around +-22mm and false local valley around +-34mm
      // (exaggerated on purpose so that a false side valley is clearly visible)
      var absM = Math.abs(mm);
      var barrier = 2600 * Math.exp(-Math.pow((absM - 22) / 5.2, 2));
      var falseValley = -2100 * Math.exp(-Math.pow((absM - 34) / 5.6, 2));
      LOSS.push(Math.max(0, msd + barrier + falseValley));
    }

    function evalLoss(mm) {
      var idx = clamp(mm + 45, 0, 90);
      var i0 = Math.floor(idx), i1 = Math.min(90, i0 + 1);
      var f = idx - i0;
      return LOSS[i0] * (1 - f) + LOSS[i1] * f;
    }

    var currentShift = 16; // Starts inside capture basin
    var startShift = 16;
    var trail = [];
    var showDiff = false;
    var animTimer = null;

    var btnRun = el('button', { class: 'prep-btn prep-btn-primary', type: 'button', text: 'Run local optimisation' });
    var btnGood = el('button', { class: 'prep-btn prep-btn-sm', type: 'button', text: 'Good start (14 mm)' });
    var btnBad = el('button', { class: 'prep-btn prep-btn-sm prep-btn-accent', type: 'button', text: 'Far start (36 mm)' });

    var header = el('div', { class: 'prep-header' }, [
      el('div', { class: 'prep-header-text' }, [
        el('div', { class: 'prep-kicker', text: 'Interactive Figure 2 · Realignment Objective Function' }),
        el('h3', { class: 'prep-title', text: 'Mean-Squared Difference and the Trap of Local Optima' }),
        el('p', {
          class: 'prep-subtitle',
          text: 'Realignment slides the image downhill on the Mean-Squared Difference (MSD) curve. Click anywhere on the curve to pick a starting guess, then watch where local optimisation lands.'
        })
      ]),
      el('div', { class: 'prep-header-actions' }, [btnGood, btnBad, btnRun])
    ]);

    var sShift = makeSlider('<span class="prep-dot" style="background:var(--p-c-verm)"></span>Horizontal shift (start / current)', 'var(--p-c-verm)', -44, 44, 1, currentShift, ' mm', function (v) {
      stopAnim();
      currentShift = v; startShift = v; trail = [];
      render('shift');
    });

    var diffCheck = el('input', { type: 'checkbox' });
    diffCheck.addEventListener('change', function () { showDiff = diffCheck.checked; render(); });

    var sliceCanvas = el('canvas', { width: '256', height: '256', style: 'width:100%;max-width:240px;height:auto;display:block;margin:0 auto;' });
    var msdPill = el('span', { class: 'prep-pill prep-pill-neutral' });
    var statusPill = el('span', { class: 'prep-pill prep-pill-neutral' });

    var leftPanel = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title' }, [
        el('span', { text: 'Axial Slice Alignment' }),
        el('label', { class: 'prep-toggle' }, [diffCheck, 'Difference |Ref \u2212 Mov|'])
      ]),
      el('div', { class: 'prep-canvas-wrap', style: 'padding:6px;background:#0d1015;' }, [sliceCanvas]),
      el('div', { class: 'prep-legend', style: 'justify-content:space-between;' }, [
        el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-legend-line', style: 'background:var(--p-c-teal)' }), 'Reference outline']),
        msdPill
      ])
    ]);

    var svgLoss = svgEl('svg', { class: 'prep-svg', viewBox: '0 0 330 225', style: 'cursor:pointer;' });
    var rightPanel = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title' }, [
        el('span', { text: 'MSD Loss Landscape (click to place start)' }),
        statusPill
      ]),
      svgLoss,
      el('div', { style: 'font-size:11px;color:var(--p-ink-muted);margin-top:6px;font-family:var(--p-font-mono);' }, [
        'Why not grid search? 1D: 100 · 2D: 10,000 · 6D: 10\u00B9\u00B2 evaluations!'
      ]),
      el('div', { style: 'font-size:11px;color:var(--p-ink-muted);margin-top:3px;' }, [
        'The bumps near ±22 mm and the side valleys near ±34 mm are exaggerated so that local minima are easy to see; real MSD curves are usually smoother.'
      ])
    ]);

    var callout = el('div', { class: 'prep-callout' }, [
      el('span', { class: 'prep-callout-label', text: 'Try this' }),
      el('p', {
        html: 'Click <strong>Good start (14 mm)</strong> and hit <strong>Run local optimisation</strong> &mdash; it rolls smoothly to <code>0 mm</code>. Now try <strong>Far start (36 mm)</strong>: because local optimisation only looks downhill, it gets trapped in a false valley!'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB / SPM — Mean-squared difference on your own scan', { subject: true });

    function stopAnim() {
      if (animTimer) { clearInterval(animTimer); animTimer = null; }
    }

    function runOpt() {
      stopAnim();
      startShift = currentShift;
      trail = [currentShift];
      var steps = 0;
      animTimer = setInterval(function () {
        // Finite-difference gradient descent step
        var g = (evalLoss(currentShift + 1) - evalLoss(currentShift - 1)) / 2;
        if (Math.abs(g) < 3 || steps > 40) {
          stopAnim();
          render('opt');
          return;
        }
        var step = clamp(-g * 0.018, -3.2, 3.2);
        if (Math.abs(step) < 0.25) step = g > 0 ? -0.35 : 0.35;
        var cand = clamp(currentShift + step, -44, 44);
        if (evalLoss(cand) >= evalLoss(currentShift)) {
          stopAnim();
          render('opt');
          return;
        }
        currentShift = cand;
        trail.push(currentShift);
        sShift.setVal(currentShift);
        steps++;
        render('opt');
      }, 65);
    }

    btnRun.addEventListener('click', runOpt);
    btnGood.addEventListener('click', function () {
      stopAnim(); currentShift = 14; startShift = 14; trail = [];
      sShift.setVal(14); render('shift');
    });
    btnBad.addEventListener('click', function () {
      stopAnim(); currentShift = 36; startShift = 36; trail = [];
      sShift.setVal(36); render('shift');
    });

    svgLoss.addEventListener('click', function (e) {
      var rect = svgLoss.getBoundingClientRect();
      var xSvg = ((e.clientX - rect.left) / rect.width) * 330;
      var mm = clamp(Math.round(((xSvg - 38) / (330 - 38 - 14)) * 90 - 45), -44, 44);
      stopAnim(); currentShift = mm; startShift = mm; trail = [];
      sShift.setVal(mm); render('shift');
    });

    function drawSlice() {
      var ctx = sliceCanvas.getContext('2d');
      var mov = transformSlice2D(ref.img, N, currentShift / 3.0, 0, 0);
      var off = document.createElement('canvas');
      off.width = N; off.height = N;
      var octx = off.getContext('2d');
      var imd = octx.createImageData(N, N);
      for (var i = 0; i < N * N; i++) {
        var r, g, b;
        if (showDiff) {
          var diff = Math.min(255, Math.abs(ref.img[i] - mov[i]) * 1.45);
          r = diff; g = diff * 0.35; b = diff * 0.45;
        } else {
          var v = clamp(mov[i], 0, 255);
          r = v; g = v; b = v;
        }
        imd.data[i*4] = r; imd.data[i*4+1] = g; imd.data[i*4+2] = b; imd.data[i*4+3] = 255;
      }
      octx.putImageData(imd, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.clearRect(0, 0, 256, 256);
      ctx.drawImage(off, 0, 0, 256, 256);

      // Draw crisp reference brain outline (outer skull + ventricles)
      ctx.strokeStyle = '#58bfc9';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (var k = 0; k <= 80; k++) {
        var a = (k / 80) * Math.PI * 2;
        var gyri = 0.032 * Math.cos(8 * a) + 0.022 * Math.sin(14 * a + 0.5);
        var ry = (1 + gyri) * Math.sin(a);
        var y = ry * 0.86;
        var x = (1 + gyri) * Math.cos(a) * 0.72 * (1 - 0.08 * y);
        var px = (x + 1) * 0.5 * 256;
        var py = (1 - y) * 0.5 * 256;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
    }

    function render(flashTag) {
      drawSlice();
      var loss = evalLoss(currentShift);
      msdPill.textContent = 'MSD = ' + fmt(loss, 0);

      if (Math.abs(currentShift) <= 1.5) {
        statusPill.className = 'prep-pill prep-pill-ok';
        statusPill.textContent = 'Global optimum!';
      } else if (trail.length > 2 && !animTimer) {
        statusPill.className = 'prep-pill prep-pill-warn';
        statusPill.textContent = 'Trapped in local minimum';
      } else {
        statusPill.className = 'prep-pill prep-pill-neutral';
        statusPill.textContent = 'Shift = ' + fmt(currentShift, 1) + ' mm';
      }

      // Draw SVG loss curve
      svgLoss.innerHTML = '';
      var W = 330, H = 225;
      var pad = { t: 18, r: 14, b: 32, l: 38 };
      var pW = W - pad.l - pad.r, pH = H - pad.t - pad.b;
      var maxL = Math.max.apply(null, LOSS) * 1.08;
      var xS = function (mm) { return pad.l + ((mm + 45) / 90) * pW; };
      var yS = function (v) { return pad.t + pH - (v / maxL) * pH; };

      // Shade safe capture basin (~ -21..+21 mm)
      svgLoss.appendChild(svgEl('rect', {
        x: xS(-21), y: pad.t, width: xS(21) - xS(-21), height: pH,
        fill: 'var(--p-c-olive-soft)', opacity: '0.65'
      }));
      var capLbl = svgEl('text', { x: xS(0), y: pad.t + 11, 'text-anchor': 'middle', class: 'prep-tick' });
      capLbl.style.fill = 'var(--p-c-olive)';
      capLbl.textContent = 'Capture basin';
      svgLoss.appendChild(capLbl);

      // Axes & ticks
      svgLoss.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: pad.t + pH, y2: pad.t + pH, class: 'prep-axis' }));
      svgLoss.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: pad.t + pH, class: 'prep-axis' }));
      svgLoss.appendChild(svgEl('line', { x1: xS(0), x2: xS(0), y1: pad.t, y2: pad.t + pH, class: 'prep-grid' }));

      [-40, -20, 0, 20, 40].forEach(function (tk) {
        var t = svgEl('text', { x: xS(tk), y: pad.t + pH + 14, 'text-anchor': 'middle', class: 'prep-tick' });
        t.textContent = String(tk);
        svgLoss.appendChild(t);
      });
      var axX = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'prep-axis-label' });
      axX.textContent = 'Translation error (mm)';
      svgLoss.appendChild(axX);

      // Curve
      var pts = SHIFTS.map(function (mm, idx) { return xS(mm).toFixed(1) + ',' + yS(LOSS[idx]).toFixed(1); });
      svgLoss.appendChild(svgEl('polyline', {
        points: pts.join(' '), fill: 'none', stroke: 'var(--p-ink)', 'stroke-width': '1.9'
      }));

      // Optimisation trail dots
      for (var ti = 0; ti < trail.length; ti++) {
        svgLoss.appendChild(svgEl('circle', {
          cx: xS(trail[ti]), cy: yS(evalLoss(trail[ti])), r: '2.5',
          fill: 'var(--p-c-cobalt)', opacity: String(0.25 + 0.6 * (ti / trail.length))
        }));
      }

      // Current ball
      svgLoss.appendChild(svgEl('circle', {
        cx: xS(currentShift), cy: yS(loss), r: '5.5',
        fill: Math.abs(currentShift) <= 1.5 ? 'var(--p-c-olive)' : 'var(--p-c-verm)',
        stroke: 'var(--p-surface)', 'stroke-width': '1.6'
      }));

      matlab.setLines([
        { text: '% Run from your sub-XX folder after Realign (uses the mean functional image)', tag: 'init' },
        { text: "V   = spm_vol('func/meansub-XX_ses-mri_task-facerecognition_run-01_bold.nii');", tag: 'init' },
        { text: 'k   = round(V.dim(3)/2);                   % a slice near the middle of the brain', tag: 'init' },
        { text: 'vx  = sqrt(sum(V.mat(1:3,1:3).^2));        % voxel size in mm', tag: 'init' },
        { text: 'ref = spm_slice_vol(V, spm_matrix([0 0 k]), V.dim(1:2), 1);            % reference slice', tag: 'init' },
        { text: 'shift_mm = ' + fmt(currentShift, 0) + ';                              % shift from the slider', tag: 'shift' },
        { text: 'mov = spm_slice_vol(V, spm_matrix([shift_mm/vx(1) 0 k]), V.dim(1:2), 1); % shifted copy', tag: 'shift' },
        { text: 'msd = mean((ref(:) - mov(:)).^2)           % mean-squared difference', tag: 'opt' },
        { text: '% Now the whole curve: MSD for every shift from -45 to +45 mm', tag: 'curve' },
        { text: 'shifts = -45:45;  msds = zeros(size(shifts));', tag: 'curve' },
        { text: 'for i = 1:numel(shifts)', tag: 'curve' },
        { text: '    mov     = spm_slice_vol(V, spm_matrix([shifts(i)/vx(1) 0 k]), V.dim(1:2), 1);', tag: 'curve' },
        { text: '    msds(i) = mean((ref(:) - mov(:)).^2);', tag: 'curve' },
        { text: 'end', tag: 'curve' },
        { text: "figure; plot(shifts, msds); xlabel('Shift (mm)'); ylabel('MSD')", tag: 'curve' },
        { text: '% Realign does not try every shift: it walks downhill (Gauss-Newton) from 0', tag: 'opt' }
      ], flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'prep-body' }, [
      el('div', { class: 'prep-controls' }, [sShift.node]),
      el('div', { class: 'prep-grid-2' }, [leftPanel, rightPanel]),
      callout
    ]));
    root.appendChild(matlab.node);
    render(null);
  }

  /* ------------------------------------------------------------------------
     6. FIGURE 3: Coregistration — Inter-Modal & Mutual Information
     ------------------------------------------------------------------------ */
  function mountCoregMI(root) {
    var N = 64;
    var t1 = buildAxialPhantom(N, 'T1', 1);
    var t2 = buildAxialPhantom(N, 'T2', 2); // EPI/T2 slightly blurrier & inverted contrast

    var shiftMm = 15;
    var rotDeg = 14;
    var showContours = true;

    var btnAlign = el('button', { class: 'prep-btn prep-btn-primary', type: 'button', text: 'Snap to Aligned (0 mm, 0\u00B0)' });
    var btnMisalign = el('button', { class: 'prep-btn', type: 'button', text: 'Misalign (15 mm, 14\u00B0)' });

    var header = el('div', { class: 'prep-header' }, [
      el('div', { class: 'prep-header-text' }, [
        el('div', { class: 'prep-kicker', text: 'Interactive Figure 3 · Inter-Modal Coregistration' }),
        el('h3', { class: 'prep-title', text: 'Why Coregistration Maximises Mutual Information' }),
        el('p', {
          class: 'prep-subtitle',
          text: 'T1 anatomical scans and T2/EPI functional scans have opposite tissue brightness (white matter is bright in T1, dark in T2). Watch the 2D joint intensity histogram sharpen into three crisp clusters as alignment improves.'
        })
      ]),
      el('div', { class: 'prep-header-actions' }, [btnMisalign, btnAlign])
    ]);

    var sShift = makeSlider('<span class="prep-dot" style="background:var(--p-c-teal)"></span>Shift X', 'var(--p-c-teal)', -24, 24, 1, shiftMm, ' mm', function (v) { shiftMm = v; render('shift'); });
    var sRot = makeSlider('<span class="prep-dot" style="background:var(--p-c-verm)"></span>Rotation', 'var(--p-c-verm)', -28, 28, 1, rotDeg, '\u00B0', function (v) { rotDeg = v; render('rot'); });

    var contCheck = el('input', { type: 'checkbox', checked: true });
    contCheck.addEventListener('change', function () { showContours = contCheck.checked; render(); });

    var cT1 = el('canvas', { width: '160', height: '160', style: 'width:100%;height:auto;display:block;' });
    var cT2 = el('canvas', { width: '160', height: '160', style: 'width:100%;height:auto;display:block;' });
    var cHist = el('canvas', { width: '240', height: '240', style: 'width:100%;max-width:220px;height:auto;display:block;margin:0 auto;' });

    var miVal = el('div', { class: 'prep-metric-value' });
    var msdVal = el('div', { class: 'prep-metric-value' });
    var miBadge = el('span', { class: 'prep-pill' });

    var leftPanel = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title' }, [
        el('span', { text: 'T1 Structural vs. Moving T2/EPI' }),
        el('label', { class: 'prep-toggle' }, [contCheck, 'Check Reg contours'])
      ]),
      el('div', { class: 'prep-img-pair' }, [
        el('div', null, [
          el('div', { class: 'prep-canvas-wrap', style: 'background:#0d1015;' }, [cT1]),
          el('div', { class: 'prep-img-cap', text: 'T1-weighted (WM bright)' })
        ]),
        el('div', null, [
          el('div', { class: 'prep-canvas-wrap', style: 'background:#0d1015;' }, [cT2]),
          el('div', { class: 'prep-img-cap', text: 'T2/EPI (CSF bright)' })
        ])
      ]),
      el('div', { class: 'prep-metrics', style: 'margin-top:9px;' }, [
        el('div', { class: 'prep-metric' }, [
          el('div', { class: 'prep-metric-label', text: 'Mutual Information (maximise)' }),
          miVal,
          el('div', { class: 'prep-metric-sub', text: 'Peaks cleanly at alignment' })
        ]),
        el('div', { class: 'prep-metric' }, [
          el('div', { class: 'prep-metric-label', text: 'Mean-Sq Diff (fails inter-modal)' }),
          msdVal,
          el('div', { class: 'prep-metric-sub', text: 'Large even when aligned!' })
        ])
      ])
    ]);

    var rightPanel = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title' }, [
        el('span', { text: '2D Joint Intensity Histogram' }),
        miBadge
      ]),
      el('div', { class: 'prep-canvas-wrap', style: 'padding:4px;' }, [cHist]),
      el('div', { style: 'font-size:11px;color:var(--p-ink-muted);margin-top:6px;line-height:1.45;' }, [
        'Each dot plots a voxel’s ',
        el('strong', { text: 'T1 intensity (x)' }),
        ' against its ',
        el('strong', { text: 'T2 intensity (y)' }),
        '. Sharp clusters mean knowing T1 predicts T2.'
      ])
    ]);

    var callout = el('div', { class: 'prep-callout' }, [
      el('span', { class: 'prep-callout-label', text: 'Try this' }),
      el('p', {
        html: 'Click <strong>Snap to Aligned</strong> and compare both metrics: Mutual Information jumps sharply while the joint histogram snaps into tight CSF, GM, and WM clusters &mdash; yet Mean-Squared Difference stays huge because bright WM in T1 matches dark WM in T2.'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB / SPM — Joint histogram & mutual information on your own scans', { subject: true });

    btnAlign.addEventListener('click', function () {
      shiftMm = 0; rotDeg = 0; sShift.setVal(0); sRot.setVal(0); render('align');
    });
    btnMisalign.addEventListener('click', function () {
      shiftMm = 15; rotDeg = 14; sShift.setVal(15); sRot.setVal(14); render('shift');
    });

    function drawGray(canvas, img) {
      var off = document.createElement('canvas');
      off.width = N; off.height = N;
      var octx = off.getContext('2d');
      var imd = octx.createImageData(N, N);
      for (var i = 0; i < N * N; i++) {
        var v = clamp(img[i], 0, 255);
        imd.data[i*4] = v; imd.data[i*4+1] = v; imd.data[i*4+2] = v; imd.data[i*4+3] = 255;
      }
      octx.putImageData(imd, 0, 0);
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
    }

    function render(flashTag) {
      var movT2 = transformSlice2D(t2.img, N, shiftMm / 3.0, 0, rotDeg);
      drawGray(cT1, t1.img);
      drawGray(cT2, movT2);

      // Optional SPM Check Reg contour overlay from T1 onto T2
      if (showContours) {
        var ctx2 = cT2.getContext('2d');
        var sc = cT2.width / N;
        ctx2.fillStyle = '#f28157';
        for (var r = 1; r < N - 1; r++) {
          for (var c = 1; c < N - 1; c++) {
            var cur = t1.tissue[r * N + c];
            if (cur !== t1.tissue[r * N + c + 1] || cur !== t1.tissue[(r + 1) * N + c]) {
              ctx2.fillRect(c * sc, r * sc, 1.5, 1.5);
            }
          }
        }
      }

      // Compute 24x24 Joint Histogram, MI (bits), and MSD
      var B = 24;
      var hist = new Float32Array(B * B);
      var hA = new Float32Array(B);
      var hB = new Float32Array(B);
      var total = 0, sqSum = 0;
      for (var i = 0; i < N * N; i++) {
        var a = t1.img[i], b = movT2[i];
        sqSum += (a - b) * (a - b);
        if (a < 12 && b < 14) continue; // ignore pure air background for clearer brain histogram
        var bi = clamp(Math.floor((a / 256) * B), 0, B - 1);
        var bj = clamp(Math.floor((b / 256) * B), 0, B - 1);
        hist[bj * B + bi] += 1;
        hA[bi] += 1;
        hB[bj] += 1;
        total++;
      }
      var msd = sqSum / (N * N);
      var H_A = 0, H_B = 0, H_AB = 0;
      for (var k = 0; k < B; k++) {
        if (hA[k] > 0) { var pa = hA[k] / total; H_A -= pa * Math.log2(pa); }
        if (hB[k] > 0) { var pb = hB[k] / total; H_B -= pb * Math.log2(pb); }
      }
      for (var idx = 0; idx < B * B; idx++) {
        if (hist[idx] > 0) { var pab = hist[idx] / total; H_AB -= pab * Math.log2(pab); }
      }
      var mi = Math.max(0, H_A + H_B - H_AB);

      miVal.textContent = fmt(mi, 2) + ' bits';
      msdVal.textContent = fmt(msd, 0);
      var aligned = Math.abs(shiftMm) <= 2 && Math.abs(rotDeg) <= 2;
      miBadge.className = 'prep-pill ' + (aligned ? 'prep-pill-ok' : 'prep-pill-neutral');
      miBadge.textContent = aligned ? 'Sharp clusters (aligned)' : 'Dispersed (misaligned)';

      // Draw 2D Joint Histogram canvas
      var ctxH = cHist.getContext('2d');
      var W = cHist.width, H = cHist.height;
      var isDark = document.body.getAttribute('data-md-color-scheme') === 'slate' || document.body.classList.contains('prep-dark');
      ctxH.fillStyle = isDark ? '#14171c' : '#faf9f6';
      ctxH.fillRect(0, 0, W, H);

      var padL = 28, padB = 26, padT = 12, padR = 12;
      var pW = W - padL - padR, pH = H - padT - padB;
      var maxBin = 1;
      for (var m = 0; m < B * B; m++) if (hist[m] > maxBin) maxBin = hist[m];

      var cellW = pW / B, cellH = pH / B;
      for (var bj2 = 0; bj2 < B; bj2++) {
        for (var bi2 = 0; bi2 < B; bi2++) {
          var cnt = hist[bj2 * B + bi2];
          if (cnt <= 0) continue;
          var inten = Math.pow(cnt / maxBin, 0.42);
          ctxH.fillStyle = isDark
            ? 'rgba(122, 170, 247, ' + (0.14 + 0.86 * inten).toFixed(2) + ')'
            : 'rgba(31, 107, 117, ' + (0.12 + 0.88 * inten).toFixed(2) + ')';
          ctxH.fillRect(padL + bi2 * cellW, padT + pH - (bj2 + 1) * cellH, cellW + 0.5, cellH + 0.5);
        }
      }

      // Axes & cluster labels when aligned
      ctxH.strokeStyle = isDark ? '#4d5666' : '#bfb9ab';
      ctxH.lineWidth = 1.2;
      ctxH.beginPath();
      ctxH.moveTo(padL, padT); ctxH.lineTo(padL, padT + pH); ctxH.lineTo(padL + pW, padT + pH);
      ctxH.stroke();

      ctxH.fillStyle = isDark ? '#a4adb8' : '#525c66';
      ctxH.font = '500 11px "IBM Plex Sans", sans-serif';
      ctxH.textAlign = 'center';
      ctxH.fillText('T1 intensity \u2192', padL + pW / 2, H - 7);
      ctxH.save();
      ctxH.translate(11, padT + pH / 2);
      ctxH.rotate(-Math.PI / 2);
      ctxH.fillText('T2/EPI intensity \u2192', 0, 0);
      ctxH.restore();

      if (aligned) {
        ctxH.font = '600 10.5px "IBM Plex Mono", monospace';
        ctxH.fillStyle = isDark ? '#98c28f' : '#3a5735';
        ctxH.fillText('CSF', padL + (32/256)*pW + 18, padT + pH - (228/256)*pH + 4);
        ctxH.fillStyle = isDark ? '#f28157' : '#c84b24';
        ctxH.fillText('GM', padL + (128/256)*pW + 18, padT + pH - (136/256)*pH - 8);
        ctxH.fillStyle = isDark ? '#58bfc9' : '#1f6b75';
        ctxH.fillText('WM', padL + (212/256)*pW - 22, padT + pH - (62/256)*pH - 10);
      }

      matlab.setLines([
        { text: '% Run from your sub-XX folder after Coregister (Estimate)', tag: 'init' },
        { text: "VF  = spm_vol('func/meansub-XX_ses-mri_task-facerecognition_run-01_bold.nii'); % fixed: mean EPI", tag: 'init' },
        { text: "VM  = spm_vol('anat/sub-XX-T1w.nii');                                          % moved: T1", tag: 'init' },
        { text: 'A   = spm_matrix([0 0 round(VF.dim(3)/2)]);    % a middle slice of the EPI', tag: 'init' },
        { text: 'Mis = spm_matrix([' + fmt(shiftMm, 0) + ' 0 0  0 0 ' + fmt(rotDeg, 0) + '*pi/180]);  % misalignment: ' + fmt(shiftMm, 0) + ' mm shift, ' + fmt(rotDeg, 0) + ' deg rotation', tag: shiftMm !== 0 || rotDeg !== 0 ? flashTag : 'align' },
        { text: 'epi = spm_slice_vol(VF, A, VF.dim(1:2), 1);', tag: 'init' },
        { text: 't1  = spm_slice_vol(VM, VM.mat \\ Mis * VF.mat * A, VF.dim(1:2), 1);  % T1 resampled onto the EPI slice', tag: 'init' },
        { text: 'in  = epi > 0 & t1 > 0;                          % voxels inside both images', tag: 'init' },
        { text: 'H   = histcounts2(t1(in), epi(in), 24);          % 2D joint intensity histogram', tag: 'shift' },
        { text: 'P   = H / sum(H(:));                             % joint probabilities', tag: 'rot' },
        { text: 'pA  = sum(P, 2);  pB = sum(P, 1);                % separate (marginal) probabilities', tag: 'rot' },
        { text: 'H_T1  = -sum(pA(pA>0) .* log2(pA(pA>0)));        % entropy of T1 intensities', tag: 'rot' },
        { text: 'H_EPI = -sum(pB(pB>0) .* log2(pB(pB>0)));        % entropy of EPI intensities', tag: 'rot' },
        { text: 'H_J   = -sum(P(P>0) .* log2(P(P>0)));            % joint entropy', tag: 'rot' },
        { text: 'MI    = H_T1 + H_EPI - H_J                       % mutual information (bits): biggest when aligned', tag: 'align' },
        { text: '% SPM searches for the 6 parameters that maximise (normalised) MI:  x = spm_coreg(VF, VM)', tag: 'align' }
      ], flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'prep-body' }, [
      el('div', { class: 'prep-controls' }, [sShift.node, sRot.node]),
      el('div', { class: 'prep-grid-2' }, [leftPanel, rightPanel]),
      callout
    ]));
    root.appendChild(matlab.node);
    observeTheme(function () { render(); });
    render(null);
  }

  /* ------------------------------------------------------------------------
     7. FIGURE 4: 1D Nonlinear Deformation Fields & Regularisation
     ------------------------------------------------------------------------ */
  function mountWarp1D(root) {
    // 1D synthetic brain cross-section on x in [0, 1]
    // Subject brain is shifted right & has narrower posterior lobe than Template
    function templateProfile(x) {
      var cortexL = 0.85 * Math.exp(-Math.pow((x - 0.24) / 0.11, 2));
      var vent = -0.35 * Math.exp(-Math.pow((x - 0.50) / 0.055, 2));
      var cortexR = 0.90 * Math.exp(-Math.pow((x - 0.74) / 0.12, 2));
      var base = 0.45 * Math.exp(-Math.pow((x - 0.50) / 0.34, 4));
      return Math.max(0, base + cortexL + cortexR + vent);
    }

    function subjectProfile(x) {
      // Underlying true anatomical difference: x_subj = x + 0.08*sin(pi*x) - 0.045*sin(2*pi*x)
      var xt = x - 0.085 * Math.sin(Math.PI * x) + 0.048 * Math.sin(2 * Math.PI * x);
      return templateProfile(xt);
    }

    var w1 = 0.0, w2 = 0.0, w3 = 0.0;

    var btnZero = el('button', { class: 'prep-btn prep-btn-sm is-active', type: 'button', text: 'Identity (no warp)' });
    var btnGood = el('button', { class: 'prep-btn prep-btn-sm', type: 'button', text: 'Balanced warp (regularised)' });
    var btnFold = el('button', { class: 'prep-btn prep-btn-sm prep-btn-accent', type: 'button', text: 'Unregularised (folds!)' });

    var header = el('div', { class: 'prep-header' }, [
      el('div', { class: 'prep-header-text' }, [
        el('div', { class: 'prep-kicker', text: 'Interactive Figure 4 · 1D Nonlinear Deformation Intuition' }),
        el('h3', { class: 'prep-title', text: 'Warping a 1D Signal with Smooth Basis Functions' }),
        el('p', {
          class: 'prep-subtitle',
          html: 'Before warping a 3D brain, see how a 1D deformation maps each position <code>x</code> to <code>x\' = x + u(x)</code> using three sine waves. Push the high-frequency wave too far and space folds back on itself.'
        })
      ]),
      el('div', { class: 'prep-header-actions' }, [btnZero, btnGood, btnFold])
    ]);

    var sW1 = makeSlider('<span class="prep-dot" style="background:var(--p-c-teal)"></span>w<sub>1</sub> · Low freq sin(&pi;x)', 'var(--p-c-teal)', -0.22, 0.22, 0.005, w1, '', function (v) { w1 = v; render('w1'); });
    var sW2 = makeSlider('<span class="prep-dot" style="background:var(--p-c-ochre)"></span>w<sub>2</sub> · Mid freq sin(2&pi;x)', 'var(--p-c-ochre)', -0.18, 0.18, 0.005, w2, '', function (v) { w2 = v; render('w2'); });
    var sW3 = makeSlider('<span class="prep-dot" style="background:var(--p-c-rose)"></span>w<sub>3</sub> · High freq sin(3&pi;x)', 'var(--p-c-rose)', -0.18, 0.18, 0.005, w3, '', function (v) { w3 = v; render('w3'); });

    function setPresetBtn(activeBtn) {
      [btnZero, btnGood, btnFold].forEach(function (b) { b.classList.toggle('is-active', b === activeBtn); });
    }
    btnZero.addEventListener('click', function () { w1 = 0; w2 = 0; w3 = 0; syncS(); setPresetBtn(btnZero); render('w1'); });
    btnGood.addEventListener('click', function () { w1 = 0.085; w2 = -0.048; w3 = 0.0; syncS(); setPresetBtn(btnGood); render('w1'); });
    btnFold.addEventListener('click', function () { w1 = 0.085; w2 = -0.048; w3 = 0.15; syncS(); setPresetBtn(btnFold); render('w3'); });
    function syncS() { sW1.setVal(w1); sW2.setVal(w2); sW3.setVal(w3); }

    var svgMap = svgEl('svg', { class: 'prep-svg', viewBox: '0 0 295 190' });
    var svgProf = svgEl('svg', { class: 'prep-svg', viewBox: '0 0 295 190' });
    var foldPill = el('span', { class: 'prep-pill' });
    var errPill = el('span', { class: 'prep-pill prep-pill-neutral' });

    var leftPanel = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title' }, [
        el('span', { text: 'Coordinate Warp x\' = x + u(x)' }),
        foldPill
      ]),
      svgMap,
      el('div', { class: 'prep-legend' }, [
        el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-legend-line', style: 'background:var(--p-c-ochre)' }), 'Warp curve x\'(x)']),
        el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-legend-line', style: 'background:var(--p-c-rose)' }), 'Folded (dx\'/dx \u2264 0)'])
      ])
    ]);

    var rightPanel = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title' }, [
        el('span', { text: 'Warped Subject vs. Template' }),
        errPill
      ]),
      svgProf,
      el('div', { class: 'prep-legend' }, [
        el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-legend-line', style: 'background:var(--p-c-teal)' }), 'ICBM Template']),
        el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-legend-line', style: 'background:var(--p-c-cobalt)' }), 'Warped Subject']),
        el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-legend-line', style: 'background:var(--p-rule-strong)' }), 'Subject before warping'])
      ])
    ]);

    var callout = el('div', { class: 'prep-callout' }, [
      el('span', { class: 'prep-callout-label', text: 'Try this' }),
      el('p', {
        html: 'Click <strong>Balanced warp</strong> to align the Subject’s peaks and ventricle dip onto the Template cleanly. Then click <strong>Unregularised (folds!)</strong>: high-frequency bending makes <code>dx\'/dx &le; 0</code> (crimson), meaning tissue turns inside-out &mdash; exactly why SPM adds a bending-energy regularisation penalty.'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB — 1D basis deformation & interp1 resampling');

    function disp(x) {
      return w1 * Math.sin(Math.PI * x) + w2 * Math.sin(2 * Math.PI * x) + w3 * Math.sin(3 * Math.PI * x);
    }
    function deriv(x) {
      return 1 + w1 * Math.PI * Math.cos(Math.PI * x) + w2 * 2 * Math.PI * Math.cos(2 * Math.PI * x) + w3 * 3 * Math.PI * Math.cos(3 * Math.PI * x);
    }

    function render(flashTag) {
      var M = 100;
      var minJac = Infinity;
      var sqErr = 0;
      var bendE = Math.pow(w1 * 1, 2) + Math.pow(w2 * 4, 2) + Math.pow(w3 * 9, 2); // second-deriv energy ~ k^4

      // Left SVG: x'(x) mapping
      svgMap.innerHTML = '';
      var W = 295, H = 190, pad = { t: 14, r: 12, b: 28, l: 34 };
      var pW = W - pad.l - pad.r, pH = H - pad.t - pad.b;
      var xS = function (v) { return pad.l + v * pW; };
      var yS = function (v) { return pad.t + pH - clamp(v, -0.1, 1.1) * pH; };

      svgMap.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: pad.t + pH, y2: pad.t + pH, class: 'prep-axis' }));
      svgMap.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: pad.t + pH, class: 'prep-axis' }));
      // Identity diagonal
      svgMap.appendChild(svgEl('line', { x1: xS(0), y1: yS(0), x2: xS(1), y2: yS(1), class: 'prep-grid' }));

      var ptsAll = [];
      for (var i = 0; i <= M; i++) {
        var x = i / M;
        var xp = x + disp(x);
        var j = deriv(x);
        if (j < minJac) minJac = j;
        ptsAll.push({ x: x, xp: xp, j: j });
      }

      // Draw smooth curve, coloring folded segments crimson
      for (var k = 0; k < M; k++) {
        var a = ptsAll[k], b = ptsAll[k + 1];
        var folded = (a.j <= 0 || b.j <= 0);
        svgMap.appendChild(svgEl('line', {
          x1: xS(a.x), y1: yS(a.xp), x2: xS(b.x), y2: yS(b.xp),
          stroke: folded ? 'var(--p-c-rose)' : 'var(--p-c-ochre)',
          'stroke-width': folded ? '3.0' : '2.2'
        }));
      }

      [0, 0.5, 1].forEach(function (tk) {
        var tx = svgEl('text', { x: xS(tk), y: pad.t + pH + 14, 'text-anchor': 'middle', class: 'prep-tick' });
        tx.textContent = fmt(tk, 1); svgMap.appendChild(tx);
        var ty = svgEl('text', { x: pad.l - 6, y: yS(tk) + 3, 'text-anchor': 'end', class: 'prep-tick' });
        ty.textContent = fmt(tk, 1); svgMap.appendChild(ty);
      });
      var mAx = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'prep-axis-label' });
      mAx.textContent = 'Template coordinate x'; svgMap.appendChild(mAx);

      // Right SVG: Template vs Warped Subject profile
      svgProf.innerHTML = '';
      var yP = function (v) { return pad.t + pH - (v / 1.45) * pH; };
      svgProf.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: pad.t + pH, y2: pad.t + pH, class: 'prep-axis' }));
      svgProf.appendChild(svgEl('line', { x1: pad.l, x2: pad.l, y1: pad.t, y2: pad.t + pH, class: 'prep-axis' }));

      var tPts = [], sPts = [], origPts = [];
      for (var p = 0; p <= M; p++) {
        var x2 = p / M;
        var tp = templateProfile(x2);
        var spOrig = subjectProfile(x2);
        var spWarp = subjectProfile(x2 + disp(x2));
        sqErr += (tp - spWarp) * (tp - spWarp);
        tPts.push(xS(x2).toFixed(1) + ',' + yP(tp).toFixed(1));
        origPts.push(xS(x2).toFixed(1) + ',' + yP(spOrig).toFixed(1));
        sPts.push(xS(x2).toFixed(1) + ',' + yP(spWarp).toFixed(1));
      }
      var mse = sqErr / (M + 1);

      // Faint unwarped subject ghost
      svgProf.appendChild(svgEl('polyline', {
        points: origPts.join(' '), fill: 'none', stroke: 'var(--p-rule-strong)',
        'stroke-width': '1.2', 'stroke-dasharray': '3 3'
      }));
      // Template
      svgProf.appendChild(svgEl('polyline', {
        points: tPts.join(' '), fill: 'none', stroke: 'var(--p-c-teal)',
        'stroke-width': '2', 'stroke-dasharray': '5 3'
      }));
      // Warped subject
      svgProf.appendChild(svgEl('polyline', {
        points: sPts.join(' '), fill: 'none', stroke: 'var(--p-c-cobalt)', 'stroke-width': '2.3'
      }));

      var pAx = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'prep-axis-label' });
      pAx.textContent = '1D Brain slice position (P \u2192 A)'; svgProf.appendChild(pAx);

      if (minJac <= 0) {
        foldPill.className = 'prep-pill prep-pill-warn';
        foldPill.textContent = 'Folded! min(dx\'/dx) = ' + fmt(minJac, 2);
      } else {
        foldPill.className = 'prep-pill prep-pill-ok';
        foldPill.textContent = 'Smooth · min slope = ' + fmt(minJac, 2);
      }
      errPill.textContent = 'MSE = ' + fmt(mse, 4) + ' · Bend = ' + fmt(bendE, 2);

      matlab.setLines([
        { text: '% A 1D "brain": two cortical peaks with a ventricle dip in between (as in the plot)', tag: 'init' },
        { text: 'template  = @(x) max(0, 0.45*exp(-((x-0.5)/0.34).^4) + 0.85*exp(-((x-0.24)/0.11).^2) ...', tag: 'init' },
        { text: '                      + 0.90*exp(-((x-0.74)/0.12).^2) - 0.35*exp(-((x-0.50)/0.055).^2));', tag: 'init' },
        { text: 'x         = linspace(0, 1, 101);                                   % template positions', tag: 'init' },
        { text: 'y_subject = template(x - 0.085*sin(pi*x) + 0.048*sin(2*pi*x));      % the subject\'s brain', tag: 'init' },
        { text: '% Displacement u(x): a weighted sum of 3 smooth sine waves (the sliders)', tag: 'w1' },
        { text: 'u  = ' + fmt(w1,3) + '*sin(pi*x) + (' + fmt(w2,3) + ')*sin(2*pi*x) + (' + fmt(w3,3) + ')*sin(3*pi*x);', tag: flashTag || 'w1' },
        { text: 'y_warped = interp1(x, y_subject, x + u, \'linear\', 0);   % look up the subject at x + u', tag: 'w2' },
        { text: 'slope    = gradient(x + u, x);                          % dx\'/dx', tag: 'w3' },
        { text: 'min(slope)                                              % ' + fmt(minJac,2) + (minJac <= 0 ? '  <-- 0 or less: space has folded!' : '  (above 0: no folding)'), tag: 'w3' },
        { text: "figure; plot(x, template(x), '--', x, y_warped); legend('template', 'warped subject')", tag: 'w2' }
      ], flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'prep-body' }, [
      el('div', { class: 'prep-controls-3' }, [sW1.node, sW2.node, sW3.node]),
      el('div', { class: 'prep-grid-2' }, [leftPanel, rightPanel]),
      callout
    ]));
    root.appendChild(matlab.node);
    render(null);
  }

  /* ------------------------------------------------------------------------
     8. FIGURE 5: 2D Nonlinear Deformation Field (ux, uy Maps & Brain Mesh)
     ------------------------------------------------------------------------ */
  function mountWarp2D(root) {
    // 2D smooth displacement field (ux, uy) on [-1, 1]^2
    var widthWarp = 0.0;   // Smooth horizontal squeeze/stretch
    var ventWarp = 0.0;    // Radial ventricle expansion/contraction
    var localPushX = 0.0;  // Dragged / local Gaussian bump
    var localPushY = 0.0;
    var bumpCx = 0.32, bumpCy = 0.35;
    var showGrid = true;

    var btnReset = el('button', { class: 'prep-btn prep-btn-sm', type: 'button', text: 'Reset grid' });
    var btnNorm = el('button', { class: 'prep-btn prep-btn-sm prep-btn-primary', type: 'button', text: 'Normalise to ICBM' });
    var btnExtreme = el('button', { class: 'prep-btn prep-btn-sm prep-btn-accent', type: 'button', text: 'Extreme warp (fold)' });

    var header = el('div', { class: 'prep-header' }, [
      el('div', { class: 'prep-header-text' }, [
        el('div', { class: 'prep-kicker', text: 'Interactive Figure 5 · 2D Nonlinear Deformation Field' }),
        el('h3', { class: 'prep-title', text: 'Horizontal & Vertical Displacement Maps and a Deformed Mesh' }),
        el('p', {
          class: 'prep-subtitle',
          text: 'In 2D, a nonlinear warp stores two smooth displacement images (ux and uy) that bend a coordinate mesh. Drag directly on the brain to tug a local deformation, or adjust the anatomical modes below.'
        })
      ]),
      el('div', { class: 'prep-header-actions' }, [btnReset, btnNorm, btnExtreme])
    ]);

    var sWidth = makeSlider('<span class="prep-dot" style="background:var(--p-c-teal)"></span>Lateral stretch', 'var(--p-c-teal)', -0.22, 0.22, 0.01, widthWarp, '', function (v) { widthWarp = v; render('width'); });
    var sVent = makeSlider('<span class="prep-dot" style="background:var(--p-c-ochre)"></span>Ventricle expansion', 'var(--p-c-ochre)', -0.18, 0.24, 0.01, ventWarp, '', function (v) { ventWarp = v; render('vent'); });
    var sPush = makeSlider('<span class="prep-dot" style="background:var(--p-c-verm)"></span>Local frontal push', 'var(--p-c-verm)', -0.28, 0.28, 0.01, localPushX, '', function (v) { localPushX = v; render('local'); });

    var gridCheck = el('input', { type: 'checkbox', checked: true });
    gridCheck.addEventListener('change', function () { showGrid = gridCheck.checked; render(); });

    var cUx = el('canvas', { width: '130', height: '130', style: 'width:100%;height:auto;display:block;' });
    var cUy = el('canvas', { width: '130', height: '130', style: 'width:100%;height:auto;display:block;' });
    var cMesh = el('canvas', { width: '360', height: '310', style: 'width:100%;height:auto;display:block;' });
    var meshWrap = el('div', { class: 'prep-canvas-wrap is-grabbable' }, [
      cMesh,
      el('div', { class: 'prep-canvas-hint', text: 'Drag inside brain to tug local warp' })
    ]);

    var jacPill = el('span', { class: 'prep-pill prep-pill-ok' });

    var gridLegendLine = el('span', { class: 'prep-legend-line', style: 'background:var(--p-c-ochre)' });
    var gridLegendText = el('span', { text: 'Deformed grid' });

    var leftCol = el('div', { class: 'prep-panel', style: 'display:flex;flex-direction:column;gap:8px;' }, [
      el('div', { class: 'prep-panel-title', text: 'Displacement Maps' }),
      el('div', { class: 'prep-disp-pair' }, [
        el('div', null, [
          el('div', { class: 'prep-canvas-wrap' }, [cUx]),
          el('div', { class: 'prep-img-cap', text: 'ux (dark=L, bright=R)' })
        ]),
        el('div', null, [
          el('div', { class: 'prep-canvas-wrap' }, [cUy]),
          el('div', { class: 'prep-img-cap', text: 'uy (dark=down, bright=up)' })
        ])
      ])
    ]);

    var rightCol = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title' }, [
        el('span', { text: 'Deformed Mesh & Brain Slice' }),
        el('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
          jacPill,
          el('label', { class: 'prep-toggle' }, [gridCheck, 'Mesh'])
        ])
      ]),
      meshWrap,
      el('div', { class: 'prep-legend' }, [
        el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-legend-line', style: 'background:var(--p-c-teal)' }), 'ICBM Template contour']),
        el('span', { class: 'prep-legend-item' }, [gridLegendLine, gridLegendText])
      ])
    ]);

    var callout = el('div', { class: 'prep-callout' }, [
      el('span', { class: 'prep-callout-label', text: 'Try this' }),
      el('p', {
        html: 'Drag anywhere inside the brain to pull a local warp and watch the grayscale <code>ux</code> and <code>uy</code> images brighten/darken at the exact same spot. Then click <strong>Extreme warp</strong> to see grid lines cross (<code>min det(J) &le; 0</code>).'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB / SPM — 2D deformation field & interp2', { subject: true });

    // Direct drag on 2D mesh canvas
    var drag2d = false, dx0 = 0, dy0 = 0, basePx = 0, basePy = 0;
    meshWrap.addEventListener('pointerdown', function (e) {
      var rect = cMesh.getBoundingClientRect();
      var nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      var ny = 1 - ((e.clientY - rect.top) / rect.height) * 2;
      bumpCx = clamp(nx, -0.65, 0.65);
      bumpCy = clamp(ny, -0.65, 0.65);
      drag2d = true; dx0 = nx; dy0 = ny;
      basePx = localPushX; basePy = localPushY;
      meshWrap.setPointerCapture(e.pointerId);
    });
    meshWrap.addEventListener('pointermove', function (e) {
      if (!drag2d) return;
      var rect = cMesh.getBoundingClientRect();
      var nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      var ny = 1 - ((e.clientY - rect.top) / rect.height) * 2;
      localPushX = clamp(basePx + (nx - dx0) * 0.75, -0.35, 0.35);
      localPushY = clamp(basePy + (ny - dy0) * 0.75, -0.35, 0.35);
      sPush.setVal(clamp(localPushX, -0.28, 0.28));
      render('local');
    });
    meshWrap.addEventListener('pointerup', function () { drag2d = false; });

    btnReset.addEventListener('click', function () {
      widthWarp = 0; ventWarp = 0; localPushX = 0; localPushY = 0;
      bumpCx = 0.32; bumpCy = 0.35;
      sWidth.setVal(0); sVent.setVal(0); sPush.setVal(0); render('width');
    });
    btnNorm.addEventListener('click', function () {
      widthWarp = -0.11; ventWarp = 0.09; localPushX = 0.07; localPushY = -0.05;
      bumpCx = 0.32; bumpCy = 0.35;
      sWidth.setVal(widthWarp); sVent.setVal(ventWarp); sPush.setVal(localPushX); render('vent');
    });
    btnExtreme.addEventListener('click', function () {
      widthWarp = 0.06; ventWarp = 0.24; localPushX = 0.32; localPushY = 0.14;
      bumpCx = 0.28; bumpCy = 0.25;
      sWidth.setVal(widthWarp); sVent.setVal(ventWarp); sPush.setVal(0.28); render('local');
    });

    function evalDisp(x, y) {
      // Smooth boundary-tapered displacement field
      var env = Math.exp(-0.55 * (x * x + y * y));
      // 1. Lateral stretch
      var ux1 = widthWarp * Math.sin(Math.PI * x) * Math.cos(0.5 * Math.PI * y);
      var uy1 = -0.35 * widthWarp * Math.sin(Math.PI * y) * Math.cos(0.5 * Math.PI * x);
      // 2. Radial ventricle expansion around centre
      var r2 = x * x + y * y;
      var rad = ventWarp * Math.exp(-r2 / 0.14) * 2.4;
      var ux2 = rad * x;
      var uy2 = rad * y;
      // 3. Local Gaussian tug
      var g = Math.exp(-((x - bumpCx)*(x - bumpCx) + (y - bumpCy)*(y - bumpCy)) / 0.095);
      var ux3 = localPushX * g;
      var uy3 = localPushY * g;
      return [ux1 + ux2 + ux3, uy1 + uy2 + uy3 * env + uy3 * (1 - env)];
    }

    function drawDispMap(canvas, compIdx) {
      var S = 52;
      var off = document.createElement('canvas');
      off.width = S; off.height = S;
      var octx = off.getContext('2d');
      var imd = octx.createImageData(S, S);
      for (var j = 0; j < S; j++) {
        var y = 1 - 2 * (j / (S - 1));
        for (var i = 0; i < S; i++) {
          var x = 2 * (i / (S - 1)) - 1;
          var u = evalDisp(x, y)[compIdx];
          var g = clamp(Math.round(128 + u * 380), 0, 255);
          var idx = (j * S + i) * 4;
          imd.data[idx] = g; imd.data[idx+1] = g; imd.data[idx+2] = g; imd.data[idx+3] = 255;
        }
      }
      octx.putImageData(imd, 0, 0);
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
    }

    function render(flashTag) {
      drawDispMap(cUx, 0);
      drawDispMap(cUy, 1);

      var ctx = cMesh.getContext('2d');
      var W = cMesh.width, H = cMesh.height;
      var isDark = document.body.getAttribute('data-md-color-scheme') === 'slate' || document.body.classList.contains('prep-dark');
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = isDark ? '#14171c' : '#faf9f6';
      ctx.fillRect(0, 0, W, H);

      // Render warped brain slice (inverse-ish lookup for crisp pixel rendering)
      var S = 76;
      var off = document.createElement('canvas');
      off.width = S; off.height = S;
      var octx = off.getContext('2d');
      var imd = octx.createImageData(S, S);
      var lut = isDark ? [20, 48, 128, 198] : [250, 210, 148, 86];
      var minJ = Infinity;
      var eps = 0.025;

      for (var j = 0; j < S; j++) {
        var y = 1 - 2 * (j / (S - 1));
        for (var i = 0; i < S; i++) {
          var x = 2 * (i / (S - 1)) - 1;
          var u = evalDisp(x, y);
          // Jacobian determinant of forward map (x + ux, y + uy)
          if (i % 3 === 0 && j % 3 === 0 && Math.abs(x) < 0.85 && Math.abs(y) < 0.85) {
            var uxR = evalDisp(x + eps, y), uxL = evalDisp(x - eps, y);
            var uyU = evalDisp(x, y + eps), uyD = evalDisp(x, y - eps);
            var dxdx = 1 + (uxR[0] - uxL[0]) / (2 * eps);
            var dxdy = (uyU[0] - uyD[0]) / (2 * eps);
            var dydx = (uxR[1] - uxL[1]) / (2 * eps);
            var dydy = 1 + (uyU[1] - uyD[1]) / (2 * eps);
            var detJ = dxdx * dydy - dxdy * dydx;
            if (detJ < minJ) minJ = detJ;
          }
          // Sample synthetic subject brain (slightly wider baseline so Normalise matches template)
          var sx = (x - u[0]) * 0.90;
          var sy = (y - u[1]) * 1.04;
          var t = sampleBrainTissue(sx, sy);
          var idx = (j * S + i) * 4;
          if (t === 0) {
            imd.data[idx] = isDark ? 20 : 250;
            imd.data[idx+1] = isDark ? 23 : 249;
            imd.data[idx+2] = isDark ? 28 : 246;
            imd.data[idx+3] = 255;
          } else {
            var v = lut[t];
            imd.data[idx] = v; imd.data[idx+1] = v; imd.data[idx+2] = v; imd.data[idx+3] = 255;
          }
        }
      }
      octx.putImageData(imd, 0, 0);
      ctx.drawImage(off, 0, 0, W, H);

      function toPx(x, y) { return [(x + 1) * 0.5 * W, (1 - y) * 0.5 * H]; }

      // Deformed coordinate grid
      if (showGrid) {
        var G = 12;
        ctx.strokeStyle = minJ <= 0 ? (isDark ? 'rgba(242,114,145,0.65)' : 'rgba(181,42,75,0.62)') : (isDark ? 'rgba(232,181,79,0.52)' : 'rgba(168,111,14,0.52)');
        ctx.lineWidth = 1.1;
        for (var gi = 0; gi <= G; gi++) {
          var vLine = -0.92 + (gi / G) * 1.84;
          ctx.beginPath();
          for (var s = 0; s <= 32; s++) {
            var t2 = -0.92 + (s / 32) * 1.84;
            var uH = evalDisp(t2, vLine);
            var pH = toPx(t2 + uH[0], vLine + uH[1]);
            if (s === 0) ctx.moveTo(pH[0], pH[1]); else ctx.lineTo(pH[0], pH[1]);
          }
          ctx.stroke();

          ctx.beginPath();
          for (var s2 = 0; s2 <= 32; s2++) {
            var t3 = -0.92 + (s2 / 32) * 1.84;
            var uV = evalDisp(vLine, t3);
            var pV = toPx(vLine + uV[0], t3 + uV[1]);
            if (s2 === 0) ctx.moveTo(pV[0], pV[1]); else ctx.lineTo(pV[0], pV[1]);
          }
          ctx.stroke();
        }
      }

      // Dashed ICBM Template contour
      ctx.strokeStyle = getToken(root, '--p-c-teal', '#1f6b75');
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (var k = 0; k <= 80; k++) {
        var a = (k / 80) * Math.PI * 2;
        var gyri = 0.032 * Math.cos(8 * a) + 0.022 * Math.sin(14 * a + 0.5);
        var ry = (1 + gyri) * Math.sin(a);
        var y = ry * 0.86;
        var x = (1 + gyri) * Math.cos(a) * 0.72 * (1 - 0.08 * y);
        var pp = toPx(x, y);
        if (k === 0) ctx.moveTo(pp[0], pp[1]); else ctx.lineTo(pp[0], pp[1]);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);

      if (minJ <= 0) {
        jacPill.className = 'prep-pill prep-pill-warn';
        jacPill.textContent = 'Folded! min det(J) = ' + fmt(minJ, 2);
        gridLegendLine.style.background = 'var(--p-c-rose)';
        gridLegendText.textContent = 'Deformed grid (folded!)';
      } else {
        jacPill.className = 'prep-pill prep-pill-ok';
        jacPill.textContent = 'Valid · min det(J) = ' + fmt(minJ, 2);
        gridLegendLine.style.background = 'var(--p-c-ochre)';
        gridLegendText.textContent = 'Deformed grid';
      }

      var wS = fmt(widthWarp, 2), vS = '(' + fmt(ventWarp, 2) + ')';
      matlab.setLines([
        { text: '% An axial slice of a T1 scan in MNI space (or use your own anat/wmsub-XX-T1w.nii)', tag: 'init' },
        { text: "V   = spm_vol(fullfile(spm('Dir'), 'canonical', 'single_subj_T1.nii'));", tag: 'init' },
        { text: '[X, Y] = meshgrid(linspace(-1, 1, 128));                 % grid coordinates, as in the figure', tag: 'init' },
        { text: 'ijk = V.mat \\ [100*X(:)\'; 110*Y(:)\' - 18; 10*ones(1, numel(X)); ones(1, numel(X))];  % z = 10 mm', tag: 'init' },
        { text: 'img = reshape(spm_sample_vol(V, ijk(1,:), ijk(2,:), ijk(3,:), 1), size(X));', tag: 'init' },
        { text: '% Two displacement images: ux (left/right shift) and uy (up/down shift) at every point', tag: 'width' },
        { text: 'G   = exp(-((X - ' + fmt(bumpCx, 2) + ').^2 + (Y - ' + fmt(bumpCy, 2) + ').^2)/0.095);   % local tug (drag in the figure)', tag: 'local' },
        { text: 'ux  = ' + wS + '*sin(pi*X).*cos(pi*Y/2) + ' + vS + '*2.4*X.*exp(-(X.^2+Y.^2)/0.14) + (' + fmt(localPushX, 2) + ')*G;', tag: 'width' },
        { text: 'uy  = ' + fmt(-0.35 * widthWarp, 3) + '*sin(pi*Y).*cos(pi*X/2) + ' + vS + '*2.4*Y.*exp(-(X.^2+Y.^2)/0.14) + (' + fmt(localPushY, 2) + ')*G;', tag: 'vent' },
        { text: "img_warped = interp2(X, Y, img, X - ux, Y - uy, 'linear', 0);  % move the image content by (ux, uy)", tag: 'local' },
        { text: '% Jacobian determinant: how much each small square of the grid grows or shrinks', tag: 'jac' },
        { text: 'h = X(1,2) - X(1,1);', tag: 'jac' },
        { text: '[J11, J12] = gradient(X + ux, h);   [J21, J22] = gradient(Y + uy, h);', tag: 'jac' },
        { text: 'detJ = J11.*J22 - J12.*J21;', tag: 'jac' },
        { text: 'min(detJ(:))      % figure shows ' + fmt(minJ, 2) + (minJ <= 0 ? ' <-- 0 or less: the grid has folded!' : ' (above 0: no folding)'), tag: 'jac' },
        { text: "figure; subplot(1,3,1); imagesc(ux); axis xy image; title('ux')", tag: 'plot' },
        { text: "subplot(1,3,2); imagesc(uy); axis xy image; title('uy')", tag: 'plot' },
        { text: "subplot(1,3,3); imagesc(img_warped); axis xy image; colormap gray; title('warped')", tag: 'plot' }
      ], flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'prep-body' }, [
      el('div', { class: 'prep-controls-3' }, [sWidth.node, sVent.node, sPush.node]),
      el('div', { class: 'prep-grid-warp' }, [leftCol, rightCol]),
      callout
    ]));
    root.appendChild(matlab.node);
    observeTheme(function () { render(); });
    render(null);
  }

  /* ------------------------------------------------------------------------
     9. FIGURE 6: Unified Segmentation — Bias Field (INU) & 1D GMM
     ------------------------------------------------------------------------ */
  function mountSegBias(root) {
    var N = 64;
    var base = buildAxialPhantom(N, 'T1', 0);
    var randn = makeRandn(42);
    // Fixed realistic voxel noise for each tissue pixel
    var noise = new Float32Array(N * N);
    for (var i = 0; i < N * N; i++) noise[i] = randn() * 9.5;

    var biasStrength = 0.54; // 0..0.60 multiplicative shading
    var correction = 0.0;    // 0..1.0 amount of bias field removed

    var btnBefore = el('button', { class: 'prep-btn prep-btn-sm is-active', type: 'button', text: 'Before correction' });
    var btnAfter = el('button', { class: 'prep-btn prep-btn-sm', type: 'button', text: 'After bias correction' });

    var header = el('div', { class: 'prep-header' }, [
      el('div', { class: 'prep-header-text' }, [
        el('div', { class: 'prep-kicker', text: 'Interactive Figure 6 · Unified Segmentation & Bias Correction' }),
        el('h3', { class: 'prep-title', text: 'How Intensity Non-Uniformity Blurs Tissue Histograms' }),
        el('p', {
          class: 'prep-subtitle',
          text: 'MRI coils create slow brightness shading across the head, smearing Grey Matter and White Matter intensities together. Slide Bias Correction from 0% to 100% and watch the three Gaussian tissue peaks snap apart.'
        })
      ]),
      el('div', { class: 'prep-header-actions' }, [btnBefore, btnAfter])
    ]);

    var sBias = makeSlider('<span class="prep-dot" style="background:var(--p-c-rose)"></span>Coil bias field strength', 'var(--p-c-rose)', 0, 60, 2, 54, '%', function (v) { biasStrength = v / 100; render('bias'); });
    var sCorr = makeSlider('<span class="prep-dot" style="background:var(--p-c-olive)"></span>Bias correction applied', 'var(--p-c-olive)', 0, 100, 2, 0, '%', function (v) { correction = v / 100; render('corr'); });

    btnBefore.addEventListener('click', function () { correction = 0; sCorr.setVal(0); render('corr'); });
    btnAfter.addEventListener('click', function () { correction = 1; sCorr.setVal(100); render('corr'); });

    var cSlice = el('canvas', { width: '210', height: '210', style: 'width:100%;max-width:205px;height:auto;display:block;margin:0 auto;' });
    var svgHist = svgEl('svg', { class: 'prep-svg', viewBox: '0 0 330 225' });
    var sepPill = el('span', { class: 'prep-pill' });

    var leftPanel = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title', text: 'T1 Slice (with coil shading)' }),
      el('div', { class: 'prep-canvas-wrap', style: 'background:#0d1015;padding:4px;' }, [cSlice]),
      el('div', { style: 'font-size:11px;color:var(--p-ink-muted);margin-top:6px;text-align:center;' }, [
        'Smooth multiplicative bias: brighter top-left, darker bottom-right.'
      ])
    ]);

    var rightPanel = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title' }, [
        el('span', { text: '1D Histogram & 3-Gaussian Mixture Model' }),
        sepPill
      ]),
      svgHist,
      el('div', { class: 'prep-legend' }, [
        el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-dot', style: 'background:var(--p-c-olive)' }), 'CSF']),
        el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-dot', style: 'background:var(--p-c-verm)' }), 'Grey Matter']),
        el('span', { class: 'prep-legend-item' }, [el('span', { class: 'prep-dot', style: 'background:var(--p-c-teal)' }), 'White Matter'])
      ])
    ]);

    var callout = el('div', { class: 'prep-callout' }, [
      el('span', { class: 'prep-callout-label', text: 'Try this' }),
      el('p', {
        html: 'At <code>0%</code> correction, dark White Matter in the bottom of the scan has the same brightness as bright Grey Matter at the top, so the red and teal Gaussians overlap (see the overlap %). Click <strong>After bias correction</strong> to watch SPM separate the tissues cleanly.'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB / SPM — Bias correction on your own T1', { subject: true });

    function biasVal(x, y) {
      // Smooth low-frequency multiplicative field centred at 1.0
      return 1 + biasStrength * (0.62 * y - 0.42 * x + 0.18 * (x * x - y * y));
    }

    function render(flashTag) {
      btnBefore.classList.toggle('is-active', correction < 0.5);
      btnAfter.classList.toggle('is-active', correction >= 0.5);

      var off = document.createElement('canvas');
      off.width = N; off.height = N;
      var octx = off.getContext('2d');
      var imd = octx.createImageData(N, N);

      var B = 42;
      var histAll = new Float32Array(B);
      var sums = [0, 0, 0, 0], sqs = [0, 0, 0, 0], cnts = [0, 0, 0, 0];
      var totalBrain = 0;

      for (var r = 0; r < N; r++) {
        var y = 1 - 2 * (r / (N - 1));
        for (var c = 0; c < N; c++) {
          var x = 2 * (c / (N - 1)) - 1;
          var idx = r * N + c;
          var t = base.tissue[idx];
          var trueBias = biasVal(x, y);
          // Effective residual bias after partial correction
          var estBias = 1 + correction * (trueBias - 1);
          var raw = base.img[idx] + (t > 0 ? noise[idx] : 0);
          var val = t > 0 ? clamp((raw * trueBias) / estBias, 1, 254) : 6;

          imd.data[idx*4] = val; imd.data[idx*4+1] = val; imd.data[idx*4+2] = val; imd.data[idx*4+3] = 255;

          if (t > 0) {
            var bIdx = clamp(Math.floor((val / 256) * B), 0, B - 1);
            histAll[bIdx] += 1;
            sums[t] += val;
            sqs[t] += val * val;
            cnts[t] += 1;
            totalBrain++;
          }
        }
      }
      octx.putImageData(imd, 0, 0);
      var ctx = cSlice.getContext('2d');
      ctx.clearRect(0, 0, cSlice.width, cSlice.height);
      ctx.drawImage(off, 0, 0, cSlice.width, cSlice.height);

      // Compute mean & SD of CSF(1), GM(2), WM(3)
      var mu = [0, 0, 0, 0], sd = [1, 1, 1, 1], wt = [0, 0, 0, 0];
      for (var t2 = 1; t2 <= 3; t2++) {
        mu[t2] = sums[t2] / Math.max(1, cnts[t2]);
        var v2 = sqs[t2] / Math.max(1, cnts[t2]) - mu[t2] * mu[t2];
        sd[t2] = Math.sqrt(Math.max(16, v2));
        wt[t2] = cnts[t2] / Math.max(1, totalBrain);
      }

      // Compute GM vs WM Bayes overlap proxy (Fisher / overlap)
      // Overlap of the GM and WM bell curves: the area that lies under both of them
      var ovl = 0;
      for (var iv0 = 0; iv0 <= 320; iv0 += 0.5) {
        var fG = Math.exp(-0.5 * Math.pow((iv0 - mu[2]) / sd[2], 2)) / (sd[2] * Math.sqrt(2 * Math.PI));
        var fW = Math.exp(-0.5 * Math.pow((iv0 - mu[3]) / sd[3], 2)) / (sd[3] * Math.sqrt(2 * Math.PI));
        ovl += Math.min(fG, fW) * 0.5;
      }
      var overlapPct = Math.round(100 * ovl);
      sepPill.className = 'prep-pill ' + (overlapPct <= 10 ? 'prep-pill-ok' : 'prep-pill-warn');
      sepPill.textContent = 'GM/WM overlap ' + overlapPct + '%';

      // Draw SVG histogram + 3 Gaussian curves
      svgHist.innerHTML = '';
      var W = 330, H = 225, pad = { t: 16, r: 12, b: 30, l: 24 };
      var pW = W - pad.l - pad.r, pH = H - pad.t - pad.b;
      var binW = 256 / B;
      var maxDens = 0.001;
      for (var k = 0; k < B; k++) {
        var dens = histAll[k] / (totalBrain * binW);
        if (dens > maxDens) maxDens = dens;
      }
      maxDens = Math.max(maxDens * 1.15, 0.016);

      var xS = function (v) { return pad.l + (v / 256) * pW; };
      var yS = function (d) { return pad.t + pH - (d / maxDens) * pH; };

      // Histogram bars
      for (var bi = 0; bi < B; bi++) {
        var dVal = histAll[bi] / (totalBrain * binW);
        var bh = (dVal / maxDens) * pH;
        svgHist.appendChild(svgEl('rect', {
          x: xS(bi * binW), y: pad.t + pH - bh, width: (pW / B) - 1, height: bh,
          fill: 'var(--p-rule-strong)', opacity: '0.45'
        }));
      }

      // 3 Gaussian curves (CSF, GM, WM)
      var cols = ['', 'var(--p-c-olive)', 'var(--p-c-verm)', 'var(--p-c-teal)'];
      for (var cIdx = 1; cIdx <= 3; cIdx++) {
        var gPts = [];
        for (var px = 0; px <= 128; px++) {
          var iv = px * 2;
          var gVal = wt[cIdx] * (1 / (sd[cIdx] * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * Math.pow((iv - mu[cIdx]) / sd[cIdx], 2));
          gPts.push(xS(iv).toFixed(1) + ',' + yS(gVal).toFixed(1));
        }
        svgHist.appendChild(svgEl('polyline', {
          points: gPts.join(' '), fill: 'none', stroke: cols[cIdx], 'stroke-width': '2.2'
        }));
      }

      svgHist.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: pad.t + pH, y2: pad.t + pH, class: 'prep-axis' }));
      [0, 64, 128, 192, 255].forEach(function (tk) {
        var tLbl = svgEl('text', { x: xS(tk), y: pad.t + pH + 14, 'text-anchor': 'middle', class: 'prep-tick' });
        tLbl.textContent = String(tk); svgHist.appendChild(tLbl);
      });
      var axLbl = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'prep-axis-label' });
      axLbl.textContent = 'T1 image intensity'; svgHist.appendChild(axLbl);

      matlab.setLines([
        { text: '% Run from your sub-XX folder after Segment (with "Save INU corrected" switched on)', tag: 'init' },
        { text: "raw  = spm_read_vols(spm_vol('anat/sub-XX-T1w.nii'));          % T1 as it came off the scanner", tag: 'init' },
        { text: "corr = spm_read_vols(spm_vol('anat/msub-XX-T1w.nii'));         % SPM's bias-corrected T1", tag: 'init' },
        { text: "gm   = spm_read_vols(spm_vol('anat/c1sub-XX-T1w.nii')) > 0.9;  % voxels that are clearly grey matter", tag: 'init' },
        { text: "wm   = spm_read_vols(spm_vol('anat/c2sub-XX-T1w.nii')) > 0.9;  % voxels that are clearly white matter", tag: 'init' },
        { text: 'bias = raw ./ corr;                    % the smooth bias field that SPM estimated', tag: 'bias' },
        { text: 'a    = ' + fmt(correction, 2) + ';                          % how much of the correction to apply (slider: ' + fmt(correction * 100, 0) + '%)', tag: 'corr' },
        { text: 'img  = raw ./ (1 + a*(bias - 1));      % a = 0: raw image, a = 1: fully corrected', tag: 'corr' },
        { text: "figure; histogram(img(gm), 100); hold on; histogram(img(wm), 100); hold off", tag: 'plot' },
        { text: "legend('grey matter', 'white matter'); xlabel('T1 intensity')   % watch the overlap shrink as a goes to 1", tag: 'plot' },
        { text: '% (The "coil bias field strength" slider only changes the toy image above.)', tag: 'bias' }
      ], flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'prep-body' }, [
      el('div', { class: 'prep-controls' }, [sBias.node, sCorr.node]),
      el('div', { class: 'prep-grid-2' }, [leftPanel, rightPanel]),
      callout
    ]));
    root.appendChild(matlab.node);
    render(null);
  }

  /* ------------------------------------------------------------------------
     10. FIGURE 7: Spatial Smoothing — Convolution, FWHM & Group Overlap
     ------------------------------------------------------------------------ */
  function mountSmoothing(root) {
    var fwhm = 8.0;          // mm (0..16, SPM default ~6-10 mm)
    var kernelType = 'gauss'; // 'gauss' | 'circle'
    var demoMode = 'group';   // 'group' | 'dots'

    // Fixed sparse dot field and noisy 2-subject activation field (64x64, 1 px = 1 mm)
    var S = 64;
    var dotsImg = new Float32Array(S * S);
    var dotCoords = [[14,16],[22,44],[30,22],[40,36],[48,18],[18,52],[44,50],[32,46],[52,32],[26,32]];
    for (var d = 0; d < dotCoords.length; d++) dotsImg[dotCoords[d][1] * S + dotCoords[d][0]] = 1.0;

    var randnA = makeRandn(101), randnB = makeRandn(202);
    var subjA = new Float32Array(S * S);
    var subjB = new Float32Array(S * S);
    for (var j = 0; j < S; j++) {
      for (var i = 0; i < S; i++) {
        // Two subjects with compact 3mm activation peaks misaligned by 7mm (x=28 vs x=35)
        var peakA = 1.5 * Math.exp(-((i - 28)*(i - 28) + (j - 31)*(j - 31)) / 9);
        var peakB = 1.5 * Math.exp(-((i - 35)*(i - 35) + (j - 33)*(j - 33)) / 9);
        subjA[j * S + i] = peakA + randnA() * 0.38;
        subjB[j * S + i] = peakB + randnB() * 0.38;
      }
    }

    var btnGroup = el('button', { class: 'prep-btn prep-btn-sm is-active', type: 'button', text: 'Group overlap (2 subjects)' });
    var btnDots = el('button', { class: 'prep-btn prep-btn-sm', type: 'button', text: 'Sparse dots' });
    var btnGauss = el('button', { class: 'prep-btn prep-btn-sm is-active', type: 'button', text: 'Gaussian kernel' });
    var btnCircle = el('button', { class: 'prep-btn prep-btn-sm', type: 'button', text: 'Circle kernel' });

    var header = el('div', { class: 'prep-header' }, [
      el('div', { class: 'prep-header-text' }, [
        el('div', { class: 'prep-kicker', text: 'Interactive Figure 7 · Spatial Smoothing & FWHM' }),
        el('h3', { class: 'prep-title', text: 'Gaussian Convolution, FWHM, and the Group-Overlap Trade-Off' }),
        el('p', {
          class: 'prep-subtitle',
          text: 'Spatial smoothing blurs each voxel with a Gaussian kernel (typically 6–10 mm FWHM) to suppress noise and help misaligned activation peaks overlap across participants.'
        })
      ]),
      el('div', { class: 'prep-header-actions' }, [btnGroup, btnDots])
    ]);

    var sFwhm = makeSlider('<span class="prep-dot" style="background:var(--p-c-cobalt)"></span>Smoothing FWHM', 'var(--p-c-cobalt)', 0, 16, 0.5, fwhm, ' mm', function (v) { fwhm = v; render('fwhm'); });

    var cConv = el('canvas', { width: '230', height: '230', style: 'width:100%;max-width:225px;height:auto;display:block;margin:0 auto;' });
    var svgKern = svgEl('svg', { class: 'prep-svg', viewBox: '0 0 330 220' });
    var snrPill = el('span', { class: 'prep-pill prep-pill-ok' });

    var leftPanel = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title' }, [
        el('span', { text: 'Convolved Output Image' }),
        snrPill
      ]),
      el('div', { class: 'prep-canvas-wrap', style: 'background:#0d1015;padding:4px;' }, [cConv]),
      el('div', { style: 'display:flex;justify-content:center;gap:6px;margin-top:8px;' }, [btnGauss, btnCircle])
    ]);

    var rightPanel = el('div', { class: 'prep-panel' }, [
      el('div', { class: 'prep-panel-title', text: '1D Kernel Cross-Section & FWHM Definition' }),
      svgKern,
      el('div', { style: 'font-size:11.5px;color:var(--p-ink-muted);margin-top:6px;line-height:1.45;' }, [
        'For a Gaussian, ',
        el('code', { text: 'FWHM = 2\u221A(2 ln 2)\u00B7\u03C3 \u2248 2.355\u00B7\u03C3' }),
        ': the width of the bell curve at half its peak height.'
      ])
    ]);

    var callout = el('div', { class: 'prep-callout' }, [
      el('span', { class: 'prep-callout-label', text: 'Try this' }),
      el('p', {
        html: 'In <strong>Group overlap</strong> mode, drag FWHM from <code>0 mm</code> (noisy, two barely overlapping spots) to <code>8 mm</code> (peaks fuse and noise drops &rarr; peak Group SNR), then push to <code>16 mm</code> to see over-blurring. Switch to <strong>Sparse dots</strong> and toggle <strong>Circle vs. Gaussian</strong> to compare a hard-edged average (circle) with a Gaussian weighted average.'
      })
    ]);

    var matlab = createMatlabBox('Live MATLAB / SPM — Gaussian FWHM smoothing on your own scan', { subject: true });

    btnGroup.addEventListener('click', function () { demoMode = 'group'; btnGroup.classList.add('is-active'); btnDots.classList.remove('is-active'); render('mode'); });
    btnDots.addEventListener('click', function () { demoMode = 'dots'; btnDots.classList.add('is-active'); btnGroup.classList.remove('is-active'); render('mode'); });
    btnGauss.addEventListener('click', function () { kernelType = 'gauss'; btnGauss.classList.add('is-active'); btnCircle.classList.remove('is-active'); render('kern'); });
    btnCircle.addEventListener('click', function () { kernelType = 'circle'; btnCircle.classList.add('is-active'); btnGauss.classList.remove('is-active'); render('kern'); });

    function convolve2D(src, fwhmMm, type) {
      if (fwhmMm < 0.3) return src.slice();
      var sigma = fwhmMm / Math.sqrt(8 * Math.log(2));
      var rad = Math.min(18, Math.max(1, Math.ceil(type === 'gauss' ? sigma * 2.6 : fwhmMm * 0.5)));
      var K = 2 * rad + 1;
      var ker = new Float32Array(K * K);
      var kSum = 0;
      for (var dy = -rad; dy <= rad; dy++) {
        for (var dx = -rad; dx <= rad; dx++) {
          var r2 = dx * dx + dy * dy;
          var w = type === 'gauss'
            ? Math.exp(-r2 / (2 * sigma * sigma))
            : (Math.sqrt(r2) <= fwhmMm * 0.5 ? 1 : 0);
          ker[(dy + rad) * K + (dx + rad)] = w;
          kSum += w;
        }
      }
      for (var m = 0; m < K * K; m++) ker[m] /= Math.max(1e-9, kSum);

      var out = new Float32Array(S * S);
      for (var y = 0; y < S; y++) {
        for (var x = 0; x < S; x++) {
          var acc = 0;
          for (var ky = -rad; ky <= rad; ky++) {
            var yy = y + ky;
            if (yy < 0 || yy >= S) continue;
            for (var kx = -rad; kx <= rad; kx++) {
              var xx = x + kx;
              if (xx < 0 || xx >= S) continue;
              acc += src[yy * S + xx] * ker[(ky + rad) * K + (kx + rad)];
            }
          }
          out[y * S + x] = acc;
        }
      }
      return out;
    }

    function render(flashTag) {
      var sigma = fwhm / Math.sqrt(8 * Math.log(2));
      var off = document.createElement('canvas');
      off.width = S; off.height = S;
      var octx = off.getContext('2d');
      var imd = octx.createImageData(S, S);

      if (demoMode === 'dots') {
        var outD = convolve2D(dotsImg, fwhm, kernelType);
        var mx = 0.001;
        for (var i = 0; i < S * S; i++) if (outD[i] > mx) mx = outD[i];
        for (var j = 0; j < S * S; j++) {
          // Dark ink dots on a light background
          var v = Math.round(248 - 228 * clamp(outD[j] / mx, 0, 1));
          imd.data[j*4] = v; imd.data[j*4+1] = v; imd.data[j*4+2] = v; imd.data[j*4+3] = 255;
        }
        snrPill.className = 'prep-pill prep-pill-neutral';
        snrPill.textContent = kernelType === 'gauss' ? 'Gaussian blur' : 'Circle ROI count';
      } else {
        var sA = convolve2D(subjA, fwhm, kernelType);
        var sB = convolve2D(subjB, fwhm, kernelType);
        // Group average (A + B) / 2 and background noise SD
        var avg = new Float32Array(S * S);
        var bgSq = 0, bgN = 0, peakVal = -99;
        for (var k = 0; k < S * S; k++) {
          var g = 0.5 * (sA[k] + sB[k]);
          avg[k] = g;
          var x = k % S, y = Math.floor(k / S);
          var dist = Math.hypot(x - 31.5, y - 32);
          if (dist < 14 && g > peakVal) peakVal = g;
          if (dist > 20) { bgSq += g * g; bgN++; }
        }
        var noiseSd = Math.sqrt(Math.max(1e-6, bgSq / bgN));
        var snr = peakVal / noiseSd;
        snrPill.className = 'prep-pill ' + (snr > 5.5 ? 'prep-pill-ok' : 'prep-pill-neutral');
        snrPill.textContent = 'Group SNR = ' + fmt(snr, 1);

        for (var p = 0; p < S * S; p++) {
          var norm = clamp((avg[p] + 0.35) / 1.15, 0, 1);
          // Warm scientific heatmap (slate -> ochre -> vermilion -> cream)
          var r = Math.round(clamp(25 + norm * 230, 0, 255));
          var gr = Math.round(clamp(30 + Math.pow(norm, 1.5) * 195, 0, 255));
          var b = Math.round(clamp(45 + Math.pow(norm, 2.8) * 180, 0, 255));
          imd.data[p*4] = r; imd.data[p*4+1] = gr; imd.data[p*4+2] = b; imd.data[p*4+3] = 255;
        }
      }

      octx.putImageData(imd, 0, 0);
      var ctx = cConv.getContext('2d');
      ctx.clearRect(0, 0, cConv.width, cConv.height);
      ctx.drawImage(off, 0, 0, cConv.width, cConv.height);

      // In Group mode, mark Subject A & B true peak centres
      if (demoMode === 'group') {
        var sc = cConv.width / S;
        ctx.strokeStyle = '#58bfc9'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(28 * sc, 31 * sc, 5, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(35 * sc, 33 * sc, 5, 0, Math.PI * 2); ctx.stroke();
      }

      // Right SVG: 1D Kernel cross-section with explicit FWHM double-arrow
      svgKern.innerHTML = '';
      var W = 330, H = 220, pad = { t: 22, r: 16, b: 32, l: 34 };
      var pW = W - pad.l - pad.r, pH = H - pad.t - pad.b;
      var xMin = -18, xMax = 18;
      var xS = function (mm) { return pad.l + ((mm - xMin) / (xMax - xMin)) * pW; };
      var yS = function (v) { return pad.t + pH - v * pH; };

      svgKern.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: yS(0), y2: yS(0), class: 'prep-axis' }));
      svgKern.appendChild(svgEl('line', { x1: xS(0), x2: xS(0), y1: pad.t, y2: yS(0), class: 'prep-grid' }));
      svgKern.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: yS(0.5), y2: yS(0.5), class: 'prep-grid' }));

      var hLbl = svgEl('text', { x: pad.l - 5, y: yS(0.5) + 3, 'text-anchor': 'end', class: 'prep-tick' });
      hLbl.textContent = '0.5'; svgKern.appendChild(hLbl);
      var tLbl = svgEl('text', { x: pad.l - 5, y: yS(1) + 3, 'text-anchor': 'end', class: 'prep-tick' });
      tLbl.textContent = '1.0'; svgKern.appendChild(tLbl);

      var pts = [];
      for (var xi = 0; xi <= 144; xi++) {
        var xv = xMin + (xi / 144) * (xMax - xMin);
        var kv;
        if (fwhm < 0.3) kv = Math.abs(xv) < 0.35 ? 1 : 0;
        else if (kernelType === 'gauss') kv = Math.exp(-(xv * xv) / (2 * sigma * sigma));
        else kv = Math.abs(xv) <= fwhm * 0.5 ? 1 : 0;
        pts.push(xS(xv).toFixed(1) + ',' + yS(kv).toFixed(1));
      }
      svgKern.appendChild(svgEl('polyline', {
        points: pts.join(' '), fill: 'none', stroke: 'var(--p-c-cobalt)', 'stroke-width': '2.3'
      }));

      // Explicit FWHM span bar at height 0.5
      if (fwhm >= 0.5) {
        var xL = xS(-fwhm / 2), xR = xS(fwhm / 2), yM = yS(0.5);
        svgKern.appendChild(svgEl('line', {
          x1: xL, x2: xR, y1: yM, y2: yM, stroke: 'var(--p-c-verm)', 'stroke-width': '2.4'
        }));
        svgKern.appendChild(svgEl('circle', { cx: xL, cy: yM, r: '3.2', fill: 'var(--p-c-verm)' }));
        svgKern.appendChild(svgEl('circle', { cx: xR, cy: yM, r: '3.2', fill: 'var(--p-c-verm)' }));
        var fwTxt = svgEl('text', { x: xS(0), y: pad.t - 6, 'text-anchor': 'middle', class: 'prep-mono-label' });
        fwTxt.style.fill = 'var(--p-c-verm)';
        fwTxt.textContent = 'FWHM = ' + fmt(fwhm, 1) + ' mm' + (kernelType === 'gauss' ? '  (\u03C3 = ' + fmt(sigma, 2) + ' mm)' : ' (diameter)');
        svgKern.appendChild(fwTxt);
      }

      [-15, -10, -5, 0, 5, 10, 15].forEach(function (tk) {
        var tl = svgEl('text', { x: xS(tk), y: yS(0) + 14, 'text-anchor': 'middle', class: 'prep-tick' });
        tl.textContent = String(tk); svgKern.appendChild(tl);
      });
      var xAx = svgEl('text', { x: pad.l + pW / 2, y: H - 3, 'text-anchor': 'middle', class: 'prep-axis-label' });
      xAx.textContent = 'Distance from voxel centre (mm)'; svgKern.appendChild(xAx);

      var fwS = fmt(fwhm, 1);
      var outName = 'func/test_s' + fwS.replace('.', 'p') + 'mm_vol1.nii';
      var smLines = [
        { text: '% Run from your sub-XX folder after Normalise (Write): smooth one volume and compare', tag: 'init' },
        { text: 'fwhm  = ' + fwS + ';                              % Full Width at Half Maximum (mm)', tag: 'fwhm' },
        { text: 'sigma = fwhm / sqrt(8*log(2))            % the Gaussian\'s standard deviation = ' + fmt(sigma, 2) + ' mm', tag: 'fwhm' },
        { text: "in    = 'func/wrsub-XX_ses-mri_task-facerecognition_run-01_bold.nii,1';  % volume 1 of run 1", tag: 'init' },
        { text: "out   = '" + outName + "';", tag: 'fwhm' }
      ];
      if (fwhm < 0.5) {
        smLines.push({ text: '% FWHM = 0 mm means no smoothing at all: the image stays exactly as it is', tag: 'fwhm' });
      } else {
        smLines.push({ text: 'spm_smooth(in, out, [fwhm fwhm fwhm]);   % the same Gaussian smoothing as the Smooth button', tag: 'kern' });
        smLines.push({ text: 'spm_check_registration(char(in, out));  % view them together: unsmoothed, then smoothed', tag: 'kern' });
      }
      smLines.push({ text: '% The Smooth button does this for all 208 volumes and adds the prefix s (swrsub-XX_...)', tag: 'init' });
      matlab.setLines(smLines, flashTag);
    }

    root.appendChild(header);
    root.appendChild(el('div', { class: 'prep-body' }, [
      el('div', { class: 'prep-controls' }, [sFwhm.node]),
      el('div', { class: 'prep-grid-2' }, [leftPanel, rightPanel]),
      callout
    ]));
    root.appendChild(matlab.node);
    render(null);
  }

  /* ------------------------------------------------------------------------
     11. Bootstrap & Material for MkDocs Instant-Navigation Support
     ------------------------------------------------------------------------ */
  var WIDGETS = {
    'rigid-3d': mountRigid3D,
    'optimisation': mountOptimisation,
    'coreg-mi': mountCoregMI,
    'warp-1d': mountWarp1D,
    'warp-2d': mountWarp2D,
    'seg-bias': mountSegBias,
    'smoothing': mountSmoothing
  };

  function mountAll() {
    var nodes = document.querySelectorAll('[data-prep-widget]');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.dataset.prepMounted === 'true') continue;
      var kind = node.dataset.prepWidget;
      var fn = WIDGETS[kind];
      if (fn) {
        node.dataset.prepMounted = 'true';
        node.innerHTML = '';
        fn(node);
      }
    }
  }

  window.__PREP_LAB_MOUNT__ = mountAll;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountAll);
  } else {
    mountAll();
  }

  if (typeof window.document$ !== 'undefined' && window.document$.subscribe) {
    window.document$.subscribe(function () { mountAll(); });
  }
})();
