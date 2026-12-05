/* ==========================================================================
   Rahul Das: physics.js
   Three small live figures, written from scratch for this site:

   SpinField  Classical spins on a square lattice, evolving under the
              Landau–Lifshitz–Gilbert equation
                  dS/dt = -γ/(1+α²) [ S × B + α S × (S × B) ]
              The local field B points toward the cursor (or a slowly
              wandering probe when idle). Click → an inversion (π) pulse
              sweeps outward and flips every spin it passes.

   TrapSim    Non-interacting atoms in a 2D isotropic harmonic trap.
              Quench ω → 2ω to excite the breathing mode at 2ω, or switch
              the trap off for ballistic time-of-flight expansion. The
              dashed trace is the analytic width σ(t).

   BeamSim    A molecular beam (source → skimmer → transverse laser
              cooling → detector). Molecules inside the cooling beams feel
              a velocity-dependent force −βv plus momentum-diffusion noise.

   All three pause when off-screen or in a background tab, and respect
   "reduce motion" (they then only move while you interact with them).
   ========================================================================== */
(function () {
  'use strict';

  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TAU = Math.PI * 2;

  function gauss() {
    var u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function fitCanvas(canvas, w, h) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  /* Animation loop that only runs while `el` is visible and the tab is active.
     step(dt) may return false to let the loop sleep until start() is called again. */
  function makeLoop(el, step) {
    var visible = false, running = false, raf = 0, last = 0;
    function tick(now) {
      raf = 0;
      if (!running) return;
      var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (step(dt) === false) { running = false; return; }
      raf = requestAnimationFrame(tick);
    }
    function start() {
      if (running || !visible || document.hidden) return;
      running = true; last = performance.now();
      raf = requestAnimationFrame(tick);
    }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0.01 }).observe(el);
    } else { visible = true; start(); }
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
    return { start: start, stop: stop };
  }

  function onResize(el, fn) {
    var pending = 0;
    function run() { pending = 0; fn(); }
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { if (!pending) pending = requestAnimationFrame(run); }).observe(el);
    } else {
      window.addEventListener('resize', function () { if (!pending) pending = requestAnimationFrame(run); });
    }
  }

  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  /* =========================================================================
     1. Spin field (home hero)
     ========================================================================= */
  function SpinField(host) {
    var canvas = host.querySelector('[data-spin-field]');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var roSz = host.querySelector('[data-ro="sz"]');
    var roOrder = host.querySelector('[data-ro="order"]');
    var bloch = host.querySelector('canvas.bloch');
    var pulseBtn = host.querySelector('[data-pulse]');
    var UV = cssVar('--uv', '#a48cff');

    // Physical knobs (dimensionless, tuned by eye)
    var P = {
      gamma: 2.3,     // gyromagnetic ratio: sets the precession rate
      alpha: 0.22,    // Gilbert damping: how quickly spins settle onto B
      height: 95,     // how far "above" the lattice the cursor's source sits (px)
      B0: 3.1,        // field strength scale
      reach: 280,     // radius over which the field is strongest (px)
      bias: 0.22,     // small uniform field along +z
      noise: 0.9      // thermal jitter
    };

    var W = 0, H = 0, N = 0, cols = 0, rows = 0, spacing = 30;
    var px, py, S;
    var src = { x: 0, y: 0 }, target = { x: 0, y: 0 };
    var pointerOn = false, lastPointer = -1e9, lastInteract = performance.now();
    var rings = [];
    var T = 0, acc = 0;
    var sumSz = 0, sumOrder = 0, mX = 0, mY = 0, mZ = 0;

    var HB = 36, headCol = [], tailCol = [];
    for (var b = 0; b < HB; b++) {
      var hue = Math.round(b * 360 / HB + 250) % 360; // start the colour wheel at violet
      headCol[b] = 'hsla(' + hue + ',68%,72%,0.92)';
      tailCol[b] = 'hsla(' + hue + ',55%,62%,0.30)';
    }

    function seed(i) {
      var x = gauss(), y = gauss(), z = gauss() + 0.6, n = Math.hypot(x, y, z) || 1;
      S[3 * i] = x / n; S[3 * i + 1] = y / n; S[3 * i + 2] = z / n;
    }

    function resize() {
      var r = host.getBoundingClientRect();
      W = r.width; H = r.height;
      fitCanvas(canvas, W, H);
      ctx = canvas.getContext('2d');
      var sp = W < 600 ? 25 : W < 1100 ? 28 : 31;
      var c = Math.ceil(W / sp) + 1, rr = Math.ceil(H / sp) + 1;
      if (c !== cols || rr !== rows || sp !== spacing) {
        spacing = sp; cols = c; rows = rr; N = cols * rows;
        px = new Float32Array(N); py = new Float32Array(N); S = new Float32Array(N * 3);
        var ox = (W - (cols - 1) * spacing) / 2, oy = (H - (rows - 1) * spacing) / 2, i = 0;
        for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++, i++) {
          px[i] = ox + x * spacing; py[i] = oy + y * spacing; seed(i);
        }
      }
      if (!src.x) { src.x = target.x = W * (W < 700 ? 0.6 : 0.7); src.y = target.y = H * (W < 700 ? 0.25 : 0.42); }
      if (REDUCED) { for (var k = 0; k < 260; k++) step(0.02); render(); readouts(); }
    }

    function step(dt) {
      T += dt;
      var idle = !pointerOn || performance.now() - lastPointer > 3000;
      if (idle && !REDUCED) {
        if (W < 700) {   // phones: keep the probe in the open area above the name
          target.x = W * (0.5 + 0.32 * Math.sin(T * 0.23));
          target.y = H * (0.27 + 0.12 * Math.sin(T * 0.31 + 1.2));
        } else {
          target.x = W * (0.67 + 0.19 * Math.sin(T * 0.23));
          target.y = H * (0.44 + 0.24 * Math.sin(T * 0.31 + 1.2));
        }
      }
      var k = 1 - Math.exp(-dt * 7);
      src.x += (target.x - src.x) * k;
      src.y += (target.y - src.y) * k;

      var a = P.alpha, g = P.gamma / (1 + a * a);
      var h = P.height, h2 = h * h, R2 = P.reach * P.reach, nz = P.noise;
      var sSz = 0, sOrd = 0, sx0 = 0, sy0 = 0;
      for (var i = 0; i < N; i++) {
        var dx = src.x - px[i], dy = src.y - py[i], r2 = dx * dx + dy * dy;
        var inv = 1 / Math.sqrt(r2 + h2);
        var mag = P.B0 * (0.35 + 1 / (1 + r2 / R2));
        var bx = dx * inv * mag, by = dy * inv * mag, bz = h * inv * mag + P.bias;
        var bn = 1 / Math.sqrt(bx * bx + by * by + bz * bz);
        bx += (Math.random() - 0.5) * nz; by += (Math.random() - 0.5) * nz; bz += (Math.random() - 0.5) * nz;
        var j = 3 * i, sx = S[j], sy = S[j + 1], sz = S[j + 2];
        // c = S × B ;  d = S × c
        var cx = sy * bz - sz * by, cy = sz * bx - sx * bz, cz = sx * by - sy * bx;
        var ex = sy * cz - sz * cy, ey = sz * cx - sx * cz, ez = sx * cy - sy * cx;
        sx -= g * (cx + a * ex) * dt; sy -= g * (cy + a * ey) * dt; sz -= g * (cz + a * ez) * dt;
        var n = 1 / Math.sqrt(sx * sx + sy * sy + sz * sz);
        sx *= n; sy *= n; sz *= n;
        S[j] = sx; S[j + 1] = sy; S[j + 2] = sz;
        sSz += sz; sx0 += sx; sy0 += sy;
        sOrd += (sx * (dx * inv * mag) + sy * (dy * inv * mag) + sz * (h * inv * mag + P.bias)) * bn;
      }
      sumSz = sSz / N; sumOrder = sOrd / N; mX = sx0 / N; mY = sy0 / N; mZ = sumSz;

      // inversion pulses: flip every spin the wavefront passes this step
      for (var q = rings.length - 1; q >= 0; q--) {
        var ring = rings[q], r0 = ring.r * ring.r;
        ring.r += ring.v * dt;
        var r1 = ring.r * ring.r;
        for (var m = 0; m < N; m++) {
          var ddx = px[m] - ring.x, ddy = py[m] - ring.y, d2 = ddx * ddx + ddy * ddy;
          if (d2 >= r0 && d2 < r1) { var jj = 3 * m; S[jj] = -S[jj]; S[jj + 1] = -S[jj + 1]; S[jj + 2] = -S[jj + 2]; }
        }
        if (ring.r > ring.max) rings.splice(q, 1);
      }
    }

    function render() {
      ctx.clearRect(0, 0, W, H);

      // soft glow where the field source is
      var glow = ctx.createRadialGradient(src.x, src.y, 0, src.x, src.y, 170);
      glow.addColorStop(0, 'rgba(164,140,255,0.16)');
      glow.addColorStop(1, 'rgba(164,140,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(src.x - 170, src.y - 170, 340, 340);

      var L = spacing * 0.43;
      var tails = [], heads = [];
      for (var b = 0; b < HB; b++) { tails[b] = new Path2D(); heads[b] = new Path2D(); }
      var up = new Path2D(), down = new Path2D();
      for (var i = 0; i < N; i++) {
        var j = 3 * i, sx = S[j], sy = S[j + 1], sz = S[j + 2];
        var x = px[i], y = py[i];
        var m = Math.sqrt(sx * sx + sy * sy);
        if (m < 0.2) {
          if (sz > 0) up.rect(x - 1.4, y - 1.4, 2.8, 2.8);
          else down.rect(x - 1, y - 1, 2, 2);
          continue;
        }
        var bin = ((Math.floor((Math.atan2(sy, sx) + Math.PI) / TAU * HB) % HB) + HB) % HB;
        var ex = sx * L, ey = sy * L, tx = x + ex, ty = y + ey;
        tails[bin].moveTo(x - ex, y - ey); tails[bin].lineTo(x, y);
        heads[bin].moveTo(x, y); heads[bin].lineTo(tx, ty);
        if (m > 0.45) {   // small arrowhead so you can see which way each spin points
          var ux = sx / m, uy = sy / m, aw = 3.6 * m;
          heads[bin].moveTo(tx - aw * (ux * 0.883 - uy * 0.469), ty - aw * (ux * 0.469 + uy * 0.883));
          heads[bin].lineTo(tx, ty);
          heads[bin].lineTo(tx - aw * (ux * 0.883 + uy * 0.469), ty - aw * (-ux * 0.469 + uy * 0.883));
        }
      }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.lineWidth = 1.25;
      for (b = 0; b < HB; b++) { ctx.strokeStyle = tailCol[b]; ctx.stroke(tails[b]); }
      ctx.lineWidth = 1.6;
      for (b = 0; b < HB; b++) { ctx.strokeStyle = headCol[b]; ctx.stroke(heads[b]); }
      ctx.fillStyle = 'rgba(240,242,250,0.9)'; ctx.fill(up);
      ctx.fillStyle = 'rgba(120,130,160,0.55)'; ctx.fill(down);

      // the probe itself
      ctx.strokeStyle = 'rgba(200,187,255,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(src.x, src.y, 9, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(220,212,255,0.9)';
      ctx.beginPath(); ctx.arc(src.x, src.y, 2.2, 0, TAU); ctx.fill();

      // pulse wavefronts
      for (var q = 0; q < rings.length; q++) {
        var rg = rings[q], f = 1 - rg.r / rg.max;
        ctx.strokeStyle = 'rgba(164,140,255,' + (0.75 * f).toFixed(3) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(164,140,255,' + (0.25 * f).toFixed(3) + ')';
        ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, Math.max(0, rg.r - 6), 0, TAU); ctx.stroke();
      }
    }

    function sign(v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2); }
    function readouts() {
      if (roSz) roSz.textContent = sign(sumSz);
      if (roOrder) roOrder.textContent = Math.max(0, sumOrder).toFixed(2);
      if (bloch) drawBloch();
    }
    function drawBloch() {
      var s = 52, c = fitCanvas(bloch, s, s), cx = s / 2, cy = s / 2, R = 21;
      c.clearRect(0, 0, s, s);
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(154,164,185,0.55)';
      c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(154,164,185,0.3)';
      c.beginPath(); c.ellipse(cx, cy, R, R * 0.3, 0, 0, TAU); c.stroke();
      c.setLineDash([2, 3]);
      c.beginPath(); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
      c.setLineDash([]);
      var X = cx + (mX * 0.94 + mY * 0.34) * R, Y = cy - mZ * R + mY * 0.28 * R;
      c.strokeStyle = UV; c.lineWidth = 1.7;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(X, Y); c.stroke();
      c.fillStyle = UV; c.beginPath(); c.arc(X, Y, 2.6, 0, TAU); c.fill();
    }

    function pulse(x, y) {
      rings.push({ x: x, y: y, r: 0, v: 720, max: Math.hypot(W, H) + 60 });
      wake();
    }
    function wake() { lastInteract = performance.now(); loop.start(); }

    function local(e) { var r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    host.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var p = local(e); target.x = p.x; target.y = p.y;
      pointerOn = true; lastPointer = performance.now(); wake();
    });
    host.addEventListener('pointerleave', function () { pointerOn = false; });
    host.addEventListener('click', function (e) {
      if (e.target.closest('a,button,input,select,.figbar')) return;
      var p = local(e);
      target.x = p.x; target.y = p.y; pointerOn = true; lastPointer = performance.now();
      pulse(p.x, p.y);
    });
    if (pulseBtn) pulseBtn.addEventListener('click', function () { pulse(src.x, src.y); });

    var loop = makeLoop(host, function (dt) {
      var n = Math.max(1, Math.ceil(dt / 0.017)), h = dt / n;
      for (var i = 0; i < n; i++) step(h);
      render();
      acc += dt;
      if (acc > 0.2) { acc = 0; readouts(); }
      if (REDUCED && performance.now() - lastInteract > 2500 && !rings.length) return false;
    });

    resize();
    onResize(host, function () { resize(); render(); });
  }

  /* =========================================================================
     2. Harmonic-trap simulation (home, selected project)
     ========================================================================= */
  function TrapSim(root) {
    var canvas = root.querySelector('[data-trap]');
    if (!canvas) return;
    var ctx;
    var btnQuench = root.querySelector('[data-trap-quench]');
    var btnRelease = root.querySelector('[data-trap-release]');
    var btnReset = root.querySelector('[data-trap-reset]');
    var roT = root.querySelector('[data-ro="t"]');
    var roW = root.querySelector('[data-ro="omega"]');
    var roS = root.querySelector('[data-ro="sigma"]');
    var LI = cssVar('--li', '#ff5a4a');

    var w0 = TAU * 0.3;          // trap frequency (rad/s, slowed down so it can be watched)
    var g = 0;                   // gravity, switched on during time of flight
    var W = 0, H = 0, plotH = 0, fieldH = 0, cx = 0, cy = 0, sigma0 = 40, sv0 = 1;
    var N = 0, x, y, vx, vy;
    var omega = w0, mode = 'trap', equilibrium = true, analytic = true;
    var t = 0, tMode = 0, acc = 0, lastInteract = performance.now(), sigmaNow = 1;
    var hist = [], WINDOW = 10;
    var sprite = null, spriteSize = 16;

    function makeSprite() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2), s = Math.round(32 * dpr);
      sprite = document.createElement('canvas'); sprite.width = sprite.height = s;
      var c = sprite.getContext('2d'), grd = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      grd.addColorStop(0, 'rgba(255,190,170,0.42)');
      grd.addColorStop(0.3, 'rgba(255,90,74,0.22)');
      grd.addColorStop(1, 'rgba(255,90,74,0)');
      c.fillStyle = grd; c.fillRect(0, 0, s, s);
    }

    function layout() {
      var r = canvas.getBoundingClientRect();
      if (!r.width) return false;
      W = r.width; H = r.height;
      ctx = fitCanvas(canvas, W, H);
      plotH = Math.round(clamp(H * 0.22, 64, 96));
      fieldH = H - plotH;
      cx = W / 2; cy = fieldH / 2 + 6;
      var newSigma = Math.min(W, fieldH) * 0.1;
      if (N && Math.abs(newSigma - sigma0) > 0.5) {
        var f = newSigma / sigma0;
        for (var i = 0; i < N; i++) { x[i] *= f; y[i] *= f; vx[i] *= f; vy[i] *= f; }
      }
      sigma0 = newSigma; sv0 = w0 * sigma0;
      spriteSize = W < 520 ? 13 : 16;
      return true;
    }

    function reset() {
      N = W < 520 ? 420 : 700;
      x = new Float32Array(N); y = new Float32Array(N); vx = new Float32Array(N); vy = new Float32Array(N);
      for (var i = 0; i < N; i++) {
        x[i] = gauss() * sigma0; y[i] = gauss() * sigma0;
        vx[i] = gauss() * sv0; vy[i] = gauss() * sv0;
      }
      omega = w0; g = 0; mode = 'trap'; equilibrium = true; analytic = true;
      t = 0; tMode = 0; hist.length = 0;
      ui();
    }

    function setMode(m) {
      analytic = equilibrium;    // analytic curve only valid when starting from equilibrium
      equilibrium = false;
      mode = m; tMode = 0;
      omega = m === 'quench' ? 2 * w0 : m === 'tof' ? 0 : w0;
      g = m === 'tof' ? sigma0 * 0.9 : 0;
      if (m === 'trap') analytic = false;
      ui(); wake();
    }

    function ui() {
      if (btnQuench) {
        btnQuench.setAttribute('aria-pressed', mode === 'quench' ? 'true' : 'false');
        btnQuench.querySelector('span').textContent = mode === 'quench' ? 'Restore ω₀' : 'Quench ω → 2ω';
        btnQuench.disabled = mode === 'tof';
      }
      if (btnRelease) { btnRelease.setAttribute('aria-pressed', mode === 'tof' ? 'true' : 'false'); btnRelease.disabled = mode === 'tof'; }
    }

    function theory(tau) {
      if (!analytic) return null;
      if (mode === 'quench') { var c = Math.cos(2 * w0 * tau), s = Math.sin(2 * w0 * tau); return Math.sqrt(c * c + 0.25 * s * s); }
      if (mode === 'tof') return Math.sqrt(1 + w0 * w0 * tau * tau);
      return 1;
    }

    function step(dt) {
      var n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n, w2 = omega * omega;
      for (var k = 0; k < n; k++) {
        for (var i = 0; i < N; i++) {
          vx[i] -= w2 * x[i] * h; vy[i] += (g - w2 * y[i]) * h;
          x[i] += vx[i] * h; y[i] += vy[i] * h;
        }
      }
      t += dt; tMode += dt;
      var mx = 0, my = 0;
      for (var j = 0; j < N; j++) { mx += x[j]; my += y[j]; }
      mx /= N; my /= N;
      var v = 0;
      for (j = 0; j < N; j++) { var a = x[j] - mx, b = y[j] - my; v += a * a + b * b; }
      sigmaNow = Math.sqrt(v / (2 * N)) / sigma0;
      hist.push({ t: t, s: sigmaNow, th: theory(tMode) });
      while (hist.length && t - hist[0].t > WINDOW) hist.shift();
      if (mode === 'tof' && tMode > 7) reset();
    }

    function render() {
      ctx.clearRect(0, 0, W, H);

      // crosshair + trap equipotentials
      ctx.strokeStyle = 'rgba(154,164,185,0.10)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx, 8); ctx.lineTo(cx, fieldH - 4); ctx.moveTo(8, cy); ctx.lineTo(W - 8, cy); ctx.stroke();
      if (omega > 0) {
        ctx.setLineDash([3, 5]);
        ctx.strokeStyle = 'rgba(154,164,185,0.22)';
        for (var k = 1; k <= 3; k++) {
          var rr = k * sigma0 * 1.15 * (w0 / omega);
          ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // atoms: additive blending reads like a fluorescence image of the cloud
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, fieldH); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      var s = spriteSize, hs = s / 2;
      for (var i = 0; i < N; i++) {
        var X = cx + x[i], Y = cy + y[i];
        if (X < -s || X > W + s || Y < -s || Y > fieldH + s) continue;
        ctx.drawImage(sprite, X - hs, Y - hs, s, s);
      }
      ctx.restore();

      // oscilloscope strip: sigma(t)/sigma0
      var top = fieldH, pad = 10, left = 44, right = W - 12, ph = plotH - pad * 2;
      ctx.fillStyle = 'rgba(10,15,28,0.65)'; ctx.fillRect(0, top, W, plotH);
      ctx.strokeStyle = 'rgba(154,164,185,0.18)';
      ctx.beginPath(); ctx.moveTo(0, top + 0.5); ctx.lineTo(W, top + 0.5); ctx.stroke();
      var ymax = 2;
      for (var q = 0; q < hist.length; q++) { if (hist[q].s > ymax) ymax = hist[q].s; if (hist[q].th && hist[q].th > ymax) ymax = hist[q].th; }
      ymax = Math.min(Math.ceil(ymax * 1.1 * 2) / 2, 6);
      function Y_(v) { return top + pad + ph * (1 - v / ymax); }
      function X_(tt) { return right - (t - tt) / WINDOW * (right - left); }
      ctx.setLineDash([2, 4]); ctx.strokeStyle = 'rgba(154,164,185,0.35)';
      ctx.beginPath(); ctx.moveTo(left, Y_(1)); ctx.lineTo(right, Y_(1)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(154,164,185,0.85)';
      ctx.font = '12px ' + cssVar('--tt', 'monospace');
      ctx.textAlign = 'right';
      ctx.fillText('1', left - 8, Y_(1) + 4);
      ctx.fillText(String(ymax), left - 8, Y_(ymax) + 9);
      ctx.fillText('cloud width, last ' + WINDOW + ' s', right, top + pad + 9);
      ctx.textAlign = 'left';
      if (hist.length > 1) {
        // measured (solid, lithium red)
        ctx.strokeStyle = LI; ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (q = 0; q < hist.length; q++) {
          var xq = X_(hist[q].t), yq = Y_(Math.min(hist[q].s, ymax));
          if (q === 0) ctx.moveTo(xq, yq); else ctx.lineTo(xq, yq);
        }
        ctx.stroke();
        // analytic (dashed, light)
        ctx.strokeStyle = 'rgba(231,234,241,0.7)'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]);
        ctx.beginPath(); var started = false;
        for (q = 0; q < hist.length; q++) {
          var hq = hist[q];
          if (hq.th == null) { started = false; continue; }
          var xx = X_(hq.t), yy = Y_(Math.min(hq.th, ymax));
          if (!started) { ctx.moveTo(xx, yy); started = true; } else ctx.lineTo(xx, yy);
        }
        ctx.stroke(); ctx.setLineDash([]);
      }
    }

    function readouts() {
      if (roT) roT.textContent = tMode.toFixed(1);
      if (roW) roW.textContent = (omega / w0).toFixed(2);
      if (roS) roS.textContent = sigmaNow.toFixed(2);
    }

    function wake() { lastInteract = performance.now(); loop.start(); }

    if (btnQuench) btnQuench.addEventListener('click', function () { setMode(mode === 'quench' ? 'trap' : 'quench'); });
    if (btnRelease) btnRelease.addEventListener('click', function () { setMode('tof'); });
    if (btnReset) btnReset.addEventListener('click', function () { reset(); wake(); });

    var loop = makeLoop(canvas, function (dt) {
      if (!W && !layout()) return;
      step(dt); render();
      acc += dt; if (acc > 0.12) { acc = 0; readouts(); }
      if (REDUCED && performance.now() - lastInteract > 9000) return false;
    });

    makeSprite();
    if (layout()) { reset(); step(0.016); render(); readouts(); }
    onResize(canvas, function () {
      var had = !!W;
      if (layout()) { if (!had || !N) reset(); render(); }
    });
  }

  /* =========================================================================
     3. Molecular-beam collimation (research hero)
     ========================================================================= */
  function BeamSim(host) {
    var canvas = host.querySelector('[data-beam]');
    if (!canvas) return;
    var ctx;
    var toggle = host.querySelector('[data-beam-toggle]');
    var roWidth = host.querySelector('[data-ro="width"]');
    var titleBlock = host.querySelector('.hero__inner');
    var figbar = host.querySelector('.figbar');

    var CAP = 1100;
    var mx = new Float32Array(CAP), my = new Float32Array(CAP), mvx = new Float32Array(CAP), mvy = new Float32Array(CAP);
    var alive = new Uint8Array(CAP), cooled = new Uint8Array(CAP);
    var W = 0, H = 0, axisY = 0, span = 100, srcX = 0, skimX = 0, skimAp = 0, detX = 0;
    var laserX = 0, laserTarget = 0, laserW = 0, v0 = 300, sigV = 30, rate = 150, spawnAcc = 0;
    var on = true, beta = 12, D = 0, bins = new Float32Array(64), arrivals = [], acc = 0, T = 0;
    var lastInteract = performance.now();

    function layout() {
      var r = host.getBoundingClientRect();
      W = r.width; H = r.height;
      ctx = fitCanvas(canvas, W, H);
      var topY = titleBlock ? titleBlock.getBoundingClientRect().bottom - r.top + 10 : H * 0.4;
      var botY = H - (figbar ? figbar.offsetHeight : 0) - 14;
      if (botY - topY < 140) topY = botY - 140;
      axisY = (topY + botY) / 2;
      span = (botY - topY) / 2;
      srcX = W * 0.05; skimX = W * 0.15; detX = W * 0.92;
      skimAp = span * 0.2;
      laserW = Math.max(60, W * 0.12);
      if (!laserX) laserX = laserTarget = W * 0.46;
      laserX = laserTarget = clamp(laserTarget, W * 0.3, W * 0.78);
      v0 = W / 2.6;
      sigV = 0.42 * span * v0 / (detX - srcX);  // uncooled beam width at detector ≈ 0.42 · half-span
      D = Math.pow(0.07 * sigV, 2) * beta;      // momentum diffusion → Doppler-like floor
      rate = W < 600 ? 95 : 160;
    }

    function spawn(n) {
      for (var i = 0; i < CAP && n > 0; i++) {
        if (alive[i]) continue;
        alive[i] = 1; cooled[i] = 0; n--;
        mx[i] = srcX; my[i] = axisY + gauss() * 1.2;
        mvx[i] = v0 * (1 + 0.07 * gauss()); mvy[i] = gauss() * sigV;
      }
    }

    function step(dt) {
      T += dt;
      laserX += (laserTarget - laserX) * (1 - Math.exp(-dt * 6));
      spawnAcc += rate * dt;
      var k = Math.floor(spawnAcc); spawnAcc -= k; spawn(k);
      var a = laserX - laserW / 2, b = laserX + laserW / 2, damp = Math.exp(-beta * dt), kick = Math.sqrt(2 * D * dt);
      var binH = (2 * span) / bins.length, decay = Math.exp(-dt / 2.5);
      for (var j = 0; j < bins.length; j++) bins[j] *= decay;
      for (var i = 0; i < CAP; i++) {
        if (!alive[i]) continue;
        var x0 = mx[i];
        mx[i] += mvx[i] * dt; my[i] += mvy[i] * dt;
        if (x0 < skimX && mx[i] >= skimX && Math.abs(my[i] - axisY) > skimAp) { alive[i] = 0; continue; }
        if (on && mx[i] > a && mx[i] < b) {
          var w = Math.exp(-Math.pow((mx[i] - laserX) / (laserW * 0.38), 2)); // Gaussian beam profile
          mvy[i] = mvy[i] * (1 - (1 - damp) * w) + kick * Math.sqrt(w) * gauss();
          cooled[i] = 1;
        }
        if (mx[i] >= detX) {
          var dy = my[i] - axisY;
          arrivals.push(dy); if (arrivals.length > 260) arrivals.shift();
          var bi = Math.floor((dy + span) / binH);
          if (bi >= 0 && bi < bins.length) bins[bi] += 1;
          alive[i] = 0;
        } else if (Math.abs(my[i] - axisY) > span * 1.6) alive[i] = 0;
      }
    }

    function render() {
      ctx.clearRect(0, 0, W, H);
      var top = axisY - span, bot = axisY + span;

      // beam axis
      ctx.setLineDash([2, 6]); ctx.strokeStyle = 'rgba(154,164,185,0.22)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(srcX, axisY); ctx.lineTo(detX, axisY); ctx.stroke(); ctx.setLineDash([]);

      // cooling beams (counter-propagating along ±y)
      var a = on ? 1 : 0.25;
      var grd = ctx.createLinearGradient(laserX - laserW / 2, 0, laserX + laserW / 2, 0);
      grd.addColorStop(0, 'rgba(164,140,255,0)');
      grd.addColorStop(0.5, 'rgba(164,140,255,' + (0.26 * a).toFixed(3) + ')');
      grd.addColorStop(1, 'rgba(164,140,255,0)');
      var vg = ctx.createLinearGradient(0, top - span * 0.25, 0, bot + span * 0.25);
      ctx.save();
      ctx.fillStyle = grd;
      ctx.globalAlpha = 1;
      ctx.fillRect(laserX - laserW / 2, top - span * 0.25, laserW, (bot - top) + span * 0.5);
      // fade the band ends
      vg.addColorStop(0, 'rgba(10,15,28,1)'); vg.addColorStop(0.18, 'rgba(10,15,28,0)');
      vg.addColorStop(0.82, 'rgba(10,15,28,0)'); vg.addColorStop(1, 'rgba(10,15,28,1)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = vg;
      ctx.fillRect(laserX - laserW / 2 - 2, top - span * 0.25, laserW + 4, (bot - top) + span * 0.5);
      ctx.restore();
      // arrowheads showing the two beam directions
      ctx.fillStyle = 'rgba(200,187,255,' + (0.85 * a).toFixed(3) + ')';
      tri(laserX, top - 4, 1); tri(laserX, bot + 4, -1);
      ctx.font = '12px ' + cssVar('--tt', 'monospace');
      ctx.fillStyle = 'rgba(200,187,255,' + (0.9 * a).toFixed(3) + ')';
      ctx.textAlign = 'center';
      ctx.fillText(on ? '336 nm' : 'lasers off', laserX, top - 16);
      ctx.textAlign = 'left';

      // source nozzle
      ctx.fillStyle = 'rgba(231,234,241,0.85)';
      ctx.beginPath(); ctx.moveTo(srcX - 22, axisY - 10); ctx.lineTo(srcX, axisY - 3); ctx.lineTo(srcX, axisY + 3); ctx.lineTo(srcX - 22, axisY + 10); ctx.closePath(); ctx.fill();
      var sg = ctx.createRadialGradient(srcX, axisY, 0, srcX, axisY, 26);
      sg.addColorStop(0, 'rgba(231,234,241,0.35)'); sg.addColorStop(1, 'rgba(231,234,241,0)');
      ctx.fillStyle = sg; ctx.fillRect(srcX - 26, axisY - 26, 52, 52);

      // skimmer cone
      ctx.strokeStyle = 'rgba(154,164,185,0.7)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(skimX, axisY - skimAp); ctx.lineTo(skimX + W * 0.035, axisY - skimAp - span * 0.45);
      ctx.moveTo(skimX, axisY + skimAp); ctx.lineTo(skimX + W * 0.035, axisY + skimAp + span * 0.45);
      ctx.stroke();

      // molecules
      // molecules: a faint streak plus a bright head
      var hotT = new Path2D(), coldT = new Path2D(), hotH = new Path2D(), coldH = new Path2D(), tl = 0.03;
      for (var i = 0; i < CAP; i++) {
        if (!alive[i]) continue;
        var x = mx[i], y = my[i];
        var isCold = cooled[i] && Math.abs(mvy[i]) < sigV * 0.3;
        (isCold ? coldT : hotT).moveTo(x - mvx[i] * tl, y - mvy[i] * tl);
        (isCold ? coldT : hotT).lineTo(x, y);
        (isCold ? coldH : hotH).rect(x - 1.2, y - 1.2, 2.4, 2.4);
      }
      ctx.lineCap = 'round'; ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(231,234,241,0.16)'; ctx.stroke(hotT);
      ctx.strokeStyle = 'rgba(200,187,255,0.28)'; ctx.stroke(coldT);
      ctx.fillStyle = 'rgba(231,234,241,0.75)'; ctx.fill(hotH);
      ctx.fillStyle = 'rgba(190,172,255,1)'; ctx.fill(coldH);

      // detector + accumulated profile
      ctx.strokeStyle = 'rgba(231,234,241,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(detX, top); ctx.lineTo(detX, bot); ctx.stroke();
      var max = 1; for (var j = 0; j < bins.length; j++) if (bins[j] > max) max = bins[j];
      var room = W - detX - 10, bh = (2 * span) / bins.length;
      ctx.fillStyle = 'rgba(164,140,255,0.55)';
      ctx.beginPath(); ctx.moveTo(detX + 3, top);
      for (j = 0; j < bins.length; j++) ctx.lineTo(detX + 3 + room * bins[j] / max, top + (j + 0.5) * bh);
      ctx.lineTo(detX + 3, bot); ctx.closePath(); ctx.fill();
    }
    function tri(x, y, dir) {
      ctx.beginPath(); ctx.moveTo(x, y + 7 * dir); ctx.lineTo(x - 5, y - 2 * dir); ctx.lineTo(x + 5, y - 2 * dir); ctx.closePath(); ctx.fill();
    }

    function readouts() {
      if (!roWidth || arrivals.length < 30) return;
      var m = 0, v = 0, n = arrivals.length;
      for (var i = 0; i < n; i++) m += arrivals[i];
      m /= n;
      for (i = 0; i < n; i++) v += (arrivals[i] - m) * (arrivals[i] - m);
      var sOff = sigV * (detX - srcX) / v0;
      roWidth.textContent = (Math.sqrt(v / n) / sOff).toFixed(2);
    }

    function setOn(v) {
      on = v;
      if (toggle) {
        toggle.setAttribute('aria-pressed', on ? 'true' : 'false');
        toggle.querySelector('span').textContent = on ? 'Cooling lasers on' : 'Cooling lasers off';
      }
      wake();
    }
    function wake() { lastInteract = performance.now(); loop.start(); }

    host.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = host.getBoundingClientRect();
      laserTarget = clamp(e.clientX - r.left, W * 0.3, W * 0.78); wake();
    });
    host.addEventListener('click', function (e) {
      if (e.target.closest('a,button,input,.figbar')) return;
      var r = host.getBoundingClientRect();
      laserTarget = clamp(e.clientX - r.left, W * 0.3, W * 0.78); wake();
    });
    if (toggle) toggle.addEventListener('click', function () { setOn(!on); });

    var loop = makeLoop(host, function (dt) {
      step(dt); render();
      acc += dt; if (acc > 0.25) { acc = 0; readouts(); }
      if (REDUCED && performance.now() - lastInteract > 6000) return false;
    });

    layout();
    // pre-fill the beam so the first frame already looks like a running experiment
    for (var k = 0; k < 220; k++) step(1 / 60);
    render(); readouts();
    onResize(host, function () { layout(); render(); });
  }

  function init() {
    document.querySelectorAll('[data-spin-host]').forEach(SpinField);
    document.querySelectorAll('[data-trap-host]').forEach(TrapSim);
    document.querySelectorAll('[data-beam-host]').forEach(BeamSim);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
