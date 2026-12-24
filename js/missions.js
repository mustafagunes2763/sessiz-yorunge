// Görevler: her biri kurulum + üreteç (generator) tabanlı akış
import * as THREE from '../vendor/three.module.min.js';
import { loadGeo } from './assets.js'; import * as M from './mats.js'; import { rdir } from './fx.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), QT = THREE.Quaternion, R = Math.random, rr = (a, b) => a + R() * (b - a); const O = V(0, 0, 0), t1 = V(0, 0, 0), t2 = V(0, 0, 0);
const scale = (g, n) => Math.max(1, Math.round(n * (g.diff.tok === 2 ? .75 : g.diff.tok === 5 ? 1.35 : 1)));

export const MISSIONS = [
  {
    id: 'm1', ad: 'Şafak Hattı', loc: 'dunya', yer: 'Dünya, 560 km', tarih: '14 Kasım 2091',
    ozet: 'Miras İstasyonu, yetmiş yıldır yörüngede duran eski Uluslararası Uzay İstasyonu. Bugün trafik kontrol merkezi olarak görev yapıyor ve içinde 112 kişi yaşıyor. Poyraz 07\'nin kabul uçuşunu tamamla.',
    hedef: ['Seyir işaretlerinden geç', 'İstasyona yaklaşan enkazı vur', 'Miras İstasyonu\'nu koru'],
    vo: ['m1_1', 'm1_2', 'm1_3', 'm1_4', 'm1_5', 'm1_6', 'm1_7', 'm1_8', 'm1_9', 'm1_10', 'f_iss', 'f_dead'],
    async setup(g) { const s = await g.w.addStructure('iss', O, new QT().setFromEuler(new THREE.Euler(0, -1.15, 0))); g.prot = { ad: 'Miras İstasyonu', s, pos: O.clone(), R: 58, hull: 460, hullM: 460, w: .55, lost: () => g.fail('f_iss', 'Miras İstasyonu yok edildi') }; },
    start: { pos: V(-120, -10, 250), look: V(-10, 20, -160), v: 18 }, area: 5200, cine: [V(-30, 7, -26), V(-22, 6, 20)],
    *run(g, cp) {
      const s0 = cp ? cp.s : 0; if (s0 < 1) {
      const all = g.say('m1_1'); yield all; g.setGoal('Seyir işaretlerini sırayla geç'); g.say('m1_2'); g.say('m1_3', 1); g.hint('Sol tarafa dokunup sürükle, gemiyi işarete çevir', 'Fareyle yön ver, gemiyi işarete çevir', 9);
      const pts = [V(-105, 26, 60), V(-130, 70, -190), V(60, 60, -300), V(210, 0, -120), V(140, -50, 170)];
      for (let i = 0; i < pts.length; i++) { const m = g.gate(pts[i], pts[i + 1] || pts[i].clone().add(V(-100, 0, 100)), `İŞARET ${i + 1}/${pts.length}`); yield () => g.near(pts[i], 38) || g.passed(m); g.closeGate(m); if (i === 0) g.hint('Soldaki dikey çubuk gazdır, çift ok takviye verir', 'W ve S gazı ayarlar, Shift takviye verir', 7); if (i === 2) g.hint('Kamera düğmesi kokpite geçirir', 'V kokpite geçirir', 5); }
      } if (s0 < 2) { g.save({ s: 1 }); g.setGoal('İstasyona yaklaşan enkazı vur'); g.say('m1_4'); g.hint('Nişangâhı hedefin önündeki daireye getir, sarı olunca ateş et', 'Nişangâhı hedefin önündeki daireye getir, sarı olunca sol tıkla ateş et', 9); let left = 6; const dir = V(.35, .22, -1).normalize();
      for (let i = 0; i < 6; i++) { const p = dir.clone().multiplyScalar(1050 + i * 190).add(rdir().multiplyScalar(170)); const e = g.spawn('enkaz', p, { vel: p.clone().negate().normalize().multiplyScalar(26 + i * 2) }); e.onDead = () => left--; e.chk = true; }
      g.tickAdd(() => { for (const e of g.en) if (e.chk && !e.dead && e.p.length() < 48) { g.prot.hull -= 40; g.kill(e, true); } });
      yield () => left <= 0; yield g.wait(1); yield g.say('m1_5'); } g.setGoal('Miras İstasyonu\'nu koru'); if (s0 < 3) { g.save({ s: 2 }); g.wave([['yek', scale(g, 3)]], V(900, 260, -1900)); g.say('m1_6'); g.say('m1_7'); g.hint('Hedefi ortada tut. KİLİT yazınca füze at', 'Hedefi ortada tut. KİLİT yazınca F ile füze at', 9);
      yield () => g.alive() === 0; } g.save({ s: 3 }); g.repair(30); yield g.wait(2); g.say('m1_8'); yield g.wait(1.5); g.wave([['kormos', scale(g, 5)], ['yek', scale(g, 1)]], V(-1500, -180, -1500), 260); yield () => g.alive() <= 1; g.wave([['yek', scale(g, 3)], ['kormos', scale(g, 3)]], V(1700, 420, 700), 260);
      yield () => g.alive() === 0; g.flush(); yield g.wait(1.4); g.setGoal(''); yield g.say('m1_9'); yield g.say('m1_10'); g.win();
    }
  },
  {
    id: 'm2', ad: 'Ay Gölgesi', loc: 'ay', yer: 'Ay, 230 km', tarih: '16 Kasım 2091',
    ozet: 'Filonun kalkması için helyum yakıtı şart. Yükün tamamı tek bir gemide: Kervan 3. Geçit İstasyonu\'ndan transfer noktasına kadar ona eşlik et.',
    hedef: ['Kervan 3\'e eşlik et', 'Saldırı dalgalarını durdur', 'Gemi transfer noktasına sağ ulaşsın'],
    vo: ['m2_1', 'm2_2', 'm2_3', 'm2_4', 'm2_5', 'm2_6', 'm2_7', 'f_kervan', 'f_dead'],
    async setup(g) {
      await g.w.addStructure('gateway', V(-150, 30, 210), new QT().setFromEuler(new THREE.Euler(.2, .7, 0)), { shadow: false }); const s = await g.w.addStructure('kervan', O); const eng = s.meta.eng; g.pathL = 3300;
      g.prot = { ad: 'Kervan 3', s, pos: s.m.position, R: 118, hull: 620, hullM: 620, w: .6, sp: 0, z: 0, thr: .35, move(dt) { this.sp += ((this.go ? this.vm || 21 : 0) - this.sp) * dt * .6; s.m.position.z -= this.sp * dt; this.z -= this.sp * dt; s.m.updateMatrixWorld(); for (const e of eng) { t1.set(e[0], e[1], e[2]).add(s.m.position); g.fx.plume(t1, t2.set(0, 0, 1), this.thr, e[3] * .85, [.55, .8, 1.5], e[0]); } }, lost: () => { g.fx.explosion(s.m.position, 9, O); for (let i = 0; i < 7; i++) g.fx.explosion(V(rr(-8, 8), rr(-8, 8), rr(-80, 90)).add(s.m.position), 4, O, { delay: i * .22 }); s.off = true; s.m.visible = false; g.w.ss.off(); g.w.shadowS = null; g.au.play('expl2'); g.fail('f_kervan', 'Kervan 3 kaybedildi'); } };
    },
    start: { pos: V(-52, 24, 150), look: V(-40, 20, -400), v: 18 }, area: 6500, cine: [V(-60, 22, -60), V(16, 6, 24)],
    *run(g, cp) {
      const p = g.prot, z0 = cp ? cp.z : 0; if (z0) { p.z = -z0; p.pos.z = -z0; p.s.m.updateMatrixWorld(); g.pl.p.z -= z0; p.hull = Math.min(p.hullM, cp.h + 180); } p.go = true; g.setGoal('Kervan 3\'e eşlik et'); g.extra = () => `Transfer noktasına ${Math.max(0, (g.pathL + p.z) / 1000).toFixed(1).replace('.', ',')} km`; g.mark({ get pos() { return p.pos; }, label: 'KERVAN 3', kind: 'dost' }); if (!z0) { yield g.say('m2_1'); yield g.say('m2_2'); }
      const at = z => () => -p.z > z; const A = (x, y, z) => V(x, y, z).add(p.pos);
      const cpz = z => g.save({ z, h: p.hull }); if (z0 < 600) { yield at(230); g.say('m2_3'); g.wave([['yek', scale(g, 4)]], A(1500, -500, -900)); yield () => g.alive() === 0 || -p.z > 950; yield at(620); cpz(600); }
      if (z0 < 1300) { g.wave([['kormos', scale(g, 5)], ['yek', scale(g, 2)]], A(-1500, 350, -900), 280); g.say('m2_4'); yield at(1350); cpz(1300); g.repair(25); }
      if (z0 < 2100) { g.wave([['abasi', 1], ['yek', scale(g, 2)]], A(500, 300, -1900), 200); g.say('m2_5'); yield at(2150); cpz(2100); g.repair(25); } g.wave([['yek', scale(g, 3)], ['kormos', scale(g, 4)]], A(1600, 100, 600), 280); yield at(2700); if (g.alive('abasi') === 0) g.wave([['abasi', 1]], A(-900, -300, -1700), 120);
      yield () => -p.z >= g.pathL; g.setGoal('Transfer alanını temizle'); g.extra = null; p.vm = 5; yield () => g.alive() === 0; g.setGoal(''); p.hull = Math.max(p.hull, 100); g.say('m2_6'); yield g.wait(1.5); p.thr = 1.3; p.vm = 420; g.au.play('missile', { v: .6, r: .5 }); yield g.wait(4); yield g.say('m2_7'); g.win();
    }
  },
  {
    id: 'm3', ease: .8, ad: 'Kızıl Toz', loc: 'mars', yer: 'Mars, Phobos kuşağı', tarih: '29 Kasım 2091',
    ozet: 'Sürü, komutları Phobos\'un enkaz kuşağına gizlenmiş dört röle üzerinden alıyor. Röleler kayalara yerleştirilmiş taretlerle korunuyor. Kayaları siper al, röleleri sustur, veri çekirdeğini ele geçir.',
    hedef: ['Dört röleyi yok et', 'Veri çekirdeğini indir'],
    vo: ['m3_1', 'm3_2', 'm3_3', 'm3_4', 'm3_5', 'm3_6', 'm3_7', 'm3_8', 'f_dead'],
    pts: [V(-900, 120, -700), V(1050, -260, -1050), V(-350, 380, -1950), V(900, 240, 750)],
    clear() { return [...this.pts.map(p => ({ p, r: 95 })), { p: V(0, 0, 900), r: 190 }]; },
    async setup(g) {
      const f = g.w.field; for (const [i, p] of this.pts.entries()) for (let k = 0; k < 2; k++) { const a = i * 1.7 + k * 3.1, s = 34 + k * 9, c = V(Math.cos(a), k ? -.35 : .3, Math.sin(a)).normalize().multiplyScalar(118 + s).add(p); const o = { p: c, r: s * .86, s, t: (i + k) % 5, m: new THREE.Matrix4().compose(c, new QT().setFromEuler(new THREE.Euler(i, k * 2, i * 2)), V(s, s, s)) }; f.rocks.push(o); f.grid.add(o); }
    },
    start: { pos: V(0, 0, 900), look: V(-500, 60, 0), v: 60 }, area: 5200, cine: [V(40, 8, 22), V(24, 4, 22)],
    *run(g, cp) {
      const f = g.w.field, S = this, hard = g.diff.tok === 5; const old = cp ? cp.d : []; g.setGoal('Röleleri bul ve yok et'); const rl = []; const D = new Set(old); const sv = () => g.save({ d: [...D], v: 0 }); if (D.size) sv();
      S.pts.forEach((p, i) => {
        if (D.has(i)) return; const e = g.spawn('role', p, { onDead: () => { D.add(i); g.repair(45); sv(); } }); e.i = i; rl.push(e); e.mk = g.mark({ pos: p, label: `RÖLE ${i + 1}`, kind: 'hedef', get off() { return e.dead; } });
        f.rocks.slice(-8).slice(i * 2, i * 2 + (hard ? 2 : i < 2 ? 1 : 2)).forEach(o => { const u = t1.subVectors(p, o.p).normalize().add(V(rr(-.3, .3), rr(.1, .7), rr(-.3, .3))).normalize().clone(); const q = o.p.clone().addScaledVector(u, o.s * 1.02); const T = g.spawn('taret', q, { q: new QT().setFromUnitVectors(V(0, 1, 0), u), up: u, range: hard ? 1250 : 900, sc: 1.25, hp: hard ? 1 : .7, bn: hard ? 7 : 4, dmg: hard ? 4.6 : 3.2 }); T.r = 7; });
      });
      const n0 = D.size; if (!n0) { yield g.say('m3_1'); g.say('m3_2'); } const guard = {}; g.tickAdd(() => rl.forEach(e => { const i = e.i; if (!guard[i] && !e.dead && g.near(e.p, 1000)) { guard[i] = true; g.wave([['yek', hard ? 3 : D.size < 2 ? 1 : 2], ['kormos', D.size % 2 ? (hard ? 4 : 2) : 0]], e.p.clone().add(V(rr(-300, 300), 260, rr(-500, -200))), 150); } })); g.extra = () => `Röle ${D.size}/4`;
      if (n0 < 1) { yield () => D.size >= 1; g.say('m3_3'); } if (n0 < 2) { yield () => D.size >= 2; g.say('m3_4'); yield g.wait(4.5); g.glitch = 1; yield g.say('m3_5'); yield g.say('m3_6'); } if (n0 < 3) { yield () => D.size >= 3; if (hard) g.wave([['abasi', 1]], V(0, 500, -900), 100); }
      yield () => D.size >= 4; const last = cp && cp.v ? S.pts[cp.k].clone() : [...S.pts].sort((a, b) => a.distanceTo(g.pl.p) - b.distanceTo(g.pl.p))[0].clone(); g.save({ d: [0, 1, 2, 3], v: 1, k: S.pts.findIndex(p => p.distanceTo(last) < 1) }); g.repair(40);
      g.setGoal('Veri çekirdeğine yaklaş ve indir'); let pr = 0; const c = last; g.mark({ pos: c, label: 'VERİ ÇEKİRDEĞİ', kind: 'dost' }); g.extra = () => `İndirme %${Math.round(pr * 100)}`; g.say('m3_7'); g.wave([['yek', scale(g, 2)], ['kormos', scale(g, 2)], ['abasi', hard ? 1 : 0]], last.clone().add(V(900, 300, -900)), 220);
      g.tickAdd(dt => { g.fx.S.add(3, c, V(0, 0, 1), 0, 5 + Math.sin(g.t * 5), 1.2, 2.4, 3.2); if (pr < 1 && g.near(c, 220)) { pr = Math.min(1, pr + dt / 7); g.fx.S.add(2, c, t1.subVectors(g.pl.p, c).normalize(), g.pl.p.distanceTo(c), .25, .3, .7, 1); } }); yield () => pr >= 1; g.extra = null; g.setGoal('Kalan temasları temizle'); yield () => g.alive('yek') + g.alive('kormos') + g.alive('abasi') === 0; g.setGoal(''); yield g.say('m3_8'); g.win();
    }
  },
  {
    id: 'm4', ad: 'Halkalar', loc: 'saturn', yer: 'Satürn, B halkası', tarih: '21 Şubat 2092',
    ozet: 'Sürü, halkaların buzunu işleyip bir sinyali güçlendiriyor. Buz parçaları radarı kör ediyor, hedefler ancak yakında görünür. Üç yükselticiyi sinyal gücünü izleyerek bul.',
    hedef: ['Üç yükselticiyi bul ve yok et', 'Halka çökmeden kaç'],
    vo: ['m4_1', 'm4_2', 'm4_3', 'm4_4', 'm4_5', 'm4_6', 'm4_7', 'm4_8', 'f_dead'],
    pts: [V(-1150, 20, -500), V(850, -40, -1500), V(1250, 30, 950)],
    clear() { return [...this.pts.map(p => ({ p, r: 85 })), { p: V(0, 60, 1500), r: 170 }]; }, async setup() { },
    start: { pos: V(0, 60, 1500), look: V(-200, 0, 0), v: 70 }, area: 5600, cine: [V(-42, 5, 20), V(-24, 5, 22)],
    *run(g, cp) {
      const S = this, D = new Set(cp ? cp.d : []); g.radarJam = 1; g.setGoal('Yükselticileri bul: sinyal gücünü izle'); let dn = D.size; const n0 = dn; if (n0) g.save({ d: [...D] }); const rl = S.pts.map((p, i) => { if (D.has(i)) return { dead: true, p }; const e = g.spawn('role', p, { ad: 'YÜKSELTİCİ', onDead: () => { dn++; D.add(i); g.save({ d: [...D] }); g.repair(40); g.wave([['yek', scale(g, 2)], ['kormos', scale(g, 2)]], p.clone().add(V(rr(-400, 400), 420, rr(-400, 400))), 140); } }); g.mark({ pos: p, label: 'YÜKSELTİCİ', kind: 'hedef', get off() { return e.dead || !g.near(p, 750); } }); return e; });
      g.signal = () => { let b = 0; for (const e of rl) if (!e.dead) { t1.subVectors(e.p, g.pl.p); const d = t1.length(), c = t1.dot(g.pl.f) / d; b = Math.max(b, Math.min(1, 520 / (d + 160)) * .45 + Math.max(0, c) ** 5 * .55 * Math.min(1, 1500 / d)); } return b; };
      if (!n0) { yield g.say('m4_1'); g.say('m4_2'); } const gd = rl.map(() => false); g.tickAdd(() => rl.forEach((e, i) => { if (!gd[i] && !e.dead && g.near(e.p, 800)) { gd[i] = true; g.wave([['yek', scale(g, 2)], ['kormos', scale(g, i + 1)]], e.p.clone().add(V(rr(-200, 200), 240, rr(-300, -100))), 120); } }));
      if (n0 < 1) { yield () => dn >= 1; g.say('m4_3'); } if (n0 < 3) { yield () => dn >= 2; yield g.wait(3); g.glitch = 1; yield g.say('m4_4'); g.say('m4_5'); g.wave([['abasi', 2]], g.pl.p.clone().add(V(0, 500, -1300)), 260); } yield () => dn >= 3; yield () => g.alive('abasi') === 0; g.signal = null; g.flush(); g.say('m4_6');
      const ex = V(0, 1500, -6400); g.area = 1e9; g.setGoal('Çıkış noktasına kaç'); g.freeBoost = true; g.timer = 42; g.mark({ pos: ex, label: 'ÇIKIŞ', kind: 'dost' }); g.onTimer = () => { g.fx.explosion(g.pl.p, 8, O); g.pl.inv = 0; g.pl.god = false; g.hurtP(9999, g.pl.p); }; g.boss = 1;
      g.tickAdd(dt => { if (g.over) return; g.shake = Math.max(g.shake, .22); if (R() < dt * 5) { t1.copy(g.pl.f).multiplyScalar(rr(200, 900)).add(g.pl.p).add(rdir().multiplyScalar(260)); g.fx.explosion(t1, rr(1.5, 4), O, { noDebris: true, tint: [.7, .85, 1.5] }); g.au.play('expl1', { p: t1, ref: 200, gap: .15 }); } });
      yield () => g.near(ex, 260) || g.pl.p.distanceTo(ex) < 260; g.timer = null; g.boss = 0; g.setGoal(''); g.pl.god = true; g.fx.explosion(V(0, 0, -2500), 60, O, { noDebris: true, tint: [.8, .9, 1.4] }); g.au.play('expl2', { v: 1, r: .6 }); g.finale(V(-.34, .22, .90).normalize()); yield g.say('m4_7'); yield g.say('m4_8'); g.win();
    }
  },
  {
    id: 'm5', ad: 'Olay Ufku', loc: 'karadelik', yer: 'Dokuzuncu Gezegen, 460 AB', tarih: '9 Haziran 2093',
    ozet: 'Yıllarca aranan Dokuzuncu Gezegen, bir ilk evren kara deliği çıktı. Erlik onu buldu ve etrafına bir yapı kurdu: her yuttuğu asteroitle kara deliği besliyor. Bu görevde destek yok.',
    hedef: ['Savunma taretlerini yok et', 'Üç reaktörü vur', 'Ana çekirdeği yok et', 'Kaç'],
    vo: ['m5_1', 'm5_2', 'm5_3', 'm5_4', 'm5_5', 'm5_6', 'm5_7', 'm5_8', 'm5_9', 'f_dead'],
    clear() { return [{ p: V(0, 0, 80), r: 640 }, { p: V(620, 330, 2300), r: 260 }]; },
    async setup(g) {
      const rk = (await loadGeo('erlik')).userData.meta.rock; const m = new THREE.Mesh(await loadGeo('ast1_0'), await M.rockMaterial({ color: [.075, .068, .064], color2: [.12, .07, .05], tile: 60, glow: 5 })); m.position.set(rk[0], rk[1], rk[2]); m.scale.setScalar(rk[3]); m.rotation.set(.4, .8, .2); m.updateMatrixWorld(); g.w.scene.add(m); g.erk = m;
      const s = g.ers = await g.w.addStructure('erlik', O, new QT(), { tile: 30, extra: [m] }); g.w.scene.add(m); g.w.field.grid.add({ p: m.position, r: rk[3] * .8, s: rk[3] });
    },
    start: { pos: V(620, 330, 2300), look: V(0, 40, 0), v: 80 }, area: 6200, cine: [V(-34, 7, 26), V(-20, 3, 24)],
    *run(g, cp) {
      const c0 = cp ? cp.ph : 1; const s = g.ers, me = s.meta; g.tickAdd(() => { for (const e of me.eng) { t1.set(e[0], e[1], e[2]).add(s.m.position); g.fx.plume(t1, t2.set(0, 0, 1), .42, e[3] * .8, [2.0, .75, .30], e[0]); } });
      let td = 0; const T = c0 > 1 ? [] : me.tur.filter(t => t[2] !== 300); T.forEach(t => { const u = V(Math.cos(t[3] * Math.PI / 180), Math.sin(t[3] * Math.PI / 180), 0); const p = V(t[0], t[1], t[2]).addScaledVector(u, 5); const e = g.spawn('taret', p, { q: new QT().setFromUnitVectors(V(0, 1, 0), u), up: u, sc: 2.6, range: 1700, hp: 1.7, onDead: () => td++ }); e.r = 13; g.mark({ pos: p, label: 'TARET', kind: 'hedef', get off() { return e.dead; } }); });
      const nd = (c0 > 2 ? [] : [150, 270, 30]).map(a => { const p = V(138 * Math.cos(a * Math.PI / 180), 138 * Math.sin(a * Math.PI / 180), -150); const e = g.spawn('cekirdek', p, { guard: true }); return e; }); const core = g.spawn('ana', V(0, 0, -292), { guard: true });
      let wT = 26, ph = 1; g.tickAdd(dt => { if (g.over || ph > 3) return; wT -= dt; if (wT < 0) { wT = rr(24, 32); const n = g.alive('yek') + g.alive('kormos') + g.alive('abasi'); if (n < 4) g.wave([['yek', scale(g, 2)], ['kormos', scale(g, 2)]], V(rr(-700, 700), rr(300, 600), rr(300, 900)), 160); } });
      if (c0 < 2) { g.setGoal('Savunma taretlerini yok et'); g.extra = () => `Taret ${td}/${T.length}`; yield g.say('m5_1'); g.say('m5_2'); yield () => td >= 3; g.glitch = 1; g.say('m5_3'); yield () => td >= T.length; g.repair(40); } if (c0 < 3) g.save({ ph: 2 }); ph = 2; let nn = 0; nd.forEach((e, i) => { e.guard = false; e.onDead = () => { nn++; g.repair(25); g.shake = 1; for (let k = 0; k < 5; k++) g.fx.explosion(rdir().multiplyScalar(45).add(e.p), 4, O, { delay: k * .2, noDebris: true }); }; g.mark({ pos: e.p, label: `REAKTÖR ${i + 1}`, kind: 'hedef', get off() { return e.dead; } }); });
      if (c0 < 3) { g.setGoal('Üç reaktörü vur'); g.extra = () => `Reaktör ${nn}/3`; g.say('m5_4'); g.wave([['abasi', 1], ['yek', scale(g, 2)]], V(0, 700, -700), 120); yield () => nn >= 3; } g.save({ ph: 3 }); ph = 3; g.boss = 1; core.guard = false; g.bossE = core; g.extra = null; g.mark({ pos: core.p, label: 'ANA ÇEKİRDEK', kind: 'hedef', get off() { return core.dead; } }); g.setGoal('Ön halkadaki ana çekirdeği yok et'); g.say('m5_5'); g.wave([['abasi', 1], ['kormos', scale(g, 4)]], V(300, 200, -1300), 150);
      yield () => core.dead; g.flush(); ph = 4; g.bossE = null; g.setGoal(''); for (const e of g.en) if (e.hostile && !e.dead) { const q = e; q.guard = false; setTimeout(() => !q.dead && g.kill(q, true), 300 + R() * 2600); } g.glitch = 1; g.slow = .35; g.fx.explosion(V(0, 0, -300), 26, O, { noDebris: true }); g.au.play('expl2', { r: .55 }); yield g.say('m5_6'); g.slow = 1; let sp = 0; g.boss = 1;
      const ex = V(0, 700, 4600); g.area = 1e9; g.setGoal('Kara delikten uzaklaş'); g.freeBoost = true; g.timer = 34; g.mark({ pos: ex, label: 'KAÇIŞ ROTASI', kind: 'dost' }); g.onTimer = () => { g.pl.inv = 0; g.pl.god = false; g.hurtP(9999, g.pl.p); }; g.say('m5_7');
      g.tickAdd(dt => { sp += dt * 9; s.m.position.z -= sp * dt; g.erk.position.z -= sp * dt; s.m.rotation.z += dt * .02; s.off = sp > 6; if (!g.over && !g.escaped) { g.shake = Math.max(g.shake, .25); g.pl.v.z -= 16 * dt; } if (R() < dt * 6) { t1.set(rr(-150, 150), rr(-150, 150), rr(-320, 420)).add(s.m.position); g.fx.explosion(t1, rr(4, 11), O, { noDebris: true }); g.au.play('expl1', { p: t1, ref: 260, gap: .2 }); } });
      yield () => g.near(ex, 320) || g.pl.p.z > 4500; g.escaped = true; g.timer = null; g.boss = 0; g.setGoal(''); g.pl.god = true; g.w.pipe.u.fade.value = 1; g.fx.explosion(s.m.position, 90, O, { noDebris: true }); g.au.play('expl2', { r: .45 }); g.jamG = .35; g.finale(V(-.16, .10, .98).normalize()); yield g.wait(1.5); yield g.say('m5_8'); yield g.wait(1.2); g.jamG = 0; yield g.say('m5_9'); g.win();
    }
  }
];

