// HDR görüntü hattı: çok geçişli bloom, güneş parlaması, pozlama, ACES ton eşleme, film greni
import * as THREE from '../vendor/three.module.min.js';

const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const mk = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: o.vs || VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...o.m });

export class Pipeline {
  constructor(renderer, opt) {
    this.r = renderer; this.opt = Object.assign({ samples: 4, levels: 6, scale: 1 }, opt);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.BufferGeometry(), null);
    this.quad.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad);
    const T = { value: null }, V2 = () => ({ value: new THREE.Vector2() });
    this.down = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; return (c.r>=0.&&c.g>=0.&&c.b>=0.)?min(c,vec3(60.)):vec3(0.); }
      float k(vec3 c){ return 1./(1.+max(c.r,max(c.g,c.b))*.25); }
      void main(){
        vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2)),j=s(vec2(-1,1)),l=s(vec2(1,1)),m=s(vec2(-1,-1)),n=s(vec2(1,-1));
        vec3 o;
        if(first>.5){
          vec3 g0=(j+l+m+n)*.25,g1=(a+b+d+e)*.25,g2=(b+c+e+f)*.25,g3=(d+e+g+h)*.25,g4=(e+f+h+i)*.25;
          float w0=k(g0)*.5,w1=k(g1)*.125,w2=k(g2)*.125,w3=k(g3)*.125,w4=k(g4)*.125;
          o=(g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4);
          float L=max(o.r,max(o.g,o.b)); o*=smoothstep(.9,2.4,L)*.92+.08;
        } else o=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+l+m+n)*.125;
        if(!(o.r>=0.&&o.g>=0.&&o.b>=0.)) o=vec3(0.); gl_FragColor=vec4(o,1.);
      }`, { t: T, px: V2(), first: { value: 0 } });
    this.up = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float w;
      vec3 s(float x,float y){ return texture2D(t,vUv+vec2(x,y)*px).rgb; }
      void main(){ vec3 o=s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.); gl_FragColor=vec4(o/16.*w,1.); }`,
      { t: { value: null }, px: V2(), w: { value: 1 } }, { m: { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true } });
    this.fin = mk(`varying vec2 vUv; varying float vSun;
      uniform sampler2D t,b; uniform vec2 res; uniform float time,expo,bloom,aspect,hit,gee,warp,fade,glitch,sunOn; uniform vec3 sun; uniform vec3 tint;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 aces(vec3 v){
        v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;
        vec3 a=v*(v+.0245786)-.000090537,c=v*(.983729*v+.4329510)+.238081; v=a/c;
        return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
      float ghost(vec2 p,vec2 c,float r,float s){ float d=length((p-c)*vec2(aspect,1.)); return smoothstep(r,r*s,d); }
      void main(){
        vec2 uv=vUv,q=uv-.5;
        if(glitch>.001){ float l=floor(uv.y*90.); float n=h(vec2(l,floor(time*24.))); uv.x+=(n>1.-glitch*.35?(h(vec2(l,time))-.5)*.06*glitch:0.); }
        float r2=dot(q,q); vec3 c;
        vec2 ca=q*r2*(.006+glitch*.03+hit*.012);
        if(warp>.01){ c=vec3(0.); float W=0.; float j=h(gl_FragCoord.xy+time); for(int i=0;i<6;i++){ float f=(float(i)+j)/6.; float w=1.; c+=texture2D(t,uv-q*f*warp*.10*smoothstep(.02,.3,r2)).rgb*w; W+=w; } c/=W; }
        else c=vec3(texture2D(t,uv+ca).r,texture2D(t,uv).g,texture2D(t,uv-ca).b);
        c=min(c,vec3(200.)); if(!(c.r>=0.&&c.g>=0.&&c.b>=0.)) c=vec3(0.);
        vec3 bl=texture2D(b,uv).rgb;
        c+=bl*bloom;
        if(sunOn>.5&&vSun>.001){
          vec2 sp=sun.xy*.5+.5; vec2 d=(uv-sp)*vec2(aspect,1.); float l=length(d); float a=atan(d.y,d.x);
          float st=pow(abs(cos(a*3.+.35)),260.)+.55*pow(abs(cos(a*3.+1.1)),420.)+.18*pow(abs(cos(a*11.+.5)),40.);
          c+=tint*vSun*(st*.055/(l*14.+.22)*exp(-l*3.2)+.030/(l*l*60.+.35)+.012*exp(-l*2.2));
          vec2 x=.5-sp; vec3 g=vec3(0.);
          g+=vec3(.30,.55,.9)*ghost(uv,.5+x*.45,.055,.75)*.05; g+=vec3(.9,.55,.25)*ghost(uv,.5+x*.82,.10,.9)*.028; g+=vec3(.35,.8,.55)*ghost(uv,.5+x*1.35,.03,.4)*.05;
          g+=vec3(.55,.35,.8)*(ghost(uv,.5+x*1.9,.21,.96)-ghost(uv,.5+x*1.9,.19,.9))*.03; g+=vec3(.6,.7,.9)*ghost(uv,.5-x*.35,.014,.2)*.10;
          c+=g*vSun*tint*(1.-smoothstep(.4,1.3,length(sun.xy)));
        }
        c*=expo; float vg=1.-r2*.62; c*=vg*vg;
        c=aces(c);
        float lum=dot(c,vec3(.3,.59,.11));
        c=mix(c,vec3(lum)*vec3(1.05,.92,.90),clamp(gee*.75,0.,1.)); c*=1.-smoothstep(.12,.62,r2*2.2)*clamp(gee,0.,1.)*.92;
        c=mix(c,vec3(.55,.05,.02)*(.25+lum),hit*smoothstep(.10,.5,r2)*.75);
        c=pow(max(c,0.),vec3(1./2.2));
        float n=h(gl_FragCoord.xy+fract(time)*vec2(311.,173.))-.5; c+=n*(.016+.010*(1.-lum))+glitch*n*.10;
        gl_FragColor=vec4(c*fade,1.);
      }`, { t: { value: null }, b: { value: null }, res: V2(), time: { value: 0 }, expo: { value: .8 }, bloom: { value: .11 }, aspect: { value: 1 }, hit: { value: 0 }, gee: { value: 0 }, warp: { value: 0 }, fade: { value: 1 }, glitch: { value: 0 }, sunOn: { value: 0 }, sun: { value: new THREE.Vector3() }, tint: { value: new THREE.Vector3(1, .96, .9) } },
      { vs: `varying vec2 vUv; varying float vSun; uniform sampler2D t; uniform vec3 sun; uniform float sunOn,aspect;
        void main(){ vUv=uv; vSun=0.;
          if(sunOn>.5){ vec2 c=sun.xy*.5+.5; for(int i=0;i<9;i++){ float a=float(i)*2.4; vec2 o=vec2(cos(a)/aspect,sin(a))*sqrt(float(i)/9.)*.0045; vec2 p=c+o; if(p.x>0.&&p.y>0.&&p.x<1.&&p.y<1.) vSun+=step(25.,texture2DLodEXT0(p)); else vSun+=.35*step(max(abs(sun.x),abs(sun.y)),1.12); } vSun/=9.; }
          gl_Position=vec4(position.xy,0.,1.); }`.replace('texture2DLodEXT0(p)', 'textureLod(t,p,0.).r') });
    this.u = this.fin.uniforms;
    this.w = this.h = 0;
  }
  resize(w, h) {
    w = Math.max(2, Math.floor(w * this.opt.scale)); h = Math.max(2, Math.floor(h * this.opt.scale));
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.free();
    const p = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { ...p, depthBuffer: true, samples: this.opt.samples });
    this.mips = []; let a = w, b = h;
    for (let i = 0; i < this.opt.levels; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, p)); }
  }
  free() { this.main && this.main.dispose(); this.mips && this.mips.forEach(m => m.dispose()); }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  /** draw(renderer) ana sahneleri main hedefine çizer */
  render(draw, time) {
    const r = this.r; r.setRenderTarget(this.main); r.autoClear = false; r.clear(true, true, true);
    draw(r);
    const d = this.down.uniforms, u = this.up.uniforms; let src = this.main;
    for (let i = 0; i < this.mips.length; i++) { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i ? 0 : 1; this.pass(this.down, this.mips[i]); src = this.mips[i]; }
    for (let i = this.mips.length - 1; i > 0; i--) { u.t.value = this.mips[i].texture; u.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); u.w.value = i === this.mips.length - 1 ? 1 : .92; this.pass(this.up, this.mips[i - 1]); }
    this.u.t.value = this.main.texture; this.u.b.value = this.mips[0].texture; this.u.time.value = time % 1000; this.u.aspect.value = this.w / this.h;
    this.pass(this.fin, null);
  }
}
