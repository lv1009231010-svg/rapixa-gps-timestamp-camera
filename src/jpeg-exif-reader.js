/**
 * Zero-dependency JPEG EXIF reader (DateTimeOriginal, Camera Make/Model, GPS Lat/Lon/Alt).
 * Runs 100% locally in browsers (ArrayBuffer / Uint8Array) and Node.js without uploading images.
 *
 * Part of the Rapixa GPS Timestamp Camera open-source reference toolkit.
 * License: MIT
 */

const JPEG_SOI = 0xffd8;
const MARKER_APP1 = 0xffe1;
const MARKER_SOS = 0xffda;

const TAG_MAKE = 0x010f;
const TAG_MODEL = 0x0110;
const TAG_ORIENTATION = 0x0112;
const TAG_DATETIME = 0x0132;
const TAG_EXIF_IFD_POINTER = 0x8769;
const TAG_GPS_IFD_POINTER = 0x8825;

const TAG_DATETIME_ORIGINAL = 0x9003;
const TAG_DATETIME_DIGITIZED = 0x9004;
const TAG_OFFSET_TIME_ORIGINAL = 0x9011;

const TAG_GPS_LATITUDE_REF = 0x0001;
const TAG_GPS_LATITUDE = 0x0002;
const TAG_GPS_LONGITUDE_REF = 0x0003;
const TAG_GPS_LONGITUDE = 0x0004;
const TAG_GPS_ALTITUDE_REF = 0x0005;
const TAG_GPS_ALTITUDE = 0x0006;
const TAG_GPS_TIMESTAMP = 0x0007;
const TAG_GPS_DATESTAMP = 0x001d;

function toDataView(input) {
  if (input instanceof DataView) return input;
  if (input instanceof ArrayBuffer) return new DataView(input);
  if (ArrayBuffer.isView(input)) {
    return new DataView(input.buffer, input.byteOffset, input.byteLength);
  }
  throw new TypeError("Expected ArrayBuffer, TypedArray, or DataView");
}

