// QUITINA — esqueleto procedural: cinemática inversa, passos que grudam em qualquer superfície, expressões
'use strict';
{
  const V = G.V, { clamp, lerp, damp, smooth } = G, PI = Math.PI;
  const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), t6 = V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
  const n1 = (s, t) => G.noise3(t, s * 17.3, s * 3.1);

  class Rig {
    constructor(built, mat) {
      this.names = built.bones; this.idx = built.idx;
      this.bones = built.bones.map(n => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
      this.skel = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
      this.mesh = new THREE.SkinnedMesh(built.geo, mat); this.mesh.bind(this.skel, new THREE.Matrix4()); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true;
      this.mesh.matrixAutoUpdate = false;
      // estado do corpo: ponto de contato na superfície, normal e frente
      this.pos = V(); this.up = V(0, 1, 0); this.fwd = V(0, 0, 1); this.vel = V();
      this.crawl = 0; this.crawlT = 0; this.S = 1; this.q = 0; this.qT = 0; this.trail = []; this.fb = V(0, 0, 1); this.xb = V(1, 0, 0); this.hMul = 1; this.lean = 0; this.leanT = 0; this.side = 0; this.sideT = 0; this.twist = 0; this.twistT = 0; this.crouch = 0; this.crouchT = 0;
      this.look = null; this.lookW = 1; this.headDir = V(0, 0, 1); this.tilt = 0; this.tiltT = 0; this.tiltRate = 5; this.jaw = 0.25; this.jawT = 0.25; this.jawRate = 8; this.tusk = 0; this.tuskT = 0.2; this.breath = 0; this.breathRate = 1; this.twitch = 1; this.still = 0; this.shake = 0; this.air = 0; this.gal = 0; this.galT = 0; this.gp = 0; this.gs = 0; this.snap = 0;
      this.reach = {}; // alvos forçados das mãos: {AL:{pos,w,curl}}
      this.t = Math.random() * 100; this.onStep = null; this.jerk = V(); this.jerkT = 0; this.headPos = V(); this.chestPos = V(); this.pelvisPos = V(); this.jawPos = V(); this.probe = null;
      const mk = (name, s, rest, crawlRest, group) => ({ name, s, rest, crawlRest, group, pos: V(), nrm: V(0, 1, 0), from: V(), fromN: V(), to: V(), toN: V(), t: 1, dur: 0.2, want: V(), wantN: V(0, 1, 0), lift: 0, init: false, pl: null, pw: 0, free: 0 });
      this.limbs = [mk('legL', 1, V(0.44, 0, 0.05), V(0.74, 0, -0.78), 0), mk('legR', -1, V(-0.44, 0, 0.05), V(-0.74, 0, -0.78), 1), mk('BL', 1, V(0.8, 0, 0.4), V(0.82, 0, 0.92), 1), mk('BR', -1, V(-0.8, 0, 0.4), V(-0.82, 0, 0.92), 0)];
      this.hands = {}; for (const n of ['A', 'B', 'C']) for (const s of [1, -1]) this.hands[n + (s > 0 ? 'L' : 'R')] = { n, s, pos: V(), init: false, curl: 0.5, spread: 0 };
      this.sh = {}; this.up3 = V(0, 1, 0);
    }
    m(n) { return this.bones[this.idx[n]].matrixWorld; }
    basis(n, o, x, y, z, s = this.S) { const e = this.m(n).elements; e[0] = x.x * s; e[1] = x.y * s; e[2] = x.z * s; e[3] = 0; e[4] = y.x * s; e[5] = y.y * s; e[6] = y.z * s; e[7] = 0; e[8] = z.x * s; e[9] = z.y * s; e[10] = z.z * s; e[11] = 0; e[12] = o.x; e[13] = o.y; e[14] = o.z; e[15] = 1; }
    pt(n, x, y, z, out = V()) { return out.set(x, y, z).applyMatrix4(this.m(n)); }
    dir(n, x, y, z, out = V()) { const e = this.m(n).elements, s = 1 / this.S; return out.set((e[0] * x + e[4] * y + e[8] * z) * s, (e[1] * x + e[5] * y + e[9] * z) * s, (e[2] * x + e[6] * y + e[10] * z) * s); }
    // segmento A->B com o eixo Z apontando para "pole"
    seg(n, A, B, pole) { const y = t1.subVectors(B, A).normalize(), z = t2.copy(pole).addScaledVector(y, -pole.dot(y)); if (z.lengthSq() < 1e-6) z.set(y.y, y.z, y.x); z.normalize(); this.basis(n, A, t3.crossVectors(y, z), y, z); }
    // IK de dois ossos: devolve junta e ponta alcançável
    ik(A, T, l1, l2, pole, J, E, st) {
      const d0 = t1.subVectors(T, A).length() || 1e-3, d = clamp(d0, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.998), dir = t1.divideScalar(d0), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
      const p = t2.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (p.lengthSq() < 1e-6) p.set(dir.y, dir.z, dir.x); p.normalize();
      // a dobra (joelho, cotovelo) gira aos poucos: nunca vira para o outro lado de um quadro para o outro
      if (st) { if (st.bend) { const o = st.bend; o.addScaledVector(dir, -o.dot(dir)); if (o.lengthSq() > 0.05) { o.normalize(); const an = Math.acos(clamp(o.dot(p), -1, 1)), mx = 13 * this.dt; if (an > mx) { const ax = t6.crossVectors(o, p); if (ax.lengthSq() < 1e-4 || an > 3) ax.copy(dir); ax.normalize(); p.copy(o).applyAxisAngle(ax, mx); } } } (st.bend = st.bend || V()).copy(p); }
      J.copy(A).addScaledVector(dir, a).addScaledVector(p, h); E.copy(A).addScaledVector(dir, d);
    }
    // corpo -> mundo: x lateral, y ao longo da normal, z frente
    body(x, y, z, out) { return out.copy(this.pos).addScaledVector(this.left, x * this.S).addScaledVector(this.up, y * this.S).addScaledVector(this.fwd, z * this.S); }
    // metade de trás do corpo: segue o rastro da frente, para dobrar nas curvas do duto
    bodyB(x, y, z, out) { return out.copy(this.pos).addScaledVector(this.xb, x).addScaledVector(this.up, y).addScaledVector(this.fb, z); }
    trailAt(d, out) { let a = this.pos; for (let i = this.trail.length - 1; i >= 0; i--) { const b = this.trail[i], L = a.distanceTo(b); if (L >= d) return out.lerpVectors(a, b, d / L); d -= L; a = b; } return out.copy(a).addScaledVector(this.fwd, -d); }
    squeeze(dt) {
      this.q = damp(this.q, this.qT, this.qT > this.q ? 7 : 4, dt); const n = this.trail.length; if (!n || this.trail[n - 1].distanceTo(this.pos) > 0.08) { this.trail.push(this.pos.clone()); if (n > 60) this.trail.shift(); }
      this.fb.copy(this.fwd); if (this.q > 0.02) { const b = this.trailAt(0.42, V()), e = this.trailAt(1.5, V()), d = b.sub(e); d.addScaledVector(this.up, -d.dot(this.up)); if (d.lengthSq() > 0.05) this.fb.lerp(d.normalize(), this.q); if (this.fb.lengthSq() < 0.05) this.fb.copy(this.fwd); this.fb.normalize(); } this.xb.crossVectors(this.up, this.fb).normalize();
    }
    chop(re) {
      const G0 = this.mesh.geometry, ids = new Set(this.names.map((n, i) => re.test(n) ? i : -1).filter(i => i >= 0)), si = G0.attributes.skinIndex, ix = G0.index, n = ix ? ix.count : si.count, at = (i) => ix ? ix.getX(i) : i, keep = []; for (let i = 0; i < n; i += 3) if (ids.has(si.getX(at(i)))) keep.push(at(i), at(i + 1), at(i + 2));
      const out = new THREE.BufferGeometry(); for (const k in G0.attributes) { if (k.startsWith('skin')) continue; const a = G0.attributes[k], q = new Float32Array(keep.length * a.itemSize); keep.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) q[i * a.itemSize + c] = a.getComponent(v, c); }); out.setAttribute(k, new THREE.BufferAttribute(q, a.itemSize)); }
      const p = out.attributes.position, nr = out.attributes.normal, v = V(); keep.forEach((o, i) => { const mt = this.bones[si.getX(o)].matrixWorld; v.fromBufferAttribute(p, i).applyMatrix4(mt); p.setXYZ(i, v.x, v.y, v.z); if (nr) { v.fromBufferAttribute(nr, i).transformDirection(mt); nr.setXYZ(i, v.x, v.y, v.z); } });
      out.computeBoundingBox(); const c = out.boundingBox.getCenter(V()); out.translate(-c.x, -c.y, -c.z); return { geo: out, c };
    }
    teleport(pos, up, fwd, crawl, q = 0, trail = []) { this.q = this.qT = q; this.trail = trail; this.pos.copy(pos); this.up.copy(up).normalize(); this.fwd.copy(fwd).addScaledVector(this.up, -fwd.dot(this.up)).normalize(); this.crawl = this.crawlT = crawl; this.vel.set(0, 0, 0); this.unplant(); for (const l of this.limbs) { l.init = false; l.pw = 0; l.bend = null; } for (const k in this.hands) { this.hands[k].init = false; this.hands[k].bend = null; } this.headDir.copy(this.fwd); this.update(0.016); this.update(0.016); }

    // apoio forçado: a mão ou o pé vai até o ponto e fica preso nele, mesmo com o corpo girando
    plant(name, pos, nrm, dur = 0.16, cb) { const l = this.limbs.find(q => q.name === name); if (!l.init) { const h = this.hands[name]; l.pos.copy(h && h.init ? h.pos : pos); l.nrm.copy(this.up); l.init = true; } l.free = 0; l.t = 1; l.pl = { pos: pos.clone(), nrm: nrm.clone(), from: l.pos.clone(), fn: l.nrm.clone(), t: 0, dur, cb }; }
    unplant() { for (const l of this.limbs) { l.pl = null; l.free = 0; } }
    /* onde um membro deveria pisar: raio do centro do corpo até o descanso */
    foothold(l, P, N) {
      const c = this.crawl, r = t4.copy(l.rest).lerp(l.crawlRest, c), q = this.q, leg = l.name[0] === 'l', sq = lerp(1, 0.44, q); if (q > 0) r.z = lerp(r.z, leg ? -1.42 : 1.2, q);
      const lead = clamp(this.vel.length() * 0.16, 0, 0.55 + this.gal * 0.25);
      (leg ? this.bodyB(r.x * sq, 0, r.z, P) : this.body(r.x * sq, 0, r.z, P)); if (q < 0.5 && this.vel.lengthSq() > 0.01) P.addScaledVector(t5.copy(this.vel).normalize(), lead);
      N.copy(this.up);
      if (this.probe) { const o = leg ? this.bodyB(r.x * 0.2, lerp(1.0, 0.45, c), r.z * lerp(0.35, 0.8, q), V()) : this.body(r.x * 0.2, lerp(1.0, 0.45, c), r.z * 0.35, V()), d = t5.subVectors(P, o), L = d.length(); d.divideScalar(L); const h = this.probe(o, d, L + 0.55); if (h) { P.copy(h.pos); N.copy(h.nrm); } }
    }
    /* leva o corpo inteiro junto, sem as mãos ficarem para trás e esticarem */
    carry(d) { for (const k in this.hands) this.hands[k].pos.add(d); for (const l of this.limbs) l.pos.add(d); }
    stepLimbs(dt) {
      const sp = this.vel.length(), c = this.crawl, ga = this.gal; for (const l of this.limbs) l.group = ga > 0.5 ? (l.name[0] === 'l' ? 0 : 1) : l.g0 ?? (l.g0 = l.group); let moving = [0, 0]; for (const l of this.limbs) if (l.t < 1) moving[l.group]++;
      for (const l of this.limbs) {
        const active = l.name[0] === 'l' || c > 0.5;
        if (this.hang) { const H = this.hang[l.name[0] === 'l' ? (l.s > 0 ? 0 : 1) : 2]; l.pl = null; l.pw = 0; l.t = 1; l.lift = 0; l.init = !!H; if (H) { l.pos.copy(H); l.nrm.copy(this.up); } continue; } // pendurado: os pés vão aonde a cena manda
        l.pw = damp(l.pw, l.pl ? 1 : 0, l.pl ? 26 : 7, dt);
        if (l.pl) { const p = l.pl; if (p.t < 1) { p.t = Math.min(1, p.t + dt / p.dur); const k = p.t * p.t * (3 - 2 * p.t); l.pos.lerpVectors(p.from, p.pos, k); l.lift = Math.sin(p.t * PI) * 0.12; l.pos.addScaledVector(p.nrm, l.lift); l.nrm.lerpVectors(p.fn, p.nrm, k); if (l.nrm.lengthSq() < 0.01) l.nrm.copy(p.nrm); l.nrm.normalize(); if (p.t >= 1) { l.lift = 0; if (p.cb) p.cb(l); } } else { l.pos.copy(p.pos); l.nrm.copy(p.nrm); } l.t = 1; l.init = true; continue; }
        if (!active) { l.init = false; continue; }
        if (this.air > 0.5 || l.free) { // no ar: membros recolhidos
          const r = l.crawlRest; this.body(r.x * 0.75, l.name[0] === 'l' ? 0.12 : 0.3, r.z * (l.name[0] === 'l' ? 1.25 : 1), t5); if (!l.init) { l.pos.copy(t5); l.init = true; } l.pos.lerp(t5, 1 - Math.exp(-12 * dt)); l.nrm.copy(this.up); l.t = 1; l.lift = 0; continue;
        }
        this.foothold(l, l.want, l.wantN);
        if (!l.init) { l.pos.copy(l.want); l.nrm.copy(l.wantN); l.init = true; l.t = 1; }
        const d = l.pos.distanceTo(l.want), th = (0.12 + sp * 0.085 + (c > 0.5 ? 0.06 : 0) + ga * 0.18 + clamp((sp - 2.6) / 2.2) * (1 - c) * 0.3) * this.S;
        if (l.t >= 1 && (d > th * 2.6 || (d > th && moving[1 - l.group] === 0))) { l.t = 0; l.dur = clamp(0.34 - sp * 0.042, 0.085, 0.34); l.from.copy(l.pos); l.fromN.copy(l.nrm); moving[l.group]++; }
        if (l.t < 1) {
          l.t = Math.min(1, l.t + dt / l.dur); l.to.copy(l.want); l.toN.copy(l.wantN); const k = l.t * l.t * (3 - 2 * l.t);
          l.pos.lerpVectors(l.from, l.to, k); l.nrm.lerpVectors(l.fromN, l.toN, k).normalize(); l.lift = Math.sin(l.t * PI) * lerp(0.1, 0.3 + ga * 0.12, clamp(sp / 6)) * this.S; l.pos.addScaledVector(l.nrm, l.lift);
          if (l.t >= 1) { l.lift = 0; if (this.onStep) this.onStep(l, sp); }
        }
      }
    }

    update(dt) {
      this.dt = dt; this.t += dt; const T = this.t, st = 1 - this.still, sp = this.vel.length();
      this.crawl = damp(this.crawl, this.crawlT, 5.5, dt); { const k = 5 + 15 * this.snap; this.lean = damp(this.lean, this.leanT, k, dt); this.side = damp(this.side, this.sideT, k, dt); this.twist = damp(this.twist, this.twistT, k, dt); this.snap = Math.max(0, this.snap - dt * 1.6); this.gal = damp(this.gal, this.galT, 6, dt); } this.crouch = damp(this.crouch, this.crouchT, 4, dt);
      this.jaw = damp(this.jaw, this.jawT, this.jawRate, dt); this.tusk = damp(this.tusk, this.tuskT, 9, dt); this.tilt = damp(this.tilt, this.tiltT, this.tiltRate, dt); this.shake = damp(this.shake, 0, 3.5, dt); this.breath += dt * this.breathRate * (1.4 + sp * 0.5);
      const c = this.crawl, S = this.S, U = this.up, F = this.fwd; this.left = this.left || V(); this.left.crossVectors(U, F).normalize(); const X = this.left, q0 = this.q; this.squeeze(dt); const FB = this.fb, XB = this.xb, FM = V().addVectors(F, FB).normalize(), XM = V().addVectors(X, XB).normalize();
      this.stepLimbs(dt);
      const D = G.MDIM, br = Math.sin(this.breath * 2.1) * 0.5 + 0.5;

      // ---------- tronco ----------
      const phase = this.limbs[0].t < 1 ? Math.sin(this.limbs[0].t * PI) : 0, phase2 = this.limbs[1].t < 1 ? Math.sin(this.limbs[1].t * PI) : 0;
      const rn = clamp((sp - 2.6) / 2.2) * (1 - c), ga = this.gal; this.gs = damp(this.gs, phase - phase2, 16, dt); this.gp = damp(this.gp, Math.sin(this.limbs[2].t * PI) * (this.limbs[2].t < 1 ? 1 : 0) - Math.sin(this.limbs[0].t * PI) * (this.limbs[0].t < 1 ? 1 : 0), 15, dt); const gs = this.gs, gp = this.gp * ga;
      const bob = (phase + phase2) * (0.035 + rn * 0.06) * (1 - c) - this.crouch * 0.45 - rn * 0.13 + ga * (0.1 - gp * 0.13), sway = (phase - phase2) * 0.05 + gs * rn * 0.07;
      const hip = this.body(sway + this.side * 0.18, (lerp(1.50, 0.60, c) + bob + n1(1, T * 0.6) * 0.02 * st) * this.hMul + this.air * -0.12, lerp(-0.1 - this.lean * 0.12, -0.42, c), V()); if (q0 > 0.02) { hip.lerp(this.trailAt(0.42, t5).addScaledVector(U, 0.47 + n1(1, T * 0.6) * 0.02 + Math.sin(T * 7) * 0.025 * clamp(sp / 2)), q0); }
      const run = clamp(sp / 5) * (1 - c), P = { pelvis: lerp(0.16 + run * 0.35 + this.lean * 0.25, 1.32, c), abd: lerp(0.06 + run * 0.4 + this.lean * 0.45, 1.5, c), chest: lerp(0.34 + run * 0.5 + this.lean * 0.7, 1.34, c), neck: lerp(0.85 + run * 0.35 + this.lean * 0.3, 0.92, c) }; if (q0 > 0) { P.pelvis = lerp(P.pelvis, 1.6, q0); P.abd = lerp(P.abd, 1.66, q0); P.chest = lerp(P.chest, 1.6, q0); P.neck = lerp(P.neck, 1.42, q0); } if (ga > 0.01) { P.pelvis += gp * 0.3; P.abd += gp * 0.12 - ga * 0.1; P.chest -= gp * 0.34 + ga * 0.22; P.neck -= ga * 0.2; }
      const org = V().copy(hip), y = V(), z = V(), x = V(), yaw = this.twist - gs * rn * 0.55, roll = this.side + gs * rn * 0.16;
      const place = (n, th, yw, rl, len, F = this.fwd, X = this.left) => {
        th += n1(n.length + 3, T * 0.8) * 0.05 * st + (this.shake ? n1(9 + n.length, T * 28) * this.shake * 0.25 : 0);
        y.copy(U).multiplyScalar(Math.cos(th)).addScaledVector(F, Math.sin(th)); z.copy(F).multiplyScalar(Math.cos(th)).addScaledVector(U, -Math.sin(th)); x.copy(X);
        if (rl) { Q.setFromAxisAngle(z, -rl); x.applyQuaternion(Q); y.applyQuaternion(Q); } if (yw) { Q.setFromAxisAngle(y, yw); x.applyQuaternion(Q); z.applyQuaternion(Q); }
        this.basis(n, org, x, y, z); if (len) org.addScaledVector(y, len * S);
      };
      const wob = Math.sin(T * 9) * 0.05 * clamp(sp / 3) * c;
      place('pelvis', P.pelvis, yaw * 0.15 + wob, roll * 0.2, 0.1, FB, XB); place('abd', P.abd, yaw * 0.45 - wob, roll * 0.55, 0.33, FM, XM); place('chest', P.chest, yaw * 0.8 - wob * 1.5, roll * 0.95, 0.5);
      { const e = this.m('chest').elements, k = 1 + br * 0.035; for (let i = 8; i < 11; i++) e[i] *= k; for (let i = 0; i < 3; i++) e[i] *= 1 + br * 0.02; }
      place('neck', P.neck, yaw * 0.9, roll * 1.1, 0.17); this.pt('chest', 0, 0.25, 0, this.chestPos); this.pelvisPos.copy(hip);
      // cauda
      { const F = FB, X = XB, o = this.pt('pelvis', 0, 0.16, -0.12), th = lerp(PI - 0.12, lerp(-1.25, -1.62, q0), c) + Math.sin(T * 1.7) * 0.05 * st - run * 0.35, a = Math.sin(T * 1.1) * 0.1 * st; y.copy(U).multiplyScalar(Math.cos(th)).addScaledVector(F, Math.sin(th)).addScaledVector(X, a).normalize(); z.copy(F).multiplyScalar(-1).addScaledVector(U, c * 1.5); z.addScaledVector(y, -z.dot(y)).normalize(); this.basis('tail', o, x.crossVectors(y, z), y, z); }

      // ---------- cabeça ----------
      this.jerkT -= dt; if (this.jerkT < 0) { this.jerkT = G.rand.r(0.12, 1.6); this.jerk.set(G.rand.r(-1, 1), G.rand.r(-1, 1), G.rand.r(-1, 1)).multiplyScalar(0.1 * this.twitch * st); if (G.rand() < 0.22) this.tiltJ = G.rand.r(-0.55, 0.55) * this.twitch * st; }
      const want = V(); if (this.look && this.lookW > 0) want.subVectors(this.look, org).normalize().lerp(F, 1 - this.lookW); else want.copy(F).addScaledVector(U, -0.12);
      want.add(this.jerk).normalize(); { const dd = want.dot(F); if (dd < -0.2) { want.addScaledVector(F, -0.2 - dd).normalize(); } }
      this.headDir.lerp(want, 1 - Math.exp(-(this.still > 0.8 ? 4 : 9) * dt)).normalize();
      z.copy(this.headDir); y.copy(this.headUp || U).lerp(U, this.headUp ? 0 : 1).addScaledVector(z, -(this.headUp || U).dot(z)); if (y.lengthSq() < 0.02) y.copy(F).negate(); y.normalize();
      this.tj = damp(this.tj || 0, this.tiltJ || 0, 14, dt); Q.setFromAxisAngle(z, this.tilt + this.tj + (this.shake ? n1(4, T * 30) * this.shake * 0.5 : 0)); y.applyQuaternion(Q); x.crossVectors(y, z).normalize(); y.crossVectors(z, x);
      this.basis('head', org, x, y, z); this.pt('head', 0, 0.09, 0.2, this.headPos);
      const child = (n, par, ox, oy, oz, ex, ey, ez) => { const e = Q2.setFromEuler(new THREE.Euler(ex, ey, ez, 'YXZ')); const mm = this.m(n); mm.compose(t1.set(ox, oy, oz), e, t2.set(1, 1, 1)); mm.premultiply(this.m(par)); };
      const chat = this.tusk + Math.max(0, Math.sin(T * 23)) * 0.12 * this.twitch * st;
      child('jaw', 'head', 0, -0.012, 0.012, 0.08 + this.jaw * 0.85 + Math.sin(T * 1.9) * 0.03 * st, 0, Math.sin(T * 0.9) * 0.03); this.pt('jaw', 0, 0, 0.2, this.jawPos);
      for (const [s, k] of [['L', 1], ['R', -1]]) { child('tuskO' + s, 'head', k * 0.105, 0.012, 0.115, PI - 0.25 - chat * 0.45, 0, k * (-0.12 - chat * 0.75) * -1); child('tuskI' + s, 'jaw', k * 0.062, -0.045, 0.15, PI - 0.75 - chat * 0.3, 0, k * (0.25 + chat * 0.5)); }
      // antenas: arco para cima e para trás, com chicote
      for (const [s, k] of [['L', 1], ['R', -1]]) for (let i = 0; i < 10; i++) { const w = st * (0.03 + i * 0.008), nx = n1(k * 2 + 20, T * 1.3 - i * 0.22) * w * 2.2, nz = n1(k * 3 + 30, T * 1.1 - i * 0.2) * w * 2.2; if (!i) child('ant0' + s, 'head', k * 0.052, 0.2, 0.085, lerp(-0.12 - run * 0.5 - c * 0.35, -1.5, q0) + nx * (1 - q0 * 0.6), 0, k * lerp(-0.5, -0.12, q0) + nz); else child('ant' + i + s, 'ant' + (i - 1) + s, 0, 0.128, 0, (-0.1 - i * 0.022) * (1 - q0) + nx * (1 - q0 * 0.6), 0, k * (-0.11 - i * 0.022) * (1 - q0) + nz * (1 - q0 * 0.5)); }

      // ---------- pernas ----------
      for (const l of this.limbs.slice(0, 2)) {
        const F = FB, X = XB, s = l.s, sd = s > 0 ? 'L' : 'R', H = this.pt('pelvis', s * 0.16, 0.0, 0, V()), N = l.nrm, ball = (l.pl && l.pl.t >= 1 && H.distanceTo(l.pos) > 2 && (l.pl = null), V()).copy(l.pos).addScaledVector(N, 0.055 * S), f = V().copy(F).addScaledVector(X, s * lerp(0.3, 0.75, c)).addScaledVector(N, -F.dot(N) - s * lerp(0.3, 0.75, c) * X.dot(N)); if (f.lengthSq() < 0.05) f.copy(U).addScaledVector(N, -U.dot(N)); f.normalize();
        const q = lerp(0.72, 0.95, c) + clamp(l.lift * 1.6, 0, 0.5) + run * 0.12, hock = V().copy(ball).addScaledVector(N, Math.cos(q) * D.meta * S).addScaledVector(f, -Math.sin(q) * D.meta * S);
        const pole = V().copy(F).addScaledVector(X, s * lerp(lerp(0.42, 1.0, c), 0.25, q0)).addScaledVector(U, lerp(0.15, 1.35, c)), K = V(), E = V(); this.ik(H, hock, D.thigh * S, D.shin * S, pole, K, E, l);
        this.seg('thigh' + sd, H, K, pole); this.seg('shin' + sd, K, E, pole); this.seg('meta' + sd, E, ball, t4.copy(f)); const flap = l.lift * 1.8; Q.setFromAxisAngle(t5.crossVectors(N, f), flap); y.copy(N).applyQuaternion(Q); z.copy(f).applyQuaternion(Q); this.basis('foot' + sd, V().copy(ball).addScaledVector(t5.subVectors(E, hock), 0.15), x.crossVectors(y, z), y, z);
      }
      // ---------- braços ----------
      for (const k in this.hands) {
        const h = this.hands[k], { n, s } = h, sd = s > 0 ? 'L' : 'R', par = n === 'C' ? 'abd' : 'chest', A = n === 'A' ? this.pt(par, s * 0.27, 0.41, -0.02, V()) : n === 'B' ? this.pt(par, s * 0.19, 0.27, -0.11, V()) : this.pt(par, s * 0.1, 0.24, -0.03, V());
        const seed = (n.charCodeAt(0) - 60) * 2 + (s > 0 ? 0 : 1), nz = (f, a) => n1(seed, T * f) * a * st, tw = this.twitch * st; const tg = V(), pole = V(), hd = V(), dor = V(); let curl = 0.55 + nz(0.7, 0.3), spread = 0.12, stiff = 9;
        if (n === 'A') { this.pt('chest', s * lerp(0.31, 0.3, c) + nz(0.5, 0.05), lerp(0.02, 0.5, c) + n1(seed + 5, T * 0.6) * 0.06 * st, lerp(0.42, 0.3, c) + n1(seed + 9, T * 0.8) * 0.07 * st, tg); this.dir('chest', s * 1.1, lerp(-0.35, -0.2, c), lerp(-0.75, -0.6, c), pole); this.dir('chest', s * -0.35, lerp(-0.72, 0.4, c), lerp(0.55, 0.7, c), hd); this.dir('chest', s * 0.5, 0.45, 0.75, dor); if (c > 0.5) this.dir('chest', s * 0.6, 0.6, -0.4, dor); }
        else if (n === 'B') {
          const l = this.limbs[s > 0 ? 2 : 3]; this.body(s * (0.78 + nz(0.4, 0.06)), 1.0 + n1(seed + 4, T * 0.5) * 0.1 * st, 0.2 + run * -0.4 + n1(seed + 7, T * 0.45) * 0.1 * st, tg); pole.copy(X).multiplyScalar(s).addScaledVector(U, 0.75).addScaledVector(F, -0.55); hd.copy(U).negate().addScaledVector(X, -s * 0.12).addScaledVector(F, 0.25); dor.copy(X).multiplyScalar(s).addScaledVector(F, 0.3);
          if ((c > 0.02 || l.pw > 0.02) && l.init) { const w = Math.max(smooth(0.35, 0.85, c), l.pw); tg.lerp(t5.copy(l.pos).addScaledVector(l.nrm, 0.09 * S).addScaledVector(F, -0.1 * S), w); pole.lerp(t5.copy(U).multiplyScalar(1.3).addScaledVector(X, s * 0.9).addScaledVector(F, -0.2), w); hd.lerp(t5.copy(F).addScaledVector(X, s * 0.45).addScaledVector(l.nrm, -0.32), w); dor.lerp(l.nrm, w); curl = lerp(curl, 0.32, w); spread = lerp(spread, 0.34, w); if (w > 0.5) stiff = 60; }
        } else { this.body(s * lerp(lerp(0.62, 0.66, c), 0.34, q0) + nz(0.45, 0.07), lerp(lerp(0.98, 0.52, c), 1.02, q0) + n1(seed + 3, T * 0.55) * 0.09 * st, lerp(0.42, 0.22, c) + n1(seed + 8, T * 0.5) * 0.12 * st + (c > 0.5 ? Math.sin(T * 11 + s) * 0.1 * clamp(sp / 3) : 0), tg); pole.copy(X).multiplyScalar(s).addScaledVector(U, lerp(0.8, 1.5, c)).addScaledVector(F, -0.35); hd.copy(U).negate().addScaledVector(F, 0.45); dor.copy(X).multiplyScalar(s * 0.6).addScaledVector(F, 0.7); }
        if (rn > 0.02 || ga > 0.02) { const j = (q, a) => n1(seed + q, T * 13) * a, sn = Math.max(0, Math.sin(T * 8.5 + seed * 1.9));
          if (n === 'B' && rn > 0.02) { this.body(s * (0.86 + j(1, 0.08)), 1.72 + s * gs * 0.22 + j(2, 0.1), 0.42 - s * gs * 0.62, t5); tg.lerp(t5, rn); hd.lerp(t5.copy(U).multiplyScalar(0.45).addScaledVector(F, 0.9).addScaledVector(X, -s * 0.25), rn); dor.lerp(t5.copy(U).addScaledVector(F, -0.7).addScaledVector(X, s * 0.3), rn); curl = lerp(curl, 0.25 + sn * 0.5, rn); spread = lerp(spread, 0.42, rn); }
          else if (n === 'A') { const w = Math.max(rn, ga * 0.9); this.pt('chest', s * (0.24 + j(3, 0.05)), lerp(0.34, 0.62, ga) + j(4, 0.06), 0.62 + s * gs * 0.16 + sn * 0.12, t5); tg.lerp(t5, w); this.dir('chest', -s * 0.15, 0.35, 1, t5); hd.lerp(t5, w); this.dir('chest', s * 0.35, 0.9, -0.3, t5); dor.lerp(t5, w); curl = lerp(curl, 0.1 + sn * 0.95, w); spread = lerp(spread, 0.35, w); }
          else if (n === 'C') { const w = Math.max(rn, ga * 0.8); this.body(s * (0.74 + j(5, 0.08)), lerp(1.12, 0.7, ga) + j(6, 0.12), lerp(-0.3, 0.1, ga) + s * gs * 0.5 + Math.sin(T * 15 + s * 1.6) * 0.16 * ga, t5); tg.lerp(t5, w); hd.lerp(t5.copy(U).multiplyScalar(-0.5).addScaledVector(F, 0.4).addScaledVector(X, s * 0.7), w); curl = lerp(curl, 0.3 + sn * 0.5, w); } }
        if (q0 > 0.02) { if (n === 'A') { this.body(s * 0.24, 0.3 + n1(seed + 5, T * 0.6) * 0.05, 1.12 + n1(seed + 9, T * 0.8) * 0.08, t5); tg.lerp(t5, q0); pole.lerp(t5.copy(U).multiplyScalar(-1).addScaledVector(X, s * 0.3), q0); } else pole.lerp(t5.copy(U).multiplyScalar(n === 'B' ? 1 : 0.5).addScaledVector(X, s * 0.12).addScaledVector(F, n === 'B' ? -0.2 : -1), q0); if (n === 'C') { hd.lerp(t5.copy(U).addScaledVector(F, 0.5), q0); dor.lerp(t5.copy(F).negate(), q0); } } if (tw && Math.sin(T * 3.1 + seed * 2.4) > 0.93) { tg.addScaledVector(U, n1(seed, T * 22) * 0.1); curl += n1(seed + 2, T * 25) * 0.5; }
        const R0 = this.reach[k], R = R0 && n === 'B' ? { ...R0, w: R0.w * (1 - this.limbs[s > 0 ? 2 : 3].pw) } : R0; if (R && R.w > 0.001) { tg.lerp(R.pos, R.w); hd.normalize(); dor.normalize(); hd.lerp(R.dir || t5.subVectors(R.pos, A).normalize(), R.w); dor.lerp(R.dor || t5.copy(U).addScaledVector(F, -0.5), R.w); if (R.pole) pole.lerp(R.pole, R.w); curl = lerp(curl, R.curl ?? 0.2, R.w); spread = lerp(spread, R.spread ?? 0.3, R.w); stiff = lerp(stiff, R.stiff || 22, R.w); }
        if (!h.init) { h.pos.copy(tg); h.init = true; h.curl = curl; } h.pos.lerp(tg, 1 - Math.exp(-stiff * dt)).addScaledVector(this.vel, dt * (stiff < 40 ? 0.9 : 0)); h.curl = damp(h.curl, curl, 14, dt);
        const [l1, l2] = D[n], J = V(), E = V(); this.ik(A, h.pos, l1 * S, l2 * S, pole, J, E, h); if (n === 'B') { const l = this.limbs[s > 0 ? 2 : 3]; if (l.pl && l.pl.t >= 1 && E.distanceTo(h.pos) > 0.24) { l.pl = null; l.t = 1; } } /* esticou demais: solta */ this.seg('up' + n + sd, A, J, pole); this.seg('fo' + n + sd, J, E, pole);
        y.copy(hd).normalize(); { const fo = t5.subVectors(E, J).normalize(), dd = y.dot(fo); if (dd < 0.15) y.addScaledVector(fo, 0.15 - dd).normalize(); } z.copy(dor).addScaledVector(y, -dor.dot(y)); if (z.lengthSq() < 0.01) z.copy(pole).addScaledVector(y, -pole.dot(y)); z.normalize(); this.basis('hand' + n + sd, E, x.crossVectors(y, z), y, z);
        const kk = n === 'A' ? 1.05 : 1.2;
        for (let i = 0; i < 4; i++) { const th = i === 3, cu = h.curl + Math.sin(T * 2.3 + i * 1.7 + seed) * 0.12 * st; child('f' + n + i + sd, 'hand' + n + sd, s * (th ? 0.044 : (i - 1) * 0.034) * kk, (th ? 0.05 : 0.1) * kk, th ? -0.012 : 0.004, -cu * (th ? 0.7 : 0.85), 0, s * (th ? -0.75 - spread : -(i - 1) * (0.16 + spread))); child('c' + n + i + sd, 'f' + n + i + sd, 0, 0.1 * kk, 0, -cu * 1.05 - 0.1, 0, 0); }
      }
      this.skel.update();
    }
  }
  G.Rig = Rig;
}
