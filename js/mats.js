// Malzemeler: PBR + köşe AO + sabit yapı gölge haritası. Gövde paleti, doku dizili istasyon, kaya/buz
import * as THREE from '../vendor/three.module.min.js';
import { loadTex, loadArrays, Q } from './assets.js';

export const G = { sMap: { value: null }, sMat: { value: new THREE.Matrix4() }, sOn: { value: 0 }, sPx: { value: 1 / 2048 }, sBias: { value: .0006 }, time: { value: 0 } };

const V_PARS = `attribute vec4 ext; varying float vAO; varying vec3 vSP; uniform mat4 sMat; `;
const V_MAIN = `vAO=ext.y/255.; { vec4 wq=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wq=instanceMatrix*wq;
#endif
 wq=modelMatrix*wq; vSP=(sMat*wq).xyz; }`;
const F_PARS = `varying float vAO; varying vec3 vSP; uniform highp sampler2DShadow sMap; uniform float sOn,sPx,sBias;
float sSh(){ if(sOn<.5||any(lessThan(vSP,vec3(0.)))||any(greaterThan(vSP,vec3(1.)))) return 1.; float z=vSP.z-sBias; vec2 o=vec2(sPx*.75,0.);
 return (texture(sMap,vec3(vSP.xy,z))*2.+texture(sMap,vec3(vSP.xy+o.xy,z))+texture(sMap,vec3(vSP.xy-o.xy,z))+texture(sMap,vec3(vSP.xy+o.yx,z))+texture(sMap,vec3(vSP.xy-o.yx,z)))/6.; }
vec3 pN(vec3 N,vec3 V,vec2 uv,vec2 n){ vec3 a=dFdx(V),b=dFdy(V); vec2 c=dFdx(uv),d=dFdy(uv); vec3 p=cross(b,N),q=cross(N,a); vec3 T=p*c.x+q*d.x,B=p*c.y+q*d.y; float m=max(dot(T,T),dot(B,B)); float s=m==0.?0.:inversesqrt(m); return normalize(T*(n.x*s)+B*(n.y*s)+N*sqrt(max(1.-dot(n,n),.05))); }
`;
const LFB = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=sSh();');
const AOF = `{ float ao2=mix(vAO,1.,.05)*lao; reflectedLight.indirectDiffuse*=ao2; reflectedLight.indirectSpecular*=clamp(ao2*ao2*1.2,0.,1.); reflectedLight.directDiffuse*=mix(1.,ao2,.35); }`;

function patch(m, key, h = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, h.uniforms || {});
    s.vertexShader = V_PARS + (h.vp || '') + '\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + V_MAIN + (h.vm || ''));
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nfloat lao=1.;' + F_PARS + (h.fp || ''));
    f = f.replace('#include <lights_fragment_begin>', LFB).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + AOF);
    for (const [a, b] of h.rep || []) f = f.replace(a, b);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => key; return m;
}

/** Dokulu gemi (poyraz, yek) */
export async function texShip(n, o = {}) {
  const mx = o.max || 4096;
  const [a, nr, orm, e] = await Promise.all([loadTex(n + '_a.jpg', { srgb: true, max: Q.hi ? mx : Math.min(mx, 2048) }), loadTex(n + '_n.jpg'), loadTex(n + '_o.jpg'), loadTex(n + '_e.jpg', { srgb: true, max: 1024 })]);
  const m = new THREE.MeshStandardMaterial({ map: a, normalMap: nr, roughnessMap: orm, metalnessMap: orm, metalness: 1, roughness: 1, emissiveMap: e, emissive: new THREE.Color(...(o.emissive || [1, 1, 1])), emissiveIntensity: o.ei ?? 6 });
  m.normalScale.set(1, -1); const hitU = { value: 0 }; m.userData.hit = hitU;
  return patch(m, 'tex' + n, { uniforms: { ormT: { value: orm } }, fp: 'uniform sampler2D ormT;', rep: [['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nlao=texture2D(ormT,vMapUv).r;']] });
}

