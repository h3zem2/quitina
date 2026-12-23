// QUITINA — materiais: MeshStandard com luz assada em grade, neblina com espalhamento da lanterna e triplanar
'use strict';
{
  const v3 = () => new THREE.Vector3();
  const one = (r, g, b, a) => { const t = new THREE.DataTexture(new Float32Array([r, g, b, a]), 1, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
  // uniforms compartilhados por TODOS os materiais
  const U = G.U = { uVM: { value: 0 },
    uLGA: { value: one(0, 0, 0, 1) }, uLGB: { value: one(0, 0, 0, 1) }, uLD: { value: one(0, 1, 0, 1) },
    uMix: { value: 0 }, uPow: { value: 1 }, uMapInv: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 },
    uAmb: { value: new THREE.Color(0.0058, 0.0072, 0.0070) }, uFogC: { value: new THREE.Color(0.00035, 0.00055, 0.0005) }, uFogD: { value: 0.052 },
    uFlP: { value: v3() }, uFlD: { value: v3() }, uFlI: { value: new THREE.Color(0, 0, 0) }, uFlS: { value: new THREE.Color(0, 0, 0) }, uRim: { value: 1 }, uEye: { value: 0 },
  };

  const VERT_DECL = /* glsl */`
  varying vec3 vWP; varying vec3 vWN;
  #ifdef TRI
    varying vec3 vOP; varying vec3 vON; varying mat3 vBM;
  #endif
  `;
  const VERT_MAIN = /* glsl */`
  #include <project_vertex>
  { vec4 qwp = vec4(transformed,1.); vec3 qn = normal;
  #ifdef USE_INSTANCING
    qwp = instanceMatrix*qwp; qn = mat3(instanceMatrix)*qn;
  #endif
  #ifdef TRI
    vOP = position; vON = normal; mat3 qb = mat3(1.);
    #ifdef USE_SKINNING
      qb = mat3(skinMatrix); qn = qb*qn;
    #endif
    vBM = normalMatrix*qb;
  #endif
  vWP = (modelMatrix*qwp).xyz; vWN = mat3(modelMatrix)*qn; }
  `;
  const FRAG_DECL = /* glsl */`
  varying vec3 vWP; varying vec3 vWN;
  uniform sampler2D uLGA, uLGB, uLD; uniform float uMix, uPow, uTime, uFogD, uRim, uEye; uniform vec2 uMapInv; uniform vec3 uAmb, uFogC, uFlP, uFlD, uFlI, uFlS; uniform float uVM;
  float qh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*17.17); }
  float qn2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(qh(i),qh(i+vec2(1,0)),f.x),mix(qh(i+vec2(0,1)),qh(i+vec2(1,1)),f.x),f.y); }
  vec3 qLight(vec2 uv){ return mix(texture2D(uLGA,uv).rgb,texture2D(uLGB,uv).rgb,uMix)*uPow; }
  #ifdef TRI
    varying vec3 vOP; varying vec3 vON; varying mat3 vBM; uniform sampler2D tA, tN, tO; uniform float tS;
    vec3 qtw(){ vec3 w=pow(abs(normalize(vON)),vec3(5.)); return w/(w.x+w.y+w.z); }
    vec4 qtri(sampler2D t,vec3 w){ vec3 p=vOP*tS; return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z; }
  #endif
  `;
  const FOG = /* glsl */`
  { vec3 vd = vWP-cameraPosition; float dist=length(vd); vd/=max(dist,1e-4);
    float ff = 1.-exp(-uFogD*uFogD*dist*dist*1.6);
    vec3 fc = uFogC + qLight(vWP.xz*uMapInv)*.010;
    float ca = max(dot(vd,uFlD),0.); float sc = (pow(ca,40.)*.9+pow(ca,9.)*.22)*(1.-exp(-dist*.16));
    vec3 beam = uFlI*sc;
    #ifdef ADDITIVE_FOG
      gl_FragColor.rgb *= (1.-ff);
    #else
      gl_FragColor.rgb = mix(gl_FragColor.rgb,fc,ff) + beam*FOGA;
    #endif
  }`;
  const LIGHT = /* glsl */`
  #include <lights_fragment_end>
  { vec3 wn = inverseTransformDirection(normal,viewMatrix), gn = normalize(vWN)*(gl_FrontFacing?1.:-1.);
    vec2 luv = (vWP.xz+gn.xz*.28)*uMapInv; vec4 la = texture2D(uLGA,luv); vec3 lc = mix(la.rgb,texture2D(uLGB,luv).rgb,uMix)*uPow;
    vec3 Ld = texture2D(uLD,luv).xyz; float dl = length(Ld); vec3 L = Ld/max(dl,1e-3);
    float ao = mix(la.a,1.,smoothstep(0.,.75,vWP.y)*.85); ao = min(ao, .45+.55*smoothstep(0.,.35,vWP.y+abs(gn.y)*2.));
    float nl = max(dot(wn,L),0.); vec3 irr = lc*(.30+1.15*nl*dl)*ao + uAmb*(.62+.38*wn.y)*ao;
    { vec3 fd=vWP-uFlP; float fr2=dot(fd,fd); fd*=inversesqrt(max(fr2,1e-4)); float fc=max(dot(fd,uFlD),0.); irr+=uFlS*(.25+.75*max(dot(wn,-fd),0.))*(fc*fc*.8+.12)/(1.+fr2*.11)*(.4+.6*ao); }
    vec3 V = normalize(cameraPosition-vWP), Hh = normalize(L+V); float a = max(material.roughness*material.roughness,.012); float nh = max(dot(wn,Hh),0.); float dn = nh*nh*(a*a-1.)+1.; float D = min(a*a/(3.1416*dn*dn),18.);
    float fr = pow(1.-max(dot(wn,V),0.),5.); vec3 F = material.specularColor+(1.-material.specularColor)*fr;
    reflectedLight.indirectDiffuse += irr*material.diffuseColor*.3183*3.14;
    reflectedLight.indirectSpecular += lc*D*F*.35*nl*ao + (lc*.05+uAmb*.6)*F*(1.-material.roughness)*ao;
    #ifdef RIM
      reflectedLight.indirectDiffuse += (lc*.35+uAmb*2.6+uFlI*.0)*pow(1.-max(dot(wn,V),0.),3.)*RIM*uRim*(.35+.65*max(wn.y,0.));
    #endif
  }`;

  /* transforma um material padrão. o: {tri, macro, rim, additive, fogA} */
  G.patch = (m, o = {}) => {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, o.uniforms || {});
      let d = ''; if (o.tri) d += '#define TRI\n'; if (o.rim) d += `#define RIM ${o.rim.toFixed(2)}\n`; if (o.additive) d += '#define ADDITIVE_FOG\n'; d += `#define FOGA ${o.fogA || (m.transparent ? 'gl_FragColor.a' : '1.')}\n`;
      sh.vertexShader = d + sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_DECL).replace('#include <project_vertex>', VERT_MAIN);
      let f = d + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_DECL);
      if (f.includes('#include <lights_fragment_end>')) f = f.replace('#include <lights_fragment_end>', LIGHT);
      f = f.includes('#include <fog_fragment>') ? f.replace('#include <fog_fragment>', FOG) : f.replace(/}\s*$/, FOG + '}');
      if (o.macro) f = f.replace('#include <map_fragment>', `#include <map_fragment>\n { vec2 q=vWP.xz+vWP.y*vec2(.37,.61); float n=qn2(q*.45)*.6+qn2(q*1.7+9.)*.4; diffuseColor.rgb*=mix(.52,1.18,n); }`);
      if (o.tri) {
        f = f.replace('#include <map_fragment>', `vec3 qw=qtw(); vec3 qal=qtri(tA,qw).rgb; vec4 qorm=qtri(tO,qw); diffuseColor.rgb*=qal*${(o.gain || 1).toFixed(2)};`)
          .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness*qorm.g,.05,1.);`)
          .replace('#include <normal_fragment_maps>', /* glsl */`{ vec3 p=vOP*tS, on=normalize(vON);
            vec3 nx=texture2D(tN,p.zy).xyz*2.-1., ny=texture2D(tN,p.xz).xyz*2.-1., nz=texture2D(tN,p.xy).xyz*2.-1.; float k=${(o.bump || 1).toFixed(2)};
            vec3 d3=vec3(0.,nx.y,nx.x)*qw.x+vec3(ny.x,0.,ny.y)*qw.y+vec3(nz.x,nz.y,0.)*qw.z; normal=normalize(vBM*normalize(on+d3*k)); if(!gl_FrontFacing) normal=-normal; }`);
      }
      if (o.emisPow) f = f.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=uPow;');
      if (o.frag) f = o.frag(f);
      if (o.vert) sh.vertexShader = o.vert(sh.vertexShader);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => JSON.stringify([o.tri, o.rim, o.macro, o.additive, o.fogA, o.emisPow, o.gain, o.bump, o.key, m.transparent]);
    return m;
  };

  G.initMaterials = () => {
    const T = G.T, M = G.M = {}, std = (t, o = {}, p = {}) => G.patch(new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.ormMap, metalnessMap: t.ormMap, roughness: 1, metalness: 1, vertexColors: true, ...o }), { macro: true, ...p });
    M.wall = std(T.wall, { normalScale: new THREE.Vector2(1.6, 1.6) }); M.conc = std(T.conc, { normalScale: new THREE.Vector2(1.6, 1.6) }); M.tile = std(T.tile, { normalScale: new THREE.Vector2(1.3, 1.3) }); M.plate = std(T.plate, { normalScale: new THREE.Vector2(1.3, 1.3) });
    M.ceil = std(T.ceil); M.ceram = std(T.ceram); M.rust = std(T.rust, { side: THREE.DoubleSide }); M.metal = std(T.metal); M.dull = std(T.metal, { metalness: 0, roughness: 1.15 });
    M.flesh = std(T.flesh, { normalScale: new THREE.Vector2(1.5, 1.5) }, { macro: false });
    const tri = (t, s, o = {}, p = {}) => G.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...o }), { tri: true, ...p, uniforms: { tA: { value: t.map }, tN: { value: t.normalMap }, tO: { value: t.ormMap }, tS: { value: 1 / s }, ...(p.uniforms || {}) } });
    G.triMat = tri;
    M.gore = tri(T.flesh, 0.42, { roughness: 1 }, { gain: 1, bump: 1.4, key: 'gore', frag: (f) => f.replace('vec3 qal=qtri(tA,qw).rgb;', 'vec3 qal=mix(vec3(1.),qtri(tA,qw).rgb*4.6,smoothstep(.25,.5,(vColor.r-max(vColor.g,vColor.b)*1.6)*6.));') });
    const chit = (pale, key) => { const u = { value: pale }, m = tri(T.chitin, 0.36, { roughness: 1 }, { gain: 1.12, bump: 1.5, rim: 1, key, uniforms: { uPale: u }, frag: (f) => 'uniform float uPale;\n' + f
      .replace('vec4 qorm=qtri(tO,qw);', 'vec4 qorm=qtri(tO,qw); if(vColor.r<4.){ float mo=qn2(vOP.xy*7.+vOP.z*5.)*.55+qn2(vOP.zy*21.+3.)*.45; float lu=dot(diffuseColor.rgb,vec3(.4,.45,.15)); diffuseColor.rgb=mix(vec3(lu)*vec3(1.08,.96,.92),diffuseColor.rgb,.68)*mix(.32,1.12,smoothstep(.25,.72,mo)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.007,.008),smoothstep(.6,.85,qn2(vOP.xz*5.+vOP.y*3.))*.55); }')
      .replace('float roughnessFactor=clamp(roughness*qorm.g,.05,1.);', 'float roughnessFactor=clamp(roughness*(qorm.g-.10),.05,1.); bool isEye=vColor.r>4.; if(isEye){ diffuseColor.rgb=vec3(.012,.005,.002); roughnessFactor=mix(.06,1.,uPale); } else if(uPale>0.){ float pl=dot(diffuseColor.rgb,vec3(.4,.45,.15)); vec3 pc=vec3(.36,.25,.13)*(.07+pl*2.1)*(.55+.6*qn2(vOP.xy*9.+vOP.z*7.)); diffuseColor.rgb=mix(diffuseColor.rgb,pc,uPale*.9); roughnessFactor=mix(roughnessFactor,.62,uPale*.7); }')
      .replace('#include <emissivemap_fragment>', 'if(isEye) totalEmissiveRadiance+=vec3(1.,.42,.08)*uEye*(1.-uPale);') }); m.uPale = u; return m; }; M.chitin = chit(0, 'chitin'); M.husk = chit(1, 'husk');
    M.nest = tri(T.flesh, 0.85, { roughness: 0.9 }, { gain: 1, bump: 1.6, key: 'nest', frag: (f) => f.replace('vec3 qal=qtri(tA,qw).rgb;', 'vec3 qal=qtri(tA,qw).rgb*5.;').replace('#include <emissivemap_fragment>', '{ float p=.5+.5*sin(uTime*1.6+vWP.x*1.3+vWP.y); totalEmissiveRadiance+=vec3(.0045,.0003,.0002)*p*p; }') });
    M.tankS = tri(T.flesh, 0.42, { roughness: 0.8, emissive: 0x0b3a24, emissiveIntensity: 0.55 }, { gain: 1, bump: 1.4, key: 'tankS', frag: (f) => f.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=.25+.75*max(0.,normal.y*.5+.5);') });
    M.tankF = G.patch(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.30, depthWrite: false }), { fogA: '.0', key: 'tankF', frag: (f) => f.replace('#include <map_fragment>', '{ float n=qn2(vec2(vWP.x*3.+vWP.z*3.,vWP.y*2.-uTime*.15)); vec3 V=normalize(cameraPosition-vWP); float e=1.-abs(dot(V,normalize(vWN))); diffuseColor.rgb*=(.10+.22*n)+pow(e,2.)*.55; diffuseColor.a*=.75+e*.6; }') });
    M.shard = G.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }), { fogA: '.0', key: 'shard' });
    M.gooD = G.patch(new THREE.MeshStandardMaterial({ map: T.decal.map, normalMap: T.decal.normalMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.05, emissive: 0x4c9a08, emissiveIntensity: 0.13, vertexColors: true }), { fogA: '.0', key: 'gooD', frag: (f) => f.replace('#include <emissivemap_fragment>', '{ float n=qn2(vWP.xz*3.+uTime*.15)*.6+qn2(vWP.xz*9.-uTime*.25)*.4; totalEmissiveRadiance*=.3+n*1.3; }') });
    M.glass = G.patch(new THREE.MeshStandardMaterial({ color: 0x9fb8b0, transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0, side: THREE.DoubleSide, depthWrite: false, vertexColors: true }), { fogA: '.0', key: 'glass', frag: (f) => f.replace('#include <map_fragment>', '{ vec2 q=vec2(vWP.x+vWP.z,vWP.y); float g=smoothstep(.45,.85,qn2(q*2.3)*.5+qn2(q*9.)*.3+qn2(q*31.)*.2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.07,.05),g); diffuseColor.a+=g*.42; }') });
    M.lamp = G.patch(new THREE.MeshBasicMaterial({ vertexColors: true }), { emisPow: true, key: 'lamp' });
    M.glow = G.patch(new THREE.MeshBasicMaterial({ vertexColors: true }), { key: 'glow' });
    M.decal = G.patch(new THREE.MeshStandardMaterial({ map: T.decal.map, normalMap: T.decal.normalMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.16, metalness: 0, vertexColors: true }), { fogA: '.0', key: 'decal' });
    M.stain = G.patch(new THREE.MeshStandardMaterial({ map: T.decal.map, normalMap: T.decal.normalMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, roughness: 0.9, metalness: 0, vertexColors: true }), { fogA: '.0', key: 'decal' });
    M.sign = G.patch(new THREE.MeshStandardMaterial({ map: T.sign.map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, roughness: 0.45, metalness: 0.1, vertexColors: true }), { fogA: '.0', key: 'sign' });
    M.sign2 = M.sign.clone(); M.sign2.map = T.sign2.map; G.patch(M.sign2, { fogA: '.0', key: 'sign' });
    M.screen = G.patch(new THREE.MeshBasicMaterial({ map: T.screen.map, vertexColors: true }), { key: 'screen', frag: (f) => f.replace('#include <map_fragment>', '{ vec2 su=vMapUv; float gl=step(.985,qh(vec2(floor(uTime*13.),floor(su.y*40.)))); su.x+=gl*.02*sin(uTime*90.); vec4 sc=texture2D(map,su); float fl=.82+.18*sin(uTime*47.)*sin(uTime*13.1); diffuseColor.rgb*=sc.rgb*fl*(.8+.2*sin(su.y*300.+uTime*9.)); }') });
    M.goo = G.patch(new THREE.MeshStandardMaterial({ color: 0x1d2c06, emissive: 0x2c5a04, emissiveIntensity: 0.085, roughness: 0.08, metalness: 0, vertexColors: true }), { key: 'goo', frag: (f) => f.replace('#include <emissivemap_fragment>', '{ float n=qn2(vWP.xz*1.7+uTime*.12)*.6+qn2(vWP.xz*6.-uTime*.2)*.4; float s=smoothstep(.45,.62,n); diffuseColor.rgb*=mix(1.,.25,s); totalEmissiveRadiance*=mix(1.9,.18,s)+smoothstep(.36,.45,n)*smoothstep(.55,.46,n)*.8; }') });
  };
}
