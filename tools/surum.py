"""Bir dosyayı değiştirdikten sonra çalıştır: python3 tools/surum.py
dosyalar.json listesini ve sw.js içindeki sürümü yeniler. Yüklü oyunlar güncellemeyi böyle fark eder."""
import hashlib, json, re
from pathlib import Path
kok = Path(__file__).resolve().parent.parent
def bilgi(yollar):
    return {str(p.relative_to(kok).as_posix()): [p.stat().st_size, hashlib.sha256(p.read_bytes()).hexdigest()[:12]] for p in sorted(yollar)}
kod = bilgi([kok/'index.html', kok/'manifest.webmanifest', *(kok/'js').glob('*.js'), *(kok/'vendor').glob('*.js'), *(kok/'icons').glob('*.png')])
varlik = bilgi(p for p in (kok/'assets').rglob('*') if p.is_file())
metin = json.dumps({'kod': kod, 'varlik': varlik}, ensure_ascii=False, indent=0)
(kok/'dosyalar.json').write_text(metin, encoding='utf-8')
sw = (kok/'sw.js').read_text(encoding='utf-8')
surum = hashlib.sha256((metin + re.sub(r"const SURUM = '[^']*'", '', sw)).encode()).hexdigest()[:10]
(kok/'sw.js').write_text(re.sub(r"const SURUM = '[^']*'", f"const SURUM = '{surum}'", sw), encoding='utf-8')
print('Sürüm', surum, '-', len(kod), 'kod dosyası,', len(varlik), 'varlık,', round(sum(v[0] for v in varlik.values())/1e6), 'MB')
