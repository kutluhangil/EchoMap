# Launch Checklist — Google Play

Status of Play readiness. ✅ done in the repo · ⬜ needs you (account, hosting,
console). Policies change — verify current requirements in Play Console.

## Build & config

- ✅ Managed Expo app, linked to EAS `@kutluhangil/echo-map`, production profile builds an **AAB** (`eas.json`)
- ✅ Bundle id / package: `com.kutluhangil.echomap`
- ✅ Permissions: `RECORD_AUDIO`, foreground `ACCESS_FINE/COARSE_LOCATION`; **no**
  background location
- ✅ In-context **prominent disclosure** before mic/location requests (onboarding)
- ⬜ **Target API level** — confirm Play's currently required level and that the
  build targets it (Expo SDK 56 targets a recent API; re-check at submit time)
- ⬜ Enable **Play App Signing** when you create the app in Play Console

## Store assets

- ✅ App icon (`assets/images/icon.png` 1024² + `store-assets/icon-512.png` 512²) + adaptive foreground/monochrome
- ✅ Feature graphic 1024×500 (`store-assets/feature-graphic.png`)
- ✅ Listing copy TR + EN (`store-assets/listing-copy.md`)
- ⬜ Phone screenshots — retake on a clean release build, ≥2 (ideally 4–8), TR+EN
  (starting set in `store-assets/screenshots/`)

## Policy

- ✅ Privacy policy written (`docs/privacy-policy.md`, contact `destek@kutluhangil.dev`)
- ✅ Privacy policy static page ready (`public/privacy-policy.html` → `https://echomap.kutluhangil.dev/privacy-policy`, linked in `lib/links.ts`)
- ✅ Data Safety mapping (`docs/data-safety.md`) — use it to fill the form
- ✅ Local ZIP backup wired in Settings (`lib/storage/export.ts`)
- ✅ Cloud account deletion Edge Function in repo (`supabase/functions/delete-account/index.ts`)
- ⬜ Complete the **Data Safety** form in Play Console
- ⬜ Complete the **content rating** questionnaire (likely Everyone)
- ⬜ Set **target audience** to not children (avoid Families policy)

## Quality

- ✅ Accessibility pass documented (`docs/accessibility.md`)
- ✅ Lazy-loaded heavy modules (globe/map), reduce-motion support
- ✅ Errors surfaced to the user via toasts + a `report()` seam (`lib/observability/report.ts`)
- ✅ Native smoke flow (`.maestro/smoke.yaml`) — `maestro test .maestro/smoke.yaml`
- ✅ Unit tests (`npm test`) covering formatting, audio metering/waveform, base64, timeouts, globe geo, and TR/EN locale parity
- ⬜ Verify crash-free / no ANR on a physical device before rollout

## Web demo (portfolio)

- ✅ Cinematic landing + live demo dataset on the web build (`app/index.web.tsx`)
- ✅ Public demo **https://echomap.kutluhangil.dev**: nginx + Cloudflare Tunnel on
  the home server (`deploy/`), published with `npm run deploy:web`. The page
  must stay cross-origin isolated (COOP/COEP in `deploy/headers.conf`) or
  SQLite on web cannot start.
- ✅ Token-free web map via MapLibre GL + OpenFreeMap dark tiles (`components/map/EchoMap.web.tsx`) — works out of the box without a Mapbox token

## Release track

- ⬜ New personal developer accounts: Play may require **closed testing**
  (12+ testers, 14 days) before production. Plan: internal → closed → production.
- ⬜ Build the AAB: `eas build --platform android --profile production`
- ⬜ Optionally submit via `eas submit` (configure a Play service account)
