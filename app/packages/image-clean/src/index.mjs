// 添付の画像から撮影情報を消す。
//
// 方針：元のファイルのバイト列は送らない。ブラウザで画像として描き直し、画素だけを新しい JPEG に書き出す。
// 書き出した JPEG から付加情報の領域（APP1〜APP15・コメント）を取り除き、残っていないことをバイト列で確かめる。残れば送らない。
// 元の写真に何が入っていたか（位置・機種・日時）は、本人に「これを消しました」と見せるためだけに読む。

export const MAX_SIDE = 1600;        // 長い辺をこれ以下に縮める（顔や名札の細部も減り、大きさも抑えられる）
export const QUALITY = 0.82;
export const MAX_BYTES = 1_500_000;  // サーバーの上限（migrations/20261215020000）と同じ

const u8 = (b) => (b instanceof Uint8Array ? b : new Uint8Array(b));

/** 画像の形式（先頭のバイトで見る。拡張子や MIME は信じない） */
export function sniff(bytes) {
  const b = u8(bytes);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return 'heif';  // ftyp（HEIC・AVIF など）
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'gif';
  return null;
}

/**
 * JPEG の中の、撮影情報が入りうる領域を挙げる。APP0（JFIF）以外の APPn と、コメント（COM）。
 * 画素のデータ（SOS 以降）は読まない。
 */
export function jpegMetadataSegments(bytes) {
  const b = u8(bytes);
  if (sniff(b) !== 'jpeg') throw new Error('not a JPEG');
  const found = [];
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) throw new Error(`broken JPEG at ${i}`);
    const m = b[i + 1];
    if (m === 0xff) { i += 1; continue; }                 // 詰め物
    if (m === 0xd9 || m === 0xda) break;                   // EOI・SOS（ここから先は画素）
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) throw new Error(`broken JPEG segment at ${i}`);
    if ((m >= 0xe1 && m <= 0xef) || m === 0xfe) {
      const tag = String.fromCharCode(...b.subarray(i + 4, Math.min(i + 4 + 12, i + 2 + len))).replace(/[^\x20-\x7e].*$/s, '');
      found.push({ marker: m === 0xfe ? 'COM' : `APP${m - 0xe0}`, tag, at: i, length: len });
    }
    i += 2 + len;
  }
  return found;
}

/**
 * JPEG から、APP0（JFIF）以外の APPn とコメントを取り除いたバイト列を作る。画素のデータ（SOS 以降）はそのまま。
 * ブラウザが描き直しの JPEG に自分で付ける色の情報（APP2 の ICC プロファイル）も取り除く。
 * 端末や画面の設定で中身が変わりうるため。無ければ sRGB として扱われるので、見え方は変わらない。
 */
export function stripJpegSegments(bytes) {
  const b = u8(bytes);
  if (sniff(b) !== 'jpeg') throw new Error('not a JPEG');
  const drop = new Set(jpegMetadataSegments(b).map((s) => s.at));
  const parts = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length) {
    const m = b[i + 1];
    if (m === 0xff) { i += 1; continue; }
    if (m === 0xd9 || m === 0xda) { parts.push(b.subarray(i)); i = b.length; break; }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { parts.push(b.subarray(i, i + 2)); i += 2; continue; }
    const len = (b[i + 2] << 8) | b[i + 3];
    if (!drop.has(i)) parts.push(b.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** 元の写真に入っていた撮影情報の種類（本人に見せるため）。読めないときは何も無いとは言わず unknown を返す */
export function describeMetadata(bytes) {
  const b = u8(bytes);
  const kind = sniff(b);
  const out = { format: kind, exif: false, gps: false, camera: false, datetime: false, other: false, unknown: false };
  if (kind !== 'jpeg') {
    // PNG・WebP・HEIC などにも撮影情報は入りうる。中身は読まず「入っているかもしれない」とする（描き直すので消える）
    out.unknown = true;
    return out;
  }
  let segs;
  try { segs = jpegMetadataSegments(b); } catch { out.unknown = true; return out; }
  for (const s of segs) {
    if (s.marker === 'APP1' && s.tag.startsWith('Exif')) {
      out.exif = true;
      const tags = exifTags(b.subarray(s.at + 10, s.at + 2 + s.length));
      if (tags === null) out.unknown = true;
      else {
        if (tags.has(0x8825)) out.gps = true;                       // GPS の IFD
        if (tags.has(0x010f) || tags.has(0x0110)) out.camera = true; // メーカー・機種
        if (tags.has(0x0132) || tags.has(0x8769)) out.datetime = true; // 日時（Exif の IFD に撮影日時）
      }
    } else {
      out.other = true;   // XMP（APP1 http://ns.adobe.com）、IPTC（APP13）、コメントなど
    }
  }
  return out;
}

/** TIFF（Exif の中身）の IFD0 のタグ番号の集合。壊れていれば null */
function exifTags(t) {
  if (t.length < 8) return null;
  const le = t[0] === 0x49 && t[1] === 0x49;
  if (!le && !(t[0] === 0x4d && t[1] === 0x4d)) return null;
  const r16 = (o) => (le ? t[o] | (t[o + 1] << 8) : (t[o] << 8) | t[o + 1]);
  const r32 = (o) => (le ? (t[o] | (t[o + 1] << 8) | (t[o + 2] << 16) | (t[o + 3] << 24)) >>> 0 : ((t[o] << 24) | (t[o + 1] << 16) | (t[o + 2] << 8) | t[o + 3]) >>> 0);
  const ifd = r32(4);
  if (ifd + 2 > t.length) return null;
  const n = r16(ifd);
  if (ifd + 2 + n * 12 > t.length) return null;
  const tags = new Set();
  for (let k = 0; k < n; k++) tags.add(r16(ifd + 2 + k * 12));
  return tags;
}

/**
 * ブラウザで画像を描き直し、撮影情報の無い JPEG にする。
 * 向き（Exif の Orientation）は描くときに反映してから捨てる（向きの情報だけ残すと Exif が要るため）。
 * 返す前に、書き出した JPEG に撮影情報の領域が無いことを確かめる。あれば例外（送らない）。
 */
export async function cleanImage(file, { maxSide = MAX_SIDE, quality = QUALITY, maxBytes = MAX_BYTES } = {}) {
  const original = new Uint8Array(await file.arrayBuffer());
  const format = sniff(original);
  if (!format) throw Object.assign(new Error('not an image'), { code: 'not-image' });
  const removed = describeMetadata(original);
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw Object.assign(new Error('this browser cannot read the image'), { code: 'unreadable', format });
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';            // 透明な部分は白にする（JPEG は透明を持てない）
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  let q = quality;
  let out;
  for (;;) {
    out = stripJpegSegments(new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality: q })).arrayBuffer()));
    if (out.length <= maxBytes || q <= 0.5) break;
    q -= 0.1;
  }
  if (out.length > maxBytes) throw Object.assign(new Error('image too large'), { code: 'too-large' });
  const left = jpegMetadataSegments(out);
  if (left.length > 0) throw Object.assign(new Error(`metadata left: ${left.map((s) => s.marker).join(',')}`), { code: 'metadata-left' });
  return { bytes: out, width: w, height: h, originalBytes: original.length, removed };
}
