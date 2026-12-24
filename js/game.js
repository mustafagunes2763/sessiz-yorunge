// Oyun: uçuş fiziği, silahlar, füzeler, düşman yapay zekâsı, görev altyapısı
import * as THREE from '../vendor/three.module.min.js';
import { loadGeo, Q } from './assets.js';
import * as M from './mats.js'; import { FX, rdir } from './fx.js';
import { LINES } from './lines.js';
const V3 = THREE.Vector3, QT = THREE.Quaternion, R = Math.random, rr = (a, b) => a + R() * (b - a), cl = (x, a, b) => Math.min(b, Math.max(a, x));
const F = new V3(0, 0, -1), UP = new V3(0, 1, 0), X = new V3(1, 0, 0), O = new V3();
const a1 = new V3(), a2 = new V3(), a3 = new V3(), a4 = new V3(), a5 = new V3(), q1 = new QT(), q2 = new QT(), m1 = new THREE.Matrix4();
export const DIFF = { kolay: { ad: 'Akademi', in: .5, aim: 1.8, tok: 2, hp: .8, ass: 1.5 }, normal: { ad: 'Muharip', in: .8, aim: 1, tok: 3, hp: 1, ass: 1 }, zor: { ad: 'Veteran', in: 1.55, aim: .6, tok: 5, hp: 1.25, ass: .6 } };
const VM = 1500; // namlu hızı
export const TY = {
  yek: { ad: 'YEK', hull: 42, r: 6, v: 150, turn: 1.25, acc: 1.3, pts: 100, ex: 1.0 },
  kormos: { ad: 'KÖRMÖS', hull: 13, r: 3, v: 185, turn: 1.0, acc: 1.6, pts: 60, ex: .75 },
  abasi: { ad: 'ABASI', hull: 210, sh: 130, r: 12, v: 82, turn: .52, acc: .7, pts: 400, ex: 2.3 },
  taret: { ad: 'TARET', hull: 95, r: 6, pts: 150, ex: 1.3 },
  role: { ad: 'RÖLE', hull: 190, r: 13, pts: 300, ex: 2.4 },
  cekirdek: { ad: 'REAKTÖR', hull: 380, r: 16, pts: 600, ex: 3.4 },
  ana: { ad: 'ANA ÇEKİRDEK', hull: 950, r: 30, pts: 2000, ex: 5 },
  enkaz: { ad: 'ENKAZ', hull: 22, r: 9, pts: 40, ex: .7 }
};

