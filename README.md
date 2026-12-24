# Sessiz Yörünge

Tarayıcıda çalışan, gerçekçi 3B uzay gemisi savaş ve uçuş simülasyonu. Kurulum gerekmez; telefonda dokunmatik, bilgisayarda klavye, fare ya da oyun koluyla oynanır.

![Kara delik görevi](docs/kara-delik.jpg)

2063'te Güneş Sistemi'nin kenarına bir madenci sürüsü gönderdik. Adı Erlik'ti. Sekiz yıl sonra sinyali kesildi. Şimdi geri dönüyor.

| Satürn halkaları | Phobos kuşağı |
|---|---|
| ![Satürn](docs/saturn.jpg) | ![Mars](docs/mars.jpg) |

## İçerik

- Beş görev: Dünya yörüngesi, Ay, Mars, Satürn halkaları, kara delik
- Sonsuz devriye modu, hangar, üç zorluk seviyesi
- Dış kamera ve çalışan göstergeli kokpit
- Türkçe seslendirilmiş telsiz konuşmaları

## Yükleme ve çevrimdışı oynama

Oyunu GitHub Pages adresinden aç, menüde **Yükle ve çevrimdışı oyna** bölümüne gir. **Uygulamayı yükle** oyunu ana ekrana ekler, **Tüm bölümleri indir** ise bölümleri cihaza kaydeder (telefonda yaklaşık 38 MB). Sonrasında internet gerekmez.

## Çalıştırma

Derleme adımı yok. Dosyalar bir web sunucusundan açılmalı; `index.html` dosyasına çift tıklamak yetmez.

```bash
python3 -m http.server 8000
```

Sonra tarayıcıda `http://localhost:8000` adresini aç. WebGL 2 gerekir.

GitHub Pages için: Settings, Pages, "Deploy from a branch", `main` dalı, `/ (root)`.

Bir dosyayı değiştirdikten sonra `python3 tools/surum.py` çalıştır. Yüklü oyunlar yeni sürümü böyle fark eder ve bir sonraki açılışta kullanır.

## Kumandalar

| Tuş | İşlev |
|---|---|
| Fare | Yön |
| Sol tık, Boşluk | Toplar |
| Sağ tık, F | Füze |
| W, S | Gaz |
| A, D | Yatış |
| Shift | Takviye |
| C | Isı fişeği |
| T, Tab | Hedef değiştir |
| V | Kokpit ya da dış kamera |
| Z | Uçuş desteği |
| Esc, P | Duraklat |

Telefonda sol tarafa dokunup sürüklemek gemiyi çevirir, düğmeler sağdadır.

## Klasörler

- `js/`: oyun kodu (`main.js` giriş noktası, `game.js` fizik ve yapay zekâ, `missions.js` görevler, `sky.js` gezegen gölgelendiricileri)
- `assets/`: dokular, modeller, sesler, yazı tipi
- `sw.js`, `dosyalar.json`, `tools/surum.py`: çevrimdışı çalışma ve sürüm listesi
- `vendor/`: three.js r182
- `licenses/`: üçüncü taraf lisansları

## Kaynaklar

- **Dünya görüntüleri:** NASA Earth Observatory, Blue Marble Next Generation (Reto Stöckli) ve Black Marble
- **Uluslararası Uzay İstasyonu, Gateway, Phobos:** NASA 3D Resources, sadeleştirildi. NASA bu oyunu desteklemez ya da onaylamaz.
- **Ay, Mars, Satürn, bulut ve Samanyolu haritaları:** [Solar System Scope](https://www.solarsystemscope.com/textures/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), düzenlendi
- **Yıldızlar:** [HYG Database](https://github.com/astronexus/HYG-Database)
- **Poyraz ve Yek modelleri, bazı patlama, motor ve füze sesleri:** [Babylon.js Space Pirates](https://github.com/BabylonJS/SpacePirates), Apache 2.0. Dokular yeniden boyandı, modeller ve sesler düzenlendi.
- **Telsiz sesleri:** [EMA Lightning](https://github.com/canberk7/ema-lightning) ile üretilmiş yapay ses, Apache 2.0
- **Görüntü motoru:** [three.js](https://threejs.org), MIT
- **Yazı tipi:** Barlow Semi Condensed, SIL OFL 1.1
