// Gökyüzü: HYG kataloğundan gerçek yıldızlar, Samanyolu, Güneş, gezegenler (analitik atmosfer), Satürn halkası, kara delik
import * as THREE from '../vendor/three.module.min.js';
import { loadTex, loadJSON, Q } from './assets.js';

export const SUN_E = 6.9;            // güneş ışınımı (sahne birimi)
const V3 = THREE.Vector3;

// ---------------------------------------------------------------- yıldızlar
const D = Math.PI / 180;
function eqToGal() { // ekvatoral -> galaktik dönüş matrisi
  const m = new THREE.Matrix3();
  m.set(-.0548755604, -.8734370902, -.4838350155, .4941094279, -.4448296300, .7469822445, -.8676661490, -.1980763734, .4559837762); return m;
}
export async function makeStars(rot) {
  const list = await loadJSON('stars.json'); const n = list.length;
  const p = new Float32Array(n * 3), c = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const [ra, dec, mag, bv] = list[i]; const a = ra * D, d = dec * D;
    p[i * 3] = Math.cos(d) * Math.cos(a); p[i * 3 + 1] = Math.cos(d) * Math.sin(a); p[i * 3 + 2] = Math.sin(d);
    const T = 4600 * (1 / (.92 * Math.max(bv, -.35) + 1.7) + 1 / (.92 * Math.max(bv, -.35) + .62)); // Ballesteros
    const col = kelvin(T); const f = Math.pow(10, -.4 * mag * .82);
    c[i * 4] = col[0]; c[i * 4 + 1] = col[1]; c[i * 4 + 2] = col[2]; c[i * 4 + 3] = f;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('c', new THREE.BufferAttribute(c, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { px: { value: 1 }, gain: { value: 1 }, rot: { value: rot } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 c; varying vec3 vC; uniform float px,gain; uniform mat3 rot;
      void main(){ vec3 d=rot*position; vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*d,1.); gl_Position=q.xyww; float f=c.w*gain; float s=clamp(1.5+f*1.6,1.6,4.2); gl_PointSize=s*px; vC=c.rgb*min(f*7.,16.)/(s*s)*4.+c.rgb*.03; }`,
    fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); gl_FragColor=vec4(vC*exp(-d*3.2)*step(d,1.),1.); }`
  });
  const s = new THREE.Points(g, m); s.frustumCulled = false; s.renderOrder = -9; return s;
}
function kelvin(T) {
  T = Math.min(Math.max(T, 2200), 28000) / 100; let r, g, b;
  r = T <= 66 ? 255 : 329.7 * Math.pow(T - 60, -.1332); g = T <= 66 ? 99.47 * Math.log(T) - 161.1 : 288.1 * Math.pow(T - 60, -.0755); b = T >= 66 ? 255 : 138.5 * Math.log(T - 10) - 305;
  return [r, g, b].map(v => Math.pow(Math.min(Math.max(v, 0), 255) / 255, 2.2));
}
export const MILKY = `vec3 milky(sampler2D t,vec3 g){ float l=atan(g.y,g.x),b=asin(clamp(g.z,-1.,1.)); vec2 uv=vec2(.5-l/6.2831853,.5+b/3.14159265);
  vec3 c=textureLod(t,uv,0.).rgb; c*=c; float L=dot(c,vec3(.3,.5,.2)); return mix(vec3(L)*vec3(1.,.90,.80),c,.35); }`;
export function makeMilky(tex, rot) { // rot: ekvatoral->dünya
  const inv = new THREE.Matrix3().copy(rot).invert().premultiply(eqToGal());
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: tex }, r: { value: inv }, gain: { value: .10 } }, side: THREE.BackSide, depthTest: false, depthWrite: false,
    vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }`,
    fragmentShader: `varying vec3 d; uniform sampler2D t; uniform mat3 r; uniform float gain; ${MILKY} void main(){ gl_FragColor=vec4(milky(t,normalize(r*d))*gain+vec3(.0006,.0007,.0009),1.); }`
  });
  const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}
export function makeSun(dir, size = 1, tint = [1, .95, .88]) {
  const m = new THREE.ShaderMaterial({
    uniforms: { c: { value: new V3(...tint) }, s: { value: .0047 * 1.9 * size }, d: { value: dir }, px: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 q; uniform vec3 d; uniform float s; void main(){ q=position.xy*2.; vec4 c=viewMatrix*vec4(d,0.); c.xyz=normalize(c.xyz); vec4 p=projectionMatrix*vec4(c.xyz+vec3(q*s*1.8,0.),1.); gl_Position=p.xyww; }`,
    fragmentShader: `varying vec2 q; uniform vec3 c; void main(){ float r=length(q)*1.8; float e=fwidth(r); float D=1.-smoothstep(1.-e,1.+e,r); float mu=sqrt(max(1.-r*r,0.)); gl_FragColor=vec4(c*(D*(140.*(.45+.55*mu))+ .9*exp(-max(r-1.,0.)*4.)*step(r,1.8)*(1.-r/1.8)),1.); }`
  });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); s.frustumCulled = false; s.renderOrder = -8; return s;
}