export class Game {
  constructor(world, fx, audio, hud) { this.w = world; this.fx = fx; this.au = audio; this.hud = hud; this.t = 0; this.en = []; this.bul = []; this.mis = []; this.fl = []; this.pool = []; this.marks = []; this.q = []; this.upg = { motor: 0, zirh: 0, top: 0, fuze: 0 }; this.diff = DIFF.normal; this.view = 0; this.state = 'idle'; this.shake = 0; this.camP = new V3(); this.camQ = new QT(); this.set = { assist: true, level: true, inv: false, sens: 1, shake: 1 }; }
  async init() {
    const s = this.w.scene; this.matP = await M.texShip('poyraz', { ei: 7 }); this.matY = await M.texShip('yek', { ei: 3.2, max: 1024 }); this.matY.color.setScalar(1.8); this.matH = await M.hullMat({ tile: 7 }); this.matK = await M.hullMat({ tile: 3.4 });
    this.geo = {}; for (const n of ['poyraz', 'missile', 'yek', 'yek_lo', 'kormos', 'kormos_lo', 'abasi', 'abasi_lo', 'turret_b', 'turret_h', 'role', 'cekirdek', 'deb0', 'deb1', 'deb3']) this.geo[n] = await loadGeo(n);
    const p = this.pl = { team: 0, p: new V3(), v: new V3(), q: new QT(), w: new V3(), r: 6, player: true, f: new V3(0, 0, -1) }; p.m = new THREE.Group(); this.shipM = new THREE.Mesh(this.geo.poyraz, this.matP); this.shipM.castShadow = this.shipM.receiveShadow = true; p.m.add(this.shipM);
    p.rail = this.geo.poyraz.userData.meta.hp.map(h => { const m = new THREE.Mesh(this.geo.missile, this.matP); m.position.set(...h); m.castShadow = true; p.m.add(m); return m; });
    p.sh = this.fx.shield(p.m, new V3(9.5, 3.6, 8.6)); this.w.scene.add(p.m);
    this.eng = [[-1.715, .48, 6.2, .52], [1.715, .48, 6.2, .52], [-2.47, .0, 5.95, .44], [2.47, .0, 5.95, .44]].map(e => [new V3(e[0], e[1], e[2]), e[3]]); this.gun = [new V3(-.69, -.77, -6.5), new V3(.69, -.77, -6.5)];
    this.rcsP = [[[0, .35, -5.6], [0, 1, 0]], [[0, -.5, -5.6], [0, -1, 0]], [[-.9, 0, -5.2], [-1, 0, 0]], [[.9, 0, -5.2], [1, 0, 0]], [[-6.6, .1, 4.4], [0, 1, 0]], [[-6.6, -.3, 4.4], [0, -1, 0]], [[6.6, .1, 4.4], [0, 1, 0]], [[6.6, -.3, 4.4], [0, -1, 0]]].map(a => a.map(b => new V3(...b)));
  }
  // ---------------------------------------------------------------- görev başlangıcı
  begin(o = {}) {
    const p = this.pl, u = this.upg; for (const e of this.en) this.w.scene.remove(e.m); for (const m of this.mis) this.w.scene.remove(m.m); this.en = []; this.bul = []; this.mis = []; this.fl = []; this.marks = []; this.q = []; this.line = null; this.goal = ''; this.tick = null; this.scr = null; this.colT = 0; this.cw = 0; this.lkT = 0; this.rwT = 0; this.inc = 0; this.pull = null; this._lt = null; this.autoThr = null; this.cpData = null; this.extra = null; this.signal = null; this.boss = 0; this.bossE = null; this.freeBoost = false; this.onTimer = null; this.escaped = false; this.jamG = 0; this.erk = null; this.prot = null; this.timer = null; this.radarJam = 0; this.t = 0; this.fx.t = 0; this.fx.reset(); p.sh = this.fx.shield(p.m, new V3(9.5, 3.6, 8.6)); p.m.children.filter(c => c.userData.u && c !== p.sh).forEach(c => p.m.remove(c));
    if (!p.m.parent) this.w.scene.add(p.m); this.fxAttach();
    Object.assign(p, { hullM: 100 + u.zirh * 22, shM: 100 + u.zirh * 22, thr: .35, boost: 0, bE: 1, heat: 0, hot: false, fireT: 0, side: 0, misM: 6 + u.fuze * 2, misT: 0, dead: false, tgt: null, lock: 0, shT: 0, vmax: 165 + u.motor * 14, vb: 370 + u.motor * 26, flares: 4, flT: 0, inv: 1.5, god: false, ctrl: true, bank: 0, gee: 0, mT: 0, fT: 0, man: 0, bLock: false, ax: 0, ay: 0, az: 0 }); p.hull = p.hullM; p.shd = p.shM; p.mis = p.misM;
    p.p.copy(o.pos || O); p.v.set(0, 0, 0); p.w.set(0, 0, 0); p.q.identity(); if (o.look) { m1.lookAt(p.p, o.look, UP); p.q.setFromRotationMatrix(m1); } p.f.copy(F).applyQuaternion(p.q); p.v.copy(p.f).multiplyScalar(o.v ?? 60); p.m.visible = true; p.m.position.copy(p.p); p.m.quaternion.copy(p.q);
    this.ups = new V3(0, 1, 0); this.stat = { kill: 0, shot: 0, hit: 0, dmg: 0, pts: 0, t0: 0 }; this.camSnap = true; this.shake = 0; this.hitF = 0; this.glitch = 0; this.areaT = 0; this.area = o.area || 6500; this.tension = 0; this.lastAct = -99; this.state = 'play'; this.over = null; this.endT = 0; this.slow = 1; this.radio = 0; this.warnT = {}; this.au.setTension(0, .8); this.cine = null;
  }
  fxAttach() { const f = this.fx, s = this.w.scene; for (const m of [f.P.mesh, f.S.mesh, f.D.mesh, ...f.L, ...(f.debM || []).map(d => d.im)]) if (m.parent !== s) s.add(m); f.D.mat.uniforms.col.value.setRGB(...(this.w.c.dust || [.6, .6, .6])); f.D.mat.uniforms.amt.value = this.w.c.field ? 1.1 : .75; }
  // ---------------------------------------------------------------- telsiz
  say(id, pr = 1) { const l = LINES[id]; if (!l) return () => true; const it = { id, w: l[0], t: l[1], pr, done: false }; if (pr === 0) { if (this.line || this.q.length || this.radio > 0) return () => true; } this.q.push(it); return () => it.done; }
  callout(id, gap = 8) { const w = this.warnT; if ((w[id] || -99) > this.t - gap) return; w[id] = this.t; this.say(id, 0); }
  radioStep(dt) {
    if (this.line) { this.line.left -= dt; if (this.line.left <= 0) { this.line.done = true; this.line = null; this.hud.comm(null); this.radio = .35; } return; } if (this.radio > 0) { this.radio -= dt; return; }
    const it = this.q.shift(); if (!it) return; this.line = it; it.left = Math.max(1.6, it.t.length * .068 + .7); this.hud.comm(it); this.au.speak(it.id).then(d => { if (d && this.line === it) it.left = d + .15; });
  }
  // ---------------------------------------------------------------- yardımcılar
  near(pos, r) { return this.pl.p.distanceTo(pos) < r; }
  alive(ty) { let n = 0; for (const e of this.en) if (!e.dead && e.hostile && (!ty || e.ty === ty)) n++; return n; }
  spawn(ty, pos, o = {}) {
    const c = TY[ty], g = this.geo, e = { ty, c, p: pos.clone(), v: new V3(), q: new QT(), f: new V3(0, 0, -1), r: c.r, hull: c.hull * this.diff.hp * (o.hp || 1), dead: false, hostile: true, t: R() * 10, st: 'app', stT: 0, fireT: rr(.5, 2), burst: 0, seed: R(), hitT: -9, shd: c.sh || 0, shM: c.sh || 0, side: R() < .5 ? -1 : 1, jit: new V3(), team: 1, sp: 0, ...o }; e.hullM = e.hull;
    let m; if (ty === 'yek') { m = new THREE.Mesh(g.yek, this.matY); e.hi = g.yek; e.lo = g.yek_lo; e.eng = [[1.54, .55, 5.2, .75], [-1.54, .55, 5.2, .75]]; e.ec = [2.6, .62, .22]; }
    else if (ty === 'kormos') { m = new THREE.Mesh(g.kormos, this.matK); e.hi = g.kormos; e.lo = g.kormos_lo; e.eng = [[0, 0, 2.6, .5]]; e.ec = [2.8, .5, .2]; }
    else if (ty === 'abasi') { m = new THREE.Mesh(g.abasi, this.matH); e.hi = g.abasi; e.lo = g.abasi_lo; e.eng = g.abasi.userData.meta.eng; e.ec = [2.4, .7, .28]; }
    else if (ty === 'taret') { m = new THREE.Group(); const b = new THREE.Mesh(g.turret_b, this.matH); e.head = new THREE.Mesh(g.turret_h, this.matH); e.head.position.y = 2.1; m.add(b, e.head); if (o.sc) m.scale.setScalar(o.sc); }
    else if (ty === 'role') m = new THREE.Mesh(g.role, this.matH); else if (ty === 'cekirdek') { m = new THREE.Mesh(g.cekirdek, this.matH); } else if (ty === 'ana') { m = new THREE.Mesh(g.cekirdek, this.matH); m.scale.setScalar(1.9); }
    else if (ty === 'enkaz') { m = new THREE.Mesh(g[['deb0', 'deb1', 'deb3'][R() * 3 | 0]], this.matK); m.scale.setScalar(2.6); e.spin = rdir(); }
    e.m = m; if (o.q) e.q.copy(o.q); else if (o.look) { m1.lookAt(e.p, o.look, UP); e.q.setFromRotationMatrix(m1); } e.f.copy(F).applyQuaternion(e.q); if (c.v) e.v.copy(e.f).multiplyScalar(c.v); if (o.vel) e.v.copy(o.vel); m.position.copy(e.p); m.quaternion.copy(e.q); if (e.shM) e.sh = this.fx.shield(m, new V3(14, 7, 16), [1, .28, .10]);
    this.w.scene.add(m); this.en.push(e); return e;
  }
  /** oyuncunun ya da bir noktanın çevresinden dalga */
  wave(list, from, spread = 220, o = {}) { const out = []; for (const [ty, n] of list) for (let i = 0; i < n; i++) { const p = rdir().multiplyScalar(spread * R()).add(from); p.y *= .7; for (let k = 0; k < 6 && this.w.solid(p, 25); k++) p.copy(rdir().multiplyScalar(spread * 1.4)).add(from); out.push(this.spawn(ty, p, { look: o.look || this.pl.p, ...o })); this.fx.P.emit(0, p, O, .5, 6, 34, 3, 1, .4); } this.au.play('warpin', { p: from, ref: 400, v: .8 }); this.callout('g_contact', 20); this.lastAct = this.t; return out; }
  bullet(p, d, sp, v, dmg, team, col, life = 1.35, w = .13, src) { const b = this.pool.pop() || { p: new V3(), v: new V3(), d: new V3() }; b.p.copy(p); b.d.copy(d); b.v.copy(d).multiplyScalar(sp).add(v); b.life = life; b.dmg = dmg; b.team = team; b.c = col; b.w = w; b.age = 0; b.src = src; b.nf = false; this.bul.push(b); return b; }
  lead(from, fv, to, tv, sp, out) { a4.subVectors(to, from); a5.subVectors(tv, fv); const a = a5.lengthSq() - sp * sp, b = 2 * a4.dot(a5), c = a4.lengthSq(); let t = 0; const D = b * b - 4 * a * c; if (D > 0) { const s = Math.sqrt(D), t1 = (-b - s) / (2 * a), t2 = (-b + s) / (2 * a); t = Math.min(t1 > 0 ? t1 : 1e9, t2 > 0 ? t2 : 1e9); if (t > 20) t = 0; } out.copy(to).addScaledVector(a5, t); return t; }

