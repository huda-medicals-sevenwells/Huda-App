# Huda App — Future Play Store & Google Ads Launch Roadmap

Internal backend note for launching Huda App on Google Play Store and promoting it via Google Ads when budget is ready.

## 1. Google Play Store Release (TWA / PWABuilder)
- **Estimated Cost:** One-time **$25 USD (~₹2,100)** Google Play Console developer registration fee.
- **Pre-requisites:**
  1. Host the app on a permanent custom domain with HTTPS (e.g., `https://hudaapp.in`) and set `APP_URL` to that origin.
  2. Package the PWA as an Android Trusted Web Activity (TWA) using PWABuilder (`https://www.pwabuilder.com`) or Bubblewrap.
  3. Set the following environment variables on the server so `GET /.well-known/assetlinks.json` automatically serves your Android signing verification:
     - `TWA_PACKAGE_NAME` (e.g., `in.hudaapp.twa`)
     - `TWA_SHA256_FINGERPRINTS` (comma-separated SHA-256 cert fingerprints from Play App Signing / upload key)
  4. Complete Google Play Console identity verification and (for new personal developer accounts) the 12-tester closed test requirement.
  5. Keep `/medical/privacy.html`, `ComplianceModal` disclaimers, and intermediary terms up to date for Play Store policy review.

## 2. Google Ads Launch Plan
- **Planned Daily Budget:** **₹200–₹500/day** (pay-per-click / local reach, no minimum setup fee).
- **Geo Targeting:** 2–5 km radius around Seven Wells, George Town, Mannadi, Kondithope, and Sowcarpet, Chennai (`600001`).
- **Landing Pages Ready:** `/print`, `/lab`, `/grocery`, `/food`, `/parcel`, `/cab`, `/partner` (indexed via `/robots.txt` and `/sitemap.xml` with canonical and OpenGraph tags injected by `server.ts`).
- **Google Ads Policy Compliance (Important):**
  - Avoid advertising prescription medicines or "online pharmacy" keywords unless Google Healthcare / LegitScript certification is obtained.
  - Lead ad copy with non-restricted local services (**Print Desk, Lab Tests, Groceries, Food, Parcel, Local Hub**) on the custom domain, and let customers discover Pharmacy inside the app.