// ---------------------------------------------------------------- gezegen (ışın-küre kesişimi + tek saçılım)
const ATMO = `
float chap(float X,float h,float c){ float s=sqrt(X+h); if(c>=0.) return s/(s*c+1.)*exp(-h); float x0=sqrt(max(1.-c*c,0.))*(X+h); float c0=sqrt(x0); return 2.*c0*exp(min(X-x0,60.))-s/(1.-s*c)*exp(-h); }
vec3 sunT(vec3 p){ float r=length(p); float c=dot(p,sun)/r; float h=max(r-R,0.); float a=chap(R/HR,h/HR,c)*HR, b=chap(R/HM,h/HM,c)*HM; return exp(-(bR+bO)*a-bM*1.1*b); }
void scatter(vec3 o,vec3 d,float t0,float t1,out vec3 L,out vec3 T){
  float n=float(STEPS); float ds=(t1-t0)/n; vec3 od=vec3(0.),sR=vec3(0.),sM=vec3(0.);
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  for(int i=0;i<STEPS;i++){ vec3 p=o+d*(t0+(float(i)+.42+.16*j)*ds); float h=max(length(p)-R,0.); float r=exp(-h/HR)*ds,m=exp(-h/HM)*ds; vec3 e=(bR+bO)*r+bM*1.1*m; vec3 tr=exp(-(od+e*.5))*sunT(p); sR+=tr*r; sM+=tr*m; od+=e; }
  float mu=dot(d,sun),g=GM; T=exp(-od);
  L=ES*(sR*bR*.0596831*(1.+mu*mu)+sM*bM*.0795775*(1.-g*g)/pow(max(1.+g*g-2.*g*mu,1e-4),1.5)) + ES*.0035*bR/bR.b*(1.-T);
}`;
const HEAD = `
varying vec3 vD; uniform vec3 cam,sun; uniform mat3 rotI; uniform float R; uniform float time;
const float ES=${SUN_E.toFixed(3)}; const float PI=3.14159265;
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3+1.7)*.08; }
vec2 sph(vec3 n){ return vec2(atan(-n.z,n.x)/(2.*PI)+.5,.5-asin(clamp(n.y,-1.,1.))/PI); }
vec2 hit(vec3 o,vec3 d,float r){ float b=-dot(o,d); vec3 q=o+d*b; float l=length(q); if(l>r) return vec2(1.,-1.); float s=sqrt((r-l)*(r+l)); return vec2(b-s,b+s); }
`;
const VSP = `varying vec3 vD; uniform vec3 cam; void main(){ vec4 w=modelMatrix*vec4(position,1.); vD=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }`;
// uv türevleri dikiş yerinde bozulmasın diye textureGrad
const GRAD = `vec2 dxu,dyu; void grads(vec2 uv){ dxu=dFdx(uv); dyu=dFdy(uv); dxu.x-=floor(dxu.x+.5); dyu.x-=floor(dyu.x+.5); float m=.12; dxu=clamp(dxu,-m,m); dyu=clamp(dyu,-m,m); }
#define TX(s,uv,k) textureGrad(s,(uv)*(k),dxu*(k),dyu*(k))
#define TX1(s,uv) textureGrad(s,uv,dxu,dyu)`;

