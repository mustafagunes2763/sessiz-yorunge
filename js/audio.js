// Ses: örnekler, 3B konumlu ses, telsiz kuyruğu, uyarlanabilir müzik
import { loadBuf } from './assets.js';
const SFX = ['gun0', 'gun1', 'gun2', 'gun_e', 'hull0', 'hull1', 'shield', 'expl0', 'expl1', 'expl2', 'missile', 'charge', 'rail', 'warpin', 'engine', 'boost', 'cabin'];
export class Audio {
  constructor() { this.b = {}; this.vo = {}; this.on = false; this.vol = { m: .8, s: 1, v: 1 }; this.last = {}; this.tens = 0; this.queue = []; this.cur = null; }
  async unlock() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume().catch(() => { }); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C({ latencyHint: 'interactive' });
    const g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .22; comp.connect(c.destination);
    this.master = g(1, comp); this.gs = g(this.vol.s, this.master); this.gm = g(this.vol.m, this.master); this.gv = g(this.vol.v, this.master); this.duck = g(1, this.gs); c.resume().catch(() => { });
    await Promise.all(SFX.map(async n => { try { this.b[n] = await this.dec('snd/' + n + '.mp3'); } catch (e) { } }));
    this.on = true; this.loops = {}; for (const n of ['engine', 'boost', 'cabin']) this.loops[n] = this.loop(n);
    this.music();
  }
  async dec(p) { const a = await loadBuf(p); return await new Promise((ok, no) => { const r = this.c.decodeAudioData(a, ok, no); r && r.then && r.then(ok, no); }); }
  loop(n, dest) { const b = this.b[n]; if (!b) return null; const s = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .5; s.loopEnd = Math.min(4.5, b.duration - .05); const g = this.c.createGain(); g.gain.value = 0; const f = this.c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 8000; s.connect(f); f.connect(g); g.connect(dest || this.duck); s.start(0, .5); return { s, g, f }; }
  async music() {
    try { const [a, b] = await Promise.all([this.dec('snd/amb.mp3'), this.dec('snd/cmb.mp3')]); const t = this.c.currentTime + .1; this.mus = [a, b].map((buf, i) => { const s = this.c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = .3; s.loopEnd = 64.3; const g = this.c.createGain(); g.gain.value = 0; s.connect(g); g.connect(this.gm); s.start(t, .3); return g; }); this.setTension(this.tens, 3); } catch (e) { }
  }
  setTension(k, tc = 2) { this.tens = k; if (this.mus) { const t = this.c.currentTime; this.mus[0].gain.setTargetAtTime(.62 - k * .22, t, tc); this.mus[1].gain.setTargetAtTime(k * .62, t, k > 0 ? tc * .5 : tc * 1.4); } }
  setVol(k, v) { this.vol[k] = v; const g = { m: this.gm, s: this.gs, v: this.gv }[k]; g && g.gain.setTargetAtTime(v, this.c.currentTime, .05); }
  listener(p, right) { this.lp = p; this.lr = right; }
  play(n, o = {}) {
    if (!this.on || !this.b[n]) return; const c = this.c, t = c.currentTime; if (o.gap && t - (this.last[n] || -9) < o.gap) return; this.last[n] = t; let vol = o.v ?? 1, pan = 0, cut = 16000;
    if (o.p && this.lp) { const dx = o.p.x - this.lp.x, dy = o.p.y - this.lp.y, dz = o.p.z - this.lp.z, d = Math.hypot(dx, dy, dz) + .01; const ref = o.ref || 60; vol *= ref / (ref + d * 1.0); if (vol < .012) return; pan = Math.max(-1, Math.min(1, (dx * this.lr.x + dy * this.lr.y + dz * this.lr.z) / d)) * .8; cut = 900 + 15000 * Math.exp(-d / (ref * 6)); }
    const s = c.createBufferSource(); s.buffer = this.b[n]; s.playbackRate.value = (o.r || 1) * (1 + (Math.random() - .5) * (o.j ?? .08)); const g = c.createGain(); g.gain.value = vol; let node = s; if (cut < 14000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; node.connect(f); node = f; } if (pan && c.createStereoPanner) { const q = c.createStereoPanner(); q.pan.value = pan; node.connect(q); node = q; } node.connect(g); g.connect(o.ui ? this.gs : this.duck); s.start(); return s;
  }
  beep(f = 880, d = .07, v = .12, type = 'sine', to) { if (!this.on) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.setValueAtTime(v, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g); g.connect(this.gs); o.start(t); o.stop(t + d + .02); }
  engine(thr, boost, cockpit, active) {
    if (!this.on || !this.loops.engine) return; const t = this.c.currentTime, L = this.loops, k = active ? 1 : 0; const S = (l, g, r, f) => { if (!l) return; l.g.gain.setTargetAtTime(g * k, t, .08); l.s.playbackRate.setTargetAtTime(r, t, .12); l.f.frequency.setTargetAtTime(f, t, .1); };
    S(L.engine, .16 + thr * .34, .72 + thr * .5 + boost * .18, cockpit ? 900 + thr * 700 : 2200 + thr * 3600); S(L.boost, boost * .5, .85 + boost * .3, cockpit ? 1600 : 6500); S(L.cabin, cockpit ? .22 : .04, 1, 2500);
  }
  async voice(id) { // önbellekli
    if (!this.c) return null; if (!this.vo[id]) this.vo[id] = this.dec('snd/v_' + id + '.mp3').catch(() => null); return this.vo[id];
  }
  preload(ids) { if (this.c) ids.forEach(i => this.voice(i)); }
  async speak(id) { const b = await this.voice(id); if (!b || !this.c) return 0; if (this.cs) try { this.cs.stop(); } catch (e) { } const s = this.c.createBufferSource(); s.buffer = b; s.connect(this.gv); s.start(); this.cs = s; const t = this.c.currentTime; this.duck.gain.setTargetAtTime(.55, t, .08); this.duck.gain.setTargetAtTime(1, t + b.duration, .3); this.gm.gain.setTargetAtTime(this.vol.m * .6, t, .1); this.gm.gain.setTargetAtTime(this.vol.m, t + b.duration, .5); return b.duration; }
  pause(p) { if (!this.c) return; if (p) this.c.suspend().catch(() => { }); else this.c.resume().catch(() => { }); }
}
