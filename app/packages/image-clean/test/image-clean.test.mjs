// node --test test/*.test.mjs
// 画像はテストの中で組み立てる架空のもの（実在の写真は使わない）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sniff, jpegMetadataSegments, describeMetadata, stripJpegSegments } from '../src/index.mjs';

const seg = (marker, payload) => [0xff, marker, ((payload.length + 2) >> 8) & 0xff, (payload.length + 2) & 0xff, ...payload];
const ascii = (s) => [...Buffer.from(s, 'latin1')];

/** 最小の TIFF（ビッグエンディアン）。IFD0 に指定のタグを並べる（値は 0） */
function tiff(tags) {
  const head = [0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8];
  const n = [(tags.length >> 8) & 0xff, tags.length & 0xff];
  const entries = tags.flatMap((t) => [(t >> 8) & 0xff, t & 0xff, 0, 4, 0, 0, 0, 1, 0, 0, 0, 0]);
  return [...head, ...n, ...entries, 0, 0, 0, 0];
}
const SOI = [0xff, 0xd8];
const APP0 = seg(0xe0, ascii('JFIF\0\x01\x01\0\0\x01\0\x01\0\0'));
const SOS_EOI = [...seg(0xda, [1, 1, 0, 0, 0x3f, 0]), 0x12, 0x34, 0xff, 0xe1, 0x00, 0xff, 0xd9]; // 画素の中に FF E1 があっても読まない
const jpeg = (...segs) => new Uint8Array([...SOI, ...segs.flat(), ...SOS_EOI]);

test('形式は先頭のバイトで見る', () => {
  assert.equal(sniff(jpeg(APP0)), 'jpeg');
  assert.equal(sniff(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'png');
  assert.equal(sniff(new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63])), 'heif');
  assert.equal(sniff(new Uint8Array(ascii('%PDF-1.7'))), null);
});

test('描き直した JPEG（JFIF だけ）には撮影情報の領域が無い', () => {
  assert.deepEqual(jpegMetadataSegments(jpeg(APP0)), []);
});

test('Exif・XMP・IPTC・コメントを見つける（画素の中は読まない）', () => {
  const exif = seg(0xe1, [...ascii('Exif\0\0'), ...tiff([0x010f, 0x0132, 0x8825])]);
  const xmp = seg(0xe1, ascii('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>'));
  const iptc = seg(0xed, ascii('Photoshop 3.0\0'));
  const com = seg(0xfe, ascii('fictional comment'));
  const found = jpegMetadataSegments(jpeg(APP0, exif, xmp, iptc, com));
  assert.deepEqual(found.map((s) => `${s.marker}:${s.tag.slice(0, 4)}`), ['APP1:Exif', 'APP1:http', 'APP13:Phot', 'COM:fict']);
});

test('元の写真に何が入っていたかを読む（位置・機種・日時）', () => {
  const all = describeMetadata(jpeg(APP0, seg(0xe1, [...ascii('Exif\0\0'), ...tiff([0x010f, 0x0110, 0x0132, 0x8825])])));
  assert.deepEqual({ ...all, format: undefined }, { format: undefined, exif: true, gps: true, camera: true, datetime: true, other: false, unknown: false });
  const noGps = describeMetadata(jpeg(APP0, seg(0xe1, [...ascii('Exif\0\0'), ...tiff([0x0110])])));
  assert.equal(noGps.gps, false);
  assert.equal(noGps.camera, true);
  const plain = describeMetadata(jpeg(APP0));
  assert.equal(plain.exif || plain.other || plain.unknown, false);
});

test('読めないときは「無い」と言わず unknown にする', () => {
  assert.equal(describeMetadata(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])).unknown, true, 'PNG は中身を読まない');
  const broken = describeMetadata(jpeg(APP0, seg(0xe1, [...ascii('Exif\0\0'), 0x4d, 0x4d, 0, 0x2a, 0, 0, 0x10, 0])));
  assert.equal(broken.unknown, true, 'IFD の位置が範囲外');
  assert.equal(describeMetadata(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff])).unknown, true, '長さが壊れている');
});

test('JPEG でないものは検査で拒む', () => {
  assert.throws(() => jpegMetadataSegments(new Uint8Array(ascii('%PDF-1.7'))));
});

test('付加情報の領域を取り除く（JFIF・量子化表・画素はそのまま。ブラウザが付ける ICC も外す）', () => {
  const dqt = seg(0xdb, [0, ...Array(64).fill(1)]);
  const icc = seg(0xe2, ascii('ICC_PROFILE\0\x01\x01fictional'));
  const exif = seg(0xe1, [...ascii('Exif\0\0'), ...tiff([0x8825])]);
  const com = seg(0xfe, ascii('fictional comment'));
  const src = jpeg(APP0, icc, exif, dqt, com);
  const out = stripJpegSegments(src);
  assert.deepEqual(jpegMetadataSegments(out), []);
  assert.deepEqual([...out], [...SOI, ...APP0, ...dqt, ...SOS_EOI], '残すものは順番もバイトもそのまま');
  assert.deepEqual([...stripJpegSegments(jpeg(APP0, dqt))], [...jpeg(APP0, dqt)], '何も無ければ変えない');
});
