// QUITINA — bizarrices: mudas (cascas vazias do bicho), casulos com gente, e ninho subindo pelas paredes
'use strict';
{
  const Wd = G.world, M = G.map, V = G.V, { Kit, dec, BLD, DRY } = Wd, PI = Math.PI, r = G.rng(777), FL = [0.09, 0.02, 0.018];
  const K = (x, z, ry = 0, y) => new Kit(x, y ?? M.cellFloor(x, z), z, ry);
  Wd.husks = [];
  /* simplifica malha: junta vértices da mesma célula que olham para o mesmo lado e descarta triângulos que viram nada */
  const lod = (g, cell) => {
    const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, U = g.attributes.uv, n = P.count, map = new Map(), id = new Uint32Array(n), acc = []; const k = 1 / cell;
    for (let i = 0; i < n; i++) { const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), o = Math.abs(nx) > Math.abs(ny) && Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 0 : 1) : Math.abs(ny) > Math.abs(nz) ? (ny > 0 ? 2 : 3) : (nz > 0 ? 4 : 5), key = ((Math.floor(P.getX(i) * k) + 2048) * 4096 + Math.floor(P.getY(i) * k) + 2048) * 32768 + (Math.floor(P.getZ(i) * k) + 2048) * 8 + o; let q = map.get(key); if (q === undefined) { q = acc.length; map.set(key, q); acc.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); } id[i] = q; const a = acc[q]; a[0] += P.getX(i); a[1] += P.getY(i); a[2] += P.getZ(i); a[3] += nx; a[4] += ny; a[5] += nz; if (C) { a[6] += C.getX(i); a[7] += C.getY(i); a[8] += C.getZ(i); } a[9]++; }
    const m = acc.length, p = new Float32Array(m * 3), q = new Float32Array(m * 3), c = new Float32Array(m * 3), I = []; acc.forEach((a, i) => { const L = Math.hypot(a[3], a[4], a[5]) || 1; for (let j = 0; j < 3; j++) { p[i * 3 + j] = a[j] / a[9]; q[i * 3 + j] = a[3 + j] / L; c[i * 3 + j] = C ? a[6 + j] / a[9] : 1; } }); const ix = g.index, T = ix ? ix.count : n;
    for (let i = 0; i < T; i += 3) { const a = id[ix ? ix.getX(i) : i], b = id[ix ? ix.getX(i + 1) : i + 1], d = id[ix ? ix.getX(i + 2) : i + 2]; if (a !== b && b !== d && a !== d) I.push(a, b, d); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(q, 3)); o.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (U) o.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m * 2), 2)); o.setIndex(I); return o;
  };
  // x, z, giro, pose: 0 em pé espiando, 1 curvado, 2 agarrado na parede, 3 no teto
  const HUSKS = [[31.6, 27.35, -2.6, 0], [59.2, 41.9, 3.1, 0], [46.0, 7.9, -PI / 2, 3]];

  // parte 1: antes de assar a navegação e a luz
  Wd.weird = () => {
    const HG = lod(G.gore.hang, 0.036), NG = [0, 1, 2].map(i => lod(G.gore['nest' + i], 0.13));
    // casulos: gente enrolada, pendurada pelos pés, com a cabeça na altura da sua
    const cocoon = (x, z, y, ry) => {
      const c = M.cellCeil(x, z), q = K(x, z), top = c - 0.02; q.geo('gore', HG, 0, y, 0, 0, ry); const wrap = (y0, y1, rad, n, w) => { for (let k = 0; k < n; k++) { const pts = [], a0 = r() * 6.28, d = r.chance(0.5) ? 1 : -1, tw = r.r(2.5, 5); for (let i = 0; i <= 12; i++) { const t = i / 12, a = a0 + d * t * tw, e = rad * (0.75 + 0.35 * Math.sin(t * PI)) + r.r(-0.015, 0.015); pts.push([Math.cos(a) * e, y0 + (y1 - y0) * t, Math.sin(a) * e]); } q.tube('nest', FL, pts, pts.map((_, i) => w * (0.55 + 0.6 * Math.sin(i / 12 * PI))), 5); } };
      wrap(y + 0.45, y + 1.75, 0.2, 9, 0.034); wrap(y + 0.2, y + 1.0, 0.24, 4, 0.026); for (let k = 0; k < 3; k++) { const a = r() * 6.28, e = r.r(0.25, 0.8); q.tube('nest', FL, [[Math.cos(a) * 0.05, y + 1.6, Math.sin(a) * 0.05], [Math.cos(a) * e * 0.3, (y + 1.7 + top) / 2, Math.sin(a) * e * 0.3], [Math.cos(a) * e, top, Math.sin(a) * e]], [0.045, 0.022, 0.06], 6); }
      for (let k = 0; k < 4; k++) { const a = r() * 6.28; q.tube('nest', FL, [[Math.cos(a) * 0.1, y + 0.3, Math.sin(a) * 0.1], [Math.cos(a) * 0.16, y - 0.1, Math.sin(a) * 0.16], [Math.cos(a) * 0.12, y - r.r(0.25, 0.6), Math.sin(a) * 0.12]], [0.018, 0.01, 0.003], 5); }
      dec(4, 'f', x, M.cellFloor(x, z), z, r.r(1.1, 1.7), r() * 6, BLD);
    };
    for (const [x, z, y] of [[22.8, 27.3, 1.5], [49.6, 27.2, 1.45], [32.4, 9.1, 1.25], [15.9, 19.4, 1.4], [38.9, 17.8, 1.45], [35.2, 44.8, 1.3], [24.6, 17.8, 2.1]]) if (M.open(Math.floor(x), Math.floor(z))) cocoon(x, z, y, r() * 6);
    // ninho crescendo nos cantos: do ninho (contenção) para fora, cada vez mais ralo
    const grow = (n, x, y, z, rx, rz, s) => K(x, z, 0, 0).geo('nest', NG[n], 0, y, 0, rx, r() * 6, rz, s);
    for (const w of Wd.walls) { if (w.vis >= 100 || w.z > M.Z2) continue; const d = Math.hypot(w.x - 53, w.z - 17), p = 0.02 + 0.2 * Math.exp(-d / 11); if (!r.chance(p)) continue; const c = M.cellCeil(w.x + Wd.AX[w.ax][0] * 0.3, w.z + Wd.AX[w.ax][2] * 0.3), up = r.chance(0.6), n = Wd.AX[w.ax]; const X = w.x + n[0] * 0.06, Z = w.z + n[2] * 0.06; { let ok = true; for (const o of [-0.95, -0.5, 0, 0.5, 0.95]) for (const yy of up ? [c - 0.15] : [0.5, 1.4, 2.3]) if (!Wd.backed(w.ax, X + (n[2] ? o : 0), yy, Z + (n[0] ? o : 0))) ok = false; if (!ok) continue; } if (up && c < 4.2) grow(r.i(0, 2), X + n[0] * 0.25, c - 0.01, Z + n[2] * 0.25, PI, 0, r.r(0.45, 0.85)); else grow(r.i(0, 2), X, r.r(0.6, 2.2), Z, n[2] ? n[2] * PI / 2 : 0, n[0] ? -n[0] * PI / 2 : 0, r.r(0.4, 0.75)); for (let k = 0; k < 3; k++) { const a = r.r(-1.2, 1.2), b = r.r(-1.3, 1.1), y0 = r.r(0.8, 2.2), tx = n[2] ? 1 : 0, tz = n[0] ? 1 : 0; const f = (t, o) => [X + tx * a * t + n[0] * o, Math.max(0.05, y0 + b * t), Z + tz * a * t + n[2] * o]; if (M.open(Math.floor(X + tx * a + n[0] * 0.3), Math.floor(Z + tz * a + n[2] * 0.3)) && !M.open(Math.floor(X + tx * a - n[0] * 0.3), Math.floor(Z + tz * a - n[2] * 0.3))) { const q = K(w.x + n[0] * 0.3, w.z + n[2] * 0.3, 0, 0), o = q.o; q.tube('nest', FL, [f(0, 0.05), f(0.35, 0.02), f(0.7, 0.03), f(1, 0)].map(v => [v[0] - o[0], v[1], v[2] - o[2]]), [0.05, 0.035, 0.022, 0.006], 6); } } }
    for (const [x, z, , p] of HUSKS) if (p < 2) K(x, z).col(0.8, 0.8, 2.3, { solid: false });
  };

  // parte 2: depois que o corpo do bicho existe. Congela a pose em geometria comum
  Wd.mkHusks = (built) => {
    const rig = new G.Rig(built, G.M.chitin), P = built.geo.attributes.position, N = built.geo.attributes.normal, S = built.geo.attributes.skinIndex, C = built.geo.attributes.color; rig.probe = (o, d, m) => M.ray(o, d, m, true);
    HUSKS.forEach(([x, z, ry, pose], id) => {
      const f = V(Math.sin(ry), 0, Math.cos(ry)), up = V(0, 1, 0), pos = V(x, M.cellFloor(x, z), z); if (pose === 3) { pos.y = M.cellCeil(x, z); up.set(0, -1, 0); } if (pose === 2) { const c = [V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1)].map(d => M.ray(V(x, 1.9, z), d, 3, true)).filter(Boolean).sort((a, b) => a.d - b.d)[0]; if (!c) return; pos.copy(c.pos); up.copy(c.nrm); f.set(up.z, 0.35, -up.x).normalize(); }
      const jp = Wd.huskPose(rig, pose, id); rig.still = 1; rig.teleport(pos, up, f, pose >= 2 ? 1 : 0); jp(); for (let i = 0; i < 40; i++) rig.update(0.03);
      const n = P.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), v = V(), mats = rig.bones.map(b => b.matrixWorld), nm = mats.map(m => new THREE.Matrix3().setFromMatrix4(m));
      for (let i = 0; i < n; i++) { const b = S.getX(i); v.fromBufferAttribute(P, i).applyMatrix4(mats[b]); p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z; v.fromBufferAttribute(N, i).applyMatrix3(nm[b]).normalize(); q[i * 3] = v.x; q[i * 3 + 1] = v.y; q[i * 3 + 2] = v.z; }
      const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.BufferAttribute(p, 3)); g0.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g0.setAttribute('color', C); if (built.geo.index) g0.setIndex(built.geo.index); const g = lod(g0, 0.052); const m = new THREE.Mesh(g, G.M.husk); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; Wd.addDyn(m, Wd.visAt(x, z)); Wd.husks.push({ id, mesh: m, x, z, ry, pose, f: f.clone() });
    }); rig.skel.dispose && rig.skel.dispose();
  };
  // a mesma pose serve para a casca e para o bicho fingindo ser casca
  Wd.huskPose = (r0, pose, id) => { const s = G.rng(90 + id), v = { leanT: pose === 1 ? 0.85 : s.r(0.05, 0.3), crouchT: pose === 1 ? 0.75 : s.r(0, 0.25), jawT: s.pick([0.9, 0.5, 1.15]), tiltT: s.pick([-0.8, 0.6, -0.4, 0.9]), sideT: s.r(-0.2, 0.2), twistT: s.r(-0.35, 0.35), tuskT: 0.7 }; return () => { for (const k in v) { r0[k] = v[k]; const q = k.slice(0, -1); if (q in r0) r0[q] = v[k]; } r0.look = null; r0.headUp = null; r0.reach = {}; r0.twitch = 0; }; };
}
