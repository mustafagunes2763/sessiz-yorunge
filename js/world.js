// Dünya: konumlar, gezegenler, ışık, gölge, asteroit alanı, yapılar ve çarpışma
import * as THREE from '../vendor/three.module.min.js';
import { loadGeo, loadTex, dropTex, Q } from './assets.js';
import * as S from './sky.js'; import * as M from './mats.js';
const V3 = THREE.Vector3; const _v = new V3(), _w = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3();
export const EQ = new THREE.Matrix3().set(1, 0, 0, 0, 0, 1, 0, -1, 0);
const D = Math.PI / 180;
function geoBasis(lon, lat, hdg = 0) { // yerel (x sağ, y yukarı, z geri) -> gezegen
  const l = lon * D, p = lat * D; const e = new V3(-Math.sin(l), 0, -Math.cos(l)), u = new V3(Math.cos(p) * Math.cos(l), Math.sin(p), -Math.cos(p) * Math.sin(l)), s = new V3().crossVectors(e, u);
  const m = new THREE.Matrix4().makeBasis(e, u, s); return m.multiply(new THREE.Matrix4().makeRotationY(-hdg * D));
}
const MARS = { R: 3390, tex: 'mars.jpg', nrm: 'mars_n.jpg', nk: 1.0, sat: .62, gain: [1.0, .92, .80], atmo: { HR: 11, HM: 9, g: .72, top: 95, bR: ['1.2e-3', '1.1e-3', '0.9e-3'], bO: ['0.2e-3', '0.9e-3', '2.6e-3'], bM: '5.0e-3' } };
const MOON = { R: 1737, tex: 'moon.jpg', nrm: 'moon_n.jpg', nk: .42, det: .25, gain: [.92, .90, .88] };
const EARTHFAR = { R: 6371, tex: 'earth_day.jpg', atmo: { HR: 40, HM: 6, g: .76, top: 260, bR: ['1.2e-3', '2.8e-3', '6.6e-3'], bO: ['0.1e-3', '0.2e-3', '0.0'], bM: '1.0e-3' } };
export const LOC = {
  dunya: { ad: 'Alçak Dünya Yörüngesi', sun: [.74, .25, .60], tint: [1, .96, .90], expo: 1.0, dust: [.55, .62, .7] },
  ay: { ad: 'Ay Yörüngesi', sun: [-.62, .40, -.55], tint: [1, .97, .93], expo: .92, dust: [.6, .6, .58] },
  mars: { ad: 'Mars, Phobos Kuşağı', sun: [.72, .42, .30], tint: [1, .93, .84], expo: 1.0, dust: [.75, .55, .42], field: { n: [420, 300], R: 2700, y: .55, s: [7, 150], pow: 3.4, color: [.23, .185, .155], color2: [.30, .20, .145] }, gravel: { n: [260, 140], s: [.12, 1.1] } },
  saturn: { ad: 'Satürn Halkaları', sun: [-.70, .34, -.45], tint: [1, .95, .87], expo: 1.02, dust: [.85, .9, 1], field: { n: [950, 560], R: 2900, y: .062, s: [2.2, 46], pow: 3.0, color: [.62, .64, .66], color2: [.60, .55, .48], ice: 1 }, gravel: { n: [420, 240], s: [.1, 1.3] }, sheet: { n: [2600, 1000], s: [2.5, 24], y: -320, box: 3000 } },
  karadelik: { ad: 'Dokuzuncu Gezegen', sun: [.18, .10, -1], tint: [1, .74, .48], expo: 1.02, sunE: .72, dust: [1, .7, .45], field: { n: [230, 150], R: 3400, y: .5, s: [5, 90], pow: 3.4, color: [.10, .092, .088], color2: [.15, .09, .06] } }
};

