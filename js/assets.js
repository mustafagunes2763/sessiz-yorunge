// Varlık yükleyici: sıkıştırılmış geometri (.json), dokular ve doku dizileri
import * as THREE from '../vendor/three.module.min.js';

export const Q = { maxTex: 4096, cell: 512, aniso: 8, hi: true };   // kalite ayarları main.js'te belirlenir
const base = new URL('../assets/', import.meta.url).href;
export const progress = { total: 0, done: 0, cb: null };
const step = (n, d) => { progress.total += n; progress.done += d; progress.cb && progress.cb(progress.done / Math.max(progress.total, 1)); };

async function get(url, kind) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return await r[kind](); }
    catch (e) { if (i >= 2) throw e; await new Promise(r => setTimeout(r, 400 * (i + 1))); }
  }
}

const b64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
async function inflate(u8) {
  const ds = new DecompressionStream('deflate');
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer());
}

const geoCache = new Map();
/** Geometri: konum (uint16), normal (oct int8), uv, katman ve AO. Sonuç: BufferGeometry + userData.meta */
export function loadGeo(name) {
  if (!geoCache.has(name)) geoCache.set(name, (async () => {
    step(1, 0);
    const j = await get(base + 'geo/' + name + '.json', 'json');
    const d = await inflate(b64(j.d)), n = j.n, ni = j.i;
    let p = 0;
    const zz = v => (v & 1) ? -((v + 1) >> 1) : v >> 1;
    const col24 = (len, out, off, stride, f) => { let acc = 0; const a = p, b = p + len, c = p + 2 * len; for (let i = 0; i < len; i++) { acc += zz(d[a + i] | d[b + i] << 8 | d[c + i] << 16); out[off + i * stride] = f(acc); } p += 3 * len; };
    const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), nor = new Int8Array(n * 4), ext = new Uint8Array(n * 4);
    const s = j.s / 65535;
    for (let k = 0; k < 3; k++) col24(n, pos, k, 3, v => v * s + j.o[k]);
    for (let k = 0; k < 2; k++) { const us = j.us[k] / 65535; col24(n, uv, k, 2, v => v * us + j.uo[k]); }
    let ax = 0, ay = 0;
    for (let i = 0; i < n; i++) {
      ax = (ax + d[p + i]) & 255; ay = (ay + d[p + n + i]) & 255;
      let x = (ax << 24 >> 24) / 127, y = (ay << 24 >> 24) / 127, z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const ox = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(ox)) * (y >= 0 ? 1 : -1); }
      const l = 127 / Math.hypot(x, y, z); nor[i * 4] = Math.round(x * l); nor[i * 4 + 1] = Math.round(y * l); nor[i * 4 + 2] = Math.round(z * l);
    }
    p += 2 * n;
    let ao = 0; for (let i = 0; i < n; i++) { ext[i * 4] = d[p + i]; ao = (ao + d[p + n + i]) & 255; ext[i * 4 + 1] = ao; } p += 2 * n;
    const idx = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let acc = 0;
    for (let i = 0; i < ni; i++) { const v = (d[p + i] | d[p + ni + i] << 8 | d[p + 2 * ni + i] << 16 | d[p + 3 * ni + i] << 24) >>> 0; acc += (v & 1) ? -((v + 1) / 2) : v / 2; idx[i] = acc; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('ext', new THREE.BufferAttribute(ext, 4, false));   // x: katman, y: AO*255
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    if (j.g.length > 1) for (const [a, c, m] of j.g) g.addGroup(a, c, m);
    g.userData.meta = j.m; g.userData.groups = j.g;
    step(0, 1);
    return g;
  })());
  return geoCache.get(name);
}

async function bitmap(url, max) {
  const blob = await get(url, 'blob');
  const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  try {
    const b = await createImageBitmap(blob, o);
    if (!max || b.width <= max) return b;
    const c = document.createElement('canvas'); c.width = max; c.height = Math.round(b.height * max / b.width);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close && b.close(); return c;
  } catch (e) {
    const im = new Image(); im.src = URL.createObjectURL(blob); await im.decode(); return im;
  }
}
const texCache = new Map();
/** o: srgb, repeat, max, channel('r'), nomip */
export function loadTex(name, o = {}) {
  const key = name + JSON.stringify(o);
  if (!texCache.has(key)) texCache.set(key, (async () => {
    step(1, 0);
    const im = await bitmap(base + 'tex/' + name, Math.min(o.max || 8192, Q.maxTex));
    const t = new THREE.Texture(im);
    t.flipY = false; t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; else if (o.repeatX) t.wrapS = THREE.RepeatWrapping;
    if (o.channel === 'r') t.format = THREE.RedFormat;
    t.anisotropy = Q.aniso; t.generateMipmaps = !o.nomip; t.minFilter = o.nomip ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    t.needsUpdate = true; t.onUpdate = () => { im.close && im.close(); t.onUpdate = null; }; step(0, 1); return t;
  })());
  return texCache.get(key);
}
export function dropTex(prefix) { for (const [k, p] of texCache) if (k.startsWith(prefix)) { p.then(t => { t.dispose(); t.image && t.image.close && t.image.close(); }); texCache.delete(k); } }

const arrCache = new Map();
/** Atlas -> 2B doku dizisi. A: renk+metal, B: normal.xy+pürüz */
export function loadArrays(name, cols, layers) {
  if (!arrCache.has(name)) arrCache.set(name, (async () => {
    step(1, 0);
    const [a, n, m] = await Promise.all(['_a', '_n', '_m'].map(s => bitmap(base + 'tex/' + name + s + '.jpg')));
    const C = Q.cell, src = a.width / cols;
    const cv = document.createElement('canvas'); cv.width = cv.height = C; const x = cv.getContext('2d', { willReadFrequently: true });
    const A = new Uint8Array(C * C * 4 * layers), B = new Uint8Array(C * C * 4 * layers);
    const cell = (im, i) => { const s = im.width / cols; x.drawImage(im, (i % cols) * s, (i / cols | 0) * s, s, s, 0, 0, C, C); return x.getImageData(0, 0, C, C).data; };
    for (let i = 0; i < layers; i++) {
      const o = C * C * 4 * i; A.set(cell(a, i), o); const mt = cell(m, i); B.set(cell(n, i), o);
      for (let k = 0; k < C * C; k++) A[o + k * 4 + 3] = mt[k * 4];
      if (i % 6 === 5) await new Promise(r => setTimeout(r));
    }
    const mk = (d, srgb) => { const t = new THREE.DataArrayTexture(d, C, C, layers); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, Q.aniso); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; };
    [a, n, m].forEach(b => b.close && b.close());
    step(0, 1);
    return { A: mk(A, true), B: mk(B, false) };
  })());
  return arrCache.get(name);
}
export const loadJSON = p => get(base + p, 'json');
export const loadBuf = p => get(base + p, 'arrayBuffer');
