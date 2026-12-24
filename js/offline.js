// Yükleme ve çevrimdışı paket. Yalnızca hizmet çalışanı (service worker) desteklenen adreslerde görünür.
import { Q } from './assets.js';
const $ = i => document.getElementById(i); const KEY = 'sessiz-yorunge-paket', V = 'sy-varlik'; const kok = new URL('../', import.meta.url).href;
const mb = b => Math.max(1, Math.round(b / 1e6)); let istem = null, iniyor = false, liste = null;
const bayrak = v => { try { if (v === undefined) return localStorage.getItem(KEY) === '1'; localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { } return false; };
const kurulu = () => ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches) && !document.fullscreenElement || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); istem = e; ciz(); });
addEventListener('appinstalled', () => { istem = null; bayrak(true); ciz(); indir(); });

/** Bu cihazın kalite ayarına göre gereken dosyalar */
function gerekli() { const at = Q.hi ? /(_lo\.jpg|iss_lo|gateway_lo)/ : /(earth_cloud\.jpg|\/iss\.json|\/gateway\.json)/; return Object.entries(liste.varlik).filter(([p]) => !at.test(p)); }
async function eksik() { if (!liste) liste = await (await fetch(kok + 'dosyalar.json')).json(); const c = await caches.open(V), var_ = new Set((await c.keys()).map(r => r.url)); return gerekli().filter(([p]) => !var_.has(kok + p)); }
async function indir() {
  if (iniyor) return; iniyor = true; bayrak(true); try { navigator.storage && navigator.storage.persist && await navigator.storage.persist(); } catch (e) { }
  try {
    const l = await eksik(), top = gerekli().reduce((a, [, x]) => a + x[0], 0); let ok = top - l.reduce((a, [, x]) => a + x[0], 0); const c = await caches.open(V); const yaz = () => { $('obar').style.transform = `scaleX(${ok / top})`; $('odur').textContent = `İndiriliyor: ${mb(ok)} / ${mb(top)} MB`; }; $('obarw').hidden = false; $('oindir').disabled = true; yaz();
    const isci = async () => { for (let x; (x = l.shift());) { const u = kok + x[0]; let r; for (let d = 0; ; d++) { try { r = await fetch(u); if (r.status !== 200) throw new Error(r.status); await c.put(u, r); break; } catch (e) { if (d > 2) throw e; await new Promise(z => setTimeout(z, 800 * (d + 1))); } } ok += x[1][0]; yaz(); } }; await Promise.all([isci(), isci(), isci(), isci()]);
  } catch (e) { iniyor = false; await ciz(); $('odur').textContent = navigator.onLine === false ? 'İnternet yok. Bağlanınca kaldığı yerden devam eder.' : 'İndirme yarıda kaldı. Yeniden deneyince kaldığı yerden devam eder.'; return; }
  iniyor = false; ciz();
}
async function ciz() {
  $('oyukle').hidden = !istem; const k = kurulu(); $('oelle').hidden = !!istem || k; if (iniyor) return; let l; try { l = await eksik(); } catch (e) { return; } const tam = !l.length, m = mb(l.reduce((a, [, x]) => a + x[0], 0));
  $('obarw').hidden = true; $('oindir').hidden = tam; $('oindir').disabled = false; $('oindir').textContent = `Tüm bölümleri indir (${m} MB)`; $('odur').textContent = tam ? 'Bütün bölümler bu cihazda. İnternet olmadan oynayabilirsin.' : 'Bölümler henüz cihazda değil. Bir kez indirince internet gerekmez.'; $('tyukle').textContent = k && tam ? 'Çevrimdışı oyun hazır' : 'Yükle ve çevrimdışı oyna';
}
export async function basla() {
  if (!('serviceWorker' in navigator) || !('caches' in window) || !isSecureContext) return; try { const k = await navigator.serviceWorker.register(kok + 'sw.js'); await navigator.serviceWorker.ready; k.update().catch(() => { }); } catch (e) { return; }
  $('tyukle').hidden = false; $('oyukle').onclick = async () => { const p = istem; if (!p) return; istem = null; p.prompt(); await p.userChoice.catch(() => { }); ciz(); }; $('oindir').onclick = indir; await ciz(); addEventListener('online', () => bayrak() && indir());
  if ((kurulu() || bayrak()) && navigator.onLine !== false && (await eksik()).length) indir();
}