export class Grid { // uzamsal karma
  constructor(c) { this.c = c; this.m = new Map(); }
  key(x, y, z) { return (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512); }
  add(o) { const c = this.c, r = o.r; for (let x = Math.floor((o.p.x - r) / c); x <= Math.floor((o.p.x + r) / c); x++) for (let y = Math.floor((o.p.y - r) / c); y <= Math.floor((o.p.y + r) / c); y++) for (let z = Math.floor((o.p.z - r) / c); z <= Math.floor((o.p.z + r) / c); z++) { const k = this.key(x, y, z); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(o); } }
  at(p) { const c = this.c; return this.m.get(this.key(Math.floor(p.x / c), Math.floor(p.y / c), Math.floor(p.z / c))); }
}
const LODN = 3, TYPES = 5;
class Field {
  constructor(w, f, seed) { this.w = w; this.f = f; this.rocks = []; this.grid = new Grid(170); this.seed = seed; this.acc = 0; }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  async build(clear) {
    const f = this.f, n = f.n[Q.hi ? 0 : 1], mat = this.mat = await M.rockMaterial({ color: f.color, color2: f.color2, ice: f.ice, rough: f.ice ? .5 : .95, tile: f.ice ? 16 : 26 }); this.im = [];
    for (let t = 0; t < TYPES; t++) for (let l = 0; l < LODN; l++) { const im = new THREE.InstancedMesh(await loadGeo(`ast${t}_${l}`), mat, n); im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.im.push(im); this.w.scene.add(im); }
    let tries = 0; while (this.rocks.length < n && tries++ < n * 14) {
      const u = this.rnd(), s = f.s[0] * Math.pow(f.s[1] / f.s[0], Math.pow(u, f.pow)); const R = f.R * Math.cbrt(this.rnd()), th = this.rnd() * 6.2832, z = this.rnd() * 2 - 1, q = Math.sqrt(1 - z * z); const p = new V3(R * q * Math.cos(th), R * z * f.y, R * q * Math.sin(th)); if (f.y < .1) { p.y = (this.rnd() + this.rnd() - 1) * f.R * f.y; const rr = f.R * Math.sqrt(this.rnd()); p.x = rr * Math.cos(th); p.z = rr * Math.sin(th); }
      if (clear.some(c => p.distanceTo(c.p) < c.r + s)) continue; const near = this.grid.at(p); if (near && near.some(o => o.p.distanceTo(p) < (o.r + s) * .9)) continue;
      const qn = new THREE.Quaternion(this.rnd() - .5, this.rnd() - .5, this.rnd() - .5, this.rnd() - .5).normalize(); const o = { p, r: s * .86, s, t: this.rnd() * TYPES | 0, m: new THREE.Matrix4().compose(p, qn, new V3(s, s, s)) }; this.rocks.push(o); this.grid.add(o);
    }
  }
  update(dt, cam) {
    this.acc -= dt; if (this.acc > 0) return; this.acc = .18; const c = this.im.map(() => 0), k = Q.hi ? 1 : .62;
    for (const o of this.rocks) { const d = Math.max(o.p.distanceTo(cam) - o.s, 1), a = o.s / d * k; if (a < .0011) continue; const l = a > .16 ? 0 : a > .03 ? 1 : 2; const i = o.t * LODN + l; this.im[i].setMatrixAt(c[i]++, o.m); }
    this.im.forEach((im, i) => { im.count = c[i]; im.visible = c[i] > 0; im.instanceMatrix.needsUpdate = true; });
  }
}

