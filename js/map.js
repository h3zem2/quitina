// QUITINA — planta do laboratório em grade de 1 m: cada célula tem piso e teto próprios.
// Raios, linha de visão, colisores e busca de caminho.
'use strict';
{
  const W = 70, H = 100, N = W * H;
  const floor = new Float32Array(N), ceil = new Float32Array(N), reg = new Int16Array(N).fill(-1), duct = new Uint8Array(N), blocked = new Uint8Array(N), doorAt = new Int16Array(N).fill(-1), glassAt = new Uint8Array(N), wallCost = new Float32Array(N);
  const I = (x, z) => x + z * W, inside = (x, z) => x >= 0 && z >= 0 && x < W && z < H, open = (x, z) => inside(x, z) && reg[I(x, z)] >= 0;

  // regiões: nome, x0, z0, x1, z1, teto, materiais [parede, piso, forro], cor da tinta
  const REG = [
    ['C1', 4, 25, 60, 27, 3.4, 'wall', 'tile', 'ceil', [1, 1, 1]], ['C2', 4, 7, 60, 9, 3.4, 'wall', 'tile', 'ceil', [0.92, 0.96, 1]], ['C3', 4, 44, 60, 46, 3.4, 'conc', 'plate', 'conc', [0.9, 0.86, 0.8]],
    ['V1N', 14, 10, 16, 24, 3.4, 'wall', 'tile', 'ceil', [0.95, 1, 0.95]], ['V1S', 14, 28, 16, 43, 3.4, 'wall', 'tile', 'ceil', [0.95, 1, 0.95]], ['V2N', 37, 10, 39, 24, 3.4, 'wall', 'tile', 'ceil', [1, 0.97, 0.9]], ['V2S', 37, 28, 39, 43, 3.4, 'conc', 'plate', 'ceil', [1, 0.95, 0.9]], ['V3N', 58, 10, 60, 24, 3.6, 'conc', 'plate', 'conc', [0.95, 0.85, 0.82]], ['V3S', 58, 28, 60, 43, 3.6, 'conc', 'plate', 'conc', [0.95, 0.9, 0.85]],
    ['ENF', 4, 20, 12, 23, 3.4, 'ceram', 'tile', 'ceil', [0.95, 1, 0.97]], ['SERV', 4, 11, 12, 16, 3.6, 'conc', 'plate', 'conc', [0.75, 0.85, 1]], ['ESP', 18, 11, 33, 23, 4.7, 'wall', 'tile', 'conc', [0.9, 1, 0.97]], ['NEC', 41, 11, 47, 23, 3.6, 'ceram', 'ceram', 'conc', [0.88, 0.95, 1]], ['CON', 51, 11, 56, 23, 5.2, 'conc', 'plate', 'conc', [1, 0.8, 0.75]],
    ['VEST', 4, 29, 12, 35, 3.4, 'ceram', 'ceram', 'ceil', [1, 1, 0.92]], ['ARQ', 4, 39, 12, 42, 3.4, 'wall', 'tile', 'ceil', [1, 0.95, 0.85]], ['ADM', 18, 29, 33, 34, 3.6, 'wall', 'tile', 'ceil', [1, 1, 0.95]], ['DEP', 18, 38, 33, 42, 4.4, 'conc', 'conc', 'conc', [0.95, 0.92, 0.85]], ['GER', 41, 29, 56, 42, 6.2, 'conc', 'plate', 'conc', [1, 0.95, 0.85]], ['LOB', 61, 24, 64, 28, 3.8, 'conc', 'plate', 'ceil', [1, 0.95, 0.9]], ['ELEV', 65, 25, 67, 27, 2.9, 'metal', 'plate', 'metal', [0.6, 0.6, 0.6]],
  ].map((r, i) => ({ id: i, name: r[0], x0: r[1], z0: r[2], x1: r[3], z1: r[4], h: r[5], wall: r[6], floor: r[7], ceil: r[8], tint: r[9] }));
  const R = {}; REG.forEach(r => R[r.name] = r.id);
  const put = (x, z, f, c, r) => { const i = I(x, z); floor[i] = f; ceil[i] = c; reg[i] = r; };
  const fill = (x0, z0, x1, z1, f, c, r) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) put(x, z, f, c, r); };
  for (const r of REG) fill(r.x0, r.z0, r.x1, r.z1, 0, r.h, r.id);
  // colunas do salão de espécimes, fosso do gerador
  for (const [x, z] of [[22, 15], [29, 15], [22, 19], [29, 19]]) reg[I(x, z)] = -1;
  fill(46, 34, 51, 38, -1.0, 6.2, R.GER);

  // passagens: [x0,z0,x1,z1, tipo, região, altura] tipo: 'd' porta deslizante, 'o' vão aberto, 'w' janela quebrada, 'g' vidro inteiro
  const PASS = [
    [8, 24, 9, 24, 'd', 'ENF'], [8, 10, 9, 10, 'd', 'SERV'], [13, 13, 13, 14, 'o', 'SERV'],
    [17, 16, 17, 17, 'd', 'ESP'], [34, 20, 36, 21, 'o', 'ESP'], [22, 10, 23, 10, 'd', 'ESP'], [30, 24, 31, 24, 'd', 'ESP'], [20, 24, 23, 24, 'w', 'ESP'], [26, 10, 29, 10, 'g', 'ESP'],
    [40, 14, 40, 15, 'd', 'NEC'], [43, 24, 44, 24, 'd', 'NEC'],
    [57, 19, 57, 20, 'o', 'CON'], [57, 13, 57, 16, 'w', 'CON'], [52, 10, 55, 10, 'g', 'CON'],
    [8, 28, 9, 28, 'o', 'VEST'], [13, 32, 13, 33, 'd', 'VEST'], [13, 40, 13, 41, 'o', 'ARQ'], [8, 43, 9, 43, 'd', 'ARQ'],
    [17, 31, 17, 32, 'd', 'ADM'], [22, 28, 25, 28, 'w', 'ADM'], [29, 28, 30, 28, 'o', 'ADM'], [34, 32, 36, 33, 'o', 'ADM'],
    [21, 43, 22, 43, 'd', 'DEP'], [34, 40, 36, 41, 'd', 'DEP'], [17, 40, 17, 41, 'o', 'DEP'],
    [46, 28, 47, 28, 'd', 'GER'], [40, 39, 40, 40, 'd', 'GER'], [57, 33, 57, 34, 'o', 'GER'], [50, 43, 51, 43, 'd', 'GER'],
  ];
  /* NÍVEL 2: secretaria. Fica na mesma grade, ao sul do laboratório, sem ligação com ele */
  const Z2 = 52, REG2 = [
    ['REC', 44, 67, 61, 80, 4.2, 'wall', 'tile', 'ceil', [1, 0.97, 0.9]], ['EL2', 62, 72, 64, 74, 2.7, 'metal', 'plate', 'metal', [0.6, 0.6, 0.6]], ['ATD', 26, 67, 42, 80, 3.6, 'wall', 'tile', 'ceil', [0.95, 1, 0.97]],
    ['NKA', 8, 63, 60, 65, 3.2, 'wall', 'tile', 'ceil', [0.95, 0.98, 1]], ['NKB', 8, 82, 60, 84, 3.2, 'wall', 'tile', 'ceil', [1, 0.96, 0.9]],
    ['CS1', 52, 54, 60, 61, 3.2, 'ceram', 'tile', 'ceil', [0.92, 1, 0.97]], ['CS2', 43, 54, 50, 61, 3.2, 'ceram', 'tile', 'ceil', [0.95, 1, 0.95]], ['CS3', 34, 54, 41, 61, 3.2, 'ceram', 'tile', 'ceil', [1, 0.98, 0.92]], ['MNT', 26, 54, 32, 61, 3.2, 'conc', 'conc', 'conc', [0.95, 0.9, 0.82]], ['CPD', 14, 54, 24, 61, 3.4, 'wall', 'plate', 'conc', [0.8, 0.9, 1]], ['ESC', 8, 54, 12, 61, 4.6, 'conc', 'conc', 'conc', [0.9, 0.88, 0.84]],
    ['ARC', 14, 67, 24, 74, 3.2, 'wall', 'tile', 'ceil', [1, 0.93, 0.8]], ['REU', 14, 76, 24, 80, 3.2, 'wall', 'tile', 'ceil', [1, 0.95, 0.88]], ['WCS', 8, 67, 12, 73, 3, 'ceram', 'ceram', 'ceil', [1, 1, 0.92]], ['COP', 8, 75, 12, 80, 3, 'ceram', 'tile', 'ceil', [1, 0.97, 0.88]],
    ['OPN', 36, 86, 60, 96, 3.4, 'wall', 'tile', 'ceil', [0.97, 1, 0.95]], ['DIR', 26, 86, 33, 89, 3.2, 'wall', 'tile', 'ceil', [1, 0.92, 0.8]], ['OBS', 26, 91, 33, 94, 2.7, 'conc', 'plate', 'conc', [0.72, 0.8, 0.82]], ['FIN', 14, 86, 24, 94, 3.2, 'wall', 'tile', 'ceil', [1, 0.97, 0.9]], ['DML', 8, 86, 12, 94, 3.2, 'conc', 'conc', 'conc', [0.9, 0.88, 0.82]], ['PRI', 1, 72, 5, 94, 4, 'conc', 'plate', 'conc', [0.85, 0.88, 0.9]],
  ];
  const lab = REG.length + 5; /* os cinco dutos entram antes: os números das regiões do nível 1 não mudam */
  REG2.forEach((q, i) => { const id = lab + i; R[q[0]] = id; fill(q[1], q[2], q[3], q[4], 0, q[5], id); }); for (let z = 72; z <= 74; z++) for (let x = 62; x <= 64; x++) floor[I(x, z)] = -0.25;
  const P1 = PASS.length; PASS.push(
    [50, 66, 53, 66, 'o', 'REC'], [45, 66, 46, 66, 'o', 'REC'], [52, 81, 55, 81, 'o', 'REC'], [43, 69, 43, 71, 'o', 'REC'], [43, 76, 43, 78, 'w', 'REC'],
    [33, 66, 34, 66, 'd', 'ATD'], [33, 81, 34, 81, 'o', 'ATD'], [25, 70, 25, 71, 'o', 'ARC'], [18, 66, 19, 66, 'd', 'ARC'], [18, 75, 19, 75, 'o', 'REU'], [20, 81, 21, 81, 'd', 'REU'], [9, 66, 10, 66, 'o', 'WCS'], [9, 81, 10, 81, 'o', 'COP'], [13, 77, 13, 78, 'o', 'COP'],
    [55, 62, 56, 62, 'd', 'CS1'], [46, 62, 47, 62, 'd', 'CS2'], [37, 62, 38, 62, 'o', 'CS3'], [42, 57, 42, 59, 'w', 'CS3'], [29, 62, 30, 62, 'd', 'MNT'], [18, 62, 19, 62, 'd', 'CPD'], [21, 62, 23, 62, 'g', 'CPD'], [9, 62, 10, 62, 'o', 'ESC'],
    [42, 85, 43, 85, 'o', 'OPN'], [54, 85, 55, 85, 'o', 'OPN'], [46, 85, 50, 85, 'w', 'OPN'], [28, 85, 29, 85, 'd', 'DIR'], [18, 85, 19, 85, 'o', 'FIN'], [9, 85, 10, 85, 'd', 'DML'],
    [27, 90, 30, 90, 'v', 'OBS'], [32, 90, 32, 90, 'm', 'OBS'], [6, 82, 7, 84, 'b', 'PRI']);
  const vis = new Int16Array(N); for (let i = 0; i < N; i++) vis[i] = reg[i];
  const doors = [], windows = []; let pk = 0;
  for (const [x0, z0, x1, z1, t, r] of PASS) {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) vis[I(x, z)] = 100 + pk; pk++;
    const w = t === 'w' || t === 'g' || t === 'v'; fill(x0, z0, x1, z1, w ? 0.95 : 0, w ? 2.55 : t === 'm' ? 2.15 : 2.6, R[r]);
    const horiz = z1 - z0 === 0 && x1 > x0 && !(x1 - x0 === 2 && z1 > z0); // vão ao longo de X
    const alongX = z0 === z1 && x0 !== x1;
    if (t === 'd') { let cx = (x0 + x1 + 1) / 2, cz = (z0 + z1 + 1) / 2; const c = []; if (alongX) for (let x = x0; x <= x1; x++) c.push([x, z0]); else { const mx = Math.floor((x0 + x1) / 2); cx = mx + 0.5; for (let z = z0; z <= z1; z++) c.push([mx, z]); } doors.push({ id: doors.length, cx, cz, alongX, vis: 99 + pk, cells: c, open: 0, target: 0, reg: R[r], broken: false }); }
    if (w) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (t !== 'w') glassAt[I(x, z)] = 1; windows.push({ x0, z0, x1, z1, alongX, vis: 99 + pk, broken: t === 'w', reg: R[r] }); }
  }
  for (const d of doors) for (const [x, z] of d.cells) doorAt[I(x, z)] = d.id;

  // dutos: [células], piso
  const ductRegs = []; const mkDuct = (name, f, segs, mouths) => { const id = REG.length; REG.push({ id, name, duct: true, h: 1.2, wall: 'rust', floor: 'rust', ceil: 'rust', tint: [0.8, 0.8, 0.8], x0: 99, z0: 99, x1: 0, z1: 0 }); R[name] = id; for (const [x0, z0, x1, z1] of segs) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { put(x, z, f, f + 1.18, id); duct[I(x, z)] = 1; vis[I(x, z)] = id; const g = REG[id]; g.x0 = Math.min(g.x0, x); g.x1 = Math.max(g.x1, x); g.z0 = Math.min(g.z0, z); g.z1 = Math.max(g.z1, z); } ductRegs.push({ id, f, mouths }); };
  // boca: x, z da célula de saída + direção para fora
  mkDuct('DA', 0, [[35, 13, 35, 18], [34, 13, 34, 13], [36, 18, 36, 18]], [[34, 13, -1, 0], [36, 18, 1, 0]]);
  mkDuct('DB', 0, [[35, 28, 35, 31], [35, 34, 35, 36], [21, 36, 35, 36], [21, 35, 21, 35], [28, 37, 28, 37], [36, 36, 36, 36]], [[35, 28, 0, -1], [35, 31, 0, 1], [35, 34, 0, -1], [21, 35, 0, -1], [28, 37, 0, 1], [36, 36, 1, 0]]);
  mkDuct('DC', 0, [[49, 13, 49, 24], [48, 21, 48, 21], [50, 13, 50, 13]], [[49, 24, 0, 1], [48, 21, -1, 0], [50, 13, 1, 0]]);
  mkDuct('DD', 0.9, [[6, 37, 13, 37], [6, 36, 6, 36], [11, 38, 11, 38]], [[13, 37, 1, 0], [6, 36, 0, -1], [11, 38, 0, 1]]);
  mkDuct('DF', 0.9, [[5, 18, 13, 18], [5, 17, 5, 17], [10, 19, 10, 19]], [[13, 18, 1, 0], [5, 17, 0, -1], [10, 19, 0, 1]]);

  REG2.forEach((q, i) => { if (REG.length !== lab + i) throw Error('regiões fora de ordem'); REG.push({ id: lab + i, name: q[0], x0: q[1], z0: q[2], x1: q[3], z1: q[4], h: q[5], wall: q[6], floor: q[7], ceil: q[8], tint: q[9], l2: true }); });

  // ---------- colisores (props) ----------
  const cols = [], buckets = new Map();
  const addCol = (c) => { cols.push(c); c.on = true; for (let z = Math.floor(c.z0); z <= Math.floor(c.z1); z++) for (let x = Math.floor(c.x0); x <= Math.floor(c.x1); x++) { const k = I(x, z); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(c); } return c; };
  const near = (x, z, r, f) => { const seen = new Set(); for (let k = Math.floor(z - r); k <= Math.floor(z + r); k++) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) { const b = inside(i, k) && buckets.get(I(i, k)); if (b) for (const c of b) if (c.on && !seen.has(c)) { seen.add(c); f(c); } } };

  // raio na grade (piso, teto, paredes). devolve {d,pos,nrm} ou null
  const ray = (o, d, max, skipDoors) => {
    let x = Math.floor(o.x), z = Math.floor(o.z); if (!open(x, z)) return null;
    const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1, ix = Math.abs(d.x) < 1e-9 ? 1e9 : 1 / Math.abs(d.x), iz = Math.abs(d.z) < 1e-9 ? 1e9 : 1 / Math.abs(d.z);
    let tx = (d.x > 0 ? x + 1 - o.x : o.x - x) * ix, tz = (d.z > 0 ? z + 1 - o.z : o.z - z) * iz, t = 0;
    const hit = (t, nx, ny, nz) => ({ d: t, pos: new THREE.Vector3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t), nrm: new THREE.Vector3(nx, ny, nz) });
    for (let k = 0; k < 160; k++) {
      const i = I(x, z), te = Math.min(tx, tz);
      if (d.y < 0) { const tf = (floor[i] - o.y) / d.y; if (tf >= t - 1e-4 && tf <= te && tf <= max) return hit(Math.max(tf, 0), 0, 1, 0); }
      if (d.y > 0) { const tc = (ceil[i] - o.y) / d.y; if (tc >= t - 1e-4 && tc <= te && tc <= max) return hit(Math.max(tc, 0), 0, -1, 0); }
      if (te > max) return null;
      const ax = tx < tz; if (ax) { x += sx; t = tx; tx += ix; } else { z += sz; t = tz; tz += iz; }
      const y = o.y + d.y * t; if (!open(x, z)) return hit(t, ax ? -sx : 0, 0, ax ? 0 : -sz);
      const j = I(x, z); if (y < floor[j] || y > ceil[j]) return hit(t, ax ? -sx : 0, 0, ax ? 0 : -sz);
      if (!skipDoors && doorAt[j] >= 0 && doors[doorAt[j]].open < 0.35) return hit(t, ax ? -sx : 0, 0, ax ? 0 : -sz);
    }
    return null;
  };
  // linha de visão entre dois pontos (props altos também tapam)
  const los = (a, b, props = true) => {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz); if (L < 0.01) return true;
    const d = new THREE.Vector3(dx / L, dy / L, dz / L), h = ray(a, d, L); if (h && h.d < L - 0.05) return false;
    if (props) { const n = Math.ceil(L / 0.8); for (let i = 1; i < n; i++) { const t = i / n, x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t, bk = buckets.get(I(Math.floor(x), Math.floor(z))); if (bk) for (const c of bk) if (c.on && c.solid && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y > c.y0 && y < c.y1) return false; } }
    return true;
  };
  const cellFloor = (x, z) => { const i = Math.floor(x), k = Math.floor(z); return open(i, k) ? floor[I(i, k)] : 0; }, cellCeil = (x, z) => { const i = Math.floor(x), k = Math.floor(z); return open(i, k) ? ceil[I(i, k)] : 3; };

  // ---------- navegação ----------
  const bakeNav = () => {
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = I(x, z); blocked[i] = 0; if (reg[i] < 0) { blocked[i] = 1; continue; } if (glassAt[i]) { blocked[i] = 1; continue; } if (floor[i] < -0.5) { blocked[i] = 2; continue; } near(x + 0.5, z + 0.5, 0.3, (c) => { if (c.y1 > floor[i] + 0.45 && c.y0 < floor[i] + 1.6 && !c.soft && c.x0 < x + 0.8 && c.x1 > x + 0.2 && c.z0 < z + 0.8 && c.z1 > z + 0.2) blocked[i] = 2; }); }
    for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const i = I(x, z); if (blocked[i]) continue; let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (blocked[I(x + a, z + b)]) n++; wallCost[i] = duct[i] ? 1.2 : n * 0.28; if (floor[i] > 0.5 && !duct[i]) wallCost[i] += 3; }
  };
  const DIR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  const g = new Float32Array(N), from = new Int32Array(N), stamp = new Int32Array(N); let st = 0;
  const heap = []; const push = (n, f) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
  /* A*. o: {ceil:ignora props, duct:permite dutos, cost:Float32Array extra, player:evita passar por cima do jogador} */
  const nearestOpen = (x, z, o = {}) => { x = Math.floor(x); z = Math.floor(z); const ok = (a, b) => inside(a, b) && (o.ceil ? reg[I(a, b)] >= 0 && !glassAt[I(a, b)] && (blocked[I(a, b)] !== 1) : !blocked[I(a, b)]) && (o.duct !== false || !duct[I(a, b)]); if (ok(x, z)) return I(x, z); for (let r = 1; r < 6; r++) { let best = -1, bd = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r && ok(x + a, z + b)) { const d = a * a + b * b; if (d < bd) { bd = d; best = I(x + a, z + b); } } if (best >= 0) return best; } return -1; };
  const path = (x0, z0, x1, z1, o = {}) => {
    const s = nearestOpen(x0, z0, o), e = nearestOpen(x1, z1, o); if (s < 0 || e < 0) return null; st++; heap.length = 0; g[s] = 0; from[s] = -1; stamp[s] = st; const ex = e % W, ez = (e / W) | 0; push(s, 0); const closed = new Uint8Array(N); let it = 0;
    while (heap.length && it++ < 6000) {
      const [, n] = pop(); if (closed[n]) continue; closed[n] = 1; if (n === e) { const out = []; let c = e; while (c >= 0) { out.push([c % W + 0.5, ((c / W) | 0) + 0.5]); c = from[c]; } return out.reverse(); }
      const x = n % W, z = (n / W) | 0;
      for (const [a, b, c] of DIR) {
        const X = x + a, Z = z + b, m = I(X, Z); if (!inside(X, Z) || closed[m]) continue; const bl = blocked[m]; if (bl === 1 || (bl && !o.ceil)) continue; if (duct[m] && o.duct === false) continue;
        if (a && b && (blocked[I(X, z)] || blocked[I(x, Z)] || duct[m] || duct[n])) continue; if (o.ceil && !duct[m] && ceil[m] - floor[m] < 1) continue;
        let k = c + wallCost[m] * c + (o.cost ? o.cost[m] : 0); if (doorAt[m] >= 0 && doors[doorAt[m]].open < 0.5) k += o.quiet ? 6 : 1.5; const ng = g[n] + k; if (stamp[m] !== st || ng < g[m]) { stamp[m] = st; g[m] = ng; from[m] = n; push(m, ng + Math.hypot(X - ex, Z - ez)); }
      }
    }
    return null;
  };
  /* distâncias por andar (BFS ponderado simples) a partir de um ponto */
  const flood = (x, z, max = 60, o = {}) => { const s = nearestOpen(x, z, o), D = new Float32Array(N).fill(1e9); if (s < 0) return D; const q = [s]; D[s] = 0; for (let h = 0; h < q.length; h++) { const n = q[h], X = n % W, Z = (n / W) | 0; if (D[n] > max) continue; for (let i = 0; i < 4; i++) { const a = X + DIR[i][0], b = Z + DIR[i][1], m = I(a, b); if (!inside(a, b) || blocked[m] || (o.duct === false && duct[m])) continue; if (D[m] > D[n] + 1) { D[m] = D[n] + 1; q.push(m); } } } return D; };

  G.map = { W, H, N, I, vis, REG, R, floor, ceil, reg, duct, blocked, doorAt, glassAt, doors, windows, ductRegs, open, inside, cols, addCol, near, ray, los, cellFloor, cellCeil, bakeNav, path, flood, nearestOpen, wallCost, PASS, P1, Z2 };
}