/** Doku dizili istasyon (ISS, Gateway) */
export async function arrayMat(n, meta) {
  const t = await loadArrays(n, meta.cols, meta.layers);
  const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 1 });
  return patch(m, 'arr', {
    uniforms: { tA: { value: t.A }, tB: { value: t.B } }, vp: 'varying vec2 vU; flat varying float vL;', vm: 'vU=uv; vL=ext.x;',
    fp: 'precision highp sampler2DArray; uniform sampler2DArray tA,tB; varying vec2 vU; flat varying float vL; vec4 qA,qB;',
    rep: [['#include <map_fragment>', 'qA=texture(tA,vec3(vU,vL)); qB=texture(tB,vec3(vU,vL)); diffuseColor.rgb*=qA.rgb*.74;'],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(qB.b>.97?.62:qB.b,.36,smoothstep(.3,.9,qA.a)*step(.97,qB.b)); roughnessFactor=clamp(roughnessFactor,.2,1.);'],
    ['#include <metalnessmap_fragment>', 'float metalnessFactor=qA.a*.82;'],
    ['#include <normal_fragment_maps>', 'normal=pN(normal,-vViewPosition,vU,(qB.rg*2.-1.004)*vec2(1.,-1.)*.9);']]
  });
}

// palet: renk, pürüz, metal, ışıma, doku etkisi
const PAL = [
  [.62, .63, .62, .55, .05, 0, 1], [.12, .126, .138, .50, .35, 0, 1], [.30, .305, .32, .42, .85, 0, .8], [.030, .032, .038, .38, .30, 0, .35],
  [.36, .075, .045, .62, .10, 0, .9], [.055, .13, .20, .60, .10, 0, .9], [.46, .27, .055, .60, .10, 0, .9], [1, .80, .52, .4, 0, 3.2, 0],
  [1, .075, .03, .4, 0, 9, 0], [.85, .93, 1, .4, 0, 5, 0], [.72, .47, .14, .28, .95, 0, .5], [.17, .085, .05, .78, .45, 0, 1], [1, .24, .05, .5, 0, 7, .0], [.026, .026, .028, .72, .1, 0, 1]];