  // ---------------------------------------------------------------- hasar
  hurt(e, d, pt, dir, src) {
    if (e.dead) return; if (e.player) return this.hurtP(d, pt); e.hitT = this.t; if (!e.awake) e.awake = true;
    if (e.shd > 0) { e.shd -= d; e.sh && e.sh.hit(pt); this.au.play('shield', { p: pt, ref: 90, v: .5, gap: .06 }); if (e.shd <= 0) { e.shd = 0; this.fx.explosion(pt, .5, e.v, { noDebris: true, tint: [1, .7, .5] }); } return; }
    let k = 1; if (e.ty === 'abasi' && dir) { const c = -dir.dot(e.f); if (c > .45) { k = .34; if (src === 'mis') k = .8; } } if (e.guard) k = 0; e.hull -= d * k; if (k < .5 && src !== 'mis') this.au.play('hull1', { p: pt, ref: 60, v: .35, r: 1.4, gap: .07 }); this.stat.dmg += d * k;
    if (e.hull <= 0) this.kill(e); else if (e.hull < e.hullM * .4 && R() < .25) this.fx.P.emit(2, pt, e.v, .8, .5, 2.4, 1.3, 1.1, 1, .7);
  }
  kill(e, quiet) {
    if (e.dead) return; e.dead = true; e.hull = 0; const c = e.c; this.fx.explosion(e.p, c.ex, e.v); if (c.ex > 1.8) { for (let i = 0; i < 4; i++) this.fx.explosion(rdir(a1).multiplyScalar(e.r * .8).add(e.p).clone(), c.ex * .45, e.v, { delay: .12 + i * .16, noDebris: true }); }
    const d = e.p.distanceTo(this.pl.p); this.au.play(c.ex > 3 ? 'expl2' : c.ex > 1.5 ? 'expl1' : 'expl0', { p: e.p, ref: 130 + c.ex * 90, v: 1, j: .2 }); this.shake = Math.max(this.shake, cl(c.ex * 60 / (d + 30), 0, 1)); this.w.scene.remove(e.m);
    if (d < e.r + c.ex * 9 && !e.noblast) this.hurtP(c.ex * 12 * (1 - d / (e.r + c.ex * 9)), e.p); if (e.hostile && !quiet) { this.stat.kill++; this.stat.pts += c.pts; if (this.pl.tgt === e) this.pl.tgt = null; this.hud.killFeed(e.ad || c.ad, c.pts); } e.onDead && e.onDead(e); this.lastAct = this.t;
  }
  hurtP(d, pt) {
    const p = this.pl; if (p.dead || p.inv > 0 || p.god || this.state !== 'play') return; d *= this.diff.in * (this.ease || 1); p.shT = 0; this.lastAct = this.t; this.hitF = Math.min(1, this.hitF + d * .022); this.shake = Math.min(1, this.shake + d * .02); this.hud.dmgDir(pt);
    if (p.shd > 0) { p.shd -= d; p.sh.hit(pt); this.au.play('shield', { v: .7, gap: .05 }); if (p.shd <= 0) { p.hull += p.shd; p.shd = 0; this.callout('g_shield', 6); this.glitch = .5; } } else { p.hull -= d; this.au.play(R() < .5 ? 'hull0' : 'hull1', { v: .9, gap: .05 }); this.glitch = Math.min(1, this.glitch + d * .02); this.fx.P.emit(2, pt, p.v, .7, .4, 2, 1.2, 1, 1, .6); const k = p.hull / p.hullM; if (k < .2) this.callout('g_hull20', 15); else if (k < .5) this.callout('g_hull50', 40); } if (navigator.vibrate) try { navigator.vibrate(Math.min(60, 12 + d * 2)); } catch (e) { }
    if (p.hull <= 0) { p.hull = 0; p.dead = true; this.fx.explosion(p.p, 2, p.v); this.au.play('expl2', { v: 1 }); p.m.visible = false; this.shake = 1; this.fail('f_dead', 'Poyraz 07 imha edildi'); }
  }
  fail(id, why) { if (this.over) return; this.over = { ok: false, why }; this.endT = 4.2; this.q.length = 0; if (this.line) this.line.left = 0; this.radio = .5; this.say(id); }
  win() { if (this.over) return; this.over = { ok: true }; this.endT = 1.2; }

