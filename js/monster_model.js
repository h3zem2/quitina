// QUITINA — modelo do bicho: cada osso tem geometria esculpida no próprio espaço (exoesqueleto rígido)
// eixo Y do osso = da junta para a ponta; Z = lado de fora (dorso do membro) ou ventre (tronco)
'use strict';
{
  const D = [0.026, 0.0105, 0.0125], MID = [0.062, 0.026, 0.0225], OCH = [0.165, 0.092, 0.030], OLV = [0.062, 0.046, 0.0195], FL = [0.085, 0.0095, 0.0095], BONE = [0.62, 0.47, 0.27], BLK = [0.012, 0.007, 0.007];
  const S = G.Sdf, spike = G.spike, plate = G.plate, xf = G.xf, N = G.noise3, F = G.fbm3;
  // cor da carapaça: fundo vinho nas frestas, ocre nas partes altas
  const paint = (seed = 0, och = 0.5) => (x, y, z, nx, ny, nz, ao, b) => {
    const n = F(x * 7 + seed, y * 7, z * 7, 4) + 0.5, k = G.clamp((n - 0.42) * 2.1) * och * ao, m = G.smooth(0.1, 0.85, ao), sp = N(x * 60, y * 60, z * 60 + seed) > 0.62 ? 0.55 : 1;
    return b.map((c, i) => G.lerp(D[i] * 0.35, G.lerp(c, OCH[i], k), m) * (0.55 + 0.6 * ao) * sp);
  };
  const wrinkle = (f = 26, a = 0.006, s = 0) => (x, y, z) => -Math.abs(N(x * f + s, y * f * 0.6, z * f)) * a + N(x * f * 2.3, y * f * 2.3 + s, z * f * 2.3) * a * 0.35;
  const sp = (p, d, l, r, b, c1 = BONE) => spike(p, d, l, r, b, D, c1, 6, 0.75);

  const head = () => {
    const r = G.rng(4), s = new S({ mirror: true, col: MID, disp: (x, y, z) => wrinkle(38, 0.007)(x, y, z) + (y > 0.12 ? Math.sin(z * 95 + N(x * 20, y * 20, z * 9) * 4) * 0.0016 : 0) });
    s.ell([0, 0.115, 0.05], [0.112, 0.12, 0.165], { k: 0.03 }).ell([0, 0.045, -0.03], [0.085, 0.08, 0.09], { k: 0.05, col: FL });
    s.chain([[0, 0.255, -0.06], [0, 0.235, 0.09], [0, 0.155, 0.205], [0, 0.06, 0.27], [0, 0.028, 0.268]], [0.016, 0.024, 0.026, 0.02, 0.01], { k: 0.035 });
    s.chain([[0.018, 0.142, 0.215], [0.066, 0.138, 0.196], [0.112, 0.112, 0.115]], [0.02, 0.026, 0.02], { k: 0.022, col: MID });
    s.chain([[0.118, 0.085, 0.075], [0.107, 0.036, 0.152], [0.062, 0.022, 0.225], [0.02, 0.034, 0.258]], [0.022, 0.022, 0.018, 0.014], { k: 0.02 });
    s.chain([[0, 0.022, 0.262], [0.04, 0.012, 0.245], [0.076, 0.0, 0.185], [0.09, -0.008, 0.10], [0.088, -0.004, 0.02]], [0.012, 0.012, 0.013, 0.014, 0.018], { k: 0.014, col: D });
    for (let i = 0; i < 4; i++) s.cap([0.1 - i * 0.006, 0.05 - i * 0.012, 0.11 - i * 0.03], [0.07, -0.03 - i * 0.015, -0.05], 0.009, 0.012, { k: 0.012, col: FL });
    s.ell([0.066, 0.086, 0.212], [0.034, 0.024, 0.05], { op: 's', k: 0.012, rot: [0, 0.35, -0.3], col: BLK });
    s.ell([0.017, 0.066, 0.285], [0.009, 0.02, 0.03], { op: 's', k: 0.008, col: BLK }).ell([0.132, 0.10, 0.035], [0.026, 0.045, 0.055], { op: 's', k: 0.025, col: FL });
    s.ell([0, -0.035, 0.14], [0.064, 0.05, 0.13], { op: 's', k: 0.015, col: [0.09, 0.008, 0.008] });
    const g = [s.mesh({ res: 0.0078, ao: 0.03, color: paint(1, 0.55) })];
    const arc = (t) => { const P = [[0, 0.012, 0.268], [0.04, 0.002, 0.25], [0.076, -0.01, 0.188], [0.09, -0.018, 0.105], [0.088, -0.012, 0.045]], q = t * 4, i = Math.min(3, q | 0), f = q - i; return [0, 1, 2].map(k => G.lerp(P[i][k], P[i + 1][k], f)); };
    for (const m of [1, -1]) {
      for (let i = 0; i < 12; i++) { const t = (i + 0.35) / 12, p = arc(t); p[0] *= m; const L = (i % 3 === 0 ? 0.088 : i % 3 === 1 ? 0.045 : 0.062) * (1 - t * 0.45) * r.r(0.85, 1.15); g.push(spike(p, [m * 0.12 * t, -1, 0.12 - t * 0.2], L, 0.0075, [0, 0, -L * 0.28], [0.16, 0.07, 0.03], [0.72, 0.6, 0.4], 6, 1)); }
      // espinhos da testa, laterais e queixada
      g.push(sp([m * 0.105, 0.135, 0.14], [m * 0.9, 0.55, 0.05], 0.075, 0.014, [0, 0.02, -0.03]), sp([m * 0.06, 0.16, 0.2], [m * 0.35, 0.8, 0.35], 0.055, 0.011, [0, 0.01, -0.03]), sp([m * 0.118, 0.07, 0.07], [m, 0.05, -0.35], 0.1, 0.015, [0, 0.02, -0.05]), sp([m * 0.11, 0.02, 0.06], [m * 0.8, -0.5, -0.4], 0.075, 0.012, [0, -0.02, -0.02]));
      // franja de placas em leque atrás da cabeça
      [[0.045, 0.2, -0.05, -0.62, -0.28, 0.21, 0.075], [0.09, 0.14, -0.06, -0.85, -0.85, 0.22, 0.08], [0.095, 0.055, -0.06, -1.05, -1.5, 0.2, 0.075], [0.075, -0.02, -0.06, -1.15, -2.1, 0.17, 0.06]].forEach((q, i) => g.push(xf(plate({ len: q[5], wid: q[6], ridge: 0.022, curveX: 0.02, jag: 0.5, teeth: 4, seed: i + 3, col: i % 2 ? D : MID, edge: OCH, nv: 14, nu: 6 }), [m * q[0], q[1], q[2]], [q[3] + 0.25, 0, m * q[4]])));
      g.push(xf(new THREE.SphereGeometry(0.0105, 12, 10), [m * 0.066, 0.086, 0.19])); // olho
      { const c = g[g.length - 1], n = c.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = 9; a[i * 3 + 1] = 9; a[i * 3 + 2] = 9; } c.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    }
    // visor: a placa pontuda da testa que desce como bico entre os olhos
    g.push(G.orient(plate({ len: 0.37, wid: 0.088, ridge: 0.03, curveX: 0.04, curveY: -0.1, jag: 0.32, teeth: 6, seed: 14, col: MID, edge: OCH, nv: 24, nu: 8, base: 0.8 }), [0, 0.232, -0.045], [0, -0.16, 1], [0, 1, 0.2]));
    for (const m of [1, -1]) {
      g.push(G.orient(plate({ len: 0.19, wid: 0.04, ridge: 0.02, curveX: 0.012, curveY: -0.03, jag: 0.5, teeth: 4, seed: 15 + m, col: D, edge: OCH, nv: 12, nu: 6 }), [m * 0.016, 0.142, 0.222], [m * 1, 0.24, -0.42], [m * 0.3, 0.5, 0.85]));
      g.push(G.orient(plate({ len: 0.15, wid: 0.03, ridge: 0.016, curveX: 0.01, curveY: -0.03, jag: 0.5, teeth: 4, seed: 19 + m, col: D, edge: MID, nv: 12, nu: 6 }), [m * 0.02, 0.05, 0.272], [m * 0.85, 0.05, -0.62], [m * 0.6, 0.1, 0.85]));
      g.push(G.orient(plate({ len: 0.17, wid: 0.044, ridge: 0.018, curveX: 0.014, jag: 0.5, teeth: 4, seed: 17 + m, col: MID, edge: OCH, nv: 12, nu: 6 }), [m * 0.12, 0.095, 0.05], [m * -0.06, -0.8, 0.5], [m * 1, 0.1, 0.45]));
      for (let i = 0; i < 3; i++) g.push(sp([m * (0.1 - i * 0.012), 0.022 - i * 0.004, 0.12 + i * 0.04], [m * 0.9, -0.7, 0.4], 0.045, 0.008, [0, -0.015, 0]));
    }
    // crista central
    g.push(xf(plate({ len: 0.25, wid: 0.075, ridge: 0.045, curveX: 0.03, jag: 0.35, teeth: 3, col: MID, edge: OCH, seed: 9 }), [0, 0.2, 0.02], [-0.55, 0, 0]));
    for (let i = 0; i < 4; i++) g.push(sp([0, 0.245 - i * 0.012 - (i > 2 ? 0.02 : 0), 0.0 + i * 0.055], [0, 1, -0.55], 0.06 - i * 0.009, 0.011, [0, 0, -0.03]));
    return g;
  };
  const jaw = () => {
    const r = G.rng(8), s = new S({ mirror: true, col: MID, disp: wrinkle(40, 0.006, 3) });
    s.chain([[0.09, 0.005, -0.01], [0.092, -0.03, 0.07], [0.07, -0.05, 0.155], [0.032, -0.058, 0.215], [0, -0.06, 0.228]], [0.022, 0.02, 0.018, 0.018, 0.02], { k: 0.02 });
    s.ell([0, -0.052, 0.1], [0.075, 0.014, 0.11], { k: 0.025, col: FL }).cap([0, -0.075, 0.21], [0, -0.115, 0.215], 0.016, 0.006, { k: 0.02 }).cap([0.045, -0.065, 0.18], [0.055, -0.1, 0.17], 0.011, 0.004, { k: 0.015 });
    const g = [s.mesh({ res: 0.0078, ao: 0.03, color: paint(5, 0.4) })];
    const t = new S({ col: FL, disp: wrinkle(60, 0.004) }); t.chain([[0, -0.03, 0.0], [0, -0.022, 0.07], [0.006, -0.012, 0.14], [0.012, -0.02, 0.19], [0.014, -0.045, 0.225]], [0.03, 0.026, 0.02, 0.013, 0.006], { k: 0.02 }); g.push(t.mesh({ res: 0.0085, ao: 0.03 }));
    const P = [[0, -0.045, 0.232], [0.032, -0.044, 0.218], [0.07, -0.036, 0.157], [0.09, -0.016, 0.075]];
    for (const m of [1, -1]) for (let i = 0; i < 9; i++) { const q = (i + 0.4) / 9 * 3, k = Math.min(2, q | 0), f = q - k, p = [0, 1, 2].map(j => G.lerp(P[k][j], P[k + 1][j], f)); p[0] *= m; const L = (i % 2 ? 0.036 : 0.062) * r.r(0.8, 1.2) * (1 - i * 0.05); g.push(spike(p, [m * 0.1, 1, 0.1], L, 0.0065, [0, 0, -L * 0.25], [0.16, 0.07, 0.03], [0.7, 0.58, 0.38], 6, 1)); }
    // fios de baba
    for (let i = 0; i < 5; i++) { const x = r.r(-0.06, 0.06), z = r.r(0.14, 0.22); g.push(G.tube([[x, -0.05, z], [x * 1.02, 0.0, z - 0.004], [x * 1.05, 0.06, z - 0.01]], [0.0022, 0.0008, 0.002], [0.35, 0.33, 0.28], 4)); }
    return g;
  };
  // presas articuladas que pendem das bochechas
  const tusk = (L, w) => { const s = new S({ col: FL, disp: wrinkle(50, 0.005) }); s.chain([[0, -0.01, 0], [0, 0.03, 0.006], [0, 0.062, 0.004]], [0.02 * w, 0.017 * w, 0.02 * w], { k: 0.015 }); return [s.mesh({ res: 0.0072, ao: 0.025, color: paint(2, 0.3) }), spike([0, 0.055, 0.004], [0, 1, 0.35], L, 0.0175 * w, [0, 0.0, -L * 0.62], [0.15, 0.04, 0.025], [0.75, 0.5, 0.2], 8, 0.8), sp([0, 0.05, 0.012], [0, 0.25, 1], 0.045, 0.008, [0, 0.01, 0])]; };
  const ant = (i) => { const a = 0.0125 * Math.pow(0.83, i), b = 0.0125 * Math.pow(0.83, i + 1), pts = [], rs = [], cs = []; for (let k = 0; k <= 6; k++) { pts.push([0, k * 0.0217, 0]); rs.push(G.lerp(a, b, k / 6) * (k % 2 ? 1.18 : 0.88)); cs.push(k % 2 ? [0.32, 0.15, 0.04] : [0.08, 0.03, 0.018]); } return [G.tube(pts, rs, cs, 6)]; };
  const neck = () => {
    const s = new S({ mirror: true, col: FL, disp: wrinkle(30, 0.006, 5) }); s.cap([0, -0.05, -0.01], [0, 0.21, -0.01], 0.07, 0.055, { k: 0.02, col: D });
    for (let i = 0; i < 4; i++) { const a = 0.5 + i * 0.85; s.chain([[Math.sin(a) * 0.12, -0.08, Math.cos(a) * 0.09], [Math.sin(a) * 0.075, 0.08, Math.cos(a) * 0.066], [Math.sin(a) * 0.07, 0.22, Math.cos(a) * 0.06]], [0.024, 0.013, 0.018], { k: 0.012 }); }
    s.chain([[0, -0.08, 0.1], [0, 0.07, 0.075], [0, 0.2, 0.06]], [0.026, 0.02, 0.018], { k: 0.012, col: MID }); return [s.mesh({ res: 0.0115, ao: 0.035, color: paint(3, 0.2) })];
  };
  const chest = () => {
    const s = new S({ mirror: true, col: MID, disp: wrinkle(18, 0.011, 1) });
    s.ell([0, 0.27, -0.02], [0.2, 0.28, 0.145], { k: 0.05, col: D }).ell([0.21, 0.41, -0.04], [0.135, 0.11, 0.12], { k: 0.06 }).ell([0, 0.46, 0.0], [0.13, 0.08, 0.11], { k: 0.05, col: FL }).ell([0, 0.05, -0.01], [0.13, 0.1, 0.1], { k: 0.06, col: FL });
    for (let i = 0; i < 6; i++) { const y = 0.4 - i * 0.068, w = 1 - i * 0.07; s.chain([[0.05, y + 0.05, -0.16], [0.18 * w, y + 0.03, -0.1], [0.215 * w, y, 0.02], [0.13 * w, y - 0.035, 0.115], [0.03, y - 0.05, 0.14]], [0.016, 0.018, 0.018, 0.016, 0.012], { k: 0.012 }); }
    s.chain([[0, 0.5, 0.09], [0, 0.3, 0.145], [0, 0.05, 0.125]], [0.02, 0.026, 0.02], { k: 0.025 }); s.chain([[0, 0.52, -0.1], [0, 0.3, -0.175], [0, 0.0, -0.12]], [0.03, 0.034, 0.03], { k: 0.03 });
    const g = [s.mesh({ res: 0.016, ao: 0.05, color: paint(7, 0.45) })], r = G.rng(12);
    for (const m of [1, -1]) {
      // placas do peito em V
      for (let i = 0; i < 7; i++) { const y = 0.47 - i * 0.068, w = 1 - i * 0.055; g.push(xf(plate({ len: 0.215 * w, wid: 0.062, ridge: 0.028, curveX: 0.012, jag: 0.3, teeth: 3, seed: i + m, col: i % 2 ? MID : OLV, edge: OCH, nv: 12, nu: 6, base: 0.7 }), [m * 0.155 * w, y + 0.075, 0.098 + 0.02 * w], [0.16, m * 0.42, m * (Math.PI - 0.92)])); }
      // ombreiras e espinhos laterais
      for (let i = 0; i < 4; i++) g.push(xf(plate({ len: 0.24 - i * 0.02, wid: 0.09, ridge: 0.035, curveX: 0.03, jag: 0.45, teeth: 3, seed: i * 3 + m, col: i % 2 ? D : MID, edge: OCH, nv: 12, nu: 6 }), [m * (0.13 + i * 0.022), 0.47 - i * 0.1, -0.1 - i * 0.008], [-1.35 + i * 0.1, m * 0.3, m * (-0.95 - i * 0.17)]));
      for (let i = 0; i < 6; i++) g.push(sp([m * (0.2 + r() * 0.08), 0.36 + r() * 0.13, r.r(-0.1, 0.05)], [m * r.r(0.5, 1), r.r(0.35, 1), r.r(-0.6, 0.1)], r.r(0.09, 0.2), 0.02, [m * 0.02, 0.03, -0.04]));
      for (let i = 0; i < 4; i++) g.push(sp([m * 0.19, 0.3 - i * 0.075, 0.03], [m, -0.25, 0.35], 0.06, 0.012, [0, -0.02, 0]));
      // placas dorsais laterais
      for (let i = 0; i < 3; i++) g.push(xf(plate({ len: 0.3, wid: 0.1, ridge: 0.04, curveX: 0.03, jag: 0.4, teeth: 4, seed: i * 7 + m, col: D, edge: MID, nv: 14, nu: 6 }), [m * (0.1 + i * 0.012), 0.45 - i * 0.14, -0.15], [Math.PI + 0.42, m * -0.45, m * -0.32]));
    }
    // coluna de escudos dorsais
    for (let i = 0; i < 4; i++) g.push(xf(plate({ len: 0.37, wid: 0.185 - i * 0.014, ridge: 0.085, curveX: 0.05, jag: 0.38, teeth: 4, seed: i + 20, col: i % 2 ? D : MID, edge: OCH }), [0, 0.52 - i * 0.13, -0.165 - Math.sin(i * 0.9) * 0.02], [Math.PI + 0.36 - i * 0.04, 0, 0]));
    for (let i = 0; i < 4; i++) g.push(sp([0, 0.5 - i * 0.13, -0.2], [0, 0.25, -1], 0.15 - i * 0.02, 0.024, [0, 0.07, 0]));
    return g;
  };
  const abd = () => {
    const s = new S({ mirror: true, col: FL, disp: wrinkle(24, 0.01, 4) }); s.ell([0, 0.17, 0], [0.115, 0.22, 0.095], { k: 0.04, col: D });
    for (let i = 0; i < 5; i++) s.chain([[0.03, 0.32 - i * 0.068, 0.095], [0.095, 0.335 - i * 0.068, 0.045], [0.1, 0.35 - i * 0.068, -0.05]], [0.016, 0.017, 0.015], { k: 0.012 });
    s.chain([[0, 0.38, -0.1], [0, 0.0, -0.1]], [0.03, 0.034], { k: 0.03, col: MID }); const g = [s.mesh({ res: 0.0125, ao: 0.04, color: paint(8, 0.35) })];
    for (const m of [1, -1]) for (let i = 0; i < 5; i++) { g.push(xf(plate({ len: 0.155, wid: 0.05, ridge: 0.024, curveX: 0.01, jag: 0.3, teeth: 3, seed: i + 40 * m, col: i % 2 ? OLV : MID, edge: OCH, nv: 10, nu: 6, base: 0.7 }), [m * 0.098, 0.385 - i * 0.066, 0.075], [0.14, m * 0.45, m * (Math.PI - 0.86)])); if (i % 2 === 0) g.push(sp([m * 0.105, 0.3 - i * 0.06, -0.01], [m, -0.4, -0.2], 0.07, 0.012, [0, -0.02, 0])); }
    for (let i = 0; i < 2; i++) g.push(xf(plate({ len: 0.3, wid: 0.115, ridge: 0.055, curveX: 0.04, jag: 0.38, teeth: 4, seed: i + 31, col: D, edge: OCH }), [0, 0.36 - i * 0.15, -0.115], [Math.PI + 0.3, 0, 0]));
    return g;
  };
  const pelvis = () => {
    const s = new S({ mirror: true, col: MID, disp: wrinkle(20, 0.01, 6) }); s.ell([0, 0.05, 0], [0.13, 0.13, 0.115], { k: 0.05 }).ell([0.15, 0.0, 0], [0.085, 0.095, 0.095], { k: 0.05, col: FL }).chain([[0.05, 0.12, 0.09], [0.14, 0.08, 0.08], [0.2, 0.07, 0.0]], [0.02, 0.022, 0.018], { k: 0.02 });
    const g = [s.mesh({ res: 0.0135, ao: 0.045, color: paint(9, 0.4) })];
    g.push(xf(plate({ len: 0.44, wid: 0.115, ridge: 0.05, curveX: 0.04, jag: 0.26, teeth: 5, seed: 50, col: OLV, edge: OCH }), [0, 0.13, 0.1], [Math.PI - 0.12, Math.PI, 0]));
    for (const m of [1, -1]) g.push(xf(plate({ len: 0.27, wid: 0.085, ridge: 0.04, curveX: 0.03, jag: 0.4, teeth: 4, seed: 51 + m, col: MID, edge: OCH, nv: 12, nu: 6 }), [m * 0.13, 0.14, 0.03], [Math.PI - 0.1, Math.PI + m * 1.1, m * 0.3]), sp([m * 0.2, 0.1, 0.02], [m * 0.7, 1, 0.1], 0.13, 0.024, [m * -0.02, 0.02, 0]));
    return g;
  };
  const tail = () => [xf(plate({ len: 0.66, wid: 0.13, ridge: 0.075, curveX: 0.05, curveY: -0.08, jag: 0.24, teeth: 6, seed: 60, col: D, edge: OCH, nv: 24 }), [0, 0, 0], [0, 0, 0]), xf(plate({ len: 0.46, wid: 0.1, ridge: 0.05, curveX: 0.04, jag: 0.3, teeth: 5, seed: 61, col: MID, edge: OCH }), [0.06, 0, -0.02], [0.05, 0.4, -0.16]), xf(plate({ len: 0.46, wid: 0.1, ridge: 0.05, curveX: 0.04, jag: 0.3, teeth: 5, seed: 62, col: MID, edge: OCH }), [-0.06, 0, -0.02], [0.05, -0.4, 0.16])];

  // braço: grosso (par A) ou ossudo (pares B e C)
  const armUp = (L, t) => {
    const s = new S({ col: t > 1 ? MID : D, disp: wrinkle(30, 0.007 * t, L * 9) });
    s.chain([[0, -0.01, 0], [0, L * 0.12, 0.002], [0, L * 0.5, 0.004], [0, L * 0.9, 0], [0, L, 0]], [0.038 * t, 0.033 * t, 0.0225 * t * (t > 1 ? 1.35 : 1), 0.027 * t, 0.032 * t], { k: 0.02 });
    s.chain([[0.012 * t, L * 0.1, 0.02 * t], [0.004, L * 0.5, 0.024 * t], [0, L * 0.92, 0.02 * t]], [0.013 * t, 0.012 * t, 0.013 * t], { k: 0.01, col: MID }).cap([-0.015 * t, L * 0.12, -0.014 * t], [-0.01 * t, L * 0.85, -0.015 * t], 0.014 * t, 0.01 * t, { k: 0.01, col: FL });
    const g = [s.mesh({ res: 0.0105, ao: 0.03, color: paint(L * 50, 0.4) })];
    if (t > 1) { for (let i = 0; i < 3; i++) g.push(xf(plate({ len: 0.23 - i * 0.03, wid: 0.075 - i * 0.008, ridge: 0.035, curveX: 0.035, jag: 0.4, teeth: 3, seed: 70 + i, col: i % 2 ? D : MID, edge: OCH, nv: 12, nu: 6 }), [0, -0.05 + i * 0.13, 0.03], [0.16, 0, (i - 1) * 0.16])); for (let i = 0; i < 4; i++) g.push(sp([(i % 2 ? 0.03 : -0.03), 0.02 + i * 0.05, 0.04], [(i % 2 ? 0.8 : -0.8), -0.25, 0.9], 0.13 - i * 0.02, 0.018, [0, -0.03, 0.02])); }
    else for (let i = 0; i < 3; i++) g.push(sp([0.012, L * (0.3 + i * 0.22), 0.018], [0.3, 0.4, 1], 0.035, 0.007, [0, 0.01, 0]));
    return g;
  };
  const armFo = (L, t) => {
    const s = new S({ col: MID, disp: wrinkle(34, 0.006 * t, L * 5) });
    s.chain([[0, -0.012, 0.004], [0, L * 0.1, 0], [0, L * 0.45, 0.003], [0, L * 0.88, 0], [0, L, 0]], [0.034 * t, 0.028 * t, 0.019 * t, 0.0185 * t, 0.024 * t], { k: 0.018 });
    s.cap([0.012 * t, L * 0.06, 0.014 * t], [0.008 * t, L * 0.94, 0.012 * t], 0.011 * t, 0.009 * t, { k: 0.007 }).cap([-0.013 * t, L * 0.06, 0.008 * t], [-0.009 * t, L * 0.94, 0.006 * t], 0.01 * t, 0.009 * t, { k: 0.007, col: FL });
    const g = [s.mesh({ res: 0.0102, ao: 0.028, color: paint(L * 33, 0.35) }), sp([0, -0.005, 0.02 * t], [0, -0.75, 0.8], 0.1 * t, 0.017 * t, [0, -0.02, -0.015])];
    for (let i = 0; i < 4; i++) g.push(sp([(i % 2 ? 1 : -1) * 0.012 * t, L * (0.2 + i * 0.19), 0.016 * t], [(i % 2 ? 0.5 : -0.5), 0.3, 1], 0.034 * t, 0.007 * t, [0, 0.01, 0]));
    if (t > 1) g.push(xf(plate({ len: L * 0.95, wid: 0.052, ridge: 0.026, curveX: 0.02, jag: 0.35, teeth: 5, seed: 80, col: MID, edge: OCH }), [0, 0, 0.026], [0.02, 0, 0]));
    return g;
  };
  const palm = (k) => { const s = new S({ col: MID, disp: wrinkle(50, 0.005 * k) }); s.cap([0, -0.005, 0], [0, 0.04 * k, 0], 0.024 * k, 0.026 * k, { k: 0.02 }); for (let i = 0; i < 3; i++) s.cap([0, 0.02 * k, 0], [(i - 1) * 0.034 * k, 0.1 * k, 0.004], 0.015 * k, 0.0145 * k, { k: 0.012 }); s.cap([0.01 * k, 0.02 * k, -0.004], [0.044 * k, 0.05 * k, -0.012], 0.013 * k, 0.012 * k, { k: 0.012 }); return [s.mesh({ res: 0.0092, ao: 0.022, color: paint(4, 0.3) }), sp([0, 0.03, 0.02 * k], [0, 0.4, 1], 0.03 * k, 0.008 * k, [0, 0, 0])]; };
  const fing = (k) => { const s = new S({ col: MID, disp: wrinkle(60, 0.004 * k) }); s.chain([[0, 0, 0], [0, 0.05 * k, 0.003], [0, 0.1 * k, 0]], [0.0145 * k, 0.0088 * k, 0.0125 * k], { k: 0.012 }); return [s.mesh({ res: 0.0078, ao: 0.018, color: paint(6, 0.3) })]; };
  const claw = (k) => [spike([0, -0.004, 0], [0, 1, 0.2], 0.135 * k, 0.0125 * k, [0, 0, -0.085 * k], [0.12, 0.045, 0.03], [0.68, 0.4, 0.16], 8, 0.85)];

  const thigh = (L) => {
    const s = new S({ col: MID, disp: wrinkle(18, 0.012, 2) }); s.chain([[0, 0, 0], [0, L * 0.25, 0.012], [0, L * 0.65, 0.01], [0, L * 0.95, 0]], [0.088, 0.1, 0.072, 0.06], { k: 0.05 }); s.chain([[0.05, 0.02, -0.05], [0.03, L * 0.5, -0.07], [0.02, L * 0.97, -0.03]], [0.035, 0.036, 0.024], { k: 0.02, col: FL }).chain([[-0.05, 0.02, -0.03], [-0.045, L * 0.5, -0.05], [-0.02, L * 0.95, -0.03]], [0.035, 0.036, 0.024], { k: 0.02, col: FL });
    const g = [s.mesh({ res: 0.018, ao: 0.05, color: paint(11, 0.5) })];
    g.push(xf(plate({ len: L * 0.98, wid: 0.145, ridge: 0.06, curveX: 0.1, jag: 0.26, teeth: 6, seed: 90, col: OLV, edge: OCH, nv: 22 }), [0, -0.06, 0.122], [-0.03, 0, 0]));
    for (const m of [1, -1]) { g.push(xf(plate({ len: L * 0.72, wid: 0.095, ridge: 0.035, curveX: 0.05, jag: 0.36, teeth: 5, seed: 91 + m, col: MID, edge: OCH }), [m * 0.118, 0.02, 0.0], [0, m * 1.35, 0])); for (let i = 0; i < 4; i++) g.push(sp([m * 0.1, 0.08 + i * 0.13, 0.03], [m, 0.35, 0.2], 0.075, 0.014, [0, 0.03, 0])); }
    g.push(sp([0, L * 0.93, 0.06], [0, 0.1, 1], 0.1, 0.03, [0, 0.04, 0])); return g;
  };
  const shin = (L) => {
    const s = new S({ col: D, disp: wrinkle(18, 0.011, 7) }); s.chain([[0, -0.01, 0], [0, L * 0.2, -0.01], [0, L * 0.6, -0.01], [0, L, 0]], [0.066, 0.088, 0.056, 0.046], { k: 0.05 }); s.chain([[0.03, 0.03, -0.05], [0.028, L * 0.5, -0.07], [0.012, L * 0.97, -0.03]], [0.03, 0.026, 0.02], { k: 0.018, col: FL });
    const g = [s.mesh({ res: 0.018, ao: 0.05, color: paint(13, 0.4) })];
    // a "canela-escudo" enorme
    g.push(xf(plate({ len: L * 1.16, wid: 0.165, ridge: 0.07, curveX: 0.1, jag: 0.16, teeth: 7, seed: 95, col: OLV, edge: OCH, nv: 26, prof: (v) => (v < 0.3 ? 0.3 + 0.7 * Math.sin(v / 0.3 * 1.571) : Math.pow(1 - (v - 0.3) / 0.7, 0.8)) }), [0, -0.1, 0.082], [0.02, 0, 0]));
    for (const m of [1, -1]) { g.push(xf(plate({ len: L * 0.8, wid: 0.09, ridge: 0.03, curveX: 0.04, jag: 0.3, teeth: 6, seed: 96 + m, col: MID, edge: OCH }), [m * 0.075, 0.03, -0.015], [0, m * 1.4, 0])); for (let i = 0; i < 3; i++) g.push(sp([m * 0.12, 0.12 + i * 0.13, 0.035], [m, 0.5, 0.05], 0.07, 0.013, [0, 0.03, 0])); }
    return g;
  };
  const meta = (L) => {
    const s = new S({ mirror: true, col: FL, disp: wrinkle(26, 0.008, 8) }); s.cap([0, 0, 0], [0, L, 0], 0.048, 0.044, { k: 0.02, col: D }); s.chain([[0.018, -0.01, 0.028], [0.022, L * 0.5, 0.03], [0.035, L, 0.024]], [0.024, 0.02, 0.022], { k: 0.012, col: MID }).chain([[0.024, 0, -0.024], [0.018, L * 0.5, -0.03], [0.03, L, -0.02]], [0.024, 0.017, 0.02], { k: 0.012 });
    const g = [s.mesh({ res: 0.0118, ao: 0.035, color: paint(15, 0.3) }), sp([0, 0.0, -0.035], [0, -0.35, -1], 0.26, 0.036, [0, 0.16, 0.03]), xf(plate({ len: L * 0.95, wid: 0.075, ridge: 0.035, curveX: 0.04, jag: 0.34, teeth: 5, seed: 99, col: MID, edge: OCH }), [0, -0.02, 0.04], [0.02, 0, 0])];
    for (const m of [1, -1]) g.push(sp([m * 0.04, L * 0.4, -0.01], [m, -0.5, -0.4], 0.1, 0.016, [0, -0.03, 0])); return g;
  };
  // pé: Y = normal do chão, Z = frente, origem na bola do pé (6 cm do chão)
  const foot = () => {
    const s = new S({ mirror: true, col: MID, disp: wrinkle(34, 0.007, 9) }); s.ell([0, 0.005, 0.01], [0.062, 0.042, 0.07], { k: 0.03 });
    s.chain([[0, 0.0, 0.03], [0, 0.012, 0.11], [0, -0.028, 0.19]], [0.032, 0.026, 0.021], { k: 0.02 }).chain([[0.03, 0.0, 0.02], [0.082, 0.01, 0.085], [0.115, -0.028, 0.15]], [0.03, 0.024, 0.02], { k: 0.018 }).chain([[0, 0, -0.03], [0, -0.02, -0.09]], [0.026, 0.018], { k: 0.02 });
    const g = [s.mesh({ res: 0.0105, ao: 0.03, color: paint(17, 0.45) })], c = (p, d, l) => g.push(spike(p, d, l, 0.019, [0, -l * 0.42, 0], [0.11, 0.045, 0.03], [0.62, 0.42, 0.18], 8, 0.9)), ss = (x, y, z) => g.push(sp([x, y, z], [x * 3, 1, 0.1], 0.045, 0.01, [0, 0, -0.01]));
    c([0, -0.02, 0.185], [0, 0.18, 1], 0.12); c([0.112, -0.02, 0.145], [0.55, 0.18, 1], 0.105); c([-0.112, -0.02, 0.145], [-0.55, 0.18, 1], 0.105); c([0, -0.016, -0.085], [0, 0.1, -1], 0.085); ss(0, 0.03, 0.1); ss(0.08, 0.025, 0.08); ss(-0.08, 0.025, 0.08); return g;
  };

  G.MDIM = { thigh: 0.72, shin: 0.76, meta: 0.46, A: [0.42, 0.40], B: [0.60, 0.64], C: [0.53, 0.57] };
  /* devolve gerador que monta tudo em etapas (para a barra de carregamento) */
  G.buildMonsterMesh = function* () {
    const L = G.MDIM, bones = [], idx = {}, parts = [], add = (name, gs) => { idx[name] = bones.length; bones.push(name); if (gs) for (const g of gs) parts.push([idx[name], g]); };
    const both = (name, gs) => { add(name + 'L', gs); add(name + 'R', gs.map(G.flipX)); };
    add('pelvis', pelvis()); add('tail', tail()); add('abd', abd()); yield; add('chest', chest()); yield; add('neck', neck()); add('head', head()); yield; add('jaw', jaw());
    both('tuskO', tusk(0.17, 1.15)); both('tuskI', tusk(0.12, 0.85)); for (let i = 0; i < 10; i++) both('ant' + i, ant(i)); yield;
    for (const [n, t] of [['A', 1.55], ['B', 1], ['C', 0.92]]) { both('up' + n, armUp(L[n][0], t)); both('fo' + n, armFo(L[n][1], t)); const k = n === 'A' ? 1.05 : 1.2; both('hand' + n, palm(k)); const f = fing(k), c = claw(k); for (let i = 0; i < 4; i++) { both('f' + n + i, f); both('c' + n + i, c); } yield; }
    both('thigh', thigh(L.thigh)); yield; both('shin', shin(L.shin)); both('meta', meta(L.meta)); both('foot', foot()); yield;
    for (const [b, g] of parts) { const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    const geo = G.merge(parts.map(p => p[1]), ['skinIndex', 'skinWeight']);
    return { geo, bones, idx };
  };
}
