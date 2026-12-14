export const MAX_SIDE: number;
export const QUALITY: number;
export const MAX_BYTES: number;
export type Format = 'jpeg' | 'png' | 'webp' | 'heif' | 'gif';
export function sniff(bytes: ArrayBuffer | Uint8Array): Format | null;
export interface Segment { marker: string; tag: string; at: number; length: number }
export function jpegMetadataSegments(bytes: ArrayBuffer | Uint8Array): Segment[];
export function stripJpegSegments(bytes: ArrayBuffer | Uint8Array): Uint8Array;
export interface Removed { format: Format | null; exif: boolean; gps: boolean; camera: boolean; datetime: boolean; other: boolean; unknown: boolean }
export function describeMetadata(bytes: ArrayBuffer | Uint8Array): Removed;
export interface Cleaned { bytes: Uint8Array; width: number; height: number; originalBytes: number; removed: Removed }
export function cleanImage(file: Blob, opts?: { maxSide?: number; quality?: number; maxBytes?: number }): Promise<Cleaned>;
