// QUITINA — celular: escolha do aparelho, analógico, câmera no dedo e botões. No desktop nada disso aparece
'use strict';
{
  const $ = (q) => document.querySelector(q), { clamp } = G;
  G.mob = false;
  // celular e tablet carregam texturas menores: a escolha do aparelho só vem depois do carregamento
  G.lite = matchMedia('(hover:none) and (pointer:coarse)').matches;
  // campo de visão: tela comprida demais estica as bordas, tela em pé fica estreita
  G.baseFov = () => { const f = G.opt.fov, a = G.game.cam.aspect; if (!G.mob) return f; const t = Math.tan(f * Math.PI / 360); return a > 16 / 9 ? Math.atan(t * 16 / 9 / a) * 360 / Math.PI : a < 1 ? Math.min(100, f * 1.22) : f; };

  const I = {
    use: '<path d="M8 13V5.500a1.500 1.500 0 0 1 3 0V11M11 11V3.700a1.500 1.500 0 0 1 3 0V11M14 11V5.200a1.500 1.500 0 0 1 3 0V13M17 9a1.500 1.500 0 0 1 3 0v6c0 4-2.500 6.500-6 6.500-3 0-4.700-1.300-6-3.700L5.200 13.300c-.8-1.500 1-2.600 2-1.400L8 13"/>',
    up: '<path d="M3 20.500h7v-6h6v-5h5"/><path d="M6 9.500V3M3 6l3-3 3 3"/>',
    duck: '<path d="M4 4l8 6 8-6M4 11l8 6 8-6M4 20.500h16"/>',
    lamp: '<path d="M1.500 9.500h9L15 6v12l-4.500-3.500h-9zM5.500 12h2M18.500 8l3.500-2M19 12h4M18.500 16l3.500 2"/>',
    flash: '<path d="M13 2L5 13.500h6L10 22l9-12.500h-6.500z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    run: '<path d="M5 13l7-6 7 6M5 19l7-6 7 6"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  const el = document.createElement('div'); el.id = 'tc'; el.hidden = true;
  el.innerHTML = `<div id="stk"><span id="stkR">${svg('run')}</span><i></i></div>` + [['use', 'Usar'], ['up', 'Subir ou deslizar'], ['duck', 'Agachar'], ['lamp', 'Lanterna'], ['flash', 'Clarão, segure'], ['pause', 'Pausar']].map(([k, n]) => `<button type="button" class="tb" id="t-${k}" data-k="${k}" aria-label="${n}" tabindex="-1">${svg(k)}</button>`).join('') + '<div id="brL" aria-hidden="true"></div><div id="brR" aria-hidden="true"></div>';
  $('#hud').before(el);
  const stk = $('#stk'), nub = stk.querySelector('i'), B = (k) => $('#t-' + k);

  // frases com tecla viram frases com gesto
  const TX = [
    [/^<kbd>W<\/kbd>.*correr$/, 'Dedo esquerdo anda. Empurre bem para cima para correr'],
    [/^<kbd>F<\/kbd> lanterna.*agachar$/, 'Dedo direito olha. Você pode arrastar por cima dos botões também'],
    [/^Segure o botão esquerdo do mouse.*/, 'Segure o raio e mire para soltar um clarão'],
    [/^Segure o botão esquerdo e aponte.*/, 'Segure o raio e aponte na cara dele'],
    [/^<kbd>R<\/kbd> trocar a pilha$/, 'Toque na pilha para trocar'], [/^<kbd>Q<\/kbd> usar.*/, 'Toque no kit médico para se curar'], [/^<kbd>T<\/kbd> beber.*/, 'Toque na lata para beber'],
    [/^<kbd>A<\/kbd> onda da esquerda.*/, 'Toque no lado da onda quando ela encostar no arco'], [/<kbd>T<\/kbd> para beber/, 'Toque na lata para beber'], [/<kbd>R<\/kbd> troca a pilha/, 'Toque na pilha para trocar'],
  ];
  G.txt = (t) => { if (!G.mob || !t) return t; for (const [a, b] of TX) if (a.test(t)) return t.replace(a, b); return t; };

  const T = G.touch = { on: false, x: 0, y: 0, run: false, ptr: new Map(), stick: null };
  const buzz = (n) => { if (G.opt.vib && navigator.vibrate) try { navigator.vibrate(n); } catch (e) { } };
  const RAD = () => 52 * (G.opt.btn || 1);

  T.set = (mob) => {
    G.mob = mob; document.body.classList.toggle('mob', mob); G.hud.device(); const g = G.game; g.scl = mob ? 0.7 : 1; T.reset(); g.applyOpt();
    if (mob) { try { const d = document.documentElement, p = d.requestFullscreen && !document.fullscreenElement && d.requestFullscreen({ navigationUI: 'hide' }); if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => { }); } catch (e) { } }
  };
  T.reset = () => { T.ptr.clear(); T.stick = null; T.x = T.y = 0; T.run = false; const g = G.game; if (g) for (const k of ['ShiftLeft', 'KeyG']) g.keys.delete(k); stk.classList.remove('on', 'run'); stk.style.transform = nub.style.transform = ''; el.querySelectorAll('.dn').forEach(b => b.classList.remove('dn')); };

  const moveStick = (p) => {
    const R = RAD(), dx = p.x - p.x0, dy = p.y - p.y0, d = Math.hypot(dx, dy), k = d > R ? R / d : 1, m = clamp((d / R - 0.16) / 0.84); nub.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    T.x = d > 1 ? dx / d * m : 0; T.y = d > 1 ? -dy / d * m : 0; const up = d > 1 ? -dy / d : 0, was = T.run; T.run = up > 0.45 && d > R * (T.run ? 1.05 : 1.4); if (T.run !== was) { stk.classList.toggle('run', T.run); G.game.keys[T.run ? 'add' : 'delete']('ShiftLeft'); if (T.run) buzz(8); }
  };
  const tap = { up: 'Space', duck: 'KeyC', lamp: 'KeyF' };
  const down = (e) => {
    if (!T.on) return; e.preventDefault(); const g = G.game, b = e.target.closest('.tb'), k = b && b.dataset.k; try { el.setPointerCapture(e.pointerId); } catch (_) { }
    if (k === 'pause') { g.pause(); return; } const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, k, b, look: true, t: e.timeStamp };
    if (b) { b.classList.add('dn'); buzz(8); if (tap[k]) g.press(tap[k]); else if (k === 'flash') g.keys.add('KeyG'); else if (k === 'use' && T.use) g.press(T.use); }
    else if (g.pl.brg.on) { p.look = false; const r = e.clientX > innerWidth / 2; g.press(r ? 'KeyD' : 'KeyA'); const q = r ? $('#brR') : $('#brL'); q.classList.remove('hit'); void q.offsetWidth; q.classList.add('hit'); }
    else if (!T.stick && !g.pl.hide && e.clientX < innerWidth * 0.44 && e.clientY > innerHeight * 0.25) { p.look = false; p.st = true; T.stick = p; const c = T.home || (T.home = homeOf()); stk.style.transform = `translate(${p.x - c.x}px,${p.y - c.y}px)`; stk.classList.add('on'); }
    T.ptr.set(e.pointerId, p);
  };
  const homeOf = () => { const t = stk.style.transform; stk.style.transform = 'none'; const r = stk.getBoundingClientRect(); stk.style.transform = t; return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const move = (e) => {
    const p = T.ptr.get(e.pointerId); if (!p) return; e.preventDefault(); const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (p.st) { moveStick(p); return; } if (!p.look) return;
    // devagar mira fino, arrastão rápido vira o corpo. A tela menor compensa o dedo mais curto
    const g = G.game, ms = clamp(e.timeStamp - p.t, 4, 120), v = Math.hypot(dx, dy) / ms; p.t = e.timeStamp; p.v = (p.v || 0) * 0.4 + v * 0.6; const s = 0.013 * G.opt.tsens * G.lerp(0.75, 2, clamp((p.v - 0.12) / 1.1)) * clamp(390 / Math.min(innerWidth, innerHeight), 0.6, 1.2); g.mx += dx * s; g.my += dy * s * 0.7 * (G.opt.inv ? -1 : 1);
  };
  const up = (e) => {
    const p = T.ptr.get(e.pointerId); if (!p) return; T.ptr.delete(e.pointerId); if (p.b) { p.b.classList.remove('dn'); if (p.k === 'flash') G.game.keys.delete('KeyG'); }
    if (p.st) { T.stick = null; T.x = T.y = 0; T.run = false; G.game.keys.delete('ShiftLeft'); stk.classList.remove('on', 'run'); stk.style.transform = nub.style.transform = ''; }
  };
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up); el.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const [q, k] of [['#ener', 'KeyT'], ['#med', 'KeyQ'], ['#bat', 'KeyR'], ['#cell', 'KeyR']]) $(q).addEventListener('pointerdown', (e) => { if (T.on) { e.preventDefault(); buzz(8); G.game.press(k); } });
  addEventListener('resize', () => { T.home = null; if (G.mob) T.reset(); }); document.addEventListener('visibilitychange', () => { if (G.mob && document.hidden && G.game.state === 'play') G.game.pause(); });

  // estado dos botões, uma vez por quadro
  const last = {}, set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } }, cls = (k, c, v) => set(k + c, !!v, v => B(k).classList.toggle(c, v));
  T.tick = (g) => {
    if (!G.mob) { if (T.on) { T.on = false; el.hidden = true; T.reset(); } return; } const P = g.pl, on = g.state === 'play' && !P.dead && !P.lock; if (on !== T.on) { T.on = on; el.hidden = !on; T.reset(); T.home = null; } set('pt', innerHeight > innerWidth, v => document.body.classList.toggle('pt', v)); if (!on) { T.hp = P.hp; return; }
    const t = g.target, hid = !!P.hide, br = P.brg.on; T.use = t && t.key ? { E: 'KeyE', C: 'KeyC', 'Espaço': 'Space' }[t.key] : null; cls('use', 'go', T.use); set('ul', t && t.key ? t.label : 'Usar', v => B('use').setAttribute('aria-label', v)); cls('duck', 'act', P.crouch); cls('lamp', 'act', P.light); cls('up', 'go', T.use === 'Space');
    const ready = Math.ceil(P.batt / 20) >= 3 && !(P.fcd > 0); cls('flash', 'no', !ready); set('cd', P.fcd > 0 ? Math.round((1 - P.fcd / G.diff.fcool) * 60) : ready ? 60 : 0, v => B('flash').style.setProperty('--f', v / 60)); set('hid', hid, v => el.classList.toggle('hid', v)); set('br', br, v => { el.classList.toggle('br', v); document.body.classList.toggle('brg', v); if (v && T.stick) T.reset(); });
    if (hid && T.stick) T.reset(); if (P.hp < (T.hp ?? 100) - 4) buzz([70, 40, 90]); T.hp = P.hp;
  };
}
