// QUITINA — utilitários: matemática, sorteio, ruído 3D
'use strict';
const G = window.G = { time: 0, dt: 0 };
{
  G.clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.smooth = (a, b, x) => { x = G.clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  G.damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
  G.angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

  // gerador com semente (mulberry32)
  G.rng = (seed) => {
    let s = seed >>> 0;
    const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.r = (a, b) => a + (b - a) * f();
    f.i = (a, b) => Math.floor(a + (b - a + 1) * f());
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    f.chance = (p) => f() < p;
    return f;
  };
  G.rand = G.rng((Math.random() * 1e9) | 0);

  // ruído de valor 3D
  const H = new Float32Array(4096), P = new Uint16Array(8192);
  { const r = G.rng(1337); for (let i = 0; i < 4096; i++) { H[i] = r() * 2 - 1; P[i] = i; } for (let i = 4095; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = P[i]; P[i] = P[j]; P[j] = t; } for (let i = 0; i < 4096; i++) P[i + 4096] = P[i]; }
  const hh = (x, y, z) => H[P[(P[(P[x & 4095] + y) & 4095] + z) & 4095]];
  G.noise3 = (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    let fx = x - ix, fy = y - iy, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    const L = G.lerp;
    return L(L(L(hh(ix, iy, iz), hh(ix + 1, iy, iz), fx), L(hh(ix, iy + 1, iz), hh(ix + 1, iy + 1, iz), fx), fy),
      L(L(hh(ix, iy, iz + 1), hh(ix + 1, iy, iz + 1), fx), L(hh(ix, iy + 1, iz + 1), hh(ix + 1, iy + 1, iz + 1), fx), fy), fz);
  };
  G.fbm3 = (x, y, z, o = 4) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * G.noise3(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; a *= 0.5; } return s; };

  // junta várias geometrias não indexadas/indexadas num buffer só
  G.merge = (list, extra = []) => {
    const names = ['position', 'normal', 'uv', 'color', ...extra];
    let nv = 0, ni = 0;
    for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const out = new THREE.BufferGeometry(), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    for (const n of names) {
      const sz = n === 'uv' ? 2 : (n === 'skinIndex' || n === 'skinWeight') ? 4 : 3;
      const arr = n === 'skinIndex' ? new Uint16Array(nv * sz) : new Float32Array(nv * sz);
      if (n === 'color') arr.fill(1);
      let o = 0;
      for (const g of list) { const a = g.attributes[n]; if (a) arr.set(a.array.subarray(0, a.count * sz), o); o += g.attributes.position.count * sz; }
      out.setAttribute(n, new THREE.BufferAttribute(arr, sz));
    }
    let vo = 0, io = 0;
    for (const g of list) {
      const c = g.attributes.position.count;
      if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[io++] = a[i] + vo; }
      else for (let i = 0; i < c; i++) idx[io++] = i + vo;
      vo += c;
    }
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  };
  G.V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
}
