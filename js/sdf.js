// QUITINA — escultor: campos de distância (SDF) + surface nets, espinhos, placas de carapaça
'use strict';
{
  const { clamp } = G;
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

  class Sdf {
    constructor(o = {}) { this.p = []; this.mirror = !!o.mirror; this.disp = o.disp || null; this.col = o.col || [1, 1, 1]; }
    // elipsoide
    ell(c, r, o = {}) { return this._add('e', { c, r, o }); }
    // cápsula cônica de a até b
    cap(a, b, ra, rb = ra, o = {}) { return this._add('c', { a, b, ra, rb, o }); }
    // caixa arredondada
    box(c, h, rad, o = {}) { return this._add('b', { c, r: h, rad, o }); }
    // corrente de cápsulas
    chain(pts, rs, o = {}) { for (let i = 0; i < pts.length - 1; i++) this.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], o); return this; }
    _add(t, d) {
      const o = d.o; d.t = t; d.k = o.k ?? 0.05; d.op = o.op || 'u'; d.col = o.col || this.col;
      if (o.rot) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)).elements; d.m = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]; }
      this.p.push(d); return this;
    }
    dp(d, x, y, z) {
      if (d.t === 'c') {
        const a = d.a, b = d.b, bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
        const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9));
        return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (d.ra + (d.rb - d.ra) * h);
      }
      let px = x - d.c[0], py = y - d.c[1], pz = z - d.c[2];
      if (d.m) { const m = d.m, qx = m[0] * px + m[1] * py + m[2] * pz, qy = m[3] * px + m[4] * py + m[5] * pz, qz = m[6] * px + m[7] * py + m[8] * pz; px = qx; py = qy; pz = qz; }
      const r = d.r;
      if (d.t === 'e') {
        const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]), k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
        return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
      }
      const qx = Math.abs(px) - r[0] + d.rad, qy = Math.abs(py) - r[1] + d.rad, qz = Math.abs(pz) - r[2] + d.rad;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - d.rad;
    }
    base(x, y, z) {
      if (this.mirror) x = Math.abs(x);
      let v = 1e3;
      for (const d of this.act || this.p) {
        const q = this.dp(d, x, y, z);
        if (d.op === 'u') v = v > 1e2 ? q : smin(v, q, d.k);
        else if (d.op === 's') v = -smin(-v, q, d.k);
        else v = Math.max(v, q);
      }
      return v;
    }
    eval(x, y, z) { const v = this.base(x, y, z); return this.disp && Math.abs(v) < 0.15 ? v + this.disp(x, y, z) : v; }
    colorAt(x, y, z) {
      if (this.mirror) x = Math.abs(x);
      let w = 0, r = 0, g = 0, b = 0;
      for (const d of this.act || this.p) {
        const q = this.dp(d, x, y, z), ww = d.op === 's' ? Math.exp(-Math.abs(q) * 220) * 6 * (d.o.col ? 1 : 0) : d.op === 'u' ? Math.exp(-Math.max(q, -0.01) * 90) : 0;
        w += ww; r += d.col[0] * ww; g += d.col[1] * ww; b += d.col[2] * ww;
      }
      w = w || 1; return [r / w, g / w, b / w];
    }
    bounds(pad) {
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const d of this.p) {
        if (d.op !== 'u') continue;
        const add = (c, r) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c[i] - r); hi[i] = Math.max(hi[i], c[i] + r); } };
        if (d.t === 'c') { add(d.a, d.ra); add(d.b, d.rb); } else add(d.c, d.t === 'b' ? Math.hypot(...d.r) : Math.max(...d.r));
      }
      if (this.mirror) { const m = Math.max(Math.abs(lo[0]), Math.abs(hi[0])); lo[0] = -m; hi[0] = m; }
      return [lo.map(v => v - pad), hi.map(v => v + pad)];
    }
    /* transforma o campo em malha. o: {res, color(p,n,ao,base)->[r,g,b], uv} */
    mesh(o = {}) {
      const res = o.res || 0.02, [lo, hi] = o.bounds || this.bounds(res * 3);
      const nx = Math.ceil((hi[0] - lo[0]) / res) + 1, ny = Math.ceil((hi[1] - lo[1]) / res) + 1, nz = Math.ceil((hi[2] - lo[2]) / res) + 1;
      const F = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), B = 4, acts = new Map(), pad = (o.ao || 0.06) * 1.2, key = (i, j, k) => (i >> 2) + 512 * ((j >> 2) + 512 * (k >> 2)), vk = [];
      for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
        // só as primitivas que alcançam este bloco entram na conta
        const bx = lo[0] + (i + B / 2) * res, by = lo[1] + (j + B / 2) * res, bz = lo[2] + (k + B / 2) * res, R = res * B * 0.9, ax = this.mirror ? Math.abs(bx) : bx, act = []; let mn = 1e9; const ds = this.p.map(d => { const q = this.dp(d, ax, by, bz); if (d.op === 'u' && q < mn) mn = q; return q; });
        this.p.forEach((d, q) => { if (d.op === 'u' ? ds[q] < mn + 2 * R + d.k * 1.5 + pad : ds[q] < 2 * R + d.k + pad) act.push(d); }); this.act = act; acts.set(key(i, j, k), act);
        const c = this.eval(bx, by, bz);
        const skip = Math.abs(c) > res * B * 1.9 + 0.012;
        for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) for (let ii = i; ii < Math.min(i + B, nx); ii++)
          F[at(ii, jj, kk)] = skip ? c : this.eval(lo[0] + ii * res, lo[1] + jj * res, lo[2] + kk * res);
      }
      const id = new Int32Array(F.length).fill(-1), pos = [], ind = [];
      const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
      for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        let m = 0; for (let c = 0; c < 8; c++) { v[c] = F[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
        if (m === 0 || m === 255) continue;
        let x = 0, y = 0, z = 0, n = 0;
        for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
        id[at(i, j, k)] = pos.length / 3; vk.push(key(i, j, k)); pos.push(lo[0] + (i + x / n) * res, lo[1] + (j + y / n) * res, lo[2] + (k + z / n) * res);
      }
      const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) ind.push(a, b, c, a, c, d); else ind.push(a, c, b, a, d, c); };
      for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const s = F[at(i, j, k)] < 0;
        if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s);
        if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s);
        if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s);
      }
      const n = pos.length / 3, P = new Float32Array(pos), N = new Float32Array(n * 3), C = new Float32Array(n * 3), U = new Float32Array(n * 2), e = res * 0.6;
      for (let i = 0; i < n; i++) {
        this.act = acts.get(vk[i]); let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], gx, gy, gz, l;
        for (let it = 0; it < 2; it++) {
          gx = this.eval(x + e, y, z) - this.eval(x - e, y, z); gy = this.eval(x, y + e, z) - this.eval(x, y - e, z); gz = this.eval(x, y, z + e) - this.eval(x, y, z - e);
          l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
          if (it === 0) { const d = clamp(this.eval(x, y, z), -res * 0.6, res * 0.6); x -= gx * d; y -= gy * d; z -= gz * d; }
        }
        P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; N[i * 3] = gx; N[i * 3 + 1] = gy; N[i * 3 + 2] = gz;
        const aoD = o.ao || 0.06;
        let ao = (this.eval(x + gx * aoD, y + gy * aoD, z + gz * aoD) / aoD) * 0.6 + (this.eval(x + gx * aoD * 0.35, y + gy * aoD * 0.35, z + gz * aoD * 0.35) / (aoD * 0.35)) * 0.4;
        ao = clamp(ao, 0.02, 1);
        const b = this.colorAt(x, y, z), c = o.color ? o.color(x, y, z, gx, gy, gz, ao, b) : [b[0] * ao, b[1] * ao, b[2] * ao];
        C[i * 3] = c[0]; C[i * 3 + 1] = c[1]; C[i * 3 + 2] = c[2];
        U[i * 2] = x + z * 0.7; U[i * 2 + 1] = y + z * 0.3;
      }
      this.act = null; const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(ind);
      return g;
    }
  }
  G.Sdf = Sdf;

  const geo = (P, C, I, U) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U || (P.length / 3 * 2)), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  };

  /* tubo/espinho: pontos, raios por ponto, cores por ponto (a ponta fecha em 0) */
  G.tube = (pts, rad, col, sides = 6, squash = 1) => {
    const P = [], C = [], I = [], V = pts.map(p => new THREE.Vector3(...p)), t = new THREE.Vector3(), a = new THREE.Vector3(0.13, 0.21, 0.97), n = new THREE.Vector3(), b = new THREE.Vector3();
    V.forEach((p, i) => {
      t.subVectors(V[Math.min(i + 1, V.length - 1)], V[Math.max(i - 1, 0)]).normalize();
      n.copy(a).addScaledVector(t, -a.dot(t)); if (n.lengthSq() < 1e-4) n.set(1, 0, 0).addScaledVector(t, -t.x); n.normalize(); a.copy(n); b.crossVectors(t, n);
      const c = typeof col[0] === 'number' ? col : col[i], r = typeof rad === 'number' ? rad : rad[i];
      for (let s = 0; s < sides; s++) { const w = s / sides * Math.PI * 2, x = Math.cos(w) * r, y = Math.sin(w) * r * squash; P.push(p.x + n.x * x + b.x * y, p.y + n.y * x + b.y * y, p.z + n.z * x + b.z * y); C.push(...c); }
      if (i) for (let s = 0; s < sides; s++) { const s1 = (s + 1) % sides, o = i * sides, q = o - sides; I.push(q + s, q + s1, o + s, q + s1, o + s1, o + s); }
    });
    const g = geo(P, C, I); return g;
  };
  /* espinho curvo: base, direção, comprimento, raio, curvatura (vetor somado na ponta) */
  G.spike = (p, d, len, r, bend = [0, 0, 0], c0 = [0.12, 0.05, 0.04], c1 = [0.5, 0.36, 0.2], sides = 6, sq = 0.8) => {
    const l = Math.hypot(...d), u = d.map(v => v / l), pts = [], rs = [], cs = [], n = 6;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); pts.push([0, 1, 2].map(k => p[k] + u[k] * len * t + bend[k] * t * t)); rs.push(r * Math.pow(1 - t, 0.8) + 0.0006); const m = t * t; cs.push(c0.map((v, k) => v + (c1[k] - v) * m)); }
    return G.tube(pts, rs, cs, sides, sq);
  };
  /* placa de carapaça: escudo pontudo com quilha central e borda serrilhada.
     eixo Y = comprimento, X = largura, Z = para fora */
  G.plate = (o) => {
    const { len, wid, ridge = 0.04, curveX = 0.08, curveY = 0, jag = 0.18, teeth = 5, thick = 0.012, nv = 18, nu = 8, seed = 1, tip = 1, base = 0.45, col = [0.16, 0.09, 0.07], edge = [0.42, 0.3, 0.18] } = o;
    const P = [], C = [], I = [], U = [], prof = o.prof || (v => { const a = base + (1 - base) * Math.sin(Math.min(v / 0.35, 1) * Math.PI / 2); return a * Math.pow(1 - G.smooth(0.3, 1, v) , tip); });
    for (let side = 0; side < 2; side++) for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
      const v = i / nv, u = j / nu * 2 - 1, au = Math.abs(u);
      const tooth = (v * teeth + (u > 0 ? 0.35 : 0)) % 1, w = wid * prof(v) * (1 + jag * (tooth - 0.5) * au * au * au * (v < 0.97 ? 1 : 0));
      let x = u * w, y = v * len + jag * 0.25 * wid * au * au * tooth, z = ridge * Math.pow(1 - au, 1.4) * (1 - v * 0.55) - curveX * u * u * prof(v) + curveY * v * v;
      z += G.noise3(x * 22 + seed, y * 22, seed * 3.3) * 0.006 * (1 - au);
      if (side) z -= thick * (1 - Math.pow(au, 4)) * (1 - Math.pow(v, 6)) + 0.0006;
      P.push(x, y, z); U.push(x, y);
      const e = Math.max(Math.pow(au, 5), Math.pow(v, 9)) + Math.pow(1 - au, 6) * 0.35, n = 0.75 + 0.5 * G.fbm3(x * 9 + seed * 5, y * 9, seed), s = side ? 0.4 : 1;
      C.push(...col.map((c, k) => (c + (edge[k] - c) * G.clamp(e)) * n * s));
    }
    const W = nu + 1, off = (nv + 1) * W;
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; I.push(a, b, d, a, d, c); I.push(off + a, off + d, off + b, off + a, off + c, off + d); }
    return geo(P, C, I, U);
  };
  G.xf = (g, pos = [0, 0, 0], rot = [0, 0, 0], scl = 1) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), typeof scl === 'number' ? new THREE.Vector3(scl, scl, scl) : new THREE.Vector3(...scl)); g.applyMatrix4(m); return g; };
  /* orienta placa: ponta (Y) na direção tip, face (Z) para nrm */
  G.orient = (g, pos, tip, nrm) => { const y = new THREE.Vector3(...tip).normalize(), z = new THREE.Vector3(...nrm); z.addScaledVector(y, -z.dot(y)).normalize(); const x = new THREE.Vector3().crossVectors(y, z); g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(...pos)); return g; };
  /* espelha em X (inverte a ordem dos triângulos) */
  G.flipX = (g0) => { const g = g0.clone(), p = g.attributes.position.array, n = g.attributes.normal.array, i = g.index.array; for (let k = 0; k < p.length; k += 3) { p[k] = -p[k]; n[k] = -n[k]; } for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } return g; };
}