function planetMesh(R, over, mat) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(R * over, 5), mat); m.renderOrder = -5; m.frustumCulled = false;
  mat.side = THREE.BackSide; mat.transparent = true; mat.depthWrite = false; mat.depthTest = false; mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor; mat.blendSrcAlpha = THREE.ZeroFactor; mat.blendDstAlpha = THREE.OneFactor;
  return m;
}

export async function makeEarth(sun) {
  const lo = !Q.hi;
  const [day, data, cloud, rday, rdata] = await Promise.all([
    loadTex('earth_day.jpg', { srgb: true, repeatX: true, max: lo ? 2048 : 4096 }), loadTex('earth_data.jpg', { repeatX: true, max: lo ? 2048 : 4096 }),
    loadTex(lo ? 'earth_cloud_lo.jpg' : 'earth_cloud.jpg', { repeatX: true, channel: 'r', max: 8192 }),
    loadTex('tr_day.jpg', { srgb: true, max: 4096 }), loadTex('tr_data.jpg', { max: lo ? 2048 : 4096 })]);
  const u = { cam: { value: new V3() }, sun: { value: sun }, rotI: { value: new THREE.Matrix3() }, R: { value: 6371 }, time: { value: 0 }, day: { value: day }, data: { value: data }, cloud: { value: cloud }, rday: { value: rday }, rdata: { value: rdata }, cOff: { value: 0.0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VSP, defines: { STEPS: lo ? 7 : 12 },
    fragmentShader: HEAD + `uniform sampler2D day,data,cloud,rday,rdata; uniform float cOff;
    const float HR=8.,HM=1.2,GM=.76; const vec3 bR=vec3(5.802e-3,13.558e-3,33.1e-3),bO=vec3(.40e-3,1.05e-3,.05e-3); const float bM=3.2e-3; const float RT=6371.+95.;
    ${ATMO}${GRAD}
    float cl(vec3 n,vec2 uv){ vec2 c=uv+vec2(cOff,0.); return TX1(cloud,c).r; }
    void main(){
      vec3 d=normalize(vD),o=cam; vec2 a=hit(o,d,RT); if(a.y<0.||a.x>a.y) discard;
      vec2 g=hit(o,d,R); bool gr=g.x<g.y&&g.x>0.; vec3 L,T; float t0=max(a.x,0.),t1=gr?g.x:a.y;
      vec3 p=o+d*(gr?g.x:max(-dot(o,d),0.)); vec3 n=normalize(p); vec3 q=rotI*n; vec2 uv=sph(q); grads(uv);
      // bulut katmanı 9 km
      vec2 hc=hit(o,d,R+9.); vec3 nc=normalize(o+d*max(hc.x,0.)); vec3 qc=rotI*nc; vec2 uc=sph(qc);
      scatter(o,d,t0,t1,L,T); vec3 col=L; float alpha=1.-dot(T,vec3(.333));
      if(gr){
        vec3 up=n; vec3 sq=rotI*sun; vec3 east=normalize(vec3(q.z,0.,-q.x)); vec3 north=cross(q,east);
        // bölgesel yüksek çözünürlük: boylam 14..48, enlem 29..46
        vec2 lonlat=vec2((uv.x-.5)*360.,(.5-uv.y)*180.); vec2 ru=vec2((lonlat.x-14.)/34.,(46.-lonlat.y)/17.); vec2 rs=vec2(360./34.,180./17.);
        vec2 rb=smoothstep(vec2(0.),vec2(.10,.14),ru)*smoothstep(vec2(0.),vec2(.10,.14),1.-ru); float rk=rb.x*rb.y;
        vec3 al=TX1(day,uv).rgb; vec3 da=TX1(data,uv).rgb;
        if(rk>.001){ vec3 ra=textureGrad(rday,ru,dxu*rs,dyu*rs).rgb, rd=textureGrad(rdata,ru,dxu*rs,dyu*rs).rgb; al=mix(al,ra,rk); da=mix(da,rd,rk); }
        float sea=1.-smoothstep(.0012,.006,al.r); 
        vec2 nn=(da.gb-.502)*2.; vec3 nq=normalize(q+(east*nn.x+north*nn.y)*1.35*(1.-sea)); vec3 N=normalize(nq*rotI);
        float ndl=dot(N,sun),ndu=dot(up,sun); vec3 st=sunT(n*(R+.5)); 
        // bulut gölgesi
        vec3 sh3=normalize(n+(sun-up*ndu)*(9./6371.)/max(ndu,.12)); float csh=cl(sh3,sph(rotI*sh3));
        float shade=1.-.72*smoothstep(.12,.75,csh);
        vec3 amb=vec3(.10,.17,.30)*.16*smoothstep(-.12,.35,ndu);
        al=al*1.12+vec3(.002,.004,.010)*sea;
        vec3 sf=al/PI*ES*(max(ndl,0.)*smoothstep(-.02,.06,ndu)*st*shade+amb);
        // okyanus yansıması
        vec3 v=-d,hv=normalize(v+sun); float rough=.24+.06*vn(q*900.); float a2=rough*rough*rough*rough; float nh=max(dot(up,hv),0.); float D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.)); float F=.02+.98*pow(1.-max(dot(v,hv),0.),5.);
        float nv=max(dot(up,v),.02); sf+=sea*st*ES*shade*max(ndu,0.)*D*F*.25/max(mix(nv,1.,.35)*mix(max(ndu,0.),1.,.35),.02);
        sf+=sea*.02*vec3(.25,.42,.75)*pow(1.-nv,4.)*ES*.4*max(ndu+.05,0.);
        // gece ışıkları
        float nt=smoothstep(.10,-.12,ndu); float lt=da.r; lt=lt*lt*(1.+1.4*lt); sf+=mix(vec3(1.,.50,.17),vec3(1.,.80,.52),clamp(lt*1.1,0.,1.))*lt*nt*.95*(1.-.80*csh);
        // bulutlar
        float c0=cl(nc,uc); vec3 cq=qc*210.; float dt=fbm(cq+vec3(time*.002,0.,0.)); float df=fbm(qc*820.+9.); 
        float ft=length(dxu)+length(dyu); float mid=1.-smoothstep(.0006,.0022,ft),fine=1.-smoothstep(.00015,.0007,ft);
        float cd=smoothstep(.10,.86,c0+(dt-.5)*.42*mid*smoothstep(.03,.4,c0)+(df-.5)*.26*smoothstep(.05,.5,c0)*fine);
        vec3 sd=sun-nc*dot(nc,sun); float csu=dot(nc,sun); vec3 no=normalize(nc+sd*.0035); vec3 qo=rotI*no; float c1=cl(no,sph(qo))+(fbm(qo*210.+vec3(time*.002,0.,0.))-.5)*.42*mid*smoothstep(.03,.4,c0)+(fbm(qo*820.+9.)-.5)*.26*fine*smoothstep(.03,.4,c0);
        float rel=clamp(.92+(c0+((dt-.5)*.42*mid+(df-.5)*.26*fine)*smoothstep(.03,.4,c0)-c1)*1.5*smoothstep(1.,.25,csu),.35,1.45);
        vec3 stc=sunT(nc*(R+10.)); float cw=smoothstep(-.06,.32,csu); vec3 cc=vec3(.86,.88,.90)/PI*ES*(cw*(.35+.65*max(csu,0.))*rel*stc+vec3(.05,.08,.14)*.30*smoothstep(-.1,.3,csu)); cc+=lt*nt*vec3(1.,.55,.25)*.05;
        sf=mix(sf,cc,cd*.97);
        col+=sf*T; alpha=1.;
      }
      gl_FragColor=vec4(col,alpha);
    }`
  });
  const m = planetMesh(6371, 1.0165, mat); m.userData.u = u; return m;
}