/** Sonsuz devriye */
export const PATROL = {
  id: 'devriye', ad: 'Sonsuz Devriye', loc: 'dunya', yer: '', tarih: '', vo: ['s_wave', 'f_dead'], start: { pos: V(0, 30, 420), look: V(0, 0, -400), v: 60 }, area: 5200, cine: [V(-34, 9, -30), V(15, 5, 22)],
  clear() { return [{ p: this.start.pos, r: 180 }]; },
  async setup(g) { if (g.w.name === 'dunya') await g.w.addStructure('iss', V(-160, -40, -120), new QT().setFromEuler(new THREE.Euler(0, .9, 0))); if (g.w.name === 'ay') await g.w.addStructure('gateway', V(-90, 10, 260), new QT().setFromEuler(new THREE.Euler(.2, .7, 0)), { shadow: false }); if (g.w.name === 'karadelik') await g.w.addStructure('erlik', V(900, -500, -2600), new QT(), { tile: 30 }); },
  *run(g) {
    let n = 0; g.waveN = 0; g.extra = () => `Dalga ${n}`; yield g.wait(2); for (; ;) {
      n++; g.waveN = n; g.setGoal('Gelen dalgayı yok et'); if (n > 1) { g.say('s_wave'); g.pl.hull = Math.min(g.pl.hullM, g.pl.hull + 25); g.pl.mis = Math.min(g.pl.misM, g.pl.mis + 3); } const a = R() * 6.28, d = 1500, c = V(Math.cos(a) * d, rr(-300, 400), Math.sin(a) * d).add(g.pl.p); if (c.length() > 3600) c.setLength(2600);
      g.wave([['yek', Math.min(8, 1 + Math.ceil(n * .7))], ['kormos', n > 1 ? Math.min(9, n) : 0], ['abasi', n > 3 ? Math.min(4, Math.floor(n / 3)) : 0]], c, 260); yield () => g.alive() === 0; g.stat.pts += n * 250; yield g.wait(4);
    }
  }
};
