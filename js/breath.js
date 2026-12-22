// QUITINA — prender a respiração: ondas vêm dos dois lados e apertam o pulmão. Segure cada uma na hora. Errou, o ar escapa. Acabou o ar, você engasga e ele ouve
'use strict';
{
  const { clamp, lerp } = G, A = G.audio, KEYS = ['A', 'D'], CODE = { KeyA: 0, KeyD: 1, ArrowLeft: 0, ArrowRight: 1 }, W = 520, H = 220, CX = W / 2, CY = 108, R0 = 252, R1 = 98;
  // um lobo do pulmão, do lado direito da tela; o outro é espelhado
  const lobe = new Path2D('M9 -30 C14 -52 28 -64 40 -58 C60 -46 74 -8 74 26 C74 48 66 58 52 53 C36 47 22 42 12 48 C6 40 8 22 9 8 Z'), pipe = new Path2D('M-5 -88 L5 -88 L5 -46 C8 -38 16 -34 24 -28 L20 -20 C12 -24 5 -28 0 -34 C-5 -28 -12 -24 -20 -20 L-24 -28 C-16 -34 -8 -38 -5 -46 Z'), tree = new Path2D('M20 -25 C32 -14 40 0 46 22 M31 -13 C42 -18 50 -18 56 -10 M38 2 C32 12 28 20 27 32 M43 12 C54 14 60 22 62 32');
  class Breath {
    constructor() { this.el = document.querySelector('#breath'); this.x = this.el.getContext('2d'); this.reset(); }
    reset() { this.on = false; this.air = 100; this.notes = []; this.held = 0; this.fails = 0; this.cool = 0; this.fx = [0, 0]; this.bad = [0, 0]; this.pul = 0; this.th = 0; this.hits = 0; this.miss = 0; this.combo = 0; this.vis = 0; }
    get cfg() { return G.diff.br; }
    start() { if (this.on || this.cool > 0) return; this.on = true; this.notes = []; this.held = 0; this.t = 0; this.rh = Math.min(this.th, 0.4); this.nx = this.cfg.fall; this.last = -1; this.n = 0; this.left = 3; this.quick = false; this.combo = 0; this.run = this.sq = 0; this.air = Math.max(this.air, 45); }
    stop() { this.on = false; this.notes = []; }
    // ameaça 0..1: distância, e o que ele está fazendo
    threat() { const m = G.game.mon; if (!m.active) return 0; const near = m.hidden ? 0 : 1 - clamp((m.pd - 2) / 13); return clamp(near * 0.75 + (m.name === 'locker' ? 0.3 : 0) + (m.chasing || m.name === 'procura' ? 0.25 : 0) + (m.final ? 0.15 : 0)); }
    press(code) {
      const l = CODE[code]; if (l === undefined || !this.on || l > 1) return false; const w = this.cfg.win; let b = null, bd = w; for (const n of this.notes) if (n.l === l && !n.d) { const d = Math.abs(n.t - this.t); if (d < bd) { bd = d; b = n; } }
      if (b) { b.d = 1; this.hits++; this.combo++; if (this.combo > 1) this.run = this.sq = 0; this.fx[l] = 1; this.pul = 1; this.air = Math.min(100, this.air + this.cfg.hit * (bd < w * 0.45 ? 1.4 : 1)); A.play('beat', { vol: 0.32, rate: 1 + l * 0.09 }); } else this.fail(l, 0.7); return true;
    }
    fail(l, k = 1) { this.miss++; this.combo = 0; this.bad[l] = 1; this.air -= this.cfg.miss * k * (1 + this.th * 0.4); const P = G.game.pl; this.run = (this.run || 0) + 1; this.sq = (this.sq || 0) + 1; P.slip = (P.slip || 0) + [0, 0.05, 0.13, 0.2][Math.min(3, this.sq)] * k * this.cfg.sl * (0.5 + this.th * 0.7); P.shake = Math.max(P.shake, 0.12); A.play('wheeze', { vol: 0.3 + this.th * 0.2 }); }
    // o robô de teste usa isto: acerta com a chance pedida
    auto(skill) { for (const n of this.notes) if (!n.d && !n.z && n.t - this.t < 0.02) { n.z = 1; if (Math.random() < skill) this.press(['KeyA', 'KeyD'][n.l]); } }
    // ondas em frases curtas com uma folga no fim. Nunca duas rápidas seguidas, nem rápida colada em dupla, nem o mesmo lado antes de dar tempo de soltar a tecla
    wave(gap) {
      const c = this.cfg, f = Math.max(0.3, this.nx - this.t), was = this.quick, dbl = !was && this.n > 4 && Math.random() < c.dbl * (0.3 + 0.7 * this.rh); let l = Math.random() < 0.5 ? 0 : 1; if (was || (l === this.last && Math.random() < 0.45)) l = 1 - this.last; if (l < 0 || l > 1) l = 0;
      this.notes.push({ l, t: this.nx, f, d: 0 }); if (dbl) this.notes.push({ l: 1 - l, t: this.nx, f, d: 0 }); this.last = l; this.n++; this.left--; this.quick = false; let g = gap;
      if (this.left <= 0 || this.run > 1) { this.left = c.fr[0] + Math.floor(Math.random() * (c.fr[1] - c.fr[0] + 1)); this.run = Math.min(this.run, 1); g = gap * 1.5 + 0.35; }
      else if (dbl) g = gap * 1.25; else if (!was && this.n > 5 && Math.random() < c.qk * this.rh) { this.quick = true; g = gap * 0.65; }
      this.nx += Math.max(this.quick ? 0.27 : c.win * 2 + 0.08, g);
    }
    update(dt, want) {
      const c = this.cfg, P = G.game.pl; this.cool -= dt; this.pul = Math.max(0, this.pul - dt * 4); for (let i = 0; i < 2; i++) { this.fx[i] = Math.max(0, this.fx[i] - dt * 3.5); this.bad[i] = Math.max(0, this.bad[i] - dt * 3); } if (P.gaspT > 0) P.gaspT -= dt;
      if (want && !this.on) this.start(); else if (!want && this.on) this.stop(); this.th = lerp(this.th, this.threat(), 1 - Math.exp(-2.5 * dt)); if (!this.on) { this.air = Math.min(100, this.air + dt * 22); return; }
      this.held += dt; this.t += dt; this.rh = lerp(this.rh, this.th, 1 - Math.exp(-0.6 * dt)); this.air -= dt * (0.9 + this.th);
      const gap = c.gap * lerp(1.2, 0.86, this.rh) * lerp(1, 0.92, Math.min(1, this.held / 45)) * lerp(1.35, 1, Math.min(1, this.n / 5)), fall = c.fall * lerp(1.1, 0.84, this.rh);
      while (this.nx < this.t + fall) this.wave(gap);
      for (const n of this.notes) if (!n.d && this.t - n.t > c.win) { n.d = 2; this.fail(n.l); } this.notes = this.notes.filter(n => !n.d || (n.d === 2 && this.t - n.t < 0.45));
      if (this.air <= 0) { this.air = 0; this.fails++; this.cool = 2.2; this.stop(); P.gaspT = 0.7; P.slip = (P.slip || 0) + 0.5; P.emit(9); P.shake = Math.max(P.shake, 0.5); A.play('gasp', { vol: 1 }); }
    }
    draw(dt) {
      const e = this.el; this.vis = clamp(this.vis + (this.on ? dt * 7 : -dt * 3)); if (this.vis <= 0) { if (!e.hidden) e.hidden = true; return; } e.hidden = false; e.style.opacity = this.vis; const dpr = Math.min(2, devicePixelRatio || 1); if (e.width !== W * dpr || e.height !== H * dpr) { e.width = W * dpr; e.height = H * dpr; } const x = this.x; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      const a = this.air / 100, low = this.air < 35, jit = this.th * 1.4 + (low ? 1.6 : 0) + Math.max(this.bad[0], this.bad[1]) * 5, T = G.time, sp = 0.36;
      const bg = x.createRadialGradient(CX, CY, 30, CX, CY, 250); bg.addColorStop(0, 'rgba(0,0,0,.78)'); bg.addColorStop(0.5, 'rgba(0,0,0,.55)'); bg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = bg; x.fillRect(0, 0, W, H); x.lineCap = 'round';
      const arc = (l, r, s, w, col) => { if (r < 4) return; x.lineWidth = w; x.strokeStyle = col; x.beginPath(); const m = l ? 0 : Math.PI; x.arc(CX, CY, r, m - s, m + s); x.stroke(); };
      // ondas: três cristas curvas que fecham no pulmão
      for (const q of this.notes) { if (q.d === 1) continue; const u = 1 - (q.t - this.t) / q.f, r = R0 + (R1 - R0) * u, o = clamp(u * 5) * (q.d === 2 ? clamp(1 - (this.t - q.t) * 2.2) : 1); if (r < 40) continue; const c = q.d === 2 ? '150,22,15' : '232,224,204'; for (let k = 2; k >= 0; k--) { const wob = Math.sin(T * 14 + k * 1.4) * 1.2; arc(q.l, r + k * 9 + wob, sp * (1 - k * 0.2) * lerp(0.75, 1, u), k ? 2.5 : 5, `rgba(${c},${o * [1, 0.45, 0.2][k]})`); } }
      // alvo de cada lado e a tecla
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 21px "Barlow Condensed",sans-serif'; for (let l = 0; l < 2; l++) { const f = this.fx[l], b = this.bad[l], sg = l ? 1 : -1; arc(l, R1, sp, 9, 'rgba(0,0,0,.6)'); arc(l, R1, sp, 3, b > 0.05 ? '#d8321f' : f > 0.05 ? '#fff' : 'rgba(224,160,48,.95)'); if (f > 0) arc(l, R1 - (1 - f) * 26, sp * 0.9, 4, `rgba(255,240,215,${f})`); const kx = CX + sg * (R1 + 6), ky = CY + 62; x.beginPath(); x.arc(kx, ky, 17, 0, 7); x.fillStyle = f > 0.3 ? 'rgba(232,224,204,.55)' : 'rgba(0,0,0,.6)'; x.fill(); x.lineWidth = 2; x.strokeStyle = b > 0.05 ? '#d8321f' : '#d8d0bd'; x.stroke(); x.fillStyle = '#fff'; if (G.mob) { x.beginPath(); x.moveTo(kx + sg * 7, ky); x.lineTo(kx - sg * 5, ky - 7); x.lineTo(kx - sg * 5, ky + 7); x.fill(); } else x.fillText(KEYS[l], kx, ky + 1); }
      // pulmão: o ar é o nível dentro dele. Vai ficando roxo conforme acaba
      x.save(); x.translate(CX + (Math.random() - 0.5) * jit, CY + 4 + (Math.random() - 0.5) * jit); const sc = 0.9 + a * 0.1 + this.pul * 0.05 + Math.sin(T * (low ? 15 : 5)) * (low ? 0.022 : 0.008); x.scale(sc, sc); const mix = (p, q) => Math.round(lerp(q, p, clamp(a * 1.25))), col = `rgb(${mix(206, 96)},${mix(78, 48)},${mix(76, 112)})`;
      x.fillStyle = '#8d6a62'; x.fill(pipe); x.strokeStyle = 'rgba(30,6,6,.6)'; x.lineWidth = 1.5; for (let y = -82; y < -48; y += 7) { x.beginPath(); x.moveTo(-5, y); x.lineTo(5, y); x.stroke(); }
      for (const s of [1, -1]) { x.save(); x.scale(s, 1); x.fillStyle = '#1d0a0d'; x.fill(lobe); x.save(); x.clip(lobe); const top = 58 - 120 * a; x.fillStyle = col; x.beginPath(); x.moveTo(-5, 70); x.lineTo(-5, top); for (let i = 0; i <= 80; i += 8) x.lineTo(i, top + Math.sin(i * 0.12 + T * 5) * 2.2); x.lineTo(85, 70); x.fill(); const g = x.createLinearGradient(0, -60, 80, 60); g.addColorStop(0, 'rgba(255,225,215,.3)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = g; x.fillRect(0, -70, 90, 140); x.strokeStyle = 'rgba(60,10,16,.75)'; x.lineWidth = 3; x.stroke(tree); x.restore(); x.lineWidth = 2; x.strokeStyle = low && Math.sin(T * 16) > 0 ? '#ff4a3a' : 'rgba(232,190,180,.8)'; x.stroke(lobe); x.restore(); } x.restore();
    }
  }
  G.Breath = Breath;
}