/** Genel kayaç gezegen. o:{R,tex,nrm,atmo:{...}|null, gain, nk} */
export async function makeRocky(sun, o) {
  const [t, n] = await Promise.all([loadTex(o.tex, { srgb: true, repeatX: true, max: 4096 }), o.nrm ? loadTex(o.nrm, { repeatX: true, max: Q.hi ? 4096 : 2048 }) : null]);
  const u = { cam: { value: new V3() }, sun: { value: sun }, rotI: { value: new THREE.Matrix3() }, R: { value: o.R }, time: { value: 0 }, day: { value: t }, nrm: { value: n }, gain: { value: new V3(...(o.gain || [1, 1, 1])) }, nk: { value: o.nk || 1 }, det: { value: o.det || 0 }, sat: { value: o.sat ?? 1 }, ell: { value: new V3(...(o.ell || [1, 1, 1])) } };
  const at = o.atmo;
  const mat = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VSP, defines: { STEPS: Q.hi ? 10 : 6, ...(at ? { AT: 1 } : {}), ...(n ? { NM: 1 } : {}) },
    fragmentShader: HEAD + `uniform sampler2D day,nrm; uniform vec3 gain; uniform float nk,det,sat; uniform vec3 ell;
    ${at ? `const float HR=${at.HR.toFixed(2)},HM=${at.HM.toFixed(2)},GM=${at.g.toFixed(3)}; const vec3 bR=vec3(${at.bR.join(',')}),bO=vec3(${at.bO.join(',')}); const float bM=${at.bM}; const float RT=${(o.R + at.top).toFixed(1)};` + ATMO : `const float RT=${(o.R * 1.0006).toFixed(3)};`}
    ${GRAD}
    void main(){
      vec3 d=normalize(vD/ell),oo=cam/ell; vec2 a=hit(oo,d,RT); if(a.y<0.||a.x>a.y) discard;
      vec2 g=hit(oo,d,R); bool gr=g.x<g.y&&g.x>0.; vec3 L=vec3(0.),T=vec3(1.);
      float b=-dot(oo,d); float lim=length(oo+d*b)/R; vec3 p=oo+d*(gr?g.x:b); vec3 n=normalize(p); vec3 q=rotI*n; vec2 uv=sph(q); grads(uv);
      vec3 col=vec3(0.); float alpha=0.;
      #ifdef AT
        scatter(oo,d,max(a.x,0.),gr?g.x:a.y,L,T); col=L; alpha=1.-dot(T,vec3(.333));
        #ifdef DUST
        #endif
      #endif
      float aa=fwidth(lim)*1.2; float edge=1.-smoothstep(1.-aa,1.,lim);
      if(gr){
        vec3 al=TX1(day,uv).rgb; al=mix(vec3(dot(al,vec3(.35,.5,.15))),al,sat)*gain; vec3 east=normalize(vec3(q.z,0.,-q.x)); vec3 north=cross(q,east); vec3 N=n;
        #ifdef NM
          vec2 nn=(TX1(nrm,uv).rg-.502)*2.; N=normalize(normalize(q+(east*nn.x+north*nn.y)*nk)*rotI);
        #endif
        if(det>0.){ float f=length(dxu)+length(dyu); float k=clamp(1.4-f*700.,0.,1.); if(k>0.){ vec3 s=q*R*.18; float e=.35; float h0=fbm(s); vec3 gdt=vec3(fbm(s+vec3(e,0,0))-h0,fbm(s+vec3(0,e,0))-h0,fbm(s+vec3(0,0,e))-h0); N=normalize(N-(gdt*rotI)*det*k*2.2); al*=1.+(h0-.5)*.35*k; } }
        N=normalize(N/ell); vec3 ng=normalize(n/ell); float ndl=dot(N,sun),ndu=dot(ng,sun),nv=max(dot(ng,-normalize(vD)),.05);
        #ifdef AT
          vec3 st=sunT(n*(R+.3)); vec3 sf=al/PI*ES*(max(ndl,0.)*smoothstep(-.02,.05,ndu)*st+L*.0+vec3(.10,.065,.045)*.25*smoothstep(-.1,.3,ndu)); col+=sf*T; alpha=1.;
        #else
          float ls=2.*max(ndl,0.)/(max(ndl,0.)+nv+.12); float ph=exp(-acos(clamp(dot(sun,-d),-1.,1.))*1.3)*.55+.72; col=al/PI*ES*mix(max(ndl,0.),ls*.72,.55)*ph*smoothstep(-.015,.02,ndu); alpha=edge; col*=edge;
        #endif
      }
      gl_FragColor=vec4(col,alpha);
    }`
  });
  const m = planetMesh(o.R * Math.max(...(o.ell || [1])), at ? 1 + at.top * 1.1 / o.R : 1.004, mat); m.userData.u = u; return m;
}

