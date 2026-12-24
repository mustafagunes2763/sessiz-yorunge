// Efektler: GPU parçacıkları, motor alevleri, iz mermiler, uzay tozu, enkaz, kalkan, dinamik ışıklar
import * as THREE from '../vendor/three.module.min.js';
import { Q, loadGeo } from './assets.js';
import { hullMat, G } from './mats.js';
const V3 = THREE.Vector3, R = Math.random, rr = (a, b) => a + R() * (b - a);
const _a = new V3(), _b = new V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new V3();
export const rdir = (o = new V3()) => { const z = R() * 2 - 1, t = R() * 6.2832, s = Math.sqrt(1 - z * z); return o.set(s * Math.cos(t), s * Math.sin(t), z); };

function noiseTex() {
  const n = 128, d = new Uint8Array(n * n * 4); const layer = (f, seed) => { const g = new Float32Array(f * f); for (let i = 0; i < f * f; i++) g[i] = (Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1; return (x, y) => { x *= f / n; y *= f / n; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a, b) => Math.abs(g[(b % f) * f + (a % f)]); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const L = [[4, 1], [8, 2], [16, 3], [32, 4], [64, 5]].map(a => layer(...a)); const K = [[8, 6], [16, 7], [32, 8], [64, 9]].map(a => layer(...a));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = L[0](x, y) * .42 + L[1](x, y) * .26 + L[2](x, y) * .16 + L[3](x, y) * .10 + L[4](x, y) * .06, b = K[0](x, y) * .45 + K[1](x, y) * .28 + K[2](x, y) * .17 + K[3](x, y) * .10; const i = (y * n + x) * 4; d[i] = a * 255; d[i + 1] = b * 255; d[i + 2] = 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const quadGeo = n => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g; };
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide };

class Particles {
  constructor(N, noise) {
    this.N = N; this.i = 0; this.lo = 1e9; this.hi = -1; this.wrap = false; const g = quadGeo(N); this.A = ['a0', 'a1', 'a2', 'a3'].map(k => { const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; });
    this.A[0].array.fill(-1e6);
    this.mat = new THREE.ShaderMaterial({
      ...PRE, uniforms: { time: { value: 0 }, nz: { value: noise }, sun: { value: new V3(0, 1, 0) } },
      vertexShader: `attribute vec4 a0,a1,a2,a3; uniform float time; varying vec2 v; varying vec4 vC; varying vec3 vK; 
      void main(){ float t=time-a0.w,k=t/a1.w; if(t<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; } float ty=a2.z; v=position.xy; vC=a3; vK=vec3(k,ty,a2.w);
        float e=ty==2.?1.-pow(1.-k,2.6):(ty==4.?1.-pow(1.-k,1.8):k); float s=mix(a2.x,a2.y,e); vec3 p=a0.xyz+a1.xyz*(ty==2.||ty==3.?(1.-exp(-t*1.6))/1.6:t); vec4 m=viewMatrix*vec4(p,1.);
        if(ty==1.){ vec3 d=mat3(viewMatrix)*a1.xyz; vec2 q=d.xy-m.xy*d.z/m.z; float l=length(q)+1e-4; q/=l; float L=clamp(length(d)*.035,s,s*26.); float f=clamp(l/length(d),.05,1.); m.xy+=q*position.y*(s+L*f)+vec2(-q.y,q.x)*position.x*max(s,-m.z*.0012); }
        else { float a=a2.w*6.28+(ty==2.?k*(a2.w-.5)*1.6:0.); float c=cos(a),n=sin(a); m.xy+=mat2(c,n,-n,c)*position.xy*max(s,-m.z*.0016); }
        gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 v; varying vec4 vC; varying vec3 vK; uniform sampler2D nz; 
      vec3 bb(float t){ return vec3(.55,.09,.015)*smoothstep(.02,.30,t)+vec3(1.25,.46,.09)*smoothstep(.25,.62,t)+vec3(1.2,1.15,.62)*smoothstep(.58,.86,t)+vec3(1.,1.5,2.)*smoothstep(.86,1.,t); }
      void main(){ float d=dot(v,v),k=vK.x,ty=vK.y; if(d>1.) discard; vec3 c=vec3(0.); float a=0.;
        if(ty<.5){ float f=exp(-d*5.)-.0067; c=vC.rgb*f*(1.-k)*(1.-k); }
        else if(ty<1.5){ float f=exp(-v.x*v.x*5.)*(1.-abs(v.y)); c=vC.rgb*f*(1.-k); }
        else if(ty<2.5){ vec2 u=v*.23+vec2(vK.z,vK.z*7.3); float n=texture2D(nz,u+vec2(0.,k*.06)).r*.65+texture2D(nz,u*2.7+k*.11).g*.5; float r=sqrt(d); float den=smoothstep(.0,.42,(1.-r)*1.35+n-.62-k*.75); float tp=clamp((1.02-r*.62)*(1.-k*1.5)+(n-.52)*1.15,0.,1.); a=clamp(den*1.25,0.,1.)*pow(1.-k,.8)*vC.a*1.2; c=bb(tp)*den*vC.rgb*(1.-k)*.95; float sh=.5+.5*(n-.5)*2.; c+=vec3(.060,.053,.048)*sh*a; }
        else if(ty<3.5){ vec2 u=v*.2+vec2(vK.z*3.1,vK.z); float n=texture2D(nz,u).r; float den=smoothstep(.1,.9,(1.-sqrt(d))+n-.55)*(1.-k)*smoothstep(0.,.08,k); a=den*vC.a; c=vC.rgb*a; }
        else { float r=sqrt(d); float f=exp(-pow((r-.86)/.055,2.))+exp(-pow((r-.80)/.16,2.))*.25; c=vC.rgb*f*pow(1.-k,2.2); }
        gl_FragColor=vec4(c,a); }`
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  /** tür: 0 parıltı 1 kıvılcım 2 ateş 3 duman 4 halka */
  emit(ty, p, v, life, s0, s1, r, g, b, a = 0, delay = 0) {
    const i = this.i, o = i * 4, A = this.A; A[0].array.set([p.x, p.y, p.z, this.t + delay], o); A[1].array.set([v.x, v.y, v.z, life], o); A[2].array.set([s0, s1, ty, R()], o); A[3].array.set([r, g, b, a], o);
    this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); this.i = (i + 1) % this.N;
  }
  update(t) { this.t = t; this.mat.uniforms.time.value = t; if (this.hi >= 0) { const w = this.hi - this.lo > this.N * .6; for (const b of this.A) { b.clearUpdateRanges(); if (!w) b.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); b.needsUpdate = true; } this.lo = 1e9; this.hi = -1; } }
  reset() { this.A[0].array.fill(-1e6); this.A.forEach(b => { b.clearUpdateRanges(); b.needsUpdate = true; }); this.i = 0; this.lo = 1e9; this.hi = -1; }
}

class Streaks { // her karede yeniden doldurulur: 0 iz mermi, 1 motor alevi, 2 ışın, 3 parıltı
  constructor(N, noise) {
    this.N = N; this.n = 0; const g = quadGeo(0); this.g = g; this.A = ['b0', 'b1', 'b2', 'b3'].map(k => { const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; });
    this.mat = new THREE.ShaderMaterial({
      ...PRE, uniforms: { time: { value: 0 }, nz: { value: noise } },
      vertexShader: `attribute vec4 b0,b1,b2,b3; varying vec2 v; varying vec4 vC; varying vec2 vK; varying float vF;
      void main(){ v=vec2(position.x,position.y*.5+.5); vC=b2; vK=b3.xy; vec4 m=viewMatrix*vec4(b0.xyz,1.); vec3 d=mat3(viewMatrix)*b1.xyz; vF=abs(dot(normalize(m.xyz),d));
        if(b3.x>2.5){ float s=max(b1.w,-m.z*.002); v=position.xy; m.xy+=position.xy*s; m.z+=min(b0.w,-m.z*.3); }
        else { m.xyz+=d*b0.w*v.y; vec3 sd=normalize(cross(d,normalize(m.xyz))+vec3(1e-5)); float w=b1.w; if(b3.x<.5) w=max(w,-m.z*.00115); m.xyz+=sd*position.x*w; }
        gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 v; varying vec4 vC; varying vec2 vK; varying float vF; uniform sampler2D nz; uniform float time;
      void main(){ vec3 c; if(vK.x<.5){ float f=exp(-v.x*v.x*4.5)*smoothstep(0.,.75,v.y)*smoothstep(1.,.93,v.y); c=vC.rgb*f+vec3(1.)*f*f*max(max(vC.r,vC.g),vC.b)*.6; }
        else if(vK.x<1.5){ float s=clamp(v.y,.001,.999); float n=texture2D(nz,vec2(v.x*.35+vK.y,s*.9-time*2.6)).r; float w=(.34+.60*pow(s,.62))*(.82+.30*n); float x=v.x/w; float f=exp(-x*x*3.4)*pow(1.-s,1.7)*smoothstep(1.,.86,abs(v.x)); float di=.5+.5*cos(s*26.+1.); f*=.80+.55*pow(di,2.)*exp(-s*4.5)*exp(-x*x*7.); 
          float core=exp(-x*x*13.)*exp(-s*6.5); c=vC.rgb*f*.85+vec3(1.,.98,.95)*core*vC.a*.85; c*=smoothstep(1.,.62,vF); }
        else if(vK.x<2.5){ float f=exp(-v.x*v.x*9.)*1.6+exp(-v.x*v.x*2.6)*.28; c=vC.rgb*f*smoothstep(1.,.97,v.y); }
        else { float d=dot(v,v); if(d>1.) discard; c=vC.rgb*(exp(-d*7.)-.0009); }
        gl_FragColor=vec4(c,0.); }`
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21;
  }
  begin() { this.n = 0; }
  add(kind, p, d, len, w, r, g, b, a = 1, ph = 0) { if (this.n >= this.N) return; const o = this.n++ * 4, A = this.A; A[0].array.set([p.x, p.y, p.z, len], o); A[1].array.set([d.x, d.y, d.z, w], o); A[2].array.set([r, g, b, a], o); A[3].array.set([kind, ph, 0, 0], o); }
  end(t) { this.mat.uniforms.time.value = t % 100; this.g.instanceCount = this.n; if (this.n) for (const b of this.A) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * 4); b.needsUpdate = true; } this.mesh.visible = this.n > 0; }
}

class Dust {
  constructor(N) {
    const g = quadGeo(N), p = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) p[i] = R(); g.setAttribute('h', new THREE.InstancedBufferAttribute(p, 3));
    this.mat = new THREE.ShaderMaterial({
      ...PRE, uniforms: { cp: { value: new V3() }, rv: { value: new V3() }, box: { value: 130 }, col: { value: new THREE.Color(.5, .55, .6) }, amt: { value: 1 } },
      vertexShader: `attribute vec3 h; uniform vec3 cp,rv; uniform float box; varying vec2 v; varying float vA; void main(){ v=position.xy; vec3 p=mod(h*box-cp,box)-box*.5; float sp=length(rv); vec3 d=sp>1.?rv/sp:vec3(0.,1.,0.); float L=.05+sp*.011; float r=length(p);
        vA=smoothstep(box*.5,box*.28,r)*smoothstep(3.,9.,r)*(.18+min(sp/160.,1.)*.9); vec4 m=viewMatrix*vec4(cp+p+d*position.y*L*.5,1.); vec3 dv=mat3(viewMatrix)*d; vec3 s=normalize(cross(dv,normalize(m.xyz))+vec3(1e-5)); m.xyz+=s*position.x*max(.012,-m.z*.0011); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 v; varying float vA; uniform vec3 col; uniform float amt; void main(){ gl_FragColor=vec4(col*vA*amt*exp(-v.x*v.x*3.)*(1.-v.y*v.y),0.); }`
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 19;
  }
}

export class FX {
  constructor(scene) {
    this.scene = scene; const nz = noiseTex(); this.noise = nz;
    this.P = new Particles(Q.hi ? 5000 : 2600, nz); this.S = new Streaks(700, nz); this.D = new Dust(Q.hi ? 260 : 170);
    this.L = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 0, 2); l.userData.t = 0; l.userData.k = 1; scene.add(l); return l; });
    scene.add(this.P.mesh, this.S.mesh, this.D.mesh); this.t = 0; this.deb = []; this.beams = []; this.shieldM = [];
  }
  async init() {
    const m = await hullMat({ tile: 5 }); this.debM = [];
    for (let i = 0; i < 4; i++) { const im = new THREE.InstancedMesh(await loadGeo('deb' + i), m, 48); im.count = 0; im.frustumCulled = false; im.receiveShadow = false; this.scene.add(im); this.debM.push({ im, list: [] }); }
    this.shGeo = new THREE.IcosahedronGeometry(1, 4);
  }
  light(p, i, col, dur) { const l = this.L.reduce((a, b) => a.intensity < b.intensity ? a : b); l.position.copy(p); l.color.setRGB(...col); l.userData.i = i; l.userData.t = dur; l.userData.d = dur; l.intensity = i; }
  explosion(p, s = 1, v = null, o = {}) {
    const P = this.P, vv = (this._vv || (this._vv = new V3())).set(0, 0, 0); if (v) vv.copy(v).multiplyScalar(.3); const t = o.delay || 0, tint = o.tint || [1, 1, 1];
    P.emit(0, p, vv, .16 + s * .05, 5 * s, 13 * s, 26, 24, 20, 0, t); P.emit(0, p, vv, .7 + s * .2, 8 * s, 15 * s, 3.2 * tint[0], 1.5 * tint[1], .5 * tint[2], 0, t);
    const nf = Math.round(9 + 5 * s); for (let i = 0; i < nf; i++) { const d = rdir(_a), k = R(); const e = _b.copy(d).multiplyScalar(s * rr(2, 13)).add(vv); P.emit(2, d.multiplyScalar(s * .7 * k).add(p), e, rr(.7, 1.9) * (.7 + s * .3), s * rr(.8, 1.8), s * rr(3.2, 6.6), 1.5 * tint[0], 1.3 * tint[1], 1.2 * tint[2], .75, t + R() * .12 * s); }
    const ns = Math.round((Q.hi ? 34 : 20) * Math.min(1.6, .6 + s * .35)); for (let i = 0; i < ns; i++) { const d = rdir(_a).multiplyScalar(rr(18, 95) * (.7 + s * .28)).add(vv); P.emit(1, p, d, rr(.5, 1.9) * (.8 + s * .15), .05 * (1 + s * .5), .02, 9, 4.2, 1.3, 0, t); }
    if (s > .9) P.emit(4, p, vv, .55 + s * .16, 2 * s, 24 * s, .55 * tint[0], .60 * tint[1], .75 * tint[2], 0, t);
    for (let i = 0; i < 4; i++) P.emit(3, p, rdir(_a).multiplyScalar(s * rr(2, 6)).add(vv), rr(2.5, 5) * (.6 + s * .3), 3 * s, 11 * s, .10, .092, .085, .26, t + .15);
    if (!o.noDebris) this.debris(p, vv, Math.round(3 + s * 3.5), s);
    this.light(p, 9000 * s * s, [1, .62, .32], .5 + s * .15);
  }
  debris(p, v, n, s) { for (let i = 0; i < n; i++) { const m = this.debM[R() * 4 | 0]; if (m.list.length >= 48) m.list.shift(); m.list.push({ p: rdir().multiplyScalar(s * R() * 2).add(p), v: rdir().multiplyScalar(rr(4, 28)).add(v), q: new THREE.Quaternion().setFromAxisAngle(rdir(), R() * 6), w: rdir().clone(), ws: rr(.5, 5), s: rr(.18, .55) * Math.min(1.6, .6 + s * .35), life: rr(7, 16) }); } }
  impact(p, n, v, o = {}) { // mermi isabeti
    const c = o.col || [8, 5, 2.2], P = this.P; P.emit(0, p, v, .10, .5, 2.6, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6); const k = o.n || 6; for (let i = 0; i < k; i++) P.emit(1, p, rdir(_a).multiplyScalar(rr(8, 40)).addScaledVector(n, 22).add(v), rr(.18, .6), .035, .01, c[0], c[1], c[2]);
    if (o.dust) for (let i = 0; i < 3; i++) P.emit(3, p, rdir(_a).multiplyScalar(4).addScaledVector(n, 7).add(v), rr(.8, 1.8), .8, 4.5, o.dust[0], o.dust[1], o.dust[2], .4);
  }
  muzzle(p, d, v, col = [14, 9, 4]) { this.P.emit(0, p, v, .05, .7, 1.7, ...col); this.S.add(1, p, d, 2.6, .36, col[0] * .6, col[1] * .6, col[2] * .6, 1.2, R()); }
  plume(p, d, thr, r, col, ph) { if (thr <= .01) return; const L = r * (4 + 15 * thr), k = .55 + thr * 1.5; this.S.add(1, p, d, L, r * (1.05 + thr * .5), col[0] * k, col[1] * k, col[2] * k, k, ph); this.S.add(3, p, d, r * .6, r * (1.25 + thr * 1.3), col[0] * k * 1.7, col[1] * k * 1.7, col[2] * k * 1.7); }
  rcs(p, d, k) { this.S.add(1, p, d, 1.25 * k, .26 * k, .8, .95, 1.15, .22, R()); }
  beam(a, b, col, w, dur) { this.beams.push({ a: a.clone(), b: b.clone(), col, w, t: dur, d: dur }); }
  shield(obj, radius, col = [.25, .55, 1]) {
    const m = new THREE.ShaderMaterial({
      ...PRE, uniforms: { h: { value: new V3(0, 0, 1) }, k: { value: 0 }, c: { value: new V3(...col) }, nz: { value: this.noise }, time: G.time }, side: THREE.FrontSide,
      vertexShader: `varying vec3 n,vv,o; void main(){ o=normalize(position); vec4 m=modelViewMatrix*vec4(position,1.); vv=normalize(-m.xyz); n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec3 n,vv,o; uniform vec3 h,c; uniform float k,time; uniform sampler2D nz; void main(){ if(k<.004) discard; float d=acos(clamp(dot(o,h),-1.,1.)); float w=(1.-k)*2.6; float r=exp(-pow((d-w)/.22,2.))*1.3+exp(-d*d*5.)*k*2.2; float f=pow(1.-abs(dot(n,vv)),2.5); float t=texture2D(nz,o.xy*1.3+o.z+time*.35).g; float hx=smoothstep(.45,.62,t); gl_FragColor=vec4(c*(r*(.35+hx*1.5)+f*.55)*k*2.6,0.); }`
    });
    const s = new THREE.Mesh(this.shGeo, m); s.scale.copy(radius.isVector3 ? radius : new V3(radius, radius, radius)); s.renderOrder = 18; obj.add(s); s.visible = false; s.userData.u = m.uniforms;
    s.hit = wp => { _a.copy(wp); obj.worldToLocal(_a).divide(s.scale).normalize(); m.uniforms.h.value.copy(_a); m.uniforms.k.value = 1; s.visible = true; }; this.shieldM.push(s); return s;
  }
  update(dt, t, cam, rv) {
    this.t = t; G.time.value = t; this.P.update(t);
    for (let i = this.beams.length - 1; i >= 0; i--) { const b = this.beams[i]; b.t -= dt; if (b.t <= 0) { this.beams.splice(i, 1); continue; } const k = b.t / b.d; _a.subVectors(b.b, b.a); const L = _a.length(); _a.divideScalar(L); this.S.add(2, b.a, _a, L, b.w * (.5 + k), b.col[0] * k * k, b.col[1] * k * k, b.col[2] * k * k); }
    this.S.end(t); const d = this.D.mat.uniforms; d.cp.value.copy(cam); d.rv.value.copy(rv);
    for (const l of this.L) if (l.userData.t > 0) { l.userData.t -= dt; const k = Math.max(l.userData.t / l.userData.d, 0); l.intensity = l.userData.i * k * k; }
    for (const m of this.debM || []) { const L = m.list; for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; e.life -= dt; if (e.life <= 0) { L.splice(i, 1); continue; } e.p.addScaledVector(e.v, dt); _q.setFromAxisAngle(e.w, e.ws * dt); e.q.premultiply(_q); } for (let i = 0; i < L.length; i++) { const e = L[i], k = e.s * Math.min(1, e.life); _m.compose(e.p, e.q, _s.set(k, k, k)); m.im.setMatrixAt(i, _m); } m.im.count = L.length; if (L.length) m.im.instanceMatrix.needsUpdate = true; }
    for (let i = this.shieldM.length - 1; i >= 0; i--) { const s = this.shieldM[i], u = s.userData.u.k; if (!s.parent) { this.shieldM.splice(i, 1); s.material.dispose(); continue; } if (u.value > 0) { u.value = Math.max(0, u.value - dt * 1.9); if (!u.value) s.visible = false; } }
  }
  reset() { this.P.reset(); this.beams.length = 0; this.deb.length = 0; for (const m of this.debM || []) { m.list.length = 0; m.im.count = 0; } for (const l of this.L) { l.intensity = 0; l.userData.t = 0; } this.shieldM.length = 0; }
}