  // ---------------------------------------------------------------- oyuncu
  player(dt, I) {
    const p = this.pl; if (p.inv > 0) p.inv -= dt; if (p.dead) return; const ctl = p.ctrl ? 1 : 0;
    const pit = I.pitch * ctl, yaw = I.yaw * ctl; let rol = I.roll * ctl; p.thr = cl(p.thr + (I.dthr || 0) * dt, 0, 1); if (I.thr != null) p.thr = I.thr; if (!p.ctrl && this.autoThr != null) p.thr = this.autoThr;
    const wantB = I.boost && ctl && p.bE > .02 && !p.bLock; p.boost += ((wantB ? 1 : 0) - p.boost) * (1 - Math.exp(-dt * 4)); p.bE = cl(p.bE + (wantB ? -dt / (5.5 + this.upg.motor) : dt / 11), 0, 1); if (p.bE <= .02) p.bLock = true; if (p.bE > .22 || !I.boost) p.bLock = p.bE <= .02; if (this.freeBoost) p.bE = 1;
    const turn = (1 - p.boost * .34) * (1 + .18 * Math.exp(-(((p.thr - .5) / .28) ** 2))) * (1 + this.upg.motor * .05); const wx = pit * 1.12 * turn, wy = -yaw * .86 * turn; let wz = -rol * 2.3;
    if (this.set.level && Math.abs(rol) < .05 && ctl) { a1.copy(this.ups).applyQuaternion(q1.copy(p.q).invert()); const L = Math.hypot(a1.x, a1.y); if (L > .25) wz += Math.atan2(-a1.x, a1.y) * -1 * cl((L - .25) * 1.6, 0, 1) * -.9 * (1 - Math.min(1, Math.abs(pit) * 1.4)); }
    const k = 1 - Math.exp(-dt * 6.2); p.ax = wx - p.w.x; p.ay = wy - p.w.y; p.az = wz - p.w.z; p.w.x += p.ax * k; p.w.y += p.ay * k; p.w.z += p.az * k;
    q1.set(p.w.x * dt * .5, p.w.y * dt * .5, p.w.z * dt * .5, 1).normalize(); p.q.multiply(q1).normalize(); p.f.copy(F).applyQuaternion(p.q);
    const v0 = a2.copy(p.v); if (this.set.assist) { const sp = p.thr * p.vmax + p.boost * (p.vb - p.thr * p.vmax); a1.copy(p.f).multiplyScalar(sp).sub(p.v); const al = a1.dot(p.f); a3.copy(p.f).multiplyScalar(al); a1.sub(a3); const fa = al > 0 ? 75 + p.boost * 190 : 85; p.v.addScaledVector(p.f, cl(al, -fa * dt, fa * dt)); const L = a1.length(), la = (88 + this.upg.motor * 10) * dt; if (L > 0) p.v.addScaledVector(a1, Math.min(1, Math.max(la, L * dt * 1.5) / L)); }
    else { p.v.addScaledVector(p.f, (p.thr * 62 + p.boost * 170) * dt); const L = p.v.length(); if (L > p.vb * 1.15) p.v.multiplyScalar(p.vb * 1.15 / L); }
    const g = a3.subVectors(p.v, v0).length() / Math.max(dt, 1e-4) / 9.81; p.gee += (Math.min(g * .55, 14) - p.gee) * (1 - Math.exp(-dt * 5)); a1.copy(p.p); p.p.addScaledVector(p.v, dt);
    // çarpışma
    let h = this.w.solid(p.p, 5) || this.w.solid(a4.copy(p.p).addScaledVector(p.f, 6), 1); if (h && !this.ghost) { const ok = (this.colT || 0) < this.t; this.colT = this.t + .7; const sp = p.v.length(); if (h.p) { a5.subVectors(p.p, h.p).normalize(); p.p.copy(h.p).addScaledVector(a5, h.r + 6); const vn = p.v.dot(a5); if (vn < 0) { p.v.addScaledVector(a5, -1.5 * vn); if (ok) this.hurtP(Math.min(18, 4 + -vn * .12), a4.copy(p.p).addScaledVector(a5, -5)); this.au.play('hull0', { v: 1, r: .7, gap: .2 }); } } else { p.p.copy(a1).addScaledVector(p.v, -dt * 1.5); a5.copy(p.v).normalize(); p.v.multiplyScalar(-.45); if (ok) this.hurtP(Math.min(20, 5 + sp * .10), a4.copy(p.p).addScaledVector(a5, 5)); this.au.play('hull0', { v: 1, r: .7, gap: .2 }); } this.shake = 1; }
    // yaklaşma uyarısı
    if ((this.cw = (this.cw || 0) - dt) < 0) { this.cw = .25; const L = p.v.length(); this.pull = L > 60 && this.w.trace(p.p, a4.copy(p.p).addScaledVector(p.v, 1.15), 14); if (this.pull) this.callout('g_coll', 12); }
    if (this.pull && this.pull.p && this.set.assist && this.diff !== DIFF.zor) { const o = this.pull; a5.subVectors(p.p, o.p); a5.addScaledVector(p.f, -a5.dot(p.f)); const m = a5.length(); if (m < o.r + 16) { if (m < 1) a5.copy(UP).applyQuaternion(p.q); else a5.divideScalar(m); p.v.addScaledVector(a5, 120 * dt); } }
    p.bank += ((-yaw * .38 - p.w.z * .05) - p.bank) * (1 - Math.exp(-dt * 5)); p.m.position.copy(p.p); q2.setFromAxisAngle(a5.set(0, 0, 1), p.bank); p.m.quaternion.copy(p.q).multiply(q2).multiply(q1.setFromAxisAngle(X, p.w.x * .06)); p.m.updateMatrixWorld();
    // kalkan / ısı / füze dolumu
    p.shT += dt; if (p.shT > 5.5 && p.shd < p.shM) { const was = p.shd <= 0; p.shd = Math.min(p.shM, p.shd + dt * 15); if (was) this.callout('g_shieldup', 30); } p.heat = Math.max(0, p.heat - dt * (p.hot ? .36 : .30)); if (p.hot && p.heat < .25) p.hot = false; if (p.mis < p.misM) { p.misT += dt; if (p.misT > 11 - this.upg.fuze * 1.5) { p.misT = 0; p.mis++; } } p.rail.forEach((m, i) => m.visible = i < Math.ceil(p.mis / p.misM * 8)); if (p.flares < 4) { p.flT += dt; if (p.flT > 13) { p.flT = 0; p.flares++; } }
    this.targeting(dt); // hedef
    p.fireT -= dt; if (I.fire && ctl && !p.hot && p.fireT <= 0) this.shoot(); if (I.missile && ctl) this.launch(); if (I.flare && ctl) this.flare(); if (I.next) this.nextTgt();
    // görseller
    const th = Math.max(p.thr * .8, p.boost * 1.25) + .06, v = this.view === 1; if (!v) for (const [e, r] of this.eng) { a1.copy(e).applyMatrix4(p.m.matrixWorld); a3.set(0, 0, 1).applyQuaternion(p.m.quaternion); this.fx.plume(a1, a3, th, r, [.42 + p.boost * .25, .72 + p.boost * .1, 1.55], e.x * 1.7); }
    if (!v) { const J = [p.ax < -.12, p.ax > .12, p.ay < -.12, p.ay > .12, p.az > .2, p.az < -.2, p.az < -.2, p.az > .2]; J[4] = J[4]; for (let i = 0; i < 8; i++) if (J[i]) { const [o, d] = this.rcsP[i]; a1.copy(o).applyMatrix4(p.m.matrixWorld); a3.copy(d).applyQuaternion(p.m.quaternion); this.fx.rcs(a1, a3, .7 + R() * .6); } }
    const D = p.p.length(); if (D > this.area) { this.areaT += dt; this.callout('g_area', 9); if (this.areaT > 25) this.fail('f_dead', 'Görev alanını terk ettin'); } else this.areaT = 0;
  }
  targeting(dt) {
    const p = this.pl; let best = null, bs = 1e9; for (const e of this.en) { if (e.dead || !e.hostile || e.guard) continue; a1.subVectors(e.p, p.p); const d = a1.length(); if (d > 4200 || (this.radarJam && d > (e.ty === 'role' ? 900 : 1300))) continue; const c = a1.dot(p.f) / d; const s = (1 - c) * 2600 + d * .35 - (e === p.tgt ? 260 : 0); if (c > .72 && s < bs) { bs = s; best = e; } }
    if (p.man > 0) p.man -= dt; if (p.tgt && (p.tgt.dead || p.tgt.guard || p.tgt.p.distanceTo(p.p) > 5200)) { p.tgt = null; p.man = 0; } if (!(p.man > 0) || !p.tgt) if (best) p.tgt = best;
    const e = p.tgt; p.aim = null; if (e) { const t = this.lead(p.p, p.v, e.p, e.v, VM, p.lp || (p.lp = new V3())); p.dist = e.p.distanceTo(p.p); if (p.dist < VM * 1.35) { a1.subVectors(p.lp, p.p).normalize(); const c = a1.dot(p.f), cone = Math.cos((this.touch ? .15 : .105) * this.diff.ass + e.r / Math.max(p.dist, 30)); if (c > cone) p.aim = p.lp; }
      a1.subVectors(e.p, p.p); const c2 = a1.dot(p.f) / Math.max(a1.length(), 1), lt = 1.35 - this.upg.fuze * .2; if (c2 > .90 && p.dist < 2700 && p.mis > 0) { const o = p.lock; p.lock = Math.min(1, p.lock + dt / lt); if (p.lock >= 1 && o < 1) this.au.beep(1560, .28, .07); else if (p.lock < 1) { this.lkT = (this.lkT || 0) - dt; if (this.lkT < 0) { this.lkT = .17; this.au.beep(1040, .05, .045); } } } else p.lock = Math.max(0, p.lock - dt * 2.4); if (e !== this._lt) { p.lock = 0; this._lt = e; } } else p.lock = 0;
  }
  nextTgt() { const p = this.pl, L = this.en.filter(e => !e.dead && e.hostile && !e.guard).sort((a, b) => a.p.distanceTo(p.p) - b.p.distanceTo(p.p)); if (!L.length) return; const i = L.indexOf(p.tgt); p.tgt = L[(i + 1) % L.length]; p.man = 9; p.lock = 0; this.au.beep(700, .04, .06); }
  shoot() {
    const p = this.pl, u = this.upg.top; p.fireT = .078; const g = a1.copy(this.gun[p.side]).applyMatrix4(p.m.matrixWorld); p.side ^= 1; const d = a3; if (p.aim) d.subVectors(p.aim, g).normalize(); else d.copy(p.p).addScaledVector(p.f, 900).sub(g).normalize(); const sp = p.aim ? .0016 : .0026; d.x += (R() - .5) * sp * 2; d.y += (R() - .5) * sp * 2; d.z += (R() - .5) * sp * 2; d.normalize();
    this.bullet(g, d, VM, p.v, 7.5 * (1 + u * .17), 0, [7.5, 4.6, 1.9], 1.35, .11); this.fx.muzzle(g, d, p.v); if (p.side) this.fx.light(g, 320, [1, .75, .4], .05); this.au.play('gun' + (R() * 3 | 0), { v: .42, j: .1 }); p.heat += .0165 * (1 - u * .12); this.shake = Math.max(this.shake, .055); this.stat.shot++; if (p.heat >= 1) { p.heat = 1; p.hot = true; this.callout('g_heat', 10); this.au.beep(300, .25, .1, 'square', 160); }
  }
  launch() { const p = this.pl; if ((p.mT || 0) > this.t || p.mis <= 0) return; if (p.lock < 1) { this.au.beep(240, .1, .08, 'square'); p.mT = this.t + .3; return; } p.mT = this.t + .42; const i = Math.min(7, Math.ceil(p.mis / p.misM * 8) - 1); p.mis--; a1.copy(p.rail[i].position).applyMatrix4(p.m.matrixWorld); this.missile(a1, p.q, p.v, 0, p.tgt); this.au.play('missile', { v: .85 }); }
  missile(pos, q, v, team, tgt) { const m = new THREE.Mesh(this.geo.missile, team ? this.matH : this.matP); if (team) m.scale.setScalar(1.25); const o = { p: pos.clone(), q: q.clone(), v: v.clone(), f: F.clone().applyQuaternion(q), team, tgt, m, t: 0, r: 1.5, hull: 6, tr: 0 }; o.v.addScaledVector(a5.set(0, -1, 0).applyQuaternion(q), 9); m.position.copy(pos); this.w.scene.add(m); this.mis.push(o); return o; }
  flare() { const p = this.pl; if ((p.fT || 0) > this.t || p.flares <= 0) return; p.fT = this.t + .7; p.flares--; this.au.play('gun_e', { v: .5, r: .6 }); for (let i = 0; i < 7; i++) { a1.set(rr(-1, 1), rr(-.9, .5), rr(.2, 1)).normalize().applyQuaternion(p.q); const f = { p: p.p.clone().addScaledVector(a1, 4), v: p.v.clone().multiplyScalar(.85).addScaledVector(a1, rr(26, 58)), t: 2.6 }; this.fl.push(f); } for (const m of this.mis) if (m.team && m.tgt === p && R() < .9) { m.tgt = this.fl[this.fl.length - 1 - (R() * 7 | 0)]; m.fooled = true; } }

