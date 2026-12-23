// QUITINA — construção do cenário: paredes, mobília, luz assada, portas, armários e loot
'use strict';
{
  const M = G.map, { I, W, H, REG, R } = M, V = G.V, PI = Math.PI;
  const batches = new Map(), group = new THREE.Group(), visGroups = {}, r = G.rng(20260);
  const Wd = G.world = { group, visGroups, lamps: [], flick: [], inter: [], lockers: [], spots: [], walls: [], sparks: [], hums: [], notes: [], rads: [], seen: {} };
  const AX = { f: [0, 1, 0], c: [0, -1, 0], '+x': [1, 0, 0], '-x': [-1, 0, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] }, RY = { '+z': 0, '+x': PI / 2, '-z': PI, '-x': -PI / 2 };
  const push = (vis, mat, g) => { const k = vis + '|' + mat; if (!batches.has(k)) batches.set(k, []); batches.get(k).push(g); };
  const HOLES = Wd.HOLES = { ELEV: [65.62, 66.78, 25.77, 26.93], EL2: [62.62, 63.78, 72.77, 73.93] };
  const tint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  Wd.tint = tint;

  // caixa chanfrada com UV em metros
  const cbox = (w, h, d, b = 0.012) => {
    const P = [], N = [], U = [], X = [], hx = w / 2, hy = h / 2, hz = d / 2; b = Math.min(b, w * 0.3, h * 0.3, d * 0.3);
    const o1 = r(), o2 = r(), poly = (vs, uvf) => { const a = new THREE.Vector3(...vs[0]), n = new THREE.Vector3(...vs[1]).sub(a).cross(new THREE.Vector3(...vs[2]).sub(a)).normalize(), s = P.length / 3; for (const v of vs) { P.push(...v); N.push(n.x, n.y, n.z); const u = uvf(v); U.push(u[0] + o1, u[1] + o2); } for (let i = 2; i < vs.length; i++) X.push(s, s + i - 1, s + i); };
    const x = hx - b, y = hy - b, z = hz - b, xy = v => [v[0], v[1]], zy = v => [v[2], v[1]], xz = v => [v[0], v[2]];
    poly([[-x, -y, hz], [x, -y, hz], [x, y, hz], [-x, y, hz]], xy); poly([[x, -y, -hz], [-x, -y, -hz], [-x, y, -hz], [x, y, -hz]], xy);
    poly([[hx, -y, z], [hx, -y, -z], [hx, y, -z], [hx, y, z]], zy); poly([[-hx, -y, -z], [-hx, -y, z], [-hx, y, z], [-hx, y, -z]], zy);
    poly([[-x, hy, z], [x, hy, z], [x, hy, -z], [-x, hy, -z]], xz); poly([[-x, -hy, -z], [x, -hy, -z], [x, -hy, z], [-x, -hy, z]], xz);
    if (b > 0.002) for (const s of [1, -1]) for (const t of [1, -1]) {
      const f = s * t > 0, q = (v, u) => poly(f ? v : v.slice().reverse(), u);
      q([[s * hx, t * y, z], [s * hx, t * y, -z], [s * x, t * hy, -z], [s * x, t * hy, z]], zy); q([[-x, s * y, t * hz], [-x, s * hy, t * z], [x, s * hy, t * z], [x, s * y, t * hz]].reverse(), xy); q([[s * hx, -y, t * z], [s * hx, y, t * z], [s * x, y, t * hz], [s * x, -y, t * hz]], zy);
      for (const e of [1, -1]) { const g = s * t * e > 0, v = [[s * hx, t * y, e * z], [s * x, t * hy, e * z], [s * x, t * y, e * hz]]; poly(g ? v : v.reverse(), xy); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); g.setIndex(X); return g;
  };
  Wd.cbox = cbox;
  const mtx = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1));
  const visAt = (x, z) => M.open(Math.floor(x), Math.floor(z)) ? M.vis[I(Math.floor(x), Math.floor(z))] : -1;

  // "kit" de montagem: tudo relativo a uma origem girada
  class Kit {
    constructor(x, y, z, ry = 0, vis) { this.o = [x, y, z]; this.ry = ry; this.m = mtx(x, y, z, 0, ry, 0); this.vis = vis ?? visAt(x, z); this.out = null; }
    put(mat, g, c) { if (c) tint(g, c); g.applyMatrix4(this.m); if (this.out) this.out.push([mat, g]); else push(this.vis, mat, g); return this; }
    box(mat, c, w, h, d, x = 0, y = 0, z = 0, o = {}) { const g = cbox(w, h, d, o.b); g.applyMatrix4(mtx(x, y + h / 2, z, o.rx, o.ry, o.rz)); return this.put(mat, g, c); }
    cyl(mat, c, r0, r1, h, x = 0, y = 0, z = 0, o = {}) { const g = new THREE.CylinderGeometry(r1, r0, h, o.s || 14, 1, !!o.open), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(1, Math.round(r0 * 6.3)), u.getY(i) * h); g.applyMatrix4(mtx(x, y + (o.c ? 0 : h / 2), z, o.rx, o.ry, o.rz)); return this.put(mat, g, c); }
    sph(mat, c, rr, x, y, z, sc = [1, 1, 1], o = {}) { const g = new THREE.SphereGeometry(rr, o.s || 14, o.t || 10); g.scale(...sc); g.translate(x, y, z); return this.put(mat, g, c); }
    tube(mat, c, pts, rad, s = 6) { return this.put(mat, G.tube(pts, rad, c, s)); }
    geo(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc = 1) { const q = g.clone(); if (sc !== 1) q.scale(sc, sc, sc); q.applyMatrix4(mtx(x, y, z, rx, ry, rz)); q.applyMatrix4(this.m); push(this.vis, mat, q); return this; }
    p(x, y, z) { return V(x, y, z).applyMatrix4(this.m); }
    col(w, d, h, o = {}) { const y0 = o.y0 || 0, c = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => this.p(a + (o.x || 0), 0, b + (o.z || 0))); return M.addCol({ x0: Math.min(...c.map(v => v.x)), x1: Math.max(...c.map(v => v.x)), z0: Math.min(...c.map(v => v.z)), z1: Math.max(...c.map(v => v.z)), y0: this.o[1] + y0, y1: this.o[1] + y0 + h, climb: !!o.climb, solid: o.solid ?? (h > 1.5), soft: !!o.soft }); }
    spot(x, y, z, kind = 'any') { const p = this.p(x, y, z); Wd.spots.push({ p, kind, vis: this.vis, reg: M.reg[I(Math.floor(this.o[0]), Math.floor(this.o[2]))] }); return this; }
  }
  Wd.Kit = Kit;
  // origem encostada na parede: eixo = normal da parede
  const onWall = (ax, w, a, y = 0) => { const n = AX[ax]; return n[0] ? new Kit(w, y, a, RY[ax], visAt(w + n[0] * 0.3, a)) : new Kit(a, y, w, RY[ax], visAt(a, w + n[2] * 0.3)); };

  // ---------- decalques e placas ----------
  const BLD = [0.105, 0.0035, 0.003], DRY = [0.045, 0.006, 0.004], GOO = [0.10, 0.19, 0.015], SOOT = [0.012, 0.011, 0.010];
  const quad = (ax, x, y, z, w, h, rot, uv, c, mat, off) => {
    const n = new THREE.Vector3(...AX[ax]), g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, uv[0] + (uv[2] - uv[0]) * u.getX(i), uv[1] + (uv[3] - uv[1]) * u.getY(i));
    g.rotateZ(rot); const up = Math.abs(n.y) > 0.5 ? new THREE.Vector3(0, 0, -n.y) : new THREE.Vector3(0, 1, 0), xx = new THREE.Vector3().crossVectors(up, n); g.applyMatrix4(new THREE.Matrix4().makeBasis(xx, up, n).setPosition(x + n.x * off, y + n.y * off, z + n.z * off)); push(visAt(x + n.x * 0.2, z + n.z * 0.2), mat, tint(g, c));
  };
  // tem superfície atrás deste ponto? (quina, vão de porta e janela contam como vazio)
  const backed = Wd.backed = (ax, x, y, z) => { const n = AX[ax], X = x - n[0] * 0.12, Z = z - n[2] * 0.12, i = Math.floor(X), k = Math.floor(Z); if (ax === 'f' || ax === 'c') { if (!M.open(i, k)) return true; const h = ax === 'f' ? M.floor[I(i, k)] : M.ceil[I(i, k)]; return Math.abs(h - y) < 0.06; } if (!M.open(i, k)) return true; const j = I(i, k); return y < M.floor[j] || y > M.ceil[j]; };
  // sangue não fica pendurado no ar: desliza, encolhe ou some
  const fit = (ax, x, y, z, w, h, rot) => {
    if ((ax === 'f' || ax === 'c') && !backed(ax, x, y, z)) return [x, z, 1]; const n = AX[ax], fl = ax === 'f' || ax === 'c', tx = fl || n[2] ? 1 : 0, tz = !fl && n[0] ? 1 : 0, co = Math.cos(rot), si = Math.sin(rot);
    const ok = (X, Z, q) => { if (!M.open(Math.floor(X + n[0] * 0.1), Math.floor(Z + n[2] * 0.1))) return false; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const u = a / 2 * w * q * 0.42, v = b / 2 * h * q * 0.42, p = u * co - v * si, t = u * si + v * co; if (!(fl ? backed(ax, X + p, y, Z - t) : backed(ax, X + tx * p, y + t, Z + tz * p))) return false; } return true; };
    for (const q of [1, 0.75, 0.55]) for (const o of [0, 0.15, -0.15, 0.35, -0.35, 0.6, -0.6]) { if (ok(x + tx * o, z + tz * o, q)) return [x + tx * o, z + tz * o, q]; } return null;
  };
  Wd.fit = fit; const dec = Wd.dec = (k, ax, x, y, z, s, rot = 0, c = BLD, mat = 'decal', asp = 1) => { const ft = fit(ax, x, y, z, s * asp, s, rot); if (!ft) { r(); return; } [x, z] = ft; s *= ft[2]; const u = (k % 4) / 4, v = 1 - (Math.floor(k / 4) + 1) / 4, e = 0.002; quad(ax, x, y, z, s * asp, s, rot, [u + e, v + e, u + 0.25 - e, v + 0.25 - e], c, mat, 0.004 + r() * 0.006); };
  const sign = (n, ax, x, y, z, w, c = [1, 1, 1]) => { const q = G.T.sign.R[n]; quad(ax, x, y, z, w, w / q.asp, 0, [q.u0, q.v0, q.u1, q.v1], c, 'sign', n[0] === 'b' ? 0.012 : 0.02); };
  const sign2 = Wd.sign2 = (n, ax, x, y, z, w, c = [1, 1, 1]) => { const q = G.T.sign2.R[n]; quad(ax, x, y, z, w, w / q.asp, 0, [q.u0, q.v0, q.u1, q.v1], c, 'sign2', n[1] === '_' ? 0.012 : 0.02); }; void sign2;
  // trilha de sangue arrastado pelos pontos
  const trail = (pts, w, c = BLD) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / (w * 1.6))); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; const x = ax + (bx - ax) * t, z = az + (bz - az) * t; dec(5, 'f', x, M.cellFloor(x, z), z, w, Math.atan2(-(bz - az), bx - ax), c, 'decal', L / n / w * 1.04); } } };

  // ---------- estrutura ----------
  const structure = () => {
    const face = (vis, mat, p, n, uv, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([...n, ...n, ...n, ...n]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); push(vis, mat, tint(g, c)); };
    const wallQ = (vis, x, z, ax, y0, y1, rg) => {
      if (y1 - y0 < 0.01) return; const n = AX[ax], tall = rg.wall === 'wall' || rg.wall === 'ceram', lim = rg.wall === 'ceram' ? 2.4 : 3.0;
      const seg = (a, b, mat) => { if (b - a < 0.005) return; const s = G.T[mat].size; let p0, p1, u0; if (n[0]) { const X = n[0] > 0 ? x : x + 1; p0 = n[0] > 0 ? [X, z + 1] : [X, z]; p1 = n[0] > 0 ? [X, z] : [X, z + 1]; u0 = n[0] > 0 ? -(z + 1) : z; } else { const Z = n[2] > 0 ? z : z + 1; p0 = n[2] > 0 ? [x, Z] : [x + 1, Z]; p1 = n[2] > 0 ? [x + 1, Z] : [x, Z]; u0 = n[2] > 0 ? x : -(x + 1); } face(vis, mat, [p0[0], a, p0[1], p1[0], a, p1[1], p1[0], b, p1[1], p0[0], b, p0[1]], n, [u0 / s, a / s, (u0 + 1) / s, a / s, (u0 + 1) / s, b / s, u0 / s, b / s], rg.tint); };
      if (tall && y0 < lim) { seg(y0, Math.min(y1, lim), rg.wall); seg(Math.max(lim, y0), y1, 'conc'); } else seg(y0, y1, rg.wall === 'metal' ? 'metal' : rg.wall === 'rust' ? 'rust' : 'conc');
      if (y1 - y0 > 2) Wd.walls.push({ x: n[0] ? (n[0] > 0 ? x : x + 1) : x + 0.5, z: n[2] ? (n[2] > 0 ? z : z + 1) : z + 0.5, ax, vis, reg: rg.id, h: y1 });
    };
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const i = I(x, z); if (M.reg[i] < 0) continue; const vis = M.vis[i], pass = vis >= 100, rg = REG[M.reg[i]], f = M.floor[i], c = M.ceil[i], fm = f < -0.5 ? 'conc' : pass && f > 0.5 ? 'metal' : rg.floor, cm = pass ? 'metal' : rg.ceil, sf = G.T[fm].size, sc = G.T[cm].size, tf = pass ? [0.3, 0.31, 0.3] : rg.tint;
      face(vis, fm, [x, f, z + 1, x + 1, f, z + 1, x + 1, f, z, x, f, z], [0, 1, 0], [x / sf, -(z + 1) / sf, (x + 1) / sf, -(z + 1) / sf, (x + 1) / sf, -z / sf, x / sf, -z / sf], fm === 'metal' ? [0.3, 0.31, 0.3] : rg.tint);
      const teto = (a, b, d, e) => { if (d - a > 1e-3 && e - b > 1e-3) face(vis, cm, [a, c, b, d, c, b, d, c, e, a, c, e], [0, -1, 0], [a / sc, b / sc, d / sc, b / sc, d / sc, e / sc, a / sc, e / sc], cm === 'metal' ? [0.3, 0.31, 0.3] : tf); };
      const ho = HOLES[rg.name]; if (!ho || ho[0] >= x + 1 || ho[1] <= x || ho[2] >= z + 1 || ho[3] <= z) teto(x, z, x + 1, z + 1); else { const a = Math.max(x, ho[0]), d = Math.min(x + 1, ho[1]), b = Math.max(z, ho[2]), e = Math.min(z + 1, ho[3]); teto(x, z, a, z + 1); teto(d, z, x + 1, z + 1); teto(a, z, d, b); teto(a, e, d, z + 1); } // teto dos elevadores tem um buraco de verdade
      for (const [dx, dz, ax] of [[-1, 0, '+x'], [1, 0, '-x'], [0, -1, '+z'], [0, 1, '-z']]) {
        const X = x + dx, Z = z + dz, rq = pass ? { ...rg, wall: 'metal', tint: [0.3, 0.31, 0.3] } : rg; if (!M.open(X, Z)) { wallQ(vis, x, z, ax, f, c, rq); continue; } const j = I(X, Z); if (M.floor[j] > f) wallQ(vis, x, z, ax, f, M.floor[j], rq); if (M.ceil[j] < c) wallQ(vis, x, z, ax, M.ceil[j], c, rq);
      }
    }
  };

  // ---------- luminárias ----------
  // st: on | flick | dead ; k: tube | emerg | glow (sem objeto) ; pw: acende quando a energia volta
  const lamp = (x, z, o = {}) => { const y = o.y ?? M.cellCeil(x, z) - 0.12, L = { x, y, z, c: o.c || [0.78, 1, 0.86], i: o.i ?? 2.4, r: o.r || 8.5, st: o.st || 'on', k: o.k || 'tube', pw: o.pw ?? true, dirX: o.dirX, vis: visAt(x, z), lvl: 1 }; Wd.lamps.push(L); return L; };
  const lampGeo = (from = 0) => {
    for (const L of Wd.lamps.slice(from)) {
      if (L.k === 'glow') continue; const bright = L.c.map(c => c * 4.2), off = [0.10, 0.105, 0.10];
      if (L.k === 'tube') {
        const K = new Kit(L.x, L.y, L.z, L.dirX ? 0 : PI / 2, L.vis), tilt = L.st === 'on' ? 0 : r.chance(0.4) ? r.r(0.12, 0.42) : 0; const dy = tilt ? -0.62 * Math.sin(tilt) : 0;
        K.box('metal', [0.42, 0.43, 0.4], 1.36, 0.075, 0.26, 0, 0.03 + dy, 0, { rz: tilt, b: 0.015 }); if (tilt) K.tube('dull', [0.03, 0.03, 0.03], [[-0.55, 0.12, 0], [-0.6, 0.0 + dy * 1.6, 0.05], [-0.62, dy * 2, 0]], 0.008);
        const mk = (out) => { for (const s of [-0.062, 0.062]) { const g = new THREE.CylinderGeometry(0.018, 0.018, 1.22, 8); g.applyMatrix4(mtx(0, 0.015 + dy, s, 0, 0, PI / 2 + tilt)); g.applyMatrix4(K.m); out(g); } };
        if (L.st === 'on') mk(g => push(L.vis, 'lamp', tint(g, bright))); else if (L.st === 'dead') { mk(g => push(L.vis, 'dull', tint(g, off))); if (L.pw) mk(g => { g.scale(1, 1, 1); push(L.vis, 'lampPw', tint(g, bright.map(v => v * 0.55))); }); } else { const gs = []; mk(g => gs.push(tint(g, bright))); L.mesh = new THREE.Mesh(G.merge(gs), G.patch(new THREE.MeshBasicMaterial({ vertexColors: true }), { emisPow: true, key: 'lamp' })); L.gvis = L.vis; Wd.flick.push(L); }
      } else { // emergência: bloco na parede com cúpula
        const K = new Kit(L.x, L.y, L.z, L.ry || 0, L.vis); K.box('metal', [0.08, 0.08, 0.085], 0.3, 0.16, 0.1, 0, -0.08, -0.02); K.box(L.st === 'dead' ? 'lampPw' : 'lamp', L.c.map(c => c * 4.5), 0.2, 0.08, 0.05, 0, -0.04, 0.05, { b: 0.02 });
      }
    }
  };

  /* assa a grade de luz: por lâmpada, com oclusão por raio na planta. A = sem energia; B = energia ligada */
  const bake = () => {
    const S = 4, w = W * S, h = H * S, n = w * h, A = new Float32Array(n * 3), B = new Float32Array(n * 3), D = new Float32Array(n * 3), op = (x, z) => M.open(Math.floor(x), Math.floor(z));
    const clear = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), k = Math.ceil(L / 0.4); for (let i = 1; i < k; i++) { const t = i / k; const X = Math.floor(x0 + (x1 - x0) * t), Z = Math.floor(z0 + (z1 - z0) * t); if (!M.open(X, Z) || (M.doorAt[I(X, Z)] >= 0 && M.doors[M.doorAt[I(X, Z)]].open < 0.5) || M.duct[I(X, Z)] || (Z === 90 && M.glassAt[I(X, Z)])) return false; } return true; };
    for (const L of Wd.lamps) {
      const inA = L.st === 'on' ? 1 : L.st === 'flick' ? 0.12 : 0, inB = L.st === 'dead' ? (L.pw ? 0.5 : 0) : L.offB ? 0 : inA; if (!inA && !inB) continue;
      const r0 = L.r, hh = Math.max(L.y * 0.62, 0.8), jit = [[0.22, 0.1], [-0.2, 0.18], [0.05, -0.24]];
      for (let z = Math.max(0, Math.floor((L.z - r0) * S)); z < Math.min(h, (L.z + r0) * S); z++) for (let x = Math.max(0, Math.floor((L.x - r0) * S)); x < Math.min(w, (L.x + r0) * S); x++) {
        const px = (x + 0.5) / S, pz = (z + 0.5) / S; if (!op(px, pz)) continue; const dx = L.x - px, dz = L.z - pz, d2 = dx * dx + dz * dz; if (d2 > r0 * r0) continue;
        let v = 0; for (const [a, b] of jit) if (clear(px, pz, L.x + a, L.z + b)) v++; if (!v) continue; const fall = Math.pow(1 - d2 / (r0 * r0), 2), e = L.i * (v / 3) * fall / (d2 + hh * hh) * 0.8, i = (x + z * w) * 3, len = Math.sqrt(d2 + hh * hh), lum = e * Math.max(inA, inB);
        for (let k = 0; k < 3; k++) { A[i + k] += L.c[k] * e * inA; B[i + k] += L.c[k] * e * inB; } D[i] += dx / len * lum; D[i + 1] += hh / len * (L.y < 1.6 ? 0.2 : 1) * lum; D[i + 2] += dz / len * lum;
      }
    }
    // preenche dentro das paredes e suaviza (rebatida difusa)
    const valid = new Uint8Array(n); for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) valid[x + z * w] = op((x + 0.5) / S, (z + 0.5) / S) ? 1 : 0;
    const blur = (F, rad, mix) => { const O = new Float32Array(F.length); for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { let s = 0; const o = [0, 0, 0]; for (let b = -rad; b <= rad; b++) for (let a = -rad; a <= rad; a++) { const X = x + a, Z = z + b; if (X < 0 || Z < 0 || X >= w || Z >= h || !valid[X + Z * w]) continue; const i = (X + Z * w) * 3; o[0] += F[i]; o[1] += F[i + 1]; o[2] += F[i + 2]; s++; } const i = (x + z * w) * 3; for (let k = 0; k < 3; k++) { const v = s ? o[k] / s : 0; O[i + k] = valid[x + z * w] ? F[i + k] * (1 - mix) + v * mix : v; } } return O; };
    const A2 = blur(blur(A, 1, 0.6), 2, 0.35), B2 = blur(blur(B, 1, 0.6), 2, 0.35);
    // oclusão: distância de parede e de móveis
    const ao = new Float32Array(n).fill(1); for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const px = (x + 0.5) / S, pz = (z + 0.5) / S; if (!valid[x + z * w]) { ao[x + z * w] = 0.42; continue; } let d = 1; for (const q of [0.15, 0.4, 0.7]) for (let k = 0; k < 8; k++) if (!op(px + Math.cos(k * 0.785) * q, pz + Math.sin(k * 0.785) * q)) d = Math.min(d, q + 0.12); ao[x + z * w] = 0.42 + 0.58 * d; }
    for (const c of M.cols) { if (c.y0 > 0.8) continue; for (let z = Math.floor((c.z0 - 0.4) * S); z <= (c.z1 + 0.4) * S; z++) for (let x = Math.floor((c.x0 - 0.4) * S); x <= (c.x1 + 0.4) * S; x++) { if (x < 0 || z < 0 || x >= w || z >= h) continue; const px = (x + 0.5) / S, pz = (z + 0.5) / S, d = Math.hypot(Math.max(c.x0 - px, 0, px - c.x1), Math.max(c.z0 - pz, 0, pz - c.z1)); ao[x + z * w] *= 0.38 + 0.62 * Math.min(d / 0.4, 1); } }
    const hf = THREE.DataUtils.toHalfFloat, mk = (F, al) => { const a = new Uint16Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) a[i * 4 + k] = hf(Math.min(F[i * 3 + k], 60)); a[i * 4 + 3] = hf(al ? al[i] : 1); } const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    const Dn = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const l = Math.hypot(D[i * 3], D[i * 3 + 1], D[i * 3 + 2]); const lum = Math.max(A2[i * 3] + A2[i * 3 + 1] + A2[i * 3 + 2], B2[i * 3] + B2[i * 3 + 1] + B2[i * 3 + 2], 1e-4) / 2.4; for (let k = 0; k < 3; k++) Dn[i * 3 + k] = l > 1e-5 ? D[i * 3 + k] / l * Math.min(1, l / lum + 0.35) : k === 1 ? 0.6 : 0; }
    G.U.uLGA.value = mk(A2, ao); G.U.uLGB.value = mk(B2, ao); G.U.uLD.value = mk(blur(Dn, 1, 0.6)); G.U.uMapInv.value.set(1 / W, 1 / H); Wd.grid = { A: A2, B: B2, S, w };
  };
  // luminosidade num ponto (a IA e o "olho" usam)
  Wd.lightAt = (x, z) => { const g = Wd.grid; if (!g) return 0; const i = (Math.floor(x * g.S) + Math.floor(z * g.S) * g.w) * 3, m = G.U.uMix.value; const f = (F) => (F[i] + F[i + 1] + F[i + 2]) / 3; return ((f(g.A) || 0) * (1 - m) + (f(g.B) || 0) * m) * G.U.uPow.value; };

  /* visibilidade por região: leque de raios na planta */
  Wd.updateVis = (cam, dt) => {
    const f = V(0, 0, -1).applyQuaternion(cam.quaternion), a0 = Math.atan2(f.x, f.z), pitch = Math.abs(f.y), half = Math.min(PI, (Math.atan(Math.tan(cam.fov * PI / 360) * cam.aspect) + 0.12) / Math.max(0.25, 1 - pitch * 0.85)), n = 200, sn = Wd.seen, mark = (v) => { sn[v] = 0.5; };
    for (const k in sn) sn[k] -= dt; const cx = cam.position.x, cz = cam.position.z; if (M.open(Math.floor(cx), Math.floor(cz))) mark(M.vis[I(Math.floor(cx), Math.floor(cz))]);
    for (let q = 0; q < n; q++) {
      const a = a0 - half + (q / (n - 1)) * half * 2, dx = Math.sin(a), dz = Math.cos(a); let x = Math.floor(cx), z = Math.floor(cz); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = 1 / Math.max(Math.abs(dx), 1e-9), iz = 1 / Math.max(Math.abs(dz), 1e-9); let tx = (dx > 0 ? x + 1 - cx : cx - x) * ix, tz = (dz > 0 ? z + 1 - cz : cz - z) * iz;
      for (let k = 0; k < 90; k++) { if (tx < tz) { x += sx; tx += ix; } else { z += sz; tz += iz; } if (!M.open(x, z)) break; const i = I(x, z); mark(M.vis[i]); if (M.doorAt[i] >= 0 && M.doors[M.doorAt[i]].open < 0.04) break; }
    }
    for (const k in visGroups) visGroups[k].visible = sn[k] > 0;
  };

  const finalize = () => {
    const cast = new Set(['wall', 'conc', 'ceram', 'tile', 'plate', 'ceil', 'metal', 'dull', 'rust', 'gore', 'flesh', 'goo', 'tankS']);
    for (const [k, list] of batches) { const [vis, mat] = k.split('|'); if (vis === '-1') { console.warn('peça fora do mapa', mat, list.length); continue; } if (!visGroups[vis]) { visGroups[vis] = new THREE.Group(); group.add(visGroups[vis]); } const m = new THREE.Mesh(G.merge(list), mat === 'lampPw' ? G.M.lamp : G.M[mat]); m.castShadow = cast.has(mat); m.receiveShadow = mat !== 'lamp' && mat !== 'glow' && mat !== 'screen' && mat !== 'lampPw'; m.matrixAutoUpdate = false; if (mat === 'stain') m.renderOrder = 1; if (mat === 'decal') m.renderOrder = 2; if (mat === 'sign' || mat === 'sign2') m.renderOrder = 3; if (mat === 'glass') m.renderOrder = 5; if (mat === 'lampPw') { m.visible = false; (Wd.pwMeshes = Wd.pwMeshes || []).push(m); } visGroups[vis].add(m); }
    batches.clear(); for (const L of Wd.flick) (visGroups[L.gvis] || group).add(L.mesh);
  };
  /* junta as peças de um kit solto (objeto dinâmico) num Group */
  Wd.dyn = (fn) => { const K = new Kit(0, 0, 0, 0, 0); K.out = []; fn(K); const by = {}; for (const [m, g] of K.out) (by[m] = by[m] || []).push(g); const o = new THREE.Group(); for (const m in by) { const q = new THREE.Mesh(G.merge(by[m]), G.M[m]); q.castShadow = !['glass', 'glow', 'lamp', 'screen'].includes(m); q.receiveShadow = true; o.add(q); } return o; };
  Wd.addDyn = (o, vis) => { if (!visGroups[vis]) { visGroups[vis] = new THREE.Group(); group.add(visGroups[vis]); } visGroups[vis].add(o); return o; };
  Object.assign(Wd, { push, onWall, quad, sign, trail, lamp, BLD, DRY, GOO, SOOT, structure, lampGeo, bake, finalize, visAt, r, mtx, RY, AX });
}
