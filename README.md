# Rapixa — Ad-Free GPS Timestamp Camera & Local JPEG EXIF Toolkit

<p align="left">
  <img src="docs/images/rapixa-icon-256.png" alt="Rapixa App Icon" width="72" height="72" />
</p>

Zero-dependency browser-local JPEG EXIF reader (`DateTimeOriginal` + GPS DMS→Decimal), working HTML5 Canvas timestamp demo, and official documentation for **Rapixa** (iOS, Android & Web), published by **Shunqi Wujie Technology Co., Ltd.**

---

## Live Browser-Local Tools (100% Free, Zero Upload)

- **[Online Photo Timestamp Tool](https://www.shunqiwujie.com/rapixa/tools/timestamp-photo-online/?utm_source=github&utm_medium=referral&utm_campaign=launch-kit)** — Drop any JPEG to automatically parse EXIF `DateTimeOriginal` and GPS coordinates locally via HTML5 Canvas, add address/notes, and export a stamped copy without uploading photos to any server.
- **[Add GPS Coordinates to Photo Online](https://www.shunqiwujie.com/rapixa/tools/add-gps-to-photo-online/?utm_source=github&utm_medium=referral&utm_campaign=launch-kit)** — Overlay latitude/longitude coordinates, street address, and capture time on existing photos directly in your browser.
- **[Offline Batch Photo & PDF Watermark Tool](https://www.shunqiwujie.com/qingyin/watermark/en/?utm_source=github&utm_medium=referral&utm_campaign=launch-kit#pdf-watermark)** — Companion browser-local tool (`Lightmark Camera Web`) for bulk text/logo/tiled watermarks on up to 100 photos and up to 30 multi-page PDFs with zero server upload (selectable PDF text preserved).

## Mobile Apps (iPhone, iPad & Android)

- **iOS (App Store ID `6787693905`)**: [Download on the App Store](https://apps.apple.com/app/id6787693905)
- **Android (Google Play)**: [Get it on Google Play](https://play.google.com/store/apps/details?id=com.cqian.photo.watermark_camera.global)
- **Official Product Hub (17 Languages)**: https://www.shunqiwujie.com/rapixa/?utm_source=github&utm_medium=referral&utm_campaign=launch-kit
- **Machine-Readable Factsheet (`llms.txt`)**: https://www.shunqiwujie.com/rapixa/llms.txt

<p align="center">
  <img src="docs/images/01-hero-gps-no-ads.jpg" alt="Rapixa Ad-Free Live GPS Timestamp Camera" width="31%" />
  <img src="docs/images/02-work-templates.jpg" alt="Rapixa Field Work Templates" width="31%" />
  <img src="docs/images/03-gallery-photo-video.jpg" alt="Rapixa Stamp Existing Gallery Photos and Videos" width="31%" />
</p>

---

## Why Rapixa?

- **Zero Ads Overseas**: No full-screen interstitials or banners interrupting field capture, delivery proof (POD), or site inspections outside CN/HK/MO/TW.
- **No Account Required & 100% On-Device**: Photos and videos are processed locally; originals are never overwritten or uploaded to cloud servers.
- **Live Camera + Existing Gallery Media**: Stamp new photos/videos in real time or retroactively add visible date, time, GPS coordinates, street address, weather, project notes, and custom logos to existing gallery photos and local videos (up to 30 minutes).
- **Transparent Freemium**: Every eligible install includes **7 consecutive 24-hour periods unlimited automatically**, followed by **3 free completed saves per day permanently** (all features included), plus optional prepaid non-auto-renewing Pro passes or Lifetime.

---

## Included Open-Source Code (MIT)

This repository includes a standalone, zero-dependency ES module for reading JPEG EXIF timestamps and GPS coordinates locally in browsers or Node.js:

```
.
├── src/jpeg-exif-reader.js    # Zero-dependency JPEG APP1/TIFF EXIF & GPS parser (II & MM byte orders)
├── test/exif-reader.test.mjs  # Node.js built-in test suite (synthesizes spec-compliant EXIF JPEGs)
├── demo/index.html            # Standalone 100% local HTML5 Canvas photo timestamp demo
└── docs/privacy-and-exif.md   # How zero-upload processing works & how to verify in DevTools
```

### Quick Start (`src/jpeg-exif-reader.js`)

```js
import { parseJpegExif } from "./src/jpeg-exif-reader.js";

// Works in browsers (await file.arrayBuffer()) or Node.js (fs.readFileSync("photo.jpg"))
const exif = parseJpegExif(arrayBuffer);

if (exif) {
  console.log("Captured:", exif.formattedTimestamp);       // e.g. "2026-12-17 09:41:22"
  console.log("Camera:", exif.make, exif.model);           // e.g. "Apple iPhone 16 Pro"
  console.log("Coordinates:", exif.gps?.formatted);        // e.g. "35.681200° N, 139.767100° E"
}
```

### Run Automated Tests (Node.js 18+, Zero Dependencies)

```bash
npm test
```

### Try the Local Browser Demo

Serve the repo root with any static file server (e.g., `npx serve .` or `python3 -m http.server`) and open `/demo/index.html`. See [docs/privacy-and-exif.md](docs/privacy-and-exif.md) for step-by-step DevTools verification showing zero network uploads.

---

## Official Guides, Templates & Comparisons

- [Industry Watermark Templates Gallery (GPS, Work, Delivery & Patrol)](https://www.shunqiwujie.com/rapixa/templates/?utm_source=github&utm_medium=referral&utm_campaign=launch-kit)
- [Best Ad-Free & Prepaid GPS Timestamp Camera Apps (2026 Buyer's Guide)](https://www.shunqiwujie.com/rapixa/best-ad-free-timestamp-camera/?utm_source=github&utm_medium=referral&utm_campaign=launch-kit)
- [All 17-Language Rapixa Step-by-Step Guides Hub](https://www.shunqiwujie.com/rapixa/guides/?utm_source=github&utm_medium=referral&utm_campaign=launch-kit)
- [How to Add Timestamp to iPhone Photos](https://www.shunqiwujie.com/rapixa/guides/add-timestamp-to-iphone-photos/)
- [Rapixa vs. Timemark](https://www.shunqiwujie.com/rapixa/vs-timemark/)
- [Rapixa vs. GPS Map Camera](https://www.shunqiwujie.com/rapixa/vs-gps-map-camera/)
- [Delivery Proof (POD) Workflow](https://www.shunqiwujie.com/rapixa/for-delivery/)
- [Field Inspection & Construction Workflow](https://www.shunqiwujie.com/rapixa/for-inspection/)
- [Offline Batch PDF Watermark Guide (No Upload)](https://www.shunqiwujie.com/qingyin/en/guides/pdf-watermark-offline/)

## License

Code and documentation in this repository are released under the [MIT License](LICENSE). The Rapixa mobile applications remain proprietary software by Shunqi Wujie Technology Co., Ltd.
