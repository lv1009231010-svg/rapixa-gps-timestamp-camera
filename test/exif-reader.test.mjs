import test from "node:test";
import assert from "node:assert/strict";
import {
  parseJpegExif,
  dmsToDecimal,
  formatExifTimestamp,
  formatCoordinates,
} from "../src/jpeg-exif-reader.js";

/**
 * Helper to synthesize a minimal spec-compliant JPEG with an APP1 EXIF TIFF block
 * supporting both Little-Endian ("II") and Big-Endian ("MM") byte orders.
 */
function buildSyntheticExifJpeg({
  littleEndian = true,
  make = "Apple",
  model = "iPhone 16 Pro",
  orientation = 1,
  dateTimeOriginal = "2026:12:17 09:41:22",
  offsetTimeOriginal = "+09:00",
  latRef = "N",
  latDms = [35, 40, 52.32],
  lonRef = "E",
  lonDms = [139, 46, 1.56],
  altitude = 42.5,
  belowSeaLevel = false,
} = {}) {
  const tiff = new Uint8Array(1024);
  const view = new DataView(tiff.buffer);
  let cursor = 0;

  // TIFF Header
  view.setUint16(0, littleEndian ? 0x4949 : 0x4d4d, false);
  view.setUint16(2, 0x002a, littleEndian);
  view.setUint32(4, 8, littleEndian);
  cursor = 8;

  const allocData = (bytes) => {
    const start = cursor;
    tiff.set(bytes, start);
    cursor += bytes.length;
    if (cursor % 2 !== 0) cursor += 1;
    return start;
  };

  const encodeAscii = (str) => {
    const out = new Uint8Array(str.length + 1);
    for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i);
    return out;
  };

  const encodeRationals = (pairs) => {
    const buf = new Uint8Array(pairs.length * 8);
    const dv = new DataView(buf.buffer);
    pairs.forEach(([n, d], idx) => {
      dv.setUint32(idx * 8, n, littleEndian);
      dv.setUint32(idx * 8 + 4, d, littleEndian);
    });
    return buf;
  };

  const writeIfd = (ifdOffset, entries) => {
    view.setUint16(ifdOffset, entries.length, littleEndian);
    entries.forEach((e, idx) => {
      const p = ifdOffset + 2 + idx * 12;
      view.setUint16(p, e.tag, littleEndian);
      view.setUint16(p + 2, e.type, littleEndian);
      view.setUint32(p + 4, e.count, littleEndian);
      if (e.inlineBytes) {
        tiff.set(e.inlineBytes, p + 8);
      } else if (e.type === 3 && e.count === 1) {
        view.setUint16(p + 8, e.value, littleEndian);
      } else {
        view.setUint32(p + 8, e.value, littleEndian);
      }
    });
    view.setUint32(ifdOffset + 2 + entries.length * 12, 0, littleEndian);
  };

  // Reserve IFD0 (5 entries = 2 + 60 + 4 = 66 bytes)
  const ifd0Offset = cursor;
  cursor += 2 + 5 * 12 + 4;

  // Reserve ExifIFD (2 entries = 2 + 24 + 4 = 30 bytes)
  const exifIfdOffset = cursor;
  cursor += 2 + 2 * 12 + 4;

  // Reserve GPSIFD (6 entries = 2 + 72 + 4 = 78 bytes)
  const gpsIfdOffset = cursor;
  cursor += 2 + 6 * 12 + 4;

  const makeBytes = encodeAscii(make);
  const makeOff = allocData(makeBytes);
  const modelBytes = encodeAscii(model);
  const modelOff = allocData(modelBytes);
  const dtoBytes = encodeAscii(dateTimeOriginal);
  const dtoOff = allocData(dtoBytes);
  const tzBytes = encodeAscii(offsetTimeOriginal);
  const tzOff = allocData(tzBytes);

  const toPairs = ([d, m, s]) => [
    [Math.round(d), 1],
    [Math.round(m), 1],
    [Math.round(s * 100), 100],
  ];

  const latOff = allocData(encodeRationals(toPairs(latDms)));
  const lonOff = allocData(encodeRationals(toPairs(lonDms)));
  const altOff = allocData(encodeRationals([[Math.round(altitude * 100), 100]]));

  writeIfd(ifd0Offset, [
    { tag: 0x010f, type: 2, count: makeBytes.length, value: makeOff },
    { tag: 0x0110, type: 2, count: modelBytes.length, value: modelOff },
    { tag: 0x0112, type: 3, count: 1, value: orientation },
    { tag: 0x8769, type: 4, count: 1, value: exifIfdOffset },
    { tag: 0x8825, type: 4, count: 1, value: gpsIfdOffset },
  ]);

  writeIfd(exifIfdOffset, [
    { tag: 0x9003, type: 2, count: dtoBytes.length, value: dtoOff },
    { tag: 0x9011, type: 2, count: tzBytes.length, value: tzOff },
  ]);

  writeIfd(gpsIfdOffset, [
    { tag: 0x0001, type: 2, count: 2, inlineBytes: encodeAscii(latRef) },
    { tag: 0x0002, type: 5, count: 3, value: latOff },
    { tag: 0x0003, type: 2, count: 2, inlineBytes: encodeAscii(lonRef) },
    { tag: 0x0004, type: 5, count: 3, value: lonOff },
    {
      tag: 0x0005,
      type: 1,
      count: 1,
      inlineBytes: new Uint8Array([belowSeaLevel ? 1 : 0, 0, 0, 0]),
    },
    { tag: 0x0006, type: 5, count: 1, value: altOff },
  ]);

  const tiffUsed = tiff.slice(0, cursor);
  const exifHeader = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0x00, 0x00]); // "Exif\0\0"
  const app1PayloadLen = 2 + exifHeader.length + tiffUsed.length;

  const jpeg = new Uint8Array(2 + 2 + app1PayloadLen + 2);
  const jv = new DataView(jpeg.buffer);
  jv.setUint16(0, 0xffd8, false); // SOI
  jv.setUint16(2, 0xffe1, false); // APP1
  jv.setUint16(4, app1PayloadLen, false);
  jpeg.set(exifHeader, 6);
  jpeg.set(tiffUsed, 12);
  jv.setUint16(12 + tiffUsed.length, 0xffd9, false); // EOI
  return jpeg;
}

