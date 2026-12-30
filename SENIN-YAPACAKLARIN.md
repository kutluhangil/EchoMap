# Echo Map — Kalan Yayın Adımları

Uygulama kodu, tasarımı, sesi, haritası, 3B dünyası, yerel ZIP yedeği, gizlilik
sayfası ve mağaza metinleri **hazır**. Aşağıda yalnızca dış hesap/anahtar/konsol
gerektiren kalan adımlar listelenir.

**[✅ BİTTİ]** = tamamlandı · **[⬜ KALDI]** = sırada

---

## 1. Mapbox anahtarları ve canlı web demosu [⬜ KALDI]

- `.env` dosyasını oluştur (`cp .env.example .env`) ve iki Mapbox anahtarını ekle:
  - `EXPO_PUBLIC_MAPBOX_TOKEN=pk....` (harita için, istemciye gider)
  - `RNMAPBOX_MAPS_DOWNLOAD_TOKEN=sk....` (yalnız native / EAS build için)
- Canlı web demosunu haritalı olarak güncelle:
  ```bash
  npm run deploy:web
  ```
- EAS bulut build'i için secret anahtarı ekle:
  ```bash
  npx eas secret:create --name RNMAPBOX_MAPS_DOWNLOAD_TOKEN --value sk.SENIN_SECRET --type string
  ```

## 2. Gizlilik politikası [✅ BİTTİ]

- `docs/privacy-policy.md` ve `public/privacy-policy.html` dosyaları
  `destek@kutluhangil.dev` iletişim adresiyle güncellendi.
- Uygulama içi bağlantı `https://echomap.kutluhangil.dev/privacy-policy` olarak
  ayarlandı (`npm run deploy:web` ile yayına çıkar).

## 3. Eski Vercel projesini temizle [⬜ KALDI]

- Eski `echo-map-seven` Vercel projesi panelden silinebilir (web demosu artık
  ev sunucusunda `https://echomap.kutluhangil.dev` adresinde çalışıyor).

## 4. (Opsiyonel) Supabase bulut yedekleme [⬜ İSTEĞE BAĞLI]

Uygulama hesap olmadan tam çalışır (Ayarlar'da yerel ZIP dışa aktarma da var).
Bulut senkron açmak istersen:

1. Supabase SQL Editor'da `docs/supabase-setup.sql` dosyasını çalıştır.
2. `.env` dosyasına `EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_ANON_KEY` ekle.
3. Hesap silme Edge Function'ını yayınla:
   ```bash
   supabase functions deploy delete-account
   ```
   (Kod `supabase/functions/delete-account/index.ts` içinde hazır.)

## 5. EAS init ve Production AAB derleme [⬜ KALDI]

1. `npx eas login` (giriş yapılmadıysa)
2. `npx eas init` (Expo proje ID'sini bağlar)
3. Production AAB üret:
   ```bash
   npx eas build --platform android --profile production
   ```
   (Alternatif yerel derleme: `JAVA_HOME=/opt/homebrew/opt/openjdk@21 npx expo run:android`)

## 6. Google Play Console yayını [⬜ KALDI]

Aktif Google Play Developer hesabın hazır. Kalan konsol adımları:

1. **Create app** → Ad: **Echo Map**, ücretsiz uygulama, **Play App Signing** açık.
2. **Gizlilik politikası URL'i:** `https://echomap.kutluhangil.dev/privacy-policy`
3. **Data Safety:** `docs/data-safety.md` tablosuna göre doldur.
4. **İçerik derecelendirmesi & hedef kitle:** Everyone / çocuklara yönelik DEĞİL.
5. **Mağaza metinleri & görseller:**
   - Metinler: `store-assets/listing-copy.md` (TR + EN)
   - İkon: `assets/images/icon.png` (512×512 dışa aktar)
   - Feature graphic: `store-assets/feature-graphic.png` (1024×500)
   - Ekran görüntüleri: `store-assets/screenshots/` (release build'de birkaç yankıyla TR+EN yenilenebilir)
6. **Test → Production:** Internal / Closed test (gerekiyorsa 12 testçi / 14 gün) → Production.

## 7. Cihazda doğrulama [⬜ KALDI]

- `.env` ile dev/release build alıp harita slate stili, 3B dünya kıta maskesi,
  ses kaydı/oynatma ve ZIP dışa aktarmayı gerçek cihazda kontrol et.
- `docs/accessibility.md` altındaki TalkBack, büyük yazı tipi ve hareket azaltma
  maddelerini gözden geçir.
