// QUITINA — pós-processamento: HDR, bloom, tonemap, grão, vinheta, sangue na tela, distorção de medo
'use strict';
{
  const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  class Post {
    constructor(renderer) {
      this.r = renderer; this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
      const sm = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
      this.down = sm('uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv; void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2) c+=min(texture2D(t,vUv+vec2(x,y)*px).rgb,vec3(24.)); c*=.25; float l=max(c.r,max(c.g,c.b)); c*=mix(1.,smoothstep(.55,1.6,l),th); gl_FragColor=vec4(c,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
      this.upm = sm('uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*2.; c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb; gl_FragColor=vec4(c/16.*k,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }); this.upm.blending = THREE.AdditiveBlending; this.upm.transparent = true;
      const U = this.u = { t: { value: null }, b: { value: null }, uBlood: { value: null }, time: { value: 0 }, asp: { value: 1.7 }, expo: { value: 1 }, bright: { value: 1 }, dmg: { value: 0 }, hurt: { value: 0 }, fear: { value: 0 }, glitch: { value: 0 }, black: { value: 0 }, rad: { value: 0 }, grain: { value: 1 }, bloom: { value: 1 }, locker: { value: 0 }, blur: { value: 0 }, lid: { value: 1 }, sharp: { value: new THREE.Vector2() } };
      this.fin = sm(/* glsl */`
      uniform sampler2D t,b,uBlood; uniform float time,asp,expo,bright,dmg,hurt,fear,glitch,black,rad,grain,bloom,locker,blur,lid; uniform vec2 sharp; varying vec2 vUv;
      float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 uv=vUv,c=uv-.5; float r2=dot(c*vec2(1.,1./asp*1.2),c*vec2(1.,1./asp*1.2));
        uv=c*(1.-.035*(1.-r2*2.6))+.5; // lente
        uv+=vec2(sin(uv.y*14.+time*5.),cos(uv.x*12.+time*4.3))*.0022*fear*fear;
        if(glitch>.001){ float l=floor(uv.y*34.),k=step(1.-glitch*.55,h(vec2(l,floor(time*24.)))); uv.x+=k*(h(vec2(l,floor(time*31.)))-.5)*.09*glitch; }
        vec2 ca=c*(.0022+.010*fear+.02*dmg+.018*glitch)*(.3+r2*3.);
        vec3 col=vec3(texture2D(t,uv+ca).r,texture2D(t,uv).g,texture2D(t,uv-ca).b);
        vec3 nb=(texture2D(t,uv+vec2(sharp.x,0.)).rgb+texture2D(t,uv-vec2(sharp.x,0.)).rgb+texture2D(t,uv+vec2(0.,sharp.y)).rgb+texture2D(t,uv-vec2(0.,sharp.y)).rgb)*.25; col=max(col+clamp(col-nb,-.25,.25)*.35,0.);
        if(blur>.004){ vec3 s=vec3(0.); float w=0.; for(int i=0;i<14;i++){ float a=float(i)*2.4+h(vUv*311.)*.5,d=sqrt((float(i)+.5)/14.); vec2 o=vec2(cos(a),sin(a)*asp)*d*.030*blur; s+=min(texture2D(t,uv+o).rgb+texture2D(t,uv+o*.7+vec2(.022*blur*sin(time*.9),.006*blur)).rgb*.6,vec3(6.)); w+=1.6; } col=mix(col,s/w,clamp(blur*4.,0.,1.)); }
        col+=texture2D(b,uv).rgb*.13*bloom; col*=expo*bright;
        col=aces(col*1.15); col=pow(col,vec3(1./2.2)); col=mix(col,col*col*(3.-2.*col),.42); 
        float lum=dot(col,vec3(.3,.59,.11)); col=mix(col,vec3(lum)*vec3(1.05,.97,.95),clamp(hurt*.55+fear*.22,0.,.75)); col=mix(col,col*vec3(.94,1.02,1.0),.6);
        float vg=smoothstep(.62,.08,r2*(1.+hurt*.7+fear*.35)); col*=mix(.10,1.,vg);
        vec4 bl=texture2D(uBlood,vec2(vUv.x,vUv.y)); float edge=smoothstep(.05,.42,r2); float ba=bl.a*clamp(hurt*1.15*edge*1.5+dmg*1.2*(.35+edge),0.,1.); col=mix(col,vec3(.13,.004,.004)*(.45+bl.r*.8),ba*.93);
        col+=vec3(.36,.0,.0)*dmg*(.25+edge*1.3)*.6;
        float n=h(vUv*vec2(917.,613.)+fract(time*7.31))-.5; float dark=1.-smoothstep(0.,.55,lum); col+=n*(.032+.05*dark*.6+rad*.25+fear*.03)*grain; if(rad>.01){ float s=step(1.-rad*.012,h(floor(vUv*vec2(420.,240.))+floor(time*30.))); col+=s*.75; }
        if(glitch>.001) col+=(h(floor(vUv*vec2(200.,110.))+floor(time*40.))-.5)*glitch*.35;
        if(lid<.995){ float e=lid*.66*(1.-c.x*c.x*1.5)-abs(c.y+.03); col*=smoothstep(-.02,.09+.1*lid,e); }
        col*=1.-black; gl_FragColor=vec4(col+(h(vUv*999.)-.5)/255.,1.); }`, U);
      this.mips = []; this.scale = 1; this.samples = 4;
    }
    size(w, h, scale, samples) {
      this.scale = scale; const W = Math.max(2, Math.round(w * scale)), H = Math.max(2, Math.round(h * scale)); if (this.rt && this.rt.width === W && this.rt.height === H && this.samples === samples) return; this.samples = samples; if (this.rt) this.rt.dispose(); for (const m of this.mips) m.dispose(); this.mips = [];
      this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples, depthBuffer: true }); let a = W, b = H; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false })); } this.u.asp.value = W / H; this.u.sharp.value.set(1 / W, 1 / H);
    }
    pass(mat, target, clear = true) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.autoClear = clear; this.r.render(this.scene, this.cam); this.r.autoClear = true; }
    render(scene, cam) {
      const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam);
      if (this.u.bloom.value > 0) {
        let src = this.rt; this.mips.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(0.5 / src.width, 0.5 / src.height); this.down.uniforms.th.value = i ? 0 : 1; this.pass(this.down, m); src = m; });
        for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; this.upm.uniforms.t.value = s.texture; this.upm.uniforms.px.value.set(1 / s.width, 1 / s.height); this.upm.uniforms.k.value = 0.92; this.pass(this.upm, this.mips[i - 1], false); }
      }
      this.u.t.value = this.rt.texture; this.u.b.value = this.mips[0].texture; this.pass(this.fin, null);
    }
  }
  G.Post = Post;
  // respingo de sangue para a tela
  G.bloodScreen = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const x = c.getContext('2d'), r = G.rng(99), D = G.T.decal; for (let i = 0; i < 34; i++) { const k = r.pick([0, 1, 2, 3, 13, 4]), s = r.r(120, 420), a = r() * 6.28, e = r.r(0.6, 1.1); x.save(); x.globalAlpha = r.r(0.5, 1); x.translate(512 + Math.cos(a) * 560 * e, 288 + Math.sin(a) * 330 * e); if (k !== 13) x.rotate(r() * 6.28); x.drawImage(D.canvas, (k % 4) * D.T, Math.floor(k / 4) * D.T, D.T, D.T, -s / 2, -s / 2, s, s); x.restore(); } const t = new THREE.CanvasTexture(c); return t; };
}