export class World {
  constructor(r, pipe) {
    this.r = r; this.pipe = pipe; this.scene = new THREE.Scene(); this.bg = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, 1, 60000); this.bcam = new THREE.PerspectiveCamera(60, 1, .01, 3e6);
    this.sun = new V3(0, 1, 0); this.L = new THREE.DirectionalLight(0xffffff, S.SUN_E); this.L.castShadow = true; const sc = this.L.shadow; const q = 10.5; sc.camera.left = sc.camera.bottom = -q; sc.camera.right = sc.camera.top = q; sc.camera.near = 1; sc.camera.far = 60; sc.mapSize.setScalar(Q.hi ? 2048 : 1024); sc.bias = -.0005; sc.normalBias = .02; this.scene.add(this.L, this.L.target);
    this.ss = new M.StaticShadow(r, Q.hi ? 4096 : 2048); this.pm = new THREE.PMREMGenerator(r); this.planets = []; this.struct = []; this.time = 0; this.focus = new V3(); this.origin = new V3();
  }
  async load(name, clear = []) {
    this.clear(name); this.name = name; const c = this.c = LOC[name]; this.sun.set(...c.sun).normalize(); this.L.color.setRGB(...c.tint); this.L.intensity = S.SUN_E * (c.sunE || 1); this.pipe.u.expo.value = this.expo = c.expo; this.pipe.u.tint.value.set(...c.tint);
    const mt = await loadTex('milky.jpg', { nomip: true, max: Q.hi ? 4096 : 2048 }); this.milky = mt; const rot = EQ.clone(); this.gal = new THREE.Matrix3().copy(rot).invert().premultiply(S.eqToGal());
    const mk = S.makeMilky(mt, rot); this.stars = await S.makeStars(rot); this.bg.add(mk, this.stars);
    const add = (m, pos, rotI, o = {}) => { m.userData.pos = pos; m.userData.rot = rotI; m.userData.spin = o.spin || 0; m.userData.u.sun.value.copy(this.sun); this.planets.push(m); this.bg.add(m); return m; };
    if (name === 'dunya') { const e = await S.makeEarth(this.sun); e.userData.u.cOff.value = .012; add(e, new V3(0, -(6371 + 560), 0), geoBasis(27.5, 37.2, -38), { spin: .00055 }); const mn = await S.makeRocky(this.sun, { ...MOON, tex: 'moonfar.jpg', nrm: null, det: 0 }); add(mn, new V3(-.55, .20, -.8).normalize().multiplyScalar(110000), new THREE.Matrix4().makeRotationY(2)); mn.renderOrder = -6; }
    if (name === 'ay') { add(await S.makeRocky(this.sun, MOON), new V3(500, -1960, -700), geoBasis(-30, 12, 20), { spin: .0006 }); const e = await S.makeRocky(this.sun, EARTHFAR); add(e, new V3(-.32, .16, -1).normalize().multiplyScalar(160000), geoBasis(30, 25, 0)); e.renderOrder = -6; }
    if (name === 'mars') { add(await S.makeRocky(this.sun, MARS), new V3(-2600, -3900, -5600), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.2, 2.0, .3)), { spin: .0002 }); const p = await S.makeRocky(this.sun, { R: 11, tex: 'phobos.jpg', det: .5, gain: [.50, .45, .40], ell: [1.22, .84, 1] }); add(p, new V3(26, 9, -52), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.4, 1.2, .3))); p.renderOrder = -4; }
    if (name === 'saturn') { const ax = new V3(.0, 1, .0); this.sat = await S.makeSaturn(this.sun, ax); const pos = new V3(46000, -.32, -98000); this.sat.planet.userData.u = this.sat.u; add(this.sat.planet, pos, new THREE.Matrix4()); this.sat.ring.position.copy(pos); this.bg.add(this.sat.ring); this.sat.u.sun.value.copy(this.sun); const t = await S.makeRocky(this.sun, { R: 2575, tex: 'titan.jpg', gain: [1.1, .85, .5], atmo: { HR: 60, HM: 45, g: .6, top: 420, bR: ['0.4e-3', '0.5e-3', '0.8e-3'], bO: ['0.1e-3', '0.5e-3', '1.6e-3'], bM: '1.2e-3' } }); add(t, new V3(-.75, .10, -.65).normalize().multiplyScalar(120000), new THREE.Matrix4()); t.renderOrder = -6; }
    if (name === 'karadelik') { this.bh = S.makeBlackHole(mt, this.gal, Q.hi ? 900 : 560); this.bh.setAxis(new V3(.24, .94, .18)); this.bg.add(this.bh.bill); this.bhDir = new V3(.18, .02, -1).normalize(); this.bh.update(this.r, this.bhDir, 21, 0); }
    // ortam haritası: gökyüzü + gezegen (güneş hariç)
    for (const p of this.planets) { p.position.copy(p.userData.pos); p.userData.u.cam.value.copy(p.userData.pos).negate(); p.userData.u.rotI.value.setFromMatrix4(p.userData.rot); }
    this.bg.updateMatrixWorld(true); this.scene.environment = null; if (this.env) this.env.dispose(); this.env = this.pm.fromScene(this.bg, 0, 1, 3e6); this.scene.environment = this.env.texture; this.scene.environmentIntensity = name === 'karadelik' ? 1.1 : 1.0;
    this.sunM = S.makeSun(this.sun, name === 'mars' ? .7 : name === 'saturn' ? .3 : 1, c.tint); if (name === 'karadelik') { this.sunM = S.makeSun(new V3(-.5, .3, .8).normalize(), .12); this.pipe.u.sunOn.value = 0; } this.bg.add(this.sunM);
    if (c.field) { this.field = new Field(this, c.field, 9177); await this.field.build(clear); }
    if (c.sheet) { const h = c.sheet, n = h.n[Q.hi ? 0 : 1]; this.sm = await M.rockMaterial({ color: c.field.color, color2: c.field.color2, ice: 1, tile: 16, rough: .5, wrap: h.box, flat: 1 }); this.sheet = []; for (const t of [0, 1, 3, 4]) { const im = new THREE.InstancedMesh(await loadGeo(`ast${t}_2`), this.sm, n >> 2); im.frustumCulled = false; for (let i = 0; i < n >> 2; i++) { const s = h.s[0] * Math.pow(h.s[1] / h.s[0], Math.pow(Math.random(), 2.6)); im.setMatrixAt(i, _m.compose(_v.set(Math.random() * h.box, h.y + (Math.random() + Math.random() - 1) * 38 + s * .3, Math.random() * h.box), _q.set(Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), _s.set(s, s, s))); } this.scene.add(im); this.sheet.push(im); } }
    if (c.gravel) { const n = c.gravel.n[Q.hi ? 0 : 1]; this.gm = await M.rockMaterial({ color: c.field.color, color2: c.field.color2, ice: c.field.ice, tile: 3, rough: c.field.ice ? .5 : .95, wrap: 260 }); this.gravel = [0, 2].map(async (t, k) => { const im = new THREE.InstancedMesh(await loadGeo(`ast${t}_2`), this.gm, n >> 1); im.frustumCulled = false; for (let i = 0; i < n >> 1; i++) { const s = c.gravel.s[0] * Math.pow(c.gravel.s[1] / c.gravel.s[0], Math.pow(Math.random(), 2.2)); im.setMatrixAt(i, _m.compose(_v.set(Math.random() * 260, Math.random() * 260, Math.random() * 260), _q.set(Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), _s.set(s, s, s))); } this.scene.add(im); return im; }); this.gravel = await Promise.all(this.gravel); }
  }
  /** Büyük yapı: iss, gateway, kervan, erlik */
  async addStructure(n, pos = new V3(), q = new THREE.Quaternion(), o = {}) {
    const arr = n === 'iss' || n === 'gateway', g = await loadGeo(arr && !Q.hi ? n + '_lo' : n), meta = g.userData.meta; const mat = arr ? await M.arrayMat(n, meta) : await M.hullMat({ tile: o.tile || 16 });
    const m = new THREE.Mesh(g, mat); m.position.copy(pos); m.quaternion.copy(q); m.updateMatrixWorld(true); this.scene.add(m);
    const vx = meta.vox, raw = atob(vx.d), set = new Set(); for (let i = 0; i < raw.length; i += 3) { const f = k => raw.charCodeAt(i + k) << 24 >> 24; set.add((f(0) + 128) * 65536 + (f(1) + 128) * 256 + f(2) + 128); }
    const s = { n, m, mat, meta, set, c: vx.c, pos: m.position, q0: q.clone().invert(), q: m.quaternion, base: new THREE.Matrix4(), p0: pos.clone(), r: g.boundingSphere.radius, ctr: g.boundingSphere.center.clone() }; this.struct.push(s);
    if (o.shadow !== false) { const objs = o.extra ? [m, ...o.extra] : [m]; const c = s.ctr.clone().applyQuaternion(q).add(pos); this.ss.update(objs, this.sun, c, s.r); s.sMat = M.G.sMat.value.clone(); this.shadowS = s; this.r.setRenderTarget(null); }
    return s;
  }
  hitStruct(p, s) { _w.subVectors(p, s.pos).applyQuaternion(s.q0).divideScalar(s.c); const x = Math.floor(_w.x) + 128, y = Math.floor(_w.y) + 128, z = Math.floor(_w.z) + 128; return x >= 0 && y >= 0 && z >= 0 && x < 256 && y < 256 && z < 256 && s.set.has(x * 65536 + y * 256 + z); }
  /** nokta katı bir şeyin içinde mi; dönüş: {s|rock} */
  solid(p, r = 0) {
    if (this.field) { const a = this.field.grid.at(p); if (a) for (const o of a) if (p.distanceToSquared(o.p) < (o.r + r) * (o.r + r)) return o; }
    for (const s of this.struct) if (!s.off && p.distanceToSquared(_v.copy(s.ctr).applyQuaternion(s.q).add(s.pos)) < (s.r + 10) ** 2 && this.hitStruct(p, s)) return s;
    return null;
  }
  /** doğru parçası boyunca tarama */
  trace(a, b, step = 8, out) { _s.subVectors(b, a); const L = _s.length(), n = Math.max(1, Math.ceil(L / step)); const p = this._t || (this._t = new V3()); for (let i = 1; i <= n; i++) { p.copy(a).addScaledVector(_s, i / n); const h = this.solid(p); if (h) { if (out) out.copy(p); return h; } _s.subVectors(b, a); } return null; }
  update(dt, t, focus) {
    this.time = t; const c = this.cam, b = this.bcam; this.L.position.copy(focus).addScaledVector(this.sun, 30); this.L.target.position.copy(focus);
    b.fov = c.fov; b.aspect = c.aspect; b.updateProjectionMatrix(); b.quaternion.copy(c.quaternion); b.position.set(0, 0, 0); b.updateMatrixWorld();
    for (const p of this.planets) { const u = p.userData; _v.copy(u.pos).addScaledVector(c.position, -.001); p.position.copy(_v); u.u.cam.value.copy(_v).negate(); if (u.spin) { u.a = (u.a || 0) + u.spin * dt; _m.copy(u.rot).multiply(_ry(u.a)); u.u.rotI.value.setFromMatrix4(_m); } else u.u.rotI.value.setFromMatrix4(u.rot); u.u.time.value = t; }
    if (this.sat) { this.sat.ring.position.copy(this.sat.planet.position); this.sat.u.loc.value.copy(c.position).multiplyScalar(.001); }
    if (this.bh) this.bh.update(this.r, this.bhDir, this.bhDist || 21, t);
    if (this.field) this.field.update(dt, c.position); if (this.sheet) this.sm.userData.u.wcam.value.copy(c.position); if (this.gravel) { this.gm.userData.u.wcam.value.copy(c.position); }
    if (this.shadowS) { const s = this.shadowS; _m.makeTranslation(s.p0.x - s.pos.x, s.p0.y - s.pos.y, s.p0.z - s.pos.z); M.G.sMat.value.multiplyMatrices(s.sMat, _m); }
    this.stars.material.uniforms.px.value = this.pipe.h / 900;
    const u = this.pipe.u; if (this.name !== 'karadelik') { _v.copy(this.sun).applyMatrix4(_m.extractRotation(b.matrixWorldInverse)); u.sunOn.value = _v.z < -.05 ? 1 : 0; _v.applyMatrix4(b.projectionMatrix); u.sun.value.copy(_v); } else u.sunOn.value = 0;
  }
  draw(r) { r.render(this.bg, this.bcam); r.clearDepth(); r.render(this.scene, this.cam); if (this.pit && this.pit.on) { r.clearDepth(); r.render(this.pit.scene, this.pit.cam); } }
  clear(next) {
    const keep = new Set([this.L, this.L.target, ...(this.keep || [])]); for (const o of [...this.scene.children]) if (!keep.has(o)) { this.scene.remove(o); if (o.isInstancedMesh) o.dispose(); }
    for (const o of [...this.bg.children]) { this.bg.remove(o); o.material && o.material.dispose(); o.geometry && o.geometry.dispose(); } if (this.bh) this.bh.rt.dispose();
    this.planets = []; this.struct = []; this.field = null; this.gravel = null; this.sheet = null; this.sat = null; this.bh = null; this.shadowS = null; this.ss.off();
    if (this.name && this.name !== next) { const t = { dunya: ['earth_', 'tr_', 'moonfar'], ay: ['moon.', 'moon_n', 'earth_day'], mars: ['mars', 'phobos'], saturn: ['saturn', 'titan', 'ring'], karadelik: [] }[this.name]; t.forEach(dropTex); }
  }
}
const _r = new THREE.Matrix4(); const _ry = a => _r.makeRotationX(-a);
