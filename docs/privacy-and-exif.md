# Privacy, Local Processing & EXIF Verification Guide

Field documentation photos (delivery proof, construction inspections, property handovers, utility checks) frequently contain sensitive personal addresses, license plates, or job-site details. Uploading work photos to third-party servers merely to overlay a visible timestamp creates avoidable privacy and compliance risks.

## 1. How Zero-Upload Browser Processing Works

Both the standalone demo in this repository (`demo/index.html`) and the hosted [Rapixa Online Photo Timestamp Tool](https://www.shunqiwujie.com/rapixa/tools/timestamp-photo-online/?utm_source=github&utm_medium=referral&utm_campaign=launch-kit) process photos exclusively inside your browser:

1. **Local Binary Read**: `File.prototype.arrayBuffer()` reads bytes directly in memory.
2. **Local EXIF Parsing**: `src/jpeg-exif-reader.js` locates the JPEG `APP1` (`0xFFE1`) `Exif\0\0` segment and reads `DateTimeOriginal` (`0x9003`) and GPS `DMS` rationals (`0x8825`) locally.
3. **Local Rendering**: HTML5 `<canvas>` draws the image and visible text overlay in browser memory and exports a new local file via `canvas.toDataURL()` / `canvas.toBlob()`.
4. **Originals Stay Untouched**: Exporting always produces a new stamped copy; the original photo file is never modified or overwritten.

## 2. How to Verify Zero Image Uploads Yourself

1. Open [the Rapixa Online Tool](https://www.shunqiwujie.com/rapixa/tools/timestamp-photo-online/?utm_source=github&utm_medium=referral&utm_campaign=launch-kit) or `demo/index.html`.
2. Open Browser DevTools (`F12` or `Cmd+Option+I`) → **Network** tab → click **Clear**.
3. Drop a JPEG photo, customize the timestamp/coordinates, and click **Download**.
4. Inspect the Network log: **zero `POST`/`PUT` requests containing your image file or raw EXIF payload leave your device** (in fact, once the page is loaded, you can turn on Airplane Mode / Offline mode and the stamping + export still works).

## 3. Visible Watermarks vs. EXIF Metadata Boundaries

- **Visible Stamping**: Intended for fast human verification in work logs, delivery proof (POD), site progress reports, and client handovers where recipients view images in messaging apps (WhatsApp, LINE, KakaoTalk, Slack, Email) that normally strip EXIF metadata during compression.
- **Original Preservation**: Both the browser tool and the Rapixa mobile app (iOS & Android) write stamped exports as separate copies so original camera files and their original metadata remain preserved on-device.
- **No Account Login**: Neither the browser tools nor the Rapixa mobile app require creating an account or syncing photos to cloud storage.