/** Prosedürel modeller için palet malzemesi. scale: 1/karo(m) */
export async function hullMat(o = {}) {
  const [d, n] = await Promise.all([loadTex('hull_d.jpg', { repeat: true, max: Q.hi ? 2048 : 1024 }), loadTex('hull_n.jpg', { repeat: true, max: Q.hi ? 2048 : 1024 })]);
  const pal = PAL.map((p, i) => (o.pal && o.pal[i]) || p);
  const u = { hD: { value: d }, hN: { value: n }, p1: { value: pal.map(p => new THREE.Vector4(p[0], p[1], p[2], p[3])) }, p2: { value: pal.map(p => new THREE.Vector4(p[4], p[5], p[6], 0)) }, hs: { value: 1 / (o.tile || 16) }, em: { value: 1 }, bump: { value: o.bump ?? 1 }, dam: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 1 }); m.userData.u = u;
  return patch(m, 'hull', {
    uniforms: u, vp: 'uniform vec4 p1[14],p2[14]; varying vec2 vU; flat varying vec4 vA,vB;', vm: 'vU=uv; { int li=int(ext.x+.5); vA=p1[li]; vB=p2[li]; }',
    fp: 'uniform sampler2D hD,hN; uniform float hs,em,bump,time,dam; varying vec2 vU; flat varying vec4 vA,vB; vec3 qd; vec2 qn;',
    rep: [['#include <map_fragment>', `{ vec2 w=vU*hs; qd=texture2D(hD,w).rgb; qn=texture2D(hN,w).rg*2.-1.004; vec3 q2=texture2D(hD,w*.137+.31).rgb; qd.r=mix(1.,qd.r*1.22*mix(1.,q2.r*1.2,.45),vB.z); lao=mix(1.,qd.b,vB.z); diffuseColor.rgb*=vB.y>.0?vec3(.02):vA.rgb*qd.r; }`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vA.a+(qd.g-.5)*.9*vB.z,.12,1.);'], ['#include <metalnessmap_fragment>', 'float metalnessFactor=vB.x;'],
    ['#include <normal_fragment_maps>', 'normal=pN(normal,-vViewPosition,vU*hs,qn*vec2(1.,-1.)*bump*vB.z);'],
    ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vA.rgb*vB.y*em;']]
  });
}
/** Kaya / buz: üçlü izdüşüm */
export async function rockMat(o = {}) {
  const [d, n] = await Promise.all([loadTex('rock_d.jpg', { repeat: true, max: Q.hi ? 1024 : 512 }), loadTex('rock_n.jpg', { repeat: true, max: Q.hi ? 1024 : 512 })]);
  const m = new THREE.MeshStandardMaterial({ metalness: o.metal || 0, roughness: o.rough ?? .95, color: new THREE.Color(...(o.color || [.20, .185, .17])) });
  const u = { rD: { value: d }, rN: { value: n }, rs: { value: 1 / (o.tile || 22) }, glow: { value: o.glow || 0 }, ice: { value: o.ice || 0 }, c2: { value: new THREE.Color(...(o.color2 || [.26, .21, .17])) } }; m.userData.u = u; u.wbox = { value: o.wrap || 0 }; u.wcam = { value: new THREE.Vector3() };
  return patch(m, o.wrap ? (o.flat ? 'rockf' : 'rockw') : 'rock', {
    uniforms: u, vp: 'varying vec3 vO,vON; varying float vS;', vm: `{ vS=length(modelMatrix[0].xyz);
#ifdef USE_INSTANCING
 vS*=length(instanceMatrix[0].xyz);
#endif
 vO=position*vS; vON=normal; }`,
    fp: `uniform sampler2D rD,rN; uniform float rs,glow,ice,time; uniform vec3 c2; varying vec3 vO,vON; varying float vS; vec3 rq; vec3 rn; float rh;
    void tri(float k,out vec3 c,out vec3 nn,out float h){ vec3 w=pow(abs(normalize(vON)),vec3(5.)); w/=w.x+w.y+w.z; vec3 p=vO*k; vec3 a=texture2D(rD,p.zy).rgb*w.x+texture2D(rD,p.xz).rgb*w.y+texture2D(rD,p.xy).rgb*w.z; c=a;
      vec3 x=texture2D(rN,p.zy).rgb,y=texture2D(rN,p.xz).rgb,z=texture2D(rN,p.xy).rgb; h=x.b*w.x+y.b*w.y+z.b*w.z; x=x*2.-1.; y=y*2.-1.; z=z*2.-1.; nn=vec3(0.,-x.y,x.x)*w.x+vec3(y.x,0.,-y.y)*w.y+vec3(z.x,-z.y,0.)*w.z; }`,
    rep: [['#include <map_fragment>', `{ vec3 a,b,na,nb; float ha,hb; tri(rs,a,na,ha); tri(rs*.21,b,nb,hb); rq=vec3(a.r*b.r*2.1,a.g*b.g,b.b); rn=na*.75+nb*.9; rh=ha*.35+hb*.65; lao=mix(1.,rq.g,.8); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*c2/max(vec3(.2,.185,.17),.01),smoothstep(.35,.65,b.b))*rq.r; diffuseColor.rgb*=mix(1.,vAO,.55); }`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,clamp(.22+rq.r*.55,.15,1.),ice);'],
    ['#include <normal_fragment_maps>', 'normal=normalize(normal+(mat3(viewMatrix)*mat3(vec3(1,0,0),vec3(0,1,0),vec3(0,0,1))*rn)*.0+normalize(normal)*0.); { vec3 dp=rn; vec3 nO=normalize(vON); dp-=nO*dot(dp,nO); normal=normalize(normal+vNM*dp*1.15); }'],
    ['#include <emissivemap_fragment>', 'if(glow>0.){ float g=smoothstep(.40,.25,rh)*(.55+.45*sin(time*.9+vO.x*.02+vO.y*.03)); g*=smoothstep(1.,.35,vAO*.9); totalEmissiveRadiance+=vec3(1.,.20,.03)*g*glow; } if(ice>0.) totalEmissiveRadiance+=diffuseColor.rgb*vec3(.5,.75,1.)*.05*ice;'],
    ['varying vec3 vO,vON;', 'varying vec3 vO,vON; varying mat3 vNM;']],
  });
}
// kaya normal dönüşümü için köşe eklemesi
const _rock = rockMat;
export async function rockMaterial(o) {
  const m = await _rock(o), f = m.onBeforeCompile;
  m.onBeforeCompile = s => { f(s); if (o && o.wrap) s.vertexShader = 'uniform float wbox; uniform vec3 wcam;\n' + s.vertexShader.replace('#include <project_vertex>', `
 vec3 wo=mod(instanceMatrix[3].xyz-wcam,wbox)-wbox*.5+wcam; ${o.flat ? 'wo.y=instanceMatrix[3].y; float wr=length(wo.xz-wcam.xz)/(wbox*.5); float wk=smoothstep(1.,.70,wr);' : 'float wr=length(wo-wcam)/(wbox*.5); float wk=smoothstep(1.,.75,wr)*smoothstep(.04,.12,wr);'} vec4 mvPosition=viewMatrix*vec4(mat3(instanceMatrix)*transformed*wk+wo,1.); gl_Position=projectionMatrix*mvPosition;`);
    s.vertexShader = 'varying mat3 vNM;\n' + s.vertexShader.replace('vO=position*vS;', `vO=position*vS; mat3 nm=normalMatrix;
#ifdef USE_INSTANCING
 nm=nm*mat3(normalize(instanceMatrix[0].xyz),normalize(instanceMatrix[1].xyz),normalize(instanceMatrix[2].xyz));
#endif
 vNM=nm;`); s.fragmentShader = s.fragmentShader.replace('normal=normalize(normal+(mat3(viewMatrix)*mat3(vec3(1,0,0),vec3(0,1,0),vec3(0,0,1))*rn)*.0+normalize(normal)*0.);', ''); };
  return m;
}