// ---------------------------------------------------------------- Satürn + halka
export async function makeSaturn(sun, axis) {
  const R = 58232; const [t, ring] = await Promise.all([loadTex('saturn.jpg', { srgb: true, repeatX: true }), loadTex('ring.png', { srgb: true })]);
  ring.wrapT = THREE.ClampToEdgeWrapping;
  const RI = 74500, RO = 140220;
  const u = { cam: { value: new V3() }, sun: { value: sun }, rotI: { value: new THREE.Matrix3() }, R: { value: R }, time: { value: 0 }, day: { value: t }, ring: { value: ring }, ax: { value: axis }, loc: { value: new V3() } };
  const RINGF = `uniform sampler2D ring; uniform vec3 ax,loc; const float RI=${RI}.,RO=${RO}.; float ringA(vec3 p){ float r=length(p); if(r<RI||r>RO) return 0.; return texture2D(ring,vec2((r-RI)/(RO-RI),.5)).a; }`;
  const mat = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VSP, fragmentShader: HEAD + RINGF + `uniform sampler2D day; ${GRAD}
    void main(){ vec3 d=normalize(vD),o=cam; vec2 g=hit(o,d,R*1.004); if(g.x>g.y||g.y<0.) discard; vec3 p=o+d*g.x; vec3 n=normalize(p); vec3 q=rotI*n; vec2 uv=sph(q); grads(uv);
      float lat=q.y; vec3 al=TX1(day,uv+vec2(0.,.0012*sin(q.x*40.+lat*300.))).rgb; al=pow(al,vec3(1.25))*vec3(1.02,.94,.80);
      al*=1.+.05*(fbm(vec3(q.x*6.,q.y*90.,q.z*6.))-.5);
      float mu=max(dot(n,sun),0.),nv=max(dot(n,-d),0.); 
      float s=dot(p,ax),k=dot(sun,ax); float tt=-s/k; float rs=1.; if(tt>0.){ vec3 h=p+sun*tt; rs=1.-.92*ringA(h); }
      vec3 c=al/PI*ES*pow(mu,.85)*rs*mix(.55,1.,pow(nv,.45));
      // halkadan yansıyan ışık (gece yüzü)
      c+=al*vec3(.9,.8,.65)*.05*smoothstep(.5,-.4,dot(n,sun))*(.4+.6*abs(q.y));
      c+=vec3(.55,.62,.75)*.12*pow(1.-nv,5.)*mu;
      float b=-dot(o,d); float lim=length(o+d*b)/(R*1.004); float aa=fwidth(lim)*1.5; float e=1.-smoothstep(1.-aa,1.,lim);
      gl_FragColor=vec4(c*e,e); }`
  });
  const planet = planetMesh(R, 1.02, mat); planet.userData.u = u;
  const rg = new THREE.RingGeometry(RI, RO, 180, 24); const w = u;
  const rm = new THREE.ShaderMaterial({
    uniforms: w, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    defines: {}, vertexShader: `varying vec3 vP,vD; uniform vec3 cam; void main(){ vec4 q=modelMatrix*vec4(position,1.); vD=q.xyz-cameraPosition; vP=vD+cam; gl_Position=projectionMatrix*viewMatrix*q; }`,
    fragmentShader: HEAD.replace('varying vec3 vD;', 'varying vec3 vD,vP;') + RINGF + `
    uniform float front;
    void main(){ vec3 P=vP; vec3 d=normalize(vD); float r=length(P); if(r<RI||r>RO) discard; float dist=length(vD);
      vec2 g=hit(cam,d,R); bool beh=g.x<g.y&&g.x>0.&&g.x<dist; if(beh) discard;
      float x=(r-RI)/(RO-RI); vec4 t=texture2D(ring,vec2(x,.5));
      float fw=fwidth(r); float f1=vn(vec3(r*.02,0.,0.)),f2=vn(vec3(r*.11,3.,0.)),f3=vn(vec3(r*.6,7.,0.)); float dn=1.+(f1-.5)*.35*smoothstep(90.,20.,fw)+(f2-.5)*.45*smoothstep(16.,3.,fw)+(f3-.5)*.5*smoothstep(3.,.5,fw);
      float a=clamp(t.a*dn,0.,1.); 
      vec2 sh=hit(P,sun,R); float s=(sh.x<sh.y&&sh.y>0.)?smoothstep(0.,1.,0.):1.; 
      { float b=-dot(P,sun); float l=length(P+sun*b); if(b>0.) s=smoothstep(R*.992,R*1.008,l); }
      float mu=dot(d,sun); float side=sign(dot(sun,ax))*sign(dot(-d,ax)); 
      float k=abs(dot(sun,ax)),v=abs(dot(d,ax)); float tau=a*1.7; 
      float refl=k/(k+v+.02)*(1.-exp(-tau*(1./max(k,.05)+1./max(v,.05)))); float trans=k/(abs(k-v)+.05)*abs(exp(-tau/max(k,.05))-exp(-tau/max(v,.05)));
      float hg=.0795775*(1.-.49)/pow(1.+.49-1.4*mu,1.5); float back=.09*(1.+.8*pow(max(-mu,0.),24.));
      vec3 al=pow(max(t.rgb,.02),vec3(.9))*vec3(1.05,.98,.88); float lit=side>0.?refl*(back*3.1+hg*.6):trans*(back*1.5+hg*2.6);
      vec3 c=al*ES*lit*1.7*s*dn+al*.004;
      float al2=1.-exp(-tau/max(v,.035)); { vec2 q=vD.xz+loc.xz; float fp=length(fwidth(q)); vec2 q2=q*vec2(1.,.28); float w1=vn(vec3(q2*4.,1.)),w2=vn(vec3(q2*15.,4.)),w3=vn(vec3(q*vec2(1.,.6)*60.,7.)),w4=vn(vec3(q*260.,2.));
        float k1=smoothstep(.20,.04,fp),k2=smoothstep(.055,.012,fp),k3=smoothstep(.014,.003,fp),k4=smoothstep(.0032,.0007,fp);
        float w=.5+(w1-.5)*.7*k1+(w2-.5)*.55*k2+(w3-.5)*.42*k3; float gl=pow(w4,9.)*k4*3.2;
        c=mix(c,c*vec3(.93,1.,1.10)*(.42+.95*w)+c*gl,k1); float nr=smoothstep(.12,7.,dist); al2*=mix(.34+.50*w,1.,nr)*smoothstep(.08,.45,dist); c*=mix(.40+.55*w,1.,nr)*smoothstep(.08,.45,dist); }
      gl_FragColor=vec4(c*smoothstep(0.,.05,a),clamp(al2,0.,1.)); }`
  });
  const ringM = new THREE.Mesh(rg, rm); ringM.quaternion.setFromUnitVectors(new V3(0, 0, 1), axis); ringM.renderOrder = -4; ringM.frustumCulled = false;
  return { planet, ring: ringM, u };
}

