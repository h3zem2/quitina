// QUITINA — texturas procedurais: superfícies geradas na GPU, sangue/placas/telas em canvas
'use strict';
{
  const LIB = /* glsl */`
  precision highp float; precision highp int;
  uniform float uSize, uSeed, uPx; uniform int uMode; in vec2 vUv; out vec4 o;
  uvec2 pcg(uvec2 v){ v=v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; return v; }
  vec2 h2(vec2 p){ return vec2(pcg(uvec2(ivec2(p)+ivec2(4096+int(uSeed)*37))))/4294967295.; }
  float h1(vec2 p){ return h2(p).x; }
  float vn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 j=mod(i+1.,per); i=mod(i,per);
    return mix(mix(h1(i),h1(vec2(j.x,i.y)),f.x),mix(h1(vec2(i.x,j.y)),h1(j),f.x),f.y); }
  float fbm(vec2 p,float per,int oc){ float a=.5,s=0.,t=0.; for(int i=0;i<oc;i++){ s+=a*vn(p,per); t+=a; p=p*2.+vec2(17.,31.); per*=2.; a*=.5; } return s/t; }
  // celular: F1, F2, id
  vec3 wor(vec2 p,float per){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,per),q=g+h2(c)-f; float d=dot(q,q); if(d<a){b=a;a=d;id=h1(c+99.);} else if(d<b)b=d; } return vec3(sqrt(a),sqrt(b),id); }
  float crack(vec2 uv,float per,float w){ vec2 p=uv*per; p+=(vec2(fbm(uv*per*2.,per*2.,3),fbm(uv*per*2.+9.,per*2.,3))-.5)*.9; vec3 c=wor(p,per); return 1.-smoothstep(0.,w,c.y-c.x); }
  float line(float x,float w){ return 1.-smoothstep(w*.5,w,abs(x)); }
  struct S{ vec3 a; float h,r,m,ao; };
  `;
  const MAIN = /* glsl */`
  void main(){ S s=surf(vUv);
    if(uMode==0) o=vec4(max(s.a,0.),1.);
    else if(uMode==1) o=vec4(clamp(s.ao,0.,1.),clamp(s.r,.04,1.),clamp(s.m,0.,1.),1.);
    else { float e=uPx; float hx=surf(vUv+vec2(e,0.)).h-surf(vUv-vec2(e,0.)).h, hy=surf(vUv+vec2(0.,e)).h-surf(vUv-vec2(0.,e)).h; vec3 n=normalize(vec3(-hx/(2.*e*uSize),-hy/(2.*e*uSize),1.)); o=vec4(n*.5+.5,1.); } }`;

  // cada superfície: tamanho em metros + receita
  const SURF = {
    // painel de parede de laboratório: 3 m x 3 m
    wall: [3, /* glsl */`S surf(vec2 uv){ S s; vec2 m=uv*3.; s.m=0.; s.ao=1.;
      float n=fbm(uv*6.,6.,5), n2=fbm(uv*24.,24.,4), st=fbm(vec2(uv.x*40.,uv.y*2.),40.,4);
      vec3 cream=vec3(.40,.40,.355), green=vec3(.135,.185,.165);
      float low=smoothstep(1.095,1.09,m.y); s.a=mix(cream,green,low); s.r=.52+n2*.18; s.h=n2*.0006;
      float sx=abs(fract(m.x/1.5+.5)-.5)*1.5, sy=min(abs(m.y-1.14),abs(m.y-2.96));
      float seam=line(sx,.012)*step(1.2,m.y)+line(m.y-2.1,.012)*step(1.2,m.y); s.h-=seam*.004; s.a*=1.-.75*clamp(seam,0.,1.);
      vec2 rv=vec2(abs(sx-.07),abs(fract(m.y/.45)-.5)*.45); float riv=smoothstep(.014,.008,length(rv))*step(1.25,m.y); s.h+=riv*.003; s.a*=1.-riv*.3;
      float rail=smoothstep(.05,.044,abs(m.y-1.14)); s.h+=rail*.022*sqrt(clamp(1.-pow(abs(m.y-1.14)/.052,2.),0.,1.)); s.a=mix(s.a,vec3(.05,.05,.052),rail); s.r=mix(s.r,.38,rail); s.m=rail*.4;
      float bb=smoothstep(.17,.165,m.y); s.h+=bb*.012; s.a=mix(s.a,vec3(.035,.036,.04),bb); s.r=mix(s.r,.45,bb);
      float chip=smoothstep(.60,.64,fbm(uv*9.+3.,9.,6)+low*.035-rail*.3); vec3 conc=vec3(.16,.15,.135)*(.6+.7*n2); s.a=mix(s.a,conc,chip); s.h-=chip*.004; s.r=mix(s.r,.95,chip);
      float ck=crack(uv,4.,.035)*smoothstep(.45,.6,n); s.h-=ck*.005; s.a*=1.-ck*.8;
      float drip=smoothstep(.56,.8,st)*smoothstep(.25,.9,uv.y+n*.35); s.a=mix(s.a,vec3(.085,.05,.025),drip*.62); s.r=mix(s.r,.75,drip);
      float dirt=smoothstep(.9,0.,m.y)*(.35+n*.9)+smoothstep(.42,.75,n)*.55; s.a*=1.-clamp(dirt,0.,.82); s.r+=dirt*.2;
      s.ao=1.-seam*.5-ck*.4; return s; }`],
    // concreto: 3 m
    conc: [3, /* glsl */`S surf(vec2 uv){ S s; vec2 m=uv*3.; s.m=0.; float n=fbm(uv*5.,5.,6), n2=fbm(uv*40.,40.,3);
      s.a=vec3(.17,.165,.155)*(.45+n*.9)*(.8+.4*n2); s.h=n*.006+n2*.0012; s.r=.88-n*.15;
      float jx=abs(fract(m.x/1.5+.5)-.5)*1.5, jy=abs(fract(m.y/1.5+.5)-.5)*1.5; float j=max(line(jx,.014),line(jy,.014)); s.h-=j*.006; s.a*=1.-j*.6;
      vec2 q=(fract(m/1.5)-.5)*1.5; q=abs(q)-.45; float ho=smoothstep(.032,.024,length(q)); s.h-=ho*.012; s.a*=1.-ho*.7;
      float ck=crack(uv,3.,.03)*smoothstep(.42,.56,n); s.h-=ck*.01; s.a*=1.-ck*.85;
      float pit=smoothstep(.72,.8,vn(uv*90.,90.)); s.h-=pit*.0025; s.a*=1.-pit*.4;
      float st=smoothstep(.5,.85,fbm(vec2(uv.x*26.,uv.y*2.),26.,4)); s.a=mix(s.a,vec3(.05,.035,.022),st*.55); float wet=smoothstep(.62,.72,fbm(uv*4.+8.,4.,4)); s.r-=wet*.45; s.a*=1.-wet*.45;
      s.ao=1.-ck*.5-j*.3; return s; }`],
    // piso vinílico/cerâmico 50 cm: 2 m
    tile: [2, /* glsl */`S surf(vec2 uv){ S s; s.m=0.; vec2 g=uv*4., id=mod(floor(g),4.), f=fract(g)-.5; vec2 rnd=h2(id+3.); float n=fbm(uv*6.,6.,5), n2=fbm(uv*48.,48.,3);
      float gr=max(line(.5-abs(f.x),.018),line(.5-abs(f.y),.018)); float dk=step(.5,mod(id.x+id.y,2.));
      s.a=mix(vec3(.235,.235,.215),vec3(.115,.13,.125),dk)*(.8+rnd.x*.35); s.h=(rnd.y-.5)*.002+dot(f,rnd-.5)*.004; s.r=.34+n2*.2;
      float brk=step(.8,h1(id+17.)); vec2 cp=uv; float ck=crack(cp,8.,.05)*max(brk,smoothstep(.55,.62,n)); s.h-=ck*.004; s.a*=1.-ck*.8;
      float miss=step(.93,h1(id+41.))*(1.-gr); s.a=mix(s.a,vec3(.075,.068,.06)*(.5+n2),miss); s.h-=miss*.008; s.r=mix(s.r,.95,miss);
      s.a=mix(s.a,vec3(.03,.026,.022),gr*.9); s.h-=gr*.003; s.r=mix(s.r,.9,gr);
      float d=smoothstep(.35,.75,n); s.a*=1.-d*.62; s.r+=d*.28; float mud=smoothstep(.55,.7,fbm(uv*3.+5.,3.,6)); s.a=mix(s.a,vec3(.045,.035,.026)*(.7+n2*.6),mud*.7); s.r=mix(s.r,.8,mud*.7);
      float pud=smoothstep(.6,.66,fbm(uv*2.+11.,2.,5)); s.r=mix(s.r,.06,pud); s.a*=1.-pud*.5; s.h=mix(s.h,.0,pud*.85);
      s.ao=1.-gr*.4-ck*.3; return s; }`],
    // chapa xadrez: 1.5 m
    plate: [1.5, /* glsl */`S surf(vec2 uv){ S s; float n=fbm(uv*5.,5.,5), n2=fbm(uv*40.,40.,3); vec2 g=uv*24.; vec2 id=floor(g), f=fract(g)-.5; float fl=mod(id.x+id.y,2.); f=fl>.5?f:f.yx; f=mat2(.7071,.7071,-.7071,.7071)*f; float lz=smoothstep(.5,.38,length(f*vec2(1.,3.6)));
      vec2 j=abs(fract(uv+.5)-.5); float jn=min(j.x,j.y)*1.5; float seam=line(jn,.012); vec2 bq=abs(fract(uv+.5)-.5)*1.5-.05; float bolt=smoothstep(.018,.012,length(bq));
      s.h=lz*.0028-seam*.006+bolt*.004; s.a=vec3(.17,.172,.175)*(.65+n2*.5)*(1.+lz*.35); s.m=.85; s.r=.42+n2*.2-lz*.1;
      float ru=smoothstep(.5,.68,fbm(uv*4.+3.,4.,6)-lz*.05); s.a=mix(s.a,mix(vec3(.13,.05,.018),vec3(.055,.025,.014),n2),ru); s.m=mix(s.m,.1,ru); s.r=mix(s.r,.92,ru); s.h+=ru*n2*.001;
      float oil=smoothstep(.62,.7,fbm(uv*3.+21.,3.,5)); s.a*=1.-oil*.5; s.r=mix(s.r,.1,oil); s.a*=1.-seam*.8; s.ao=1.-seam*.5; return s; }`],
    // forro 60 cm: 2.4 m
    ceil: [2.4, /* glsl */`S surf(vec2 uv){ S s; vec2 g=uv*4., id=mod(floor(g),4.), f=abs(fract(g)-.5); float n=fbm(uv*5.,5.,5), n2=fbm(uv*50.,50.,3); float t=max(f.x,f.y); float bar=smoothstep(.476,.48,t);
      s.a=vec3(.30,.295,.265)*(.7+n2*.45); s.h=n2*.0025; s.r=.95; s.m=0.; float pin=smoothstep(.76,.8,vn(uv*130.,130.)); s.h-=pin*.004; s.a*=1.-pin*.55;
      float edge=smoothstep(.44,.475,t); s.h-=edge*.006; vec2 rn=h2(id+7.); float sag=rn.x; s.h-=sag*.02*(1.-t*2.);
      float stn=smoothstep(.48,.6,n); float ring=smoothstep(.03,.0,abs(n-.55)); s.a=mix(s.a,vec3(.13,.082,.04)*(.7+n2*.5),stn*.75); s.a*=1.-ring*.5;
      float miss=step(.86,rn.y)*(1.-bar); s.a=mix(s.a,vec3(.006),miss); s.h-=miss*.05*smoothstep(.476,.43,t); s.ao=1.-miss*.85-edge*.3;
      s.a=mix(s.a,vec3(.16,.16,.155)*(.6+n*.6),bar); s.h+=bar*.006; s.r=mix(s.r,.5,bar); s.m=bar*.6; return s; }`],
    // metal pintado neutro (tingido por cor de vértice): 1 m
    metal: [1, /* glsl */`S surf(vec2 uv){ S s; float n=fbm(uv*4.,4.,6), n2=fbm(uv*32.,32.,4); float sc=smoothstep(.70,.78,fbm(vec2(uv.x*3.+uv.y*2.,uv.y*70.),70.,3)); float s2=smoothstep(.72,.78,fbm(vec2(uv.x*80.,uv.y*4.),80.,3));
      s.a=vec3(.86)*(.72+n*.35+n2*.1); s.r=.46+n2*.22; s.m=.15; s.h=n*.004+n2*.0004; float sr=max(sc,s2)*.8; s.h-=sr*.0004; s.a=mix(s.a,vec3(.55),sr*.6); s.m+=sr*.5; s.r-=sr*.12;
      float rf=fbm(uv*6.+4.,6.,6)*.74+n2*.3+max(sc,s2)*.06, ru=smoothstep(.612,.655,rf), rh=smoothstep(.55,.62,rf); s.a*=mix(vec3(1.),vec3(.78,.62,.46),rh*.55); s.a=mix(s.a,mix(vec3(.25,.105,.04),vec3(.085,.042,.028),n2)*1.05,ru); s.r=mix(s.r,.93,ru); s.m=mix(s.m,.05,ru); s.h-=ru*.0014*(1.-n2);
      float d=smoothstep(.4,.8,n); s.a*=1.-d*.45; s.r+=d*.15; float dr=smoothstep(.6,.85,fbm(vec2(uv.x*30.,uv.y*1.),30.,3)); s.a*=1.-dr*.45; s.ao=1.; return s; }`],
    // duto/cano enferrujado: 1 m
    rust: [1, /* glsl */`S surf(vec2 uv){ S s; float n=fbm(uv*5.,5.,6), n2=fbm(uv*36.,36.,4); vec3 w=wor(uv*14.,14.); s.a=vec3(.25,.255,.26)*(.55+w.z*.55); s.m=.8; s.r=.38+w.z*.2+n2*.1; s.h=n2*.0006;
      float ru=smoothstep(.46,.62,n); s.a=mix(s.a,mix(vec3(.20,.075,.022),vec3(.065,.028,.016),n2*1.2),ru); s.m=mix(s.m,.05,ru); s.r=mix(s.r,.95,ru); s.h+=ru*n2*.0025;
      float rb=line(abs(fract(uv.y*2.)-.5)*.5,.012); s.h+=rb*.004; s.a*=1.-rb*.25; float d=smoothstep(.5,.9,fbm(vec2(uv.x*28.,uv.y*2.),28.,3)); s.a*=1.-d*.6; s.ao=1.; return s; }`],
    // azulejo branco 15 cm: 1.2 m
    ceram: [1.2, /* glsl */`S surf(vec2 uv){ S s; s.m=0.; vec2 g=uv*8., id=mod(floor(g),8.), f=fract(g)-.5; vec2 rnd=h2(id+5.); float n=fbm(uv*4.,4.,5), n2=fbm(uv*36.,36.,3); float gr=max(line(.5-abs(f.x),.045),line(.5-abs(f.y),.045));
      s.a=vec3(.42,.435,.41)*(.82+rnd.x*.22); s.h=dot(f,rnd-.5)*.003; s.r=.14+n2*.12; float miss=step(.955,rnd.y)*(1.-gr); s.a=mix(s.a,vec3(.12,.11,.1)*(.5+n2),miss); s.h-=miss*.007; s.r=mix(s.r,.95,miss);
      float ck=crack(uv,6.,.04)*step(.84,h1(id+77.)); s.a*=1.-ck*.7; s.h-=ck*.002; s.a=mix(s.a,vec3(.035,.022,.016),gr*.92); s.h-=gr*.0025; s.r=mix(s.r,.85,gr);
      float d=smoothstep(.42,.8,n); s.a=mix(s.a,vec3(.07,.05,.03),d*.75); s.r+=d*.35; float dr=smoothstep(.58,.8,fbm(vec2(uv.x*34.,uv.y*2.),34.,4)); s.a=mix(s.a,vec3(.075,.028,.014),dr*.6); s.ao=1.-gr*.35; return s; }`],
    // carne: 0.6 m
    flesh: [.6, /* glsl */`S surf(vec2 uv){ S s; s.m=0.; vec2 w=uv+(vec2(fbm(uv*4.,4.,4),fbm(uv*4.+7.,4.,4))-.5)*.16; float fi=fbm(vec2(w.x*34.,w.y*5.),34.,4), n=fbm(uv*5.,5.,5), n2=fbm(uv*30.,30.,3); vec3 c=wor(w*7.,7.); float mem=smoothstep(.12,.0,c.y-c.x);
      s.a=mix(vec3(.23,.012,.010),vec3(.075,.004,.006),fi); s.a=mix(s.a,vec3(.42,.20,.12),smoothstep(.62,.72,n)*.5); s.a=mix(s.a,vec3(.33,.12,.09),mem*.55); s.h=fi*.004+c.x*.006-mem*.002+n2*.001; s.r=.16+n2*.25; s.ao=.55+.45*c.x+.2; return s; }`],
    // quitina: 0.4 m (tons relativos, multiplica cor de vértice)
    chitin: [.4, /* glsl */`S surf(vec2 uv){ S s; s.m=0.; vec2 w=uv+(vec2(fbm(uv*3.,3.,4),fbm(uv*3.+7.,3.,4))-.5)*.2; float n=fbm(uv*6.,6.,5), n2=fbm(uv*40.,40.,4); vec3 c=wor(w*9.,9.), c2=wor(uv*30.,30.); float ed=smoothstep(.0,.22,c.y-c.x);
      float rdg=abs(fbm(vec2(w.x*18.,w.y*5.),18.,4)-.5)*2.; float pore=smoothstep(.22,.08,c2.x)*step(.45,c2.z); float vein=smoothstep(.09,.0,rdg);
      s.h=ed*.0024+n*.004+c2.x*.0008-pore*.0022+vein*.0012+n2*.0008; s.a=vec3(1.)*(.55+n*.55)*(.72+ed*.32)*(1.-pore*.6); s.a=mix(s.a,s.a*vec3(1.5,.62,.55),vein*.6); s.a*=mix(vec3(1.),vec3(1.25,1.05,.7),smoothstep(.5,.7,fbm(uv*4.+3.,4.,4)));
      s.r=.34+n2*.32-ed*.05+pore*.25; s.ao=.6+.4*ed; return s; }`],
  };

  G.initTextures = (renderer, scale = 1) => {
    G.T = {};
    const cam = new THREE.Camera(), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), jobs = [];
    const base = { wall: 1024, conc: 1024, tile: 1024, plate: 512, ceil: 1024, metal: 512, rust: 512, ceram: 1024, flesh: 512, chitin: 1024 };
    for (const name in SURF) jobs.push(() => {
      const [size, src] = SURF[name], px = Math.max(256, base[name] * scale);
      const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: LIB + src + MAIN, uniforms: { uSize: { value: size }, uSeed: { value: 3 }, uPx: { value: 1 / px }, uMode: { value: 0 } } });
      quad.material = mat; const out = {};
      ['map', 'ormMap', 'normalMap'].forEach((k, i) => {
        const rt = new THREE.WebGLRenderTarget(px, px, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso, colorSpace: i === 0 ? THREE.SRGBColorSpace : THREE.NoColorSpace });
        mat.uniforms.uMode.value = i; renderer.setRenderTarget(rt); renderer.render(scene, cam); out[k] = rt.texture;
      });
      renderer.setRenderTarget(null); mat.dispose(); out.size = size; G.T[name] = out;
    });
    jobs.push(() => decals(aniso), () => signs(aniso), () => signs(aniso, 2), () => screens());
    return jobs;
  };

  const tex = (cv, srgb, aniso) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso || 1; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };

  /* atlas 4x4 de decalques: pinta "altura" em cinza, corta no limiar e tira normal da espessura */
  const decals = (aniso) => {
    const T = 384, A = T * 4, [ca, xa] = canvas(A), [cn, xn] = canvas(A), r = G.rng(77);
    const blob = (x, cx, cy, rad, a = 1) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(255,255,255,${a * 0.75})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill(); };
    const streak = (x, x0, y0, x1, y1, w0, w1, a) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3); for (let i = 0; i <= n; i++) { const t = i / n; blob(x, G.lerp(x0, x1, t), G.lerp(y0, y1, t), G.lerp(w0, w1, t), a); } };
    const splat = (n, spread, core) => (x) => { const c = T / 2; for (let i = 0; i < 7; i++) blob(x, c + r.r(-1, 1) * core * 0.6, c + r.r(-1, 1) * core * 0.6, core * r.r(0.5, 1)); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = core * 0.5 + Math.pow(r(), 0.6) * spread, q = r.r(3, 13) * (1 - d / (spread * 1.4)); const ex = c + Math.cos(a) * d, ey = c + Math.sin(a) * d; if (r() < 0.5) streak(x, c + Math.cos(a) * d * 0.45, c + Math.sin(a) * d * 0.45, ex, ey, 2.5, q * 0.8 + 2, 0.5); blob(x, ex, ey, q + 2.5); } };
    const hand = (x, cx, cy, s, rot, smear) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(s, s); for (let k = 0; k < 9; k++) blob(x, r.r(-13, 13), r.r(-8, 16), r.r(9, 15), 0.7); [[-21, -14, -27, -38], [-8, -20, -10, -52], [5, -20, 6, -54], [17, -15, 21, -45], [-22, 8, -42, -8]].forEach(f => streak(x, ...f, 7.5, 6.5, 0.75)); if (smear) for (const o of [-22, -8, 6, 18]) streak(x, o, -5, o + r.r(-6, 6), 95 + r() * 50, 6.5, 2, 0.32); x.restore(); };
    const P = [
      splat(120, 150, 48), splat(70, 165, 30), splat(160, 135, 62), splat(45, 170, 16),
      (x) => { for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = r() * 95; blob(x, T / 2 + Math.cos(a) * d * 1.15, T / 2 + Math.sin(a) * d * 0.85, r.r(38, 66)); } },
      (x) => { for (let l = 0; l < 44; l++) { const y0 = T / 2 + (r() + r() + r() - 1.5) * 95, w = r.r(2, 9); let y = y0; for (let i = -6; i < T + 6; i += 4) { y += r.r(-0.9, 0.9); if (r() < 0.93) blob(x, i, y, w * r.r(0.7, 1.15), 0.4); } } },
      (x) => { hand(x, 110, 130, 1.15, -0.2); hand(x, 268, 118, 1.1, 0.25); hand(x, 190, 280, 1.15, 0.05); },
      (x) => { hand(x, 125, 110, 1.25, 0.1, 1); hand(x, 270, 130, 1.2, -0.12, 1); },
      (x) => { for (let i = 0; i < 4; i++) { const o = 95 + i * 62; streak(x, o + 22, 25 + i * 9, o - 34, T - 45 - i * 13, 2.5, 9, 0.8); streak(x, o - 34, T - 45 - i * 13, o - 40, T - 14, 8, 1.5, 0.8); } },
      (x) => { const br = (px, py, a, l, w) => { if (l < 9 || w < 0.7) return; let X = px, Y = py; for (let i = 0; i < l / 7; i++) { a += r.r(-0.45, 0.45); const nx = X + Math.cos(a) * 7, ny = Y + Math.sin(a) * 7; streak(x, X, Y, nx, ny, w + 1.2, w + 1, 0.9); X = nx; Y = ny; if (r() < 0.13) br(X, Y, a + r.r(-1.2, 1.2), l * 0.55, w * 0.7); } }; for (let i = 0; i < 6; i++) br(T / 2, T / 2, i * 1.05 + r(), 165, 2.6); },
      (x) => { for (let i = 0; i < 20; i++) { const a = r() * 6.28, d = r() * 90; blob(x, T / 2 + Math.cos(a) * d, T / 2 + Math.sin(a) * d, r.r(26, 58)); } for (let i = 0; i < 24; i++) { const a = r() * 6.28, d = 105 + r() * 65; blob(x, T / 2 + Math.cos(a) * d, T / 2 + Math.sin(a) * d, r.r(4, 15)); } },
      (x) => { for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.7) * 165; blob(x, T / 2 + Math.cos(a) * d, T / 2 + Math.sin(a) * d, r.r(20, 60), 0.16); } },
      (x) => { const f = (cx, cy, s) => { blob(x, cx, cy, 24 * s); for (let i = -1; i <= 1; i++) streak(x, cx + i * 13 * s, cy - 12 * s, cx + i * 38 * s, cy - 72 * s + Math.abs(i) * 12 * s, 11 * s, 3 * s, 0.9); streak(x, cx, cy + 10, cx, cy + 46 * s, 10 * s, 3 * s, 0.9); }; f(120, 285, 1.1); f(268, 130, 1.1); },
      (x) => { for (let i = 0; i < 24; i++) { const X = r.r(30, T - 30), l = Math.pow(r(), 1.6) * 300 + 30; blob(x, X, 26 + r() * 20, r.r(12, 26)); streak(x, X, 25, X + r.r(-3, 3), 25 + l, r.r(4, 7), 3, 0.7); blob(x, X, 25 + l, r.r(5, 8)); } },
      null,
      (x) => { for (let i = 0; i < 900; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.8) * 175; blob(x, T / 2 + Math.cos(a) * d, T / 2 + Math.sin(a) * d, r.r(1.5, 9), 0.8); } },
    ];
    for (let k = 0; k < 16; k++) {
      const [c, x] = canvas(T); const ox = (k % 4) * T, oy = Math.floor(k / 4) * T, al = xa.createImageData(T, T), nr = xn.createImageData(T, T);
      if (P[k]) {
        x.globalCompositeOperation = 'lighter'; P[k](x); const d = x.getImageData(0, 0, T, T).data, H = new Float32Array(T * T), soft = k === 11;
        for (let i = 0; i < T * T; i++) H[i] = d[i * 4 + 3] / 255;
        for (let y = 0; y < T; y++) for (let X = 0; X < T; X++) {
          const i = y * T + X, h = H[i], nz = G.noise3(X * 0.05, y * 0.05, k), a = soft ? h * 0.85 : G.smooth(0.3 + nz * 0.09, 0.42 + nz * 0.09, h), hx = H[y * T + Math.min(X + 1, T - 1)] - H[y * T + Math.max(X - 1, 0)], hy = H[Math.min(y + 1, T - 1) * T + X] - H[Math.max(y - 1, 0) * T + X];
          const th = G.smooth(0.3, 0.95, h), v = 255 * (soft ? 0.5 : (1.15 - th * 0.62) * (0.86 + nz * 0.2)), e = k === 5 ? 1 : G.clamp(Math.min(X, y, T - 1 - X, T - 1 - y) / 8);
          al.data[i * 4] = al.data[i * 4 + 1] = al.data[i * 4 + 2] = v; al.data[i * 4 + 3] = 255 * a * e;
          nr.data[i * 4] = 127.5 - hx * 420 * (k === 9 || k === 8 ? -1 : 1); nr.data[i * 4 + 1] = 127.5 + hy * 420 * (k === 9 || k === 8 ? -1 : 1); nr.data[i * 4 + 2] = 235; nr.data[i * 4 + 3] = 255;
        }
      } else { // papéis espalhados
        for (let i = 0; i < 7; i++) { x.save(); x.translate(r.r(75, T - 75), r.r(80, T - 80)); x.rotate(r() * 6.28); { const l = r.r(0.65, 1); x.fillStyle = `rgb(${205 * l | 0},${196 * l | 0},${168 * l | 0})`; } x.fillRect(-42, -58, 84, 116); x.fillStyle = 'rgba(30,28,26,.75)'; x.fillRect(-32, -48, r.r(25, 50), 5); for (let l = 0; l < 13; l++) x.fillRect(-32, -36 + l * 6.4, r.r(35, 64), 1.8); if (r() < 0.6) { x.fillStyle = 'rgba(70,6,4,.8)'; for (let q = 0; q < 6; q++) { x.beginPath(); x.arc(r.r(-38, 38), r.r(-52, 52), r.r(2, 13), 0, 7); x.fill(); } } x.restore(); }
        al.data.set(x.getImageData(0, 0, T, T).data); for (let i = 0; i < T * T; i++) { nr.data[i * 4] = nr.data[i * 4 + 1] = 127; nr.data[i * 4 + 2] = nr.data[i * 4 + 3] = 255; }
      }
      xa.putImageData(al, ox, oy); xn.putImageData(nr, ox, oy);
    }
    G.T.decal = { map: tex(ca, true, aniso), normalMap: tex(cn, false, aniso), canvas: ca, T };
  };

  /* placas e pichações de sangue: devolve retângulos UV por nome */
  const signs = (aniso, set = 1) => {
    const [c, x] = canvas(1024, 1536), R = {}; const D = '"Big Shoulders Stencil Display",Impact,sans-serif', B = '"Barlow Condensed","Arial Narrow",sans-serif', r = G.rng(5);
    const reg = (n, X, Y, w, h) => { R[n] = { u0: X / 1024, u1: (X + w) / 1024, v0: 1 - (Y + h) / 1536, v1: 1 - Y / 1536, asp: w / h }; };
    const plate = (n, X, Y, w, h, bg, fg, big, small, icon) => {
      reg(n, X, Y, w, h); x.fillStyle = bg; x.fillRect(X, Y, w, h); x.strokeStyle = fg; x.lineWidth = 4; x.strokeRect(X + 9, Y + 9, w - 18, h - 18); x.fillStyle = fg; let tx = X + 26;
      if (icon) { icon(X + h / 2 + 6, Y + h / 2, h * 0.33, fg, bg); tx = X + h + 12; }
      x.textBaseline = 'middle'; x.fillStyle = fg; let fs = small ? h * 0.42 : h * 0.56; x.font = `900 ${fs}px ${D}`; while (x.measureText(big).width > X + w - tx - 24) x.font = `900 ${--fs}px ${D}`; x.fillText(big, tx, Y + h * (small ? 0.40 : 0.53));
      if (small) { let f2 = h * 0.2; x.font = `600 ${f2}px ${B}`; while (x.measureText(small).width > X + w - tx - 24) x.font = `600 ${--f2}px ${B}`; x.fillText(small, tx, Y + h * 0.74); }
      for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(20,14,8,${r() * 0.28})`; x.beginPath(); x.arc(X + r() * w, Y + r() * h, r() * 9, 0, 7); x.fill(); } for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(40,22,10,.25)'; x.fillRect(X + r() * w, Y + r() * h * 0.5, 2 + r() * 4, h * 0.5); }
      x.clearRect(X + w, Y, 1024, 0);
    };
    const rad = (cx, cy, R0, fg) => { x.fillStyle = fg; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R0, -Math.PI / 2 - 0.52 + i * 2.094, -Math.PI / 2 + 0.52 + i * 2.094); x.fill(); } x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(cx, cy, R0 * 0.32, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#c99a13'; x.fillRect(cx - R0, cy - R0, R0 * 2, R0 * 2); x.globalCompositeOperation = 'source-over'; x.fillStyle = fg; x.beginPath(); x.arc(cx, cy, R0 * 0.2, 0, 7); x.fill(); };
    const bio = (cx, cy, R0, fg) => { x.strokeStyle = fg; x.lineWidth = R0 * 0.2; for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.094; x.beginPath(); x.arc(cx + Math.cos(a) * R0 * 0.5, cy + Math.sin(a) * R0 * 0.5, R0 * 0.46, a + 0.6, a - 0.6 + 6.283); x.stroke(); } x.lineWidth = R0 * 0.12; x.beginPath(); x.arc(cx, cy, R0 * 0.42, 0, 7); x.stroke(); };
    const bolt = (cx, cy, R0, fg) => { x.fillStyle = fg; x.beginPath(); [[0.2, -1], [-0.55, 0.15], [-0.05, 0.15], [-0.25, 1], [0.55, -0.2], [0.05, -0.2]].forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](cx + p[0] * R0, cy + p[1] * R0)); x.fill(); };
    const arrow = (dir) => (cx, cy, R0, fg) => { x.fillStyle = fg; x.save(); x.translate(cx, cy); x.scale(dir, 1); x.beginPath(); [[-0.9, -0.28], [0.1, -0.28], [0.1, -0.8], [1, 0], [0.1, 0.8], [0.1, 0.28], [-0.9, 0.28]].forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0] * R0, p[1] * R0)); x.fill(); x.restore(); };
    const Y1 = '#c99a13', K = '#14120e', W = '#cfccbd', RD = '#8d1610', GR = '#1d4a38', BL = '#1c3550';
    if (set === 2) {
      const P2 = [['rec', BL, W, 'RECEPÇÃO', 'Identifique-se no balcão'], ['atd', BL, W, 'ATENDIMENTO', 'Aguarde o chamado da sua senha'], ['con1', W, K, 'CONSULTÓRIO 1', 'Clínica geral'], ['con2', W, K, 'CONSULTÓRIO 2', 'Exames de admissão'], ['con3', W, K, 'CONSULTÓRIO 3', 'Avaliação psicológica'], ['man', Y1, K, 'MANUTENÇÃO', 'Ordens de serviço'], ['cpd', BL, W, 'INFORMÁTICA', 'Processamento de dados'], ['esc', GR, W, 'ESCADA', 'Não use o elevador em caso de incêndio'], ['arc', W, K, 'ARQUIVO CENTRAL', 'Plantas, contratos e revisões'], ['reu', BL, W, 'REUNIÕES'], ['wc', W, K, 'SANITÁRIOS'], ['cop', W, K, 'COPA'], ['opn', BL, W, 'SECRETARIA', 'Setor administrativo'], ['04b', K, W, '04-B', 'Direção administrativa'], ['fin', W, K, 'FINANCEIRO'], ['dml', W, K, 'ALMOXARIFADO'], ['bli', RD, W, 'LABORATÓRIO', 'Porta blindada. Acesso controlado', arrow(-1)], ['tec', Y1, K, 'CORREDOR TÉCNICO', 'Somente manutenção'], ['obs', K, W, 'OBS-04'], ['qe', Y1, K, 'Q.E. AUX.', 'Quadro elétrico auxiliar', bolt]]; P2.forEach(([n, bg, fg, a, b, ic], i) => plate(n, (i % 2) * 512, Math.floor(i / 2) * 124, 512, 118, bg, fg, a, b, ic));
    } else {
    plate('elevR', 0, 0, 512, 118, GR, W, 'ELEVADOR', 'Saída para a superfície', arrow(1)); plate('elevL', 512, 0, 512, 118, GR, W, 'ELEVADOR', 'Saída para a superfície', arrow(-1));
    plate('gerR', 0, 124, 512, 118, Y1, K, 'GERADOR', 'Painel de fusíveis do elevador', arrow(1)); plate('gerL', 512, 124, 512, 118, Y1, K, 'GERADOR', 'Painel de fusíveis do elevador', arrow(-1));
    plate('gerador', 0, 248, 512, 118, Y1, K, 'GERADOR', 'Alta tensão. Risco de morte', bolt); plate('especimes', 512, 248, 512, 118, W, K, 'ESPÉCIMES', 'Laboratório 2', bio);
    plate('necro', 0, 372, 512, 118, W, K, 'NECROTÉRIO', 'Mantenha refrigerado'); plate('conten', 512, 372, 512, 118, RD, W, 'CONTENÇÃO', 'Câmara 0. Somente nível 5', bio);
    plate('serv', 0, 496, 512, 118, BL, W, 'SERVIDORES', 'Temperatura controlada'); plate('admin', 512, 496, 512, 118, BL, W, 'ADMINISTRAÇÃO', 'Identifique-se');
    plate('dep', 0, 620, 512, 118, W, K, 'DEPÓSITO', 'Resíduos classe 3', rad); plate('vest', 512, 620, 512, 118, W, K, 'VESTIÁRIO', 'Descontaminação obrigatória');
    plate('enf', 0, 744, 512, 118, W, RD, 'ENFERMARIA', 'Triagem de cobaias'); plate('rad', 512, 744, 512, 118, Y1, K, 'RADIAÇÃO', 'Não permaneça na área', rad);
    }
    // escritos com o dedo, em sangue
    const blood = (n, X, Y, w, h, lines) => {
      reg(n, X, Y, w, h); x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.lineCap = 'round'; const lh = h / (lines.length + 0.45);
      lines.forEach((t, li) => { let fs = lh * 0.95; x.font = `600 ${fs}px ${B}`; const tw = x.measureText(t).width; if (tw > w * 0.86) fs *= w * 0.86 / tw; let px = X + w * 0.06; for (const ch of t) { const f = fs * r.r(0.9, 1.14); x.save(); x.font = `600 ${f}px ${B}`; const cw = x.measureText(ch).width; x.translate(px + cw / 2, Y + lh * (li + 0.62) + r.r(-5, 5)); x.rotate(r.r(-0.1, 0.1)); x.textAlign = 'center'; x.textBaseline = 'middle'; for (let q = 0; q < 6; q++) { x.fillStyle = `rgba(${r.i(62, 92)},3,3,.42)`; x.fillText(ch, r.r(-2.6, 2.6), r.r(-2.6, 2.6)); } x.restore(); if (ch !== ' ' && r() < 0.75) { x.strokeStyle = 'rgba(74,3,3,.85)'; x.lineWidth = r.r(2, 4.5); const dx = px + r() * cw, dy = Y + lh * (li + 0.75); x.beginPath(); x.moveTo(dx, dy); x.lineTo(dx + r.r(-1, 1), dy + r() * r() * h * 0.42); x.stroke(); } px += cw * 1.05; } });
      for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(74,3,3,.75)'; x.beginPath(); x.arc(X + r() * w, Y + r() * h, r() * r() * 7, 0, 7); x.fill(); } x.restore();
    };
    if (set === 2) { blood('b_prox', 0, 1244, 512, 210, ['PRÓXIMO']); blood('b_vidro', 512, 1244, 512, 210, ['NÃO SOMOS NÓS', 'OLHANDO']); } else {
    blood('b_teto', 0, 870, 512, 210, ['OLHA PRO', 'TETO']); blood('b_corre', 512, 870, 512, 210, ['NÃO CORRE']); blood('b_atras', 0, 1086, 512, 210, ['ELE GOSTA', 'QUANDO VOCÊ OLHA']); blood('b_imita', 512, 1086, 512, 210, ['ELE CHORA', 'IGUAL GENTE']); blood('b_duto', 0, 1302, 512, 210, ['ELE CABE', 'NO DUTO']); blood('b_deus', 512, 1302, 512, 210, ['TRÊS METROS']);
    }
    G.T[set === 2 ? 'sign2' : 'sign'] = { map: tex(c, true, aniso), R };
  };

  /* telas: atlas 2x3 */
  const screens = () => {
    const [c, x] = canvas(768, 768), r = G.rng(9), B = '"Barlow Condensed",monospace';
    const cell = (i, f) => { x.save(); x.translate((i % 3) * 256, Math.floor(i / 3) * 256); x.beginPath(); x.rect(0, 0, 256, 256); x.clip(); f(); for (let y = 0; y < 256; y += 3) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, y, 256, 1); } x.restore(); };
    x.fillStyle = '#000'; x.fillRect(0, 0, 768, 768);
    cell(0, () => { const d = x.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = r() * 190; d.data[i * 4] = v * 0.8; d.data[i * 4 + 1] = v; d.data[i * 4 + 2] = v * 1.05; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); });
    cell(1, () => { x.fillStyle = '#1a0202'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#ff3a22'; x.font = `600 40px ${B}`; x.fillText('BRECHA DE', 26, 78); x.fillText('CONTENÇÃO', 26, 118); x.font = `500 24px ${B}`; x.fillText('Espécime 0: FORA', 26, 164); x.fillText('Elevador: SEM ENERGIA', 26, 194); x.fillText('Fusíveis: 0 de 3', 26, 224); });
    cell(2, () => { x.fillStyle = '#021208'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#38e07a'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 256; i++) { const p = i % 64, y = 90 + (p > 28 && p < 32 ? -50 : p >= 32 && p < 36 ? 30 : Math.sin(i * 0.3) * 2); x[i ? 'lineTo' : 'moveTo'](i, i > 150 ? 90 : y); } x.stroke(); x.fillStyle = '#38e07a'; x.font = `500 22px ${B}`; x.fillText('Cobaia 114   SEM PULSO', 18, 176); x.fillText('Cobaia 115   SEM PULSO', 18, 204); x.fillText('Cobaia 116   ---', 18, 232); });
    cell(3, () => { x.fillStyle = '#020a14'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#5fb4ff'; x.font = `400 15px ${B}`; for (let i = 0; i < 15; i++) x.fillText('> ' + r.pick(['erro 0x' + r.i(1000, 9999), 'sem resposta do setor ' + r.i(1, 9), 'porta ' + r.i(1, 30) + ' forçada', 'movimento no duto ' + r.i(1, 6), 'massa detectada: 410 kg', 'altura estimada: 3,0 m', 'câmera ' + r.i(1, 20) + ' perdida']), 14, 24 + i * 16); });
    cell(4, () => { x.fillStyle = '#060806'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#c8d0c0'; x.font = `600 34px ${B}`; x.textAlign = 'center'; x.fillText('SEM SINAL', 128, 138); });
    cell(5, () => { x.fillStyle = '#0a0d0a'; x.fillRect(0, 0, 256, 256); const g = x.createRadialGradient(128, 110, 10, 128, 110, 150); g.addColorStop(0, '#4b564b'); g.addColorStop(1, '#050605'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.fillStyle = '#020302'; x.fillRect(96, 60, 64, 160); x.fillStyle = '#020302'; x.beginPath(); x.ellipse(128, 78, 15, 22, 0, 0, 7); x.fill(); x.strokeStyle = '#020302'; x.lineWidth = 7; for (const s of [-1, 1]) for (const q of [96, 116, 136]) { x.beginPath(); x.moveTo(128, q); x.lineTo(128 + s * 52, q + 12); x.lineTo(128 + s * 62, q + 70); x.stroke(); } x.fillStyle = '#d8dccf'; x.font = `500 17px ${B}`; x.fillText('CAM 07   03:33', 14, 24); });
    G.T.screen = { map: tex(c, true, 4) };
  };
}
