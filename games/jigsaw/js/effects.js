// Completion celebration Canvas effects: confetti, rocket fireworks, rising balloons,
// spotlight sweep, and jigsaw grid eraser — ported from IlBBangGames PuzzleCompleteScreen.
(function (global) {
  'use strict';

  const PALETTE = [
    '#FF4D6D', '#FFB703', '#38BDF8', '#4ADE80',
    '#C084FC', '#FB7185', '#FDE047', '#2DD4BF'
  ];

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function createConfetti(w, h) {
    const list = [];
    for (let i = 0; i < 110; i++) {
      const fromLeft = i % 2 === 0;
      const angle = fromLeft ? rand(-1.25, -0.35) : rand(-2.79, -1.89);
      const speed = rand(420, 960);
      list.push({
        x: fromLeft ? w * 0.14 : w * 0.86,
        y: h * 0.82,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w: rand(7, 13),
        h: rand(5, 9),
        rot: rand(0, Math.PI * 2),
        vrot: rand(-9, 9),
        color: PALETTE[i % PALETTE.length],
        life: rand(2.2, 3.3),
        age: 0
      });
    }
    return list;
  }

  function createRocketBursts(w, h) {
    const bursts = [];
    const centers = [
      { x: w * 0.25, y: h * 0.28, delay: 0.7 },
      { x: w * 0.75, y: h * 0.24, delay: 1.15 },
      { x: w * 0.50, y: h * 0.20, delay: 1.6 },
      { x: w * 0.30, y: h * 0.42, delay: 2.1 },
      { x: w * 0.70, y: h * 0.40, delay: 2.5 }
    ];
    centers.forEach(function (c, idx) {
      const sparks = [];
      const baseColor = PALETTE[(idx * 2) % PALETTE.length];
      for (let i = 0; i < 36; i++) {
        const a = (Math.PI * 2 * i) / 36 + rand(-0.08, 0.08);
        const sp = rand(90, 260);
        sparks.push({
          x: c.x,
          y: c.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color: i % 3 === 0 ? '#FFFFFF' : baseColor,
          size: rand(2.2, 4.4),
          life: rand(1.1, 1.7)
        });
      }
      bursts.push({ delay: c.delay, age: 0, started: false, sparks: sparks });
    });
    return bursts;
  }

  function createBalloons(w, h) {
    const list = [];
    for (let i = 0; i < 18; i++) {
      list.push({
        x: rand(w * 0.08, w * 0.92),
        y: h + rand(40, 240),
        vy: -rand(95, 175),
        swayAmp: rand(14, 34),
        swayFreq: rand(1.4, 2.8),
        phase: rand(0, Math.PI * 2),
        r: rand(18, 28),
        color: PALETTE[i % PALETTE.length],
        delay: rand(1.3, 2.6)
      });
    }
    return list;
  }

  function CelebrationController(fxCanvas, gridCanvas, options) {
    this.fxCanvas = fxCanvas;
    this.gridCanvas = gridCanvas;
    this.opts = options || {};
    this.rafId = 0;
    this.timers = [];
    this.running = false;
    this.reducedMotion = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.startTime = 0;
    this.lastTime = 0;
    this.confetti = [];
    this.bursts = [];
    this.balloons = [];
    this.titleTriggered = false;
    this.buttonsTriggered = false;
  }

  CelebrationController.prototype.start = function () {
    this.stop();
    this.running = true;
    this.titleTriggered = false;
    this.buttonsTriggered = false;

    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const rect = this.fxCanvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    this.fxCanvas.width = Math.round(w * dpr);
    this.fxCanvas.height = Math.round(h * dpr);
    this.dpr = dpr;
    this.w = w;
    this.h = h;

    if (this.gridCanvas && this.opts.edges) {
      const gr = this.gridCanvas.getBoundingClientRect();
      this.gridCanvas.width = Math.max(1, Math.round(gr.width * dpr));
      this.gridCanvas.height = Math.max(1, Math.round(gr.height * dpr));
      this.gw = Math.max(1, gr.width);
      this.gh = Math.max(1, gr.height);
    }

    const self = this;
    if (this.reducedMotion) {
      const fxCtx = this.fxCanvas.getContext('2d');
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fxCtx.clearRect(0, 0, w, h);
      if (this.gridCanvas) {
        const gctx = this.gridCanvas.getContext('2d');
        gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        gctx.clearRect(0, 0, this.gw || 1, this.gh || 1);
      }
      this.timers.push(setTimeout(function () {
        if (!self.running) return;
        self.titleTriggered = true;
        if (self.opts.onShowTitle) self.opts.onShowTitle();
      }, 120));
      this.timers.push(setTimeout(function () {
        if (!self.running) return;
        self.buttonsTriggered = true;
        if (self.opts.onShowButtons) self.opts.onShowButtons();
      }, 360));
      return;
    }

    this.confetti = createConfetti(w, h);
    this.bursts = createRocketBursts(w, h);
    this.balloons = createBalloons(w, h);

    this.startTime = performance.now();
    this.lastTime = this.startTime;
    function tick(now) {
      if (!self.running) return;
      if (document.hidden) {
        self.lastTime = now;
        self.rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, (now - self.lastTime) / 1000);
      self.lastTime = now;
      const elapsed = (now - self.startTime) / 1000;
      self.step(dt, elapsed);
      if (self.running) {
        self.rafId = requestAnimationFrame(tick);
      }
    }
    this.rafId = requestAnimationFrame(tick);
  };

  CelebrationController.prototype.step = function (dt, elapsed) {
    const ctx = this.fxCanvas.getContext('2d');
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);

    // 1. Confetti burst
    for (let i = 0; i < this.confetti.length; i++) {
      const p = this.confetti[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      p.vy += 680 * dt;
      p.vx *= 0.992;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      const alpha = Math.max(0, 1 - Math.max(0, (p.age - p.life * 0.65) / (p.life * 0.35)));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }

    // 2. Rocket firework bursts
    for (let b = 0; b < this.bursts.length; b++) {
      const burst = this.bursts[b];
      if (elapsed < burst.delay) continue;
      burst.age += dt;
      for (let i = 0; i < burst.sparks.length; i++) {
        const sp = burst.sparks[i];
        if (burst.age >= sp.life) continue;
        sp.vy += 190 * dt;
        sp.vx *= 0.975;
        sp.vy *= 0.975;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const alpha = Math.max(0, 1 - burst.age / sp.life);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Rising balloons
    for (let i = 0; i < this.balloons.length; i++) {
      const bl = this.balloons[i];
      if (elapsed < bl.delay) continue;
      const t = elapsed - bl.delay;
      bl.y += bl.vy * dt;
      if (bl.y < -bl.r * 3) continue;
      const bx = bl.x + Math.sin(t * bl.swayFreq + bl.phase) * bl.swayAmp;
      ctx.save();
      ctx.globalAlpha = 0.88;
      // String
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx, bl.y + bl.r * 1.15);
      ctx.quadraticCurveTo(bx + Math.sin(t * 4) * 5, bl.y + bl.r * 1.8, bx, bl.y + bl.r * 2.5);
      ctx.stroke();
      // Balloon body
      ctx.fillStyle = bl.color;
      ctx.beginPath();
      ctx.ellipse(bx, bl.y, bl.r * 0.86, bl.r * 1.08, 0, 0, Math.PI * 2);
      ctx.fill();
      // Specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(bx - bl.r * 0.28, bl.y - bl.r * 0.34, bl.r * 0.2, bl.r * 0.34, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Grid line eraser animation (starts at 0.9s, lasts 1.5s)
    if (this.gridCanvas && this.opts.edges) {
      const gctx = this.gridCanvas.getContext('2d');
      gctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      gctx.clearRect(0, 0, this.gw, this.gh);
      const eraseP = Math.max(0, Math.min(1, (elapsed - 0.9) / 1.5));
      if (eraseP < 1) {
        const eased = 1 - Math.pow(1 - eraseP, 2);
        const alpha = Math.max(0, 1 - eased);
        global.JigsawPieceBuilder.drawJigsawGrid(
          gctx,
          this.gw,
          this.gh,
          this.opts.rows,
          this.opts.cols,
          this.opts.edges,
          {
            strokeWidth: 2.2,
            baseColor: 'rgba(255,255,255,' + (0.5 * alpha) + ')',
            alphaScale: alpha,
            eraseProgress: eased,
            includeBorder: false
          }
        );
      }
    }

    // 5. Title & button reveals
    if (!this.titleTriggered && elapsed >= 0.7 && this.opts.onShowTitle) {
      this.titleTriggered = true;
      this.opts.onShowTitle();
    }
    if (!this.buttonsTriggered && elapsed >= 2.2 && this.opts.onShowButtons) {
      this.buttonsTriggered = true;
      this.opts.onShowButtons();
    }

    // Stop particle loop gracefully once all effects finish (~7s)
    if (elapsed > 7.5) {
      this.stop();
    }
  };

  CelebrationController.prototype.stop = function () {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.timers && this.timers.length) {
      this.timers.forEach(clearTimeout);
      this.timers = [];
    }
  };

  global.JigsawEffects = {
    CelebrationController: CelebrationController
  };
})(window);