function readAscii(view, start, length) {
  if (start < 0 || start + length > view.byteLength) return "";
  let out = "";
  for (let i = 0; i < length; i++) {
    const code = view.getUint8(start + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function readRational(view, offset, littleEndian) {
  if (offset < 0 || offset + 8 > view.byteLength) return null;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  if (den === 0) return null;
  return num / den;
}

function readEntryString(view, tiffStart, entryOffset, count, littleEndian) {
  if (count <= 0) return "";
  if (count <= 4) {
    return readAscii(view, entryOffset + 8, count);
  }
  const valueOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
  return readAscii(view, valueOffset, count);
}

function readDmsRationals(view, tiffStart, entryOffset, count, littleEndian) {
  if (count < 3) return null;
  const valueOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
  if (valueOffset < tiffStart || valueOffset + 24 > view.byteLength) return null;
  const deg = readRational(view, valueOffset, littleEndian);
  const min = readRational(view, valueOffset + 8, littleEndian);
  const sec = readRational(view, valueOffset + 16, littleEndian);
  if (deg === null || min === null || sec === null) return null;
  return [deg, min, sec];
}

function parseIfd(view, tiffStart, ifdOffset, littleEndian) {
  const entries = new Map();
  const absOffset = tiffStart + ifdOffset;
  if (absOffset < tiffStart || absOffset + 2 > view.byteLength) {
    return entries;
  }
  const count = view.getUint16(absOffset, littleEndian);
  for (let i = 0; i < count; i++) {
    const entryOffset = absOffset + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;
    const tag = view.getUint16(entryOffset, littleEndian);
    const type = view.getUint16(entryOffset + 2, littleEndian);
    const numValues = view.getUint32(entryOffset + 4, littleEndian);
    entries.set(tag, { entryOffset, type, numValues });
  }
  return entries;
}

/**
 * Convert EXIF DMS triple + hemisphere ref ("N"|"S"|"E"|"W") to signed decimal degrees.
 * @param {[number, number, number]} dms
 * @param {string} ref
 * @returns {number | null}
 */
export function dmsToDecimal(dms, ref) {
  if (!Array.isArray(dms) || dms.length !== 3) return null;
  const [deg, min, sec] = dms;
  if (![deg, min, sec].every(Number.isFinite)) return null;
  let value = deg + min / 60 + sec / 3600;
  const normalizedRef = String(ref || "").toUpperCase();
  if (normalizedRef === "S" || normalizedRef === "W") {
    value = -Math.abs(value);
  }
  return Number(value.toFixed(6));
}

/**
 * Parse EXIF DateTime string ("YYYY:MM:DD HH:MM:SS") into an ISO-like local timestamp string.
 * @param {string | null} exifDateTime
 * @returns {string | null}
 */
export function formatExifTimestamp(exifDateTime) {
  if (!exifDateTime || typeof exifDateTime !== "string") return null;
  const match = exifDateTime.match(
    /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/
  );
  if (!match) return exifDateTime;
  const [, y, mo, d, h, mi, s] = match;
  return `${y}-${mo}-${d} ${h}:${mi}:${s}`;
}

/**
 * Format signed decimal coordinates into a clean stampable string.
 * @param {number | null} latitude
 * @param {number | null} longitude
 * @param {number} [precision=6]
 * @returns {string | null}
 */
export function formatCoordinates(latitude, longitude, precision = 6) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const latRef = latitude >= 0 ? "N" : "S";
  const lonRef = longitude >= 0 ? "E" : "W";
  return `${Math.abs(latitude).toFixed(precision)}° ${latRef}, ${Math.abs(longitude).toFixed(precision)}° ${lonRef}`;
}

/**
 * Parse JPEG APP1 EXIF metadata (timestamp, GPS coordinates, camera info) from raw bytes.
 * Returns null if the buffer is not a JPEG or contains no valid EXIF APP1 header.
 *
 * @param {ArrayBuffer | ArrayBufferView} input
 * @returns {{
 *   dateTimeOriginal: string | null,
 *   dateTimeDigitized: string | null,
 *   dateTime: string | null,
 *   offsetTimeOriginal: string | null,
 *   formattedTimestamp: string | null,
 *   make: string | null,
 *   model: string | null,
 *   orientation: number | null,
 *   gps: {
 *     latitude: number | null,
 *     longitude: number | null,
 *     altitude: number | null,
 *     dateStamp: string | null,
 *     timeStampUtc: string | null,
 *     formatted: string | null
 *   } | null
 * } | null}
 */
export function parseJpegExif(input) {
  const view = toDataView(input);
  if (view.byteLength < 4 || view.getUint16(0, false) !== JPEG_SOI) {
    return null;
  }

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;

    if (marker === MARKER_SOS) break;
    if ((marker & 0xff00) !== 0xff00) break;

    const segmentLength = view.getUint16(offset, false);
    if (segmentLength < 2 || offset + segmentLength > view.byteLength) break;

    if (marker === MARKER_APP1 && segmentLength >= 16) {
      const header = readAscii(view, offset + 2, 6);
      if (header === "Exif") {
        return parseTiffBlock(view, offset + 8);
      }
    }

    offset += segmentLength;
  }

  return null;
}

function parseTiffBlock(view, tiffStart) {
  if (tiffStart + 8 > view.byteLength) return null;

  const byteOrder = view.getUint16(tiffStart, false);
  let littleEndian;
  if (byteOrder === 0x4949) {
    littleEndian = true; // "II" Intel
  } else if (byteOrder === 0x4d4d) {
    littleEndian = false; // "MM" Motorola
  } else {
    return null;
  }

  if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) {
    return null;
  }

  const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0 = parseIfd(view, tiffStart, firstIfdOffset, littleEndian);

  const readStr = (map, tag) => {
    const entry = map.get(tag);
    if (!entry) return null;
    const str = readEntryString(
      view,
      tiffStart,
      entry.entryOffset,
      entry.numValues,
      littleEndian
    );
    return str || null;
  };

  const make = readStr(ifd0, TAG_MAKE);
  const model = readStr(ifd0, TAG_MODEL);
  const dateTime = readStr(ifd0, TAG_DATETIME);

  let orientation = null;
  const orientEntry = ifd0.get(TAG_ORIENTATION);
  if (orientEntry) {
    orientation = view.getUint16(orientEntry.entryOffset + 8, littleEndian);
  }

  let dateTimeOriginal = null;
  let dateTimeDigitized = null;
  let offsetTimeOriginal = null;
  const exifPtr = ifd0.get(TAG_EXIF_IFD_POINTER);
  if (exifPtr) {
    const exifOffset = view.getUint32(exifPtr.entryOffset + 8, littleEndian);
    const exifIfd = parseIfd(view, tiffStart, exifOffset, littleEndian);
    dateTimeOriginal = readStr(exifIfd, TAG_DATETIME_ORIGINAL);
    dateTimeDigitized = readStr(exifIfd, TAG_DATETIME_DIGITIZED);
    offsetTimeOriginal = readStr(exifIfd, TAG_OFFSET_TIME_ORIGINAL);
  }

  let gps = null;
  const gpsPtr = ifd0.get(TAG_GPS_IFD_POINTER);
  if (gpsPtr) {
    const gpsOffset = view.getUint32(gpsPtr.entryOffset + 8, littleEndian);
    const gpsIfd = parseIfd(view, tiffStart, gpsOffset, littleEndian);

    const latRef = readStr(gpsIfd, TAG_GPS_LATITUDE_REF);
    const lonRef = readStr(gpsIfd, TAG_GPS_LONGITUDE_REF);
    const latEntry = gpsIfd.get(TAG_GPS_LATITUDE);
    const lonEntry = gpsIfd.get(TAG_GPS_LONGITUDE);

    const latDms = latEntry
      ? readDmsRationals(
          view,
          tiffStart,
          latEntry.entryOffset,
          latEntry.numValues,
          littleEndian
        )
      : null;
    const lonDms = lonEntry
      ? readDmsRationals(
          view,
          tiffStart,
          lonEntry.entryOffset,
          lonEntry.numValues,
          littleEndian
        )
      : null;

    const latitude = latDms ? dmsToDecimal(latDms, latRef || "N") : null;
    const longitude = lonDms ? dmsToDecimal(lonDms, lonRef || "E") : null;

    let altitude = null;
    const altEntry = gpsIfd.get(TAG_GPS_ALTITUDE);
    if (altEntry) {
      const altOffset =
        tiffStart + view.getUint32(altEntry.entryOffset + 8, littleEndian);
      const rawAlt = readRational(view, altOffset, littleEndian);
      if (rawAlt !== null) {
        const altRefEntry = gpsIfd.get(TAG_GPS_ALTITUDE_REF);
        const belowSeaLevel = altRefEntry
          ? view.getUint8(altRefEntry.entryOffset + 8) === 1
          : false;
        altitude = Number((belowSeaLevel ? -rawAlt : rawAlt).toFixed(2));
      }
    }

    const dateStamp = readStr(gpsIfd, TAG_GPS_DATESTAMP);
    let timeStampUtc = null;
    const timeEntry = gpsIfd.get(TAG_GPS_TIMESTAMP);
    if (timeEntry) {
      const hms = readDmsRationals(
        view,
        tiffStart,
        timeEntry.entryOffset,
        timeEntry.numValues,
        littleEndian
      );
      if (hms) {
        timeStampUtc = hms
          .map((n) => String(Math.floor(n)).padStart(2, "0"))
          .join(":");
      }
    }

    if (
      latitude !== null ||
      longitude !== null ||
      altitude !== null ||
      dateStamp !== null ||
      timeStampUtc !== null
    ) {
      gps = {
        latitude,
        longitude,
        altitude,
        dateStamp,
        timeStampUtc,
        formatted: formatCoordinates(latitude, longitude),
      };
    }
  }

  const primaryTimestamp = dateTimeOriginal || dateTimeDigitized || dateTime;

  return {
    dateTimeOriginal,
    dateTimeDigitized,
    dateTime,
    offsetTimeOriginal,
    formattedTimestamp: formatExifTimestamp(primaryTimestamp),
    make,
    model,
    orientation,
    gps,
  };
}