/** Güneşe göre bir kez çizilen büyük yapı gölgesi */
export class StaticShadow {
  constructor(r, size) {
    this.r = r; this.size = size; const d = new THREE.DepthTexture(size, size); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: d, generateMipmaps: false }); this.cam = new THREE.OrthographicCamera(); this.mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    G.sMap.value = d; G.sPx.value = 1 / size; const t0 = r.getRenderTarget(); r.setRenderTarget(this.rt); r.clear(); r.setRenderTarget(t0);
  }
  update(objs, sun, center, radius) {
    const c = this.cam; c.left = c.bottom = -radius; c.right = c.top = radius; c.near = 0; c.far = radius * 2; c.position.copy(center).addScaledVector(sun, radius); c.up.set(0, 1, 0); if (Math.abs(sun.y) > .95) c.up.set(1, 0, 0); c.lookAt(center); c.updateMatrixWorld(); c.updateProjectionMatrix();
    const s = new THREE.Scene(); s.overrideMaterial = this.mat; const par = objs.map(o => o.parent); objs.forEach(o => s.add(o)); s.updateMatrixWorld(true);
    const t = this.r.getRenderTarget(); this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(s, c); this.r.setRenderTarget(t); objs.forEach((o, i) => par[i] && par[i].add(o));
    G.sMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); G.sOn.value = 1; G.sBias.value = .35 * (radius / 110) / radius + .0004;
  }
  off() { G.sOn.value = 0; }
}
