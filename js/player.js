// QUITINA — jogador: corpo com peso, escalada, agachar, armários, lanterna e mão em primeira pessoa
'use strict';
{
  const V = G.V, M = G.map, { clamp, lerp, damp, smooth } = G, PI = Math.PI, A = G.audio;
  const R0 = 0.29, STAND = 1.74, DUCK = 1.02;

  // mão enluvada segurando a lanterna
  const NOFL = (f) => f.replace('irr+=uFlS*', 'irr+=.10*uFlS*').replace('#include <lights_fragment_end>', 'reflectedLight.indirectDiffuse+=(diffuseColor.rgb*.13+.0075)*uVM*(.3+.45*max(normal.y,0.)+.55*pow(1.-max(normal.z,0.),2.)+.35*max(normal.z,0.)); reflectedLight.directDiffuse*=.02; reflectedLight.directSpecular*=.02;\n#include <lights_fragment_end>');
  const buildHand = () => {
    const rub = [0.030, 0.029, 0.027], cuff = [0.17, 0.125, 0.045], s = new G.Sdf(), g = { col: rub, k: 0.02 };
    s.cap([0.02, -0.03, 0.05], [0.10, -0.16, 0.42], 0.052, 0.07, { col: cuff, k: 0.03 }); s.cap([0.018, -0.026, 0.055], [0.024, -0.035, 0.085], 0.06, 0.06, { col: rub, k: 0.01 });
    s.box([0.022, -0.012, -0.012], [0.024, 0.044, 0.05], 0.02, g); s.cap([0.02, -0.02, 0.03], [0.015, -0.02, -0.01], 0.044, 0.04, g);
    for (let i = 0; i < 4; i++) { const z = 0.03 - i * 0.027, r = 0.0135 - (i === 0 ? 0.0015 : 0); s.chain([[0.036, -0.03, z], [0.028, -0.052, z - 0.002], [-0.004, -0.058, z - 0.003], [-0.034, -0.04, z - 0.002], [-0.04, -0.012, z]], [r * 1.1, r * 1.12, r, r, r * 0.86], { col: rub, k: 0.007 }); }
    s.chain([[0.03, 0.02, 0.03], [0.022, 0.046, 0.0], [0.002, 0.048, -0.032], [-0.008, 0.044, -0.052]], [0.02, 0.0175, 0.0155, 0.013], { col: rub, k: 0.012 });
    const hand = new THREE.Mesh(s.mesh({ res: 0.0062, ao: 0.022 }), G.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58 }), { key: 'glove', vert: v => v.replace('#include <common>', '#include <common>\n varying vec3 vHP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vHP=position;'), frag: f => NOFL(f).replace('#include <common>', '#include <common>\n varying vec3 vHP;').replace('#include <map_fragment>', '{ vec3 q=vHP*60.; float n=qn2(q.xz+q.y)*.5+qn2(q.yz*2.3)*.5; float g=smoothstep(.55,.75,qn2(vHP.xz*22.+vHP.y*17.)); diffuseColor.rgb*=.55+.7*n; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.006,.004),g*.7); }').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 q=vHP*140.; normal=normalize(normal+(vec3(qn2(q.xy),qn2(q.yz),qn2(q.zx))-.5)*.35); }') }));
    const lamp = G.world.dyn(k => { const m = 'metal', c = [0.10, 0.10, 0.105]; const cy = (mat, col, r0, r1, h, z, o = {}) => k.cyl(mat, col, r0, r1, h, 0, 0, z, { rx: -PI / 2, c: 1, s: 22, ...o }); cy(m, c, 0.026, 0.026, 0.13, -0.035); for (let i = 0; i < 9; i++) cy('dull', [0.05, 0.05, 0.05], 0.0275, 0.0275, 0.006, 0.02 - i * 0.013); cy(m, c, 0.026, 0.042, 0.05, -0.122); cy(m, [0.2, 0.2, 0.2], 0.043, 0.043, 0.03, -0.16); });
    const mt = G.T.metal, vmM = (o) => G.patch(new THREE.MeshStandardMaterial({ map: mt.map, normalMap: mt.normalMap, roughnessMap: mt.ormMap, roughness: 0.9, metalness: 0.3, vertexColors: true, ...o }), { key: 'vm', frag: NOFL }), vm1 = vmM({}); lamp.traverse(o => { if (o.isMesh) o.material = vm1; });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.038, 24), G.patch(new THREE.MeshBasicMaterial({ color: 0x111111 }), { key: 'led', fogA: '.0' })); lens.position.z = -0.1765; lens.rotation.y = PI;
    const w = new THREE.Group(); w.add(hand, lamp, lens); w.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } }); w.userData.lens = lens; w.userData.gm = hand.material; w.userData.vm = vm1; return w;
  };

  class Player {
    constructor(cam, scene) {
      this.cam = cam; this.pos = V(); this.vel = V(); this.vm = buildHand(); this.rigv = new THREE.Group(); this.rigv.add(this.vm); cam.add(this.rigv); this.hands = new G.Hands(cam, this.vm.userData.gm, this.vm.userData.vm); scene.add(cam);
      const fl = this.fl = new THREE.SpotLight(0xfff0d8, 0, 34, 0.56, 0.95, 1.62); fl.castShadow = true; fl.shadow.mapSize.set(1024, 1024); fl.shadow.bias = -0.0012; fl.shadow.normalBias = 0.02; fl.shadow.camera.near = 0.12; fl.shadow.camera.far = 30; scene.add(fl, fl.target);
      G.eye = V(); this.fwd = V(0, 0, -1); this.flDir = V(0, 0, -1); this.reset(8.5, 22.4, 0);
    }
    reset(x, z, yaw) { this.hands.cancel();
      Object.assign(this, { yaw, pitch: 0, hp: 100, stam: 100, exh: false, stamT: 0, batt: 100, light: true, spare: 1, meds: 0, fuses: 0, crouch: false, h: STAND, vy: 0, ground: true, bob: 0, amp: 0, roll: 0, land: 0, shake: 0, kp: 0, kr: 0, hide: null, climb: null, want: 0, ks: { y: 0, p: 0, r: 0, vy: 0, vp: 0, vr: 0 }, lock: null, actK: null, actT: 0, heal: 0, noise: 0, stuffy: 0, coughT: 0, loud: 0, dead: false, dmg: 0, hurtT: 0, rad: 0, radT: 0, dose: 0, act: 0, actT: 0, adapt: 0, fov: 0, dying: 0, flick: 1, flickT: 0, flKill: 0, heal: 0, pant: 0, stepSide: 1, speed: 0, running: false, look: V(), lagY: 0, lagP: 0, hold: false, held: 0, lastHit: -99, sway: 0, breathOut: 0, eners: 0, boost: 0, fc: 0, fcd: 0, flT: 0, flashed: 0, gaspT: 0, slip: 0, chargeKey: false, smooth: V() });
      this.pos.set(x, M.cellFloor(x, z), z); this.vel.set(0, 0, 0); this.eyeY = 1.62; this.stepY = 0; if (G.Breath) { this.brg = this.brg || new G.Breath(); this.brg.reset(); }
    }
    get hgt() { return this.crouch ? DUCK : STAND; }
    walk(i, k, y, h) { if (!M.open(i, k)) return false; const j = M.I(i, k); if (M.glassAt[j]) return false; const f = M.floor[j]; return f <= y + 0.36 && M.ceil[j] >= Math.max(f, y) + h; }
    push(p, y, h, r = R0) {
      for (let it = 0; it < 3; it++) {
        let moved = false; const out = (x0, x1, z0, z1) => { const cx = clamp(p.x, x0, x1), cz = clamp(p.z, z0, z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) return; moved = true; if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; } else { const a = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], m = a.indexOf(Math.min(...a)); if (m === 0) p.x = x0 - r; else if (m === 1) p.x = x1 + r; else if (m === 2) p.z = z0 - r; else p.z = z1 + r; } };
        for (let k = Math.floor(p.z - r); k <= Math.floor(p.z + r); k++) for (let i = Math.floor(p.x - r); i <= Math.floor(p.x + r); i++) if (!this.walk(i, k, y, h)) out(i, i + 1, k, k + 1);
        M.near(p.x, p.z, r + 0.1, c => { if (y < c.y1 - 0.32 && y + h > c.y0 + 0.02) out(c.x0, c.x1, c.z0, c.z1); }); if (!moved) break;
      }
    }
    floorAt(x, z, y) { let f = M.cellFloor(x, z); M.near(x, z, 0.1, c => { if (c.y1 <= y + 0.36 && x > c.x0 - 0.1 && x < c.x1 + 0.1 && z > c.z0 - 0.1 && z < c.z1 + 0.1) f = Math.max(f, c.y1); }); return f; }
    roomAbove(h) { const p = this.pos; for (const [a, b] of [[0, 0], [0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]]) { const i = Math.floor(p.x + a), k = Math.floor(p.z + b); if (M.open(i, k) && M.ceil[M.I(i, k)] < p.y + h) return false; } let ok = true; M.near(p.x, p.z, 0.3, c => { if (c.y0 > p.y + 0.5 && c.y0 < p.y + h && p.x > c.x0 - 0.2 && p.x < c.x1 + 0.2 && p.z > c.z0 - 0.2 && p.z < c.z1 + 0.2) ok = false; }); return ok; }
    // procura uma borda escalável à frente
    findClimb() {
      if (this.climb || this.hide || !this.ground) return null; const y = this.pos.y, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); let best = null;
      for (const d of [0.42, 0.62, 0.85, 1.05]) { const x = this.pos.x + fx * d, z = this.pos.z + fz * d, i = Math.floor(x), k = Math.floor(z); if (!M.open(i, k)) break; const j = M.I(i, k); if (M.glassAt[j]) break; if (M.doorAt[j] >= 0 && M.doors[M.doorAt[j]].col.on) break;
        let top = -9, ok = true, cc = null; const f = M.floor[j]; if (f > y + 0.36) top = f; M.near(x, z, 0.05, c => { if (x < c.x0 - 0.03 || x > c.x1 + 0.03 || z < c.z0 - 0.03 || z > c.z1 + 0.03) return; if (c.y1 > y + 0.36 && c.y0 < y + 1.6) { if (c.climb) { if (c.y1 > top) { top = c.y1; cc = c; } } else ok = false; } });
        if (!ok) break; const rise = top - y; if (rise > 0.36 && rise <= 1.5 && M.ceil[j] - top >= DUCK + 0.02) { let lx = x, lz = z; if (cc) { lx = clamp(x + fx * 0.15, cc.x0 + 0.12, cc.x1 - 0.12); lz = clamp(z + fz * 0.15, cc.z0 + 0.12, cc.z1 - 0.12); if (cc.x1 - cc.x0 < 0.3) lx = (cc.x0 + cc.x1) / 2; if (cc.z1 - cc.z0 < 0.3) lz = (cc.z0 + cc.z1) / 2; } else { lx = i + 0.5 + clamp(x + fx * 0.2 - i - 0.5, -0.2, 0.2); lz = k + 0.5 + clamp(z + fz * 0.2 - k - 0.5, -0.2, 0.2); } best = { x: lx, z: lz, top, rise, low: M.ceil[j] - top < STAND + 0.04 }; break; } }
      return best;
    }
    // correndo: acha por onde passar deslizando (janela quebrada, caixas, macas) e onde cair do outro lado
    findSlide() {
      if (this.climb || this.hide || this.lock || !this.ground || !this.running || this.inDuct()) return null; const y = this.pos.y, vl = Math.hypot(this.vel.x, this.vel.z); if (vl < 2.2) return null;
      const vx = this.vel.x / vl, vz = this.vel.z / vl, dirs = [[vx, vz]]; if (Math.max(Math.abs(vx), Math.abs(vz)) > 0.72) dirs.push(Math.abs(vx) > Math.abs(vz) ? [Math.sign(vx), 0] : [0, Math.sign(vz)]); const t = V(), mo = G.game && G.game.mon;
      // altura da superfície neste ponto. null: não passa
      const top = (x, z, dx, dz) => { let h = y; for (const w of [0, 0.2, -0.2]) { const a = x - dz * w, b = z + dx * w, i = Math.floor(a), k = Math.floor(b); if (!M.open(i, k)) return null; const j = M.I(i, k); if (M.glassAt[j] || M.duct[j] || M.floor[j] < -0.5) return null; if (M.floor[j] > y + 0.36) h = Math.max(h, M.floor[j]); let bad = false; M.near(a, b, 0.05, c => { if (a < c.x0 - 0.02 || a > c.x1 + 0.02 || b < c.z0 - 0.02 || b > c.z1 + 0.02 || c.y1 <= y + 0.36) return; if (c.climb) h = Math.max(h, c.y1); else if (c.y0 < y + 1.9) bad = true; }); if (bad || h - y > 1.25 || M.ceil[j] - h < 0.8) return null; } return h; };
      const fits = (x, z) => { const i = Math.floor(x), k = Math.floor(z); if (!M.open(i, k)) return null; const f = M.floor[M.I(i, k)]; if (f > y + 0.36 || f < y - 1.35 || f < -0.5) return null; t.set(x, f, z); this.push(t, f, STAND); return Math.hypot(t.x - x, t.z - z) < 0.03 ? f : null; };
      for (const [dx, dz] of dirs) for (const sh of [0, 0.14, -0.14, 0.28, -0.28, 0.42, -0.42]) {
        let s0 = -1, hi = 0; const hs = []; for (let s = 0.05; s < 4.6; s += 0.07) { const q = sh * smooth(0, 0.7, s), x = this.pos.x + dx * s - dz * q, z = this.pos.z + dz * s + dx * q, h = top(x, z, dx, dz); if (h === null) break; if (s0 < 0) { if (h > y + 0.36) s0 = s; else if (s > 1.45) break; } if (s0 < 0) continue; hi = Math.max(hi, h); hs.push([s, h]); if (s - s0 > 3.2) break; if (h > y + 0.36) continue; const f = fits(x, z); if (f === null) continue; if (mo && mo.active && !mo.hidden && mo.mode === 'floor' && Math.hypot(mo.x - x, mo.z - z) < 0.9) return null; return { sl: 1, hs, dx, dz, sh, s0, L: s + 0.12, hi, end: f, x, z }; }
      }
      return null;
    }
    startSlide(q) {
      const v = clamp(Math.hypot(this.vel.x, this.vel.z) * 1.1, 4.6, 5.7), sE = Math.max(q.s0 + 0.35, q.L - 0.55), sC = Math.max(0.12, q.s0 - 0.04); let win = false; for (const w of M.windows) if (w.broken) for (const s of [q.s0 + 0.1, q.s0 + 0.5]) { const x = this.pos.x + q.dx * s, z = this.pos.z + q.dz * s; if (x > w.x0 - 0.1 && x < w.x1 + 1.1 && z > w.z0 - 0.1 && z < w.z1 + 1.1) win = true; }
      this.climb = { ...q, t: 0, s: 0, v, v0: v, sC, sE, win, ph: 0, k: 0, last: q.hi, fx: this.pos.x, fy: this.pos.y, fz: this.pos.z, e0: this.pos.y + this.h - 0.12 - this.land, side: q.sh > 0.05 ? 1 : q.sh < -0.05 ? -1 : (this.stepSide > 0 ? 1 : -1), yaw: Math.atan2(-q.dx, -q.dz) }; this.land = 0; this.crouch = false; this.want = 0; this.stam = Math.max(0, this.stam - (this.boost > 0 ? 1 : 3)); A.play(this.surf(), { vol: 0.8, rate: 0.9 }); A.play('paper', { vol: 0.5, rate: 0.8 }); this.emit(9); this.kickCam(-0.35, 0.25, 0);
    }
    // pancada na câmera: molas que afundam, passam do ponto e voltam
    kickCam(y, pitch, roll) { const k = this.ks; k.vy += y; k.vp += pitch; k.vr += roll; }
    updKick(dt) { const k = this.ks; for (let n = Math.ceil(dt / 0.012), h = dt / n; n > 0; n--) { k.vy += (-210 * k.y - 17 * k.vy) * h; k.y += k.vy * h; k.vp += (-170 * k.p - 15 * k.vp) * h; k.p += k.vp * h; k.vr += (-150 * k.r - 13 * k.vr) * h; k.r += k.vr * h; } }
    dust(y, n, sz, back) { const c = this.climb, p = V(); for (let i = 0; i < n; i++) { const w = (Math.random() - 0.5) * 0.8, f = back + Math.random() * 0.35; p.set(this.pos.x + c.dx * f - c.dz * w, y + 0.04, this.pos.z + c.dz * f + c.dx * w); G.fx.steam(p, V(c.dx * 0.6 - c.dz * w, 0.35, c.dz * 0.6 + c.dx * w), 0.9, sz, 0.085); } }
    // deslize em três tempos: salto, corpo batendo e arrastando na superfície, queda do outro lado
    slide(dt) {
      const c = this.climb, p = this.pos; c.t += dt;
      // embala no salto, perde velocidade no atrito, empurra com as mãos na saída
      if (c.hit && c.s < c.sE) c.v = Math.max(3.9, c.v - dt * (3.4 + c.v * 0.35)); else if (c.s >= c.sE) c.v = damp(c.v, 4.7, 5, dt); else c.v = Math.min(c.v0 * 1.06, c.sC / 0.13);
      c.s = Math.min(c.L, c.s + c.v * dt); const s = c.s, q = c.sh * smooth(0, 0.7, s), a = clamp(s / c.sC), b = clamp((s - c.sC) / (c.sE - c.sC)), d = clamp((s - c.sE) / (c.L - c.sE)); c.ph = s < c.sC ? a : s < c.sE ? 1 + b : 2 + d; p.x = c.fx + c.dx * s - c.dz * q; p.z = c.fz + c.dz * s + c.dx * q;
      const up = smooth(Math.max(0, c.s0 - 0.75), c.s0 + 0.1, s), dn = d * d * (1.6 - 0.6 * d); p.y = lerp(lerp(c.fy, c.hi, up), c.end, dn); c.k = damp(c.k, s >= c.sC * 0.6 && s < c.sE ? 1 : 0, s < c.sE ? 15 : 9, dt);
      // olho: sobe um tico no salto, senta na superfície, depois cai acelerando
      const seat = c.hi + 0.55, e1 = lerp(c.e0, seat, a * a * (3 - 2 * a)) + Math.sin(a * PI) * 0.07 * (1 - clamp(b * 6)), eye = lerp(e1 - 0.035 * Math.sin(b * PI), c.end + STAND - 0.12, dn); this.h = eye - p.y + 0.12; this.vel.set(c.dx * c.v, 0, c.dz * c.v);
      const bw = G.opt.bob, gr = c.hit && s < c.sE ? c.v / 5 : 0; this.kr = (c.side * 0.15 * c.k + G.noise3(c.t * 26, 3, 1) * 0.016 * gr) * bw; this.kp = (0.085 * c.k - 0.07 * Math.sin(d * PI) + G.noise3(c.t * 31, 7, 1) * 0.009 * gr) * bw;
      if (!c.hit && s >= c.sC) { c.hit = 1; this.kickCam(-2.9, -2.3, c.side * 1.7); A.play('thud', { vol: 0.85, rate: 0.82 }); A.play('stepM', { vol: 0.7, rate: 0.72 }); A.play('slide', { vol: 0.95, rate: clamp(0.62 / Math.max(0.3, (c.sE - c.sC) / 4.6), 0.75, 1.35) }); this.shake = Math.max(this.shake, 0.55); this.emit(12); this.dust(c.hi, 7, 0.3, 0.2);
        if (c.win) { A.play('glass', { vol: 0.8 }); for (let i = 0; i < 22; i++) { const w = (Math.random() - 0.5) * 1.1, r = () => Math.random() - 0.5; G.fx.add(1, p.x + c.dx * 0.75 - c.dz * w, c.hi + 0.06, p.z + c.dz * 0.75 + c.dx * w, c.dx * 4.6 + r() * 2.4, 0.8 + Math.random() * 2, c.dz * 4.6 + r() * 2.4, 0.8 + Math.random() * 0.5, 0.003 + Math.random() * 0.006, 0.2, 0.25, 0.235, 0.9); } } }
      // passou de uma caixa para outra: quica
      if (c.hit && s < c.sE - 0.1 && c.hs) { const i = c.hs.findIndex(h => h[0] > s), h = i > 0 ? c.hs[i - 1][1] : c.last; if (Math.abs(h - c.last) > 0.03) { const u = h > c.last ? 1 : -1; this.kickCam(u * 1.1, u * 0.9, c.side * -0.9); A.play('stepM', { vol: 0.45, rate: 0.95 }); this.shake = Math.max(this.shake, 0.25); c.last = h; } }
      if (!c.off && s >= c.sE) { c.off = 1; this.kickCam(0.35, 0.3, -c.side * 0.7); A.play('paper', { vol: 0.4, rate: 1.1 }); }
      if (s >= c.L) { const drop = clamp((c.hi - c.end) / 0.95, 0.6, 1.4); this.dust(c.end, 6, 0.26, -0.1); this.climb = null; this.vy = 0; this.ground = true; this.stepY = 0; this.vel.set(c.dx * 4.1, 0, c.dz * 4.1); this.kickCam(-4.4 * drop, -3 * drop, -c.side * 1.7); this.shake = Math.max(this.shake, 0.5 * drop); A.play(this.surf(), { vol: 1, rate: 0.85 }); A.play('thud', { vol: 0.75, rate: 0.72 }); A.play('gasp', { vol: 0.16, rate: 1.25 }); this.emit(13); this.bob = Math.floor(this.bob) + 0.15; }
    }
    startClimb(c) { this.climb = { ...c, t: 0, dur: 0.42 + c.rise * 0.42, fx: this.pos.x, fy: this.pos.y, fz: this.pos.z }; if (c.low) this.crouch = true; this.stam = Math.max(0, this.stam - (this.boost > 0 ? 2 : 5)); A.play('thud', { vol: 0.35, rate: 1.3 }); A.play('paper', { vol: 0.35, rate: 0.7 }); this.emit(5); this.act = 1; }
    emit(r) { this.noise = Math.max(this.noise, r); }
    surf() { const i = Math.floor(this.pos.x), k = Math.floor(this.pos.z); if (!M.open(i, k)) return 'stepT'; const j = M.I(i, k); if (M.duct[j]) return 'stepV'; const f = M.REG[M.reg[j]].floor; if (this.pos.y - M.floor[j] > 0.2) return 'stepM'; return f === 'plate' || f === 'metal' ? 'stepM' : 'stepT'; }
    inDuct() { const i = Math.floor(this.pos.x), k = Math.floor(this.pos.z); return M.open(i, k) && !!M.duct[M.I(i, k)]; }

    hurt(n, from, o = {}) {
      if (this.dead || G.god) return; this.hp = Math.max(0, this.hp - n); this.dmg = Math.min(1, this.dmg + 0.35 + n / 60); this.shake = Math.min(1.6, this.shake + 0.4 + n / 40); this.lastHit = G.time; if (G.heart) G.heart.kick = 1;
      if (!o.soft) { A.play('hurt', { vol: 0.9 }); A.play('gore', { vol: 0.8 }); if (from) { const d = V().subVectors(this.pos, from).setY(0).normalize(); if (!this.hide) { this.vel.addScaledVector(d, 4.5); } const side = d.x * Math.cos(this.yaw) - d.z * Math.sin(this.yaw); this.kr += side * 0.35 + (Math.random() - 0.5) * 0.2; this.kp -= 0.12; G.fx.blood(V().copy(G.eye).addScaledVector(this.fwd, 0.35).add(V(0, -0.25, 0)), d.clone().negate(), 26, 2.5); G.fx.decal(Math.floor(Math.random() * 4), V(this.pos.x, this.floorAt(this.pos.x, this.pos.z, this.pos.y), this.pos.z), V(0, 1, 0), 1 + Math.random()); } }
      if (this.hp <= 0 && !this.dead) { this.dead = true; if (G.game) G.game.onDeath(o.cause || 'monstro'); }
    }
    enterLocker(L) { this.vel.set(0, 0, 0); this.running = false; this.must = false; this.hide = { L, t: 0, ph: 0, from: this.pos.clone(), y0: this.yaw, ey: this.eyeY }; this.crouch = false; if (L.desk) { A.play('paper', { vol: 0.6, rate: 0.7 }); A.play('stepT', { vol: 0.35, rate: 0.8 }); this.emit(3.5); } else { L.target = 1; A.play('creak', { vol: 0.5 }); this.emit(3); } this.light && this.toggleLight(true); }
    exitLocker(force) { const h = this.hide; if (!h || h.ph === 2) return; h.ph = 2; h.t = 0; h.y1 = this.yaw; if (h.L.desk) { A.play(force ? 'bang' : 'paper', { vol: 0.5, rate: force ? 1.3 : 0.8 }); this.emit(force ? 9 : 3); return; } h.L.target = 1; A.play(force ? 'slam' : 'creak', { vol: 0.5 }); this.emit(force ? 9 : 4); }
    toggleLight(silent) { this.light = !this.light; A.play('click', { vol: silent ? 0.25 : 0.5 }); if (this.light && this.batt <= 0) this.light = false; }
    reload() { if (this.spare <= 0 || this.batt > 92 || this.actT > 0 || this.hide) return false; this.spare--; this.use('batt'); this.light = false; A.play('click', { vol: 0.5, rate: 0.8 }); return true; }
    // começa a animação de um item. O efeito vem no meio dela, em itemTick
    use(k) { this.actK = k; this.actT = this.hands.ANIM[k].dur; }
    itemTick(t0, t1) {
      const on = (t) => t0 < t && t1 >= t, k = this.actK;
      if (k === 'batt') { if (on(0.42)) { this.hands.eject(); A.play('pop', { vol: 0.12, rate: 2.2 }); } if (on(0.62)) A.play('batt', { vol: 0.65 }); if (on(1.08)) { this.kp -= 0.012; this.emit(2.5); A.play('click', { vol: 0.5, rate: 0.7 }); } if (on(1.235)) { this.batt = 100; this.light = true; this.kp -= 0.012; A.play('tick', { vol: 0.5, rate: 0.8 }); } if (on(1.285)) this.light = false; if (on(1.375)) { this.light = true; this.kp -= 0.014; A.play('tick', { vol: 0.6, rate: 0.75 }); A.play('click', { vol: 0.6 }); } }
      else if (k === 'med') { if (on(0.12)) A.play('med', { vol: 0.5 }); if (on(1.03)) { this.kp -= 0.05; this.kr += 0.02; this.shake = Math.max(this.shake, 0.3); A.play('gore', { vol: 0.28, rate: 1.7 }); A.play('gasp', { vol: 0.35, rate: 1.1 }); this.heal = 45; this.emit(3); const q = this.cam.localToWorld(V(0.2, -0.21, -0.45)); for (let i = 0; i < 8; i++) G.fx.add(1, q.x, q.y, q.z, Math.random() * 0.5 - 0.25, 0.3 + Math.random() * 0.6, Math.random() * 0.5 - 0.25, 0.6, 0.004 + Math.random() * 0.004, 0.16, 0.006, 0.005, 0.9); } if (this.heal > 0 && t1 > 1.1) { const q = Math.min(this.heal, (t1 - t0) * 78); this.heal -= q; this.hp = Math.min(100, this.hp + q); } }
      else if (k === 'ener') { if (on(0.36)) { A.play('can', { vol: 0.75 }); this.emit(4); this.kp += 0.008; const q = this.cam.localToWorld(V(-0.09, -0.02, -0.4)); for (let i = 0; i < 5; i++) G.fx.steam(q, V(0, 0.8, 0), 0.5, 0.05, 0.16); } if (on(1.05)) { this.boost = G.diff.boost; this.stam = 100; this.exh = false; this.shake = Math.max(this.shake, 0.18); } if (on(2.12)) A.play('stepT1', { vol: 0.25, rate: 1.9 }); }
    }
    // energético: enche o fôlego e, por um tempo, correr quase não cansa
    drink() { if (this.eners <= 0 || this.actT > 0 || this.hide || this.boost > 6) return false; this.eners--; this.use('ener'); return true; }
    // clarão: segurar carrega o capacitor da lanterna. Cheio, dispara sozinho e leva a pilha inteira. Precisa de 3 das 5 barras
    updFlash(dt, inp) {
      if (this.fcd > 0 && (this.fcd -= dt) <= 0 && !this.dead) A.play('click', { vol: 0.45, rate: 1.7 }); this.flT = Math.max(0, this.flT - dt * 2.4); const want = (inp.k('Mouse0') || inp.k('KeyG') || this.chargeKey) && !this.lock && !this.dead && !this.hide && !this.climb && this.actT <= 0;
      if (!want) { this.fcW = false; if (this.fc > 0) { this.fc = Math.max(0, this.fc - dt * 3); if (this.chS) { this.chS.g.gain.setTargetAtTime(0, A.ctx.currentTime, 0.05); this.chS = null; } } return; } if (this.fcW) return; if (this.fcd > 0) { this.fcW = true; A.play('click', { vol: 0.4, rate: 0.7 }); if (G.hud) G.hud.say('O clarão está recarregando.', 1.6); return; }
      if (this.fc === 0 && Math.ceil(this.batt / 20) < 3) { this.fcW = true; A.play('click', { vol: 0.5, rate: 0.7 }); if (G.hud) G.hud.say(this.spare ? 'O clarão precisa de 3 barras. <kbd>R</kbd> troca a pilha.' : 'O clarão precisa de 3 barras de pilha.', 2.4); return; }
      if (this.fc === 0) this.chS = A.play('charge', { vol: 0.55, vary: 0 }); this.fc += dt / 0.8; if (this.fc < 1) return; this.fc = 0; this.chS = null; this.fcW = true; this.fcd = G.diff.fcool; this.flash();
    }
    flash() {
      this.batt = 0; this.light = false; this.flT = 1; this.flashed = 1; this.flKill = 0; this.kp += 0.05; this.shake = Math.max(this.shake, 0.35); A.play('pop', { vol: 1 }); this.emit(8); const m = G.game.mon; let k = 0;
      if (m.active && !m.hidden) { const to = V().subVectors(m.rig.headPos, G.eye), L = to.length(); to.divideScalar(L); const c = to.dot(this.fwd); if (L < 15 && (c > 0.8 || (L < 3 && c > 0.55)) && (M.los(G.eye, m.rig.headPos, true) || M.los(G.eye, m.rig.chestPos, true))) { const face = -to.dot(m.rig.headDir); k = (face > -0.1 ? 1 : 0.7) * clamp(1.3 - L / 15, 0.5, 1); m.blinded(k); } else if (L < 24 && M.los(G.eye, m.rig.headPos, true)) m.hear(this.pos.x, this.pos.z, 1); }
      return k;
    }
    useMed() { if (this.meds <= 0 || this.hp >= 97 || this.actT > 0 || this.hide) return false; this.meds--; this.use('med'); return true; }

    update(dt, inp) {
      const D = G.diff, p = this.pos, cam = this.cam; this.noise = Math.max(0, this.noise - dt * 9); this.loud = this.noise > this.loud ? damp(this.loud, this.noise, 30, dt) : damp(this.loud, this.noise, 5, dt);
      if (!this.lock) { const hd = this.hide ? 0.7 : 1; this.yaw -= inp.mx * hd; this.pitch = clamp(this.pitch - inp.my * hd, -1.5, 1.5); }
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); const J = G.mob ? G.touch : null, js = J && (J.x || J.y); let mvx = 0, mvz = 0, sp = 0; const f = js ? J.y : (inp.k('KeyW') || inp.k('ArrowUp') ? 1 : 0) - (inp.k('KeyS') || inp.k('ArrowDown') ? 1 : 0), s = js ? J.x : (inp.k('KeyD') || inp.k('ArrowRight') ? 1 : 0) - (inp.k('KeyA') || inp.k('ArrowLeft') ? 1 : 0), sh = inp.k('ShiftLeft') || inp.k('ShiftRight');
      const free = !this.lock && !this.dead && !this.hide && !this.climb; this.hold = false;
      if (free && (f || s)) { const L = Math.hypot(f, s), du = !this.crouch || this.inDuct(); mvx = (fx * f - fz * s) / L; mvz = (fz * f + fx * s) / L; const run = du && sh && f > 0 && !this.exh && this.stam > 0 && this.ground; this.running = run; sp = this.crouch ? (run ? (this.boost > 0 ? 3.3 : 3) : 1.35) : run ? (this.boost > 0 ? 5.1 : 4.75) : 2.45; if (f < (js ? -0.3 : 0)) sp *= 0.78; if (js && !run) sp *= lerp(0.4, 1, Math.min(1, L)); /* analógico: pouco dedo, passo leve */ if (this.hp < 30) sp *= 0.93; if (this.exh) sp *= 0.86; if (this.goo) sp *= 0.5; } else this.running = !!(this.climb && this.climb.sl); if (this.want > 0) { this.want -= dt; if (free && this.running) { const q = this.findSlide(); if (q) this.startSlide(q); } }
      // fôlego
      if (this.boost > 0) this.boost -= dt; const bo = this.boost > 0; if (this.running) { this.stam -= dt * (bo ? 2.5 : 9.5); this.stamT = 0.7; if (this.stam <= 0) { this.stam = 0; this.exh = true; } } else if ((this.stamT -= dt) < 0) this.stam = Math.min(100, this.stam + dt * (f || s ? 15 : 22) * (bo ? 2 : 1)); if (this.exh && this.stam > 25) this.exh = false;
      this.updMust(dt); this.updStuffy(dt); this.brg.update(dt, this.must && !this.dead && !this.lock); this.hold = this.brg.on; this.updFlash(dt, inp);

      if (this.climb && this.climb.sl) this.slide(dt); else if (this.climb) { // escalando
        const c = this.climb; c.t += dt / c.dur; const t = Math.min(c.t, 1), up = smooth(0, 0.62, t), go = smooth(0.42, 1, t); p.set(lerp(c.fx, c.x, go), lerp(c.fy, c.top, up), lerp(c.fz, c.z, go)); this.kp = -Math.sin(t * PI) * 0.16; this.kr = Math.sin(t * PI * 2) * 0.06; if (t >= 1) { this.climb = null; this.vy = 0; this.ground = true; this.land = 0.05; A.play(this.surf(), { vol: 0.5 }); this.emit(5); } this.vel.set(0, 0, 0);
      } else if (this.hide) this.updHide(dt, inp); else {
        const acc = this.ground ? (sp ? 9 : 11) : 1.5; this.vel.x = damp(this.vel.x, mvx * sp, acc, dt); this.vel.z = damp(this.vel.z, mvz * sp, acc, dt); const y0 = p.y, st = Math.min(4, Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / 0.12) || 1);
        { const m = G.game.mon; if (m && m.active && !m.hidden && !m.kill && m.mode === 'floor' && !m.isDuct() && Math.abs(m.pos.y - p.y) < 1.2) { const x = p.x - m.x, z = p.z - m.z, d = Math.hypot(x, z) || 1, v = (this.vel.x * x + this.vel.z * z) / d; if (d < 1.1 && v < 0) { const k = v * smooth(1.1, 0.8, d) / d; this.vel.x -= x * k; this.vel.z -= z * k; } } } /* ele tem corpo: não dá para atravessar, só contornar */
        for (let i = 0; i < st; i++) { const ox = p.x, oz = p.z; p.x += this.vel.x * dt / st; p.z += this.vel.z * dt / st; this.push(p, p.y, Math.min(this.hgt, Math.max(DUCK, this.h))); if (!M.open(Math.floor(p.x), Math.floor(p.z))) { p.x = ox; p.z = oz; } }
        const g = this.floorAt(p.x, p.z, p.y); if (p.y > g + 0.02) { if (this.ground && p.y - g < 0.36 && this.vy <= 0) p.y = Math.max(g, p.y - dt * 3); else { this.vy -= 11 * dt; p.y += this.vy * dt; this.ground = false; if (p.y <= g) { p.y = g; const im = -this.vy; this.ground = true; this.vy = 0; if (im > 1.5) { this.land = clamp(im * 0.055, 0, 0.34); A.play(this.surf(), { vol: 0.9 }); A.play('thud', { vol: clamp(im / 8) }); this.emit(4 + im * 1.4); } } } } else { this.stepY += g - p.y; p.y = g; this.ground = true; this.vy = 0; }
        void y0;
      }
      // altura e agachar
      const low = !this.crouch && !this.hide && !this.climb && !this.roomAbove(STAND - 0.05); if (low) this.crouch = true; if (!(this.climb && this.climb.sl)) this.h = damp(this.h, this.hgt, this.crouch ? 11 : 8, dt); this.stepY = damp(this.stepY, 0, 12, dt); this.land = damp(this.land, 0, 6, dt);
      const v = Math.hypot(this.vel.x, this.vel.z); this.speed = v;
      // passos e balanço
      const stride = this.crouch ? (this.running ? 0.85 : 0.62) : this.running ? 1.22 : 0.86; if (this.ground && v > 0.3 && !this.climb) { const o = this.bob; this.bob += v * dt / stride; if (Math.floor(this.bob) !== Math.floor(o)) { this.stepSide *= -1; const du = this.inDuct(), n = this.surf(); A.play(n, { vol: (this.running ? (this.crouch ? 0.45 : 0.62) : this.crouch ? 0.13 : 0.32) * (du ? 1.7 : 1), rate: this.running ? 1.05 : 0.96 }); this.emit((this.running ? (this.crouch ? 9 : 13) : this.crouch ? 1.2 : 5) * (du ? 1.8 : 1)); if (G.onPlayerStep) G.onPlayerStep(); } } this.amp = damp(this.amp, this.ground && !this.climb ? clamp(v / 2.4, 0, 1.55) : 0, 7, dt);
      const bw = G.opt.bob, ph = this.bob * PI, bx = Math.sin(ph) * 0.026 * this.amp * bw, by = -Math.abs(Math.cos(ph)) * 0.042 * this.amp * bw;
      this.roll = damp(this.roll, -s * 0.014 * clamp(v), 6, dt); this.kp = damp(this.kp, 0, 7, dt); this.kr = damp(this.kr, 0, 6, dt); this.shake = damp(this.shake, 0, 3.2, dt); this.dmg = damp(this.dmg, 0, 1.9, dt);
      const tired = 1 - this.stam / 100, br = Math.sin(G.time * lerp(1.4, 3.6, tired)) * lerp(0.0025, 0.011, tired); const shx = G.noise3(G.time * 19, 1, 0) * this.shake * 0.05, shy = G.noise3(G.time * 21, 5, 0) * this.shake * 0.05;
      if (!this.lock) {
        this.updKick(dt); const K = this.ks, eh = this.hide ? this.hide.ey : this.h - 0.12; this.eyeY = eh; const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw); cam.position.set(p.x + rx * bx, p.y + eh + by - this.land - this.stepY + br + K.y * bw, p.z + rz * bx); const c = Math.floor(cam.position.x), cz = Math.floor(cam.position.z); if (M.open(c, cz)) cam.position.y = Math.min(cam.position.y, M.ceil[M.I(c, cz)] - 0.12);
        cam.rotation.set(this.pitch + this.kp + K.p * bw + this.hands.c[0] + shx - this.land * 0.35 + Math.cos(ph * 2) * 0.004 * this.amp * bw, this.yaw + shy + this.hands.c[1], this.roll + this.kr + K.r * bw + this.hands.c[2] + shx * 0.7 + Math.sin(ph) * 0.006 * this.amp * bw, 'YXZ');
      } else this.lock(dt, cam);
      this.fov = damp(this.fov, this.climb && this.climb.sl ? (this.climb.off ? 7 : 14) : this.running ? 6 : this.crouch ? -2 : 0, 5, dt); const fv = G.baseFov() + this.fov * bw - (this.zoom || 0); if (Math.abs(cam.fov - fv) > 0.02) { cam.fov = fv; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); G.eye.copy(cam.position); this.fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);

      // radiação e gosma
      this.goo = false; const P = G.world.pool; if (P && p.x > P.x0 && p.x < P.x1 && p.z > P.z0 && p.z < P.z1 && p.y < P.y) { this.goo = true; this.gooT = (this.gooT || 0) - dt; if (this.gooT < 0) { this.gooT = 0.5; this.hurt(7, null, { soft: true, cause: 'radiacao' }); A.play('hiss', { vol: 0.25 }); } }
      let ra = this.goo ? 1 : 0; for (const q of G.world.rads) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < q.r) ra = Math.max(ra, 1 - d / q.r); } this.rad = damp(this.rad, ra, 4, dt); if (this.rad > 0.03 && !this.dead) { this.radT -= dt * (0.6 + this.rad * this.rad * 46); while (this.radT < 0) { this.radT += -Math.log(Math.random() + 1e-6) * 0.6; A.play('geiger', { vol: 0.25 + this.rad * 0.2, vary: 0.5 }); } if (this.rad > 0.55) { this.dose += dt * (this.rad - 0.5) * 6; if (this.dose > 2) { this.dose = 0; this.hurt(2, null, { soft: true, cause: 'radiacao' }); } } }
      if (this.actT > 0) { const T0 = this.actK ? this.hands.ANIM[this.actK].dur - this.actT : 0; this.actT -= dt; if (this.actK && !this.dead) this.itemTick(T0, T0 + dt); if (this.actT <= 0) { if (this.heal && !this.dead) this.hp = Math.min(100, this.hp + this.heal); this.heal = 0; this.actK = null; } } if (D && D.regen && this.hp < D.regen && G.time - this.lastHit > 9 && !this.dead) this.hp = Math.min(D.regen, this.hp + dt * 1.2);

      this.updLight(dt, inp, v, tired);
    }
    // o ar do armário acaba: quem mora lá dentro sai tossindo e machucado. O tempo não corre enquanto o mini-game é obrigatório
    updStuffy(dt) {
      const S = G.diff.stay; if (!this.hide || this.hide.ph !== 1 || this.dead || this.hide.L.desk) { this.stuffy = Math.max(0, this.stuffy - dt * 1.5); return; } if (this.must) return;
      const o = this.stuffy; this.stuffy += dt; const u = this.stuffy / S; if (o < S * 0.6 && this.stuffy >= S * 0.6 && G.hud) G.hud.say('O ar aqui dentro está acabando.', 2.6); if (u > 0.6 && (this.coughT -= dt) < 0) { this.coughT = lerp(3.4, 1.3, (u - 0.6) / 0.4); A.play('wheeze', { vol: 0.35 + u * 0.3 }); this.shake = Math.max(this.shake, 0.12); }
      if (u < 1) return; this.stuffy = S * 0.5; this.coughT = 0; A.play('gasp', { vol: 1 }); this.exitLocker(true); this.hurt(Math.min(G.diff.choke, Math.max(0, this.hp - 5)), null, { soft: true, cause: 'sufoco' }); this.dmg = Math.max(this.dmg, 0.8); this.shake = 0.9; if (G.hud) G.hud.say('Você saiu sufocando.', 2.6);
    }
    // fugiu de uma perseguição para o armário: segurar a respiração é obrigatório até ele ir embora
    updMust(dt) {
      const m = G.game.mon; this.mustC = Math.max(0, (this.mustC || 0) - dt); if (!this.must) { if (this.hide && this.hide.ph === 1 && !this.dead && this.mustC <= 0 && m.active && !m.hidden && m.pd < 7.5) { this.must = true; this.mustT = this.goneT = 0; this.slip = 0; } else return; } if (!this.hide || this.hide.ph !== 1) { this.must = false; return; } this.mustT += dt; const busy = m.name === 'locker' || m.name === 'cego' || m.chasing, away = !m.active || (!busy && (m.hidden || m.pd > 11));
      this.goneT = away ? this.goneT + dt : 0; if (this.goneT > 2.5 && this.mustT > 6) { this.must = false; this.mustC = 1; if (G.hud) G.hud.say('Ele se afastou.', 2.2); } else if (this.mustT > 32 && !busy) m.giveUp();
    }
    updHide(dt, inp) {
      const h = this.hide, L = h.L, p = this.pos; h.t += dt; const inY = Math.atan2(-L.dir.x, -L.dir.z);
      if (L.desk) return this.updDesk(dt, h, L, p, inY);
      if (h.ph === 0) { const t = clamp(h.t / 0.85), k = smooth(0.15, 1, t); p.set(lerp(h.from.x, L.in.x, k), M.cellFloor(L.out.x, L.out.z), lerp(h.from.z, L.in.z, k)); h.ey = lerp(1.62, 1.61, k); this.yaw = h.y0 + G.angDiff(h.y0, inY) * smooth(0.2, 1, t); this.pitch = lerp(this.pitch, -0.14, k * 0.2); if (t >= 1) { h.ph = 1; L.target = 0.02; A.play('slam', { vol: 0.28, rate: 1.2 }); A.muffle(true); this.emit(3); if (G.time - G.game.mon.lastChase < 14) { this.must = true; this.mustT = this.goneT = 0; this.slip = 0; } } }
      else if (h.ph === 1) { const d = clamp(G.angDiff(inY, this.yaw), -0.62, 0.62); this.yaw = inY + d; this.pitch = clamp(this.pitch, -0.34, 0.08); p.x = L.in.x; p.z = L.in.z; const e = Math.sin(d) * 0.1; p.x += L.dir.z * -e; p.z += L.dir.x * e; h.ey = 1.605; }
      else { const t = clamp(h.t / 0.7), k = smooth(0.2, 1, t); p.x = lerp(L.in.x, L.out.x, k); p.z = lerp(L.in.z, L.out.z, k); if (t >= 1) { this.hide = null; A.muffle(false); L.target = 0.12; p.y = M.cellFloor(p.x, p.z); this.vel.set(0, 0, 0); } }
      void inp;
    }
    // embaixo da mesa: abaixa, entra de costas e fica olhando para fora com o tampo em cima da cabeça
    updDesk(dt, h, L, p, inY) {
      const f = M.cellFloor(L.out.x, L.out.z);
      if (h.ph === 0) { const t = clamp(h.t / 1.15), k = smooth(0.3, 1, t), d = smooth(0, 0.62, t); p.set(lerp(h.from.x, L.in.x, k), f, lerp(h.from.z, L.in.z, k)); h.ey = lerp(h.ey0 ?? (h.ey0 = h.ey), L.in.y, d) - Math.sin(t * PI) * 0.03; this.yaw = h.y0 + G.angDiff(h.y0, inY) * smooth(0.25, 1, t); this.pitch = lerp(this.pitch, 0.06, k * 0.25); this.kr = Math.sin(t * PI) * 0.09; if (t >= 1) { h.ph = 1; A.play('thud', { vol: 0.25, rate: 1.4 }); A.play('paper', { vol: 0.3, rate: 0.6 }); this.emit(2); if (G.time - G.game.mon.lastChase < 14) { this.must = true; this.mustT = this.goneT = 0; this.slip = 0; } } }
      else if (h.ph === 1) { const d = clamp(G.angDiff(inY, this.yaw), -0.95, 0.95); this.yaw = inY + d; this.pitch = clamp(this.pitch, -0.3, 0.42); const e = Math.sin(d) * 0.12 * L.w; p.set(L.in.x - L.dir.z * e, f, L.in.z + L.dir.x * e); h.ey = L.in.y + Math.sin(G.time * 1.5) * 0.004; }
      else { const t = clamp(h.t / 0.85), k = smooth(0, 0.7, t); p.set(lerp(L.in.x, L.out.x, k), f, lerp(L.in.z, L.out.z, k)); h.ey = lerp(L.in.y, 1.62, smooth(0.35, 1, t)); this.kr = -Math.sin(t * PI) * 0.06; if (t >= 1) { this.hide = null; this.h = STAND; p.y = f; this.vel.set(0, 0, 0); } }
    }
    updLight(dt, inp, v, tired) {
      const D = G.diff, cam = this.cam, on = this.light && this.batt > 0 && !this.dead; if (on && !(this.hide && this.hide.ph === 1 && false)) this.batt = Math.max(0, this.batt - dt * D.drain); if (this.light && this.batt <= 0) { this.light = false; A.play('click', { vol: 0.5, rate: 0.8 }); }
      // pilha fraca / bicho interferindo
      this.flickT -= dt; const weak = smooth(18, 2, this.batt), jam = Math.max(weak * 0.65, this.flKill); if (this.flickT < 0) { this.flickT = 0.03 + Math.random() * (jam > 0.5 ? 0.08 : 0.3); this.flick = Math.random() < jam * 0.7 ? Math.random() * 0.25 : 1; } if (this.flKill >= 1) this.flick = 0; this.flKill = Math.max(0, this.flKill - dt * 0.9);
      const close = M.ray(cam.position, this.fwd, 4, false), mo = G.game && G.game.mon, md = V(); let cd = close ? close.d : 4; { const o = cam.position, f = this.fwd; for (let q = 0.35; q < cd; q += 0.16) { const x = o.x + f.x * q, y = o.y + f.y * q, z = o.z + f.z * q; let h = false; M.near(x, z, 0, c => { if (!h && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y > c.y0 && y < c.y1) h = true; }); if (h) { cd = q; break; } } } if (mo && !mo.hidden) { md.subVectors(mo.rig.chestPos, cam.position); const l = md.length(); if (l < 5 && md.dot(this.fwd) / l > 0.75) cd = Math.min(cd, Math.max(0.9, l - 0.4)); } this.cd = damp(this.cd ?? 4, cd, 8, dt); const ex = clamp(Math.pow(this.cd / 3.8, 1.5), 0.045, 1);
      const pw = on ? this.flick * (1 - weak * 0.45) : 0; this.pw = damp(this.pw || 0, pw, 38, dt); const fl = this.fl; const fb = this.flT * this.flT * (G.opt.flash ? 0.35 : 1); fl.angle = lerp(lerp(0.56, 0.3, this.fc), 0.95, Math.min(1, this.flT * 2)); fl.intensity = 78 * this.pw * ex * (1 + this.fc * 1.4) + 1500 * fb; fl.shadow.autoUpdate = this.pw > 0.01 || fb > 0.01; G.U.uFlI.value.setRGB(1, 0.94, 0.84).multiplyScalar(0.036 * this.pw + 0.5 * fb); G.fx.uFlC.value.setRGB(1, 0.93, 0.82).multiplyScalar(1.25 * this.pw * ex); G.U.uFlS.value.setRGB(1, 0.94, 0.86).multiplyScalar(0.17 * this.pw * (0.35 + 0.65 * ex));
      // feixe atrasa em relação à cabeça: dá peso
      const k = 1 - Math.exp(-13 * dt); this.flDir.lerp(this.fwd, k).normalize(); if (this.flDir.dot(this.fwd) < 0.5) this.flDir.copy(this.fwd); const rt = V(1, 0, 0).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion), back = 0.04;
      fl.position.copy(cam.position).addScaledVector(rt, 0.17).addScaledVector(up, -0.16).addScaledVector(this.fwd, back); const ph = this.bob * PI, d = V().copy(this.flDir).addScaledVector(rt, Math.sin(ph) * 0.02 * this.amp - 0.012).addScaledVector(up, Math.cos(ph * 2) * 0.014 * this.amp + 0.012); fl.target.position.copy(fl.position).addScaledVector(d, 6); fl.target.updateMatrixWorld(); fl.updateMatrixWorld(); G.U.uFlP.value.copy(fl.position); G.U.uFlD.value.copy(d).normalize();
      if (this.dead && this.lock && G.game && G.game.mon.kill) { const mr = G.game.mon.rig; fl.intensity = 34 * (Math.random() < 0.08 ? 0.3 : 1); fl.shadow.autoUpdate = true; fl.position.set(this.pos.x + this.fwd.z * 0.5, this.pos.y + 0.12, this.pos.z - this.fwd.x * 0.5); fl.target.position.copy(mr.headPos); fl.target.updateMatrixWorld(); fl.updateMatrixWorld(); }
      // mão
      this.act = damp(this.act, (this.actT > 0 && !this.actK) || (this.climb && !this.climb.sl) ? 1 : 0, 9, dt); const hid = this.hide ? 1 : 0; this.hid = damp(this.hid || 0, Math.max(hid, this.dead ? 1 : 0, smooth(0.72, 0.42, this.cd)), 8, dt); this.lagY = damp(this.lagY, clamp(-inp.mx * 2.2, -0.12, 0.12), 9, dt); this.lagP = damp(this.lagP, clamp(-inp.my * 2.2, -0.1, 0.1), 9, dt); const run = this.running ? 1 : 0; this.rn = damp(this.rn || 0, run, 6, dt);
      const T = G.time, a = this.amp; this.rigv.position.set(0.205 + this.lagY * 0.25 + Math.sin(ph) * 0.013 * a - this.rn * 0.03, -0.20 - Math.abs(Math.cos(ph)) * 0.016 * a - this.act * 0.34 - this.hid * 0.42 - this.rn * 0.03 + Math.sin(T * lerp(1.4, 3.6, tired)) * lerp(0.002, 0.007, tired) - this.lagP * 0.2, -0.46 + this.hid * 0.12); this.rigv.rotation.set(-0.02 - this.act * 0.8 + this.lagP * 0.9 - this.rn * 0.12 + G.noise3(T * 0.5, 2, 2) * 0.012, 0.07 + this.lagY * 1.1 + this.rn * 0.18, this.lagY * 0.8 + Math.sin(ph) * 0.02 * a); const hr = this.hands.pose(dt, this, this.hid); this.rigv.position.x += hr[0]; this.rigv.position.y += hr[1]; this.rigv.position.z += hr[2]; this.rigv.rotation.x += hr[3]; this.rigv.rotation.y += hr[4]; this.rigv.rotation.z += hr[5]; this.rigv.visible = this.hid < 0.95 && !this.lock;
      this.vm.userData.lens.material.color.setRGB(1, 0.94, 0.82).multiplyScalar(0.03 + 9 * this.pw + 14 * this.fc);
      // olho acostuma com o escuro
      const lum = G.world.lightAt(this.pos.x, this.pos.z) + this.pw * 0.8; this.adapt = damp(this.adapt, 1 - smooth(0.02, 0.4, lum), this.pw > 0.3 ? 2.2 : 0.38, dt); void v;
    }
  }
  G.Player = Player;
}