test("parses little-endian (II) JPEG EXIF DateTimeOriginal and NE GPS coordinates", () => {
  const jpeg = buildSyntheticExifJpeg({
    littleEndian: true,
    make: "Apple",
    model: "iPhone 16 Pro",
    orientation: 6,
    dateTimeOriginal: "2026:12:17 09:41:22",
    offsetTimeOriginal: "+09:00",
    latRef: "N",
    latDms: [35, 40, 52.32],
    lonRef: "E",
    lonDms: [139, 46, 1.56],
    altitude: 42.5,
  });

  const exif = parseJpegExif(jpeg);
  assert.ok(exif);
  assert.equal(exif.make, "Apple");
  assert.equal(exif.model, "iPhone 16 Pro");
  assert.equal(exif.orientation, 6);
  assert.equal(exif.dateTimeOriginal, "2026:12:17 09:41:22");
  assert.equal(exif.offsetTimeOriginal, "+09:00");
  assert.equal(exif.formattedTimestamp, "2026-12-17 09:41:22");
  assert.ok(exif.gps);
  assert.equal(exif.gps.latitude, 35.6812);
  assert.equal(exif.gps.longitude, 139.7671);
  assert.equal(exif.gps.altitude, 42.5);
  assert.equal(exif.gps.formatted, "35.681200° N, 139.767100° E");
});

test("parses big-endian (MM) JPEG EXIF with Southern/Western hemisphere & negative altitude", () => {
  const jpeg = buildSyntheticExifJpeg({
    littleEndian: false,
    make: "Samsung",
    model: "Galaxy S25",
    latRef: "S",
    latDms: [6, 12, 31.68],
    lonRef: "W",
    lonDms: [46, 38, 0.0],
    altitude: 12.25,
    belowSeaLevel: true,
  });

  const exif = parseJpegExif(jpeg.buffer);
  assert.ok(exif);
  assert.equal(exif.make, "Samsung");
  assert.equal(exif.model, "Galaxy S25");
  assert.ok(exif.gps);
  assert.equal(exif.gps.latitude, -6.2088);
  assert.equal(exif.gps.longitude, -46.633333);
  assert.equal(exif.gps.altitude, -12.25);
  assert.equal(exif.gps.formatted, "6.208800° S, 46.633333° W");
});

test("returns null safely for non-JPEG, empty, or EXIF-less buffers", () => {
  assert.equal(parseJpegExif(new Uint8Array([])), null);
  assert.equal(parseJpegExif(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), null); // PNG
  assert.equal(parseJpegExif(new Uint8Array([0xff, 0xd8, 0xff, 0xd9])), null); // Empty JPEG
});

test("utility helpers format timestamps and DMS coordinates accurately", () => {
  assert.equal(dmsToDecimal([37, 46, 29.64], "N"), 37.7749);
  assert.equal(dmsToDecimal([122, 25, 9.84], "W"), -122.4194);
  assert.equal(formatExifTimestamp("2026:07:04 18:05:09"), "2026-07-04 18:05:09");
  assert.equal(formatCoordinates(37.7749, -122.4194, 4), "37.7749° N, 122.4194° W");
});