// ---------------------------------------------------------------- kara delik (Schwarzschild ışın izleme)
export function makeBlackHole(milkyTex, galRot, size) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const u = { t: { value: milkyTex }, gr: { value: galRot }, o: { value: new V3() }, bx: { value: new V3() }, by: { value: new V3() }, bz: { value: new V3() }, k: { value: 1 }, time: { value: 0 }, ax: { value: new V3(0, 1, 0) }, ax1: { value: new V3(1, 0, 0) }, ax2: { value: new V3(0, 0, 1) } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false, defines: { N: Q.hi ? 170 : 110 },
    vertexShader: `varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `varying vec2 v; uniform sampler2D t; uniform mat3 gr; uniform vec3 o,bx,by,bz,ax,ax1,ax2; uniform float k,time; ${MILKY}
    float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    vec3 bb(float T){ return vec3(1.,clamp(.36*log(T)+.30,0.,1.2),clamp(.62*log(max(T-.45,.01))+.42,0.,1.4)); }
    vec4 disk(vec3 p,vec3 d){ float r=length(p); if(r<2.6||r>15.) return vec4(0.); float a=atan(dot(p,ax2),dot(p,ax1)); float w=1.9/pow(r,1.5); 
      float s=0.; float ph=fract(time*.02); for(int i=0;i<2;i++){ float f=fract(ph+float(i)*.5); float tt=f*50.; float A=a-w*tt; float sp=A*6.2831/6.2831853; vec2 c=vec2(r*2.6,0.); float ca=cos(sp),sa=sin(sp); float n=n2(vec2(ca,sa)*r*1.7+13.)*.45+n2(vec2(r*5.5,ca*3.+sa*2.))*.35+n2(vec2(r*17.,sa*2.+7.))*.35; s+=n*(1.-abs(f*2.-1.)); }
      float dn=smoothstep(2.6,3.4,r)*smoothstep(15.,7.,r); s=pow(clamp(s,0.,1.),2.2)*2.8; vec3 vel=normalize(cross(ax,p))*sqrt(.5/r)*1.05; float g=sqrt(max(1.-1.5/r,.02)); float dop=g/(1.+dot(vel,d)); 
      float T=1.55*pow(3./r,.72)*dop; float I=pow(dop,3.4)*pow(3./r,1.7)*(.35+s); return vec4(bb(T)*I*5.5*dn,clamp(dn*(.30+s*.8),0.,1.)); }
    void main(){ vec3 d=normalize(bz+bx*v.x*k+by*v.y*k); vec3 p=o; float b=-dot(p,d); vec3 col=vec3(0.); float a=1.; 
      float rb=length(p+d*b); if(b>40.) p+=d*(b-34.); 
      vec3 hh=cross(p,d); float h2=dot(hh,hh); bool cap=false; int cr=0; float s0=dot(p,ax);
      for(int i=0;i<N;i++){ float r=length(p); if(r<1.02){ cap=true; break; } if(r>38.&&dot(p,d)>0.) break; float dt=clamp(r*.11,.045,2.6); if(r<4.) dt=min(dt,(r-.92)*.13+.022);
        vec3 ac=-1.5*h2*p/pow(r,5.); d+=ac*dt; vec3 q=p+d*dt; float s1=dot(q,ax); if(s0*s1<0.&&cr++<2){ vec3 c=mix(p,q,s0/(s0-s1)); vec4 k2=disk(c,normalize(d)); if(cr>1) k2*=smoothstep(2.66,3.15,sqrt(h2)); col+=a*k2.rgb; a*=1.-k2.a; } p=q; s0=s1; if(a<.02) break; }
      vec3 bg=vec3(0.); if(!cap){ vec3 e=normalize(d); bg=milky(t,gr*e)*.16+vec3(.0006,.0007,.0009); vec3 c=e*210.; vec3 id=floor(c); float q=h(id.xy+id.z*17.3); if(q>.996){ vec3 f=fract(c)-.5; bg+=vec3(.9,.95,1.)*exp(-dot(f,f)*42.)*(q-.996)*260.; } }
      { float ib=sqrt(h2); col+=a*vec3(1.,.70,.40)*(1.7*exp(-pow((ib-2.66)/.050,2.))+.35*exp(-pow((ib-2.70)/.16,2.))); } float edge=smoothstep(1.,.82,length(v)); gl_FragColor=vec4((col+bg*a),edge); }`
  });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const sc = new THREE.Scene(); sc.add(q); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bm = new THREE.ShaderMaterial({
    uniforms: { t: { value: rt.texture }, bx: u.bx, by: u.by, bz: u.bz, k: u.k }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 v; uniform vec3 bx,by,bz; uniform float k; void main(){ v=uv; vec2 q=uv*2.-1.; vec3 d=bz+bx*q.x*k+by*q.y*k; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*d,1.)).xyww; }`,
    fragmentShader: `varying vec2 v; uniform sampler2D t; void main(){ vec4 c=texture2D(t,v); gl_FragColor=vec4(c.rgb,c.a); }`
  });
  const bill = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bm); bill.frustumCulled = false; bill.renderOrder = -5;
  /** dir: kara deliğe yön, dist: rs cinsinden uzaklık */
  const update = (r, dir, dist, time) => {
    u.bz.value.copy(dir); u.bx.value.crossVectors(dir, Math.abs(dir.y) > .9 ? new V3(1, 0, 0) : new V3(0, 1, 0)).normalize(); u.by.value.crossVectors(u.bx.value, dir).normalize();
    u.k.value = 30 / dist; u.o.value.copy(dir).multiplyScalar(-dist); u.time.value = time;
    const t = r.getRenderTarget(); r.setRenderTarget(rt); r.render(sc, cam); r.setRenderTarget(t);
  };
  const setAxis = a => { u.ax.value.copy(a).normalize(); u.ax1.value.crossVectors(u.ax.value, Math.abs(a.x) > .8 ? new V3(0, 0, 1) : new V3(1, 0, 0)).normalize(); u.ax2.value.crossVectors(u.ax.value, u.ax1.value); };
  return { bill, update, setAxis, u, rt };
}
export { eqToGal };
