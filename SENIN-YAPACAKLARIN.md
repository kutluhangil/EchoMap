# Echo Map — Yayın Durumu

Uygulama kodu, tasarımı, sesi, haritası, 3B dünyası, yerel ZIP yedeği, canlı
web demosu (anahtarsız MapLibre haritasıyla), gizlilik sayfası, EAS projesi ve
mağaza metin/ikonları **hazır**.

**[✅ BİTTİ]** = tamamlandı · **[⬜ KALDI]** = yalnız oturum/anahtar gerektiren adım

---

## 1. Canlı web demosu ve gizlilik sayfası [✅ BİTTİ]

- Canlı web demosu: `https://echomap.kutluhangil.dev` (MapLibre + OpenFreeMap
  koyu slate harita, anahtar gerektirmez).
- Gizlilik politikası: `https://echomap.kutluhangil.dev/privacy-policy`
  (`destek@kutluhangil.dev`).
- Eski Vercel projesi (`echo-map-seven`) artık mevcut değil (temizlenmiş).

## 2. EAS projesi ve mağaza varlıkları [✅ BİTTİ]

- EAS projesi oluşturuldu ve `app.config.ts` içine bağlandı:
  `@kutluhangil/echo-map` (`7e24da34-f700-4f72-b9b1-480651c2c099`).
- Mağaza ikonu (`store-assets/icon-512.png`, 512×512), feature graphic
  (`store-assets/feature-graphic.png`, 1024×500) ve TR/EN mağaza metinleri
  (`store-assets/listing-copy.md`) hazır; kopyaları
  `Downloads/Mobile Applications/EchoMap/` klasöründe.

## 3. Native derleme için Mapbox anahtarları [⬜ KALDI — Mapbox oturumu gerekli]

Web demosu artık Mapbox anahtarı istemiyor; yalnızca **native Android/iOS AAB**
derlemesi (`@rnmapbox/maps`) Mapbox hesabı gerektirir:

1. `console.mapbox.com` hesabına giriş yap.
2. Public (`pk...`) ve `DOWNLOADS:READ` izinli secret (`sk...`) token'ı `.env`
   dosyasına koy (`cp .env.example .env`) ve EAS secret'a ekle:
   ```bash
   eas env:create --name RNMAPBOX_MAPS_DOWNLOAD_TOKEN --value sk.SENIN_SECRET --scope project --visibility secret --environment production
   eas env:create --name EXPO_PUBLIC_MAPBOX_TOKEN --value pk.SENIN_PUBLIC --scope project --visibility plaintext --environment production
   ```
3. Production AAB üret:
   ```bash
   eas build --platform android --profile production
   ```

## 4. Google Play Console yayını [⬜ KALDI — AAB ve sözleşme onayı]

1. Play Console'da **Echo Map** uygulamasını oluştur (sözleşme onay kutusu).
2. Gizlilik politikası: `https://echomap.kutluhangil.dev/privacy-policy`
3. Data Safety: `docs/data-safety.md`, metinler: `store-assets/listing-copy.md`,
   ikon: `store-assets/icon-512.png`, feature graphic: `store-assets/feature-graphic.png`.
4. Üretilen `.aab` dosyasını test kanalına yükle ve 14 gün kapalı test sonrası
   üretim sürümüne geçir.