  // ---------------------------------------------------------------- mermi ve füzeler
  bullets(dt) {
    const B = this.bul, p = this.pl; for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i]; b.life -= dt; b.age += dt; a1.copy(b.p); b.p.addScaledVector(b.v, dt); let hit = b.life <= 0;
      if (!hit) {
        const seg = a2.subVectors(b.p, a1), L2 = seg.lengthSq(); const test = (c, r) => { a3.subVectors(c, a1); const t = cl(a3.dot(seg) / L2, 0, 1); a4.copy(a1).addScaledVector(seg, t); return a4.distanceToSquared(c) < r * r; };
        if (b.team === 0) { for (const e of this.en) if (!e.dead && (e.hostile || e.ty === 'enkaz') && test(e.p, e.r * (this.touch ? 1.3 : 1.12) + .5)) { hit = true; this.hurt(e, b.dmg, a4, b.d); if (!e.dead) this.fx.impact(a4, a5.copy(b.d).negate(), e.v, e.shd > 0 ? { col: [6, 2.2, .8], n: 3 } : {}); this.stat.hit++; if (e.hostile) this.hud.hitMark(); break; } if (!hit) for (const m of this.mis) if (m.team && test(m.p, 5)) { m.hull -= b.dmg; hit = true; if (m.hull <= 0) m.boom = true; break; } }
        else { if (!p.dead && test(p.p, 5.4)) { hit = true; this.hurtP(b.dmg, a4); this.fx.impact(a4, a5.copy(b.d).negate(), p.v, { col: [6, 2, .8], n: 5 }); } else { if (!b.nf && !p.dead && b.p.distanceTo(p.p) < 22) { b.nf = true; this.au.play('gun_e', { v: .12, r: 1.7, gap: .08 }); } const pr = this.prot; if (pr && !pr.dead && b.p.distanceToSquared(pr.pos) < pr.R * pr.R && this.w.hitStruct(b.p, pr.s)) { hit = true; pr.hull -= b.dmg * .8 * this.diff.in * (this.ease || 1); this.fx.impact(b.p, a5.copy(b.d).negate(), O, { n: 4 }); } } }
        if (!hit) { const st = this.w.trace(a1, b.p, 11, a4); if (st) { hit = true; const c = st.p ? (this.w.c.field.ice ? [.5, .54, .6] : [.13, .11, .10]) : null; if (a4.distanceToSquared(this.w.cam.position) < 2.2e6) this.fx.impact(a4, a5.copy(b.d).negate(), O, { n: 5, dust: c }); } }
      }
      if (hit) { B[i] = B[B.length - 1]; B.pop(); this.pool.push(b); continue; } const L = Math.min(b.age * 900 + 1, b.team ? 20 : 26); a5.copy(b.p).addScaledVector(b.d, -L); this.fx.S.add(0, a5, b.d, L, b.w, b.c[0], b.c[1], b.c[2]);
    }
  }
  missiles(dt) {
    const p = this.pl; let inc = 0, nd = 1e9; for (let i = this.fl.length - 1; i >= 0; i--) { const f = this.fl[i]; f.t -= dt; if (f.t <= 0) { this.fl.splice(i, 1); f.dead = true; continue; } f.p.addScaledVector(f.v, dt); f.v.multiplyScalar(1 - dt * .5); this.fx.S.add(3, f.p, F, 0, 2.4, 9 * f.t, 6 * f.t, 3.6 * f.t); if (R() < dt * 40) this.fx.P.emit(1, f.p, rdir(a1).multiplyScalar(14).add(f.v), .5, .04, .01, 7, 4, 1.5); }
    for (let i = this.mis.length - 1; i >= 0; i--) {
      const m = this.mis[i]; m.t += dt; const T = m.tgt, vm = m.team ? 285 : 620, tr = m.team ? 1.05 : 2.3; if (T && !T.dead) { const d = m.p.distanceTo(T.p); this.lead(m.p, O, T.p, T.v, Math.max(m.v.length(), 200), a1); a1.sub(m.p).normalize(); if (m.t > .32) { m1.lookAt(O, a1, a2.copy(UP).applyQuaternion(m.q)); q1.setFromRotationMatrix(m1); m.q.rotateTowards(q1, tr * dt * (m.t < 1 ? .7 : 1)); } if (T === p) { inc++; nd = Math.min(nd, d); } if (d < (T.r || 2) + 7) m.boom = true; }
      m.f.copy(F).applyQuaternion(m.q); const L = m.v.length(); if (m.t > .28) { const s = Math.min(vm, L + 420 * dt); a2.copy(m.f).multiplyScalar(s); m.v.lerp(a2, 1 - Math.exp(-dt * 5)); a3.copy(m.p).addScaledVector(m.f, -1.9); this.fx.plume(a3, a2.copy(m.f).negate(), 1, .34, m.team ? [2.6, .7, .3] : [1.7, 1.2, .8], i); m.tr -= dt; if (m.tr < 0) { m.tr = .028; this.fx.P.emit(3, a3, a2.multiplyScalar(18), 1.5, .5, 2.6, .30, .28, .27, .20); this.fx.P.emit(0, a3, O, .28, .9, .3, 2.6, 1.1, .4); } }
      a4.copy(m.p); m.p.addScaledVector(m.v, dt); if (m.t > .5 && this.w.trace(a4, m.p, 7)) m.boom = true; if (m.t > (m.team ? 9 : 7)) m.boom = true;
      if (m.boom) { this.fx.explosion(m.p, .85, O, { noDebris: true }); this.au.play('expl0', { p: m.p, ref: 140 }); const rad = 26; for (const e of this.en) if (m.team === 0 && !e.dead && (e.hostile || e.ty === 'enkaz')) { const d = e.p.distanceTo(m.p) - e.r; if (d < rad) { this.hurt(e, 95 * (1 + this.upg.fuze * .15) * cl(1.2 - d / rad, 0, 1), m.p, m.f, 'mis'); this.hud.hitMark(); } } if (m.team) { const d = p.p.distanceTo(m.p) - 5; if (d < rad) this.hurtP(34 * cl(1.15 - d / rad, 0, 1), m.p); } this.w.scene.remove(m.m); this.mis.splice(i, 1); continue; }
      m.m.position.copy(m.p); m.m.quaternion.copy(m.q);
    }
    this.inc = inc; this.incD = nd; if (inc) { this.callout('g_missile', 7); this.rwT = (this.rwT || 0) - dt; if (this.rwT < 0) { this.rwT = cl(nd / 1500, .09, .5); this.au.beep(1250, .05, .09, 'square'); } }
  }

  // ---------------------------------------------------------------- düşmanlar
  steer(e, d, dt, rate) { a5.copy(UP).applyQuaternion(e.q); a4.copy(d).sub(e.f); a5.addScaledVector(a4, 1.8).normalize(); m1.lookAt(O, d, a5); q1.setFromRotationMatrix(m1); e.q.rotateTowards(q1, rate * dt); e.f.copy(F).applyQuaternion(e.q); }
  avoid(e, d) { // kaya ve yapılardan kaçın
    if ((e.avT = (e.avT || 0) - 1) <= 0) { e.avT = 7; a1.copy(e.p).addScaledVector(e.f, 90 + e.c.v * .8); e.avo = this.w.trace(e.p, a1, 16); if (e.avo) { if (e.avo.p) { e.avn = (e.avn || new V3()).subVectors(e.p, e.avo.p); } else (e.avn = e.avn || new V3()).subVectors(e.p, e.avo.pos); e.avn.addScaledVector(e.f, -e.avn.dot(e.f)).normalize(); if (e.avn.lengthSq() < .1) e.avn.set(0, 1, 0); } } if (e.avo) d.addScaledVector(e.avn, 1.7).normalize(); 
    for (const o of this.en) if (o !== e && !o.dead && o.c.v) { a1.subVectors(e.p, o.p); const L = a1.length(); if (L < 42) d.addScaledVector(a1, .9 / Math.max(L, 4)); } return d.normalize();
  }
  enemies(dt) {
    const p = this.pl, D = this.diff; let shooters = 0; for (const e of this.en) if (!e.dead && e.shooting) shooters++;
    for (let i = this.en.length - 1; i >= 0; i--) {
      const e = this.en[i]; if (e.dead) { this.en.splice(i, 1); continue; } e.t += dt; const c = e.c, dp = e.p.distanceTo(p.p); if (e.shM && e.shd < e.shM && this.t - e.hitT > 6) e.shd = Math.min(e.shM, e.shd + dt * 14);
      if (e.ty === 'enkaz') { e.p.addScaledVector(e.v, dt); q1.setFromAxisAngle(e.spin, dt * .7); e.q.premultiply(q1); }
      else if (e.ty === 'yek') this.aiFighter(e, dt, dp, shooters); else if (e.ty === 'kormos') this.aiKami(e, dt, dp); else if (e.ty === 'abasi') this.aiHeavy(e, dt, dp); else if (e.ty === 'taret') this.aiTurret(e, dt, dp); else if (e.ty === 'role') { q1.setFromAxisAngle(UP, dt * .12); e.q.multiply(q1); } else if (e.ty === 'cekirdek' || e.ty === 'ana') { q1.setFromAxisAngle(a1.set(0, 0, 1), dt * .4); e.q.multiply(q1); if (!e.guard && R() < dt * 3) this.fx.P.emit(0, rdir(a1).multiplyScalar(e.r).add(e.p), O, .4, 1, 5, 4, 1.2, .3); }
      if (e.par) { e.p.copy(e.off).applyQuaternion(e.par.q).add(e.par.pos); }
      e.m.position.copy(e.p); e.m.quaternion.copy(e.q); if (e.hi) { e.m.geometry = dp < (Q.hi ? 420 : 230) ? e.hi : e.lo; if (e.eng && dp < 3500) { a3.set(0, 0, 1).applyQuaternion(e.q); for (const g of e.eng) { a1.set(g[0], g[1], g[2]).applyQuaternion(e.q).add(e.p); this.fx.plume(a1, a3, .35 + .5 * e.sp, g[3] * .8, e.ec, g[0]); } } }
      if (e.ty !== 'enkaz' && c.v) { const s = this.w.solid(e.p, 2); if (s && e.t > 2) { this.hurt(e, 60 * dt * 10, e.p, null); a1.copy(e.p).sub(s.p || s.pos).normalize(); e.p.addScaledVector(a1, 60 * dt); } }
      if (c.v && !e.dead && dp < e.r + 6 && e.ty !== 'kormos') { a1.subVectors(e.p, p.p).normalize(); this.hurt(e, 30, a4.copy(e.p).addScaledVector(a1, -e.r), null); this.hurtP(14, a4); p.v.addScaledVector(a1, -45); e.p.addScaledVector(a1, 8); this.shake = 1; }
    }
  }
  aimAt(e, dt, dp) { const pr = this.prot; if (e.goalP == null) e.goalP = pr && !pr.dead && R() < (pr.w ?? .5); return e.goalP && pr && !pr.dead && !(this.t - e.hitT < 5 && dp < 900) ? pr : null; }
  aiFighter(e, dt, dp, sh) {
    const c = e.c, p = this.pl, pr = this.aimAt(e, dt, dp), tp = pr ? (e.tp || (e.tp = rdir().multiplyScalar(pr.R * .35)), a3.copy(pr.pos).add(e.tp)) : a3.copy(p.p), d = pr ? e.p.distanceTo(tp) : dp; e.stT -= dt; let sp = 1; const dir = a2; e.shooting = false;
    if (p.dead && e.st !== 'evd') { e.st = 'evd'; e.stT = 5; e.ev = rdir(); }
    if (e.st === 'app') { if (!pr) this.lead(e.p, e.v, p.p, p.v, 720, a3); dir.subVectors(a3, e.p).normalize(); const an = dir.dot(e.f); sp = d > 1300 ? 1.7 : d > 600 ? 1.15 : .9; if (d < (pr ? 260 : 130) || (e.stT < -9 && d < 700)) { e.st = 'evd'; e.stT = rr(2.2, 4.4); e.ev = rdir().addScaledVector(e.f, .9); if (pr) e.ev.addScaledVector(a1.subVectors(e.p, pr.pos).normalize(), 1.3); e.ev.normalize(); }
      if (this.t - e.hitT < .35 && R() < dt * 2.2) { e.st = 'evd'; e.stT = rr(1.2, 2.4); e.ev = rdir().addScaledVector(e.f, .7).normalize(); }
      e.fireT -= dt; if (an > .975 && d < 950 && e.fireT < 0 && (pr || sh < this.diff.tok)) { e.shooting = true; if (e.burst <= 0) e.burst = 5 + (R() * 5 | 0); e.gT = (e.gT || 0) - dt; if (e.gT < 0) { e.gT = .105; e.burst--; e.side = -e.side; a1.set(.98 * e.side, -1.1, -4.6).applyQuaternion(e.q).add(e.p); dir.subVectors(a3, a1).normalize(); const er = .013 * this.diff.aim; dir.x += (R() - .5) * er * 2; dir.y += (R() - .5) * er * 2; dir.z += (R() - .5) * er * 2; dir.normalize(); this.bullet(a1, dir, 720, e.v, 4.2, 1, [9, 1.6, .5], 1.7, .15, e); this.fx.muzzle(a1, dir, e.v, [9, 2, .6]); this.au.play('gun_e', { p: e.p, ref: 70, v: .5, gap: .04 }); if (e.burst <= 0) { e.fireT = rr(.9, 2.2); } } dir.subVectors(a3, e.p).normalize(); } }
    else { dir.copy(e.ev); const w = e.t * 1.7 + e.seed * 9; dir.x += Math.sin(w) * .35; dir.y += Math.cos(w * 1.3) * .35; dir.normalize(); sp = 1.45; if (e.stT < 0) { e.st = 'app'; e.stT = 0; e.goalP = null; e.tp = null; } if (e.p.length() > this.area * .9) dir.copy(e.p).multiplyScalar(-1).normalize(); }
    this.avoid(e, dir); this.steer(e, dir, dt, c.turn * (e.st === 'evd' ? 1.25 : 1)); e.sp += (sp - e.sp) * (1 - Math.exp(-dt * 1.6)); a1.copy(e.f).multiplyScalar(c.v * e.sp); e.v.lerp(a1, 1 - Math.exp(-dt * c.acc * 1.8)); e.p.addScaledVector(e.v, dt);
  }
  aiKami(e, dt, dp) {
    const c = e.c, p = this.pl, pr = this.aimAt(e, dt, dp), dir = a2; if (pr) { a3.copy(pr.pos).add(e.tp || (e.tp = rdir().multiplyScalar(pr.R * .2))); } else this.lead(e.p, O, p.p, p.v, c.v * 1.7, a3); dir.subVectors(a3, e.p); const d = dir.length(); dir.divideScalar(d); const w = e.t * 2.6 + e.seed * 20, k = d > 160 ? .22 : .04; dir.x += Math.sin(w) * k; dir.y += Math.cos(w * .9) * k; dir.normalize(); if (!pr || d > 150) this.avoid(e, dir); this.steer(e, dir, dt, c.turn * (pr ? .8 : 1)); e.sp = d > 900 ? 1.5 : 1.15; a1.copy(e.f).multiplyScalar(c.v * e.sp); e.v.lerp(a1, 1 - Math.exp(-dt * 2.4)); e.p.addScaledVector(e.v, dt);
    if (!pr && dp < 11 && !p.dead) { this.hurtP(26, e.p); this.kill(e, true); } else if (pr && (e.p.distanceTo(pr.pos) < pr.R && this.w.hitStruct(e.p, pr.s) || d < 9)) { pr.hull -= 26 * this.diff.in * (this.ease || 1); e.noblast = true; this.kill(e, true); this.callout('g_base', 25); }
  }
  aiHeavy(e, dt, dp) {
    const c = e.c, p = this.pl, dir = a2; dir.subVectors(p.p, e.p).normalize(); if (dp < 420) { a1.crossVectors(dir, UP).normalize().multiplyScalar(e.side * 1.2); dir.lerp(a1, .0); } const an = dir.dot(e.f); e.sp += ((dp > 1100 ? 1.5 : dp > 520 ? .8 : -.25) - e.sp) * (1 - Math.exp(-dt)); 
    if (!p.dead) { // ray topu
      e.fireT -= dt; if (e.chg > 0) { e.chg -= dt; const k = 1 - e.chg / 1.5; a1.set(0, -2.3, -18.3).applyQuaternion(e.q).add(e.p); this.fx.S.add(3, a1, e.f, 1, 1 + 4 * k, 9 * k, 2.2 * k, .8 * k); if (e.chg > .28) { this.lead(e.p, O, p.p, p.v, 3400, a3); a3.sub(a1).normalize(); (e.aimD = e.aimD || new V3()).copy(a3); } a3.copy(a1).addScaledVector(e.aimD, 2600); this.fx.S.add(2, a1, e.aimD, 2600, .10, .9 * (.3 + k), .10, .04); if (e.chg <= 0) { this.fx.beam(a1, a3, [22, 7, 3], .7, .4); this.au.play('rail', { p: e.p, ref: 260, v: 1 }); this.fx.light(a1, 20000, [1, .4, .2], .2); a4.subVectors(p.p, a1); const t = a4.dot(e.aimD); a4.copy(a1).addScaledVector(e.aimD, t); const bl = this.w.trace(a1, a4, 14); if (t > 0 && !bl && a4.distanceTo(p.p) < 7.5) this.hurtP(38, a4); e.fireT = rr(4, 6.5) * this.diff.aim ** .4; } }
      else if (e.fireT < 0 && an > .9 && dp < 2300) { e.chg = 1.5; this.au.play('charge', { p: e.p, ref: 420, v: .9, j: 0 }); this.callout('g_lock', 6); }
      e.mT = (e.mT ?? rr(5, 9)) - dt; if (e.mT < 0 && dp < 2400 && dp > 260 && an > .6) { e.mT = rr(9, 14); for (const s of [-1, 1]) { a1.set(s * 10.5, -2, -6).applyQuaternion(e.q).add(e.p); this.missile(a1, e.q, e.v, 1, p); } this.au.play('missile', { p: e.p, ref: 260 }); }
    }
    this.avoid(e, dir); this.steer(e, dir, dt, c.turn); a1.copy(e.f).multiplyScalar(c.v * e.sp).addScaledVector(a3.set(e.side, .3, 0).applyQuaternion(e.q), dp < 900 ? 34 : 0); e.v.lerp(a1, 1 - Math.exp(-dt * c.acc)); e.p.addScaledVector(e.v, dt); if (R() < dt * .12) e.side = -e.side;
  }
  aiTurret(e, dt, dp) {
    const p = this.pl; e.shooting = false; if (e.off0) return; const rg = e.range || 1500; if (dp > rg * 1.15 || p.dead) return; e.los = (e.los || 0) - dt; if (e.los < 0) { e.los = .3; a1.copy(e.up || UP).multiplyScalar(6).add(e.p); a1.addScaledVector(a2.subVectors(p.p, a1).normalize(), 12); e.see = !this.w.trace(a1, p.p, 16); }
    this.lead(e.p, O, p.p, p.v, 780, a3); a3.sub(e.p).normalize(); q1.copy(e.q).invert(); a3.applyQuaternion(q1); if (a3.y < -.12) return; m1.lookAt(O, a3, UP); q2.setFromRotationMatrix(m1); e.head.quaternion.rotateTowards(q2, 1.1 * dt); a1.copy(F).applyQuaternion(e.head.quaternion); if (a1.dot(a3) < .985 || !e.see) return;
    e.fireT -= dt; if (e.fireT < 0) { e.shooting = true; e.gT = (e.gT || 0) - dt; if (e.gT < 0) { e.gT = .15; if (!(e.burst > 0)) e.burst = e.bn || 7; e.burst--; e.side = -e.side; const s = e.sc || 1; a4.set(.75 * e.side, -.1, -8.9).applyQuaternion(e.head.quaternion); a4.y += 2.1; a4.multiplyScalar(s).applyQuaternion(e.q).add(e.p); a1.applyQuaternion(e.q); const er = .015 * this.diff.aim; a1.x += (R() - .5) * er * 2; a1.y += (R() - .5) * er * 2; a1.z += (R() - .5) * er * 2; a1.normalize(); this.bullet(a4, a1, 780, O, e.dmg || 4.6, 1, [10, 2.6, .7], 2.1, .17, e); this.fx.muzzle(a4, a1, O, [10, 3, 1]); this.au.play('gun_e', { p: e.p, ref: 90, v: .5, r: .8, gap: .04 }); if (e.burst <= 0) e.fireT = rr(1.3, 2.6); } }
  }

  // ---------------------------------------------------------------- kamera
  camera(dt, asp) {
    const c = this.w.cam, p = this.pl, port = asp < 1; if (this.cine) { this.cine(dt, c); this.shipM.visible = true; c.updateProjectionMatrix(); return; }
    const v = p.dead ? 0 : this.view; const bf = p.boost * 13 + p.v.length() * .012; c.fov += ((port ? 78 : 62) + bf - c.fov) * (this.camSnap ? 1 : 1 - Math.exp(-dt * 3.5)); if (v === 1) { c.near = .35; } else c.near = 1;
    const sh = this.shake * this.set.shake; this.shake = Math.max(0, this.shake - dt * 1.7); const T = this.t * 31; const sx = (Math.sin(T * 1.7) + Math.sin(T * 2.9)) * .5 * sh, sy = (Math.cos(T * 2.1) + Math.sin(T * 3.7)) * .5 * sh;
    if (p.dead) { this.camP.addScaledVector(a1.copy(this.camP).sub(p.p).normalize(), dt * 5); c.position.copy(this.camP); return; }
    if (v === 1) { a1.set(0, .92, -2.5).applyQuaternion(p.q).add(p.p); c.position.copy(a1); q1.setFromEuler(new THREE.Euler(-.12 + sy * .008 + p.w.x * -.012, sx * .008 + p.w.y * -.015, 0)); c.quaternion.copy(p.q).multiply(q1); this.camP.copy(c.position); this.camQ.copy(p.q); }
    else { const k = this.camSnap ? 1 : 1 - Math.exp(-dt * 7.5); this.camQ.slerp(p.q, k); const d = (port ? 23.5 : 18.5) + p.boost * 3.2, h = port ? 5.0 : 3.7; a1.set(0, h, d).applyQuaternion(this.camQ).add(p.p); const k2 = this.camSnap ? 1 : 1 - Math.exp(-dt * 26); a2.copy(p.v).multiplyScalar(-.011); this.off = (this.off || new V3()).lerp(a2, k2 * .3); this.camP.copy(a1).add(this.off); c.position.copy(this.camP); q1.setFromEuler(new THREE.Euler(-.035 + sy * .014, sx * .014, sx * .006)); c.quaternion.copy(this.camQ).multiply(q1); }
    this.shipM.parent.visible = v !== 1; this.camSnap = false; c.updateProjectionMatrix();
  }
  // ---------------------------------------------------------------- ana adım
  step(dt, I, asp) {
    dt *= this.slow; this.t += dt; const p = this.pl; this.fx.S.begin(); this.fx.t = this.t; this.fx.P.t = this.t;
    if (this.state === 'play') { this.player(dt, I); this.enemies(dt); }
    this.missiles(dt); this.bullets(dt); this.radioStep(dt);
    if (this.prot && !this.prot.dead) { const pr = this.prot; if (pr.move) pr.move(dt); if (pr.hull <= 0) { pr.hull = 0; pr.dead = true; pr.lost && pr.lost(); } else if (pr.hull < pr.hullM * .4) this.callout('g_base', 40); }
    if (this.scr && !this.over) { this.scrStep(); } if (this.tick) this.tick(dt);
    if (this.timer != null && !this.over) { this.timer -= dt; if (this.timer <= 0) { this.timer = 0; this.onTimer && this.onTimer(); } }
    if (this.over) { if (this.q.length === 0 && !this.line) this.endT -= dt; else this.endT = Math.max(this.endT, .8); if (this.endT <= 0 && this.state === 'play') { this.state = 'end'; this.onEnd && this.onEnd(this.over); } }
    const near = this.en.some(e => e.hostile && e.c.v && !e.dead && e.p.distanceTo(p.p) < 2600) || this.t - this.lastAct < 6; const ten = this.over ? 0 : this.boss ? 1 : near ? .85 : 0; if (ten !== this.tension) { this.tension = ten; this.au.setTension(ten, 1.6); }
    this.camera(dt, asp); this.hitF = Math.max(0, this.hitF - dt * 1.6); this.glitch = Math.max(this.jamG || 0, this.glitch - dt * 1.4);
    const u = this.w.pipe.u; u.hit.value = this.hitF * .8 + (p.hull < p.hullM * .25 && !p.dead ? .14 + .08 * Math.sin(this.t * 6) : 0); u.glitch.value = this.glitch; u.gee.value = cl((p.gee - 6.5) * .06, 0, .42) + (p.dead ? .5 : 0); u.warp.value = p.dead ? 0 : p.boost * .9;
    a1.copy(X).applyQuaternion(this.w.cam.quaternion); this.au.listener(this.w.cam.position, a1); this.au.engine(p.dead ? 0 : p.thr, p.dead ? 0 : p.boost, this.view === 1, this.state === 'play' && !p.dead); this.fx.update(dt, this.t, this.w.cam.position, p.v);
  }
  // ---------------------------------------------------------------- görev yardımcıları
  mark(m) { this.marks.push(m); return m; }
  /** kontrol noktası: ölünce buradan devam edilir */
  save(d) { this.cpData = d; }
  repair(n) { const p = this.pl; if (p.dead) return; p.hull = Math.min(p.hullM, p.hull + n); p.mis = Math.min(p.misM, p.mis + 3); this.au.beep(520, .1, .06); this.au.beep(780, .2, .05); }
  flush() { this.q.forEach(i => i.done = true); this.q.length = 0; if (this.line) this.line.left = Math.min(this.line.left, .1); }
  /** kapanış kamerası: gemi 'away' yönüne bakar, arkada görev alanı kalır */
  finale(away) { const p = this.pl, up = this.ups; let t = 0; p.ctrl = false; this.autoThr = .8; p.boost = 0; m1.lookAt(O, away, up); const q = new QT().setFromRotationMatrix(m1), s = new V3().crossVectors(away, up).normalize(); this.tickAdd(dt => p.q.rotateTowards(q, dt * 1.4)); this.cine = (dt, c) => { t += dt; c.fov = this.w.cam.aspect < 1 ? 66 : 48; a1.copy(p.p).addScaledVector(away, 21 + t * 1.6).addScaledVector(s, 8 - t * .5).addScaledVector(up, 3.2 + t * .35); c.position.copy(a1); a2.copy(p.p).addScaledVector(away, -14); m1.lookAt(a1, a2, up); c.quaternion.setFromRotationMatrix(m1); }; }
  hint(touch, key, sec = 7) { this.hud.hint = { s: this.touch ? touch : key, t: sec }; }
  setGoal(t) { this.goal = t; this.hud.setGoal(t); if (t) this.au.beep(660, .09, .05); }
  tickAdd(f) { const o = this.tick; this.tick = dt => { o && o(dt); f(dt); }; }
  gate(p, next, label) {
    if (!this.gG) { this.gG = new THREE.TorusGeometry(26, .28, 6, 72); this.gM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 2.0, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); this.gG2 = new THREE.RingGeometry(22.5, 23.2, 72, 1, 0, 5.2); }
    const m = new THREE.Group(); m.add(new THREE.Mesh(this.gG, this.gM)); const r2 = new THREE.Mesh(this.gG2, this.gM); r2.material.side = THREE.DoubleSide; m.add(r2); m.position.copy(p); m.lookAt(next || O); this.w.scene.add(m); const o = { m, p, n: new V3().subVectors(next || O, p).normalize(), mk: this.mark({ pos: p, label, kind: 'kapi' }), r2 }; this.gates = o; return o;
  }
  passed(o) { o.r2.rotation.z += .02; a1.subVectors(this.pl.p, o.p); const s = a1.dot(o.n); const was = o.s; o.s = s; return was != null && was < 0 && s >= 0 && a1.lengthSq() < 34 * 34; }
  closeGate(o) { this.w.scene.remove(o.m); this.marks = this.marks.filter(m => m !== o.mk); this.au.beep(880, .08, .08); this.au.beep(1320, .16, .07); this.stat.pts += 50; }
  run(gen) { this.scr = gen; this.cond = null; }
  scrStep() { for (let i = 0; i < 6; i++) { if (this.cond && !this.cond()) return; const r = this.scr.next(); if (r.done) { this.scr = null; return; } this.cond = typeof r.value === 'function' ? r.value : null; } }
  wait(s) { const t = this.t + s; return () => this.t >= t; }
}
